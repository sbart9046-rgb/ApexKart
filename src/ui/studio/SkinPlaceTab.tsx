import React, { useEffect, useState } from 'react';
import {
    Search,
    Download,
    Check,
    Globe,
    Link2,
    ChevronLeft,
    ChevronRight,
    AlertTriangle,
    Upload,
    Sparkles,
} from 'lucide-react';
import {
    extractMinecraftFacePfp,
    type MinecraftSkinDef,
} from '../../engine/customContent';

interface PmcSkinItem {
    id: string;
    slug: string;
    title: string;
    author: string;
    thumbUrl: string;
    pageUrl: string;
    downloadUrl: string;
}

interface SkinPlaceTabProps {
    skins: MinecraftSkinDef[];
    onImportSkin: (skin: MinecraftSkinDef, equip: boolean, pfpDataUrl?: string) => void;
    onToast: (msg: string) => void;
}

const CATEGORIES = [
    { label: 'Popular', query: '' },
    { label: 'Racing', query: 'racing' },
    { label: 'Mario', query: 'mario' },
    { label: 'Cyber', query: 'cyber' },
    { label: 'Knight', query: 'knight' },
    { label: 'Neon', query: 'neon' },
    { label: 'Ninja', query: 'ninja' },
    { label: 'Dragon', query: 'dragon' },
];

function normalizeMinecraftSkin(dataUrl: string): Promise<{ dataUrl: string; resolution: 64 | 128 }> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
            const w = img.naturalWidth || img.width || 64;
            const h = img.naturalHeight || img.height || 64;
            const resolution: 64 | 128 = w >= 128 ? 128 : 64;
            const c = document.createElement('canvas');
            c.width = resolution;
            c.height = resolution;
            const ctx = c.getContext('2d')!;
            ctx.imageSmoothingEnabled = false;
            if (w >= 64 && h === w / 2) {
                const s = resolution / 64;
                const srcScale = w / 64;
                ctx.drawImage(img, 0, 0, w, h, 0, 0, resolution, resolution / 2);
                ctx.drawImage(img, 0, 16 * srcScale, 16 * srcScale, 16 * srcScale, 16 * s, 48 * s, 16 * s, 16 * s);
                ctx.drawImage(img, 40 * srcScale, 16 * srcScale, 16 * srcScale, 16 * srcScale, 32 * s, 48 * s, 16 * s, 16 * s);
            } else {
                ctx.drawImage(img, 0, 0, resolution, resolution);
            }
            resolve({ dataUrl: c.toDataURL('image/png'), resolution });
        };
        img.onerror = () => reject(new Error('Could not decode skin PNG'));
        img.src = dataUrl;
    });
}

