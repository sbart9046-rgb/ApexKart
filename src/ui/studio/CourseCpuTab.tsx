import React, { useMemo, useState } from 'react';
import {
    Plus,
    Trash2,
    Upload,
    CheckCircle2,
    AlertTriangle,
    Play,
    Gauge,
    Save,
    Box,
    Move,
    ArrowUpDown,
    MousePointerClick,
    Copy,
} from 'lucide-react';
import {
    BUILTIN_COURSE_MODELS,
    DEFAULT_CPU_PROFILE,
    DEFAULT_CUSTOM_COURSE_TEMPLATE,
    type CourseModelPlacement,
    type CpuDrivingProfile,
    type CpuSectionDirective,
    type CustomCourseFeature,
    type CustomCourseModelAsset,
    type CustomMusicTrack,
    type CustomTrackSpec,
    type RoadTexturePreset,
    type WallTexturePreset,
} from '../../engine/customContent';
import { customSpecToTrackDef, tryValidateCustomCourse } from '../../tracks/customCourse';
import {
    CourseEditor3D,
    closestLoopSegmentIndex,
    type EditorToolMode,
} from './CourseEditor3D';

interface CourseCpuTabProps {
    courses: CustomTrackSpec[];
    musicTracks: CustomMusicTrack[];
    onSaveCourse: (course: CustomTrackSpec) => void;
    onDeleteCourse: (id: string) => void;
    onRaceCustomCourse: (course: CustomTrackSpec) => void;
    onToast: (msg: string) => void;
}

const SHAPE_PRESETS: { name: string; pts: [number, number][]; heights?: number[] }[] = [
    {
        name: 'Grand Circuit',
        pts: DEFAULT_CUSTOM_COURSE_TEMPLATE.controlPoints,
        heights: DEFAULT_CUSTOM_COURSE_TEMPLATE.nodeHeights,
    },
    {
        name: 'Super Oval',
        pts: [
            [-5000, -10500],
            [-9500, 0],
            [-5000, 10500],
            [5000, 10500],
            [9500, 0],
            [5000, -10500],
        ],
    },
    {
        name: 'Technical Kidney',
        pts: [
            [0, -11000],
            [-10500, -6500],
            [-12000, 5500],
            [-4000, 13500],
            [4500, 6500],
            [10500, 10500],
            [14500, 2000],
            [9500, -9000],
        ],
    },
    {
        name: 'Triple Hairpin',
        pts: [
            [-12000, -10000],
            [-13500, 2500],
            [-5000, 12000],
            [2500, 4000],
            [7000, 12500],
            [14500, 7000],
            [12500, -8500],
            [1500, -12500],
        ],
    },
    {
        name: 'Mega Stadium (70k)',
        pts: [
            [0, -34000],
            [-26000, -28000],
            [-35000, 0],
            [-26000, 28000],
            [0, 35000],
            [26000, 28000],
            [35000, 0],
            [26000, -28000],
        ],
    },
];

const ROAD_PRESETS: { id: RoadTexturePreset; label: string }[] = [
    { id: 'asphalt', label: 'Asphalt' },
    { id: 'voxel_grass', label: 'Pixel Stone' },
    { id: 'checkered', label: 'Checkered' },
    { id: 'cobble', label: 'Cobblestone' },
    { id: 'rainbow', label: 'Rainbow Neon' },
    { id: 'custom', label: 'Uploaded PNG' },
];

const WALL_PRESETS: { id: WallTexturePreset; label: string }[] = [
    { id: 'curb', label: 'Racing Curb' },
    { id: 'stone', label: 'Brick Wall' },
    { id: 'neon', label: 'Neon Rail' },
    { id: 'wood', label: 'Timber Guard' },
    { id: 'custom', label: 'Uploaded PNG' },
];

function ensureFourSectors(profile: CpuDrivingProfile): CpuSectionDirective[] {
    const names = ['Sector 1 (Start)', 'Sector 2 (Mid A)', 'Sector 3 (Mid B)', 'Sector 4 (Final)'];
    return [0, 1, 2, 3].map((idx) => {
        const found = profile.sectionDirectives.find((s) => s.sectionIdx === idx);
        return (
            found ?? {
                sectionIdx: idx,
                name: names[idx]!,
                speedMult: 1.0,
                laneOffset: 0,
                driftMode: 'auto',
            }
        );
    });
}

function normalizedHeights(ptsLen: number, raw?: number[]): number[] {
    return Array.from({ length: ptsLen }, (_, i) => raw?.[i] ?? 0);
}

function cloneTrackDraft(base: CustomTrackSpec): CustomTrackSpec {
    return {
        ...base,
        controlPoints: base.controlPoints.map((p) => [...p] as [number, number]),
        nodeHeights: normalizedHeights(base.controlPoints.length, base.nodeHeights),
        features: base.features.map((f) => ({ ...f })),
        models: (base.models ?? []).map((m) => ({ ...m })),
        customModelAssets: (base.customModelAssets ?? []).map((a) => ({ ...a })),
        theme: { ...base.theme },
        cpuProfile: {
            ...DEFAULT_CPU_PROFILE,
            ...base.cpuProfile,
            sectionDirectives: ensureFourSectors(base.cpuProfile),
        },
    };
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
        bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
}

