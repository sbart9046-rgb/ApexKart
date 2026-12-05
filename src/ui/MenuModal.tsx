import React, { useState } from 'react';
import {
    Play,
    RotateCcw,
    Trophy,
    Bike,
    Car,
    Flame,
    Flag,
    Compass,
    Check,
    Wrench,
    Music,
    Users,
    Wifi,
    Timer,
    Sparkles,
    Eye,
    EyeOff,
    Swords,
    Shield,
    Image as ImageIcon,
    Upload,
} from 'lucide-react';
import { COURSE_CUPS, CUSTOM_TRACKS, isBattleTrack, type CupId } from '../tracks/definitions';
import type { VehicleId } from '../engine/vehicles';
import { formatFrames, type RacerStanding } from '../engine/types';
import type {
    CustomKartSpec,
    CustomMusicTrack,
    CustomTrackSpec,
    MinecraftSkinDef,
    PlayerProfile,
} from '../engine/customContent';
import type { StudioTabId } from './RaceStudio';
import type { GameRaceMode } from './HudOverlay';

interface MenuModalProps {
    mode: 'start' | 'paused' | 'finished';
    raceMode: GameRaceMode;
    selectedCourseId: string;
    selectedVehicleRef: string;
    equippedSkinId: string;
    playerProfile: PlayerProfile;
    skins: MinecraftSkinDef[];
    customKarts: CustomKartSpec[];
    customCourses: CustomTrackSpec[];
    musicTracks: CustomMusicTrack[];
    selectedMusicId: string;
    selectedFanfareName: string;
    selectedResultsAudioLabel: string;
    cpuCount: number;
    bestTimeTrialFrames: number | null;
    onlineRoomCode?: string | null;
    onChangeRaceMode: (mode: GameRaceMode) => void;
    onOpenOnlineLobby: () => void;
    onSelectCourse: (courseId: string) => void;
    onSelectVehicle: (vehicleRef: string) => void;
    onSelectSkin: (skinId: string) => void;
    onSelectMusic: (musicId: string) => void;
    onOpenStudio: (tab: StudioTabId) => void;
    onOpenLicenseSelect?: () => void;
    onOpenCharacterSelect?: () => void;
    courseSkyboxUrl?: string;
    hasCustomCourseSkybox?: boolean;
    onUploadCourseSkybox?: (courseId: string, pngDataUrl: string) => void;
    onResetCourseSkybox?: (courseId: string) => void;
    onResume: () => void;
    onRestart: () => void;
    onReturnToMenu?: () => void;
    results?: {
        totalFrames: number;
        lapTimes: number[];
        standings: RacerStanding[];
        playerRank: number;
        isNewRecord?: boolean;
        battleScore?: number;
    };
}

const BUILTIN_VEHICLES: { id: VehicleId; name: string; tag: string; icon: React.ReactNode; desc: string }[] = [
    {
        id: 'default_kart',
        name: 'Default Kart',
        tag: 'Classic Standard',
        icon: <Car className="w-5 h-5 text-red-500" />,
        desc: 'Classic red racing kart with balanced acceleration and crisp drifts.',
    },
    {
        id: 'buggy',
        name: 'Tour Buggy',
        tag: 'Quick & Agile',
        icon: <Car className="w-5 h-5 text-sky-400" />,
        desc: 'Quick off the line with tight turning radius.',
    },
    {
        id: 'ebike',
        name: 'Share E-Bike',
        tag: 'Inside Drifter',
        icon: <Bike className="w-5 h-5 text-emerald-400" />,
        desc: 'Sharp inside-drifting bike with wheelies and long mini-turbos.',
    },
    {
        id: 'robotaxi',
        name: 'Robo Car',
        tag: 'High Top Speed',
        icon: <Flame className="w-5 h-5 text-amber-400" />,
        desc: 'Heavy chassis with high highway top speed and wide sweeping drifts.',
    },
];

