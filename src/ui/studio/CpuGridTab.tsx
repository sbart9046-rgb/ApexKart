import React, { useState } from 'react';
import { Users, RotateCcw, Upload, Sparkles, MapPin } from 'lucide-react';
import {
    defaultCpuSetups,
    extractMinecraftFacePfp,
    type CpuDrivingProfile,
    type CpuRacerSetup,
    type CustomKartSpec,
    type MinecraftSkinDef,
    type PlayerProfile,
    type RobloxAvatarData,
    type ScratchProfileData,
} from '../../engine/customContent';

interface CpuGridTabProps {
    cpuSetups: CpuRacerSetup[];
    globalCpuProfile: CpuDrivingProfile;
    skins: MinecraftSkinDef[];
    customKarts: CustomKartSpec[];
    playerProfile: PlayerProfile;
    equippedSkin: MinecraftSkinDef | undefined;
    onSaveProfile: (next: PlayerProfile) => void;
    onChangeCpuSetups: (list: CpuRacerSetup[]) => void;
    onChangeGlobalCpuProfile: (profile: CpuDrivingProfile) => void;
    onToast: (msg: string) => void;
}

const BUILTIN_VEHICLES: { ref: string; name: string }[] = [
    { ref: 'default_kart', name: 'Default Kart' },
    { ref: 'buggy', name: 'Tour Buggy' },
    { ref: 'ebike', name: 'Share E-Bike' },
    { ref: 'robotaxi', name: 'Robo Car' },
];