export const CourseCpuTab: React.FC<CourseCpuTabProps> = ({
    courses,
    musicTracks,
    onSaveCourse,
    onDeleteCourse,
    onRaceCustomCourse,
    onToast,
}) => {
    const [draft, setDraft] = useState<CustomTrackSpec>(() =>
        cloneTrackDraft(courses[0] ?? DEFAULT_CUSTOM_COURSE_TEMPLATE),
    );

    const [selectedPt, setSelectedPt] = useState(0);
    const [selectedModelId, setSelectedModelId] = useState<string | null>(
        () => draft.models?.[0]?.id ?? null,
    );
    const [toolMode, setToolMode] = useState<EditorToolMode>('sculpt');
    const [activeModelTemplateRef, setActiveModelTemplateRef] = useState<string>('arch_gate');
    const [rightTab, setRightTab] = useState<'models' | 'cpu' | 'features' | 'surface'>('models');
    const [activeSector, setActiveSector] = useState(0);

    const validation = useMemo(() => tryValidateCustomCourse(draft), [draft]);
    const texOpts = useMemo(() => customSpecToTrackDef(draft).texOpts, [draft]);

    const handleMoveNode = (idx: number, x: number, z: number, heightOffset?: number) => {
        setDraft((d) => {
            const nextPts = d.controlPoints.map((p, i) =>
                i === idx ? ([x, z] as [number, number]) : p,
            );
            const heights = normalizedHeights(d.controlPoints.length, d.nodeHeights);
            if (heightOffset !== undefined) heights[idx] = heightOffset;
            return { ...d, controlPoints: nextPts, nodeHeights: heights };
        });
    };

    const insertNodeAtSegment = (afterIdx: number, wx: number, wz: number) => {
        setDraft((d) => {
            const n = d.controlPoints.length;
            const idxA = Math.max(0, Math.min(n - 1, afterIdx));
            const idxB = (idxA + 1) % n;
            const heights = normalizedHeights(n, d.nodeHeights);
            const midH = Math.round(((heights[idxA] ?? 0) + (heights[idxB] ?? 0)) * 0.5);

            const nextPts = [...d.controlPoints];
            nextPts.splice(idxA + 1, 0, [Math.round(wx / 50) * 50, Math.round(wz / 50) * 50]);
            const nextHeights = [...heights];
            nextHeights.splice(idxA + 1, 0, midH);

            const shiftedFeatures = d.features.map((f) =>
                f.pointIdx > idxA ? { ...f, pointIdx: f.pointIdx + 1 } : f,
            );
            return {
                ...d,
                controlPoints: nextPts,
                nodeHeights: nextHeights,
                features: shiftedFeatures,
            };
        });
        setSelectedPt(afterIdx + 1);
        setSelectedModelId(null);
    };

    const handleInsertNodeNear = (wx: number, wz: number) => {
        const segIdx = closestLoopSegmentIndex(draft.controlPoints, wx, wz);
        insertNodeAtSegment(segIdx, wx, wz);
        onToast(`Added node #${segIdx + 2} (U)`);
    };

    const handleInsertAfterSelected = () => {
        const n = draft.controlPoints.length;
        const idx = Math.max(0, Math.min(n - 1, selectedPt));
        const a = draft.controlPoints[idx]!;
        const b = draft.controlPoints[(idx + 1) % n]!;
        insertNodeAtSegment(idx, (a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5);
    };

    const handleDeleteSelectedNode = () => {
        if (draft.controlPoints.length <= 5) return;
        const idx = Math.max(0, Math.min(draft.controlPoints.length - 1, selectedPt));
        setDraft((d) => {
            const nextPts = d.controlPoints.filter((_, i) => i !== idx);
            const heights = normalizedHeights(d.controlPoints.length, d.nodeHeights).filter(
                (_, i) => i !== idx,
            );
            const nextFeat = d.features
                .filter((f) => f.pointIdx !== idx)
                .map((f) => (f.pointIdx > idx ? { ...f, pointIdx: f.pointIdx - 1 } : f));
            return { ...d, controlPoints: nextPts, nodeHeights: heights, features: nextFeat };
        });
        setSelectedPt(Math.max(0, idx - 1));
    };

    const spawnModelAt = (modelRef: string, x: number, y: number, z: number, rotYDeg = 0) => {
        const builtinLabel = BUILTIN_COURSE_MODELS.find((m) => m.id === modelRef)?.label;
        const assetLabel = modelRef.startsWith('asset:')
            ? draft.customModelAssets?.find((a) => a.id === modelRef.slice(6))?.name
            : undefined;
        const baseName = builtinLabel ?? assetLabel ?? '3D Prop';
        const id = `mdl_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
        const placement: CourseModelPlacement = {
            id,
            name: baseName,
            modelRef,
            x: Math.round(x / 50) * 50,
            y: Math.round(y / 20) * 20,
            z: Math.round(z / 50) * 50,
            rotYDeg: Math.round(rotYDeg),
            scale: 1.0,
        };
        setDraft((d) => ({
            ...d,
            models: [...(d.models ?? []), placement],
        }));
        setSelectedModelId(id);
    };

    const spawnModelNearSelectedNode = (modelRef: string) => {
        const n = draft.controlPoints.length;
        const idx = Math.max(0, Math.min(n - 1, selectedPt));
        const a = draft.controlPoints[idx]!;
        const b = draft.controlPoints[(idx + 1) % n]!;
        const h = 2500 + (draft.nodeHeights?.[idx] ?? 0);
        const dx = b[0] - a[0];
        const dz = b[1] - a[1];
        const len = Math.hypot(dx, dz) || 1;
        const headingDeg = (Math.atan2(dx, dz) * 180) / Math.PI;
        if (modelRef === 'arch_gate') {
            spawnModelAt(modelRef, a[0], h, a[1], headingDeg);
        } else {
            // Place cleanly beside the track shoulder
            const rx = -dz / len;
            const rz = dx / len;
            const sideDist = (draft.roadWidth || 1300) + 650;
            spawnModelAt(modelRef, a[0] + rx * sideDist, h, a[1] + rz * sideDist, headingDeg);
        }
        setActiveModelTemplateRef(modelRef);
        onToast('Placed 3D model on course');
    };

    const handleUploadModelFile = (file: File | undefined) => {
        if (!file) return;
        const lower = file.name.toLowerCase();
        const format: 'glb' | 'gltf' | 'obj' | null = lower.endsWith('.glb')
            ? 'glb'
            : lower.endsWith('.gltf')
              ? 'gltf'
              : lower.endsWith('.obj')
                ? 'obj'
                : null;
        if (!format) {
            onToast('Unsupported file — upload .glb, .gltf, or .obj');
            return;
        }
        if (file.size > 3_500_000) {
            onToast('Model exceeds 3.5 MB browser storage limit');
            return;
        }

        const reader = new FileReader();
        reader.onload = () => {
            const cleanName = file.name.replace(/\.(glb|gltf|obj)$/i, '').slice(0, 28) || 'Custom 3D Model';
            const assetId = `asset_${Date.now()}`;
            let data = '';
            if (format === 'glb') {
                if (!(reader.result instanceof ArrayBuffer)) return;
                data = arrayBufferToBase64(reader.result);
            } else {
                data = typeof reader.result === 'string' ? reader.result : '';
            }
            if (!data) return;

            const asset: CustomCourseModelAsset = {
                id: assetId,
                name: cleanName,
                format,
                data,
            };
            const refStr = `asset:${assetId}`;
            setDraft((d) => ({
                ...d,
                customModelAssets: [...(d.customModelAssets ?? []), asset],
            }));
            setActiveModelTemplateRef(refStr);

            // Immediately place one copy near the selected track node
            const n = draft.controlPoints.length;
            const idx = Math.max(0, Math.min(n - 1, selectedPt));
            const a = draft.controlPoints[idx]!;
            const b = draft.controlPoints[(idx + 1) % n]!;
            const h = 2500 + (draft.nodeHeights?.[idx] ?? 0);
            const dx = b[0] - a[0];
            const dz = b[1] - a[1];
            const len = Math.hypot(dx, dz) || 1;
            const sideDist = (draft.roadWidth || 1300) + 600;
            spawnModelAt(
                refStr,
                a[0] + (-dz / len) * sideDist,
                h,
                a[1] + (dx / len) * sideDist,
                (Math.atan2(dx, dz) * 180) / Math.PI,
            );
            onToast(`Imported 3D model: ${cleanName}`);
        };
        if (format === 'glb') reader.readAsArrayBuffer(file);
        else reader.readAsText(file);
    };

    const handleMoveModel = (id: string, x: number, y: number, z: number) => {
        setDraft((d) => ({
            ...d,
            models: (d.models ?? []).map((m) =>
                m.id === id ? { ...m, x, y, z } : m,
            ),
        }));
    };

    const updateSelectedModel = (patch: Partial<CourseModelPlacement>) => {
        if (!selectedModelId) return;
        setDraft((d) => ({
            ...d,
            models: (d.models ?? []).map((m) =>
                m.id === selectedModelId ? { ...m, ...patch } : m,
            ),
        }));
    };

    const handleUploadSurface = (kind: 'road' | 'wall' | 'baseplate' | 'skybox', file: File | undefined) => {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            const url = typeof reader.result === 'string' ? reader.result : '';
            if (!url) return;
            if (kind === 'road') {
                setDraft((d) => ({ ...d, roadTexturePreset: 'custom', customRoadTextureDataUrl: url }));
                onToast('Custom road texture uploaded');
            } else if (kind === 'wall') {
                setDraft((d) => ({ ...d, wallTexturePreset: 'custom', customWallTextureDataUrl: url }));
                onToast('Custom wall texture uploaded');
            } else if (kind === 'baseplate') {
                setDraft((d) => ({ ...d, layoutMode: 'baseplate', baseplatePhotoDataUrl: url }));
                onToast('Baseplate photo applied');
            } else {
                setDraft((d) => ({ ...d, skyboxPngDataUrl: url }));
                onToast('Custom skybox PNG applied');
            }
        };
        reader.readAsDataURL(file);
    };

    const handleUploadCourseAudio = (file: File | undefined) => {
        if (!file) return;
        if (file.size > 16_000_000) {
            onToast('Audio file too large (max 16 MB)');
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            const url = typeof reader.result === 'string' ? reader.result : '';
            if (!url) return;
            setDraft((d) => ({
                ...d,
                customCourseAudioDataUrl: url,
                customCourseAudioName: file.name,
            }));
            onToast(`Attached audio: ${file.name}`);
        };
        reader.readAsDataURL(file);
    };

    const scaleCourseBy = (factor: number) => {
        setDraft((d) => {
            const pts = d.controlPoints;
            let cx = 0;
            let cz = 0;
            for (const [x, z] of pts) {
                cx += x;
                cz += z;
            }
            cx /= pts.length || 1;
            cz /= pts.length || 1;
            const nextPts = pts.map(([x, z]) => [
                Math.round((cx + (x - cx) * factor) / 50) * 50,
                Math.round((cz + (z - cz) * factor) / 50) * 50,
            ] as [number, number]);
            return {
                ...d,
                controlPoints: nextPts,
                models: (d.models ?? []).map((m) => ({
                    ...m,
                    x: Math.round((cx + (m.x - cx) * factor) / 50) * 50,
                    z: Math.round((cz + (m.z - cz) * factor) / 50) * 50,
                })),
            };
        });
        onToast(factor > 1 ? 'Course scaled bigger!' : 'Course scaled smaller!');
    };

    const currentFeature = draft.features.find((f) => f.pointIdx === selectedPt);
    const currentNodeHeight = draft.nodeHeights?.[selectedPt] ?? 0;
    const selectedModel = (draft.models ?? []).find((m) => m.id === selectedModelId) ?? null;

    const setPointFeature = (kind: CustomCourseFeature['kind'] | 'none') => {
        setDraft((d) => {
            const others = d.features.filter((f) => f.pointIdx !== selectedPt);
            if (kind === 'none') return { ...d, features: others };
            const strength = kind === 'ramp' ? 480 : kind === 'bump' ? 360 : kind === 'bank' ? 14 : 1;
            return { ...d, features: [...others, { pointIdx: selectedPt, kind, strength }] };
        });
    };

    const saveDraftCourse = (): CustomTrackSpec | null => {
        if (!validation.ok) {
            onToast(`Fix course first: ${validation.error}`);
            return null;
        }
        const saved: CustomTrackSpec = {
            ...draft,
            name: draft.name.trim() || 'Custom Circuit',
        };
        onSaveCourse(saved);
        return saved;
    };

    const updateSectorDirective = (idx: number, patch: Partial<CpuSectionDirective>) => {
        setDraft((d) => {
            const dirs = ensureFourSectors(d.cpuProfile).map((sec) =>
                sec.sectionIdx === idx ? { ...sec, ...patch } : sec,
            );
            return {
                ...d,
                cpuProfile: {
                    ...d.cpuProfile,
                    sectionDirectives: dirs,
                },
            };
        });
    };

    const sectorDir = ensureFourSectors(draft.cpuProfile)[activeSector]!;

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 h-full">
            {/* Left column: Course List + Interactive 3D Track & Model Viewport */}
            <div className="lg:col-span-7 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <select
                            value={draft.id}
                            onChange={(e) => {
                                const found = courses.find((c) => c.id === e.target.value);
                                if (found) {
                                    const cloned = cloneTrackDraft(found);
                                    setDraft(cloned);
                                    setSelectedPt(0);
                                    setSelectedModelId(cloned.models?.[0]?.id ?? null);
                                }
                            }}
                            className="bg-zinc-900 border border-white/15 rounded-xl px-3 py-1.5 text-xs font-bold text-white"
                        >
                            {courses.length === 0 && <option value={draft.id}>{draft.name} (Unsaved)</option>}
                            {courses.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name}
                                </option>
                            ))}
                        </select>
                        <button
                            onClick={() => {
                                const id = `user_track_${Date.now()}`;
                                const cloned = cloneTrackDraft({
                                    ...DEFAULT_CUSTOM_COURSE_TEMPLATE,
                                    id,
                                    name: `Custom Track ${courses.length + 1}`,
                                });
                                setDraft(cloned);
                                setSelectedPt(0);
                                setSelectedModelId(cloned.models?.[0]?.id ?? null);
                            }}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-xs font-bold whitespace-nowrap"
                        >
                            <Plus className="w-3.5 h-3.5" /> New
                        </button>
                        {courses.some((c) => c.id === draft.id) && (
                            <button
                                onClick={() => onDeleteCourse(draft.id)}
                                className="p-1.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 text-red-300"
                                title="Delete Course"
                            >
                                <Trash2 className="w-3.5 h-3.5" />
                            </button>
                        )}
                    </div>

                    <div className="flex flex-wrap gap-1">
                        {SHAPE_PRESETS.map((sp) => (
                            <button
                                key={sp.name}
                                onClick={() => {
                                    setDraft((d) => ({
                                        ...d,
                                        controlPoints: sp.pts.map((p) => [...p] as [number, number]),
                                        nodeHeights: normalizedHeights(sp.pts.length, sp.heights),
                                        features: [],
                                    }));
                                    setSelectedPt(0);
                                }}
                                className="px-2 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-[10px] font-bold text-zinc-300 whitespace-nowrap"
                            >
                                {sp.name}
                            </button>
                        ))}
                        <button
                            onClick={() => scaleCourseBy(1.35)}
                            className="px-2 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/35 text-[10px] font-bold text-cyan-200 whitespace-nowrap"
                            title="Scale track coordinates 35% larger"
                        >
                            Size +35%
                        </button>
                        <button
                            onClick={() => scaleCourseBy(0.75)}
                            className="px-2 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-white/15 text-[10px] font-bold text-zinc-300 whitespace-nowrap"
                            title="Scale track coordinates 25% smaller"
                        >
                            Size -25%
                        </button>
                    </div>
                </div>

                {/* Live 3D Three.js Viewport */}
                <CourseEditor3D
                    draft={draft}
                    builtCourse={validation.ok ? validation.built : null}
                    texOpts={texOpts}
                    selectedPt={selectedPt}
                    selectedModelId={selectedModelId}
                    toolMode={toolMode}
                    activeModelTemplateRef={activeModelTemplateRef}
                    onSelectPt={setSelectedPt}
                    onSelectModel={setSelectedModelId}
                    onMoveNode={handleMoveNode}
                    onInsertNodeNear={handleInsertNodeNear}
                    onMoveModel={handleMoveModel}
                    onPlaceModelAt={(x, y, z) => spawnModelAt(activeModelTemplateRef, x, y, z)}
                />

                {/* 3D Tool Mode & Node/Model Quick Bar */}
                <div className="rounded-xl px-3 py-2.5 bg-zinc-900/95 border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1 bg-zinc-950 p-1 rounded-xl border border-white/10">
                        <button
                            onClick={() => setToolMode('sculpt')}
                            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold whitespace-nowrap ${
                                toolMode === 'sculpt'
                                    ? 'bg-amber-500 text-black'
                                    : 'text-zinc-300 hover:text-white'
                            }`}
                        >
                            <Move className="w-3.5 h-3.5" /> Move XZ
                        </button>
                        <button
                            onClick={() => setToolMode('height')}
                            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold whitespace-nowrap ${
                                toolMode === 'height'
                                    ? 'bg-cyan-400 text-black'
                                    : 'text-zinc-300 hover:text-white'
                            }`}
                        >
                            <ArrowUpDown className="w-3.5 h-3.5" /> Height Y
                        </button>
                        <button
                            onClick={() => {
                                setToolMode('place_model');
                                setRightTab('models');
                            }}
                            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold whitespace-nowrap ${
                                toolMode === 'place_model'
                                    ? 'bg-emerald-400 text-black'
                                    : 'text-zinc-300 hover:text-white'
                            }`}
                        >
                            <MousePointerClick className="w-3.5 h-3.5" /> Click Place 3D
                        </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-amber-400 tabular-nums">
                            Node #{selectedPt + 1} · Y {currentNodeHeight >= 0 ? `+${currentNodeHeight}` : currentNodeHeight}
                        </span>
                        <button
                            onClick={handleInsertAfterSelected}
                            className="px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/35 font-bold text-cyan-200 whitespace-nowrap"
                            title="Or hover in 3D viewport and press U"
                        >
                            + Add Node (U)
                        </button>
                        {draft.controlPoints.length > 5 && (
                            <button
                                onClick={handleDeleteSelectedNode}
                                className="px-2.5 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/30 font-bold text-red-300 whitespace-nowrap"
                            >
                                Remove Node
                            </button>
                        )}
                    </div>
                </div>

                {/* Live Validation Summary */}
                <div
                    className={`rounded-xl px-3.5 py-2.5 border text-xs flex items-center gap-2.5 ${
                        validation.ok
                            ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
                            : 'bg-red-500/15 border-red-500/40 text-red-200'
                    }`}
                >
                    {validation.ok ? (
                        <>
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                            <span className="tabular-nums">
                                Valid 3D Track · {(Number(validation.built.meta.length ?? 0) / 100).toFixed(0)} m ·{' '}
                                {draft.controlPoints.length} nodes · {(draft.models ?? []).length} 3D models
                            </span>
                        </>
                    ) : (
                        <>
                            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                            <span className="truncate">{validation.error}</span>
                        </>
                    )}
                </div>
            </div>

            {/* Right column: 3D Models, CPU AI, Node Features, Surface & Music */}
            <div className="lg:col-span-5 flex flex-col gap-3.5 bg-zinc-900/70 border border-white/10 rounded-2xl p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                    <input
                        type="text"
                        value={draft.name}
                        onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                        placeholder="Track Name"
                        className="bg-zinc-950 border border-white/15 rounded-xl px-3 py-1.5 text-sm font-bold text-white focus:outline-none focus:border-amber-400 w-40"
                    />
                    <div className="flex flex-wrap items-center gap-1 bg-zinc-950 p-1 rounded-xl border border-white/10">
                        {([
                            { id: 'models', label: '3D Models' },
                            { id: 'cpu', label: 'CPU AI' },
                            { id: 'features', label: 'Nodes' },
                            { id: 'surface', label: 'Look & Audio' },
                        ] as const).map((t) => (
                            <button
                                key={t.id}
                                onClick={() => setRightTab(t.id)}
                                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition ${
                                    rightTab === t.id ? 'bg-amber-500 text-black' : 'text-zinc-400 hover:text-white'
                                }`}
                            >
                                {t.label}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto pr-1 space-y-3.5 max-h-[430px]">
                    {rightTab === 'models' && (
                        <>
                            {/* Import & Built-in 3D Model Palette */}
                            <div className="bg-zinc-950/75 border border-white/10 rounded-xl p-3.5 space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                                        <Box className="w-4 h-4" /> 3D Scenery & Custom Models
                                    </span>
                                    <label className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-[11px] font-bold text-cyan-200 cursor-pointer whitespace-nowrap">
                                        <Upload className="w-3.5 h-3.5" /> Import GLB / GLTF / OBJ
                                        <input
                                            type="file"
                                            accept=".glb,.gltf,.obj"
                                            className="hidden"
                                            onChange={(e) => {
                                                handleUploadModelFile(e.target.files?.[0]);
                                                e.target.value = '';
                                            }}
                                        />
                                    </label>
                                </div>

                                <div className="grid grid-cols-2 gap-1.5">
                                    {BUILTIN_COURSE_MODELS.map((m) => (
                                        <button
                                            key={m.id}
                                            onClick={() => spawnModelNearSelectedNode(m.id)}
                                            onMouseEnter={() => setActiveModelTemplateRef(m.id)}
                                            className={`px-2.5 py-2 rounded-xl border text-left transition flex items-center justify-between gap-1 ${
                                                activeModelTemplateRef === m.id
                                                    ? 'bg-amber-500/15 border-amber-400/60 text-white'
                                                    : 'bg-zinc-900 border-white/10 text-zinc-300 hover:bg-zinc-800'
                                            }`}
                                        >
                                            <span className="text-[11px] font-semibold truncate">{m.label}</span>
                                            <span className="text-[10px] text-amber-400 shrink-0">+ Add</span>
                                        </button>
                                    ))}
                                </div>

                                {(draft.customModelAssets ?? []).length > 0 && (
                                    <div className="space-y-1.5 pt-2 border-t border-white/10">
                                        <div className="text-[11px] font-bold text-cyan-300">
                                            Imported 3D Models
                                        </div>
                                        <div className="grid grid-cols-2 gap-1.5">
                                            {draft.customModelAssets!.map((asset) => {
                                                const refStr = `asset:${asset.id}`;
                                                return (
                                                    <button
                                                        key={asset.id}
                                                        onClick={() => spawnModelNearSelectedNode(refStr)}
                                                        className={`px-2.5 py-1.5 rounded-lg border text-left flex items-center justify-between gap-1 ${
                                                            activeModelTemplateRef === refStr
                                                                ? 'bg-cyan-500/20 border-cyan-400 text-cyan-100'
                                                                : 'bg-zinc-900 border-white/10 text-zinc-300'
                                                        }`}
                                                    >
                                                        <span className="text-[11px] font-semibold truncate">
                                                            {asset.name}
                                                        </span>
                                                        <span className="text-[10px] uppercase text-cyan-400">
                                                            .{asset.format}
                                                        </span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Placed Models List & Inspector */}
                            <div className="bg-zinc-950/75 border border-white/10 rounded-xl p-3.5 space-y-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold text-white">
                                        Placed Models ({(draft.models ?? []).length})
                                    </span>
                                    <button
                                        onClick={() => setToolMode(toolMode === 'place_model' ? 'sculpt' : 'place_model')}
                                        className={`px-2 py-1 rounded-lg text-[10px] font-bold ${
                                            toolMode === 'place_model'
                                                ? 'bg-emerald-500 text-black'
                                                : 'bg-white/10 text-zinc-200 hover:bg-white/20'
                                        }`}
                                    >
                                        {toolMode === 'place_model' ? 'Click Terrain Active' : 'Enable Click-to-Place'}
                                    </button>
                                </div>

                                {(draft.models ?? []).length === 0 ? (
                                    <p className="text-xs text-zinc-400 py-2">
                                        Add a built-in 3D model above or import a .glb / .gltf / .obj file.
                                    </p>
                                ) : (
                                    <div className="max-h-28 overflow-y-auto space-y-1 pr-1">
                                        {(draft.models ?? []).map((m) => (
                                            <button
                                                key={m.id}
                                                onClick={() => setSelectedModelId(m.id)}
                                                className={`w-full px-2.5 py-1.5 rounded-lg border text-left flex items-center justify-between text-xs ${
                                                    selectedModelId === m.id
                                                        ? 'bg-cyan-500/20 border-cyan-400 text-white font-bold'
                                                        : 'bg-zinc-900 border-white/10 text-zinc-300 hover:bg-zinc-800'
                                                }`}
                                            >
                                                <span className="truncate">{m.name}</span>
                                                <span className="font-mono text-[10px] text-zinc-400 tabular-nums shrink-0">
                                                    {Math.round(m.x)}, {Math.round(m.z)}
                                                </span>
                                            </button>
                                        ))}
                                    </div>
                                )}

                                {selectedModel && (
                                    <div className="pt-2.5 border-t border-white/10 space-y-2.5">
                                        <div className="flex items-center justify-between gap-2">
                                            <input
                                                type="text"
                                                value={selectedModel.name}
                                                onChange={(e) => updateSelectedModel({ name: e.target.value })}
                                                className="bg-zinc-900 border border-white/15 rounded-lg px-2.5 py-1 text-xs font-bold text-white w-44"
                                            />
                                            <div className="flex items-center gap-1.5">
                                                <button
                                                    onClick={() =>
                                                        spawnModelAt(
                                                            selectedModel.modelRef,
                                                            selectedModel.x + 700,
                                                            selectedModel.y,
                                                            selectedModel.z + 700,
                                                            selectedModel.rotYDeg,
                                                        )
                                                    }
                                                    className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-zinc-200"
                                                    title="Duplicate Model"
                                                >
                                                    <Copy className="w-3.5 h-3.5" />
                                                </button>
                                                <button
                                                    onClick={() => {
                                                        const remId = selectedModel.id;
                                                        setDraft((d) => ({
                                                            ...d,
                                                            models: (d.models ?? []).filter((m) => m.id !== remId),
                                                        }));
                                                        setSelectedModelId(null);
                                                    }}
                                                    className="p-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-300"
                                                    title="Remove Model"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-2.5">
                                            <label className="flex flex-col gap-1">
                                                <div className="flex justify-between text-[11px] text-zinc-300">
                                                    <span>Rotation Y</span>
                                                    <span className="font-mono tabular-nums text-white">{selectedModel.rotYDeg}°</span>
                                                </div>
                                                <input
                                                    type="range"
                                                    min={-180}
                                                    max={180}
                                                    value={selectedModel.rotYDeg}
                                                    onChange={(e) => updateSelectedModel({ rotYDeg: Number(e.target.value) })}
                                                    className="w-full accent-amber-400 h-1.5"
                                                />
                                            </label>
                                            <label className="flex flex-col gap-1">
                                                <div className="flex justify-between text-[11px] text-zinc-300">
                                                    <span>Scale</span>
                                                    <span className="font-mono tabular-nums text-white">{selectedModel.scale.toFixed(2)}×</span>
                                                </div>
                                                <input
                                                    type="range"
                                                    min={30}
                                                    max={350}
                                                    value={Math.round(selectedModel.scale * 100)}
                                                    onChange={(e) => updateSelectedModel({ scale: Number(e.target.value) / 100 })}
                                                    className="w-full accent-cyan-400 h-1.5"
                                                />
                                            </label>
                                        </div>

                                        <label className="flex flex-col gap-1">
                                            <div className="flex justify-between text-[11px] text-zinc-300">
                                                <span>Altitude Y</span>
                                                <span className="font-mono tabular-nums text-white">{selectedModel.y}</span>
                                            </div>
                                            <input
                                                type="range"
                                                min={1500}
                                                max={8500}
                                                step={20}
                                                value={selectedModel.y}
                                                onChange={(e) => updateSelectedModel({ y: Number(e.target.value) })}
                                                className="w-full accent-emerald-400 h-1.5"
                                            />
                                        </label>
                                    </div>
                                )}
                            </div>
                        </>
                    )}

                    {rightTab === 'cpu' && (
                        <>
                            <div className="bg-zinc-950/75 border border-white/10 rounded-xl p-3.5 space-y-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                                        <Gauge className="w-4 h-4" /> Global CPU Driving Rules
                                    </span>
                                    <span className="font-mono text-xs text-white font-bold tabular-nums">{draft.cpuProfile.cpuCount} CPUs</span>
                                </div>

                                <label className="flex flex-col gap-1">
                                    <div className="flex justify-between text-[11px] text-zinc-300">
                                        <span>CPU Racers on Track</span>
                                        <span className="font-mono font-bold text-white tabular-nums">{draft.cpuProfile.cpuCount}</span>
                                    </div>
                                    <input
                                        type="range"
                                        min={0}
                                        max={7}
                                        value={draft.cpuProfile.cpuCount}
                                        onChange={(e) =>
                                            setDraft((d) => ({
                                                ...d,
                                                cpuProfile: { ...d.cpuProfile, cpuCount: Number(e.target.value) },
                                            }))
                                        }
                                        className="w-full accent-amber-400 h-1.5"
                                    />
                                </label>

                                <div className="grid grid-cols-4 gap-1.5">
                                    {(['chill', 'standard', 'pro', 'insane'] as const).map((diff) => (
                                        <button
                                            key={diff}
                                            onClick={() =>
                                                setDraft((d) => ({
                                                    ...d,
                                                    cpuProfile: { ...d.cpuProfile, difficulty: diff },
                                                }))
                                            }
                                            className={`py-1.5 rounded-lg border text-xs font-bold uppercase ${
                                                draft.cpuProfile.difficulty === diff
                                                    ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                                                    : 'bg-zinc-900 border-white/10 text-zinc-400'
                                            }`}
                                        >
                                            {diff}
                                        </button>
                                    ))}
                                </div>

                                <div className="grid grid-cols-3 gap-1.5">
                                    {(['never', 'corners', 'aggressive'] as const).map((ds) => (
                                        <button
                                            key={ds}
                                            onClick={() =>
                                                setDraft((d) => ({
                                                    ...d,
                                                    cpuProfile: { ...d.cpuProfile, driftStyle: ds },
                                                }))
                                            }
                                            className={`py-1.5 rounded-lg border text-[11px] font-bold uppercase ${
                                                draft.cpuProfile.driftStyle === ds
                                                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                                                    : 'bg-zinc-900 border-white/10 text-zinc-400'
                                            }`}
                                        >
                                            Drift: {ds}
                                        </button>
                                    ))}
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <label className="flex flex-col gap-1">
                                        <div className="flex justify-between text-[11px] text-zinc-300">
                                            <span>Racing Line Bias</span>
                                            <span className="font-mono text-white">
                                                {draft.cpuProfile.racingLineBias > 0.15
                                                    ? 'Left/Inside'
                                                    : draft.cpuProfile.racingLineBias < -0.15
                                                      ? 'Right/Outside'
                                                      : 'Center'}
                                            </span>
                                        </div>
                                        <input
                                            type="range"
                                            min={-100}
                                            max={100}
                                            value={Math.round(draft.cpuProfile.racingLineBias * 100)}
                                            onChange={(e) =>
                                                setDraft((d) => ({
                                                    ...d,
                                                    cpuProfile: { ...d.cpuProfile, racingLineBias: Number(e.target.value) / 100 },
                                                }))
                                            }
                                            className="w-full accent-cyan-400 h-1.5"
                                        />
                                    </label>

                                    <label className="flex flex-col gap-1">
                                        <div className="flex justify-between text-[11px] text-zinc-300">
                                            <span>Rival Aggression</span>
                                            <span className="font-mono text-white tabular-nums">{Math.round(draft.cpuProfile.aggression * 100)}%</span>
                                        </div>
                                        <input
                                            type="range"
                                            min={0}
                                            max={100}
                                            value={Math.round(draft.cpuProfile.aggression * 100)}
                                            onChange={(e) =>
                                                setDraft((d) => ({
                                                    ...d,
                                                    cpuProfile: { ...d.cpuProfile, aggression: Number(e.target.value) / 100 },
                                                }))
                                            }
                                            className="w-full accent-rose-400 h-1.5"
                                        />
                                    </label>
                                </div>

                                <div className="flex gap-3">
                                    <label className="flex items-center gap-2 text-xs text-zinc-200 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={draft.cpuProfile.useTricks}
                                            onChange={(e) =>
                                                setDraft((d) => ({
                                                    ...d,
                                                    cpuProfile: { ...d.cpuProfile, useTricks: e.target.checked },
                                                }))
                                            }
                                            className="accent-amber-400"
                                        />
                                        Perform Ramp Tricks
                                    </label>
                                    <label className="flex items-center gap-2 text-xs text-zinc-200 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={draft.cpuProfile.useBoosts}
                                            onChange={(e) =>
                                                setDraft((d) => ({
                                                    ...d,
                                                    cpuProfile: { ...d.cpuProfile, useBoosts: e.target.checked },
                                                }))
                                            }
                                            className="accent-amber-400"
                                        />
                                        Trigger Boost Items
                                    </label>
                                </div>
                            </div>

                            {/* Per-Sector CPU Line & Speed Directives */}
                            <div className="bg-zinc-950/75 border border-white/10 rounded-xl p-3.5 space-y-2.5">
                                <div className="text-xs font-black uppercase tracking-wider text-cyan-400">
                                    Per-Sector CPU Behavior (Matches 3D Guide Colors)
                                </div>
                                <div className="grid grid-cols-4 gap-1.5">
                                    {['S1 Gold', 'S2 Cyan', 'S3 Purple', 'S4 Green'].map((lbl, idx) => (
                                        <button
                                            key={lbl}
                                            onClick={() => setActiveSector(idx)}
                                            className={`py-1.5 rounded-lg border text-[11px] font-bold ${
                                                activeSector === idx
                                                    ? 'bg-white/15 border-white/50 text-white'
                                                    : 'bg-zinc-900 border-white/10 text-zinc-400'
                                            }`}
                                        >
                                            {lbl}
                                        </button>
                                    ))}
                                </div>

                                <div className="space-y-2 pt-1">
                                    <label className="flex flex-col gap-1">
                                        <div className="flex justify-between text-[11px] text-zinc-300">
                                            <span>Sector Speed Target</span>
                                            <span className="font-mono font-bold text-white tabular-nums">
                                                {Math.round(sectorDir.speedMult * 100)}%
                                            </span>
                                        </div>
                                        <input
                                            type="range"
                                            min={55}
                                            max={125}
                                            value={Math.round(sectorDir.speedMult * 100)}
                                            onChange={(e) =>
                                                updateSectorDirective(activeSector, { speedMult: Number(e.target.value) / 100 })
                                            }
                                            className="w-full accent-amber-400 h-1.5"
                                        />
                                    </label>
                                    <label className="flex flex-col gap-1">
                                        <div className="flex justify-between text-[11px] text-zinc-300">
                                            <span>Preferred Sector Lane (Right ↔ Left)</span>
                                            <span className="font-mono font-bold text-white">
                                                {sectorDir.laneOffset > 0.15
                                                    ? 'Left'
                                                    : sectorDir.laneOffset < -0.15
                                                      ? 'Right'
                                                      : 'Center'}
                                            </span>
                                        </div>
                                        <input
                                            type="range"
                                            min={-80}
                                            max={80}
                                            value={Math.round(sectorDir.laneOffset * 100)}
                                            onChange={(e) =>
                                                updateSectorDirective(activeSector, { laneOffset: Number(e.target.value) / 100 })
                                            }
                                            className="w-full accent-cyan-400 h-1.5"
                                        />
                                    </label>
                                    <div className="grid grid-cols-3 gap-1.5">
                                        {(['auto', 'force', 'none'] as const).map((dm) => (
                                            <button
                                                key={dm}
                                                onClick={() => updateSectorDirective(activeSector, { driftMode: dm })}
                                                className={`py-1.5 rounded-lg border text-[11px] font-bold uppercase ${
                                                    sectorDir.driftMode === dm
                                                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                                                        : 'bg-zinc-900 border-white/10 text-zinc-400'
                                                }`}
                                            >
                                                Drift: {dm}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </>
                    )}

                    {rightTab === 'features' && (
                        <div className="bg-zinc-950/75 border border-white/10 rounded-xl p-4 space-y-3">
                            <div className="text-xs font-bold uppercase tracking-wider text-amber-400">
                                Node #{selectedPt + 1} Elevation & Track Feature
                            </div>

                            <label className="flex flex-col gap-1">
                                <div className="flex justify-between text-xs text-zinc-300">
                                    <span>Node 3D Elevation Offset (Hill / Valley)</span>
                                    <span className="font-mono font-bold text-cyan-300 tabular-nums">
                                        {currentNodeHeight >= 0 ? `+${currentNodeHeight}` : currentNodeHeight}
                                    </span>
                                </div>
                                <input
                                    type="range"
                                    min={-1800}
                                    max={3600}
                                    step={40}
                                    value={currentNodeHeight}
                                    onChange={(e) => {
                                        const pt = draft.controlPoints[selectedPt]!;
                                        handleMoveNode(selectedPt, pt[0], pt[1], Number(e.target.value));
                                    }}
                                    className="w-full accent-cyan-400 h-1.5"
                                />
                            </label>

                            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 pt-1">
                                {(['none', 'boost', 'ramp', 'bump', 'bank'] as const).map((kind) => (
                                    <button
                                        key={kind}
                                        onClick={() => setPointFeature(kind)}
                                        className={`py-2 rounded-xl border text-xs font-bold uppercase ${
                                            (currentFeature?.kind ?? 'none') === kind
                                                ? 'bg-amber-500 text-black border-amber-300'
                                                : 'bg-zinc-900 border-white/10 text-zinc-300'
                                        }`}
                                    >
                                        {kind}
                                    </button>
                                ))}
                            </div>

                            {currentFeature && currentFeature.kind !== 'boost' && (
                                <label className="flex flex-col gap-1 pt-2">
                                    <div className="flex justify-between text-xs text-zinc-300">
                                        <span>Feature Strength</span>
                                        <span className="font-mono font-bold text-white tabular-nums">{currentFeature.strength}</span>
                                    </div>
                                    <input
                                        type="range"
                                        min={currentFeature.kind === 'bank' ? -20 : currentFeature.kind === 'bump' ? -400 : 250}
                                        max={currentFeature.kind === 'bank' ? 20 : currentFeature.kind === 'bump' ? 580 : 700}
                                        value={currentFeature.strength}
                                        onChange={(e) => {
                                            const v = Number(e.target.value);
                                            setDraft((d) => ({
                                                ...d,
                                                features: d.features.map((f) =>
                                                    f.pointIdx === selectedPt ? { ...f, strength: v } : f,
                                                ),
                                            }));
                                        }}
                                        className="w-full accent-amber-400 h-1.5"
                                    />
                                </label>
                            )}

                            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/10">
                                <label className="flex flex-col gap-1">
                                    <div className="flex justify-between text-[11px] text-zinc-300">
                                        <span>Road Half Width</span>
                                        <span className="font-mono text-white tabular-nums">{draft.roadWidth}</span>
                                    </div>
                                    <input
                                        type="range"
                                        min={950}
                                        max={4200}
                                        step={50}
                                        value={draft.roadWidth}
                                        onChange={(e) => setDraft((d) => ({ ...d, roadWidth: Number(e.target.value) }))}
                                        className="w-full accent-cyan-400 h-1.5"
                                    />
                                </label>
                                <label className="flex flex-col gap-1">
                                    <div className="flex justify-between text-[11px] text-zinc-300">
                                        <span>Lap Count</span>
                                        <span className="font-mono text-white tabular-nums">{draft.laps} Laps</span>
                                    </div>
                                    <input
                                        type="range"
                                        min={1}
                                        max={3}
                                        value={draft.laps}
                                        onChange={(e) => setDraft((d) => ({ ...d, laps: Number(e.target.value) }))}
                                        className="w-full accent-amber-400 h-1.5"
                                    />
                                </label>
                            </div>
                        </div>
                    )}

                    {rightTab === 'surface' && (
                        <div className="space-y-3">
                            {/* Course Layout Mode: Standard Track Road vs Photo Baseplate */}
                            <div className="bg-zinc-950/75 border border-white/10 rounded-xl p-3.5 space-y-2.5">
                                <div className="text-xs font-bold uppercase tracking-wider text-cyan-400">Course Surface Mode</div>
                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        onClick={() => setDraft((d) => ({ ...d, layoutMode: 'road' }))}
                                        className={`py-2 px-3 rounded-xl border text-xs font-bold ${
                                            (draft.layoutMode ?? 'road') === 'road'
                                                ? 'bg-amber-500 text-black border-amber-300'
                                                : 'bg-zinc-900 border-white/10 text-zinc-300'
                                        }`}
                                    >
                                        Standard Track Road
                                    </button>
                                    <button
                                        onClick={() => setDraft((d) => ({ ...d, layoutMode: 'baseplate' }))}
                                        className={`py-2 px-3 rounded-xl border text-xs font-bold ${
                                            draft.layoutMode === 'baseplate'
                                                ? 'bg-cyan-400 text-black border-cyan-300'
                                                : 'bg-zinc-900 border-white/10 text-zinc-300'
                                        }`}
                                    >
                                        Baseplate with Photo
                                    </button>
                                </div>

                                {draft.layoutMode === 'baseplate' && (
                                    <div className="pt-2 border-t border-white/10 space-y-2.5">
                                        <div className="flex items-center justify-between gap-2">
                                            <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-xs font-bold text-cyan-200 cursor-pointer">
                                                <Upload className="w-3.5 h-3.5" /> Upload Baseplate Photo
                                                <input
                                                    type="file"
                                                    accept="image/*"
                                                    className="hidden"
                                                    onChange={(e) => handleUploadSurface('baseplate', e.target.files?.[0])}
                                                />
                                            </label>
                                            {draft.baseplatePhotoDataUrl && (
                                                <button
                                                    onClick={() =>
                                                        setDraft((d) => ({ ...d, baseplatePhotoDataUrl: undefined, baseplateMediaKey: undefined }))
                                                    }
                                                    className="px-2.5 py-1 rounded-lg bg-red-500/20 text-red-300 text-[11px] font-bold"
                                                >
                                                    Clear Photo
                                                </button>
                                            )}
                                        </div>
                                        {draft.baseplatePhotoDataUrl && (
                                            <img
                                                src={draft.baseplatePhotoDataUrl}
                                                alt="Baseplate"
                                                className="w-full h-20 object-cover rounded-lg border border-white/15"
                                            />
                                        )}
                                        <label className="flex flex-col gap-1">
                                            <div className="flex justify-between text-[11px] text-zinc-300">
                                                <span>Baseplate Arena Size</span>
                                                <span className="font-mono text-white tabular-nums">{draft.baseplateSize ?? 28000}</span>
                                            </div>
                                            <input
                                                type="range"
                                                min={12000}
                                                max={70000}
                                                step={2000}
                                                value={draft.baseplateSize ?? 28000}
                                                onChange={(e) => setDraft((d) => ({ ...d, baseplateSize: Number(e.target.value) }))}
                                                className="w-full accent-cyan-400 h-1.5"
                                            />
                                        </label>
                                    </div>
                                )}
                            </div>

                            {/* Custom Course Audio (MP3/WAV/OGG saved reliably in IndexedDB) + Fallback Track */}
                            <div className="bg-zinc-950/75 border border-white/10 rounded-xl p-3.5 space-y-2.5">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-bold uppercase tracking-wider text-amber-400">Course Music & Custom Audio</span>
                                    <label className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-[11px] font-bold text-amber-200 cursor-pointer">
                                        <Upload className="w-3 h-3" /> Upload Audio
                                        <input
                                            type="file"
                                            accept="audio/*"
                                            className="hidden"
                                            onChange={(e) => handleUploadCourseAudio(e.target.files?.[0])}
                                        />
                                    </label>
                                </div>
                                {draft.customCourseAudioDataUrl ? (
                                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-xs text-emerald-200">
                                        <span className="truncate font-semibold">Custom: {draft.customCourseAudioName || 'Uploaded Track'}</span>
                                        <button
                                            onClick={() =>
                                                setDraft((d) => ({
                                                    ...d,
                                                    customCourseAudioDataUrl: undefined,
                                                    customCourseAudioMediaKey: undefined,
                                                    customCourseAudioName: undefined,
                                                }))
                                            }
                                            className="px-2 py-0.5 rounded bg-red-500/25 text-red-200 text-[10px] font-bold shrink-0"
                                        >
                                            Remove
                                        </button>
                                    </div>
                                ) : (
                                    <select
                                        value={draft.musicTrackId}
                                        onChange={(e) => setDraft((d) => ({ ...d, musicTrackId: e.target.value }))}
                                        className="w-full bg-zinc-900 border border-white/15 rounded-xl px-3 py-2 text-xs font-bold text-white"
                                    >
                                        {musicTracks.map((m) => (
                                            <option key={m.id} value={m.id}>
                                                {m.name} ({m.kind === 'audio' ? 'Uploaded Audio' : `${m.bpm} BPM`})
                                            </option>
                                        ))}
                                    </select>
                                )}
                            </div>

                            {/* Custom Skybox PNG */}
                            <div className="bg-zinc-950/75 border border-white/10 rounded-xl p-3.5 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-bold text-zinc-200">Custom Skybox PNG</span>
                                    <div className="flex items-center gap-1.5">
                                        <label className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white cursor-pointer">
                                            <Upload className="w-3 h-3" /> Skybox PNG
                                            <input
                                                type="file"
                                                accept="image/*"
                                                className="hidden"
                                                onChange={(e) => handleUploadSurface('skybox', e.target.files?.[0])}
                                            />
                                        </label>
                                        {draft.skyboxPngDataUrl && (
                                            <button
                                                onClick={() =>
                                                    setDraft((d) => ({ ...d, skyboxPngDataUrl: undefined, skyboxMediaKey: undefined }))
                                                }
                                                className="px-2 py-1 rounded-lg bg-red-500/20 text-red-300 text-[10px] font-bold"
                                            >
                                                Clear
                                            </button>
                                        )}
                                    </div>
                                </div>
                                {draft.skyboxPngDataUrl && (
                                    <img
                                        src={draft.skyboxPngDataUrl}
                                        alt="Skybox"
                                        className="w-full h-14 object-cover rounded-lg border border-white/15"
                                    />
                                )}
                            </div>

                            {draft.layoutMode !== 'baseplate' && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div className="bg-zinc-950/75 border border-white/10 rounded-xl p-3.5 space-y-2">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-bold text-zinc-300">Road Texture</span>
                                            <label className="flex items-center gap-1 px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[10px] font-bold text-white cursor-pointer">
                                                <Upload className="w-3 h-3" /> PNG
                                                <input
                                                    type="file"
                                                    accept="image/*"
                                                    className="hidden"
                                                    onChange={(e) => handleUploadSurface('road', e.target.files?.[0])}
                                                />
                                            </label>
                                        </div>
                                        <div className="grid grid-cols-2 gap-1.5">
                                            {ROAD_PRESETS.map((rp) => (
                                                <button
                                                    key={rp.id}
                                                    onClick={() => setDraft((d) => ({ ...d, roadTexturePreset: rp.id }))}
                                                    className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold text-left ${
                                                        draft.roadTexturePreset === rp.id
                                                            ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                                                            : 'bg-zinc-900 border-white/10 text-zinc-400'
                                                    }`}
                                                >
                                                    {rp.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="bg-zinc-950/75 border border-white/10 rounded-xl p-3.5 space-y-2">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-bold text-zinc-300">Wall Texture</span>
                                            <label className="flex items-center gap-1 px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[10px] font-bold text-white cursor-pointer">
                                                <Upload className="w-3 h-3" /> PNG
                                                <input
                                                    type="file"
                                                    accept="image/*"
                                                    className="hidden"
                                                    onChange={(e) => handleUploadSurface('wall', e.target.files?.[0])}
                                                />
                                            </label>
                                        </div>
                                        <div className="grid grid-cols-2 gap-1.5">
                                            {WALL_PRESETS.map((wp) => (
                                                <button
                                                    key={wp.id}
                                                    onClick={() => setDraft((d) => ({ ...d, wallTexturePreset: wp.id }))}
                                                    className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold text-left ${
                                                        draft.wallTexturePreset === wp.id
                                                            ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                                                            : 'bg-zinc-900 border-white/10 text-zinc-400'
                                                    }`}
                                                >
                                                    {wp.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )}

                            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 bg-zinc-950/75 border border-white/10 rounded-xl p-3">
                                {(['sky', 'ground', 'road', 'offroad', 'wall', 'accent'] as const).map((k) => (
                                    <label key={k} className="flex flex-col gap-1 text-[10px] text-zinc-400 uppercase font-bold">
                                        {k}
                                        <input
                                            type="color"
                                            value={draft.theme[k]}
                                            onChange={(e) =>
                                                setDraft((d) => ({
                                                    ...d,
                                                    theme: { ...d.theme, [k]: e.target.value, fog: k === 'sky' ? e.target.value : d.theme.fog },
                                                }))
                                            }
                                            className="w-full h-7 bg-transparent border-0 cursor-pointer"
                                        />
                                    </label>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer Actions */}
                <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-white/10 pt-3">
                    <button
                        onClick={() => {
                            const saved = saveDraftCourse();
                            if (saved) onToast(`${saved.name} saved!`);
                        }}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-white/15 text-xs font-bold text-white"
                    >
                        <Save className="w-3.5 h-3.5" /> Validate & Save
                    </button>
                    <button
                        onClick={() => {
                            const saved = saveDraftCourse();
                            if (saved) onRaceCustomCourse(saved);
                        }}
                        className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-black uppercase tracking-wider"
                    >
                        <Play className="w-3.5 h-3.5 fill-black" /> Save & Race Course
                    </button>
                </div>
            </div>
        </div>
    );
};