export const SkinPlaceTab: React.FC<SkinPlaceTabProps> = ({
    skins,
    onImportSkin,
    onToast,
}) => {
    const [query, setQuery] = useState('racing');
    const [submittedQuery, setSubmittedQuery] = useState('racing');
    const [page, setPage] = useState(1);
    const [items, setItems] = useState<PmcSkinItem[]>([]);
    const [loading, setLoading] = useState(false);
    const [blockedMsg, setBlockedMsg] = useState<string | null>(null);
    const [directUrl, setDirectUrl] = useState('');
    const [importingSlug, setImportingSlug] = useState<string | null>(null);

    const fetchSkins = async (q: string, p: number) => {
        setLoading(true);
        setBlockedMsg(null);
        try {
            const res = await fetch(`/api/pmc/skins?q=${encodeURIComponent(q)}&page=${p}`);
            const data = (await res.json()) as {
                skins?: PmcSkinItem[];
                blocked?: boolean;
                message?: string;
            };
            setItems(data.skins ?? []);
            if (data.blocked && data.message) {
                setBlockedMsg(data.message);
            } else if ((data.skins ?? []).length === 0) {
                setBlockedMsg('No skins matched that search on PlanetMinecraft. Try another keyword or paste a direct skin URL.');
            }
        } catch {
            setBlockedMsg('Failed to reach The Skin Place proxy. Try pasting a direct PlanetMinecraft link or uploading a PNG.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        void fetchSkins(submittedQuery, page);
    }, [submittedQuery, page]);

    const handleImportFromUrl = async (
        url: string,
        title: string,
        author: string,
        slugKey: string,
        equip: boolean,
    ) => {
        const clean = url.trim();
        if (!clean) return;
        setImportingSlug(slugKey);
        try {
            const res = await fetch(`/api/pmc/texture?url=${encodeURIComponent(clean)}`);
            const data = (await res.json()) as { dataUrl?: string; error?: string };
            if (!res.ok || !data.dataUrl) {
                onToast(data.error || 'Could not import texture from PlanetMinecraft.');
                return;
            }
            const normalized = await normalizeMinecraftSkin(data.dataUrl);
            const skin: MinecraftSkinDef = {
                id: `pmc_${slugKey.replace(/[^a-z0-9_-]/gi, '')}_${Date.now()}`,
                name: title || 'PlanetMinecraft Skin',
                author: author || 'PlanetMinecraft',
                isBuiltin: false,
                resolution: normalized.resolution,
                dataUrl: normalized.dataUrl,
            };
            const pfp = equip ? await extractMinecraftFacePfp(normalized.dataUrl, skin.name) : undefined;
            onImportSkin(skin, equip, pfp);
            onToast(
                equip
                    ? `Imported & equipped "${skin.name}" (${normalized.resolution}×${normalized.resolution})!`
                    : `Added "${skin.name}" (${normalized.resolution}×${normalized.resolution}) to your Skin Library!`,
            );
        } catch {
            onToast('Failed to download or decode skin PNG.');
        } finally {
            setImportingSlug(null);
        }
    };

    const handleLocalPng = (file: File | undefined) => {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = async () => {
            const raw = typeof reader.result === 'string' ? reader.result : '';
            if (!raw) return;
            try {
                const normalized = await normalizeMinecraftSkin(raw);
                const name = file.name.replace(/\.[^.]+$/, '') || 'PMC Skin';
                const skin: MinecraftSkinDef = {
                    id: `pmc_local_${Date.now()}`,
                    name,
                    author: 'PlanetMinecraft PNG',
                    isBuiltin: false,
                    resolution: normalized.resolution,
                    dataUrl: normalized.dataUrl,
                };
                const pfp = await extractMinecraftFacePfp(normalized.dataUrl, name);
                onImportSkin(skin, true, pfp);
                onToast(`Imported & equipped "${name}" (${normalized.resolution}×${normalized.resolution})!`);
            } catch {
                onToast('Invalid skin PNG image.');
            }
        };
        reader.readAsDataURL(file);
    };

    return (
        <div className="flex flex-col gap-4 h-full">
            {/* Hero Banner & Search Bar */}
            <div className="bg-zinc-900/85 border border-white/10 rounded-2xl p-4 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 flex items-center justify-center">
                            <Globe className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="text-sm font-black uppercase tracking-wider text-white">
                                The Skin Place · PlanetMinecraft
                            </h3>
                            <p className="text-xs text-zinc-400">
                                Browse and import 64×64 &amp; 128×128 HD Minecraft skins from planetminecraft.com or PNG files
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <a
                            href="https://www.planetminecraft.com/skins/"
                            target="_blank"
                            rel="noreferrer"
                            className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-zinc-200 transition"
                        >
                            Browse on PlanetMinecraft
                        </a>
                        <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 text-xs font-bold cursor-pointer">
                            <Upload className="w-3.5 h-3.5" /> Import Skin PNG
                            <input
                                type="file"
                                accept="image/png,image/*"
                                className="hidden"
                                onChange={(e) => {
                                    handleLocalPng(e.target.files?.[0]);
                                    e.target.value = '';
                                }}
                            />
                        </label>
                    </div>
                </div>

                {/* Search + Quick Tags */}
                <div className="flex flex-col md:flex-row gap-2.5">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            setPage(1);
                            setSubmittedQuery(query.trim());
                        }}
                        className="flex-1 flex gap-2"
                    >
                        <div className="relative flex-1">
                            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                placeholder="Search PlanetMinecraft skins (e.g. racer, knight, steve, cyber)..."
                                className="w-full bg-zinc-950 border border-white/15 rounded-xl pl-9 pr-3 py-2 text-xs font-semibold text-white focus:outline-none focus:border-emerald-400"
                            />
                        </div>
                        <button
                            type="submit"
                            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-black uppercase tracking-wider cursor-pointer"
                        >
                            Search
                        </button>
                    </form>

                    {/* Direct Skin URL Importer */}
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            void handleImportFromUrl(directUrl, 'PMC Custom Skin', 'PlanetMinecraft', 'direct', true);
                        }}
                        className="flex gap-2 md:w-[420px]"
                    >
                        <div className="relative flex-1">
                            <Link2 className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={directUrl}
                                onChange={(e) => setDirectUrl(e.target.value)}
                                placeholder="Paste planetminecraft.com/skin/... URL or slug"
                                className="w-full bg-zinc-950 border border-white/15 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
                            />
                        </div>
                        <button
                            type="submit"
                            disabled={!directUrl.trim() || importingSlug === 'direct'}
                            className="px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-black text-xs font-black uppercase cursor-pointer shrink-0"
                        >
                            {importingSlug === 'direct' ? 'Loading...' : 'Import URL'}
                        </button>
                    </form>
                </div>

                {/* Quick Categories */}
                <div className="flex flex-wrap items-center gap-1.5">
                    {CATEGORIES.map((c) => {
                        const active = submittedQuery === c.query;
                        return (
                            <button
                                key={c.label}
                                type="button"
                                onClick={() => {
                                    setQuery(c.query);
                                    setPage(1);
                                    setSubmittedQuery(c.query);
                                }}
                                className={`px-3 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                                    active
                                        ? 'bg-emerald-500 text-black'
                                        : 'bg-zinc-950 border border-white/10 text-zinc-300 hover:border-white/25'
                                }`}
                            >
                                {c.label}
                            </button>
                        );
                    })}
                    <span className="ml-auto text-[11px] text-zinc-400">
                        Library: <strong className="text-white">{skins.length}</strong> skins saved
                    </span>
                </div>
            </div>

            {blockedMsg && (
                <div className="bg-amber-500/15 border border-amber-400/40 rounded-2xl p-3.5 flex items-center gap-3 text-xs text-amber-200">
                    <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
                    <span>{blockedMsg}</span>
                </div>
            )}

            {/* Results Grid */}
            <div className="flex-1 bg-zinc-900/65 border border-white/10 rounded-2xl p-4">
                {loading ? (
                    <div className="h-64 flex flex-col items-center justify-center gap-2 text-xs text-zinc-400">
                        <Sparkles className="w-6 h-6 text-emerald-400 animate-spin" />
                        Fetching skins from PlanetMinecraft...
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                        {items.map((item) => {
                            const busy = importingSlug === item.slug;
                            return (
                                <div
                                    key={`${item.id}-${item.slug}`}
                                    className="bg-zinc-950/85 border border-white/10 hover:border-emerald-400/45 rounded-2xl p-3 flex flex-col gap-2.5 transition"
                                >
                                    <div className="h-36 rounded-xl bg-zinc-900 border border-white/5 flex items-center justify-center overflow-hidden relative">
                                        {item.thumbUrl ? (
                                            <img
                                                src={item.thumbUrl}
                                                alt={item.title}
                                                className="max-h-full max-w-full object-contain"
                                            />
                                        ) : (
                                            <span className="text-xs text-zinc-500 font-mono">MC SKIN</span>
                                        )}
                                        <a
                                            href={item.pageUrl}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded bg-zinc-950/85 text-[9px] font-bold text-zinc-300 hover:text-white border border-white/10"
                                        >
                                            PMC
                                        </a>
                                    </div>

                                    <div className="min-w-0">
                                        <div className="text-xs font-bold text-white truncate" title={item.title}>
                                            {item.title}
                                        </div>
                                        <div className="text-[10px] text-zinc-400 truncate">by {item.author}</div>
                                    </div>

                                    <div className="flex gap-1.5 mt-auto pt-1">
                                        <button
                                            type="button"
                                            disabled={busy}
                                            onClick={() =>
                                                void handleImportFromUrl(
                                                    item.pageUrl,
                                                    item.title,
                                                    item.author,
                                                    item.slug,
                                                    false,
                                                )
                                            }
                                            className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white disabled:opacity-50 cursor-pointer"
                                        >
                                            <Download className="w-3 h-3" /> Save
                                        </button>
                                        <button
                                            type="button"
                                            disabled={busy}
                                            onClick={() =>
                                                void handleImportFromUrl(
                                                    item.pageUrl,
                                                    item.title,
                                                    item.author,
                                                    item.slug,
                                                    true,
                                                )
                                            }
                                            className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black text-[11px] font-black disabled:opacity-50 cursor-pointer"
                                        >
                                            <Check className="w-3 h-3" /> {busy ? '...' : 'Equip'}
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                {/* Pagination */}
                <div className="flex items-center justify-between pt-4 mt-4 border-t border-white/10">
                    <button
                        type="button"
                        disabled={page <= 1 || loading}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40 text-xs font-bold text-white cursor-pointer"
                    >
                        <ChevronLeft className="w-4 h-4" /> Prev Page
                    </button>
                    <span className="text-xs font-mono text-zinc-400">Page {page}</span>
                    <button
                        type="button"
                        disabled={loading || items.length === 0}
                        onClick={() => setPage((p) => p + 1)}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40 text-xs font-bold text-white cursor-pointer"
                    >
                        Next Page <ChevronRight className="w-4 h-4" />
                    </button>
                </div>
            </div>
        </div>
    );
};