export const CpuGridTab: React.FC<CpuGridTabProps> = ({
    cpuSetups,
    globalCpuProfile,
    skins,
    customKarts,
    playerProfile,
    equippedSkin,
    onSaveProfile,
    onChangeCpuSetups,
    onChangeGlobalCpuProfile,
    onToast,
}) => {
    const [playerScratchInput, setPlayerScratchInput] = useState(
        playerProfile.minimapIconScratchUser || playerProfile.scratchUsername || '',
    );
    const [playerRobloxInput, setPlayerRobloxInput] = useState(
        playerProfile.minimapIconRobloxUser || playerProfile.robloxUsername || '',
    );
    const [cpuScratchInputs, setCpuScratchInputs] = useState<Record<number, string>>({});
    const [cpuRobloxInputs, setCpuRobloxInputs] = useState<Record<number, string>>({});
    const [loadingKey, setLoadingKey] = useState<string | null>(null);

    const updateRival = (idx: number, patch: Partial<CpuRacerSetup>) => {
        const next = cpuSetups.map((c, i) => (i === idx ? { ...c, ...patch } : c));
        onChangeCpuSetups(next);
    };

    const syncPfpFromSkin = async (idx: number, skinId: string, name: string) => {
        const skin = skins.find((s) => s.id === skinId) ?? skins[0];
        if (!skin?.dataUrl) return;
        const pfp = await extractMinecraftFacePfp(skin.dataUrl, name);
        updateRival(idx, {
            pfpDataUrl: pfp,
            minimapIconSource: 'minecraft',
            minimapIconDataUrl: pfp,
        });
        onToast(`CPU #${idx + 1} PFP & minimap icon set to Minecraft skin`);
    };

    const setCpuMinimapFromSkin = async (idx: number, skinId: string, name: string) => {
        const skin = skins.find((s) => s.id === skinId) ?? skins[0];
        if (!skin?.dataUrl) return;
        const icon = await extractMinecraftFacePfp(skin.dataUrl, name);
        updateRival(idx, { minimapIconSource: 'minecraft', minimapIconDataUrl: icon });
        onToast(`CPU #${idx + 1} minimap icon set to Minecraft skin!`);
    };

    const handleUploadCpuPfp = (idx: number, file: File | undefined) => {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            const url = typeof reader.result === 'string' ? reader.result : '';
            if (url) {
                updateRival(idx, { pfpDataUrl: url });
                onToast('Updated CPU profile picture!');
            }
        };
        reader.readAsDataURL(file);
    };

    const handleUploadCpuMinimapPng = (idx: number, file: File | undefined) => {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            const url = typeof reader.result === 'string' ? reader.result : '';
            if (url) {
                updateRival(idx, { minimapIconSource: 'png', minimapIconDataUrl: url });
                onToast(`CPU #${idx + 1} minimap icon updated from PNG!`);
            }
        };
        reader.readAsDataURL(file);
    };

    const handleFetchCpuScratch = async (idx: number, rawUser?: string) => {
        const uname = (rawUser ?? cpuScratchInputs[idx] ?? cpuSetups[idx]?.scratchUsername ?? '').trim();
        if (!uname) {
            onToast('Enter a Scratch username first.');
            return;
        }
        setLoadingKey(`cpu_scratch_${idx}`);
        try {
            const res = await fetch(`/api/scratch/user?username=${encodeURIComponent(uname)}`);
            const data = (await res.json()) as ScratchProfileData & { error?: string };
            if (!res.ok || !data.username || !data.pfpDataUrl) {
                onToast(data.error || 'Could not find Scratch user.');
                return;
            }
            updateRival(idx, {
                scratchUsername: data.username,
                minimapIconSource: 'scratch',
                minimapIconDataUrl: data.pfpDataUrl,
                pfpDataUrl: data.pfpDataUrl,
            });
            setCpuScratchInputs((prev) => ({ ...prev, [idx]: data.username }));
            onToast(`CPU #${idx + 1} minimap icon set to Scratch @${data.username}`);
        } catch {
            onToast('Failed to reach Scratch API.');
        } finally {
            setLoadingKey(null);
        }
    };

    const handleFetchCpuRoblox = async (idx: number, rawUser?: string) => {
        const uname = (rawUser ?? cpuRobloxInputs[idx] ?? cpuSetups[idx]?.robloxUsername ?? '').trim();
        if (!uname) {
            onToast('Enter a Roblox username first.');
            return;
        }
        setLoadingKey(`cpu_roblox_${idx}`);
        try {
            const res = await fetch(`/api/roblox/avatar?username=${encodeURIComponent(uname)}`);
            const data = (await res.json()) as RobloxAvatarData & { error?: string };
            if (!res.ok || !data.userId || !data.headshotDataUrl) {
                onToast(data.error || 'Could not find Roblox user.');
                return;
            }
            updateRival(idx, {
                robloxUsername: data.username,
                minimapIconSource: 'roblox',
                minimapIconDataUrl: data.headshotDataUrl,
                pfpDataUrl: data.headshotDataUrl,
            });
            setCpuRobloxInputs((prev) => ({ ...prev, [idx]: data.username }));
            onToast(`CPU #${idx + 1} minimap icon set to Roblox @${data.username}`);
        } catch {
            onToast('Failed to reach Roblox API.');
        } finally {
            setLoadingKey(null);
        }
    };

    const handlePlayerMinimapPng = (file: File | undefined) => {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            const url = typeof reader.result === 'string' ? reader.result : '';
            if (url) {
                onSaveProfile({
                    ...playerProfile,
                    minimapIconSource: 'png',
                    minimapIconDataUrl: url,
                });
                onToast('Your minimap icon updated from PNG!');
            }
        };
        reader.readAsDataURL(file);
    };

    const handlePlayerMinimapMc = async () => {
        if (!equippedSkin?.dataUrl) {
            onToast('No Minecraft skin equipped.');
            return;
        }
        const icon = await extractMinecraftFacePfp(equippedSkin.dataUrl, playerProfile.playerName || 'P1');
        onSaveProfile({
            ...playerProfile,
            minimapIconSource: 'minecraft',
            minimapIconDataUrl: icon,
        });
        onToast('Your minimap icon set to Minecraft skin!');
    };

    const handlePlayerMinimapScratch = async () => {
        const uname = playerScratchInput.trim();
        if (!uname) {
            onToast('Enter a Scratch username first.');
            return;
        }
        setLoadingKey('player_scratch');
        try {
            const res = await fetch(`/api/scratch/user?username=${encodeURIComponent(uname)}`);
            const data = (await res.json()) as ScratchProfileData & { error?: string };
            if (!res.ok || !data.username || !data.pfpDataUrl) {
                onToast(data.error || 'Could not load Scratch avatar.');
                return;
            }
            onSaveProfile({
                ...playerProfile,
                minimapIconSource: 'scratch',
                minimapIconDataUrl: data.pfpDataUrl,
                minimapIconScratchUser: data.username,
            });
            setPlayerScratchInput(data.username);
            onToast(`Your minimap icon set to Scratch @${data.username}`);
        } catch {
            onToast('Failed to reach Scratch API.');
        } finally {
            setLoadingKey(null);
        }
    };

    const handlePlayerMinimapRoblox = async () => {
        const uname = playerRobloxInput.trim();
        if (!uname) {
            onToast('Enter a Roblox username first.');
            return;
        }
        setLoadingKey('player_roblox');
        try {
            const res = await fetch(`/api/roblox/avatar?username=${encodeURIComponent(uname)}`);
            const data = (await res.json()) as RobloxAvatarData & { error?: string };
            if (!res.ok || !data.userId || !data.headshotDataUrl) {
                onToast(data.error || 'Could not load Roblox avatar.');
                return;
            }
            onSaveProfile({
                ...playerProfile,
                minimapIconSource: 'roblox',
                minimapIconDataUrl: data.headshotDataUrl,
                minimapIconRobloxUser: data.username,
            });
            setPlayerRobloxInput(data.username);
            onToast(`Your minimap icon set to Roblox @${data.username}`);
        } catch {
            onToast('Failed to reach Roblox API.');
        } finally {
            setLoadingKey(null);
        }
    };

    const allVehicleOptions = [
        ...BUILTIN_VEHICLES,
        ...customKarts.map((k) => ({
            ref: `custom:${k.id}`,
            name: `Custom ${k.vehicleClass === 'bike' ? 'Bike' : 'Kart'}: ${k.name}`,
        })),
    ];

    const playerIconPreview =
        playerProfile.minimapIconSource === 'pfp'
            ? playerProfile.pfpDataUrl
            : playerProfile.minimapIconDataUrl || playerProfile.pfpDataUrl;

    return (
        <div className="flex flex-col gap-4">
            {/* Player Minimap Icon Quick Strip */}
            <div className="bg-zinc-900/85 border border-amber-400/25 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <img
                        src={playerIconPreview}
                        alt="Your Minimap Icon"
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-full border-2 border-white shadow-[0_0_12px_rgba(245,158,11,0.55)] object-cover bg-zinc-950 shrink-0"
                    />
                    <div>
                        <div className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5" /> Your Minimap Icon ({playerProfile.minimapIconSource ?? 'pfp'})
                        </div>
                        <div className="text-[11px] text-zinc-400">
                            Set your minimap marker from PNG, Minecraft skin, Scratch, or Roblox
                        </div>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={() => void handlePlayerMinimapMc()}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-[11px] font-bold cursor-pointer"
                    >
                        MC Skin
                    </button>
                    <label className="px-2.5 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 text-[11px] font-bold cursor-pointer flex items-center gap-1">
                        <Upload className="w-3 h-3" /> PNG
                        <input
                            type="file"
                            accept="image/png,image/*"
                            className="hidden"
                            onChange={(e) => {
                                handlePlayerMinimapPng(e.target.files?.[0]);
                                e.target.value = '';
                            }}
                        />
                    </label>
                    <div className="flex items-center gap-1">
                        <input
                            type="text"
                            value={playerScratchInput}
                            onChange={(e) => setPlayerScratchInput(e.target.value)}
                            placeholder="Scratch user..."
                            className="w-28 bg-zinc-950 border border-white/15 rounded-lg px-2 py-1 text-[11px] text-white"
                        />
                        <button
                            type="button"
                            disabled={loadingKey === 'player_scratch'}
                            onClick={() => void handlePlayerMinimapScratch()}
                            className="px-2 py-1 rounded-lg bg-orange-500 hover:bg-orange-400 text-black text-[10px] font-black uppercase cursor-pointer"
                        >
                            Scratch
                        </button>
                    </div>
                    <div className="flex items-center gap-1">
                        <input
                            type="text"
                            value={playerRobloxInput}
                            onChange={(e) => setPlayerRobloxInput(e.target.value)}
                            placeholder="Roblox user..."
                            className="w-28 bg-zinc-950 border border-white/15 rounded-lg px-2 py-1 text-[11px] text-white"
                        />
                        <button
                            type="button"
                            disabled={loadingKey === 'player_roblox'}
                            onClick={() => void handlePlayerMinimapRoblox()}
                            className="px-2 py-1 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-black text-[10px] font-black uppercase cursor-pointer"
                        >
                            Roblox
                        </button>
                    </div>
                </div>
            </div>

            {/* Global CPU settings for built-in courses */}
            <div className="bg-zinc-900/80 border border-white/10 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2.5">
                    <Users className="w-5 h-5 text-amber-400" />
                    <div>
                        <div className="text-sm font-bold text-white">Default CPU Grid (Built-In Courses)</div>
                        <div className="text-xs text-zinc-400">
                            Custom courses use their own per-course CPU AI profile configured in Course & CPU AI.
                        </div>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-2 text-xs text-zinc-300 font-bold">
                        Racers:
                        <select
                            value={globalCpuProfile.cpuCount}
                            onChange={(e) =>
                                onChangeGlobalCpuProfile({ ...globalCpuProfile, cpuCount: Number(e.target.value) })
                            }
                            className="bg-zinc-950 border border-white/15 rounded-lg px-2.5 py-1 text-white"
                        >
                            {[0, 1, 2, 3, 4, 5, 6, 7].map((n) => (
                                <option key={n} value={n}>
                                    {n} CPU{n === 1 ? '' : 's'}
                                </option>
                            ))}
                        </select>
                    </label>

                    <label className="flex items-center gap-2 text-xs text-zinc-300 font-bold">
                        Difficulty:
                        <select
                            value={globalCpuProfile.difficulty}
                            onChange={(e) =>
                                onChangeGlobalCpuProfile({
                                    ...globalCpuProfile,
                                    difficulty: e.target.value as CpuDrivingProfile['difficulty'],
                                })
                            }
                            className="bg-zinc-950 border border-white/15 rounded-lg px-2.5 py-1 text-white uppercase"
                        >
                            <option value="chill">Chill</option>
                            <option value="standard">Standard</option>
                            <option value="pro">Pro</option>
                            <option value="insane">Insane</option>
                        </select>
                    </label>

                    <button
                        onClick={() => {
                            onChangeCpuSetups(defaultCpuSetups(7));
                            onToast('CPU grid reset to defaults');
                        }}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white cursor-pointer"
                    >
                        <RotateCcw className="w-3.5 h-3.5" /> Reset Lineup
                    </button>
                </div>
            </div>

            {/* 7 CPU Rival Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {cpuSetups.slice(0, 7).map((cpu, idx) => {
                    const skinObj = skins.find((s) => s.id === cpu.skinId) ?? skins[0];
                    const activeInRace = idx < globalCpuProfile.cpuCount;
                    const minimapIcon = cpu.minimapIconDataUrl || cpu.pfpDataUrl || skinObj?.dataUrl;
                    const scratchVal = cpuScratchInputs[idx] ?? cpu.scratchUsername ?? '';
                    const robloxVal = cpuRobloxInputs[idx] ?? cpu.robloxUsername ?? '';

                    return (
                        <div
                            key={idx}
                            className={`rounded-2xl border p-3.5 flex flex-col gap-2.5 ${
                                activeInRace
                                    ? 'bg-zinc-900/90 border-white/15'
                                    : 'bg-zinc-950/60 border-white/5 opacity-65'
                            }`}
                        >
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-black uppercase tracking-wider text-amber-400">
                                    CPU Slot #{idx + 1}
                                </span>
                                <span className="text-[10px] font-bold text-zinc-400">
                                    {activeInRace ? 'IN GRID' : 'BENCHED'}
                                </span>
                            </div>

                            <div className="flex items-center gap-2.5">
                                <img
                                    src={cpu.pfpDataUrl || skinObj?.dataUrl}
                                    alt={cpu.name}
                                    referrerPolicy="no-referrer"
                                    className="w-10 h-10 rounded-full bg-zinc-950 border-2 border-cyan-400/50 shrink-0 object-cover"
                                />
                                <input
                                    type="text"
                                    value={cpu.name}
                                    onChange={(e) => updateRival(idx, { name: e.target.value })}
                                    className="w-full bg-zinc-950 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs font-bold text-white"
                                />
                            </div>

                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => void syncPfpFromSkin(idx, cpu.skinId, cpu.name)}
                                    className="flex-1 flex items-center justify-center gap-1 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-bold text-zinc-200 cursor-pointer"
                                    title="Use skin face as CPU PFP"
                                >
                                    <Sparkles className="w-3 h-3 text-emerald-400" /> Face PFP
                                </button>
                                <label className="flex-1 flex items-center justify-center gap-1 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-[10px] font-bold text-cyan-200 cursor-pointer">
                                    <Upload className="w-3 h-3" /> PFP Photo
                                    <input
                                        type="file"
                                        accept="image/*"
                                        className="hidden"
                                        onChange={(e) => {
                                            handleUploadCpuPfp(idx, e.target.files?.[0]);
                                            e.target.value = '';
                                        }}
                                    />
                                </label>
                            </div>

                            {/* CPU Minimap Icon Section */}
                            <div className="bg-zinc-950/80 border border-white/10 rounded-xl p-2 flex flex-col gap-1.5">
                                <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-bold uppercase text-sky-300 flex items-center gap-1">
                                        <MapPin className="w-3 h-3" /> Minimap Icon
                                    </span>
                                    <div className="flex items-center gap-1.5">
                                        <span className="text-[9px] uppercase text-zinc-400">
                                            {cpu.minimapIconSource ?? 'pfp'}
                                        </span>
                                        <img
                                            src={minimapIcon}
                                            alt={`${cpu.name} minimap`}
                                            referrerPolicy="no-referrer"
                                            className="w-6 h-6 rounded-full border border-sky-400 object-cover bg-zinc-900"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-1">
                                    <button
                                        type="button"
                                        onClick={() => void setCpuMinimapFromSkin(idx, cpu.skinId, cpu.name)}
                                        className="py-1 px-1.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-[10px] font-bold text-emerald-200 cursor-pointer"
                                    >
                                        MC Skin
                                    </button>
                                    <label className="py-1 px-1.5 rounded bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-[10px] font-bold text-sky-200 cursor-pointer text-center">
                                        Upload PNG
                                        <input
                                            type="file"
                                            accept="image/png,image/*"
                                            className="hidden"
                                            onChange={(e) => {
                                                handleUploadCpuMinimapPng(idx, e.target.files?.[0]);
                                                e.target.value = '';
                                            }}
                                        />
                                    </label>
                                </div>

                                <div className="flex gap-1">
                                    <input
                                        type="text"
                                        value={scratchVal}
                                        onChange={(e) =>
                                            setCpuScratchInputs((prev) => ({ ...prev, [idx]: e.target.value }))
                                        }
                                        placeholder="Scratch user..."
                                        className="flex-1 min-w-0 bg-zinc-900 border border-white/10 rounded px-1.5 py-1 text-[10px] text-white"
                                    />
                                    <button
                                        type="button"
                                        disabled={loadingKey === `cpu_scratch_${idx}`}
                                        onClick={() => void handleFetchCpuScratch(idx, scratchVal)}
                                        className="px-2 py-1 rounded bg-orange-500 hover:bg-orange-400 text-black text-[9px] font-black uppercase cursor-pointer shrink-0"
                                    >
                                        Scratch
                                    </button>
                                </div>

                                <div className="flex gap-1">
                                    <input
                                        type="text"
                                        value={robloxVal}
                                        onChange={(e) =>
                                            setCpuRobloxInputs((prev) => ({ ...prev, [idx]: e.target.value }))
                                        }
                                        placeholder="Roblox user..."
                                        className="flex-1 min-w-0 bg-zinc-900 border border-white/10 rounded px-1.5 py-1 text-[10px] text-white"
                                    />
                                    <button
                                        type="button"
                                        disabled={loadingKey === `cpu_roblox_${idx}`}
                                        onClick={() => void handleFetchCpuRoblox(idx, robloxVal)}
                                        className="px-2 py-1 rounded bg-cyan-500 hover:bg-cyan-400 text-black text-[9px] font-black uppercase cursor-pointer shrink-0"
                                    >
                                        Roblox
                                    </button>
                                </div>
                            </div>

                            <label className="flex flex-col gap-1 text-[11px] text-zinc-400 font-semibold">
                                Minecraft Skin (64×64 / 128×128)
                                <select
                                    value={cpu.skinId}
                                    onChange={(e) => updateRival(idx, { skinId: e.target.value })}
                                    className="bg-zinc-950 border border-white/15 rounded-lg px-2 py-1.5 text-xs text-white"
                                >
                                    {skins.map((s) => (
                                        <option key={s.id} value={s.id}>
                                            {s.name}
                                        </option>
                                    ))}
                                </select>
                            </label>

                            <label className="flex flex-col gap-1 text-[11px] text-zinc-400 font-semibold">
                                Kart / Bike Vehicle
                                <select
                                    value={cpu.vehicleRef}
                                    onChange={(e) => updateRival(idx, { vehicleRef: e.target.value })}
                                    className="bg-zinc-950 border border-white/15 rounded-lg px-2 py-1.5 text-xs text-white"
                                >
                                    {allVehicleOptions.map((v) => (
                                        <option key={v.ref} value={v.ref}>
                                            {v.name}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};
