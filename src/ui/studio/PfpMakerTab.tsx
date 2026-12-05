import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
    User,
    Search,
    Upload,
    Pencil,
    Eraser,
    PaintBucket,
    Sparkles,
    Check,
    RotateCcw,
    Camera,
    Globe,
    MapPin,
} from 'lucide-react';
import {
    extractMinecraftFacePfp,
    generateInitialPfpDataUrl,
    type MinecraftSkinDef,
    type MinimapIconSource,
    type PlayerProfile,
    type ProfileSource,
    type RobloxAvatarData,
    type ScratchProfileData,
} from '../../engine/customContent';
import { createDriverRig } from '../../render/robloxRig';

interface PfpMakerTabProps {
    profile: PlayerProfile;
    equippedSkin: MinecraftSkinDef | undefined;
    onSaveProfile: (next: PlayerProfile) => void;
    onToast: (msg: string) => void;
}

const PFP_COLORS = [
    '#ffffff',
    '#0f172a',
    '#ef4444',
    '#f97316',
    '#facc15',
    '#22c55e',
    '#06b6d4',
    '#3b82f6',
    '#a855f7',
    '#ec4899',
];

export const PfpMakerTab: React.FC<PfpMakerTabProps> = ({
    profile,
    equippedSkin,
    onSaveProfile,
    onToast,
}) => {
    const [playerName, setPlayerName] = useState(profile.playerName);
    const [profileSource, setProfileSource] = useState<ProfileSource>(profile.profileSource ?? 'custom');
    const [scratchUsernameInput, setScratchUsernameInput] = useState(profile.scratchUsername || '');
    const [scratchProfile, setScratchProfile] = useState<ScratchProfileData | null>(profile.scratchProfile ?? null);
    const [fetchingScratch, setFetchingScratch] = useState(false);

    const [robloxUsernameInput, setRobloxUsernameInput] = useState(profile.robloxUsername || '');
    const [robloxAvatar, setRobloxAvatar] = useState<RobloxAvatarData | null>(profile.robloxAvatar ?? null);
    const [fetchingRoblox, setFetchingRoblox] = useState(false);

    const [minimapIconSource, setMinimapIconSource] = useState<MinimapIconSource>(
        profile.minimapIconSource ?? 'pfp',
    );
    const [minimapIconDataUrl, setMinimapIconDataUrl] = useState<string>(profile.minimapIconDataUrl ?? '');
    const [minimapScratchInput, setMinimapScratchInput] = useState(
        profile.minimapIconScratchUser || profile.scratchUsername || '',
    );
    const [minimapRobloxInput, setMinimapRobloxInput] = useState(
        profile.minimapIconRobloxUser || profile.robloxUsername || '',
    );
    const [fetchingMinimapIcon, setFetchingMinimapIcon] = useState<'scratch' | 'roblox' | null>(null);

    const [pfpDataUrl, setPfpDataUrl] = useState(profile.pfpDataUrl);
    const [tool, setTool] = useState<'brush' | 'eraser' | 'fill'>('brush');
    const [brushColor, setBrushColor] = useState('#facc15');
    const [bgColor, setBgColor] = useState('#1d4ed8');
    const [ringColor, setRingColor] = useState('#f59e0b');
    const [brushSize, setBrushSize] = useState(10);

    const pfpCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const drawingRef = useRef(false);
    const lastPtRef = useRef<{ x: number; y: number } | null>(null);

    const preview3dRef = useRef<HTMLCanvasElement | null>(null);
    const liveSkinUrlRef = useRef(equippedSkin?.dataUrl || '');
    liveSkinUrlRef.current = equippedSkin?.dataUrl || '';

    const loadDataUrlOntoPfpCanvas = (url: string) => {
        const c = pfpCanvasRef.current;
        if (!c) return;
        const ctx = c.getContext('2d')!;
        ctx.clearRect(0, 0, c.width, c.height);
        if (!url) return;
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            ctx.clearRect(0, 0, c.width, c.height);
            ctx.drawImage(img, 0, 0, c.width, c.height);
            setPfpDataUrl(c.toDataURL('image/png'));
        };
        img.src = url;
    };

    useEffect(() => {
        loadDataUrlOntoPfpCanvas(profile.pfpDataUrl);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Live 3D rotating driver preview (always uses 64x64 Minecraft skin)
    useEffect(() => {
        const canvas = preview3dRef.current;
        if (!canvas) return;
        const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
        renderer.setSize(canvas.clientWidth || 260, canvas.clientHeight || 190, false);
        renderer.outputColorSpace = THREE.SRGBColorSpace;

        const scene = new THREE.Scene();
        const cam = new THREE.PerspectiveCamera(40, (canvas.clientWidth || 260) / (canvas.clientHeight || 190), 2, 2000);
        cam.position.set(0, 56, 138);
        cam.lookAt(0, 34, 0);

        scene.add(new THREE.HemisphereLight(0xffffff, 0x1e293b, 1.35));
        const sun = new THREE.DirectionalLight(0xffffff, 1.45);
        sun.position.set(90, 150, 120);
        scene.add(sun);

        let curSig = '';
        let rig = createDriverRig({
            driverType: 'minecraft',
            skinDataUrl: liveSkinUrlRef.current,
        });
        scene.add(rig.root);

        let rafId = 0;
        const tick = (now: number) => {
            rafId = requestAnimationFrame(tick);
            const nextSig = liveSkinUrlRef.current.slice(0, 64);
            if (nextSig !== curSig) {
                curSig = nextSig;
                scene.remove(rig.root);
                rig.dispose();
                rig = createDriverRig({
                    driverType: 'minecraft',
                    skinDataUrl: liveSkinUrlRef.current,
                });
                scene.add(rig.root);
            }
            const t = now * 0.001;
            rig.root.rotation.y = t * 0.7;
            rig.pose({
                mode: 'kart',
                steer: Math.sin(t * 2) * 0.35,
                drifting: 0,
                boosting: false,
                airborne: false,
                timeSec: t,
                trick: -1,
                trickT: -1,
            });
            renderer.render(scene, cam);
        };
        rafId = requestAnimationFrame(tick);

        return () => {
            cancelAnimationFrame(rafId);
            rig.dispose();
            renderer.dispose();
        };
    }, []);

    const handleFetchScratch = async (e?: React.FormEvent) => {
        e?.preventDefault();
        const uname = scratchUsernameInput.trim();
        if (!uname) {
            onToast('Enter a scratch.mit.edu username first.');
            return;
        }
        setFetchingScratch(true);
        try {
            const res = await fetch(`/api/scratch/user?username=${encodeURIComponent(uname)}`);
            const data = (await res.json()) as ScratchProfileData & { error?: string };
            if (!res.ok || !data.username) {
                onToast(data.error || 'Could not find Scratch user.');
                return;
            }
            setScratchProfile(data);
            setProfileSource('scratch');
            setPlayerName(data.username);
            if (data.pfpDataUrl) {
                loadDataUrlOntoPfpCanvas(data.pfpDataUrl);
            }
            onToast(`Loaded Scratch profile: @${data.username}`);
        } catch {
            onToast('Failed to reach Scratch API.');
        } finally {
            setFetchingScratch(false);
        }
    };

    const handleFetchRoblox = async (e?: React.FormEvent) => {
        e?.preventDefault();
        const uname = robloxUsernameInput.trim();
        if (!uname) {
            onToast('Enter a Roblox username first.');
            return;
        }
        setFetchingRoblox(true);
        try {
            const res = await fetch(`/api/roblox/avatar?username=${encodeURIComponent(uname)}`);
            const data = (await res.json()) as RobloxAvatarData & { error?: string };
            if (!res.ok || !data.userId) {
                onToast(data.error || 'Could not find Roblox user.');
                return;
            }
            setRobloxAvatar(data);
            setProfileSource('roblox');
            setPlayerName(data.displayName || data.username);
            if (data.headshotDataUrl) {
                loadDataUrlOntoPfpCanvas(data.headshotDataUrl);
            }
            onToast(`Loaded Roblox profile: ${data.displayName} (@${data.username})`);
        } catch {
            onToast('Failed to reach Roblox API.');
        } finally {
            setFetchingRoblox(false);
        }
    };

    const getCanvasCoords = (clientX: number, clientY: number) => {
        const c = pfpCanvasRef.current!;
        const rect = c.getBoundingClientRect();
        return {
            x: ((clientX - rect.left) / rect.width) * c.width,
            y: ((clientY - rect.top) / rect.height) * c.height,
        };
    };

    const drawStroke = (x: number, y: number, isStart: boolean) => {
        const c = pfpCanvasRef.current;
        if (!c) return;
        const ctx = c.getContext('2d')!;
        if (tool === 'fill') {
            const grad = ctx.createLinearGradient(0, 0, c.width, c.height);
            grad.addColorStop(0, brushColor);
            grad.addColorStop(1, bgColor);
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, c.width, c.height);
            setPfpDataUrl(c.toDataURL('image/png'));
            return;
        }

        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = brushSize;
        if (tool === 'eraser') {
            ctx.globalCompositeOperation = 'destination-out';
            ctx.strokeStyle = 'rgba(0,0,0,1)';
        } else {
            ctx.globalCompositeOperation = 'source-over';
            ctx.strokeStyle = brushColor;
        }

        const prev = lastPtRef.current;
        ctx.beginPath();
        if (isStart || !prev) {
            ctx.moveTo(x - 0.1, y);
            ctx.lineTo(x, y);
        } else {
            ctx.moveTo(prev.x, prev.y);
            ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
        lastPtRef.current = { x, y };
        setPfpDataUrl(c.toDataURL('image/png'));
    };

    const handleUploadPfpFile = (file: File | undefined) => {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            const url = typeof reader.result === 'string' ? reader.result : '';
            if (url) {
                setProfileSource('custom');
                loadDataUrlOntoPfpCanvas(url);
                onToast('Loaded custom PFP image!');
            }
        };
        reader.readAsDataURL(file);
    };

    const handleStampMcFace = async () => {
        if (!equippedSkin?.dataUrl) {
            onToast('No Minecraft skin equipped.');
            return;
        }
        const face = await extractMinecraftFacePfp(equippedSkin.dataUrl, playerName || 'MC');
        loadDataUrlOntoPfpCanvas(face);
        onToast('Stamped Minecraft skin face onto PFP!');
    };

    const handleApplyRingFrame = () => {
        const c = pfpCanvasRef.current;
        if (!c) return;
        const ctx = c.getContext('2d')!;
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.arc(c.width / 2, c.height / 2, c.width / 2 - 7, 0, Math.PI * 2);
        ctx.stroke();
        setPfpDataUrl(c.toDataURL('image/png'));
        onToast('Stamped circular PFP border ring!');
    };

    const handleFetchMinimapScratch = async (e?: React.FormEvent) => {
        e?.preventDefault();
        const uname = minimapScratchInput.trim();
        if (!uname) {
            onToast('Enter a Scratch username for minimap icon.');
            return;
        }
        setFetchingMinimapIcon('scratch');
        try {
            const res = await fetch(`/api/scratch/user?username=${encodeURIComponent(uname)}`);
            const data = (await res.json()) as ScratchProfileData & { error?: string };
            if (!res.ok || !data.username || !data.pfpDataUrl) {
                onToast(data.error || 'Could not load Scratch avatar.');
                return;
            }
            setMinimapIconSource('scratch');
            setMinimapIconDataUrl(data.pfpDataUrl);
            setMinimapScratchInput(data.username);
            onToast(`Minimap icon set to Scratch @${data.username}`);
        } catch {
            onToast('Failed to reach Scratch API.');
        } finally {
            setFetchingMinimapIcon(null);
        }
    };

    const handleFetchMinimapRoblox = async (e?: React.FormEvent) => {
        e?.preventDefault();
        const uname = minimapRobloxInput.trim();
        if (!uname) {
            onToast('Enter a Roblox username for minimap icon.');
            return;
        }
        setFetchingMinimapIcon('roblox');
        try {
            const res = await fetch(`/api/roblox/avatar?username=${encodeURIComponent(uname)}`);
            const data = (await res.json()) as RobloxAvatarData & { error?: string };
            if (!res.ok || !data.userId || !data.headshotDataUrl) {
                onToast(data.error || 'Could not load Roblox avatar.');
                return;
            }
            setMinimapIconSource('roblox');
            setMinimapIconDataUrl(data.headshotDataUrl);
            setMinimapRobloxInput(data.username);
            onToast(`Minimap icon set to Roblox @${data.username}`);
        } catch {
            onToast('Failed to reach Roblox API.');
        } finally {
            setFetchingMinimapIcon(null);
        }
    };

    const handleUploadMinimapPng = (file: File | undefined) => {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            const url = typeof reader.result === 'string' ? reader.result : '';
            if (url) {
                setMinimapIconSource('png');
                setMinimapIconDataUrl(url);
                onToast('Custom PNG set as minimap icon!');
            }
        };
        reader.readAsDataURL(file);
    };

    const handleUseMcMinimapIcon = async () => {
        if (!equippedSkin?.dataUrl) {
            onToast('No Minecraft skin equipped.');
            return;
        }
        const face = await extractMinecraftFacePfp(equippedSkin.dataUrl, playerName || 'MC');
        setMinimapIconSource('minecraft');
        setMinimapIconDataUrl(face);
        onToast('Minecraft skin face set as minimap icon!');
    };

    const effectiveMinimapPreview =
        minimapIconSource === 'pfp' ? pfpDataUrl : minimapIconDataUrl || pfpDataUrl;

    const handleSaveAll = () => {
        const nextPfp = pfpCanvasRef.current ? pfpCanvasRef.current.toDataURL('image/png') : pfpDataUrl;
        const cleanName = playerName.trim() || 'Player 1';
        onSaveProfile({
            playerName: cleanName,
            driverType: 'minecraft',
            profileSource,
            robloxUsername: robloxAvatar?.username || robloxUsernameInput.trim(),
            robloxAvatar,
            scratchUsername: scratchProfile?.username || scratchUsernameInput.trim(),
            scratchProfile,
            pfpDataUrl: nextPfp,
            minimapIconSource,
            minimapIconDataUrl: minimapIconSource === 'pfp' ? undefined : minimapIconDataUrl || undefined,
            minimapIconScratchUser: minimapScratchInput.trim() || undefined,
            minimapIconRobloxUser: minimapRobloxInput.trim() || undefined,
        });
        onToast(`Saved racer profile & minimap icon for "${cleanName}"!`);
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 h-full">
            {/* Left Column: Racer Identity, Scratch & Roblox Profile Switcher, 3D Skin Driver */}
            <div className="lg:col-span-5 flex flex-col gap-4">
                <div className="bg-zinc-900/80 border border-white/10 rounded-2xl p-4 flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                            <User className="w-4 h-4" /> Racer Profile & PFP Source
                        </span>
                        <span className="text-[10px] font-mono text-emerald-300">MC SKIN DRIVER</span>
                    </div>

                    <label className="flex flex-col gap-1 text-xs font-bold text-zinc-300">
                        In-Race Display Name
                        <input
                            type="text"
                            maxLength={20}
                            value={playerName}
                            onChange={(e) => setPlayerName(e.target.value)}
                            placeholder="Your racer name"
                            className="bg-zinc-950 border border-white/15 rounded-xl px-3 py-2 text-sm font-bold text-white focus:outline-none focus:border-amber-400"
                        />
                    </label>

                    {/* Switch Profile Source: Scratch <-> Roblox PFP <-> Custom */}
                    <div className="grid grid-cols-3 gap-1.5">
                        {([
                            { id: 'scratch', label: 'Scratch Profile' },
                            { id: 'roblox', label: 'Roblox Profile' },
                            { id: 'custom', label: 'Custom PFP' },
                        ] as const).map((src) => (
                            <button
                                key={src.id}
                                type="button"
                                onClick={() => {
                                    setProfileSource(src.id);
                                    if (src.id === 'scratch' && scratchProfile) {
                                        setPlayerName(scratchProfile.username);
                                        if (scratchProfile.pfpDataUrl) loadDataUrlOntoPfpCanvas(scratchProfile.pfpDataUrl);
                                    } else if (src.id === 'roblox' && robloxAvatar) {
                                        setPlayerName(robloxAvatar.displayName || robloxAvatar.username);
                                        if (robloxAvatar.headshotDataUrl) loadDataUrlOntoPfpCanvas(robloxAvatar.headshotDataUrl);
                                    }
                                }}
                                className={`py-2 px-2 rounded-xl border text-[11px] font-black uppercase tracking-wide transition cursor-pointer whitespace-nowrap ${
                                    profileSource === src.id
                                        ? src.id === 'scratch'
                                            ? 'bg-orange-500 text-black border-orange-300'
                                            : src.id === 'roblox'
                                              ? 'bg-cyan-500 text-black border-cyan-300'
                                              : 'bg-amber-500 text-black border-amber-300'
                                        : 'bg-zinc-950 border-white/10 text-zinc-300 hover:border-white/25'
                                }`}
                            >
                                {src.label}
                            </button>
                        ))}
                    </div>

                    {/* 3D Live Driver Rig Preview (64x64 Minecraft Skin) */}
                    <div className="rounded-xl bg-zinc-950 border border-white/10 p-2 flex flex-col items-center">
                        <canvas ref={preview3dRef} width={260} height={180} className="w-full h-[175px]" />
                    </div>
                </div>

                {/* Scratch (scratch.mit.edu) Lookup Card */}
                <div className="bg-zinc-900/80 border border-white/10 rounded-2xl p-4 flex flex-col gap-3">
                    <div className="text-xs font-black uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
                        <Globe className="w-4 h-4" /> Scratch Profile Lookup (scratch.mit.edu)
                    </div>
                    <form onSubmit={handleFetchScratch} className="flex gap-2">
                        <div className="relative flex-1">
                            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={scratchUsernameInput}
                                onChange={(e) => setScratchUsernameInput(e.target.value)}
                                placeholder="Scratch username (e.g. griffpatch)..."
                                className="w-full bg-zinc-950 border border-white/15 rounded-xl pl-9 pr-3 py-2 text-xs font-bold text-white focus:outline-none focus:border-orange-400"
                            />
                        </div>
                        <button
                            type="submit"
                            disabled={fetchingScratch}
                            className="px-3.5 py-2 rounded-xl bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-black text-xs font-black uppercase cursor-pointer shrink-0 whitespace-nowrap"
                        >
                            {fetchingScratch ? 'Loading...' : 'Import Scratch'}
                        </button>
                    </form>

                    {scratchProfile && (
                        <div className="bg-zinc-950/80 border border-orange-400/30 rounded-xl p-2.5 flex items-center justify-between gap-2.5">
                            <div className="flex items-center gap-2.5 min-w-0">
                                {scratchProfile.pfpDataUrl && (
                                    <img
                                        src={scratchProfile.pfpDataUrl}
                                        alt={scratchProfile.username}
                                        referrerPolicy="no-referrer"
                                        className="w-11 h-11 rounded-lg bg-zinc-900 border border-white/15 object-cover shrink-0"
                                    />
                                )}
                                <div className="min-w-0">
                                    <div className="text-xs font-black text-white truncate">@{scratchProfile.username}</div>
                                    <div className="text-[10px] text-orange-300">scratch.mit.edu #{scratchProfile.userId}</div>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    setProfileSource('scratch');
                                    setPlayerName(scratchProfile.username);
                                    if (scratchProfile.pfpDataUrl) loadDataUrlOntoPfpCanvas(scratchProfile.pfpDataUrl);
                                    onToast(`Switched profile to Scratch @${scratchProfile.username}`);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-orange-500/20 hover:bg-orange-500/30 border border-orange-400/40 text-orange-200 text-[10px] font-bold cursor-pointer shrink-0"
                            >
                                Use Profile
                            </button>
                        </div>
                    )}
                </div>

                {/* Roblox Profile Lookup Card */}
                <div className="bg-zinc-900/80 border border-white/10 rounded-2xl p-4 flex flex-col gap-3">
                    <div className="text-xs font-black uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4" /> Roblox Profile Lookup (Name & PFP)
                    </div>
                    <form onSubmit={handleFetchRoblox} className="flex gap-2">
                        <div className="relative flex-1">
                            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={robloxUsernameInput}
                                onChange={(e) => setRobloxUsernameInput(e.target.value)}
                                placeholder="Roblox username (e.g. Builderman)..."
                                className="w-full bg-zinc-950 border border-white/15 rounded-xl pl-9 pr-3 py-2 text-xs font-bold text-white focus:outline-none focus:border-cyan-400"
                            />
                        </div>
                        <button
                            type="submit"
                            disabled={fetchingRoblox}
                            className="px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-black text-xs font-black uppercase cursor-pointer shrink-0 whitespace-nowrap"
                        >
                            {fetchingRoblox ? 'Loading...' : 'Import Roblox'}
                        </button>
                    </form>

                    {robloxAvatar && (
                        <div className="bg-zinc-950/80 border border-cyan-400/30 rounded-xl p-2.5 flex items-center justify-between gap-2.5">
                            <div className="flex items-center gap-2.5 min-w-0">
                                {robloxAvatar.headshotDataUrl && (
                                    <img
                                        src={robloxAvatar.headshotDataUrl}
                                        alt={robloxAvatar.username}
                                        referrerPolicy="no-referrer"
                                        className="w-11 h-11 rounded-lg bg-zinc-900 border border-white/15 object-cover shrink-0"
                                    />
                                )}
                                <div className="min-w-0">
                                    <div className="text-xs font-black text-white truncate">{robloxAvatar.displayName}</div>
                                    <div className="text-[10px] text-cyan-300 truncate">@{robloxAvatar.username}</div>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    setProfileSource('roblox');
                                    setPlayerName(robloxAvatar.displayName || robloxAvatar.username);
                                    if (robloxAvatar.headshotDataUrl) loadDataUrlOntoPfpCanvas(robloxAvatar.headshotDataUrl);
                                    onToast(`Switched profile to Roblox @${robloxAvatar.username}`);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 text-[10px] font-bold cursor-pointer shrink-0"
                            >
                                Use Profile
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {/* Right Column: Interactive PFP Maker */}
            <div className="lg:col-span-7 bg-zinc-900/75 border border-white/10 rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                    <div className="flex items-center gap-2">
                        <Camera className="w-4 h-4 text-amber-400" />
                        <h3 className="text-sm font-black uppercase tracking-wider text-white">
                            Profile Picture (PFP) Maker
                        </h3>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                        <label className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 text-xs font-bold cursor-pointer">
                            <Upload className="w-3.5 h-3.5" /> Upload PFP File
                            <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                    handleUploadPfpFile(e.target.files?.[0]);
                                    e.target.value = '';
                                }}
                            />
                        </label>
                        <button
                            type="button"
                            onClick={() => void handleStampMcFace()}
                            className="px-2.5 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-xs font-bold cursor-pointer"
                        >
                            Stamp MC Face
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                const badge = generateInitialPfpDataUrl(playerName || 'P1', bgColor, brushColor);
                                loadDataUrlOntoPfpCanvas(badge);
                            }}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white cursor-pointer"
                        >
                            <RotateCcw className="w-3.5 h-3.5" /> Badge Reset
                        </button>
                    </div>
                </div>

                <div className="flex flex-col md:flex-row gap-5 items-center md:items-start">
                    {/* Paint Canvas + Circular Race Preview */}
                    <div className="flex flex-col items-center gap-3 shrink-0">
                        <div className="relative rounded-2xl overflow-hidden border-2 border-white/20 bg-zinc-950">
                            <canvas
                                ref={pfpCanvasRef}
                                width={256}
                                height={256}
                                className="w-[240px] h-[240px] cursor-crosshair block touch-none"
                                onPointerDown={(e) => {
                                    drawingRef.current = true;
                                    e.currentTarget.setPointerCapture(e.pointerId);
                                    const pt = getCanvasCoords(e.clientX, e.clientY);
                                    drawStroke(pt.x, pt.y, true);
                                }}
                                onPointerMove={(e) => {
                                    if (!drawingRef.current || tool === 'fill') return;
                                    const pt = getCanvasCoords(e.clientX, e.clientY);
                                    drawStroke(pt.x, pt.y, false);
                                }}
                                onPointerUp={() => {
                                    drawingRef.current = false;
                                    lastPtRef.current = null;
                                }}
                            />
                        </div>

                        <div className="flex items-center gap-3 bg-zinc-950/80 border border-white/10 rounded-2xl px-4 py-2.5">
                            <img
                                src={pfpDataUrl}
                                alt="Race Badge"
                                className="w-12 h-12 rounded-full border-2 object-cover"
                                style={{ borderColor: ringColor }}
                            />
                            <div>
                                <div className="text-[10px] font-bold uppercase text-zinc-400">
                                    In-Race Tag ({profileSource})
                                </div>
                                <div className="text-xs font-black text-white">{playerName || 'Player 1'}</div>
                            </div>
                        </div>
                    </div>

                    {/* Brush & Stamp Controls */}
                    <div className="flex-1 flex flex-col gap-3 w-full">
                        <div className="flex flex-wrap gap-1.5">
                            {([
                                { id: 'brush', icon: Pencil, label: 'Draw' },
                                { id: 'eraser', icon: Eraser, label: 'Erase' },
                                { id: 'fill', icon: PaintBucket, label: 'Fill Bg' },
                            ] as const).map(({ id, icon: Icon, label }) => (
                                <button
                                    key={id}
                                    type="button"
                                    onClick={() => setTool(id)}
                                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                                        tool === id
                                            ? 'bg-amber-500 text-black border-amber-300'
                                            : 'bg-zinc-950 border-white/10 text-zinc-300'
                                    }`}
                                >
                                    <Icon className="w-3.5 h-3.5" /> {label}
                                </button>
                            ))}
                        </div>

                        <div className="bg-zinc-950/75 border border-white/10 rounded-xl p-3 space-y-2.5">
                            <div className="flex items-center justify-between text-xs text-zinc-300">
                                <span>Brush Size</span>
                                <span className="font-mono font-bold text-amber-400">{brushSize}px</span>
                            </div>
                            <input
                                type="range"
                                min={2}
                                max={36}
                                value={brushSize}
                                onChange={(e) => setBrushSize(Number(e.target.value))}
                                className="w-full accent-amber-400 h-1.5"
                            />
                        </div>

                        <div className="bg-zinc-950/75 border border-white/10 rounded-xl p-3 space-y-2">
                            <div className="flex items-center justify-between text-xs text-zinc-300">
                                <span className="font-bold">Brush / Fill Color</span>
                                <input
                                    type="color"
                                    value={brushColor}
                                    onChange={(e) => setBrushColor(e.target.value)}
                                    className="w-8 h-6 bg-transparent border-0 cursor-pointer"
                                />
                            </div>
                            <div className="grid grid-cols-5 gap-1.5">
                                {PFP_COLORS.map((hex) => (
                                    <button
                                        key={hex}
                                        type="button"
                                        onClick={() => setBrushColor(hex)}
                                        className={`h-6 rounded-md border cursor-pointer ${
                                            brushColor.toLowerCase() === hex ? 'border-white scale-105' : 'border-white/20'
                                        }`}
                                        style={{ backgroundColor: hex }}
                                    />
                                ))}
                            </div>
                        </div>

                        <div className="bg-zinc-950/75 border border-white/10 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
                            <label className="flex items-center gap-2 text-xs text-zinc-300">
                                Bg
                                <input
                                    type="color"
                                    value={bgColor}
                                    onChange={(e) => setBgColor(e.target.value)}
                                    className="w-7 h-6 bg-transparent border-0 cursor-pointer"
                                />
                            </label>
                            <label className="flex items-center gap-2 text-xs text-zinc-300">
                                Ring
                                <input
                                    type="color"
                                    value={ringColor}
                                    onChange={(e) => setRingColor(e.target.value)}
                                    className="w-7 h-6 bg-transparent border-0 cursor-pointer"
                                />
                            </label>
                            <button
                                type="button"
                                onClick={handleApplyRingFrame}
                                className="px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white cursor-pointer"
                            >
                                Stamp Ring Border
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={handleSaveAll}
                            className="mt-auto flex items-center justify-center gap-2 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-black uppercase tracking-wider cursor-pointer shadow-lg"
                        >
                            <Check className="w-4 h-4" /> Save Profile, PFP & Minimap Icon
                        </button>
                    </div>
                </div>

                {/* Player Minimap Icon Picker */}
                <div className="bg-zinc-950/75 border border-white/10 rounded-2xl p-3.5 flex flex-col gap-3 mt-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <MapPin className="w-4 h-4 text-amber-400" />
                            <span className="text-xs font-black uppercase tracking-wider text-white">
                                Your Minimap Icon
                            </span>
                            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">
                                {minimapIconSource}
                            </span>
                        </div>
                        <div className="flex items-center gap-2">
                            <img
                                src={effectiveMinimapPreview}
                                alt="Minimap Icon Preview"
                                referrerPolicy="no-referrer"
                                className="w-9 h-9 rounded-full border-2 border-white shadow-[0_0_10px_rgba(245,158,11,0.6)] object-cover bg-zinc-900"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        <button
                            type="button"
                            onClick={() => setMinimapIconSource('pfp')}
                            className={`py-1.5 px-2 rounded-lg border text-[11px] font-bold cursor-pointer ${
                                minimapIconSource === 'pfp'
                                    ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                                    : 'bg-zinc-900 border-white/10 text-zinc-300'
                            }`}
                        >
                            Match PFP
                        </button>
                        <button
                            type="button"
                            onClick={() => void handleUseMcMinimapIcon()}
                            className={`py-1.5 px-2 rounded-lg border text-[11px] font-bold cursor-pointer ${
                                minimapIconSource === 'minecraft'
                                    ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                                    : 'bg-zinc-900 border-white/10 text-zinc-300'
                            }`}
                        >
                            MC Skin (64/128)
                        </button>
                        <label
                            className={`py-1.5 px-2 rounded-lg border text-[11px] font-bold cursor-pointer flex items-center justify-center gap-1 ${
                                minimapIconSource === 'png'
                                    ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200'
                                    : 'bg-zinc-900 border-white/10 text-zinc-300'
                            }`}
                        >
                            <Upload className="w-3 h-3" /> Upload PNG
                            <input
                                type="file"
                                accept="image/png,image/*"
                                className="hidden"
                                onChange={(e) => {
                                    handleUploadMinimapPng(e.target.files?.[0]);
                                    e.target.value = '';
                                }}
                            />
                        </label>
                        <button
                            type="button"
                            onClick={() => {
                                if (scratchProfile?.pfpDataUrl) {
                                    setMinimapIconSource('scratch');
                                    setMinimapIconDataUrl(scratchProfile.pfpDataUrl);
                                    setMinimapScratchInput(scratchProfile.username);
                                } else if (robloxAvatar?.headshotDataUrl) {
                                    setMinimapIconSource('roblox');
                                    setMinimapIconDataUrl(robloxAvatar.headshotDataUrl);
                                    setMinimapRobloxInput(robloxAvatar.username);
                                } else {
                                    onToast('Enter a Scratch or Roblox username below.');
                                }
                            }}
                            className="py-1.5 px-2 rounded-lg border bg-zinc-900 border-white/10 text-zinc-300 hover:border-white/25 text-[11px] font-bold cursor-pointer"
                        >
                            Use Profile Icon
                        </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <form onSubmit={handleFetchMinimapScratch} className="flex gap-1.5">
                            <input
                                type="text"
                                value={minimapScratchInput}
                                onChange={(e) => setMinimapScratchInput(e.target.value)}
                                placeholder="Scratch user for minimap..."
                                className="flex-1 min-w-0 bg-zinc-900 border border-white/15 rounded-lg px-2.5 py-1.5 text-[11px] text-white"
                            />
                            <button
                                type="submit"
                                disabled={fetchingMinimapIcon === 'scratch'}
                                className="px-2.5 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-black text-[10px] font-black uppercase cursor-pointer shrink-0"
                            >
                                {fetchingMinimapIcon === 'scratch' ? '...' : 'Scratch'}
                            </button>
                        </form>
                        <form onSubmit={handleFetchMinimapRoblox} className="flex gap-1.5">
                            <input
                                type="text"
                                value={minimapRobloxInput}
                                onChange={(e) => setMinimapRobloxInput(e.target.value)}
                                placeholder="Roblox user for minimap..."
                                className="flex-1 min-w-0 bg-zinc-900 border border-white/15 rounded-lg px-2.5 py-1.5 text-[11px] text-white"
                            />
                            <button
                                type="submit"
                                disabled={fetchingMinimapIcon === 'roblox'}
                                className="px-2.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-black text-[10px] font-black uppercase cursor-pointer shrink-0"
                            >
                                {fetchingMinimapIcon === 'roblox' ? '...' : 'Roblox'}
                            </button>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    );
};
