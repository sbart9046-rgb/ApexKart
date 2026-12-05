import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Pencil, Eraser, PaintBucket, Pipette, Upload, Plus, Trash2, Check, Grid } from 'lucide-react';
import type { MinecraftSkinDef } from '../../engine/customContent';
import { MinecraftDriverRig } from '../../render/minecraftSkin';

interface SkinStudioTabProps {
    skins: MinecraftSkinDef[];
    equippedSkinId: string;
    onSaveSkin: (skin: MinecraftSkinDef, equip?: boolean) => void;
    onDeleteSkin: (id: string) => void;
    onEquipSkin: (id: string) => void;
    onToast: (msg: string) => void;
}

const PALETTE = [
    '#0f172a', '#ffffff', '#e2e8f0', '#64748b',
    '#dc2626', '#f97316', '#facc15', '#22c55e',
    '#14b8a6', '#0ea5e9', '#3b82f6', '#8b5cf6',
    '#ec4899', '#cfa17d', '#9a6b48', '#451a03',
];

const UV_ZONES = [
    { name: 'Head', x: 0, y: 0, w: 32, h: 16, color: 'rgba(56,189,248,0.45)' },
    { name: 'Hat', x: 32, y: 0, w: 32, h: 16, color: 'rgba(251,191,36,0.45)' },
    { name: 'R-Leg', x: 0, y: 16, w: 16, h: 16, color: 'rgba(52,211,153,0.4)' },
    { name: 'Torso', x: 16, y: 16, w: 24, h: 16, color: 'rgba(244,114,182,0.4)' },
    { name: 'R-Arm', x: 40, y: 16, w: 16, h: 16, color: 'rgba(167,139,250,0.4)' },
    { name: 'Jacket', x: 16, y: 32, w: 24, h: 16, color: 'rgba(251,146,60,0.4)' },
    { name: 'L-Leg', x: 16, y: 48, w: 16, h: 16, color: 'rgba(52,211,153,0.4)' },
    { name: 'L-Arm', x: 32, y: 48, w: 16, h: 16, color: 'rgba(167,139,250,0.4)' },
];

