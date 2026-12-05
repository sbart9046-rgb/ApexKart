import { buildCourse, type BuiltCourse } from '../engine/course/course';
import { KCL, type TrackDef, type Zone } from '../engine/course/types';
import { DEFAULT_CPU_PROFILE, type CpuDrivingProfile, type CustomTrackSpec } from '../engine/customContent';
import type { CourseTextureOptions } from '../render/CourseMesh';

const SUBDIV_PER_POINT = 10;

function catmullRomPoint(p0: [number, number], p1: [number, number], p2: [number, number], p3: [number, number], t: number): [number, number] {
    const t2 = t * t;
    const t3 = t2 * t;
    const x =
        0.5 *
        (2 * p1[0] +
            (-p0[0] + p2[0]) * t +
            (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
            (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
    const z =
        0.5 *
        (2 * p1[1] +
            (-p0[1] + p2[1]) * t +
            (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
            (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
    return [Math.round(x), Math.round(z)];
}

export function subdivideClosedLoop(pts: [number, number][], subdiv = SUBDIV_PER_POINT): [number, number][] {
    const n = pts.length;
    if (n < 3) return pts;
    const out: [number, number][] = [];
    for (let i = 0; i < n; i++) {
        const p0 = pts[(i - 1 + n) % n]!;
        const p1 = pts[i]!;
        const p2 = pts[(i + 1) % n]!;
        const p3 = pts[(i + 2) % n]!;
        for (let s = 0; s < subdiv; s++) {
            out.push(catmullRomPoint(p0, p1, p2, p3, s / subdiv));
        }
    }
    return out;
}

export function customSpecToTrackDef(spec: CustomTrackSpec): {
    trackDef: TrackDef;
    texOpts: CourseTextureOptions;
} {
    const rawPts = spec.controlPoints.length >= 4 ? spec.controlPoints : [
        [0, 0],
        [0, 12000],
        [12000, 12000],
        [12000, 0],
    ] as [number, number][];

    const subPts = subdivideClosedLoop(rawPts, SUBDIV_PER_POINT);
    const m = subPts.length;

    // Cumulative arc length in path polyline coordinates
    const cumS: number[] = [0];
    for (let i = 1; i <= m; i++) {
        const a = subPts[i - 1]!;
        const b = subPts[i % m]!;
        cumS.push(cumS[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
    const totalLen = cumS[m]!;

    // 4 evenly spaced sections matching CpuSectionDirective indices 0..3
    const secIndices = [
        0,
        Math.max(2, Math.floor(m * 0.25)),
        Math.max(4, Math.floor(m * 0.5)),
        Math.max(6, Math.floor(m * 0.75)),
    ];
    const sections = secIndices.map((at, idx) => ({
        name: `sec${idx}`,
        at,
    }));

    const sec0Len = cumS[secIndices[1]!]! - cumS[secIndices[0]!]!;
    const finishAt = Math.min(2200, Math.max(700, Math.round(sec0Len * 0.35)));
    const spawnBehind = Math.min(700, Math.max(350, Math.round(finishAt * 0.45)));

    // Map each raw-point feature safely into spline arc-length zones using sec0 as anchor
    const zones: Zone[] = [];
    const safeMaxS = Math.max(2500, totalLen * 0.9);
    for (const feat of spec.features) {
        const clampedIdx = Math.max(0, Math.min(rawPts.length - 1, feat.pointIdx));
        const subIdx = clampedIdx * SUBDIV_PER_POINT;
        let sCenter = cumS[subIdx]!;
        // Keep away from start/finish wrap boundary S=0..finishAt+800 and spline end
        if (sCenter < 1200) sCenter = 1200;
        if (sCenter > safeMaxS) sCenter = safeMaxS;

        if (feat.kind === 'boost') {
            zones.push({
                kind: 'dashPanel',
                span: { seg: 'sec0', at: Math.round(sCenter), len: 700 },
                lat: [-450, 450],
            });
        } else if (feat.kind === 'ramp') {
            const from = Math.max(900, Math.round(sCenter - 900));
            const to = Math.min(Math.round(safeMaxS), from + 1800);
            if (to - from >= 900) {
                zones.push({
                    kind: 'ramp',
                    range: { seg: 'sec0', from, to },
                    height: Math.max(250, Math.min(720, feat.strength || 460)),
                    attr: KCL.boostRamp(1) | KCL.trickable,
                    exp: 1.85,
                });
            }
        } else if (feat.kind === 'bump') {
            const from = Math.max(900, Math.round(sCenter - 1400));
            const to = Math.min(Math.round(safeMaxS), from + 2800);
            if (to - from >= 1200) {
                zones.push({
                    kind: 'bump',
                    range: { seg: 'sec0', from, to },
                    height: Math.max(-450, Math.min(600, feat.strength || 360)),
                });
            }
        } else if (feat.kind === 'bank') {
            const from = Math.max(800, Math.round(sCenter - 1600));
            const to = Math.min(Math.round(safeMaxS), from + 3200);
            if (to - from >= 1400) {
                zones.push({
                    kind: 'bank',
                    range: { seg: 'sec0', from, to },
                    deg: Math.max(-20, Math.min(20, feat.strength || 12)),
                });
            }
        }
    }

    const heights = spec.nodeHeights ?? [];
    const hasElevation = heights.some((h) => Math.abs(h) > 1);
    const profileKnots: { at: { seg: string; at: number }; y: number }[] = [];
    if (hasElevation) {
        const seen = new Set<number>();
        for (let i = 0; i < rawPts.length; i++) {
            const sAt = Math.round(cumS[i * SUBDIV_PER_POINT]!);
            if (sAt >= totalLen - 150) continue;
            if (seen.has(sAt)) continue;
            seen.add(sAt);
            const h = Math.max(-2000, Math.min(4500, heights[i] ?? 0));
            profileKnots.push({ at: { seg: 'sec0', at: sAt }, y: 2500 + h });
        }
    }

    const isBaseplate = spec.layoutMode === 'baseplate';
    const rawRoad = Math.max(850, Math.min(4500, Math.round(spec.roadWidth || 1350)));
    const roadHalf = isBaseplate ? Math.max(2200, rawRoad) : rawRoad;
    const trackDef: TrackDef = {
        id: spec.id,
        name: spec.name,
        description: spec.description,
        laps: Math.max(1, Math.min(3, Math.round(spec.laps || 3))),
        theme: { ...spec.theme },
        path: {
            pts: subPts,
            sections,
        },
        baseY: 2500,
        ...(profileKnots.length >= 2 && !isBaseplate ? { profile: profileKnots } : {}),
        crossSection: {
            road: roadHalf,
            offroadL: isBaseplate ? 80 : 160,
            offroadR: isBaseplate ? 80 : 160,
            wallH: isBaseplate ? 180 : 360,
            wallL: true,
            wallR: true,
            invisibleWallH: 8500,
        },
        finish: { seg: 'sec0', at: finishAt },
        spawnBehind,
        zones,
        validate: {
            maxGrade: 0.55,
            minClearance: 450,
        },
    };

    const texOpts: CourseTextureOptions = {
        layoutMode: spec.layoutMode ?? 'road',
        baseplatePhotoDataUrl: spec.baseplatePhotoDataUrl,
        baseplateSize: spec.baseplateSize ?? 28000,
        skyboxPngDataUrl: spec.skyboxPngDataUrl,
        roadTexturePreset: spec.roadTexturePreset,
        customRoadTextureDataUrl: spec.customRoadTextureDataUrl,
        wallTexturePreset: spec.wallTexturePreset,
        customWallTextureDataUrl: spec.customWallTextureDataUrl,
        models: spec.models,
        customModelAssets: spec.customModelAssets,
    };

    return { trackDef, texOpts };
}

export function tryValidateCustomCourse(
    spec: CustomTrackSpec,
): { ok: true; built: BuiltCourse; trackDef: TrackDef; texOpts: CourseTextureOptions } | { ok: false; error: string } {
    try {
        const { trackDef, texOpts } = customSpecToTrackDef(spec);
        const built = buildCourse(trackDef);
        return { ok: true, built, trackDef, texOpts };
    } catch (err) {
        return {
            ok: false,
            error: err instanceof Error ? err.message : String(err),
        };
    }
}

export function getGlobalCpuProfileOverride(): CpuDrivingProfile {
    try {
        const raw = localStorage.getItem('apexkart_global_cpu_profile_v1');
        if (!raw) return { ...DEFAULT_CPU_PROFILE };
        return { ...DEFAULT_CPU_PROFILE, ...(JSON.parse(raw) as Partial<CpuDrivingProfile>) };
    } catch {
        return { ...DEFAULT_CPU_PROFILE };
    }
}

export function saveGlobalCpuProfileOverride(profile: CpuDrivingProfile): void {
    try {
        localStorage.setItem('apexkart_global_cpu_profile_v1', JSON.stringify(profile));
    } catch {
        // Ignore storage error
    }
}
