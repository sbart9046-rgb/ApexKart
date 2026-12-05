import React from 'react';
import { Volume2, VolumeX, Camera, RotateCcw, Pause, Sparkles, Zap } from 'lucide-react';
import { Minimap, type MinimapRacerDot } from './Minimap';
import { Speedometer } from './Speedometer';
import type { CourseMeta } from '../render/CourseMesh';
import type { CameraViewMode } from '../render/GameRenderer';
import { formatFrames, type RacerStanding } from '../engine/types';

function ordinalSuffix(n: number): string {
    if (n === 1) return 'ST';
    if (n === 2) return 'ND';
    if (n === 3) return 'RD';
    return 'TH';
}

export type GameRaceMode = 'grand_prix' | 'time_trial' | 'online' | 'battle';

export interface BattleHudInfo {
    remainingSeconds: number;
    playerBalloons: number;
    playerScore: number;
}

interface HudOverlayProps {
    courseName: string;
    courseMeta: CourseMeta | null;
    raceMode: GameRaceMode;
    battleHud?: BattleHudInfo | null;
    bestTimeTrialFrames: number | null;
    onlineRoomCode?: string | null;
    playerName: string;
    playerPfpDataUrl?: string;
    playerPos: { x: number; z: number; angle: number } | null;
    racerDots: MinimapRacerDot[];
    lap: number;
    maxLap: number;
    rank: number;
    totalRacers: number;
    standings: RacerStanding[];
    raceFrames: number | null;
    lapTimes: number[];
    speed: number;
    mtChargeRatio: number;
    mtTier: number;
    boosting: boolean;
    driftDir: number;
    speedUps: number;
    countdown: string | null;
    toast: string | null;
    cameraMode: CameraViewMode;
    isMuted: boolean;
    onToggleSound: () => void;
    onCycleCamera: () => void;
    onRestart: () => void;
    onPause: () => void;
    onUseSpeedUp: () => void;
    onTouchSteer?: (dir: number) => void;
    onTouchThrottle?: (on: boolean) => void;
    onTouchBrake?: (on: boolean) => void;
    onTouchDrift?: (on: boolean) => void;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
    courseName,
    courseMeta,
    raceMode,
    battleHud,
    bestTimeTrialFrames,
    onlineRoomCode,
    playerName,
    playerPfpDataUrl,
    playerPos,
    racerDots,
    lap,
    maxLap,
    rank,
    totalRacers,
    standings,
    raceFrames,
    lapTimes,
    speed,
    mtChargeRatio,
    mtTier,
    boosting,
    driftDir,
    speedUps,
    countdown,
    toast,
    cameraMode,
    isMuted,
    onToggleSound,
    onCycleCamera,
    onRestart,
    onPause,
    onUseSpeedUp,
    onTouchSteer,
    onTouchThrottle,
    onTouchBrake,
    onTouchDrift,
}) => {
    const isFinalLap = lap === maxLap && maxLap > 1;
    const timeFormatted = raceFrames !== null ? formatFrames(raceFrames) : '0:00.000';

    return (
        <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-4 md:p-6 overflow-hidden select-none">
            {/* Top Bar: Rank, Lap, Timer, Player PFP, Live Leaderboard & Quick Controls */}
            <div className="flex items-start justify-between w-full gap-3">
                <div className="flex flex-col gap-1.5">
                    <div className="bg-zinc-950/90 border border-white/15 rounded-2xl px-3.5 sm:px-5 py-2.5 shadow-2xl flex items-center gap-3 sm:gap-4">
                        <div className="flex items-center gap-2 pr-1">
                            {playerPfpDataUrl ? (
                                <img
                                    src={playerPfpDataUrl}
                                    alt={playerName}
                                    className="w-9 h-9 rounded-full border-2 border-amber-400 object-cover shrink-0"
                                />
                            ) : (
                                <div className="w-9 h-9 rounded-full bg-amber-500 text-black font-black flex items-center justify-center shrink-0">
                                    {(playerName[0] || 'P').toUpperCase()}
                                </div>
                            )}
                            <span className="hidden sm:inline text-xs font-black text-amber-200 max-w-[90px] truncate">
                                {playerName}
                            </span>
                        </div>

                        <div className="h-8 w-px bg-white/10" />

                        {totalRacers > 1 && (
                            <>
                                <div className="flex flex-col">
                                    <span className="text-[10px] font-bold uppercase tracking-widest text-white/50">
                                        POS
                                    </span>
                                    <div className="flex items-baseline">
                                        <span
                                            className={`font-display text-3xl md:text-4xl font-bold italic ${
                                                rank === 1
                                                    ? 'text-amber-400'
                                                    : rank <= 3
                                                      ? 'text-cyan-300'
                                                      : 'text-white'
                                            }`}
                                        >
                                            {rank}
                                        </span>
                                        <span className="text-xs font-bold text-amber-400/90 ml-0.5">
                                            {ordinalSuffix(rank)}
                                        </span>
                                        <span className="font-mono text-sm font-bold text-white/40 ml-1">
                                            /{totalRacers}
                                        </span>
                                    </div>
                                </div>
                                <div className="h-8 w-px bg-white/10" />
                            </>
                        )}

                        {raceMode === 'battle' && battleHud ? (
                            <>
                                <div className="flex flex-col">
                                    <span className="text-[10px] font-bold uppercase tracking-widest text-fuchsia-300">
                                        BALLOONS
                                    </span>
                                    <div className="flex items-center gap-1 text-2xl font-black text-rose-400">
                                        {[0, 1, 2].map((bIdx) => (
                                            <span
                                                key={bIdx}
                                                className={
                                                    bIdx < battleHud.playerBalloons ? 'text-rose-400' : 'text-zinc-700'
                                                }
                                            >
                                                ●
                                            </span>
                                        ))}
                                    </div>
                                </div>

                                <div className="h-8 w-px bg-white/10" />

                                <div className="flex flex-col">
                                    <span className="text-[10px] font-bold uppercase tracking-widest text-fuchsia-300">
                                        POPS
                                    </span>
                                    <span className="font-mono text-3xl font-black text-amber-400 tabular-nums">
                                        {battleHud.playerScore}
                                    </span>
                                </div>

                                <div className="h-8 w-px bg-white/10" />

                                <div className="flex flex-col">
                                    <span className="text-[10px] font-bold uppercase tracking-widest text-white/50">
                                        BATTLE TIME
                                    </span>
                                    <span className="font-mono text-2xl md:text-3xl font-black tracking-tight text-white tabular-nums">
                                        {Math.floor(battleHud.remainingSeconds / 60)}:
                                        {String(Math.floor(battleHud.remainingSeconds % 60)).padStart(2, '0')}
                                    </span>
                                </div>
                            </>
                        ) : (
                            <>
                                <div className="flex flex-col">
                                    <span className="text-[10px] font-bold uppercase tracking-widest text-white/50">
                                        {isFinalLap ? 'FINAL LAP' : 'LAP'}
                                    </span>
                                    <div className="flex items-baseline gap-1">
                                        <span
                                            className={`font-mono text-3xl md:text-4xl font-black italic ${
                                                isFinalLap ? 'text-amber-400 animate-pulse' : 'text-white'
                                            }`}
                                        >
                                            {Math.min(lap, maxLap)}
                                        </span>
                                        <span className="font-mono text-lg font-bold text-white/40">/{maxLap}</span>
                                    </div>
                                </div>

                                <div className="h-8 w-px bg-white/10" />

                                <div className="flex flex-col">
                                    <span className="text-[10px] font-bold uppercase tracking-widest text-white/50">
                                        TIME
                                    </span>
                                    <span className="font-mono text-2xl md:text-3xl font-black tracking-tight text-white tabular-nums">
                                        {timeFormatted}
                                    </span>
                                </div>
                            </>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                        {raceMode === 'time_trial' && (
                            <div className="px-3 py-1 bg-cyan-950/90 border border-cyan-400/40 rounded-lg text-[11px] font-mono font-bold text-cyan-200">
                                TIME TRIAL · BEST:{' '}
                                {bestTimeTrialFrames !== null ? formatFrames(bestTimeTrialFrames) : '--:--.---'}
                            </div>
                        )}
                        {raceMode === 'online' && onlineRoomCode && (
                            <div className="px-3 py-1 bg-emerald-950/90 border border-emerald-400/40 rounded-lg text-[11px] font-mono font-bold text-emerald-200">
                                ONLINE · ROOM {onlineRoomCode}
                            </div>
                        )}
                        {lapTimes.length > 0 && (
                            <div className="flex items-center gap-2 px-3 py-1 bg-zinc-950/85 border border-white/10 rounded-lg text-xs font-mono text-white/75 w-fit">
                                <span>L1: {formatFrames(lapTimes[0]!)}</span>
                                {lapTimes[1] && <span>L2: {formatFrames(lapTimes[1]!)}</span>}
                            </div>
                        )}
                    </div>
                </div>

                {/* Right: Live Mini Leaderboard with circular PFPs + Action Buttons */}
                <div className="flex items-start gap-2.5">
                    {standings.length > 1 && (
                        <div className="hidden md:flex flex-col gap-1 bg-zinc-950/90 border border-white/12 rounded-xl px-3 py-2 min-w-[185px]">
                            {standings.slice(0, 5).map((s) => (
                                <div
                                    key={s.racerIdx}
                                    className={`flex items-center justify-between gap-2 text-[11px] font-bold ${
                                        s.isPlayer ? 'text-amber-300' : 'text-zinc-200'
                                    }`}
                                >
                                    <div className="flex items-center gap-1.5 min-w-0">
                                        <span className="font-mono text-[10px] w-3.5 text-zinc-400">{s.rank}.</span>
                                        {s.pfpDataUrl ? (
                                            <img
                                                src={s.pfpDataUrl}
                                                alt={s.name}
                                                className="w-4 h-4 rounded-full border border-white/30 object-cover shrink-0"
                                            />
                                        ) : (
                                            <span className="w-4 h-4 rounded-full bg-zinc-700 text-[9px] flex items-center justify-center shrink-0">
                                                {(s.name[0] || 'R').toUpperCase()}
                                            </span>
                                        )}
                                        <span className="truncate max-w-[95px]">{s.name}</span>
                                    </div>
                                    <span className="font-mono text-[10px] text-zinc-400 shrink-0">L{s.lap}</span>
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="flex items-center gap-2 pointer-events-auto">
                        <button
                            onClick={onCycleCamera}
                            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-950/85 hover:bg-zinc-800 active:scale-95 text-white/90 border border-white/15 text-xs font-bold uppercase transition"
                            title="Change Camera (Key: C)"
                        >
                            <Camera className="w-4 h-4" />
                            <span className="hidden sm:inline">{cameraMode}</span>
                        </button>

                        <button
                            onClick={onToggleSound}
                            className="p-2 rounded-xl bg-zinc-950/85 hover:bg-zinc-800 active:scale-95 text-white/90 border border-white/15 transition"
                            title="Toggle Sound & Music"
                        >
                            {isMuted ? (
                                <VolumeX className="w-4 h-4 text-red-400" />
                            ) : (
                                <Volume2 className="w-4 h-4 text-emerald-400" />
                            )}
                        </button>

                        <button
                            onClick={onRestart}
                            className="p-2 rounded-xl bg-zinc-950/85 hover:bg-zinc-800 active:scale-95 text-white/90 border border-white/15 transition"
                            title="Restart Race (Key: R)"
                        >
                            <RotateCcw className="w-4 h-4" />
                        </button>

                        <button
                            onClick={onPause}
                            className="p-2 rounded-xl bg-zinc-950/85 hover:bg-zinc-800 active:scale-95 text-white/90 border border-white/15 transition"
                            title="Pause (Key: Esc / P)"
                        >
                            <Pause className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            </div>

            {/* Center: Countdown Display & Action Toasts */}
            <div className="self-center flex flex-col items-center justify-center my-auto">
                {countdown && (
                    <div className="text-center drop-shadow-[0_10px_25px_rgba(0,0,0,0.85)]">
                        <span
                            className={`font-display font-bold italic tracking-tighter text-7xl md:text-9xl ${
                                countdown === 'GO!' ? 'text-emerald-400' : 'text-amber-400'
                            }`}
                        >
                            {countdown}
                        </span>
                    </div>
                )}

                {toast && (
                    <div className="mt-4 px-4 py-1.5 rounded-full bg-zinc-950/90 border border-white/25 text-white font-black italic tracking-wider text-sm md:text-base uppercase shadow-xl flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-amber-400" />
                        {toast}
                    </div>
                )}
            </div>

            {/* Bottom Bar: Minimap & Speedometer */}
            <div className="flex items-end justify-between w-full">
                <div className="pointer-events-auto">
                    <Minimap meta={courseMeta} playerPos={playerPos} racers={racerDots} />
                    <div className="text-[11px] font-bold text-white/60 tracking-wider uppercase mt-1 px-1">
                        {courseName}
                    </div>
                </div>

                <div className="flex flex-col items-end gap-3 pointer-events-auto">
                    <div className="flex items-center gap-2 bg-zinc-950/90 border border-white/15 rounded-2xl p-2 px-3 shadow-xl">
                        <span className="text-[10px] font-bold text-white/50 uppercase tracking-widest mr-1">
                            BOOSTS:
                        </span>
                        <div className="flex gap-1.5">
                            {[0, 1, 2].map((i) => {
                                const filled = i < speedUps;
                                return (
                                    <button
                                        key={i}
                                        onClick={onUseSpeedUp}
                                        disabled={!filled}
                                        className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all ${
                                            filled
                                                ? 'bg-amber-500 shadow-[0_0_12px_rgba(245,158,11,0.75)] cursor-pointer active:scale-95'
                                                : 'bg-white/5 border border-white/10 cursor-default opacity-40'
                                        }`}
                                        title="Use Speed-up Boost (Key: Shift / E)"
                                    >
                                        <Zap className={`w-4 h-4 ${filled ? 'fill-white text-white' : 'text-white/30'}`} />
                                    </button>
                                );
                            })}
                        </div>
                        <span className="text-[10px] font-mono text-white/40 ml-1 hidden sm:inline">[SHIFT]</span>
                    </div>

                    <Speedometer
                        speed={speed}
                        mtChargeRatio={mtChargeRatio}
                        mtTier={mtTier}
                        boosting={boosting}
                        driftDir={driftDir}
                    />
                </div>
            </div>

            {/* Mobile Touch Controls */}
            <div className="fixed inset-x-4 bottom-4 pointer-events-none md:hidden flex justify-between items-end z-20">
                <div className="flex gap-2 pointer-events-auto">
                    <button
                        onTouchStart={() => onTouchSteer?.(-1)}
                        onTouchEnd={() => onTouchSteer?.(0)}
                        className="w-14 h-14 rounded-2xl bg-zinc-950/90 border border-white/20 active:bg-white/30 text-white font-black text-xl flex items-center justify-center"
                    >
                        ◀
                    </button>
                    <button
                        onTouchStart={() => onTouchSteer?.(1)}
                        onTouchEnd={() => onTouchSteer?.(0)}
                        className="w-14 h-14 rounded-2xl bg-zinc-950/90 border border-white/20 active:bg-white/30 text-white font-black text-xl flex items-center justify-center"
                    >
                        ▶
                    </button>
                </div>

                <div className="flex gap-2 pointer-events-auto items-end">
                    <button
                        onTouchStart={() => onTouchDrift?.(true)}
                        onTouchEnd={() => onTouchDrift?.(false)}
                        className="w-14 h-14 rounded-2xl bg-cyan-600 border border-cyan-400/50 active:bg-cyan-500 text-white font-bold text-xs flex flex-col items-center justify-center"
                    >
                        <span>DRIFT</span>
                        <span className="text-[9px] opacity-75">HOP</span>
                    </button>

                    <button
                        onTouchStart={() => onTouchBrake?.(true)}
                        onTouchEnd={() => onTouchBrake?.(false)}
                        className="w-12 h-12 rounded-2xl bg-red-600 border border-red-400/50 active:bg-red-500 text-white font-bold text-xs flex items-center justify-center"
                    >
                        REV
                    </button>

                    <button
                        onTouchStart={() => onTouchThrottle?.(true)}
                        onTouchEnd={() => onTouchThrottle?.(false)}
                        className="w-16 h-16 rounded-2xl bg-emerald-600 border border-emerald-400/50 active:bg-emerald-500 text-white font-black text-sm flex items-center justify-center shadow-lg"
                    >
                        GAS
                    </button>
                </div>
            </div>
        </div>
    );
};