export const SkinStudioTab: React.FC<SkinStudioTabProps> = ({
    skins,
    equippedSkinId,
    onSaveSkin,
    onDeleteSkin,
    onEquipSkin,
    onToast,
}) => {
    const initialSkin = skins.find((s) => s.id === equippedSkinId) ?? skins[0]!;
    const [selectedSkinId, setSelectedSkinId] = useState(initialSkin.id);
    const [skinName, setSkinName] = useState(initialSkin.name);
    const [skinAuthor, setSkinAuthor] = useState(initialSkin.author || 'Player');
    const [isBuiltin, setIsBuiltin] = useState(Boolean(initialSkin.isBuiltin));
    const [skinSize, setSkinSize] = useState<64 | 128>(initialSkin.resolution === 128 ? 128 : 64);
    const [currentDataUrl, setCurrentDataUrl] = useState(initialSkin.dataUrl);

    const [tool, setTool] = useState<'pencil' | 'eraser' | 'fill' | 'picker'>('pencil');
    const [brushSize, setBrushSize] = useState<1 | 2>(1);
    const [brushColor, setBrushColor] = useState('#ef4444');
    const [showUvGuides, setShowUvGuides] = useState(true);

    // Offscreen 64x64 or 128x128 backing canvas + visible scaled 512x512 editor canvas
    const offscreenRef = useRef<HTMLCanvasElement | null>(null);
    const checkerCacheRef = useRef<HTMLCanvasElement | null>(null);
    const editorCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const paintingRef = useRef(false);

    const skinSizeRef = useRef<64 | 128>(skinSize);
    skinSizeRef.current = skinSize;

    // Live 3D rotating skin turntable canvas
    const preview3dRef = useRef<HTMLCanvasElement | null>(null);
    const liveDataUrlRef = useRef(currentDataUrl);
    liveDataUrlRef.current = currentDataUrl;

    const getOffscreen = (size: 64 | 128 = skinSizeRef.current): HTMLCanvasElement => {
        if (!offscreenRef.current) {
            const c = document.createElement('canvas');
            c.width = size;
            c.height = size;
            offscreenRef.current = c;
        } else if (offscreenRef.current.width !== size || offscreenRef.current.height !== size) {
            offscreenRef.current.width = size;
            offscreenRef.current.height = size;
        }
        return offscreenRef.current;
    };

    const getCheckerboard = (w: number, h: number): HTMLCanvasElement => {
        if (!checkerCacheRef.current || checkerCacheRef.current.width !== w || checkerCacheRef.current.height !== h) {
            const c = document.createElement('canvas');
            c.width = w;
            c.height = h;
            const ctx = c.getContext('2d')!;
            const sq = 8; // 64x64 macro checkerboard squares across 512x512
            for (let y = 0; y < h; y += sq) {
                for (let x = 0; x < w; x += sq) {
                    ctx.fillStyle = ((x / sq + y / sq) | 0) % 2 === 0 ? '#18181b' : '#222226';
                    ctx.fillRect(x, y, sq, sq);
                }
            }
            checkerCacheRef.current = c;
        }
        return checkerCacheRef.current;
    };

    const redrawEditorCanvas = (sizeOverride?: 64 | 128) => {
        const dst = editorCanvasRef.current;
        const activeSize = sizeOverride ?? skinSizeRef.current;
        const src = getOffscreen(activeSize);
        if (!dst) return;
        const ctx = dst.getContext('2d')!;
        const w = dst.width;
        const h = dst.height;
        const cell = w / activeSize;
        const uvScale = activeSize / 64;

        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(getCheckerboard(w, h), 0, 0);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(src, 0, 0, w, h);

        if (showUvGuides) {
            const step = 4 * uvScale;
            ctx.strokeStyle = 'rgba(255,255,255,0.08)';
            ctx.lineWidth = 1;
            for (let i = 0; i <= activeSize; i += step) {
                ctx.beginPath();
                ctx.moveTo(i * cell, 0);
                ctx.lineTo(i * cell, h);
                ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(0, i * cell);
                ctx.lineTo(w, i * cell);
                ctx.stroke();
            }
            ctx.font = 'bold 10px monospace';
            for (const z of UV_ZONES) {
                const zx = z.x * uvScale;
                const zy = z.y * uvScale;
                const zw = z.w * uvScale;
                const zh = z.h * uvScale;
                ctx.strokeStyle = z.color;
                ctx.lineWidth = 1.5;
                ctx.strokeRect(zx * cell + 0.5, zy * cell + 0.5, zw * cell - 1, zh * cell - 1);
                ctx.fillStyle = 'rgba(0,0,0,0.65)';
                ctx.fillRect(zx * cell + 2, zy * cell + 2, z.name.length * 6.5 + 6, 13);
                ctx.fillStyle = '#f8fafc';
                ctx.fillText(z.name, zx * cell + 5, zy * cell + 12);
            }
        }
    };

    const loadImageIntoOffscreen = (dataUrl: string, onLoadedSize?: (sz: 64 | 128) => void) => {
        if (!dataUrl) {
            const src = getOffscreen(skinSizeRef.current);
            src.getContext('2d')!.clearRect(0, 0, src.width, src.height);
            redrawEditorCanvas();
            return;
        }
        const img = new Image();
        img.onload = () => {
            const w = img.naturalWidth || img.width || 64;
            const h = img.naturalHeight || img.height || 64;
            const detectedSize: 64 | 128 = w >= 128 ? 128 : 64;
            skinSizeRef.current = detectedSize;
            setSkinSize(detectedSize);

            const src = getOffscreen(detectedSize);
            const sctx = src.getContext('2d')!;
            sctx.clearRect(0, 0, detectedSize, detectedSize);
            sctx.imageSmoothingEnabled = false;
            if (w >= 64 && h === w / 2) {
                // Convert 2:1 legacy Minecraft skin (64x32 or 128x64) -> square 64x64 / 128x128
                const s = detectedSize / 64;
                const srcScale = w / 64;
                sctx.drawImage(img, 0, 0, w, h, 0, 0, detectedSize, detectedSize / 2);
                sctx.drawImage(img, 0, 16 * srcScale, 16 * srcScale, 16 * srcScale, 16 * s, 48 * s, 16 * s, 16 * s);
                sctx.drawImage(img, 40 * srcScale, 16 * srcScale, 16 * srcScale, 16 * srcScale, 32 * s, 48 * s, 16 * s, 16 * s);
            } else {
                sctx.drawImage(img, 0, 0, detectedSize, detectedSize);
            }
            const normalized = src.toDataURL('image/png');
            setCurrentDataUrl(normalized);
            redrawEditorCanvas(detectedSize);
            onLoadedSize?.(detectedSize);
        };
        img.src = dataUrl;
    };

    useEffect(() => {
        loadImageIntoOffscreen(initialSkin.dataUrl);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        redrawEditorCanvas();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [showUvGuides, skinSize]);

    // 3D Driver turntable preview
    useEffect(() => {
        const canvas = preview3dRef.current;
        if (!canvas) return;
        const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
        renderer.setSize(canvas.clientWidth || 240, canvas.clientHeight || 260, false);
        renderer.outputColorSpace = THREE.SRGBColorSpace;

        const scene = new THREE.Scene();
        const cam = new THREE.PerspectiveCamera(40, (canvas.clientWidth || 240) / (canvas.clientHeight || 260), 2, 2000);
        cam.position.set(0, 52, 130);
        cam.lookAt(0, 34, 0);

        scene.add(new THREE.HemisphereLight(0xffffff, 0x1e293b, 1.3));
        const sun = new THREE.DirectionalLight(0xffffff, 1.4);
        sun.position.set(80, 140, 120);
        scene.add(sun);

        let rig = new MinecraftDriverRig(liveDataUrlRef.current);
        scene.add(rig.root);
        let lastUrl = liveDataUrlRef.current;
        let rafId = 0;

        const animate = (now: number) => {
            rafId = requestAnimationFrame(animate);
            if (liveDataUrlRef.current !== lastUrl) {
                lastUrl = liveDataUrlRef.current;
                scene.remove(rig.root);
                rig.dispose();
                rig = new MinecraftDriverRig(lastUrl);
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
        rafId = requestAnimationFrame(animate);

        return () => {
            cancelAnimationFrame(rafId);
            rig.dispose();
            renderer.dispose();
        };
    }, []);

    const handleConvertResolution = (targetSize: 64 | 128) => {
        if (targetSize === skinSizeRef.current) return;
        const prevCanvas = getOffscreen(skinSizeRef.current);
        const snap = document.createElement('canvas');
        snap.width = prevCanvas.width;
        snap.height = prevCanvas.height;
        snap.getContext('2d')!.drawImage(prevCanvas, 0, 0);

        skinSizeRef.current = targetSize;
        setSkinSize(targetSize);
        const nextCanvas = getOffscreen(targetSize);
        const nctx = nextCanvas.getContext('2d')!;
        nctx.clearRect(0, 0, targetSize, targetSize);
        nctx.imageSmoothingEnabled = false;
        nctx.drawImage(snap, 0, 0, targetSize, targetSize);

        const nextUrl = nextCanvas.toDataURL('image/png');
        setCurrentDataUrl(nextUrl);
        redrawEditorCanvas(targetSize);
        onToast(
            targetSize === 128
                ? 'Upgraded canvas to 128×128 HD skin!'
                : 'Scaled canvas to 64×64 classic skin!',
        );
    };

    const applyPixelAction = (clientX: number, clientY: number) => {
        const dst = editorCanvasRef.current;
        const size = skinSizeRef.current;
        const src = getOffscreen(size);
        if (!dst) return;
        const rect = dst.getBoundingClientRect();
        const px = Math.floor(((clientX - rect.left) / rect.width) * size);
        const py = Math.floor(((clientY - rect.top) / rect.height) * size);
        if (px < 0 || px >= size || py < 0 || py >= size) return;

        const sctx = src.getContext('2d')!;
        if (tool === 'picker') {
            const d = sctx.getImageData(px, py, 1, 1).data;
            if ((d[3] ?? 0) > 0) {
                const hex = '#' + [d[0], d[1], d[2]].map((n) => n!.toString(16).padStart(2, '0')).join('');
                setBrushColor(hex);
                setTool('pencil');
            }
            return;
        }

        if (tool === 'fill') {
            const imgData = sctx.getImageData(0, 0, size, size);
            const data = imgData.data;
            const idx0 = (py * size + px) * 4;
            const tr = data[idx0]!;
            const tg = data[idx0 + 1]!;
            const tb = data[idx0 + 2]!;
            const ta = data[idx0 + 3]!;
            const col = new THREE.Color(brushColor);
            const nr = Math.round(col.r * 255);
            const ng = Math.round(col.g * 255);
            const nb = Math.round(col.b * 255);
            if (tr === nr && tg === ng && tb === nb && ta === 255) return;

            const queue: [number, number][] = [[px, py]];
            const seen = new Uint8Array(size * size);
            while (queue.length > 0) {
                const [cx, cy] = queue.pop()!;
                const ci = cy * size + cx;
                if (seen[ci]) continue;
                seen[ci] = 1;
                const o = ci * 4;
                if (data[o] !== tr || data[o + 1] !== tg || data[o + 2] !== tb || data[o + 3] !== ta) continue;
                data[o] = nr;
                data[o + 1] = ng;
                data[o + 2] = nb;
                data[o + 3] = 255;
                if (cx > 0) queue.push([cx - 1, cy]);
                if (cx < size - 1) queue.push([cx + 1, cy]);
                if (cy > 0) queue.push([cx, cy - 1]);
                if (cy < size - 1) queue.push([cx, cy + 1]);
            }
            sctx.putImageData(imgData, 0, 0);
        } else if (tool === 'eraser') {
            sctx.clearRect(px, py, brushSize, brushSize);
        } else {
            sctx.fillStyle = brushColor;
            sctx.fillRect(px, py, brushSize, brushSize);
        }

        const nextUrl = src.toDataURL('image/png');
        setCurrentDataUrl(nextUrl);
        redrawEditorCanvas(size);
    };

    const handleUploadPng = (file: File | undefined) => {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            const url = typeof reader.result === 'string' ? reader.result : '';
            if (!url) return;
            setSelectedSkinId(`skin_${Date.now()}`);
            setSkinName(file.name.replace(/\.[^.]+$/, '') || 'Uploaded Skin');
            setSkinAuthor('Custom');
            setIsBuiltin(false);
            loadImageIntoOffscreen(url, (sz) => {
                onToast(`Loaded ${sz}×${sz} Minecraft skin!`);
            });
        };
        reader.readAsDataURL(file);
    };

    const handleNewBlank = (targetSize: 64 | 128) => {
        setSelectedSkinId(`skin_${Date.now()}`);
        setSkinName(`Custom ${targetSize === 128 ? 'HD ' : ''}Racer ${skins.length + 1}`);
        setSkinAuthor('You');
        setIsBuiltin(false);
        skinSizeRef.current = targetSize;
        setSkinSize(targetSize);
        const blank = getOffscreen(targetSize);
        blank.getContext('2d')!.clearRect(0, 0, targetSize, targetSize);
        const url = blank.toDataURL('image/png');
        setCurrentDataUrl(url);
        redrawEditorCanvas(targetSize);
    };

    const handleSave = (equip: boolean) => {
        const cleanId = isBuiltin ? `skin_${Date.now()}` : selectedSkinId;
        const saved: MinecraftSkinDef = {
            id: cleanId,
            name: skinName.trim() || 'Custom Skin',
            author: skinAuthor.trim() || 'Player',
            isBuiltin: false,
            resolution: skinSize,
            dataUrl: currentDataUrl,
        };
        setSelectedSkinId(saved.id);
        setIsBuiltin(false);
        onSaveSkin(saved, equip);
        onToast(
            equip
                ? `${saved.name} (${skinSize}×${skinSize}) saved & equipped!`
                : `${saved.name} (${skinSize}×${skinSize}) saved!`,
        );
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 h-full">
            {/* Left column: Skin gallery + 3D preview */}
            <div className="lg:col-span-4 flex flex-col gap-4">
                <div className="rounded-2xl bg-zinc-900 border border-white/10 p-3 flex flex-col items-center">
                    <canvas ref={preview3dRef} width={240} height={240} className="w-full h-[220px]" />
                    <div className="w-full flex items-center justify-between text-xs text-zinc-400 pt-2 border-t border-white/10">
                        <span className="font-bold text-white truncate">{skinName}</span>
                        <span className="font-mono text-emerald-400 shrink-0">
                            {skinSize}×{skinSize} {skinSize === 128 ? 'HD RIG' : 'PIXEL RIG'}
                        </span>
                    </div>
                </div>

                <div className="rounded-2xl bg-zinc-900/80 border border-white/10 p-3.5 flex flex-col gap-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                            Skin Library ({skins.length})
                        </span>
                        <div className="flex flex-wrap items-center gap-1">
                            <label className="flex items-center gap-1 px-2 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 text-[11px] font-bold cursor-pointer">
                                <Upload className="w-3.5 h-3.5" /> Import PNG
                                <input
                                    type="file"
                                    accept="image/png,image/*"
                                    className="hidden"
                                    onChange={(e) => {
                                        handleUploadPng(e.target.files?.[0]);
                                        e.target.value = '';
                                    }}
                                />
                            </label>
                            <button
                                onClick={() => handleNewBlank(64)}
                                className="flex items-center gap-0.5 px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-[11px] font-bold cursor-pointer"
                            >
                                <Plus className="w-3 h-3" /> 64×64
                            </button>
                            <button
                                onClick={() => handleNewBlank(128)}
                                className="flex items-center gap-0.5 px-2 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-[11px] font-bold cursor-pointer"
                            >
                                <Plus className="w-3 h-3" /> 128×128
                            </button>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2 max-h-56 overflow-y-auto pr-1">
                        {skins.map((s) => {
                            const editing = s.id === selectedSkinId;
                            const equipped = s.id === equippedSkinId;
                            return (
                                <div
                                    key={s.id}
                                    onClick={() => {
                                        setSelectedSkinId(s.id);
                                        setSkinName(s.name);
                                        setSkinAuthor(s.author);
                                        setIsBuiltin(Boolean(s.isBuiltin));
                                        loadImageIntoOffscreen(s.dataUrl);
                                    }}
                                    className={`p-2 rounded-xl border cursor-pointer flex items-center justify-between gap-2 ${
                                        editing
                                            ? 'bg-amber-500/15 border-amber-400/70'
                                            : 'bg-zinc-950/60 border-white/10 hover:border-white/25'
                                    }`}
                                >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <img
                                            src={s.dataUrl}
                                            alt={s.name}
                                            style={{ imageRendering: 'pixelated' }}
                                            className="w-9 h-9 rounded bg-zinc-900 border border-white/15 shrink-0 object-cover"
                                        />
                                        <div className="min-w-0">
                                            <div className="text-xs font-bold text-white truncate">{s.name}</div>
                                            <div className="text-[10px] text-zinc-400">
                                                {s.author} • {s.resolution === 128 ? '128×128 HD' : '64×64'}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                        {equipped ? (
                                            <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                                                EQUIPPED
                                            </span>
                                        ) : (
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onEquipSkin(s.id);
                                                    onToast(`Equipped skin: ${s.name}`);
                                                }}
                                                className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[10px] font-bold text-white cursor-pointer"
                                            >
                                                Equip
                                            </button>
                                        )}
                                        {!s.isBuiltin && (
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onDeleteSkin(s.id);
                                                }}
                                                className="p-1 rounded text-red-400 hover:bg-red-500/20 cursor-pointer"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* Right column: 64x64 & 128x128 Pixel Painter */}
            <div className="lg:col-span-8 flex flex-col gap-3.5 bg-zinc-900/70 border border-white/10 rounded-2xl p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/10 pb-3">
                    <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[200px]">
                        <input
                            type="text"
                            value={skinName}
                            onChange={(e) => setSkinName(e.target.value)}
                            placeholder="Skin Name"
                            className="bg-zinc-950 border border-white/15 rounded-xl px-3 py-1.5 text-sm font-bold text-white focus:outline-none focus:border-amber-400 w-44"
                        />

                        {/* Resolution Toggle: 64x64 vs 128x128 HD */}
                        <div className="flex items-center bg-zinc-950 p-1 rounded-xl border border-white/10">
                            <button
                                type="button"
                                onClick={() => handleConvertResolution(64)}
                                className={`px-2 py-1 rounded-lg text-[11px] font-black cursor-pointer ${
                                    skinSize === 64 ? 'bg-amber-500 text-black' : 'text-zinc-400 hover:text-white'
                                }`}
                            >
                                64×64
                            </button>
                            <button
                                type="button"
                                onClick={() => handleConvertResolution(128)}
                                className={`px-2 py-1 rounded-lg text-[11px] font-black cursor-pointer ${
                                    skinSize === 128 ? 'bg-emerald-500 text-black' : 'text-zinc-400 hover:text-white'
                                }`}
                            >
                                128×128 HD
                            </button>
                        </div>

                        <button
                            onClick={() => setShowUvGuides((v) => !v)}
                            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                                showUvGuides
                                    ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                                    : 'bg-zinc-950 border-white/15 text-zinc-400'
                            }`}
                        >
                            <Grid className="w-3.5 h-3.5" /> UV Guides
                        </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                        {([
                            { id: 'pencil', icon: Pencil, label: 'Draw' },
                            { id: 'eraser', icon: Eraser, label: 'Erase' },
                            { id: 'fill', icon: PaintBucket, label: 'Fill' },
                            { id: 'picker', icon: Pipette, label: 'Pick' },
                        ] as const).map(({ id, icon: Icon, label }) => (
                            <button
                                key={id}
                                onClick={() => setTool(id)}
                                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                                    tool === id
                                        ? 'bg-cyan-500 text-black border-cyan-300'
                                        : 'bg-zinc-950 border-white/10 text-zinc-300 hover:text-white'
                                }`}
                            >
                                <Icon className="w-3.5 h-3.5" /> {label}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="flex flex-col md:flex-row items-center md:items-start gap-4">
                    {/* 512x512 crisp canvas backing 64x64 or 128x128 */}
                    <div className="rounded-xl overflow-hidden border border-white/20 bg-zinc-950 shrink-0">
                        <canvas
                            ref={editorCanvasRef}
                            width={512}
                            height={512}
                            className="w-[320px] h-[320px] sm:w-[400px] sm:h-[400px] cursor-crosshair block touch-none"
                            onPointerDown={(e) => {
                                paintingRef.current = true;
                                e.currentTarget.setPointerCapture(e.pointerId);
                                applyPixelAction(e.clientX, e.clientY);
                            }}
                            onPointerMove={(e) => {
                                if (!paintingRef.current || tool === 'fill') return;
                                applyPixelAction(e.clientX, e.clientY);
                            }}
                            onPointerUp={() => {
                                paintingRef.current = false;
                            }}
                        />
                    </div>

                    {/* Color Palette & Quick Tips */}
                    <div className="flex-1 flex flex-col gap-3 w-full">
                        <div className="bg-zinc-950/70 border border-white/10 rounded-xl p-3 space-y-2.5">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">Active Color</span>
                                <input
                                    type="color"
                                    value={brushColor}
                                    onChange={(e) => setBrushColor(e.target.value)}
                                    className="w-10 h-7 bg-transparent border-0 cursor-pointer"
                                />
                            </div>
                            <div className="grid grid-cols-8 md:grid-cols-4 gap-1.5">
                                {PALETTE.map((c) => (
                                    <button
                                        key={c}
                                        onClick={() => {
                                            setBrushColor(c);
                                            if (tool === 'eraser') setTool('pencil');
                                        }}
                                        className={`h-7 rounded-md border cursor-pointer ${
                                            brushColor.toLowerCase() === c.toLowerCase()
                                                ? 'border-white scale-105'
                                                : 'border-white/20'
                                        }`}
                                        style={{ backgroundColor: c }}
                                    />
                                ))}
                            </div>
                            <div className="flex items-center justify-between pt-1 border-t border-white/10">
                                <span className="text-[11px] font-bold text-zinc-400">Pixel Brush Size</span>
                                <div className="flex gap-1">
                                    {([1, 2] as const).map((sz) => (
                                        <button
                                            key={sz}
                                            type="button"
                                            onClick={() => setBrushSize(sz)}
                                            className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer ${
                                                brushSize === sz
                                                    ? 'bg-cyan-500 text-black'
                                                    : 'bg-zinc-900 border border-white/10 text-zinc-300'
                                            }`}
                                        >
                                            {sz}×{sz}px
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div className="bg-zinc-950/70 border border-white/10 rounded-xl p-3 text-xs text-zinc-400 space-y-1.5 leading-relaxed">
                            <div className="font-bold text-white">64×64 &amp; 128×128 HD UV Layout</div>
                            <p>
                                Supports classic 64×64, legacy 64×32, and newer 128×128 HD Minecraft skins! Toggle 128×128 HD to upgrade any skin or upload a 128×128 PNG directly.
                            </p>
                        </div>

                        <div className="flex flex-wrap gap-2 mt-auto pt-2">
                            <button
                                onClick={() => handleSave(false)}
                                className="flex-1 px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-white/15 text-xs font-bold text-white cursor-pointer"
                            >
                                Save Skin
                            </button>
                            <button
                                onClick={() => handleSave(true)}
                                className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-black uppercase tracking-wider cursor-pointer"
                            >
                                <Check className="w-4 h-4" /> Save &amp; Equip
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
