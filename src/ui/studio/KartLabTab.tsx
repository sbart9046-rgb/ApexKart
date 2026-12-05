import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Upload, Plus, Copy, Trash2, Check, Sparkles, Box, Layers, Bike, Car } from 'lucide-react';
import {
    BUILTIN_CUSTOM_KARTS,
    type BodyTexturePreset,
    type CustomCourseModelAsset,
    type CustomKartSpec,
    type KartBodyStyle,
    type KartExhaustStyle,
    type KartStatsPreset,
    type KartWingStyle,
    type VehicleBuildMode,
    type VehicleClass,
    type VehicleShapeKind,
    type VehicleShapePart,
    type WheelStyle,
    type WheelTexturePreset,
} from '../../engine/customContent';
import { buildCustomKart } from '../../render/customKart';

interface KartLabTabProps {
    karts: CustomKartSpec[];
    selectedVehicleRef: string;
    playerSkinDataUrl: string;
    onSaveKart: (spec: CustomKartSpec, equip?: boolean) => void;
    onDeleteKart: (id: string) => void;
    onEquipKart: (vehicleRef: string) => void;
    onToast: (msg: string) => void;
}

const KART_BODY_STYLES: { id: KartBodyStyle; label: string }[] = [
    { id: 'voxel', label: 'Voxel Craft' },
    { id: 'wedge', label: 'Aero Wedge' },
    { id: 'formula', label: 'Formula Open' },
    { id: 'roadster', label: 'GT Roadster' },
    { id: 'monster', label: 'Monster Rig' },
    { id: 'hover', label: 'Hover Pod' },
];

const BIKE_BODY_STYLES: { id: KartBodyStyle; label: string }[] = [
    { id: 'sport_bike', label: 'Sport Superbike' },
    { id: 'chopper_bike', label: 'Street Chopper' },
];

const WHEEL_STYLES: { id: WheelStyle; label: string }[] = [
    { id: 'voxel', label: 'Voxel Block' },
    { id: 'kart', label: 'Classic Kart' },
    { id: 'slick', label: 'Pro Slick' },
    { id: 'knobby', label: 'Offroad Knobby' },
    { id: 'turbine', label: 'Turbo Blade' },
    { id: 'chrome', label: 'Deep Dish' },
];

const SHAPE_KINDS: { id: VehicleShapeKind; label: string }[] = [
    { id: 'box', label: 'Box' },
    { id: 'cylinder', label: 'Cylinder' },
    { id: 'sphere', label: 'Sphere' },
    { id: 'wedge', label: 'Wedge' },
    { id: 'cone', label: 'Cone' },
    { id: 'torus', label: 'Torus Ring' },
];

const BODY_TEXTURES: { id: BodyTexturePreset; label: string }[] = [
    { id: 'solid', label: 'Solid Gloss' },
    { id: 'stripes', label: 'Twin Stripes' },
    { id: 'checker', label: 'Checkered' },
    { id: 'carbon', label: 'Carbon Fiber' },
    { id: 'voxel_brick', label: 'Voxel Pixels' },
    { id: 'flames', label: 'Nitro Flames' },
    { id: 'custom', label: 'Custom PNG' },
];

const WHEEL_TEXTURES: { id: WheelTexturePreset; label: string }[] = [
    { id: 'solid', label: 'Clean Rubber' },
    { id: 'racing_lettering', label: 'Pro Lettering' },
    { id: 'voxel_tread', label: 'Pixel Tread' },
    { id: 'gold_alloy', label: 'Gold Trim' },
    { id: 'custom', label: 'Custom Upload' },
];

const STATS_PRESETS: { id: KartStatsPreset; label: string; desc: string }[] = [
    { id: 'balanced', label: 'Balanced', desc: 'All-around pace and crisp control' },
    { id: 'speed', label: 'Top Speed', desc: 'Highest straightaway velocity' },
    { id: 'accel', label: 'Quick Accel', desc: 'Snappy launch and tight steering' },
    { id: 'drift', label: 'Super Drift', desc: 'Sharp drift angle & long mini-turbo' },
    { id: 'offroad', label: 'All-Terrain', desc: 'Heavyweight grip over grass & dirt' },
];

function createStarterBodyShapes(spec: CustomKartSpec): VehicleShapePart[] {
    if (spec.vehicleClass === 'bike') {
        return [
            {
                id: `bpart_${Date.now()}_1`,
                name: 'Bike Frame',
                shape: 'box',
                x: 0,
                y: 42,
                z: 0,
                sx: 22,
                sy: 24,
                sz: 108,
                rx: 0,
                ry: 0,
                rz: 0,
                color: spec.primaryColor,
                texturePreset: spec.bodyTexturePreset === 'custom' ? 'solid' : spec.bodyTexturePreset,
            },
            {
                id: `bpart_${Date.now()}_2`,
                name: 'Front Fairing',
                shape: 'wedge',
                x: 0,
                y: 62,
                z: 46,
                sx: 24,
                sy: 24,
                sz: 44,
                rx: 0,
                ry: 0,
                rz: 0,
                color: spec.secondaryColor,
                texturePreset: 'stripes',
            },
        ];
    }
    return [
        {
            id: `bpart_${Date.now()}_1`,
            name: 'Chassis Deck',
            shape: 'box',
            x: 0,
            y: 26,
            z: 0,
            sx: 78,
            sy: 18,
            sz: 158,
            rx: 0,
            ry: 0,
            rz: 0,
            color: spec.primaryColor,
            texturePreset: spec.bodyTexturePreset === 'custom' ? 'solid' : spec.bodyTexturePreset,
        },
        {
            id: `bpart_${Date.now()}_2`,
            name: 'Front Nose',
            shape: 'wedge',
            x: 0,
            y: 35,
            z: 74,
            sx: 58,
            sy: 20,
            sz: 46,
            rx: 0,
            ry: 0,
            rz: 0,
            color: spec.secondaryColor,
            texturePreset: 'stripes',
        },
        {
            id: `bpart_${Date.now()}_3`,
            name: 'Turbo Core',
            shape: 'cylinder',
            x: 0,
            y: 40,
            z: -56,
            sx: 36,
            sy: 32,
            sz: 36,
            rx: 90,
            ry: 0,
            rz: 0,
            color: spec.accentColor,
            texturePreset: 'carbon',
        },
    ];
}

function createStarterWheelShapes(spec: CustomKartSpec): VehicleShapePart[] {
    return [
        {
            id: `wpart_${Date.now()}_1`,
            name: 'Tire Tread',
            shape: 'torus',
            x: 0,
            y: 0,
            z: 0,
            sx: 46,
            sy: 46,
            sz: 24,
            rx: 0,
            ry: 90,
            rz: 0,
            color: spec.tireColor || '#18181b',
            texturePreset: 'carbon',
        },
        {
            id: `wpart_${Date.now()}_2`,
            name: 'Alloy Hub',
            shape: 'cylinder',
            x: 0,
            y: 0,
            z: 0,
            sx: 26,
            sy: 18,
            sz: 26,
            rx: 0,
            ry: 0,
            rz: 90,
            color: spec.rimColor || '#f59e0b',
            texturePreset: 'solid',
        },
    ];
}

