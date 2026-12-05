import React, { useState } from 'react';
import { Globe, Music, Pencil, Search, Sparkles, Trash2, Upload, User, Volume2, VolumeX, X } from 'lucide-react';
import {
    createDefaultProfile,
    generateInitialPfpDataUrl,
    type LicenseSlot,
    type MinecraftSkinDef,
    type ProfileSource,
    type RobloxAvatarData,
    type ScratchProfileData,
} from '../engine/customContent';

interface LicenseSelectScreenProps {
    licenses: LicenseSlot[];
    activeLicenseIdx: number;
    skins: MinecraftSkinDef[];
    isMuted: boolean;
    licenseMusicName: string;
    onSelectAndEnter: (slotIdx: number) => void;
    onSaveLicense: (slot: LicenseSlot) => void;
    onDeleteLicense: (slotIdx: number) => void;
    onOpenAudioStudio: () => void;
    onToggleSound: () => void;
    onToast: (msg: string) => void;
}

const LICENSE_GRID_CELLS = Array.from({ length: 15 });

export const LicenseSelectScreen: React.FC<LicenseSelectScreenProps> = ({
    licenses,
    activeLicenseIdx,
    skins,
    isMuted,
    licenseMusicName,
    onSelectAndEnter,
    onSaveLicense,
    onDeleteLicense,
    onOpenAudioStudio,
    onToggleSound,
    onToast,
}) => {
    const [editingSlotIdx, setEditingSlotIdx] = useState<number | null>(null);
    const [draftName, setDraftName] = useState('Player 1');
    const [draftSource, setDraftSource] = useState<ProfileSource>('custom');
    const [draftPfp, setDraftPfp] = useState('');
    const [scratchInput, setScratchInput] = useState('');
    const [scratchData, setScratchData] = useState<ScratchProfileData | null>(null);
    const [robloxInput, setRobloxInput] = useState('');
    const [robloxData, setRobloxData] = useState<RobloxAvatarData | null>(null);
    const [loadingLookup, setLoadingLookup] = useState<'scratch' | 'roblox' | null>(null);

    const openEditorForSlot = (slot: LicenseSlot) => {
        setEditingSlotIdx(slot.slotIdx);
        const defName = slot.empty ? `Racer ${slot.slotIdx + 1}` : slot.profile.playerName;
        setDraftName(defName);
        setDraftSource(slot.profile.profileSource ?? 'custom');
        setDraftPfp(
            slot.empty
                ? generateInitialPfpDataUrl(defName, '#2563eb', '#ffffff')
                : slot.profile.pfpDataUrl || generateInitialPfpDataUrl(defName, '#f59e0b', '#ffffff'),
        );
        setScratchInput(slot.profile.scratchUsername || '');
        setScratchData(slot.profile.scratchProfile ?? null);
        setRobloxInput(slot.profile.robloxUsername || '');
        setRobloxData(slot.profile.robloxAvatar ?? null);
    };

    const handleScratchLookup = async (e: React.FormEvent) => {
        e.preventDefault();
        const uname = scratchInput.trim();
        if (!uname) {
            onToast('Type a scratch.mit.edu username.');
            return;
        }
        setLoadingLookup('scratch');
        try {
            const res = await fetch(`/api/scratch/user?username=${encodeURIComponent(uname)}`);
            const data = (await res.json()) as ScratchProfileData & { error?: string };
            if (!res.ok || !data.username) {
                onToast(data.error || 'Scratch user not found.');
                return;
            }
            setScratchData(data);
            setDraftSource('scratch');
            setDraftName(data.username);
            if (data.pfpDataUrl) setDraftPfp(data.pfpDataUrl);
            onToast(`Imported Scratch profile @${data.username}`);
        } catch {
            onToast('Failed to reach Scratch API.');
        } finally {
            setLoadingLookup(null);
        }
    };

    const handleRobloxLookup = async (e: React.FormEvent) => {
        e.preventDefault();
        const uname = robloxInput.trim();
        if (!uname) {
            onToast('Type a Roblox username.');
            return;
        }
        setLoadingLookup('roblox');
        try {
            const res = await fetch(`/api/roblox/avatar?username=${encodeURIComponent(uname)}`);
            const data = (await res.json()) as RobloxAvatarData & { error?: string };
            if (!res.ok || !data.userId) {
                onToast(data.error || 'Roblox user not found.');
                return;
            }
            setRobloxData(data);
            setDraftSource('roblox');
            setDraftName(data.displayName || data.username);
            if (data.headshotDataUrl) setDraftPfp(data.headshotDataUrl);
            onToast(`Imported Roblox profile @${data.username}`);
        } catch {
            onToast('Failed to reach Roblox API.');
        } finally {
            setLoadingLookup(null);
        }
    };

    const handleUploadPfp = (file: File | undefined) => {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            const url = typeof reader.result === 'string' ? reader.result : '';
            if (url) {
                setDraftSource('custom');
                setDraftPfp(url);
                onToast('Loaded custom PFP image!');
            }
        };
        reader.readAsDataURL(file);
    };

    const handleSaveEditor = (enterAfter: boolean) => {
        if (editingSlotIdx === null) return;
        const existing = licenses[editingSlotIdx];
        const cleanName = draftName.trim() || `Racer ${editingSlotIdx + 1}`;
        const finalPfp = draftPfp || generateInitialPfpDataUrl(cleanName, '#2563eb', '#ffffff');
        const nextSlot: LicenseSlot = {
            slotIdx: editingSlotIdx,
            empty: false,
            createdAt: existing?.createdAt || Date.now(),
            vr: existing?.vr ?? 5000,
            wins: existing?.wins ?? 0,
            trialsCompleted: existing?.trialsCompleted ?? 0,
            equippedSkinId: existing?.equippedSkinId || skins[0]!.id,
            selectedVehicleRef: existing?.selectedVehicleRef || 'default_kart',
            profile: {
                ...createDefaultProfile(cleanName),
                playerName: cleanName,
                driverType: 'minecraft',
                profileSource: draftSource,
                scratchUsername: scratchData?.username || scratchInput.trim(),
                scratchProfile: scratchData,
                robloxUsername: robloxData?.username || robloxInput.trim(),
                robloxAvatar: robloxData,
                pfpDataUrl: finalPfp,
            },
        };
        onSaveLicense(nextSlot);
        const savedIdx = editingSlotIdx;
        setEditingSlotIdx(null);
        if (enterAfter) {
            onSelectAndEnter(savedIdx);
        } else {
            onToast(`Saved Licence #${savedIdx + 1}`);
        }
    };

    return (
        <div
            className="fixed inset-0 z-30 flex flex-col overflow-hidden select-none"
            style={{
                background:
                    'repeating-linear-gradient(to bottom, #ffffff 0px, #ffffff 5px, #cdd1db 5px, #cdd1db 8px)',
            }}
        >
            {/* Classic "Select Licence" Top Chrome with #9ca3db Periwinkle Curved Border */}
            <header className="relative bg-white/90 pt-3 pb-2 px-6 shrink-0">
                <div className="flex items-center justify-between gap-3">
                    <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-600 drop-shadow-[0_1px_0_rgba(255,255,255,0.9)]">
                        Select Licence
                    </h1>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={onOpenAudioStudio}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-100 hover:bg-indigo-200 border border-indigo-300 text-indigo-900 text-xs font-bold shadow-sm cursor-pointer whitespace-nowrap"
                        >
                            <Music className="w-3.5 h-3.5" />
                            <span>Music: {licenseMusicName}</span>
                        </button>
                        <button
                            type="button"
                            onClick={onToggleSound}
                            className="p-2 rounded-xl bg-zinc-200 hover:bg-zinc-300 border border-zinc-400/60 text-zinc-800 cursor-pointer"
                            title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
                        >
                            {isMuted ? <VolumeX className="w-4 h-4 text-red-600" /> : <Volume2 className="w-4 h-4" />}
                        </button>
                    </div>
                </div>

                {/* Stepped periwinkle divider curve matching reference */}
                <svg
                    viewBox="0 0 1000 32"
                    preserveAspectRatio="none"
                    className="w-full h-7 mt-1 -mb-4 pointer-events-none"
                >
                    <path
                        d="M 0 26 L 265 26 Q 290 26 305 14 Q 318 4 345 4 L 1000 4"
                        fill="none"
                        stroke="#9ca3db"
                        strokeWidth="6"
                    />
                </svg>
            </header>

            {/* Center 2x2 Classic Metallic/Blue Licence Cards Grid */}
            <main className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 flex items-center justify-center">
                <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
                    {licenses.map((slot) => {
                        const isSelected = !slot.empty && slot.slotIdx === activeLicenseIdx;
                        const sourceLabel =
                            slot.profile.profileSource === 'scratch'
                                ? `Scratch @${slot.profile.scratchUsername || slot.profile.playerName}`
                                : slot.profile.profileSource === 'roblox'
                                  ? `Roblox @${slot.profile.robloxUsername || slot.profile.playerName}`
                                  : 'Custom Licence';

                        return (
                            <div
                                key={slot.slotIdx}
                                onClick={() => {
                                    if (slot.empty) {
                                        openEditorForSlot(slot);
                                    } else {
                                        onSelectAndEnter(slot.slotIdx);
                                    }
                                }}
                                className={`group relative rounded-xl p-2 cursor-pointer transition-transform hover:scale-[1.02] shadow-[0_8px_20px_rgba(15,23,42,0.28)] border-[3px] ${
                                    isSelected
                                        ? 'border-amber-400 ring-4 ring-amber-300/60'
                                        : 'border-zinc-500 hover:border-indigo-400'
                                }`}
                                style={{
                                    background: 'linear-gradient(145deg, #d7dde8 0%, #8e96a6 45%, #5b6270 100%)',
                                }}
                            >
                                {/* Inner Metallic Navy License Plate Surface */}
                                <div
                                    className="rounded-lg p-2.5 sm:p-3 border border-zinc-700 flex flex-col gap-2"
                                    style={{
                                        background: 'linear-gradient(180deg, #0b1644 0%, #102a7a 60%, #1a47ad 100%)',
                                    }}
                                >
                                    {/* Top Row: Left PFP/NEW Box + Right Name & Subtitle Bars */}
                                    <div className="grid grid-cols-12 gap-2.5 items-stretch">
                                        <div className="col-span-4 aspect-[4/3] rounded border-2 border-zinc-300/80 bg-[#071033] flex items-center justify-center overflow-hidden shadow-inner">
                                            {slot.empty ? (
                                                <span className="text-lg sm:text-xl font-black tracking-wider text-white drop-shadow-[0_0_8px_rgba(147,197,253,0.95)]">
                                                    NEW
                                                </span>
                                            ) : slot.profile.pfpDataUrl ? (
                                                <img
                                                    src={slot.profile.pfpDataUrl}
                                                    alt={slot.profile.playerName}
                                                    referrerPolicy="no-referrer"
                                                    className="w-full h-full object-cover"
                                                />
                                            ) : (
                                                <User className="w-8 h-8 text-sky-200" />
                                            )}
                                        </div>

                                        <div className="col-span-8 flex flex-col justify-between gap-1.5">
                                            <div className="bg-[#091b66] border border-sky-300/35 rounded px-2.5 py-1.5 flex items-center justify-between gap-1">
                                                <span className="text-sm sm:text-base font-black text-white truncate">
                                                    {slot.empty ? `Empty Slot ${slot.slotIdx + 1}` : slot.profile.playerName}
                                                </span>
                                                {!slot.empty && (
                                                    <div className="flex items-center gap-1 shrink-0">
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                openEditorForSlot(slot);
                                                            }}
                                                            className="p-1 rounded bg-white/15 hover:bg-white/30 text-white"
                                                            title="Edit / Switch Profile"
                                                        >
                                                            <Pencil className="w-3 h-3" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                onDeleteLicense(slot.slotIdx);
                                                                onToast(`Cleared Licence #${slot.slotIdx + 1}`);
                                                            }}
                                                            className="p-1 rounded bg-red-500/25 hover:bg-red-500/50 text-red-100"
                                                            title="Erase Licence"
                                                        >
                                                            <Trash2 className="w-3 h-3" />
                                                        </button>
                                                    </div>
                                                )}
                                            </div>

                                            <div className="bg-zinc-900/90 border border-zinc-400/35 rounded px-2.5 py-1 flex items-center justify-between text-[11px] font-bold text-zinc-200">
                                                <span className="truncate">
                                                    {slot.empty ? 'Click to create profile' : sourceLabel}
                                                </span>
                                                {!slot.empty && (
                                                    <span className="font-mono text-amber-300 ml-2 shrink-0">
                                                        {slot.vr} VR
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Bottom Signature Blue & Teal Data Grid */}
                                    <div className="grid grid-cols-12 gap-2 items-stretch">
                                        <div className="col-span-4 flex flex-col gap-1">
                                            <div className="h-4 rounded-sm bg-gradient-to-r from-sky-700 to-blue-500 border border-sky-300/30 px-1.5 text-[9px] font-black text-white flex items-center justify-between">
                                                <span>WINS</span>
                                                <span>{slot.empty ? '-' : slot.wins}</span>
                                            </div>
                                            <div className="h-4 rounded-sm bg-gradient-to-r from-sky-700 to-blue-500 border border-sky-300/30 px-1.5 text-[9px] font-black text-white flex items-center justify-between">
                                                <span>TRIALS</span>
                                                <span>{slot.empty ? '-' : slot.trialsCompleted}</span>
                                            </div>
                                            <div className="h-4 rounded-sm bg-gradient-to-r from-sky-700 to-blue-500 border border-sky-300/30 px-1.5 text-[9px] font-black text-white flex items-center justify-between">
                                                <span>SLOT</span>
                                                <span>0{slot.slotIdx + 1}</span>
                                            </div>
                                        </div>

                                        <div className="col-span-8 grid grid-cols-6 gap-1">
                                            {LICENSE_GRID_CELLS.map((_, i) => {
                                                const topRow = i < 6;
                                                const isTeal = topRow && i >= 3;
                                                const filled = !slot.empty && ((slot.wins > 0 && i < slot.wins) || i === 0);
                                                return (
                                                    <div
                                                        key={i}
                                                        className={`h-4 rounded-[2px] border border-white/25 ${
                                                            topRow
                                                                ? isTeal
                                                                    ? 'bg-emerald-700/90'
                                                                    : 'bg-sky-500/85'
                                                                : filled
                                                                  ? 'bg-indigo-400/90'
                                                                  : 'bg-indigo-800/75'
                                                        }`}
                                                    />
                                                );
                                            })}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </main>

            {/* Footer hint */}
            <footer className="bg-white/90 border-t-4 border-[#9ca3db] px-6 py-2.5 flex items-center justify-between text-xs font-bold text-zinc-600 shrink-0">
                <span>Click any Licence card to play, or use Edit to switch between Scratch, Roblox, or Custom PFP.</span>
                <span className="hidden sm:inline text-indigo-700">64×64 &amp; 128×128 Minecraft Driver System Active</span>
            </footer>

            {/* Inline Create / Switch Profile Modal */}
            {editingSlotIdx !== null && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/75">
                    <div className="w-full max-w-lg bg-zinc-900 border border-white/20 rounded-2xl p-5 text-white shadow-2xl flex flex-col gap-4 max-h-[92vh] overflow-y-auto">
                        <div className="flex items-center justify-between border-b border-white/10 pb-3">
                            <div className="flex items-center gap-2">
                                <Sparkles className="w-4 h-4 text-amber-400" />
                                <h2 className="text-base font-black uppercase">
                                    Configure Licence #{editingSlotIdx + 1}
                                </h2>
                            </div>
                            <button
                                type="button"
                                onClick={() => setEditingSlotIdx(null)}
                                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Preview + Name */}
                        <div className="flex items-center gap-3.5 bg-zinc-950/80 border border-white/10 rounded-xl p-3">
                            <img
                                src={draftPfp || generateInitialPfpDataUrl(draftName, '#2563eb', '#ffffff')}
                                alt="Licence PFP"
                                referrerPolicy="no-referrer"
                                className="w-16 h-16 rounded-xl border-2 border-amber-400 object-cover shrink-0 bg-zinc-900"
                            />
                            <div className="flex-1 min-w-0">
                                <label className="block text-[11px] font-bold text-zinc-400 uppercase mb-1">
                                    Licence Display Name
                                </label>
                                <input
                                    type="text"
                                    maxLength={20}
                                    value={draftName}
                                    onChange={(e) => setDraftName(e.target.value)}
                                    className="w-full bg-zinc-900 border border-white/15 rounded-lg px-3 py-1.5 text-sm font-bold text-white"
                                />
                            </div>
                        </div>

                        {/* Scratch Lookup */}
                        <form onSubmit={handleScratchLookup} className="bg-zinc-950/80 border border-orange-400/25 rounded-xl p-3 space-y-2">
                            <div className="text-xs font-black uppercase text-orange-400 flex items-center gap-1.5">
                                <Globe className="w-3.5 h-3.5" /> Use Scratch Profile (scratch.mit.edu)
                            </div>
                            <div className="flex gap-2">
                                <div className="relative flex-1">
                                    <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                                    <input
                                        type="text"
                                        value={scratchInput}
                                        onChange={(e) => setScratchInput(e.target.value)}
                                        placeholder="Scratch username..."
                                        className="w-full bg-zinc-900 border border-white/15 rounded-lg pl-8 pr-2.5 py-1.5 text-xs font-bold text-white"
                                    />
                                </div>
                                <button
                                    type="submit"
                                    disabled={loadingLookup !== null}
                                    className="px-3 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-400 text-black text-xs font-black uppercase cursor-pointer whitespace-nowrap"
                                >
                                    {loadingLookup === 'scratch' ? '...' : 'Fetch Scratch'}
                                </button>
                            </div>
                        </form>

                        {/* Roblox Lookup (PFP/Name only) */}
                        <form onSubmit={handleRobloxLookup} className="bg-zinc-950/80 border border-cyan-400/25 rounded-xl p-3 space-y-2">
                            <div className="text-xs font-black uppercase text-cyan-300 flex items-center gap-1.5">
                                <Sparkles className="w-3.5 h-3.5" /> Use Roblox Profile (Name & PFP Only)
                            </div>
                            <div className="flex gap-2">
                                <div className="relative flex-1">
                                    <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                                    <input
                                        type="text"
                                        value={robloxInput}
                                        onChange={(e) => setRobloxInput(e.target.value)}
                                        placeholder="Roblox username..."
                                        className="w-full bg-zinc-900 border border-white/15 rounded-lg pl-8 pr-2.5 py-1.5 text-xs font-bold text-white"
                                    />
                                </div>
                                <button
                                    type="submit"
                                    disabled={loadingLookup !== null}
                                    className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-black text-xs font-black uppercase cursor-pointer whitespace-nowrap"
                                >
                                    {loadingLookup === 'roblox' ? '...' : 'Fetch Roblox'}
                                </button>
                            </div>
                        </form>

                        {/* Upload Custom PFP File */}
                        <div className="flex items-center justify-between gap-2">
                            <label className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white cursor-pointer">
                                <Upload className="w-3.5 h-3.5" /> Upload Custom PFP
                                <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) => {
                                        handleUploadPfp(e.target.files?.[0]);
                                        e.target.value = '';
                                    }}
                                />
                            </label>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => handleSaveEditor(false)}
                                    className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-white cursor-pointer"
                                >
                                    Save Only
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleSaveEditor(true)}
                                    className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-black uppercase cursor-pointer"
                                >
                                    Save & Play →
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
