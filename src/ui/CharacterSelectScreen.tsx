import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ArrowLeft, Music, Play, Plus, Sparkles, Volume2, VolumeX } from 'lucide-react';
import {
    extractMinecraftFacePfp,
    type MinecraftSkinDef,
    type PlayerProfile,
} from '../engine/customContent';
import { createDriverRig } from '../render/robloxRig';

interface CharacterSelectScreenProps {
    skins: MinecraftSkinDef[];
    equippedSkinId: string;
    playerProfile: PlayerProfile;
    isMuted: boolean;
    characterMusicName: string;
    onSelectSkin: (skinId: string) => void;
    onBackToLicense: () => void;
    onContinueToRaceMenu: () => void;
    onOpenSkinStudio: () => void;
    onOpenSkinPlace: () => void;
    onOpenAudioStudio: () => void;
    onToggleSound: () => void;
}

export const CharacterSelectScreen: React.FC<CharacterSelectScreenProps> = ({
    skins,
    equippedSkinId,
    playerProfile,
    isMuted,
    characterMusicName,
    onSelectSkin,
    onBackToLicense,
    onContinueToRaceMenu,
    onOpenSkinStudio,
    onOpenSkinPlace,
    onOpenAudioStudio,
    onToggleSound,
}) => {
    const selectedSkin = skins.find((s) => s.id === equippedSkinId) ?? skins[0]!;
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const liveSkinUrlRef = useRef(selectedSkin?.dataUrl || '');
    liveSkinUrlRef.current = selectedSkin?.dataUrl || '';

    const [faceMap, setFaceMap] = useState<Record<string, string>>({});

    useEffect(() => {
        let cancelled = false;
        void Promise.all(
            skins.map(async (s) => [s.id, await extractMinecraftFacePfp(s.dataUrl, s.name)] as const),
        ).then((pairs) => {
            if (cancelled) return;
            const next: Record<string, string> = {};
            for (const [id, url] of pairs) next[id] = url;
            setFaceMap(next);
        });
        return () => {
            cancelled = true;
        };
    }, [skins]);

    // Left 3D rotating Minecraft character model turntable
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
        renderer.setSize(canvas.clientWidth || 280, canvas.clientHeight || 280, false);
        renderer.outputColorSpace = THREE.SRGBColorSpace;

        const scene = new THREE.Scene();
        const cam = new THREE.PerspectiveCamera(
            38,
            (canvas.clientWidth || 280) / (canvas.clientHeight || 280),
            2,
            2000,
        );
        cam.position.set(0, 52, 148);
        cam.lookAt(0, 38, 0);

        scene.add(new THREE.HemisphereLight(0xffffff, 0x1e293b, 1.4));
        const sun = new THREE.DirectionalLight(0xffffff, 1.5);
        sun.position.set(80, 150, 110);
        scene.add(sun);

        let curUrl = liveSkinUrlRef.current;
        let rig = createDriverRig({
            driverType: 'minecraft',
            skinDataUrl: curUrl,
        });
        scene.add(rig.root);

        let rafId = 0;
        const tick = (now: number) => {
            rafId = requestAnimationFrame(tick);
            if (liveSkinUrlRef.current !== curUrl) {
                curUrl = liveSkinUrlRef.current;
                scene.remove(rig.root);
                rig.dispose();
                rig = createDriverRig({
                    driverType: 'minecraft',
                    skinDataUrl: curUrl,
                });
                scene.add(rig.root);
            }
            const t = now * 0.001;
            rig.root.rotation.y = Math.sin(t * 0.65) * 0.6;
            rig.pose({
                mode: 'kart',
                steer: Math.sin(t * 1.4) * 0.25,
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

    return (
        <div className="fixed inset-0 z-30 flex flex-col overflow-hidden bg-[#05070e] select-none">
            {/* Classic Top Chrome Bar ("Characters" + Checker Accent + Periwinkle Divider) */}
            <header
                className="relative px-6 pt-3 pb-2 shrink-0"
                style={{
                    background:
                        'repeating-linear-gradient(to bottom, #ffffff 0px, #ffffff 4px, #e4e7f0 4px, #e4e7f0 6px)',
                }}
            >
                <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-600">
                            Characters
                        </h1>
                        <div className="hidden sm:flex items-center gap-2 bg-zinc-200/80 border border-zinc-400/40 rounded-xl px-2.5 py-1">
                            {playerProfile.pfpDataUrl && (
                                <img
                                    src={playerProfile.pfpDataUrl}
                                    alt={playerProfile.playerName}
                                    referrerPolicy="no-referrer"
                                    className="w-6 h-6 rounded-md object-cover border border-zinc-500"
                                />
                            )}
                            <span className="text-xs font-black text-zinc-700">{playerProfile.playerName}</span>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={onOpenSkinPlace}
                            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-100 hover:bg-emerald-200 border border-emerald-400 text-emerald-900 text-xs font-bold cursor-pointer whitespace-nowrap"
                        >
                            <Sparkles className="w-3.5 h-3.5" /> The Skin Place
                        </button>
                        <button
                            type="button"
                            onClick={onOpenAudioStudio}
                            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-100 hover:bg-indigo-200 border border-indigo-300 text-indigo-900 text-xs font-bold cursor-pointer whitespace-nowrap"
                        >
                            <Music className="w-3.5 h-3.5" /> {characterMusicName}
                        </button>
                        <button
                            type="button"
                            onClick={onToggleSound}
                            className="p-2 rounded-xl bg-zinc-200 hover:bg-zinc-300 border border-zinc-400/60 text-zinc-800 cursor-pointer"
                            title={isMuted ? 'Unmute' : 'Mute'}
                        >
                            {isMuted ? <VolumeX className="w-4 h-4 text-red-600" /> : <Volume2 className="w-4 h-4" />}
                        </button>
                    </div>
                </div>

                <svg
                    viewBox="0 0 1000 30"
                    preserveAspectRatio="none"
                    className="w-full h-6 mt-1 -mb-4 pointer-events-none"
                >
                    <path
                        d="M 0 24 L 315 24 Q 345 24 360 14 Q 375 4 405 4 L 1000 4"
                        fill="none"
                        stroke="#9ca3db"
                        strokeWidth="6"
                    />
                </svg>
            </header>

            {/* Dark Main Stage: Left Character Model & Name | Right Skin Grid + Plus Tile */}
            <main className="flex-1 overflow-y-auto px-6 sm:px-10 py-4 grid grid-cols-1 md:grid-cols-12 gap-6 items-center max-w-6xl w-full mx-auto">
                {/* Left Column: 3D Character Model + Name */}
                <div className="md:col-span-5 flex flex-col items-center justify-center text-center">
                    <div className="w-full max-w-[290px] aspect-square flex items-center justify-center relative">
                        <div className="absolute inset-x-10 bottom-5 h-6 rounded-full bg-indigo-500/20 blur-md" />
                        <canvas ref={canvasRef} width={290} height={290} className="w-full h-full relative z-10" />
                    </div>
                    <div className="mt-1">
                        <div className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                            {selectedSkin.name}
                        </div>
                        <div className="text-xs font-bold uppercase tracking-widest text-indigo-300 mt-0.5">
                            {selectedSkin.resolution === 128 ? '128×128 HD' : '64×64'} Minecraft Driver • {selectedSkin.author}
                        </div>
                    </div>
                </div>

                {/* Right Column: Skin Grid with Yellow Corner Cursor + Add "+" Button */}
                <div className="md:col-span-7 flex flex-col gap-4">
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-4 items-center">
                        {skins.map((skin) => {
                            const selected = skin.id === selectedSkin.id;
                            return (
                                <button
                                    key={skin.id}
                                    type="button"
                                    onClick={() => onSelectSkin(skin.id)}
                                    className={`relative aspect-[4/3] rounded-xl bg-white p-1.5 transition-transform cursor-pointer flex flex-col items-center justify-center ${
                                        selected ? 'scale-105 shadow-[0_0_24px_rgba(250,204,21,0.35)]' : 'opacity-85 hover:opacity-100'
                                    }`}
                                >
                                    {/* Signature Yellow 4-Corner Bracket Cursor */}
                                    {selected && (
                                        <>
                                            <span className="absolute -top-1.5 -left-1.5 w-4 h-4 border-t-[5px] border-l-[5px] border-yellow-400 rounded-tl-md pointer-events-none" />
                                            <span className="absolute -top-1.5 -right-1.5 w-4 h-4 border-t-[5px] border-r-[5px] border-yellow-400 rounded-tr-md pointer-events-none" />
                                            <span className="absolute -bottom-1.5 -left-1.5 w-4 h-4 border-b-[5px] border-l-[5px] border-yellow-400 rounded-bl-md pointer-events-none" />
                                            <span className="absolute -bottom-1.5 -right-1.5 w-4 h-4 border-b-[5px] border-r-[5px] border-yellow-400 rounded-br-md pointer-events-none" />
                                        </>
                                    )}
                                    <img
                                        src={faceMap[skin.id] || skin.dataUrl}
                                        alt={skin.name}
                                        className="w-12 h-12 sm:w-14 sm:h-14 rounded-lg object-cover border border-zinc-300"
                                        style={{ imageRendering: 'pixelated' }}
                                    />
                                    <span className="mt-1 text-[10px] font-black text-zinc-900 truncate w-full px-1">
                                        {skin.name}
                                    </span>
                                </button>
                            );
                        })}

                        {/* Giant Plus "+" Tile matching reference screenshot */}
                        <button
                            type="button"
                            onClick={onOpenSkinStudio}
                            title="Create or Import 64×64 / 128×128 Skin"
                            className="aspect-[4/3] rounded-xl border-2 border-dashed border-white/30 hover:border-yellow-400 bg-white/5 hover:bg-white/10 flex flex-col items-center justify-center text-white transition cursor-pointer group"
                        >
                            <Plus className="w-10 h-10 stroke-[3] text-white group-hover:text-yellow-400 transition" />
                            <span className="text-[10px] font-bold text-zinc-300 mt-0.5">Add Skin</span>
                        </button>
                    </div>
                </div>
            </main>

            {/* Classic Bottom Chrome Bar with "<- Back" Button & Continue CTA */}
            <footer
                className="relative px-6 pt-3 pb-3 shrink-0"
                style={{
                    background:
                        'repeating-linear-gradient(to bottom, #ffffff 0px, #ffffff 4px, #e4e7f0 4px, #e4e7f0 6px)',
                }}
            >
                <svg
                    viewBox="0 0 1000 28"
                    preserveAspectRatio="none"
                    className="w-full h-6 -mt-5 mb-1 pointer-events-none"
                >
                    <path
                        d="M 0 4 L 240 4 Q 268 4 284 15 Q 298 24 328 24 L 1000 24"
                        fill="none"
                        stroke="#9ca3db"
                        strokeWidth="6"
                    />
                </svg>

                <div className="flex items-center justify-between gap-3">
                    <button
                        type="button"
                        onClick={onBackToLicense}
                        className="flex items-center gap-2 px-6 py-2 rounded-full bg-gradient-to-b from-white to-zinc-300 hover:from-white hover:to-zinc-200 border-2 border-zinc-400 text-zinc-700 font-black text-base shadow-[0_3px_0_#94a3b8] active:translate-y-0.5 cursor-pointer"
                    >
                        <ArrowLeft className="w-5 h-5" />
                        <span>Back</span>
                    </button>

                    <button
                        type="button"
                        onClick={onContinueToRaceMenu}
                        className="flex items-center gap-2 px-7 py-2.5 rounded-full bg-gradient-to-b from-amber-300 to-amber-500 hover:from-amber-200 hover:to-amber-400 border-2 border-amber-700 text-black font-black text-sm sm:text-base uppercase tracking-wide shadow-[0_3px_0_#b45309] active:translate-y-0.5 cursor-pointer"
                    >
                        <span>Choose Course & Mode</span>
                        <Play className="w-4 h-4 fill-black" />
                    </button>
                </div>
            </footer>
        </div>
    );
};