function arrayBufferToBase64(buf: ArrayBuffer): string {
    const bytes = new Uint8Array(buf);
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
}

function parseModelUploadFile(file: File): Promise<CustomCourseModelAsset> {
    const ext = file.name.split('.').pop()?.toLowerCase();
    const format: 'glb' | 'gltf' | 'obj' =
        ext === 'obj' ? 'obj' : ext === 'gltf' ? 'gltf' : 'glb';
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Failed to read 3D model file.'));
        if (format === 'glb') {
            reader.onload = () => {
                const buf = reader.result as ArrayBuffer;
                resolve({
                    id: `vmdl_${Date.now()}`,
                    name: file.name,
                    format: 'glb',
                    data: arrayBufferToBase64(buf),
                });
            };
            reader.readAsArrayBuffer(file);
        } else {
            reader.onload = () => {
                resolve({
                    id: `vmdl_${Date.now()}`,
                    name: file.name,
                    format,
                    data: typeof reader.result === 'string' ? reader.result : '',
                });
            };
            reader.readAsText(file);
        }
    });
}

export const KartLabTab: React.FC<KartLabTabProps> = ({
    karts,
    selectedVehicleRef,
    playerSkinDataUrl,
    onSaveKart,
    onDeleteKart,
    onEquipKart,
    onToast,
}) => {
    const activeCustomId = selectedVehicleRef.startsWith('custom:') ? selectedVehicleRef.slice(7) : null;
    const initial = karts.find((k) => k.id === activeCustomId) ?? karts[0] ?? BUILTIN_CUSTOM_KARTS[0]!;
    const [draft, setDraft] = useState<CustomKartSpec>(() => ({ ...initial }));
    const [section, setSection] = useState<'body' | 'wheels' | 'parts' | 'paint' | 'stats'>('body');

    const [selectedBodyShapeIdx, setSelectedBodyShapeIdx] = useState(0);
    const [selectedWheelShapeIdx, setSelectedWheelShapeIdx] = useState(0);
    const [selectedExtraPartIdx, setSelectedExtraPartIdx] = useState(0);

    // Interactive 3D preview canvas refs
    const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const orbitRef = useRef({ yaw: 0.72, pitch: 0.34, dist: 310, dragging: false, lastX: 0, lastY: 0 });
    const draftRef = useRef(draft);
    draftRef.current = draft;
    const draftVersionRef = useRef(1);
    useEffect(() => {
        draftVersionRef.current += 1;
    }, [draft, playerSkinDataUrl]);

    useEffect(() => {
        const canvas = previewCanvasRef.current;
        if (!canvas) return;
        const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
        renderer.setSize(canvas.clientWidth || 440, canvas.clientHeight || 320, false);
        renderer.outputColorSpace = THREE.SRGBColorSpace;

        const scene = new THREE.Scene();
        const cam = new THREE.PerspectiveCamera(42, (canvas.clientWidth || 440) / (canvas.clientHeight || 320), 5, 5000);

        scene.add(new THREE.HemisphereLight(0xf0f9ff, 0x1e293b, 1.3));
        const sun = new THREE.DirectionalLight(0xffffff, 1.6);
        sun.position.set(300, 500, 400);
        scene.add(sun);

        const padGeo = new THREE.CylinderGeometry(165, 175, 10, 32);
        const padMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.35 });
        const pad = new THREE.Mesh(padGeo, padMat);
        pad.position.y = -5;
        scene.add(pad);

        const ringGeo = new THREE.RingGeometry(156, 162, 48);
        ringGeo.rotateX(-Math.PI / 2);
        const ringMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.position.y = 1;
        scene.add(ring);

        const kartRoot = new THREE.Group();
        scene.add(kartRoot);
        let builtModel = buildCustomKart(draftRef.current, playerSkinDataUrl);
        kartRoot.add(builtModel.body);
        for (const w of builtModel.wheels) kartRoot.add(w);

        let lastBuiltVer = draftVersionRef.current;
        let rafId = 0;

        const animate = (now: number) => {
            rafId = requestAnimationFrame(animate);

            const w = canvas.clientWidth || 440;
            const h = canvas.clientHeight || 320;
            if (canvas.width !== w || canvas.height !== h) {
                renderer.setSize(w, h, false);
                cam.aspect = w / h;
                cam.updateProjectionMatrix();
            }

            if (draftVersionRef.current !== lastBuiltVer) {
                lastBuiltVer = draftVersionRef.current;
                kartRoot.clear();
                builtModel.dispose();
                builtModel = buildCustomKart(draftRef.current, playerSkinDataUrl);
                kartRoot.add(builtModel.body);
                for (const wh of builtModel.wheels) kartRoot.add(wh);
            }

            const t = now * 0.001;
            if (!orbitRef.current.dragging) {
                orbitRef.current.yaw += 0.0045;
            }
            builtModel.update({
                timeSec: t,
                speed: 40,
                steer: Math.sin(t * 1.4) * 0.25,
                drifting: 0,
                throttle: true,
                braking: false,
                wheelie: false,
                airborne: false,
                boosting: false,
                trick: -1,
                trickT: -1,
                trickEngineRot: false,
            });

            const { yaw, pitch, dist } = orbitRef.current;
            cam.position.set(
                Math.sin(yaw) * Math.cos(pitch) * dist,
                38 + Math.sin(pitch) * dist,
                Math.cos(yaw) * Math.cos(pitch) * dist,
            );
            cam.lookAt(0, 36, 0);
            renderer.render(scene, cam);
        };
        rafId = requestAnimationFrame(animate);

        return () => {
            cancelAnimationFrame(rafId);
            builtModel.dispose();
            padGeo.dispose();
            padMat.dispose();
            ringGeo.dispose();
            ringMat.dispose();
            renderer.dispose();
        };
    }, [playerSkinDataUrl]);

    const isBike = (draft.vehicleClass ?? 'kart') === 'bike';
    const bodyBuildMode: VehicleBuildMode = draft.bodyBuildMode ?? 'preset';
    const wheelBuildMode: VehicleBuildMode = draft.wheelBuildMode ?? 'preset';

    const handleSwitchVehicleClass = (cls: VehicleClass) => {
        if (cls === 'bike') {
            setDraft((d) => ({
                ...d,
                vehicleClass: 'bike',
                bodyStyle:
                    d.bodyStyle === 'sport_bike' || d.bodyStyle === 'chopper_bike'
                        ? d.bodyStyle
                        : 'sport_bike',
                frontX: 0,
                rearX: 0,
                frontRadius: Math.max(24, d.frontRadius),
                rearRadius: Math.max(24, d.rearRadius),
                frontWidth: Math.min(20, d.frontWidth),
                rearWidth: Math.min(22, d.rearWidth),
                seatY: Math.max(58, d.seatY),
            }));
        } else {
            setDraft((d) => ({
                ...d,
                vehicleClass: 'kart',
                bodyStyle:
                    d.bodyStyle === 'sport_bike' || d.bodyStyle === 'chopper_bike'
                        ? 'voxel'
                        : d.bodyStyle,
                frontX: d.frontX < 25 ? 60 : d.frontX,
                rearX: d.rearX < 25 ? 64 : d.rearX,
                seatY: d.seatY > 62 ? 52 : d.seatY,
            }));
        }
    };

    const handleUploadImage = (target: 'body' | 'wheel', file: File | undefined) => {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            const url = typeof reader.result === 'string' ? reader.result : '';
            if (!url) return;
            if (target === 'body') {
                setDraft((d) => ({ ...d, bodyTexturePreset: 'custom', customBodyTextureDataUrl: url }));
                onToast('Custom body texture applied');
            } else {
                setDraft((d) => ({ ...d, wheelTexturePreset: 'custom', customWheelTextureDataUrl: url }));
                onToast('Custom wheel texture applied');
            }
        };
        reader.readAsDataURL(file);
    };

    const handleUploadModel3d = async (target: 'body' | 'wheel', file: File | undefined) => {
        if (!file) return;
        try {
            const asset = await parseModelUploadFile(file);
            if (target === 'body') {
                setDraft((d) => ({
                    ...d,
                    bodyBuildMode: 'model3d',
                    bodyModelAsset: asset,
                    bodyModelScale: d.bodyModelScale ?? 1,
                }));
                onToast(`Loaded 3D body model "${asset.name}"!`);
            } else {
                setDraft((d) => ({
                    ...d,
                    wheelBuildMode: 'model3d',
                    wheelModelAsset: asset,
                    wheelModelScale: d.wheelModelScale ?? 1,
                }));
                onToast(`Loaded 3D wheel model "${asset.name}"!`);
            }
        } catch {
            onToast('Failed to load .glb / .gltf / .obj 3D model.');
        }
    };

    const handleSave = (equip: boolean) => {
        const cleanName = draft.name.trim() || (isBike ? 'Custom Bike' : 'Custom Kart');
        let id = draft.id;
        if (draft.isBuiltin) {
            id = `kart_${Date.now()}`;
        }
        const saved: CustomKartSpec = {
            ...draft,
            id,
            name: draft.isBuiltin ? `${cleanName} Custom` : cleanName,
            isBuiltin: false,
        };
        setDraft(saved);
        onSaveKart(saved, equip);
        onToast(equip ? `${saved.name} saved & equipped!` : `${saved.name} saved!`);
    };

    const handleNew = (cls: VehicleClass) => {
        const base =
            cls === 'bike'
                ? BUILTIN_CUSTOM_KARTS.find((k) => k.vehicleClass === 'bike') ?? BUILTIN_CUSTOM_KARTS[0]!
                : BUILTIN_CUSTOM_KARTS[0]!;
        const fresh: CustomKartSpec = {
            ...base,
            id: `kart_${Date.now()}`,
            name: cls === 'bike' ? `My Bike ${karts.length + 1}` : `My Kart ${karts.length + 1}`,
            isBuiltin: false,
        };
        setDraft(fresh);
    };

    const bodyShapes = draft.customBodyShapes ?? [];
    const wheelShapes = draft.customWheelShapes ?? [];
    const extraParts = draft.extraParts ?? [];

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 h-full">
            {/* Left column: Saved karts/bikes list + 3D interactive preview */}
            <div className="lg:col-span-5 flex flex-col gap-4">
                <div className="relative rounded-2xl bg-zinc-900 border border-white/10 overflow-hidden">
                    <canvas
                        ref={previewCanvasRef}
                        className="w-full h-[270px] sm:h-[310px] cursor-grab active:cursor-grabbing block"
                        onPointerDown={(e) => {
                            orbitRef.current.dragging = true;
                            orbitRef.current.lastX = e.clientX;
                            orbitRef.current.lastY = e.clientY;
                            e.currentTarget.setPointerCapture(e.pointerId);
                        }}
                        onPointerMove={(e) => {
                            if (!orbitRef.current.dragging) return;
                            const dx = e.clientX - orbitRef.current.lastX;
                            const dy = e.clientY - orbitRef.current.lastY;
                            orbitRef.current.lastX = e.clientX;
                            orbitRef.current.lastY = e.clientY;
                            orbitRef.current.yaw -= dx * 0.01;
                            orbitRef.current.pitch = Math.max(0.08, Math.min(1.15, orbitRef.current.pitch + dy * 0.008));
                        }}
                        onPointerUp={() => {
                            orbitRef.current.dragging = false;
                        }}
                        onWheel={(e) => {
                            orbitRef.current.dist = Math.max(190, Math.min(460, orbitRef.current.dist + e.deltaY * 0.2));
                        }}
                    />
                    <div className="px-4 py-2.5 bg-zinc-950/80 border-t border-white/10 flex items-center justify-between text-xs text-zinc-400">
                        <span>Drag to orbit • Scroll to zoom</span>
                        <span className="font-mono text-amber-400">
                            {isBike ? 'BIKE (2W)' : 'KART (4W)'} • {draft.statsPreset.toUpperCase()}
                        </span>
                    </div>
                </div>

                {/* Garage List */}
                <div className="rounded-2xl bg-zinc-900/80 border border-white/10 p-3.5 flex flex-col gap-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                            Custom Karts &amp; Bikes
                        </span>
                        <div className="flex items-center gap-1.5">
                            <button
                                onClick={() => handleNew('kart')}
                                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-xs font-bold transition cursor-pointer"
                            >
                                <Plus className="w-3.5 h-3.5" /> New Kart
                            </button>
                            <button
                                onClick={() => handleNew('bike')}
                                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 text-xs font-bold transition cursor-pointer"
                            >
                                <Plus className="w-3.5 h-3.5" /> New Bike
                            </button>
                        </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                        {karts.map((k) => {
                            const editing = k.id === draft.id;
                            const equipped = selectedVehicleRef === `custom:${k.id}`;
                            const kBike = k.vehicleClass === 'bike';
                            return (
                                <div
                                    key={k.id}
                                    onClick={() => {
                                        setDraft({ ...k });
                                        setSelectedBodyShapeIdx(0);
                                        setSelectedWheelShapeIdx(0);
                                        setSelectedExtraPartIdx(0);
                                    }}
                                    className={`p-2.5 rounded-xl border cursor-pointer transition flex items-center justify-between gap-2 ${
                                        editing
                                            ? 'bg-amber-500/15 border-amber-400/70'
                                            : 'bg-zinc-950/60 border-white/10 hover:border-white/25'
                                    }`}
                                >
                                    <div className="min-w-0">
                                        <div className="text-xs font-bold text-white truncate flex items-center gap-1.5">
                                            <span
                                                className="w-2.5 h-2.5 rounded-sm shrink-0"
                                                style={{ backgroundColor: k.primaryColor }}
                                            />
                                            {k.name}
                                        </div>
                                        <div className="text-[10px] text-zinc-400 mt-0.5">
                                            {kBike ? 'Bike' : 'Kart'} • {k.bodyBuildMode ?? 'preset'}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                        {equipped ? (
                                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                                                ACTIVE
                                            </span>
                                        ) : (
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onEquipKart(`custom:${k.id}`);
                                                    onToast(`Equipped ${k.name}`);
                                                }}
                                                className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[10px] font-bold text-white cursor-pointer"
                                            >
                                                Equip
                                            </button>
                                        )}
                                        {!k.isBuiltin && (
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onDeleteKart(k.id);
                                                }}
                                                className="p-1 rounded text-red-400 hover:bg-red-500/20 cursor-pointer"
                                                title="Delete Vehicle"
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

            {/* Right column: Full customization editor */}
            <div className="lg:col-span-7 flex flex-col gap-4 bg-zinc-900/70 border border-white/10 rounded-2xl p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/10 pb-3">
                    <div className="flex flex-wrap items-center gap-2">
                        <input
                            type="text"
                            value={draft.name}
                            onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                            placeholder="Vehicle Name"
                            className="bg-zinc-950 border border-white/15 rounded-xl px-3 py-1.5 text-sm font-bold text-white focus:outline-none focus:border-amber-400 w-44 sm:w-52"
                        />

                        {/* Kart vs Bike Switch */}
                        <div className="flex items-center bg-zinc-950 p-1 rounded-xl border border-white/10">
                            <button
                                type="button"
                                onClick={() => handleSwitchVehicleClass('kart')}
                                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-black uppercase cursor-pointer ${
                                    !isBike ? 'bg-amber-500 text-black' : 'text-zinc-400 hover:text-white'
                                }`}
                            >
                                <Car className="w-3.5 h-3.5" /> Kart
                            </button>
                            <button
                                type="button"
                                onClick={() => handleSwitchVehicleClass('bike')}
                                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-black uppercase cursor-pointer ${
                                    isBike ? 'bg-cyan-500 text-black' : 'text-zinc-400 hover:text-white'
                                }`}
                            >
                                <Bike className="w-3.5 h-3.5" /> Bike
                            </button>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1 bg-zinc-950 p-1 rounded-xl border border-white/10">
                        {(
                            [
                                { id: 'body', label: 'Body' },
                                { id: 'wheels', label: 'Tires' },
                                { id: 'parts', label: `Parts (${extraParts.length})` },
                                { id: 'paint', label: 'Paint' },
                                { id: 'stats', label: 'Stats' },
                            ] as const
                        ).map((tab) => (
                            <button
                                key={tab.id}
                                onClick={() => setSection(tab.id)}
                                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold uppercase transition cursor-pointer ${
                                    section === tab.id ? 'bg-amber-500 text-black' : 'text-zinc-400 hover:text-white'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto pr-1 space-y-4 max-h-[430px]">
                    {/* SECTION: BODY (Preset, Shapes, or 3D Model) */}
                    {section === 'body' && (
                        <div className="space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2 bg-zinc-950/70 border border-white/10 rounded-xl p-2.5">
                                <span className="text-xs font-black uppercase tracking-wider text-amber-400">
                                    Body Builder Mode
                                </span>
                                <div className="flex gap-1.5">
                                    {(
                                        [
                                            { id: 'preset', label: 'Preset Style' },
                                            { id: 'shapes', label: 'Custom Shapes' },
                                            { id: 'model3d', label: '3D Model (.glb/.obj)' },
                                        ] as { id: VehicleBuildMode; label: string }[]
                                    ).map((m) => (
                                        <button
                                            key={m.id}
                                            type="button"
                                            onClick={() => {
                                                setDraft((d) => ({
                                                    ...d,
                                                    bodyBuildMode: m.id,
                                                    customBodyShapes:
                                                        m.id === 'shapes' && (!d.customBodyShapes || d.customBodyShapes.length === 0)
                                                            ? createStarterBodyShapes(d)
                                                            : d.customBodyShapes,
                                                }));
                                            }}
                                            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                                                bodyBuildMode === m.id
                                                    ? 'bg-amber-500 text-black border-amber-300'
                                                    : 'bg-zinc-900 border-white/10 text-zinc-300'
                                            }`}
                                        >
                                            {m.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {bodyBuildMode === 'preset' && (
                                <>
                                    <div>
                                        <div className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">
                                            {isBike ? 'Bike Frame Silhouette' : 'Kart Chassis Silhouette'}
                                        </div>
                                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                            {(isBike ? BIKE_BODY_STYLES : KART_BODY_STYLES).map((bs) => (
                                                <button
                                                    key={bs.id}
                                                    onClick={() => setDraft((d) => ({ ...d, bodyStyle: bs.id }))}
                                                    className={`px-3 py-2.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                                                        draft.bodyStyle === bs.id
                                                            ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                                                            : 'bg-zinc-950 border-white/10 text-zinc-300 hover:border-white/25'
                                                    }`}
                                                >
                                                    {bs.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="bg-zinc-950/70 border border-white/10 rounded-xl p-3.5 space-y-2.5">
                                            <div className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                                                Proportions
                                            </div>
                                            <SliderRow
                                                label="Length Scale"
                                                value={Math.round(draft.lengthScale * 100)}
                                                min={75}
                                                max={130}
                                                unit="%"
                                                onChange={(v) => setDraft((d) => ({ ...d, lengthScale: v / 100 }))}
                                            />
                                            <SliderRow
                                                label="Width Scale"
                                                value={Math.round(draft.widthScale * 100)}
                                                min={75}
                                                max={130}
                                                unit="%"
                                                onChange={(v) => setDraft((d) => ({ ...d, widthScale: v / 100 }))}
                                            />
                                            <SliderRow
                                                label="Height Scale"
                                                value={Math.round(draft.heightScale * 100)}
                                                min={75}
                                                max={135}
                                                unit="%"
                                                onChange={(v) => setDraft((d) => ({ ...d, heightScale: v / 100 }))}
                                            />
                                            <SliderRow
                                                label="Nose Taper"
                                                value={Math.round(draft.noseTaper * 100)}
                                                min={35}
                                                max={100}
                                                unit="%"
                                                onChange={(v) => setDraft((d) => ({ ...d, noseTaper: v / 100 }))}
                                            />
                                            <SliderRow
                                                label="Driver Seat Height"
                                                value={draft.seatY}
                                                min={42}
                                                max={82}
                                                unit="u"
                                                onChange={(v) => setDraft((d) => ({ ...d, seatY: v }))}
                                            />
                                        </div>

                                        <div className="bg-zinc-950/70 border border-white/10 rounded-xl p-3.5 space-y-3">
                                            <div>
                                                <div className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">
                                                    Rear Wing
                                                </div>
                                                <div className="grid grid-cols-2 gap-1.5">
                                                    {(['none', 'gt', 'voxel', 'dual'] as KartWingStyle[]).map((w) => (
                                                        <button
                                                            key={w}
                                                            onClick={() => setDraft((d) => ({ ...d, wingStyle: w }))}
                                                            className={`px-2 py-1.5 rounded-lg border text-xs font-bold uppercase cursor-pointer ${
                                                                draft.wingStyle === w
                                                                    ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                                                                    : 'bg-zinc-900 border-white/10 text-zinc-400'
                                                            }`}
                                                        >
                                                            {w}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                            <div>
                                                <div className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">
                                                    Exhaust Pipes
                                                </div>
                                                <div className="grid grid-cols-2 gap-1.5">
                                                    {(['dual', 'center', 'quad', 'side'] as KartExhaustStyle[]).map((ex) => (
                                                        <button
                                                            key={ex}
                                                            onClick={() => setDraft((d) => ({ ...d, exhaustStyle: ex }))}
                                                            className={`px-2 py-1.5 rounded-lg border text-xs font-bold uppercase cursor-pointer ${
                                                                draft.exhaustStyle === ex
                                                                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                                                                    : 'bg-zinc-900 border-white/10 text-zinc-400'
                                                            }`}
                                                        >
                                                            {ex}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </>
                            )}

                            {bodyBuildMode === 'shapes' && (
                                <ShapePartListEditor
                                    title={isBike ? 'Custom Bike Body Shapes' : 'Custom Kart Body Shapes'}
                                    parts={bodyShapes}
                                    selectedIdx={selectedBodyShapeIdx}
                                    onSelectIdx={setSelectedBodyShapeIdx}
                                    defaultColor={draft.primaryColor}
                                    onChange={(next) => setDraft((d) => ({ ...d, customBodyShapes: next }))}
                                    onToast={onToast}
                                />
                            )}

                            {bodyBuildMode === 'model3d' && (
                                <div className="bg-zinc-950/75 border border-white/10 rounded-xl p-4 space-y-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <div className="text-xs font-black uppercase text-white flex items-center gap-1.5">
                                                <Box className="w-4 h-4 text-amber-400" /> 3D Body Model (.glb / .gltf / .obj)
                                            </div>
                                            <div className="text-[11px] text-zinc-400 mt-0.5">
                                                {draft.bodyModelAsset
                                                    ? `Loaded: ${draft.bodyModelAsset.name} (${draft.bodyModelAsset.format.toUpperCase()})`
                                                    : 'No 3D body model uploaded yet.'}
                                            </div>
                                        </div>
                                        <label className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-black uppercase cursor-pointer">
                                            <Upload className="w-3.5 h-3.5" /> Upload 3D Model
                                            <input
                                                type="file"
                                                accept=".glb,.gltf,.obj"
                                                className="hidden"
                                                onChange={(e) => {
                                                    void handleUploadModel3d('body', e.target.files?.[0]);
                                                    e.target.value = '';
                                                }}
                                            />
                                        </label>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                        <SliderRow
                                            label="Model Scale"
                                            value={Math.round((draft.bodyModelScale ?? 1) * 100)}
                                            min={40}
                                            max={200}
                                            unit="%"
                                            onChange={(v) => setDraft((d) => ({ ...d, bodyModelScale: v / 100 }))}
                                        />
                                        <SliderRow
                                            label="Height Offset (Y)"
                                            value={draft.bodyModelOffsetY ?? 14}
                                            min={-20}
                                            max={60}
                                            unit="u"
                                            onChange={(v) => setDraft((d) => ({ ...d, bodyModelOffsetY: v }))}
                                        />
                                        <SliderRow
                                            label="Yaw Rotation"
                                            value={draft.bodyModelRotY ?? 0}
                                            min={-180}
                                            max={180}
                                            unit="°"
                                            onChange={(v) => setDraft((d) => ({ ...d, bodyModelRotY: v }))}
                                        />
                                    </div>
                                    <SliderRow
                                        label="Driver Seat Height"
                                        value={draft.seatY}
                                        min={40}
                                        max={90}
                                        unit="u"
                                        onChange={(v) => setDraft((d) => ({ ...d, seatY: v }))}
                                    />
                                </div>
                            )}
                        </div>
                    )}

                    {/* SECTION: TIRES / WHEELS (Preset, Shapes, or 3D Model + Wheel Placement) */}
                    {section === 'wheels' && (
                        <div className="space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2 bg-zinc-950/70 border border-white/10 rounded-xl p-2.5">
                                <span className="text-xs font-black uppercase tracking-wider text-cyan-400">
                                    {isBike ? 'Bike Tire Mode (2 Wheels)' : 'Kart Tire Mode (4 Wheels)'}
                                </span>
                                <div className="flex gap-1.5">
                                    {(
                                        [
                                            { id: 'preset', label: 'Preset Tire' },
                                            { id: 'shapes', label: 'Custom Shapes' },
                                            { id: 'model3d', label: '3D Model (.glb/.obj)' },
                                        ] as { id: VehicleBuildMode; label: string }[]
                                    ).map((m) => (
                                        <button
                                            key={m.id}
                                            type="button"
                                            onClick={() => {
                                                setDraft((d) => ({
                                                    ...d,
                                                    wheelBuildMode: m.id,
                                                    customWheelShapes:
                                                        m.id === 'shapes' && (!d.customWheelShapes || d.customWheelShapes.length === 0)
                                                            ? createStarterWheelShapes(d)
                                                            : d.customWheelShapes,
                                                }));
                                            }}
                                            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                                                wheelBuildMode === m.id
                                                    ? 'bg-cyan-500 text-black border-cyan-300'
                                                    : 'bg-zinc-900 border-white/10 text-zinc-300'
                                            }`}
                                        >
                                            {m.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {wheelBuildMode === 'preset' && (
                                <div>
                                    <div className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">
                                        Wheel Style
                                    </div>
                                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                                        {WHEEL_STYLES.map((ws) => (
                                            <button
                                                key={ws.id}
                                                onClick={() => setDraft((d) => ({ ...d, wheelStyle: ws.id }))}
                                                className={`px-2 py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                                                    draft.wheelStyle === ws.id
                                                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                                                        : 'bg-zinc-950 border-white/10 text-zinc-300 hover:border-white/25'
                                                }`}
                                            >
                                                {ws.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {wheelBuildMode === 'shapes' && (
                                <ShapePartListEditor
                                    title="Custom Tire & Rim Shapes (centered at wheel axle)"
                                    parts={wheelShapes}
                                    selectedIdx={selectedWheelShapeIdx}
                                    onSelectIdx={setSelectedWheelShapeIdx}
                                    defaultColor={draft.tireColor}
                                    isWheelSpace
                                    onChange={(next) => setDraft((d) => ({ ...d, customWheelShapes: next }))}
                                    onToast={onToast}
                                />
                            )}

                            {wheelBuildMode === 'model3d' && (
                                <div className="bg-zinc-950/75 border border-white/10 rounded-xl p-4 space-y-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <div className="text-xs font-black uppercase text-white flex items-center gap-1.5">
                                                <Box className="w-4 h-4 text-cyan-400" /> 3D Wheel / Tire Model (.glb / .gltf / .obj)
                                            </div>
                                            <div className="text-[11px] text-zinc-400 mt-0.5">
                                                {draft.wheelModelAsset
                                                    ? `Loaded: ${draft.wheelModelAsset.name} (${draft.wheelModelAsset.format.toUpperCase()})`
                                                    : 'No 3D wheel model uploaded yet.'}
                                            </div>
                                        </div>
                                        <label className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black text-xs font-black uppercase cursor-pointer">
                                            <Upload className="w-3.5 h-3.5" /> Upload Tire 3D Model
                                            <input
                                                type="file"
                                                accept=".glb,.gltf,.obj"
                                                className="hidden"
                                                onChange={(e) => {
                                                    void handleUploadModel3d('wheel', e.target.files?.[0]);
                                                    e.target.value = '';
                                                }}
                                            />
                                        </label>
                                    </div>
                                    <SliderRow
                                        label="Tire Model Scale"
                                        value={Math.round((draft.wheelModelScale ?? 1) * 100)}
                                        min={50}
                                        max={180}
                                        unit="%"
                                        onChange={(v) => setDraft((d) => ({ ...d, wheelModelScale: v / 100 }))}
                                    />
                                </div>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                                <div className="bg-zinc-950/70 border border-white/10 rounded-xl p-3.5 space-y-2.5">
                                    <div className="text-xs font-black uppercase tracking-wider text-amber-400">
                                        {isBike ? 'Front Bike Wheel' : 'Front Wheels Placement'}
                                    </div>
                                    {!isBike && (
                                        <SliderRow
                                            label="Track Width (X)"
                                            value={draft.frontX}
                                            min={38}
                                            max={92}
                                            unit="u"
                                            onChange={(v) => setDraft((d) => ({ ...d, frontX: v }))}
                                        />
                                    )}
                                    <SliderRow
                                        label="Vertical Mount (Y)"
                                        value={draft.frontY}
                                        min={14}
                                        max={48}
                                        unit="u"
                                        onChange={(v) => setDraft((d) => ({ ...d, frontY: v }))}
                                    />
                                    <SliderRow
                                        label="Forward Offset (Z)"
                                        value={draft.frontZ}
                                        min={40}
                                        max={115}
                                        unit="u"
                                        onChange={(v) => setDraft((d) => ({ ...d, frontZ: v }))}
                                    />
                                    <SliderRow
                                        label="Radius"
                                        value={draft.frontRadius}
                                        min={15}
                                        max={44}
                                        unit="u"
                                        onChange={(v) => setDraft((d) => ({ ...d, frontRadius: v }))}
                                    />
                                    <SliderRow
                                        label="Tire Width"
                                        value={draft.frontWidth}
                                        min={10}
                                        max={34}
                                        unit="u"
                                        onChange={(v) => setDraft((d) => ({ ...d, frontWidth: v }))}
                                    />
                                </div>

                                <div className="bg-zinc-950/70 border border-white/10 rounded-xl p-3.5 space-y-2.5">
                                    <div className="text-xs font-black uppercase tracking-wider text-cyan-400">
                                        {isBike ? 'Rear Bike Wheel' : 'Rear Wheels Placement'}
                                    </div>
                                    {!isBike && (
                                        <SliderRow
                                            label="Track Width (X)"
                                            value={draft.rearX}
                                            min={38}
                                            max={94}
                                            unit="u"
                                            onChange={(v) => setDraft((d) => ({ ...d, rearX: v }))}
                                        />
                                    )}
                                    <SliderRow
                                        label="Vertical Mount (Y)"
                                        value={draft.rearY}
                                        min={14}
                                        max={50}
                                        unit="u"
                                        onChange={(v) => setDraft((d) => ({ ...d, rearY: v }))}
                                    />
                                    <SliderRow
                                        label="Rearward Offset (Z)"
                                        value={draft.rearZ}
                                        min={-120}
                                        max={-40}
                                        unit="u"
                                        onChange={(v) => setDraft((d) => ({ ...d, rearZ: v }))}
                                    />
                                    <SliderRow
                                        label="Radius"
                                        value={draft.rearRadius}
                                        min={16}
                                        max={46}
                                        unit="u"
                                        onChange={(v) => setDraft((d) => ({ ...d, rearRadius: v }))}
                                    />
                                    <SliderRow
                                        label="Tire Width"
                                        value={draft.rearWidth}
                                        min={12}
                                        max={36}
                                        unit="u"
                                        onChange={(v) => setDraft((d) => ({ ...d, rearWidth: v }))}
                                    />
                                </div>
                            </div>
                        </div>
                    )}

                    {/* SECTION: ADD TEXTURED PARTS TO KART/BIKE */}
                    {section === 'parts' && (
                        <ShapePartListEditor
                            title={`Textured Extra Parts on ${isBike ? 'Bike' : 'Kart'}`}
                            parts={extraParts}
                            selectedIdx={selectedExtraPartIdx}
                            onSelectIdx={setSelectedExtraPartIdx}
                            defaultColor={draft.accentColor}
                            onChange={(next) => setDraft((d) => ({ ...d, extraParts: next }))}
                            onToast={onToast}
                        />
                    )}

                    {/* SECTION: PAINT & TEXTURES */}
                    {section === 'paint' && (
                        <div className="space-y-4">
                            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 bg-zinc-950/70 border border-white/10 rounded-xl p-3.5">
                                <ColorField
                                    label="Primary"
                                    value={draft.primaryColor}
                                    onChange={(c) => setDraft((d) => ({ ...d, primaryColor: c }))}
                                />
                                <ColorField
                                    label="Secondary"
                                    value={draft.secondaryColor}
                                    onChange={(c) => setDraft((d) => ({ ...d, secondaryColor: c }))}
                                />
                                <ColorField
                                    label="Accent"
                                    value={draft.accentColor}
                                    onChange={(c) => setDraft((d) => ({ ...d, accentColor: c }))}
                                />
                                <ColorField
                                    label="Tire Rubber"
                                    value={draft.tireColor}
                                    onChange={(c) => setDraft((d) => ({ ...d, tireColor: c }))}
                                />
                                <ColorField
                                    label="Wheel Rim"
                                    value={draft.rimColor}
                                    onChange={(c) => setDraft((d) => ({ ...d, rimColor: c }))}
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="bg-zinc-950/70 border border-white/10 rounded-xl p-3.5 space-y-2.5">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                                            Body Texture
                                        </span>
                                        <label className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white cursor-pointer">
                                            <Upload className="w-3.5 h-3.5" />
                                            Upload PNG
                                            <input
                                                type="file"
                                                accept="image/*"
                                                className="hidden"
                                                onChange={(e) => {
                                                    handleUploadImage('body', e.target.files?.[0]);
                                                    e.target.value = '';
                                                }}
                                            />
                                        </label>
                                    </div>
                                    <div className="grid grid-cols-2 gap-1.5">
                                        {BODY_TEXTURES.map((bt) => (
                                            <button
                                                key={bt.id}
                                                onClick={() => setDraft((d) => ({ ...d, bodyTexturePreset: bt.id }))}
                                                className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold text-left cursor-pointer ${
                                                    draft.bodyTexturePreset === bt.id
                                                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                                                        : 'bg-zinc-900 border-white/10 text-zinc-300'
                                                }`}
                                            >
                                                {bt.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="bg-zinc-950/70 border border-white/10 rounded-xl p-3.5 space-y-2.5">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold uppercase tracking-wider text-cyan-400">
                                            Wheel Texture
                                        </span>
                                        <label className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white cursor-pointer">
                                            <Upload className="w-3.5 h-3.5" />
                                            Upload PNG
                                            <input
                                                type="file"
                                                accept="image/*"
                                                className="hidden"
                                                onChange={(e) => {
                                                    handleUploadImage('wheel', e.target.files?.[0]);
                                                    e.target.value = '';
                                                }}
                                            />
                                        </label>
                                    </div>
                                    <div className="grid grid-cols-2 gap-1.5">
                                        {WHEEL_TEXTURES.map((wt) => (
                                            <button
                                                key={wt.id}
                                                onClick={() => setDraft((d) => ({ ...d, wheelTexturePreset: wt.id }))}
                                                className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold text-left cursor-pointer ${
                                                    draft.wheelTexturePreset === wt.id
                                                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                                                        : 'bg-zinc-900 border-white/10 text-zinc-300'
                                                }`}
                                            >
                                                {wt.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* SECTION: STATS */}
                    {section === 'stats' && (
                        <div className="space-y-2.5">
                            <div className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                                Kinoko Physics Tuning Class
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                {STATS_PRESETS.map((sp) => (
                                    <button
                                        key={sp.id}
                                        onClick={() => setDraft((d) => ({ ...d, statsPreset: sp.id }))}
                                        className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                                            draft.statsPreset === sp.id
                                                ? 'bg-amber-500/20 border-amber-400'
                                                : 'bg-zinc-950 border-white/10 hover:border-white/25'
                                        }`}
                                    >
                                        <div className="text-sm font-bold text-white flex items-center justify-between">
                                            {sp.label}
                                            {draft.statsPreset === sp.id && <Check className="w-4 h-4 text-amber-400" />}
                                        </div>
                                        <p className="text-xs text-zinc-400 mt-1">{sp.desc}</p>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* Save / Duplicate / Equip Footer */}
                <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-white/10 pt-3">
                    <button
                        onClick={() =>
                            setDraft((d) => ({
                                ...d,
                                id: `kart_${Date.now()}`,
                                name: `${d.name} Copy`,
                                isBuiltin: false,
                            }))
                        }
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white transition cursor-pointer"
                    >
                        <Copy className="w-3.5 h-3.5" /> Duplicate
                    </button>
                    <button
                        onClick={() => handleSave(false)}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-white/15 text-xs font-bold text-white transition cursor-pointer"
                    >
                        Save {isBike ? 'Bike' : 'Kart'}
                    </button>
                    <button
                        onClick={() => handleSave(true)}
                        className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-black uppercase tracking-wider transition cursor-pointer"
                    >
                        <Sparkles className="w-3.5 h-3.5" /> Save &amp; Equip
                    </button>
                </div>
            </div>
        </div>
    );
};

function ShapePartListEditor({
    title,
    parts,
    selectedIdx,
    defaultColor,
    isWheelSpace = false,
    onSelectIdx,
    onChange,
    onToast,
}: {
    title: string;
    parts: VehicleShapePart[];
    selectedIdx: number;
    defaultColor: string;
    isWheelSpace?: boolean;
    onSelectIdx: (idx: number) => void;
    onChange: (next: VehicleShapePart[]) => void;
    onToast: (msg: string) => void;
}) {
    const safeIdx = parts.length === 0 ? -1 : Math.min(selectedIdx, parts.length - 1);
    const active = safeIdx >= 0 ? parts[safeIdx] : undefined;

    const addPart = (shape: VehicleShapeKind) => {
        const nextPart: VehicleShapePart = {
            id: `part_${Date.now()}_${Math.floor(Math.random() * 999)}`,
            name: `${shape.charAt(0).toUpperCase() + shape.slice(1)} ${parts.length + 1}`,
            shape,
            x: 0,
            y: isWheelSpace ? 0 : 48,
            z: 0,
            sx: isWheelSpace ? 32 : 28,
            sy: isWheelSpace ? 32 : 22,
            sz: isWheelSpace ? 18 : 36,
            rx: 0,
            ry: shape === 'torus' && isWheelSpace ? 90 : 0,
            rz: shape === 'cylinder' && isWheelSpace ? 90 : 0,
            color: defaultColor || '#f59e0b',
            texturePreset: 'solid',
        };
        const next = [...parts, nextPart];
        onChange(next);
        onSelectIdx(next.length - 1);
    };

    const updateActive = (patch: Partial<VehicleShapePart>) => {
        if (safeIdx < 0) return;
        onChange(parts.map((p, i) => (i === safeIdx ? { ...p, ...patch } : p)));
    };

    const removePart = (idx: number) => {
        const next = parts.filter((_, i) => i !== idx);
        onChange(next);
        onSelectIdx(Math.max(0, Math.min(idx, next.length - 1)));
    };

    const handleUploadPartTexture = (file: File | undefined) => {
        if (!file || safeIdx < 0) return;
        const reader = new FileReader();
        reader.onload = () => {
            const url = typeof reader.result === 'string' ? reader.result : '';
            if (url) {
                updateActive({ texturePreset: 'custom', customTextureDataUrl: url });
                onToast('Custom PNG texture applied to part!');
            }
        };
        reader.readAsDataURL(file);
    };

    return (
        <div className="space-y-3">
            <div className="bg-zinc-950/70 border border-white/10 rounded-xl p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5" /> {title}
                    </span>
                    <div className="flex flex-wrap gap-1">
                        {SHAPE_KINDS.map((sk) => (
                            <button
                                key={sk.id}
                                type="button"
                                onClick={() => addPart(sk.id)}
                                className="px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/35 text-[10px] font-bold text-amber-200 cursor-pointer"
                            >
                                + {sk.label}
                            </button>
                        ))}
                    </div>
                </div>

                {parts.length === 0 ? (
                    <div className="text-xs text-zinc-400 py-3 text-center">
                        No parts yet. Click any shape button above to add a textured part to your vehicle!
                    </div>
                ) : (
                    <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                        {parts.map((p, idx) => (
                            <div
                                key={p.id}
                                onClick={() => onSelectIdx(idx)}
                                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                                    idx === safeIdx
                                        ? 'bg-amber-500 text-black border-amber-300'
                                        : 'bg-zinc-900 border-white/10 text-zinc-200 hover:border-white/25'
                                }`}
                            >
                                <span
                                    className="w-2.5 h-2.5 rounded-sm border border-black/30 shrink-0"
                                    style={{ backgroundColor: p.color }}
                                />
                                <span className="truncate max-w-[110px]">{p.name}</span>
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        removePart(idx);
                                    }}
                                    className="ml-0.5 opacity-75 hover:opacity-100 cursor-pointer"
                                    title="Remove part"
                                >
                                    ×
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {active && (
                <div className="bg-zinc-950/75 border border-white/10 rounded-xl p-3.5 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <label className="flex flex-col gap-1 text-[11px] text-zinc-300 font-bold">
                            Part Name
                            <input
                                type="text"
                                value={active.name}
                                onChange={(e) => updateActive({ name: e.target.value })}
                                className="bg-zinc-900 border border-white/15 rounded-lg px-2.5 py-1 text-xs text-white"
                            />
                        </label>

                        <label className="flex flex-col gap-1 text-[11px] text-zinc-300 font-bold">
                            Shape Geometry
                            <select
                                value={active.shape}
                                onChange={(e) => updateActive({ shape: e.target.value as VehicleShapeKind })}
                                className="bg-zinc-900 border border-white/15 rounded-lg px-2 py-1 text-xs text-white"
                            >
                                {SHAPE_KINDS.map((sk) => (
                                    <option key={sk.id} value={sk.id}>
                                        {sk.label}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <ColorField
                            label="Part Color"
                            value={active.color}
                            onChange={(c) => updateActive({ color: c })}
                        />
                    </div>

                    {/* Part Texture Preset + Upload PNG Texture */}
                    <div className="bg-zinc-900/70 border border-white/10 rounded-xl p-2.5 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase text-cyan-300">Part Texture</span>
                            <label className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-[10px] font-bold text-cyan-200 cursor-pointer">
                                <Upload className="w-3 h-3" /> Upload PNG Texture
                                <input
                                    type="file"
                                    accept="image/png,image/*"
                                    className="hidden"
                                    onChange={(e) => {
                                        handleUploadPartTexture(e.target.files?.[0]);
                                        e.target.value = '';
                                    }}
                                />
                            </label>
                        </div>
                        <div className="flex flex-wrap gap-1">
                            {BODY_TEXTURES.map((bt) => (
                                <button
                                    key={bt.id}
                                    type="button"
                                    onClick={() => updateActive({ texturePreset: bt.id })}
                                    className={`px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer ${
                                        active.texturePreset === bt.id
                                            ? 'bg-cyan-500/25 border-cyan-400 text-cyan-100'
                                            : 'bg-zinc-950 border-white/10 text-zinc-300'
                                    }`}
                                >
                                    {bt.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="space-y-1.5">
                            <div className="text-[10px] font-black uppercase text-amber-400">Position</div>
                            <SliderRow
                                label="X (Side)"
                                value={active.x}
                                min={isWheelSpace ? -40 : -100}
                                max={isWheelSpace ? 40 : 100}
                                unit="u"
                                onChange={(v) => updateActive({ x: v })}
                            />
                            <SliderRow
                                label="Y (Height)"
                                value={active.y}
                                min={isWheelSpace ? -40 : -10}
                                max={isWheelSpace ? 40 : 120}
                                unit="u"
                                onChange={(v) => updateActive({ y: v })}
                            />
                            <SliderRow
                                label="Z (Fwd/Back)"
                                value={active.z}
                                min={isWheelSpace ? -40 : -130}
                                max={isWheelSpace ? 40 : 130}
                                unit="u"
                                onChange={(v) => updateActive({ z: v })}
                            />
                        </div>

                        <div className="space-y-1.5">
                            <div className="text-[10px] font-black uppercase text-cyan-400">Size (Scale)</div>
                            <SliderRow
                                label="Width (Sx)"
                                value={active.sx}
                                min={2}
                                max={140}
                                unit="u"
                                onChange={(v) => updateActive({ sx: v })}
                            />
                            <SliderRow
                                label="Height (Sy)"
                                value={active.sy}
                                min={2}
                                max={140}
                                unit="u"
                                onChange={(v) => updateActive({ sy: v })}
                            />
                            <SliderRow
                                label="Length (Sz)"
                                value={active.sz}
                                min={2}
                                max={200}
                                unit="u"
                                onChange={(v) => updateActive({ sz: v })}
                            />
                        </div>

                        <div className="space-y-1.5">
                            <div className="text-[10px] font-black uppercase text-emerald-400">Rotation</div>
                            <SliderRow
                                label="Pitch (Rx)"
                                value={active.rx}
                                min={-180}
                                max={180}
                                unit="°"
                                onChange={(v) => updateActive({ rx: v })}
                            />
                            <SliderRow
                                label="Yaw (Ry)"
                                value={active.ry}
                                min={-180}
                                max={180}
                                unit="°"
                                onChange={(v) => updateActive({ ry: v })}
                            />
                            <SliderRow
                                label="Roll (Rz)"
                                value={active.rz}
                                min={-180}
                                max={180}
                                unit="°"
                                onChange={(v) => updateActive({ rz: v })}
                            />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

function SliderRow({
    label,
    value,
    min,
    max,
    unit,
    onChange,
}: {
    label: string;
    value: number;
    min: number;
    max: number;
    unit: string;
    onChange: (v: number) => void;
}) {
    return (
        <label className="flex flex-col gap-0.5">
            <div className="flex justify-between text-[11px]">
                <span className="text-zinc-300 font-medium">{label}</span>
                <span className="font-mono text-white font-bold">
                    {value}
                    {unit}
                </span>
            </div>
            <input
                type="range"
                min={min}
                max={max}
                value={value}
                onChange={(e) => onChange(Number(e.target.value))}
                className="w-full accent-amber-400 cursor-pointer h-1.5 bg-zinc-800 rounded-lg"
            />
        </label>
    );
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (c: string) => void }) {
    return (
        <label className="flex flex-col gap-1 cursor-pointer">
            <span className="text-[11px] font-semibold text-zinc-400">{label}</span>
            <div className="flex items-center gap-2 bg-zinc-900 border border-white/15 rounded-lg px-2 py-1">
                <input
                    type="color"
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    className="w-6 h-5 bg-transparent border-0 cursor-pointer p-0"
                />
                <span className="text-[10px] font-mono text-zinc-300 uppercase">{value}</span>
            </div>
        </label>
    );
}