export const MenuModal: React.FC<MenuModalProps> = ({
    mode,
    raceMode,
    selectedCourseId,
    selectedVehicleRef,
    equippedSkinId,
    playerProfile,
    skins,
    customKarts,
    customCourses,
    musicTracks,
    selectedMusicId,
    selectedFanfareName,
    selectedResultsAudioLabel,
    cpuCount,
    bestTimeTrialFrames,
    onlineRoomCode,
    onChangeRaceMode,
    onOpenOnlineLobby,
    onSelectCourse,
    onSelectVehicle,
    onSelectSkin,
    onSelectMusic,
    onOpenStudio,
    onOpenLicenseSelect,
    onOpenCharacterSelect,
    courseSkyboxUrl,
    hasCustomCourseSkybox,
    onUploadCourseSkybox,
    onResetCourseSkybox,
    onResume,
    onRestart,
    onReturnToMenu,
    results,
}) => {
    const [hideResultsForWatch, setHideResultsForWatch] = useState(false);
    const equippedSkin = skins.find((s) => s.id === equippedSkinId) ?? skins[0];

    const determineCupForCourse = (id: string): CupId | 'custom' => {
        if (customCourses.some((c) => c.id === id)) return 'custom';
        const cup = COURSE_CUPS.find((cp) => cp.trackIds.includes(id));
        return cup?.id ?? 'mushroom';
    };

    const [activeCupId, setActiveCupId] = useState<CupId | 'custom'>(() =>
        determineCupForCourse(selectedCourseId),
    );

    const allCourses = [
        ...CUSTOM_TRACKS.map((t) => ({
            id: t.id,
            name: t.name,
            description: t.description,
            laps: t.laps,
            accent: t.theme.accent,
            isCustom: false,
            isBattle: isBattleTrack(t),
            cupId: ((t.extra as { cupId?: CupId } | undefined)?.cupId ?? 'mushroom') as CupId,
            layoutMode: 'road' as const,
        })),
        ...customCourses.map((c) => ({
            id: c.id,
            name: c.name,
            description: c.description,
            laps: c.laps,
            accent: c.theme.accent,
            isCustom: true,
            isBattle: false,
            cupId: 'custom' as const,
            layoutMode: c.layoutMode ?? 'road',
        })),
    ];

    const filteredCourses = allCourses.filter((c) => c.cupId === activeCupId);
    const activeAccent = allCourses.find((c) => c.id === selectedCourseId)?.accent ?? '#f59e0b';

    // When Finished, render compact non-blocking Results panel so the live auto-driving kart stays visible!
    if (mode === 'finished' && results) {
        if (hideResultsForWatch) {
            return (
                <div className="absolute bottom-6 right-6 z-30 flex items-center gap-2 pointer-events-auto">
                    <div className="bg-zinc-950/90 border border-amber-400/50 rounded-2xl px-4 py-2.5 text-white flex items-center gap-3 shadow-2xl">
                        <span className="text-xs font-black text-amber-400 uppercase">
                            Auto-Drive · P{results.playerRank} · {formatFrames(results.totalFrames)}
                        </span>
                        <button
                            onClick={() => setHideResultsForWatch(false)}
                            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-500 text-black text-xs font-black uppercase cursor-pointer"
                        >
                            <Eye className="w-3.5 h-3.5" /> Show Results
                        </button>
                    </div>
                </div>
            );
        }

        return (
            <div className="absolute inset-0 z-30 pointer-events-none flex items-center justify-end p-4 md:p-8 bg-zinc-950/20">
                <div className="pointer-events-auto w-full max-w-md bg-zinc-900/95 border border-white/15 rounded-3xl p-5 shadow-2xl flex flex-col gap-4 text-white max-h-[90vh] overflow-y-auto">
                    <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
                        <div>
                            <div className="text-[10px] font-black uppercase tracking-widest text-emerald-400">
                                Auto-Drive Active ·{' '}
                                {raceMode === 'battle'
                                    ? 'Balloon Battle'
                                    : raceMode === 'time_trial'
                                      ? 'Time Trial'
                                      : raceMode === 'online'
                                        ? 'Online Race'
                                        : 'Grand Prix'}
                            </div>
                            <h1 className="font-display text-2xl font-bold italic uppercase">
                                {raceMode === 'battle'
                                    ? results.playerRank === 1
                                        ? 'BATTLE CHAMPION!'
                                        : `BATTLE FINISHED P${results.playerRank}`
                                    : raceMode === 'time_trial'
                                      ? 'TIME TRIAL COMPLETE'
                                      : results.playerRank === 1
                                        ? '1ST PLACE VICTORY!'
                                        : `FINISHED P${results.playerRank}`}
                            </h1>
                        </div>
                        <div className="p-2.5 bg-amber-500/20 border border-amber-500/40 rounded-2xl text-amber-400">
                            <Trophy className="w-6 h-6" />
                        </div>
                    </div>

                    {results.isNewRecord && (
                        <div className="bg-cyan-500/20 border border-cyan-400/60 rounded-xl px-3.5 py-2 text-xs font-black text-cyan-200 flex items-center gap-2">
                            <Sparkles className="w-4 h-4 text-cyan-300" />
                            NEW TIME TRIAL RECORD! Ghost saved for next run.
                        </div>
                    )}

                    <div className="bg-zinc-950/85 border border-white/10 rounded-2xl p-3.5 flex flex-col gap-3">
                        <div className="flex items-center justify-between">
                            <div>
                                <div className="text-[10px] font-semibold uppercase text-white/50">
                                    {raceMode === 'battle' ? 'Balloon Pops Score' : 'Total Race Time'}
                                </div>
                                <div className="font-mono text-3xl font-black text-amber-400">
                                    {raceMode === 'battle'
                                        ? `${results.battleScore ?? 0} POPS`
                                        : formatFrames(results.totalFrames)}
                                </div>
                            </div>
                            {bestTimeTrialFrames !== null && raceMode === 'time_trial' && (
                                <div className="text-right">
                                    <div className="text-[10px] font-semibold uppercase text-cyan-300">Course Best</div>
                                    <div className="font-mono text-sm font-black text-cyan-200">
                                        {formatFrames(bestTimeTrialFrames)}
                                    </div>
                                </div>
                            )}
                        </div>

                        {raceMode !== 'battle' && (
                            <div className="grid grid-cols-3 gap-2">
                                {results.lapTimes.map((lt, idx) => (
                                    <div key={idx} className="bg-zinc-900 rounded-xl p-2 border border-white/10 text-center">
                                        <div className="text-[10px] font-bold text-white/40 uppercase">Lap {idx + 1}</div>
                                        <div className="font-mono text-xs font-bold text-white mt-0.5">{formatFrames(lt)}</div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {results.standings.length > 0 && (
                        <div className="flex flex-col gap-1.5">
                            <div className="text-xs font-bold uppercase tracking-wider text-white/50">
                                Final Standings
                            </div>
                            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                                {results.standings.map((s) => (
                                    <div
                                        key={s.racerIdx}
                                        className={`flex items-center justify-between px-3 py-1.5 rounded-xl text-xs font-bold ${
                                            s.isPlayer
                                                ? 'bg-amber-500/20 border border-amber-400/50 text-amber-200'
                                                : 'bg-zinc-950/80 border border-white/10 text-zinc-200'
                                        }`}
                                    >
                                        <div className="flex items-center gap-2 min-w-0">
                                            <span className="font-mono text-zinc-400">#{s.rank}</span>
                                            {s.pfpDataUrl ? (
                                                <img
                                                    src={s.pfpDataUrl}
                                                    alt={s.name}
                                                    className="w-6 h-6 rounded-full border border-white/30 object-cover shrink-0"
                                                />
                                            ) : (
                                                <span className="w-6 h-6 rounded-full bg-zinc-700 text-[10px] flex items-center justify-center shrink-0">
                                                    {(s.name[0] || 'R').toUpperCase()}
                                                </span>
                                            )}
                                            <span className="truncate">{s.name}</span>
                                        </div>
                                        <span className="font-mono text-[11px] shrink-0 ml-2">
                                            {s.finishFrames !== null ? formatFrames(s.finishFrames) : `Lap ${s.lap}`}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    <div className="text-[11px] text-zinc-400 flex items-center justify-between bg-zinc-950/60 border border-white/10 rounded-xl px-3 py-2">
                        <span>Results Audio: {selectedResultsAudioLabel}</span>
                        <button
                            onClick={() => onOpenStudio('music')}
                            className="text-cyan-300 font-bold hover:underline cursor-pointer"
                        >
                            Change
                        </button>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                        <button
                            onClick={() => setHideResultsForWatch(true)}
                            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white cursor-pointer"
                        >
                            <EyeOff className="w-3.5 h-3.5" /> Watch Auto-Drive
                        </button>
                        {onReturnToMenu && (
                            <button
                                onClick={onReturnToMenu}
                                className="flex-1 py-2.5 px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-white cursor-pointer"
                            >
                                Main Menu
                            </button>
                        )}
                        <button
                            onClick={onRestart}
                            className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl font-black text-xs uppercase text-black cursor-pointer"
                            style={{ backgroundColor: activeAccent }}
                        >
                            <RotateCcw className="w-3.5 h-3.5" /> Race Again
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="absolute inset-0 z-30 flex items-center justify-center p-3 sm:p-5 bg-zinc-950/88">
            <div className="relative w-full max-w-4xl bg-zinc-900 border border-white/15 rounded-3xl p-5 md:p-7 shadow-2xl flex flex-col gap-5 text-white max-h-[94vh] overflow-y-auto">
                {/* Header + Race Studio CTA */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                    <div>
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-400">
                            <Flag className="w-4 h-4" />
                            Apex Kart Racing
                        </div>
                        <h1 className="font-display text-2xl md:text-3xl font-bold italic tracking-tight uppercase">
                            {mode === 'paused' ? 'RACE PAUSED' : 'CHOOSE MODE, DRIVER, COURSE & KART'}
                        </h1>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {onOpenLicenseSelect && (
                            <button
                                onClick={onOpenLicenseSelect}
                                className="flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/45 text-indigo-200 font-bold text-xs uppercase tracking-wider transition cursor-pointer whitespace-nowrap"
                            >
                                <Shield className="w-3.5 h-3.5" />
                                Licences
                            </button>
                        )}
                        {onOpenCharacterSelect && (
                            <button
                                onClick={onOpenCharacterSelect}
                                className="flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-yellow-500/20 hover:bg-yellow-500/30 border border-yellow-400/45 text-yellow-200 font-bold text-xs uppercase tracking-wider transition cursor-pointer whitespace-nowrap"
                            >
                                Characters
                            </button>
                        )}
                        <button
                            onClick={() => onOpenStudio('skin_place')}
                            className="flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/45 text-emerald-200 font-bold text-xs uppercase tracking-wider transition cursor-pointer whitespace-nowrap"
                        >
                            The Skin Place
                        </button>
                        <button
                            onClick={() => onOpenStudio('kart')}
                            className="flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-200 font-bold text-xs uppercase tracking-wider transition cursor-pointer whitespace-nowrap"
                        >
                            <Wrench className="w-4 h-4" />
                            Race Studio
                        </button>
                    </div>
                </div>

                {/* Race Mode Selector: Grand Prix / Time Trial / Battle / Play Online */}
                {mode === 'start' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                        <button
                            onClick={() => {
                                onChangeRaceMode('grand_prix');
                                if (activeCupId === 'battle') {
                                    setActiveCupId('mushroom');
                                    onSelectCourse(CUSTOM_TRACKS[0]!.id);
                                }
                            }}
                            className={`p-3 rounded-2xl border text-left transition cursor-pointer flex items-center gap-2.5 ${
                                raceMode === 'grand_prix'
                                    ? 'bg-amber-500/18 border-amber-400 text-white'
                                    : 'bg-zinc-950/70 border-white/10 hover:border-white/25 text-zinc-300'
                            }`}
                        >
                            <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400 shrink-0">
                                <Trophy className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                                <div className="text-xs font-black uppercase">Grand Prix</div>
                                <div className="text-[11px] text-zinc-400 truncate">{cpuCount} CPUs + Podium</div>
                            </div>
                        </button>

                        <button
                            onClick={() => {
                                onChangeRaceMode('time_trial');
                                if (activeCupId === 'battle') {
                                    setActiveCupId('mushroom');
                                    onSelectCourse(CUSTOM_TRACKS[0]!.id);
                                }
                            }}
                            className={`p-3 rounded-2xl border text-left transition cursor-pointer flex items-center gap-2.5 ${
                                raceMode === 'time_trial'
                                    ? 'bg-cyan-500/18 border-cyan-400 text-white'
                                    : 'bg-zinc-950/70 border-white/10 hover:border-white/25 text-zinc-300'
                            }`}
                        >
                            <div className="p-2 rounded-xl bg-cyan-500/20 text-cyan-300 shrink-0">
                                <Timer className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                                <div className="text-xs font-black uppercase">Time Trials</div>
                                <div className="text-[11px] text-zinc-400 truncate">
                                    {bestTimeTrialFrames !== null
                                        ? `Best: ${formatFrames(bestTimeTrialFrames)}`
                                        : 'Solo Ghost Replay'}
                                </div>
                            </div>
                        </button>

                        <button
                            onClick={() => {
                                onChangeRaceMode('battle');
                                setActiveCupId('battle');
                                const firstBattle = CUSTOM_TRACKS.find((t) => isBattleTrack(t));
                                if (firstBattle) onSelectCourse(firstBattle.id);
                            }}
                            className={`p-3 rounded-2xl border text-left transition cursor-pointer flex items-center gap-2.5 ${
                                raceMode === 'battle'
                                    ? 'bg-fuchsia-500/18 border-fuchsia-400 text-white'
                                    : 'bg-zinc-950/70 border-white/10 hover:border-white/25 text-zinc-300'
                            }`}
                        >
                            <div className="p-2 rounded-xl bg-fuchsia-500/20 text-fuchsia-300 shrink-0">
                                <Swords className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                                <div className="text-xs font-black uppercase">Balloon Battle</div>
                                <div className="text-[11px] text-zinc-400 truncate">Pop Rivals in Arenas</div>
                            </div>
                        </button>

                        <button
                            onClick={() => {
                                onChangeRaceMode('online');
                                onOpenOnlineLobby();
                            }}
                            className={`p-3 rounded-2xl border text-left transition cursor-pointer flex items-center gap-2.5 ${
                                raceMode === 'online'
                                    ? 'bg-emerald-500/18 border-emerald-400 text-white'
                                    : 'bg-zinc-950/70 border-white/10 hover:border-white/25 text-zinc-300'
                            }`}
                        >
                            <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-300 shrink-0">
                                <Wifi className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                                <div className="text-xs font-black uppercase">Play Online</div>
                                <div className="text-[11px] text-zinc-400 truncate">
                                    {onlineRoomCode ? `Room ${onlineRoomCode} Open` : 'Host / Join Room'}
                                </div>
                            </div>
                        </button>
                    </div>
                )}

                {/* Quick Loadout Strip: Identity (Scratch / Roblox PFP / Skin), Audio/Fanfare, CPU Grid */}
                {mode !== 'paused' && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div className="bg-zinc-950/75 border border-white/10 rounded-2xl p-3 flex flex-col gap-2">
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <img
                                        src={playerProfile.pfpDataUrl || equippedSkin?.dataUrl}
                                        alt={playerProfile.playerName}
                                        referrerPolicy="no-referrer"
                                        className="w-10 h-10 rounded-full bg-zinc-900 border-2 border-amber-400 object-cover shrink-0"
                                    />
                                    <div className="min-w-0">
                                        <div className="text-xs font-black text-white truncate">
                                            {playerProfile.playerName}
                                        </div>
                                        <div className="text-[10px] font-bold text-orange-300 truncate">
                                            {playerProfile.profileSource === 'scratch'
                                                ? `Scratch @${playerProfile.scratchUsername || playerProfile.playerName}`
                                                : playerProfile.profileSource === 'roblox'
                                                  ? `Roblox PFP @${playerProfile.robloxUsername || playerProfile.playerName}`
                                                  : 'Custom PFP Licence'}
                                        </div>
                                    </div>
                                </div>
                                <button
                                    onClick={() => onOpenStudio('pfp')}
                                    className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-[10px] font-bold text-amber-200 shrink-0 cursor-pointer"
                                >
                                    Switch PFP
                                </button>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
                                <select
                                    value={equippedSkinId}
                                    onChange={(e) => onSelectSkin(e.target.value)}
                                    className="bg-transparent text-[11px] font-bold text-zinc-200 focus:outline-none truncate flex-1"
                                >
                                    {skins.map((s) => (
                                        <option key={s.id} value={s.id} className="bg-zinc-900 text-white">
                                            Skin: {s.name}
                                        </option>
                                    ))}
                                </select>
                                <button
                                    onClick={() => onOpenStudio('skin')}
                                    className="text-[10px] font-bold text-zinc-400 hover:text-white cursor-pointer"
                                >
                                    Paint
                                </button>
                            </div>
                        </div>

                        {/* Active Music & Fanfare Selector */}
                        <div className="bg-zinc-950/75 border border-white/10 rounded-2xl p-3 flex flex-col justify-between gap-2">
                            <div className="flex items-center justify-between gap-2.5">
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <div className="p-2 rounded-lg bg-amber-500/15 text-amber-400 shrink-0">
                                        <Music className="w-4 h-4" />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="text-[10px] font-bold uppercase text-zinc-400">Race Music</div>
                                        <select
                                            value={selectedMusicId}
                                            onChange={(e) => onSelectMusic(e.target.value)}
                                            className="bg-transparent text-xs font-bold text-white focus:outline-none truncate max-w-[145px]"
                                        >
                                            {musicTracks.map((m) => (
                                                <option key={m.id} value={m.id} className="bg-zinc-900 text-white">
                                                    {m.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                                <button
                                    onClick={() => onOpenStudio('music')}
                                    className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-bold text-white shrink-0 cursor-pointer"
                                >
                                    Studio
                                </button>
                            </div>
                            <div className="text-[10px] text-zinc-400 truncate pt-1 border-t border-white/10">
                                Fanfare: <strong className="text-zinc-200">{selectedFanfareName}</strong>
                            </div>
                        </div>

                        {/* CPU Lineup Quick Trigger */}
                        <div className="bg-zinc-950/75 border border-white/10 rounded-2xl p-3 flex items-center justify-between gap-2.5">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2 rounded-lg bg-cyan-500/15 text-cyan-400 shrink-0">
                                    <Users className="w-4 h-4" />
                                </div>
                                <div>
                                    <div className="text-[10px] font-bold uppercase text-zinc-400">CPU Racers</div>
                                    <div className="text-xs font-bold text-white">
                                        {raceMode === 'time_trial' ? 'Off (Time Trial)' : `${cpuCount} Active Rivals`}
                                    </div>
                                </div>
                            </div>
                            <button
                                onClick={() => onOpenStudio('cpus')}
                                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-bold text-white shrink-0 cursor-pointer"
                            >
                                Roster & PFPs
                            </button>
                        </div>
                    </div>
                )}

                {/* Cup Selector + Course Selection */}
                {mode !== 'paused' && (
                    <div className="flex flex-col gap-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-bold uppercase tracking-wider text-white/70 flex items-center gap-1.5">
                                <Compass className="w-3.5 h-3.5 text-amber-400" />
                                Cups & Courses ({allCourses.length} Total)
                            </span>
                            <button
                                onClick={() => onOpenStudio('course')}
                                className="text-xs font-bold text-amber-400 hover:text-amber-300 cursor-pointer"
                            >
                                + Build 3D Course, Baseplate & Skybox
                            </button>
                        </div>

                        {/* Cup Tabs */}
                        <div className="flex flex-wrap gap-1.5">
                            {COURSE_CUPS.map((cup) => {
                                const isCurrent = activeCupId === cup.id;
                                return (
                                    <button
                                        key={cup.id}
                                        type="button"
                                        onClick={() => {
                                            setActiveCupId(cup.id);
                                            const firstId = cup.trackIds[0];
                                            if (firstId) onSelectCourse(firstId);
                                            if (cup.isBattle && raceMode !== 'battle' && raceMode !== 'online') {
                                                onChangeRaceMode('battle');
                                            } else if (!cup.isBattle && raceMode === 'battle') {
                                                onChangeRaceMode('grand_prix');
                                            }
                                        }}
                                        className={`px-3 py-1.5 rounded-xl border text-xs font-black uppercase tracking-wide transition cursor-pointer whitespace-nowrap ${
                                            isCurrent
                                                ? 'text-black border-white/60 shadow-sm'
                                                : 'bg-zinc-950/70 border-white/10 text-zinc-300 hover:border-white/25'
                                        }`}
                                        style={isCurrent ? { backgroundColor: cup.accent } : undefined}
                                    >
                                        {cup.name}
                                    </button>
                                );
                            })}
                            <button
                                type="button"
                                onClick={() => setActiveCupId('custom')}
                                className={`px-3 py-1.5 rounded-xl border text-xs font-black uppercase tracking-wide transition cursor-pointer whitespace-nowrap ${
                                    activeCupId === 'custom'
                                        ? 'bg-emerald-400 text-black border-white/60'
                                        : 'bg-zinc-950/70 border-white/10 text-zinc-300 hover:border-white/25'
                                }`}
                            >
                                Custom Cup ({customCourses.length})
                            </button>
                        </div>

                        {filteredCourses.length === 0 ? (
                            <div className="bg-zinc-950/60 border border-white/10 rounded-2xl p-6 text-center text-xs text-zinc-400">
                                No custom courses yet. Click &ldquo;+ Build 3D Course, Baseplate &amp; Skybox&rdquo; to craft your own!
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
                                {filteredCourses.map((c) => {
                                    const active = c.id === selectedCourseId;
                                    return (
                                        <button
                                            key={c.id}
                                            onClick={() => onSelectCourse(c.id)}
                                            className={`relative text-left p-3.5 rounded-2xl border transition-all flex flex-col justify-between cursor-pointer ${
                                                active
                                                    ? 'bg-white/12 border-amber-400 shadow-lg'
                                                    : 'bg-zinc-950/60 border-white/10 hover:bg-white/10 hover:border-white/25'
                                            }`}
                                        >
                                            <div>
                                                <div className="flex items-center justify-between gap-1">
                                                    <div className="font-bold text-sm text-white truncate">{c.name}</div>
                                                    {active && <Check className="w-4 h-4 text-amber-400 shrink-0" />}
                                                </div>
                                                <p className="text-[11px] text-white/60 mt-1 line-clamp-2 leading-relaxed">
                                                    {c.description}
                                                </p>
                                            </div>
                                            <div className="mt-2.5 flex items-center justify-between text-[10px] font-bold text-white/45 uppercase tracking-wider">
                                                <span>{c.isBattle ? '90S ARENA' : `${c.laps} LAPS`}</span>
                                                <span style={{ color: c.accent }}>
                                                    {c.isBattle
                                                        ? 'BATTLE ARENA'
                                                        : c.layoutMode === 'baseplate'
                                                          ? 'PHOTO BASEPLATE'
                                                          : c.isCustom
                                                            ? 'CUSTOM COURSE'
                                                            : 'CIRCUIT'}
                                                </span>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                        {/* Skybox PNG Selector for the active course */}
                        {onUploadCourseSkybox && (
                            <div className="bg-zinc-950/75 border border-white/10 rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
                                <div className="flex items-center gap-3 min-w-0">
                                    {courseSkyboxUrl ? (
                                        <img
                                            src={courseSkyboxUrl}
                                            alt="Course skybox preview"
                                            className="w-16 h-8 rounded-lg object-cover border border-white/20 shrink-0"
                                        />
                                    ) : (
                                        <div
                                            className="w-16 h-8 rounded-lg border border-white/15 flex items-center justify-center shrink-0"
                                            style={{ backgroundColor: activeAccent }}
                                        >
                                            <ImageIcon className="w-4 h-4 text-black/70" />
                                        </div>
                                    )}
                                    <div className="min-w-0">
                                        <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                                            Course Skybox (.PNG)
                                        </div>
                                        <div className="text-xs font-bold text-white truncate">
                                            {hasCustomCourseSkybox
                                                ? 'Custom PNG Skybox Active'
                                                : selectedCourseId === 'snes_mario_circuit'
                                                  ? 'SNES Classic Horizon Skybox'
                                                  : 'Default Course Sky'}
                                        </div>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                    <label className="px-3 py-1.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-[11px] font-bold text-sky-200 flex items-center gap-1.5 cursor-pointer">
                                        <Upload className="w-3.5 h-3.5" />
                                        Change Skybox (.png)
                                        <input
                                            type="file"
                                            accept="image/png,image/*"
                                            className="hidden"
                                            onChange={(e) => {
                                                const file = e.target.files?.[0];
                                                e.currentTarget.value = '';
                                                if (!file) return;
                                                const reader = new FileReader();
                                                reader.onload = () => {
                                                    if (typeof reader.result === 'string') {
                                                        onUploadCourseSkybox(selectedCourseId, reader.result);
                                                    }
                                                };
                                                reader.readAsDataURL(file);
                                            }}
                                        />
                                    </label>
                                    {hasCustomCourseSkybox && onResetCourseSkybox && (
                                        <button
                                            type="button"
                                            onClick={() => onResetCourseSkybox(selectedCourseId)}
                                            className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-[11px] font-bold text-zinc-200 cursor-pointer"
                                        >
                                            Reset
                                        </button>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* Vehicle Selection (Built-in + User Custom Karts) */}
                {mode !== 'paused' && (
                    <div className="flex flex-col gap-2.5">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-bold uppercase tracking-wider text-white/70 flex items-center gap-1.5">
                                <Car className="w-3.5 h-3.5 text-cyan-400" />
                                Vehicles & Custom Karts
                            </span>
                            <button
                                onClick={() => onOpenStudio('kart')}
                                className="text-xs font-bold text-cyan-400 hover:text-cyan-300 cursor-pointer"
                            >
                                + Customize Body & Wheel Positions
                            </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
                            {BUILTIN_VEHICLES.map((v) => {
                                const active = selectedVehicleRef === v.id;
                                return (
                                    <button
                                        key={v.id}
                                        onClick={() => onSelectVehicle(v.id)}
                                        className={`text-left p-3 rounded-2xl border transition-all flex flex-col justify-between cursor-pointer ${
                                            active
                                                ? 'bg-white/12 border-cyan-400'
                                                : 'bg-zinc-950/60 border-white/10 hover:bg-white/10 hover:border-white/25'
                                        }`}
                                    >
                                        <div>
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-2">
                                                    <div className="p-1.5 rounded-lg bg-white/5">{v.icon}</div>
                                                    <span className="font-bold text-xs text-white">{v.name}</span>
                                                </div>
                                                {active && <Check className="w-4 h-4 text-cyan-400" />}
                                            </div>
                                            <p className="text-[11px] text-white/60 mt-1.5 leading-snug">{v.desc}</p>
                                        </div>
                                        <div className="mt-2 text-[10px] font-bold uppercase tracking-wider text-cyan-400/80">
                                            {v.tag}
                                        </div>
                                    </button>
                                );
                            })}

                            {customKarts.map((ck) => {
                                const ref = `custom:${ck.id}`;
                                const active = selectedVehicleRef === ref;
                                return (
                                    <button
                                        key={ck.id}
                                        onClick={() => onSelectVehicle(ref)}
                                        className={`text-left p-3 rounded-2xl border transition-all flex flex-col justify-between cursor-pointer ${
                                            active
                                                ? 'bg-white/12 border-amber-400'
                                                : 'bg-zinc-950/60 border-white/10 hover:bg-white/10 hover:border-white/25'
                                        }`}
                                    >
                                        <div>
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <span
                                                        className="w-5 h-5 rounded-md border border-white/25 shrink-0"
                                                        style={{ backgroundColor: ck.primaryColor }}
                                                    />
                                                    <span className="font-bold text-xs text-white truncate">{ck.name}</span>
                                                </div>
                                                {active && <Check className="w-4 h-4 text-amber-400 shrink-0" />}
                                            </div>
                                            <p className="text-[11px] text-white/60 mt-1.5 leading-snug">
                                                {ck.bodyBuildMode === 'shapes'
                                                    ? 'Custom Shapes'
                                                    : ck.bodyBuildMode === 'model3d'
                                                      ? '3D Model'
                                                      : ck.bodyStyle}{' '}
                                                • {ck.wheelBuildMode === 'shapes' ? 'Custom Tires' : ck.wheelBuildMode === 'model3d' ? '3D Tires' : `${ck.wheelStyle} wheels`}
                                            </p>
                                        </div>
                                        <div className="mt-2 text-[10px] font-bold uppercase tracking-wider text-amber-400/90">
                                            {ck.vehicleClass === 'bike' ? 'Custom Bike (2W)' : 'Custom Kart'}
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* Controls Bar */}
                <div className="bg-zinc-950/75 border border-white/10 rounded-2xl p-3.5 grid grid-cols-2 md:grid-cols-4 gap-2 text-[11px] text-white/75">
                    <div>
                        <strong className="text-white">Drive:</strong> WASD / Arrows
                    </div>
                    <div>
                        <strong className="text-white">Drift / Hop:</strong> Space
                    </div>
                    <div>
                        <strong className="text-white">Boost / Item:</strong> Shift / E
                    </div>
                    <div>
                        <strong className="text-white">Camera:</strong> C • <strong className="text-white">Pause:</strong> P
                    </div>
                </div>

                {/* Action Footer */}
                <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
                    {mode === 'paused' && onReturnToMenu && (
                        <button
                            onClick={onReturnToMenu}
                            className="px-4 py-3 rounded-2xl bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-sm transition cursor-pointer"
                        >
                            Main Menu
                        </button>
                    )}

                    {mode !== 'start' && (
                        <button
                            onClick={onRestart}
                            className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-bold text-sm transition active:scale-95 cursor-pointer"
                        >
                            <RotateCcw className="w-4 h-4" />
                            Restart Race
                        </button>
                    )}

                    <button
                        onClick={raceMode === 'online' && mode === 'start' ? onOpenOnlineLobby : onResume}
                        className="flex items-center gap-2 px-8 py-3.5 rounded-2xl font-black text-sm uppercase tracking-wider text-black transition active:scale-95 cursor-pointer"
                        style={{ backgroundColor: activeAccent }}
                    >
                        {mode === 'paused'
                            ? 'Resume'
                            : raceMode === 'online'
                              ? 'Open Online Lobby'
                              : raceMode === 'battle'
                                ? 'Start Balloon Battle'
                                : raceMode === 'time_trial'
                                  ? 'Start Time Trial'
                                  : 'Start Race'}
                        <Play className="w-4 h-4 fill-black" />
                    </button>
                </div>
            </div>
        </div>
    );
};
