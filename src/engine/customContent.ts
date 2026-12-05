import type { Theme } from './course/types';
import type { VehicleId } from './vehicles';
import { deleteMedia, getMediaSync, putMedia } from './mediaStore';

export interface MinecraftSkinDef {
    id: string;
    name: string;
    author: string;
    isBuiltin?: boolean;
    /** Skin atlas width/height (64 for classic 64x64, 128 for newer 128x128 HD skins). */
    resolution?: 64 | 128;
    /** Data URL (image/png) representing a 64x64 or 128x128 Minecraft skin texture. */
    dataUrl: string;
    dataMediaKey?: string;
}

export type VehicleClass = 'kart' | 'bike';
export type VehicleBuildMode = 'preset' | 'shapes' | 'model3d';
export type VehicleShapeKind = 'box' | 'cylinder' | 'sphere' | 'cone' | 'torus' | 'wedge';

export type KartBodyStyle =
    | 'wedge'
    | 'formula'
    | 'monster'
    | 'roadster'
    | 'voxel'
    | 'hover'
    | 'sport_bike'
    | 'chopper_bike';
export type KartWingStyle = 'none' | 'gt' | 'voxel' | 'dual';
export type KartExhaustStyle = 'dual' | 'center' | 'quad' | 'side';
export type WheelStyle = 'slick' | 'knobby' | 'kart' | 'voxel' | 'turbine' | 'chrome';
export type BodyTexturePreset = 'solid' | 'checker' | 'carbon' | 'stripes' | 'voxel_brick' | 'flames' | 'custom';
export type WheelTexturePreset = 'solid' | 'racing_lettering' | 'voxel_tread' | 'gold_alloy' | 'custom';
export type KartStatsPreset = 'balanced' | 'speed' | 'accel' | 'drift' | 'offroad';

export interface VehicleShapePart {
    id: string;
    name: string;
    shape: VehicleShapeKind;
    x: number;
    y: number;
    z: number;
    sx: number;
    sy: number;
    sz: number;
    rx: number; // degrees
    ry: number; // degrees
    rz: number; // degrees
    color: string;
    texturePreset: BodyTexturePreset;
    customTextureDataUrl?: string;
    customTextureMediaKey?: string;
}

export interface CustomKartSpec {
    id: string;
    name: string;
    isBuiltin?: boolean;
    vehicleClass?: VehicleClass;
    bodyStyle: KartBodyStyle;
    bodyBuildMode?: VehicleBuildMode;
    customBodyShapes?: VehicleShapePart[];
    bodyModelAsset?: CustomCourseModelAsset;
    bodyModelMediaKey?: string;
    bodyModelScale?: number;
    bodyModelOffsetY?: number;
    bodyModelRotY?: number;
    lengthScale: number;
    widthScale: number;
    heightScale: number;
    noseTaper: number;
    wingStyle: KartWingStyle;
    exhaustStyle: KartExhaustStyle;
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    bodyTexturePreset: BodyTexturePreset;
    customBodyTextureDataUrl?: string;
    wheelStyle: WheelStyle;
    wheelBuildMode?: VehicleBuildMode;
    customWheelShapes?: VehicleShapePart[];
    wheelModelAsset?: CustomCourseModelAsset;
    wheelModelMediaKey?: string;
    wheelModelScale?: number;
    tireColor: string;
    rimColor: string;
    wheelTexturePreset: WheelTexturePreset;
    customWheelTextureDataUrl?: string;
    extraParts?: VehicleShapePart[];
    // Wheel 3D placement in ground-space (kart centered X=0, ground Y=0, +Z forward)
    frontX: number;
    frontY: number;
    frontZ: number;
    frontRadius: number;
    frontWidth: number;
    rearX: number;
    rearY: number;
    rearZ: number;
    rearRadius: number;
    rearWidth: number;
    seatY: number;
    statsPreset: KartStatsPreset;
}

export interface CpuSectionDirective {
    sectionIdx: number;
    name: string;
    speedMult: number; // 0.5 .. 1.25
    laneOffset: number; // -0.85 .. +0.85 fraction of road half-width (positive = left)
    driftMode: 'auto' | 'force' | 'none';
}

export interface CpuDrivingProfile {
    cpuCount: number; // 0..7
    difficulty: 'chill' | 'standard' | 'pro' | 'insane';
    driftStyle: 'never' | 'corners' | 'aggressive';
    racingLineBias: number; // -1..+1
    aggression: number; // 0..1 (0 = dodge rivals cleanly, 1 = actively block/bump rivals)
    useTricks: boolean;
    useBoosts: boolean;
    sectionDirectives: CpuSectionDirective[];
}

export interface CustomCourseFeature {
    pointIdx: number;
    kind: 'boost' | 'ramp' | 'bump' | 'bank';
    strength: number;
}

export type BuiltinCourseModelId =
    | 'arch_gate'
    | 'grandstand'
    | 'pine_tree'
    | 'palm_tree'
    | 'mushroom_tower'
    | 'crystal_obelisk'
    | 'cyber_pylon'
    | 'castle_turret';

export interface CustomCourseModelAsset {
    id: string;
    name: string;
    format: 'glb' | 'gltf' | 'obj';
    /** Base64 string for binary .glb, or raw UTF-8 text for .gltf / .obj */
    data: string;
}

export interface CourseModelPlacement {
    id: string;
    name: string;
    /** BuiltinCourseModelId or `asset:${assetId}` */
    modelRef: BuiltinCourseModelId | string;
    x: number;
    y: number;
    z: number;
    rotYDeg: number;
    scale: number;
    tint?: string;
}

export const BUILTIN_COURSE_MODELS: { id: BuiltinCourseModelId; label: string; category: string }[] = [
    { id: 'arch_gate', label: 'Racing Sponsor Arch', category: 'Track' },
    { id: 'grandstand', label: 'Pit Grandstand', category: 'Track' },
    { id: 'cyber_pylon', label: 'Stadium Light Tower', category: 'Track' },
    { id: 'pine_tree', label: 'Alpine Pine Tree', category: 'Nature' },
    { id: 'palm_tree', label: 'Coastal Palm Tree', category: 'Nature' },
    { id: 'mushroom_tower', label: 'Giant Mushroom', category: 'Landmark' },
    { id: 'crystal_obelisk', label: 'Crystal Monolith', category: 'Landmark' },
    { id: 'castle_turret', label: 'Stone Turret', category: 'Landmark' },
];

export type RoadTexturePreset = 'asphalt' | 'cobble' | 'rainbow' | 'checkered' | 'voxel_grass' | 'custom';
export type WallTexturePreset = 'curb' | 'stone' | 'neon' | 'wood' | 'custom';
export type CourseLayoutMode = 'road' | 'baseplate';

export interface CustomTrackSpec {
    id: string;
    name: string;
    description: string;
    laps: number;
    controlPoints: [number, number][]; // closed loop in XZ world space
    /** Optional per-control-node Y elevation offset from baseY (2500). */
    nodeHeights?: number[];
    roadWidth: number;
    layoutMode?: CourseLayoutMode;
    baseplatePhotoDataUrl?: string;
    baseplateMediaKey?: string;
    baseplateSize?: number;
    skyboxPngDataUrl?: string;
    skyboxMediaKey?: string;
    features: CustomCourseFeature[];
    /** 3D models & scenery placed on/around the course */
    models?: CourseModelPlacement[];
    /** Custom uploaded .glb / .gltf / .obj models bundled with this course */
    customModelAssets?: CustomCourseModelAsset[];
    theme: Theme;
    roadTexturePreset: RoadTexturePreset;
    customRoadTextureDataUrl?: string;
    wallTexturePreset: WallTexturePreset;
    customWallTextureDataUrl?: string;
    cpuProfile: CpuDrivingProfile;
    musicTrackId: string;
    customCourseAudioDataUrl?: string;
    customCourseAudioMediaKey?: string;
    customCourseAudioName?: string;
}

export interface CustomMusicTrack {
    id: string;
    name: string;
    kind: 'preset' | 'sequencer' | 'audio';
    isBuiltin?: boolean;
    bpm: number;
    waveform: 'square' | 'sawtooth' | 'triangle' | 'sine';
    /** 3 channels x 16 steps: [leadMidiOffset(0=rest), bassMidiOffset(0=rest), drum(0=off,1=kick,2=hat,3=both)] */
    steps: [number[], number[], number[]];
    audioDataUrl?: string;
    audioMediaKey?: string;
}

export type AudioClipRole =
    | 'fanfare'
    | 'results_jingle'
    | 'results_music'
    | 'license_music'
    | 'character_music'
    | 'countdown_tick'
    | 'countdown_go';

export type ResultsTier = '1_2' | '3_4' | '5_8';

export function getResultsTierForRank(rank: number): ResultsTier {
    if (rank <= 2) return '1_2';
    if (rank <= 4) return '3_4';
    return '5_8';
}

export interface AudioClipSpec {
    id: string;
    name: string;
    role: AudioClipRole;
    kind: 'preset' | 'audio';
    presetKey?: string;
    audioDataUrl?: string;
    audioMediaKey?: string;
    isBuiltin?: boolean;
}

export interface RobloxBodyColors {
    head: string;
    torso: string;
    leftArm: string;
    rightArm: string;
    leftLeg: string;
    rightLeg: string;
}

export interface RobloxAvatarData {
    userId: number;
    username: string;
    displayName: string;
    bodyColors: RobloxBodyColors;
    assets: { id: number; name: string; type: string }[];
    headshotDataUrl: string;
    fullBodyDataUrl: string;
}

export interface ScratchProfileData {
    userId: number;
    username: string;
    pfpDataUrl: string;
}

export type ProfileSource = 'custom' | 'scratch' | 'roblox';
export type MinimapIconSource = 'pfp' | 'png' | 'minecraft' | 'scratch' | 'roblox';

export type DriverAvatarType = 'minecraft' | 'roblox';

export interface PlayerProfile {
    playerName: string;
    driverType: DriverAvatarType;
    profileSource: ProfileSource;
    robloxUsername: string;
    robloxAvatar: RobloxAvatarData | null;
    scratchUsername: string;
    scratchProfile: ScratchProfileData | null;
    pfpDataUrl: string;
    pfpMediaKey?: string;
    minimapIconSource?: MinimapIconSource;
    minimapIconDataUrl?: string;
    minimapIconMediaKey?: string;
    minimapIconScratchUser?: string;
    minimapIconRobloxUser?: string;
}

export interface LicenseSlot {
    slotIdx: number;
    empty: boolean;
    createdAt: number;
    vr: number;
    wins: number;
    trialsCompleted: number;
    profile: PlayerProfile;
    equippedSkinId: string;
    selectedVehicleRef: string;
}

export interface GhostPoseSample {
    f: number;
    p: [number, number, number];
    q: [number, number, number, number];
}

export interface TimeTrialRecord {
    courseId: string;
    bestTotalFrames: number;
    bestLapFrames: number | null;
    playerName: string;
    updatedAt: number;
    ghostSamples: GhostPoseSample[];
}

export interface CpuRacerSetup {
    name: string;
    skinId: string;
    vehicleRef: string; // VehicleId or `custom:${id}`
    pfpDataUrl?: string;
    pfpMediaKey?: string;
    minimapIconSource?: MinimapIconSource;
    minimapIconDataUrl?: string;
    minimapIconMediaKey?: string;
    scratchUsername?: string;
    robloxUsername?: string;
}

export const DEFAULT_CPU_PROFILE: CpuDrivingProfile = {
    cpuCount: 5,
    difficulty: 'standard',
    driftStyle: 'corners',
    racingLineBias: 0,
    aggression: 0.45,
    useTricks: true,
    useBoosts: true,
    sectionDirectives: [],
};

// ---------------------------------------------------------------------------
// 64x64 Minecraft Skin Procedural Generator
// ---------------------------------------------------------------------------

interface SkinPalette {
    skin: string;
    skinShade: string;
    hair: string;
    eyes: string;
    shirt: string;
    shirtAccent: string;
    pants: string;
    shoes: string;
    hat?: string;
    visor?: string;
}

function paintBox(
    ctx: CanvasRenderingContext2D,
    ox: number,
    oy: number,
    w: number,
    h: number,
    d: number,
    top: string,
    bottom: string,
    front: string,
    side: string,
    back: string,
) {
    // Top
    ctx.fillStyle = top;
    ctx.fillRect(ox + d, oy, w, d);
    // Bottom
    ctx.fillStyle = bottom;
    ctx.fillRect(ox + d + w, oy, w, d);
    // Right
    ctx.fillStyle = side;
    ctx.fillRect(ox, oy + d, d, h);
    // Front
    ctx.fillStyle = front;
    ctx.fillRect(ox + d, oy + d, w, h);
    // Left
    ctx.fillStyle = side;
    ctx.fillRect(ox + d + w, oy + d, d, h);
    // Back
    ctx.fillStyle = back;
    ctx.fillRect(ox + d + w + d, oy + d, w, h);
}

export function generateMinecraftSkinDataUrl(p: SkinPalette, style: 'classic' | 'visor' | 'creeper' | 'knight' | 'ender'): string {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, 64, 64);

    // Head base (8x8x8 at 0,0)
    paintBox(ctx, 0, 0, 8, 8, 8, p.hair, p.skinShade, p.skin, p.skinShade, p.hair);
    // Hair top + sides + back
    ctx.fillStyle = p.hair;
    ctx.fillRect(8, 8, 8, 2); // forehead hairline
    ctx.fillRect(0, 8, 8, 3); // right side hair
    ctx.fillRect(16, 8, 8, 3); // left side hair
    ctx.fillRect(24, 8, 8, 8); // back hair

    if (style === 'creeper') {
        ctx.fillStyle = p.skin;
        ctx.fillRect(8, 8, 8, 8);
        ctx.fillStyle = '#0d140e';
        ctx.fillRect(9, 10, 2, 2);
        ctx.fillRect(13, 10, 2, 2);
        ctx.fillRect(11, 12, 2, 2);
        ctx.fillRect(10, 13, 1, 3);
        ctx.fillRect(13, 13, 1, 3);
    } else if (style === 'ender') {
        ctx.fillStyle = p.skin;
        ctx.fillRect(8, 8, 8, 8);
        ctx.fillStyle = '#d946ef';
        ctx.fillRect(9, 11, 2, 1);
        ctx.fillRect(13, 11, 2, 1);
        ctx.fillStyle = '#f5d0fe';
        ctx.fillRect(10, 11, 1, 1);
        ctx.fillRect(13, 11, 1, 1);
    } else {
        // Eyes
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(9, 12, 2, 1);
        ctx.fillRect(13, 12, 2, 1);
        ctx.fillStyle = p.eyes;
        ctx.fillRect(10, 12, 1, 1);
        ctx.fillRect(13, 12, 1, 1);
        // Mouth / smile
        ctx.fillStyle = p.skinShade;
        ctx.fillRect(11, 14, 2, 1);
    }

    // Racing helmet / visor overlay on Hat layer (32, 0)
    if (p.hat) {
        paintBox(ctx, 32, 0, 8, 8, 8, p.hat, p.hat, p.hat, p.hat, p.hat);
        // Clear lower front face on hat layer for open visor or tinted shield
        if (p.visor) {
            ctx.fillStyle = p.visor;
            ctx.fillRect(41, 11, 6, 3);
        } else {
            ctx.clearRect(41, 11, 6, 4);
        }
        // Stripe down center of helmet
        ctx.fillStyle = p.shirtAccent;
        ctx.fillRect(43, 0, 2, 8);
        ctx.fillRect(43, 8, 2, 2);
    } else if (style === 'knight') {
        paintBox(ctx, 32, 0, 8, 8, 8, p.shirt, p.shirt, p.shirt, p.shirt, p.shirt);
        ctx.clearRect(41, 11, 6, 3);
        ctx.fillStyle = p.shirtAccent;
        ctx.fillRect(42, 0, 4, 8);
    }

    // Torso (8x12x4 at 16,16)
    paintBox(ctx, 16, 16, 8, 12, 4, p.shirt, p.shirt, p.shirt, p.shirt, p.shirt);
    // Racing stripe on chest + back
    ctx.fillStyle = p.shirtAccent;
    ctx.fillRect(22, 20, 4, 12);
    ctx.fillRect(34, 20, 4, 12);

    // Jacket overlay (16, 32)
    ctx.fillStyle = p.shirtAccent;
    ctx.fillRect(20, 36, 1, 10);
    ctx.fillRect(27, 36, 1, 10);

    // Right Arm (4x12x4 at 40,16) & Left Arm (4x12x4 at 32,48)
    paintBox(ctx, 40, 16, 4, 12, 4, p.shirt, p.skin, p.shirt, p.shirt, p.shirt);
    ctx.fillStyle = p.skin;
    ctx.fillRect(40, 28, 16, 4); // hands
    paintBox(ctx, 32, 48, 4, 12, 4, p.shirt, p.skin, p.shirt, p.shirt, p.shirt);
    ctx.fillStyle = p.skin;
    ctx.fillRect(32, 60, 16, 4); // hands

    // Right Leg (4x12x4 at 0,16) & Left Leg (4x12x4 at 16,48)
    paintBox(ctx, 0, 16, 4, 12, 4, p.pants, p.shoes, p.pants, p.pants, p.pants);
    ctx.fillStyle = p.shoes;
    ctx.fillRect(0, 29, 16, 3);
    paintBox(ctx, 16, 48, 4, 12, 4, p.pants, p.shoes, p.pants, p.pants, p.pants);
    ctx.fillStyle = p.shoes;
    ctx.fillRect(16, 61, 16, 3);

    return c.toDataURL('image/png');
}

export const BUILTIN_MINECRAFT_SKINS: MinecraftSkinDef[] = [
    {
        id: 'skin_steve_turbo',
        name: 'Steve Turbo',
        author: 'Classic',
        isBuiltin: true,
        dataUrl:
            typeof document !== 'undefined'
                ? generateMinecraftSkinDataUrl(
                      {
                          skin: '#cfa17d',
                          skinShade: '#b3815e',
                          hair: '#3a2618',
                          eyes: '#2a4fb3',
                          shirt: '#0ea5e9',
                          shirtAccent: '#e0f2fe',
                          pants: '#312e81',
                          shoes: '#27272a',
                      },
                      'classic',
                  )
                : '',
    },
    {
        id: 'skin_red_gp',
        name: 'Apex Helmet',
        author: 'Grand Prix',
        isBuiltin: true,
        dataUrl:
            typeof document !== 'undefined'
                ? generateMinecraftSkinDataUrl(
                      {
                          skin: '#f2c6a0',
                          skinShade: '#d3a27a',
                          hair: '#291c14',
                          eyes: '#1e293b',
                          shirt: '#dc2626',
                          shirtAccent: '#fafafa',
                          pants: '#18181b',
                          shoes: '#ef4444',
                          hat: '#dc2626',
                          visor: '#111827',
                      },
                      'visor',
                  )
                : '',
    },
    {
        id: 'skin_alex_drift',
        name: 'Alex Drift',
        author: 'Classic',
        isBuiltin: true,
        dataUrl:
            typeof document !== 'undefined'
                ? generateMinecraftSkinDataUrl(
                      {
                          skin: '#f4ccb0',
                          skinShade: '#d6a686',
                          hair: '#d97706',
                          eyes: '#15803d',
                          shirt: '#4d7c0f',
                          shirtAccent: '#bef264',
                          pants: '#451a03',
                          shoes: '#52525b',
                      },
                      'classic',
                  )
                : '',
    },
    {
        id: 'skin_creeper',
        name: 'Creeper Nitro',
        author: 'Mobs',
        isBuiltin: true,
        dataUrl:
            typeof document !== 'undefined'
                ? generateMinecraftSkinDataUrl(
                      {
                          skin: '#3fa34d',
                          skinShade: '#2d7a38',
                          hair: '#2d7a38',
                          eyes: '#050505',
                          shirt: '#2a7f37',
                          shirtAccent: '#14532d',
                          pants: '#22652c',
                          shoes: '#111827',
                      },
                      'creeper',
                  )
                : '',
    },
    {
        id: 'skin_ender',
        name: 'Ender Neon',
        author: 'Void',
        isBuiltin: true,
        dataUrl:
            typeof document !== 'undefined'
                ? generateMinecraftSkinDataUrl(
                      {
                          skin: '#12101a',
                          skinShade: '#09080d',
                          hair: '#1a1626',
                          eyes: '#e879f9',
                          shirt: '#1f1a2e',
                          shirtAccent: '#c026d3',
                          pants: '#120f1c',
                          shoes: '#4c1d95',
                      },
                      'ender',
                  )
                : '',
    },
    {
        id: 'skin_gold_champ',
        name: 'Gold Knight',
        author: 'Champion',
        isBuiltin: true,
        dataUrl:
            typeof document !== 'undefined'
                ? generateMinecraftSkinDataUrl(
                      {
                          skin: '#eac09d',
                          skinShade: '#c69875',
                          hair: '#451a03',
                          eyes: '#0284c7',
                          shirt: '#f59e0b',
                          shirtAccent: '#fef08a',
                          pants: '#b45309',
                          shoes: '#78350f',
                          visor: '#0f172a',
                      },
                      'knight',
                  )
                : '',
    },
];

// ---------------------------------------------------------------------------
// Custom Kart Spec Presets
// ---------------------------------------------------------------------------

export const DEFAULT_CUSTOM_KART: CustomKartSpec = {
    id: 'custom_voxel_gt',
    name: 'Blocky GT',
    isBuiltin: true,
    bodyStyle: 'voxel',
    lengthScale: 1.0,
    widthScale: 1.0,
    heightScale: 1.0,
    noseTaper: 0.72,
    wingStyle: 'gt',
    exhaustStyle: 'dual',
    primaryColor: '#2563eb',
    secondaryColor: '#f8fafc',
    accentColor: '#f59e0b',
    bodyTexturePreset: 'stripes',
    wheelStyle: 'voxel',
    tireColor: '#18181b',
    rimColor: '#e2e8f0',
    wheelTexturePreset: 'racing_lettering',
    frontX: 62,
    frontY: 22,
    frontZ: 76,
    frontRadius: 22,
    frontWidth: 18,
    rearX: 68,
    rearY: 28,
    rearZ: -84,
    rearRadius: 28,
    rearWidth: 24,
    seatY: 56,
    statsPreset: 'balanced',
};

export const BUILTIN_CUSTOM_KARTS: CustomKartSpec[] = [
    DEFAULT_CUSTOM_KART,
    {
        id: 'custom_monster_block',
        name: 'Monster Rig',
        isBuiltin: true,
        bodyStyle: 'monster',
        lengthScale: 1.06,
        widthScale: 1.12,
        heightScale: 1.15,
        noseTaper: 0.85,
        wingStyle: 'none',
        exhaustStyle: 'quad',
        primaryColor: '#16a34a',
        secondaryColor: '#18181b',
        accentColor: '#a3e635',
        bodyTexturePreset: 'checker',
        wheelStyle: 'knobby',
        tireColor: '#111827',
        rimColor: '#a3e635',
        wheelTexturePreset: 'voxel_tread',
        frontX: 74,
        frontY: 32,
        frontZ: 78,
        frontRadius: 32,
        frontWidth: 26,
        rearX: 76,
        rearY: 34,
        rearZ: -86,
        rearRadius: 34,
        rearWidth: 28,
        seatY: 66,
        statsPreset: 'offroad',
    },
    {
        id: 'custom_formula_x',
        name: 'Formula Zero',
        isBuiltin: true,
        bodyStyle: 'formula',
        lengthScale: 1.15,
        widthScale: 0.92,
        heightScale: 0.88,
        noseTaper: 0.45,
        wingStyle: 'dual',
        exhaustStyle: 'center',
        primaryColor: '#e11d48',
        secondaryColor: '#0f172a',
        accentColor: '#38bdf8',
        bodyTexturePreset: 'carbon',
        wheelStyle: 'slick',
        tireColor: '#18181b',
        rimColor: '#f43f5e',
        wheelTexturePreset: 'racing_lettering',
        frontX: 66,
        frontY: 21,
        frontZ: 88,
        frontRadius: 21,
        frontWidth: 20,
        rearX: 70,
        rearY: 25,
        rearZ: -90,
        rearRadius: 25,
        rearWidth: 26,
        seatY: 50,
        statsPreset: 'speed',
    },
    {
        id: 'custom_voxel_bike',
        name: 'Blocky Moto',
        isBuiltin: true,
        vehicleClass: 'bike',
        bodyStyle: 'sport_bike',
        lengthScale: 1.0,
        widthScale: 1.0,
        heightScale: 1.0,
        noseTaper: 0.7,
        wingStyle: 'none',
        exhaustStyle: 'dual',
        primaryColor: '#06b6d4',
        secondaryColor: '#0f172a',
        accentColor: '#facc15',
        bodyTexturePreset: 'stripes',
        wheelStyle: 'slick',
        tireColor: '#18181b',
        rimColor: '#38bdf8',
        wheelTexturePreset: 'racing_lettering',
        frontX: 0,
        frontY: 28,
        frontZ: 80,
        frontRadius: 28,
        frontWidth: 18,
        rearX: 0,
        rearY: 30,
        rearZ: -76,
        rearRadius: 30,
        rearWidth: 22,
        seatY: 70,
        statsPreset: 'drift',
    },
];

export const BUILTIN_MUSIC_TRACKS: CustomMusicTrack[] = [
    {
        id: 'music_sunset_gp',
        name: 'Sunset Overdrive',
        kind: 'preset',
        isBuiltin: true,
        bpm: 132,
        waveform: 'sawtooth',
        steps: [
            [64, 0, 67, 71, 76, 0, 74, 71, 69, 0, 72, 76, 79, 0, 76, 72],
            [40, 40, 52, 40, 43, 43, 55, 43, 45, 45, 57, 45, 47, 47, 59, 47],
            [1, 2, 3, 2, 1, 2, 3, 2, 1, 2, 3, 2, 1, 2, 3, 3],
        ],
    },
    {
        id: 'music_neon_drift',
        name: 'Neon Cyber Drift',
        kind: 'preset',
        isBuiltin: true,
        bpm: 144,
        waveform: 'square',
        steps: [
            [62, 69, 0, 74, 62, 0, 72, 74, 60, 67, 0, 72, 67, 0, 71, 74],
            [38, 38, 50, 38, 38, 50, 38, 50, 36, 36, 48, 36, 43, 43, 55, 43],
            [1, 2, 1, 3, 1, 2, 1, 3, 1, 2, 1, 3, 1, 2, 3, 3],
        ],
    },
    {
        id: 'music_voxel_rush',
        name: 'Voxel Chiptune Rush',
        kind: 'preset',
        isBuiltin: true,
        bpm: 138,
        waveform: 'triangle',
        steps: [
            [72, 0, 76, 0, 79, 76, 74, 72, 71, 0, 74, 0, 79, 74, 72, 71],
            [48, 48, 60, 48, 45, 45, 57, 45, 43, 43, 55, 43, 47, 47, 59, 47],
            [1, 2, 3, 2, 1, 2, 3, 2, 1, 2, 3, 2, 1, 2, 3, 2],
        ],
    },
    {
        id: 'music_snes_mario',
        name: 'SNES Mario Circuit',
        kind: 'preset',
        isBuiltin: true,
        bpm: 148,
        waveform: 'square',
        steps: [
            [67, 72, 76, 79, 76, 72, 74, 0, 72, 76, 79, 81, 79, 76, 74, 72],
            [48, 48, 55, 48, 45, 45, 52, 45, 41, 41, 48, 41, 43, 43, 55, 43],
            [1, 2, 3, 2, 1, 2, 3, 2, 1, 2, 3, 2, 1, 3, 3, 2],
        ],
    },
];

export const DEFAULT_CUSTOM_COURSE_TEMPLATE: CustomTrackSpec = {
    id: 'user_track_default',
    name: 'Apex Horizon Circuit',
    description: 'Custom 3D sculpted circuit built in Race Studio.',
    laps: 3,
    controlPoints: [
        [0, -14000],
        [-11500, -11000],
        [-15000, 0],
        [-11000, 12000],
        [0, 15500],
        [11500, 11500],
        [15000, 0],
        [11000, -11500],
    ],
    nodeHeights: [0, 120, 320, 180, 0, -120, 160, 80],
    roadWidth: 1350,
    layoutMode: 'road',
    baseplateSize: 28000,
    features: [
        { pointIdx: 2, kind: 'boost', strength: 1 },
        { pointIdx: 5, kind: 'ramp', strength: 440 },
    ],
    models: [
        {
            id: 'mdl_init_arch',
            name: 'Racing Sponsor Arch',
            modelRef: 'arch_gate',
            x: 0,
            y: 2500,
            z: -14000,
            rotYDeg: -90,
            scale: 1,
        },
    ],
    customModelAssets: [],
    theme: {
        sky: '#1d4ed8',
        fog: '#1e3a8a',
        ground: '#166534',
        road: '#27272a',
        offroad: '#65a30d',
        wall: '#dc2626',
        accent: '#f59e0b',
    },
    roadTexturePreset: 'asphalt',
    wallTexturePreset: 'curb',
    cpuProfile: {
        ...DEFAULT_CPU_PROFILE,
        sectionDirectives: [],
    },
    musicTrackId: 'music_sunset_gp',
};

// ---------------------------------------------------------------------------
// Built-in Race Fanfares, Results Jingles & Results Music Loops
// ---------------------------------------------------------------------------

export const BUILTIN_FANFARES: AudioClipSpec[] = [
    { id: 'fanfare_gp', name: 'Grand Prix Brass', role: 'fanfare', kind: 'preset', presetKey: 'gp', isBuiltin: true },
    { id: 'fanfare_arcade', name: 'Retro Arcade Rise', role: 'fanfare', kind: 'preset', presetKey: 'arcade', isBuiltin: true },
    { id: 'fanfare_chip', name: 'Pixel Horn Anthem', role: 'fanfare', kind: 'preset', presetKey: 'chip', isBuiltin: true },
    { id: 'fanfare_f1', name: 'Grid Telemetry Warmup', role: 'fanfare', kind: 'preset', presetKey: 'f1', isBuiltin: true },
    { id: 'fanfare_none', name: 'Silent (Countdown Only)', role: 'fanfare', kind: 'preset', presetKey: 'none', isBuiltin: true },
];

export const BUILTIN_RESULTS_JINGLES: AudioClipSpec[] = [
    { id: 'rjingle_trophy', name: 'Championship Trophy (1st–2nd)', role: 'results_jingle', kind: 'preset', presetKey: 'trophy', isBuiltin: true },
    { id: 'rjingle_sparkle', name: 'Apex Sparkle Finish', role: 'results_jingle', kind: 'preset', presetKey: 'sparkle', isBuiltin: true },
    { id: 'rjingle_mid', name: 'Podium Chase Flourish (3rd–4th)', role: 'results_jingle', kind: 'preset', presetKey: 'mid', isBuiltin: true },
    { id: 'rjingle_8bit', name: '8-Bit Podium Flourish', role: 'results_jingle', kind: 'preset', presetKey: '8bit', isBuiltin: true },
    { id: 'rjingle_consolation', name: 'Finish Line Effort (5th–8th)', role: 'results_jingle', kind: 'preset', presetKey: 'consolation', isBuiltin: true },
    { id: 'rjingle_none', name: 'No Jingle', role: 'results_jingle', kind: 'preset', presetKey: 'none', isBuiltin: true },
];

export const BUILTIN_RESULTS_MUSIC: AudioClipSpec[] = [
    { id: 'rmusic_sunset', name: 'Sunset Podium Groove (1st–2nd)', role: 'results_music', kind: 'preset', presetKey: 'sunset', isBuiltin: true },
    { id: 'rmusic_lounge', name: 'Neon Replay Lounge (3rd–4th)', role: 'results_music', kind: 'preset', presetKey: 'lounge', isBuiltin: true },
    { id: 'rmusic_chiptune', name: 'Champion Chiptune Loop', role: 'results_music', kind: 'preset', presetKey: 'chiptune', isBuiltin: true },
    { id: 'rmusic_chill', name: 'Cool-Down Replay Theme (5th–8th)', role: 'results_music', kind: 'preset', presetKey: 'chill', isBuiltin: true },
    { id: 'rmusic_none', name: 'Quiet Results', role: 'results_music', kind: 'preset', presetKey: 'none', isBuiltin: true },
];

export const BUILTIN_LICENSE_MUSIC: AudioClipSpec[] = [
    { id: 'lmusic_wii_breeze', name: 'Licence Menu Breeze', role: 'license_music', kind: 'preset', presetKey: 'lic_breeze', isBuiltin: true },
    { id: 'lmusic_lounge', name: 'Silver Card Lounge', role: 'license_music', kind: 'preset', presetKey: 'lic_lounge', isBuiltin: true },
    { id: 'lmusic_chiptune', name: 'Retro Title Chime', role: 'license_music', kind: 'preset', presetKey: 'lic_chip', isBuiltin: true },
    { id: 'lmusic_none', name: 'Silent (License Screen)', role: 'license_music', kind: 'preset', presetKey: 'none', isBuiltin: true },
];

export const BUILTIN_CHARACTER_MUSIC: AudioClipSpec[] = [
    { id: 'cmusic_select', name: 'Driver Paddock Theme', role: 'character_music', kind: 'preset', presetKey: 'char_paddock', isBuiltin: true },
    { id: 'cmusic_synth', name: 'Neon Garage Pulse', role: 'character_music', kind: 'preset', presetKey: 'char_pulse', isBuiltin: true },
    { id: 'cmusic_8bit', name: 'Pixel Roster Funk', role: 'character_music', kind: 'preset', presetKey: 'char_funk', isBuiltin: true },
    { id: 'cmusic_none', name: 'Silent (Character Screen)', role: 'character_music', kind: 'preset', presetKey: 'none', isBuiltin: true },
];

export const BUILTIN_COUNTDOWN_TICKS: AudioClipSpec[] = [
    { id: 'cdtick_classic', name: 'Classic Race Beep', role: 'countdown_tick', kind: 'preset', presetKey: 'classic', isBuiltin: true },
    { id: 'cdtick_mk', name: 'GP Double Chime', role: 'countdown_tick', kind: 'preset', presetKey: 'mk_beep', isBuiltin: true },
    { id: 'cdtick_arcade', name: 'Arcade Triangle Pip', role: 'countdown_tick', kind: 'preset', presetKey: 'arcade', isBuiltin: true },
    { id: 'cdtick_horn', name: 'Low Starting Horn', role: 'countdown_tick', kind: 'preset', presetKey: 'horn', isBuiltin: true },
    { id: 'cdtick_none', name: 'Silent (No Tick)', role: 'countdown_tick', kind: 'preset', presetKey: 'none', isBuiltin: true },
];

export const BUILTIN_COUNTDOWN_GOS: AudioClipSpec[] = [
    { id: 'cdgo_classic', name: 'Classic High GO!', role: 'countdown_go', kind: 'preset', presetKey: 'classic', isBuiltin: true },
    { id: 'cdgo_chord', name: 'Grand Prix Boost Chord', role: 'countdown_go', kind: 'preset', presetKey: 'gp_chord', isBuiltin: true },
    { id: 'cdgo_arcade', name: 'Arcade Launch Fanfare', role: 'countdown_go', kind: 'preset', presetKey: 'arcade', isBuiltin: true },
    { id: 'cdgo_horn', name: 'Dual Stadium Airhorn', role: 'countdown_go', kind: 'preset', presetKey: 'horn', isBuiltin: true },
    { id: 'cdgo_none', name: 'Silent (No GO!)', role: 'countdown_go', kind: 'preset', presetKey: 'none', isBuiltin: true },
];

// ---------------------------------------------------------------------------
// Profile Picture Generators
// ---------------------------------------------------------------------------

export function generateInitialPfpDataUrl(name: string, bgHex = '#f59e0b', fgHex = '#09090b'): string {
    if (typeof document === 'undefined') return '';
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, 128, 128);
    grad.addColorStop(0, bgHex);
    grad.addColorStop(1, '#1e293b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 122, 122);
    ctx.fillStyle = fgHex === '#09090b' ? '#ffffff' : fgHex;
    ctx.font = '900 58px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const letter = (name.trim()[0] || 'R').toUpperCase();
    ctx.fillText(letter, 64, 67);
    return c.toDataURL('image/png');
}

export function extractMinecraftFacePfp(skinDataUrl: string, fallbackName = 'CPU'): Promise<string> {
    if (typeof document === 'undefined' || !skinDataUrl) {
        return Promise.resolve(generateInitialPfpDataUrl(fallbackName));
    }
    return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            const c = document.createElement('canvas');
            c.width = 128;
            c.height = 128;
            const ctx = c.getContext('2d')!;
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(0, 0, 128, 128);
            ctx.imageSmoothingEnabled = false;
            const w = img.naturalWidth || img.width || 64;
            const scale = Math.max(1, w / 64);
            ctx.drawImage(img, 8 * scale, 8 * scale, 8 * scale, 8 * scale, 8, 8, 112, 112);
            ctx.drawImage(img, 40 * scale, 8 * scale, 8 * scale, 8 * scale, 4, 4, 120, 120);
            resolve(c.toDataURL('image/png'));
        };
        img.onerror = () => resolve(generateInitialPfpDataUrl(fallbackName));
        img.src = skinDataUrl;
    });
}

// ---------------------------------------------------------------------------
// LocalStorage + IndexedDB Media Persistence Helpers
// ---------------------------------------------------------------------------

const STORAGE_KEYS = {
    skins: 'apexkart_skins_v1',
    karts: 'apexkart_custom_karts_v1',
    courses: 'apexkart_custom_courses_v1',
    music: 'apexkart_music_v1',
    audioClips: 'apexkart_audio_clips_v1',
    selectedFanfare: 'apexkart_selected_fanfare_v1',
    selectedResultsJingle: 'apexkart_selected_rjingle_v1',
    selectedResultsMusic: 'apexkart_selected_rmusic_v1',
    selectedResultsJinglesByTier: 'apexkart_selected_rjingle_tiers_v1',
    selectedResultsMusicByTier: 'apexkart_selected_rmusic_tiers_v1',
    selectedLicenseMusic: 'apexkart_selected_lmusic_v1',
    selectedCharacterMusic: 'apexkart_selected_cmusic_v1',
    selectedCountdownTick: 'apexkart_selected_cdtick_v1',
    selectedCountdownGo: 'apexkart_selected_cdgo_v1',
    onlineMusicOverrides: 'apexkart_online_music_overrides_v1',
    courseSkyboxes: 'apexkart_course_skyboxes_v1',
    licenses: 'apexkart_licenses_v1',
    activeLicenseIdx: 'apexkart_active_license_v1',
    playerSkinId: 'apexkart_player_skin_v1',
    playerProfile: 'apexkart_player_profile_v1',
    cpuSetup: 'apexkart_cpu_setup_v1',
    selectedMusic: 'apexkart_selected_music_v1',
    selectedVehicleRef: 'apexkart_selected_vehicle_v1',
    timeTrials: 'apexkart_timetrials_v1',
};

function readJson<T>(key: string, fallback: T): T {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return fallback;
        return JSON.parse(raw) as T;
    } catch {
        return fallback;
    }
}

function writeJson(key: string, value: unknown): void {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        // Quota guard: heavy binary data belongs in IndexedDB via mediaStore.ts
    }
}

export function loadAllSkins(): MinecraftSkinDef[] {
    const user = readJson<MinecraftSkinDef[]>(STORAGE_KEYS.skins, []).map((s) => ({
        ...s,
        dataUrl: getMediaSync(s.dataMediaKey) ?? s.dataUrl ?? '',
    }));
    const map = new Map<string, MinecraftSkinDef>();
    for (const s of BUILTIN_MINECRAFT_SKINS) map.set(s.id, s);
    for (const s of user) map.set(s.id, s);
    return [...map.values()];
}

export function saveUserSkin(skin: MinecraftSkinDef): void {
    const copy: MinecraftSkinDef = { ...skin };
    if (copy.dataUrl && copy.dataUrl.length > 20000) {
        const key = copy.dataMediaKey || `skin_png_${copy.id}`;
        copy.dataMediaKey = key;
        void putMedia(key, copy.dataUrl);
        copy.dataUrl = '';
    }
    const user = readJson<MinecraftSkinDef[]>(STORAGE_KEYS.skins, []).filter((s) => s.id !== copy.id);
    user.push(copy);
    writeJson(STORAGE_KEYS.skins, user);
}

export function deleteUserSkin(id: string): void {
    const existing = readJson<MinecraftSkinDef[]>(STORAGE_KEYS.skins, []);
    const target = existing.find((s) => s.id === id);
    if (target?.dataMediaKey) void deleteMedia(target.dataMediaKey);
    writeJson(
        STORAGE_KEYS.skins,
        existing.filter((s) => s.id !== id),
    );
}

function hydrateKartPartMedia(part: VehicleShapePart): VehicleShapePart {
    return {
        ...part,
        customTextureDataUrl: getMediaSync(part.customTextureMediaKey) ?? part.customTextureDataUrl,
    };
}

function hydrateCustomKart(k: CustomKartSpec): CustomKartSpec {
    const bodyModelRaw = getMediaSync(k.bodyModelMediaKey);
    const wheelModelRaw = getMediaSync(k.wheelModelMediaKey);
    let bodyModelAsset = k.bodyModelAsset;
    let wheelModelAsset = k.wheelModelAsset;
    if (bodyModelRaw) {
        try {
            bodyModelAsset = JSON.parse(bodyModelRaw) as CustomCourseModelAsset;
        } catch {
            // ignore
        }
    }
    if (wheelModelRaw) {
        try {
            wheelModelAsset = JSON.parse(wheelModelRaw) as CustomCourseModelAsset;
        } catch {
            // ignore
        }
    }
    return {
        ...k,
        bodyModelAsset,
        wheelModelAsset,
        customBodyShapes: k.customBodyShapes?.map(hydrateKartPartMedia),
        customWheelShapes: k.customWheelShapes?.map(hydrateKartPartMedia),
        extraParts: k.extraParts?.map(hydrateKartPartMedia),
    };
}

function offloadKartPartList(kartId: string, prefix: string, parts?: VehicleShapePart[]): VehicleShapePart[] | undefined {
    if (!parts) return undefined;
    return parts.map((p) => {
        const copy: VehicleShapePart = { ...p };
        if (copy.customTextureDataUrl && copy.customTextureDataUrl.length > 20000) {
            const key = copy.customTextureMediaKey || `kart_part_${kartId}_${prefix}_${copy.id}`;
            copy.customTextureMediaKey = key;
            void putMedia(key, copy.customTextureDataUrl);
            delete copy.customTextureDataUrl;
        }
        return copy;
    });
}

export function loadAllCustomKarts(): CustomKartSpec[] {
    const user = readJson<CustomKartSpec[]>(STORAGE_KEYS.karts, []).map(hydrateCustomKart);
    const map = new Map<string, CustomKartSpec>();
    for (const k of BUILTIN_CUSTOM_KARTS) map.set(k.id, k);
    for (const k of user) map.set(k.id, k);
    return [...map.values()];
}

export function saveCustomKart(spec: CustomKartSpec): void {
    const copy: CustomKartSpec = { ...spec };
    if (copy.bodyModelAsset && copy.bodyModelAsset.data.length > 25000) {
        const key = copy.bodyModelMediaKey || `kart_bmdl_${copy.id}`;
        copy.bodyModelMediaKey = key;
        void putMedia(key, JSON.stringify(copy.bodyModelAsset));
        delete copy.bodyModelAsset;
    }
    if (copy.wheelModelAsset && copy.wheelModelAsset.data.length > 25000) {
        const key = copy.wheelModelMediaKey || `kart_wmdl_${copy.id}`;
        copy.wheelModelMediaKey = key;
        void putMedia(key, JSON.stringify(copy.wheelModelAsset));
        delete copy.wheelModelAsset;
    }
    copy.customBodyShapes = offloadKartPartList(copy.id, 'bs', copy.customBodyShapes);
    copy.customWheelShapes = offloadKartPartList(copy.id, 'ws', copy.customWheelShapes);
    copy.extraParts = offloadKartPartList(copy.id, 'ex', copy.extraParts);

    const user = readJson<CustomKartSpec[]>(STORAGE_KEYS.karts, []).filter((k) => k.id !== copy.id);
    user.push(copy);
    writeJson(STORAGE_KEYS.karts, user);
}

export function deleteCustomKart(id: string): void {
    const list = readJson<CustomKartSpec[]>(STORAGE_KEYS.karts, []);
    const target = list.find((k) => k.id === id);
    if (target?.bodyModelMediaKey) void deleteMedia(target.bodyModelMediaKey);
    if (target?.wheelModelMediaKey) void deleteMedia(target.wheelModelMediaKey);
    writeJson(STORAGE_KEYS.karts, list.filter((k) => k.id !== id));
}

function hydrateCourseMedia(c: CustomTrackSpec): CustomTrackSpec {
    return {
        ...c,
        baseplatePhotoDataUrl: getMediaSync(c.baseplateMediaKey) ?? c.baseplatePhotoDataUrl,
        skyboxPngDataUrl: getMediaSync(c.skyboxMediaKey) ?? c.skyboxPngDataUrl,
        customCourseAudioDataUrl: getMediaSync(c.customCourseAudioMediaKey) ?? c.customCourseAudioDataUrl,
    };
}

export function loadAllCustomCourses(): CustomTrackSpec[] {
    return readJson<CustomTrackSpec[]>(STORAGE_KEYS.courses, []).map(hydrateCourseMedia);
}

export function saveCustomCourse(course: CustomTrackSpec): void {
    const copy: CustomTrackSpec = { ...course };
    if (copy.baseplatePhotoDataUrl) {
        const key = copy.baseplateMediaKey || `course_bp_${copy.id}`;
        copy.baseplateMediaKey = key;
        void putMedia(key, copy.baseplatePhotoDataUrl);
        delete copy.baseplatePhotoDataUrl;
    }
    if (copy.skyboxPngDataUrl) {
        const key = copy.skyboxMediaKey || `course_sky_${copy.id}`;
        copy.skyboxMediaKey = key;
        void putMedia(key, copy.skyboxPngDataUrl);
        delete copy.skyboxPngDataUrl;
    }
    if (copy.customCourseAudioDataUrl) {
        const key = copy.customCourseAudioMediaKey || `course_aud_${copy.id}`;
        copy.customCourseAudioMediaKey = key;
        void putMedia(key, copy.customCourseAudioDataUrl);
        delete copy.customCourseAudioDataUrl;
    }
    const list = readJson<CustomTrackSpec[]>(STORAGE_KEYS.courses, []).filter((c) => c.id !== copy.id);
    list.push(copy);
    writeJson(STORAGE_KEYS.courses, list);
}

export function deleteCustomCourse(id: string): void {
    const list = readJson<CustomTrackSpec[]>(STORAGE_KEYS.courses, []);
    const target = list.find((c) => c.id === id);
    if (target?.baseplateMediaKey) void deleteMedia(target.baseplateMediaKey);
    if (target?.skyboxMediaKey) void deleteMedia(target.skyboxMediaKey);
    if (target?.customCourseAudioMediaKey) void deleteMedia(target.customCourseAudioMediaKey);
    writeJson(STORAGE_KEYS.courses, list.filter((c) => c.id !== id));
}

function hydrateMusicMedia(m: CustomMusicTrack): CustomMusicTrack {
    return {
        ...m,
        audioDataUrl: getMediaSync(m.audioMediaKey) ?? m.audioDataUrl,
    };
}

export function loadAllMusicTracks(): CustomMusicTrack[] {
    const user = readJson<CustomMusicTrack[]>(STORAGE_KEYS.music, []).map(hydrateMusicMedia);
    const map = new Map<string, CustomMusicTrack>();
    for (const m of BUILTIN_MUSIC_TRACKS) map.set(m.id, m);
    for (const m of user) map.set(m.id, m);
    return [...map.values()];
}

export function saveCustomMusicTrack(track: CustomMusicTrack): void {
    const copy: CustomMusicTrack = { ...track };
    if (copy.audioDataUrl) {
        const key = copy.audioMediaKey || `music_blob_${copy.id}`;
        copy.audioMediaKey = key;
        void putMedia(key, copy.audioDataUrl);
        delete copy.audioDataUrl;
    }
    const list = readJson<CustomMusicTrack[]>(STORAGE_KEYS.music, []).filter((m) => m.id !== copy.id);
    list.push(copy);
    writeJson(STORAGE_KEYS.music, list);
}

export function deleteCustomMusicTrack(id: string): void {
    const list = readJson<CustomMusicTrack[]>(STORAGE_KEYS.music, []);
    const target = list.find((m) => m.id === id);
    if (target?.audioMediaKey) void deleteMedia(target.audioMediaKey);
    writeJson(STORAGE_KEYS.music, list.filter((m) => m.id !== id));
}

function hydrateAudioClip(c: AudioClipSpec): AudioClipSpec {
    return {
        ...c,
        audioDataUrl: getMediaSync(c.audioMediaKey) ?? c.audioDataUrl,
    };
}

export function loadAllAudioClips(role?: AudioClipRole): AudioClipSpec[] {
    const user = readJson<AudioClipSpec[]>(STORAGE_KEYS.audioClips, []).map(hydrateAudioClip);
    const allBuiltins = [
        ...BUILTIN_FANFARES,
        ...BUILTIN_RESULTS_JINGLES,
        ...BUILTIN_RESULTS_MUSIC,
        ...BUILTIN_LICENSE_MUSIC,
        ...BUILTIN_CHARACTER_MUSIC,
        ...BUILTIN_COUNTDOWN_TICKS,
        ...BUILTIN_COUNTDOWN_GOS,
    ];
    const map = new Map<string, AudioClipSpec>();
    for (const b of allBuiltins) map.set(b.id, b);
    for (const u of user) map.set(u.id, u);
    const values = [...map.values()];
    return role ? values.filter((v) => v.role === role) : values;
}

export function saveAudioClip(clip: AudioClipSpec): void {
    const copy: AudioClipSpec = { ...clip, isBuiltin: false };
    if (copy.audioDataUrl) {
        const key = copy.audioMediaKey || `clip_${copy.role}_${copy.id}`;
        copy.audioMediaKey = key;
        void putMedia(key, copy.audioDataUrl);
        delete copy.audioDataUrl;
    }
    const list = readJson<AudioClipSpec[]>(STORAGE_KEYS.audioClips, []).filter((c) => c.id !== copy.id);
    list.push(copy);
    writeJson(STORAGE_KEYS.audioClips, list);
}

export function deleteAudioClip(id: string): void {
    const list = readJson<AudioClipSpec[]>(STORAGE_KEYS.audioClips, []);
    const target = list.find((c) => c.id === id);
    if (target?.audioMediaKey) void deleteMedia(target.audioMediaKey);
    writeJson(STORAGE_KEYS.audioClips, list.filter((c) => c.id !== id));
}

export function loadSelectedFanfareId(): string {
    return localStorage.getItem(STORAGE_KEYS.selectedFanfare) || BUILTIN_FANFARES[0]!.id;
}
export function saveSelectedFanfareId(id: string): void {
    localStorage.setItem(STORAGE_KEYS.selectedFanfare, id);
}

export function loadSelectedResultsJingleId(): string {
    return localStorage.getItem(STORAGE_KEYS.selectedResultsJingle) || BUILTIN_RESULTS_JINGLES[0]!.id;
}
export function saveSelectedResultsJingleId(id: string): void {
    localStorage.setItem(STORAGE_KEYS.selectedResultsJingle, id);
}

export function loadSelectedResultsMusicId(): string {
    return localStorage.getItem(STORAGE_KEYS.selectedResultsMusic) || BUILTIN_RESULTS_MUSIC[0]!.id;
}
export function saveSelectedResultsMusicId(id: string): void {
    localStorage.setItem(STORAGE_KEYS.selectedResultsMusic, id);
}

export const DEFAULT_RESULTS_JINGLE_BY_TIER: Record<ResultsTier, string> = {
    '1_2': 'rjingle_trophy',
    '3_4': 'rjingle_mid',
    '5_8': 'rjingle_consolation',
};

export const DEFAULT_RESULTS_MUSIC_BY_TIER: Record<ResultsTier, string> = {
    '1_2': 'rmusic_sunset',
    '3_4': 'rmusic_lounge',
    '5_8': 'rmusic_chill',
};

export function loadSelectedResultsJingleByTier(): Record<ResultsTier, string> {
    const legacy = localStorage.getItem(STORAGE_KEYS.selectedResultsJingle);
    const saved = readJson<Partial<Record<ResultsTier, string>>>(STORAGE_KEYS.selectedResultsJinglesByTier, {});
    return {
        '1_2': saved['1_2'] || legacy || DEFAULT_RESULTS_JINGLE_BY_TIER['1_2'],
        '3_4': saved['3_4'] || DEFAULT_RESULTS_JINGLE_BY_TIER['3_4'],
        '5_8': saved['5_8'] || DEFAULT_RESULTS_JINGLE_BY_TIER['5_8'],
    };
}

export function saveSelectedResultsJingleForTier(tier: ResultsTier, id: string): void {
    const current = loadSelectedResultsJingleByTier();
    current[tier] = id;
    writeJson(STORAGE_KEYS.selectedResultsJinglesByTier, current);
    if (tier === '1_2') saveSelectedResultsJingleId(id);
}

export function loadSelectedResultsMusicByTier(): Record<ResultsTier, string> {
    const legacy = localStorage.getItem(STORAGE_KEYS.selectedResultsMusic);
    const saved = readJson<Partial<Record<ResultsTier, string>>>(STORAGE_KEYS.selectedResultsMusicByTier, {});
    return {
        '1_2': saved['1_2'] || legacy || DEFAULT_RESULTS_MUSIC_BY_TIER['1_2'],
        '3_4': saved['3_4'] || DEFAULT_RESULTS_MUSIC_BY_TIER['3_4'],
        '5_8': saved['5_8'] || DEFAULT_RESULTS_MUSIC_BY_TIER['5_8'],
    };
}

export function saveSelectedResultsMusicForTier(tier: ResultsTier, id: string): void {
    const current = loadSelectedResultsMusicByTier();
    current[tier] = id;
    writeJson(STORAGE_KEYS.selectedResultsMusicByTier, current);
    if (tier === '1_2') saveSelectedResultsMusicId(id);
}

export function loadSelectedLicenseMusicId(): string {
    return localStorage.getItem(STORAGE_KEYS.selectedLicenseMusic) || BUILTIN_LICENSE_MUSIC[0]!.id;
}
export function saveSelectedLicenseMusicId(id: string): void {
    localStorage.setItem(STORAGE_KEYS.selectedLicenseMusic, id);
}

export function loadSelectedCharacterMusicId(): string {
    return localStorage.getItem(STORAGE_KEYS.selectedCharacterMusic) || BUILTIN_CHARACTER_MUSIC[0]!.id;
}
export function saveSelectedCharacterMusicId(id: string): void {
    localStorage.setItem(STORAGE_KEYS.selectedCharacterMusic, id);
}

export function loadSelectedCountdownTickId(): string {
    return localStorage.getItem(STORAGE_KEYS.selectedCountdownTick) || BUILTIN_COUNTDOWN_TICKS[0]!.id;
}
export function saveSelectedCountdownTickId(id: string): void {
    localStorage.setItem(STORAGE_KEYS.selectedCountdownTick, id);
}

export function loadSelectedCountdownGoId(): string {
    return localStorage.getItem(STORAGE_KEYS.selectedCountdownGo) || BUILTIN_COUNTDOWN_GOS[0]!.id;
}
export function saveSelectedCountdownGoId(id: string): void {
    localStorage.setItem(STORAGE_KEYS.selectedCountdownGo, id);
}

export function loadOnlineCourseMusicOverrides(): Record<string, string> {
    return readJson<Record<string, string>>(STORAGE_KEYS.onlineMusicOverrides, {});
}
export function saveOnlineCourseMusicOverride(courseKey: string, musicTrackId: string): void {
    const map = loadOnlineCourseMusicOverrides();
    if (!musicTrackId) {
        delete map[courseKey];
    } else {
        map[courseKey] = musicTrackId;
    }
    writeJson(STORAGE_KEYS.onlineMusicOverrides, map);
}

export function loadPlayerSkinId(): string {
    return localStorage.getItem(STORAGE_KEYS.playerSkinId) || BUILTIN_MINECRAFT_SKINS[0]!.id;
}

export function savePlayerSkinId(id: string): void {
    localStorage.setItem(STORAGE_KEYS.playerSkinId, id);
}

export function createDefaultProfile(name = 'Player 1'): PlayerProfile {
    return {
        playerName: name,
        driverType: 'minecraft',
        profileSource: 'custom',
        robloxUsername: '',
        robloxAvatar: null,
        scratchUsername: '',
        scratchProfile: null,
        pfpDataUrl: generateInitialPfpDataUrl(name, '#f59e0b', '#ffffff'),
    };
}

export function loadPlayerProfile(): PlayerProfile {
    const def = createDefaultProfile('Player 1');
    const saved = readJson<Partial<PlayerProfile>>(STORAGE_KEYS.playerProfile, def);
    const merged: PlayerProfile = {
        ...def,
        ...saved,
        driverType: 'minecraft',
        pfpDataUrl: getMediaSync(saved.pfpMediaKey) ?? saved.pfpDataUrl ?? def.pfpDataUrl,
        minimapIconDataUrl: getMediaSync(saved.minimapIconMediaKey) ?? saved.minimapIconDataUrl,
    };
    return merged;
}

export function savePlayerProfile(profile: PlayerProfile): void {
    const copy: PlayerProfile = { ...profile, driverType: 'minecraft' };
    if (copy.pfpDataUrl && copy.pfpDataUrl.length > 40000) {
        const key = copy.pfpMediaKey || `player_pfp_${Date.now()}`;
        copy.pfpMediaKey = key;
        void putMedia(key, copy.pfpDataUrl);
        delete (copy as { pfpDataUrl?: string }).pfpDataUrl;
    }
    if (copy.minimapIconDataUrl && copy.minimapIconDataUrl.length > 40000) {
        const key = copy.minimapIconMediaKey || `player_mmicon_${Date.now()}`;
        copy.minimapIconMediaKey = key;
        void putMedia(key, copy.minimapIconDataUrl);
        delete copy.minimapIconDataUrl;
    }
    writeJson(STORAGE_KEYS.playerProfile, copy);
}

export function loadLicenses(): LicenseSlot[] {
    const saved = readJson<LicenseSlot[] | null>(STORAGE_KEYS.licenses, null);
    if (!saved || saved.length !== 4) {
        const existingProfile = loadPlayerProfile();
        const existingSkin = loadPlayerSkinId();
        const existingVehicle = loadSelectedVehicleRef();
        const slots: LicenseSlot[] = [
            {
                slotIdx: 0,
                empty: false,
                createdAt: Date.now(),
                vr: 5000,
                wins: 0,
                trialsCompleted: 0,
                profile: existingProfile,
                equippedSkinId: existingSkin,
                selectedVehicleRef: existingVehicle,
            },
            ...([1, 2, 3] as const).map((slotIdx) => ({
                slotIdx,
                empty: true,
                createdAt: 0,
                vr: 5000,
                wins: 0,
                trialsCompleted: 0,
                profile: createDefaultProfile(`Licence ${slotIdx + 1}`),
                equippedSkinId: BUILTIN_MINECRAFT_SKINS[0]!.id,
                selectedVehicleRef: 'default_kart',
            })),
        ];
        writeJson(STORAGE_KEYS.licenses, slots);
        return slots;
    }
    return saved.map((slot) => ({
        ...slot,
        profile: {
            ...createDefaultProfile(`Licence ${slot.slotIdx + 1}`),
            ...slot.profile,
            driverType: 'minecraft',
            pfpDataUrl: getMediaSync(slot.profile?.pfpMediaKey) ?? slot.profile?.pfpDataUrl ?? '',
        },
    }));
}

export function saveLicenseSlot(slot: LicenseSlot): void {
    const slots = loadLicenses();
    const copy: LicenseSlot = {
        ...slot,
        profile: { ...slot.profile, driverType: 'minecraft' },
    };
    if (copy.profile.pfpDataUrl && copy.profile.pfpDataUrl.length > 40000) {
        const key = copy.profile.pfpMediaKey || `license_pfp_${slot.slotIdx}`;
        copy.profile.pfpMediaKey = key;
        void putMedia(key, copy.profile.pfpDataUrl);
        delete (copy.profile as { pfpDataUrl?: string }).pfpDataUrl;
    }
    slots[slot.slotIdx] = copy;
    writeJson(STORAGE_KEYS.licenses, slots);
}

export function deleteLicenseSlot(slotIdx: number): void {
    const slots = loadLicenses();
    slots[slotIdx] = {
        slotIdx,
        empty: true,
        createdAt: 0,
        vr: 5000,
        wins: 0,
        trialsCompleted: 0,
        profile: createDefaultProfile(`Licence ${slotIdx + 1}`),
        equippedSkinId: BUILTIN_MINECRAFT_SKINS[0]!.id,
        selectedVehicleRef: 'default_kart',
    };
    writeJson(STORAGE_KEYS.licenses, slots);
}

export function loadActiveLicenseIdx(): number {
    const n = Number(localStorage.getItem(STORAGE_KEYS.activeLicenseIdx) ?? '0');
    return Number.isFinite(n) && n >= 0 && n < 4 ? n : 0;
}

export function saveActiveLicenseIdx(idx: number): void {
    localStorage.setItem(STORAGE_KEYS.activeLicenseIdx, String(Math.max(0, Math.min(3, idx))));
}

export function loadSelectedVehicleRef(): string {
    return localStorage.getItem(STORAGE_KEYS.selectedVehicleRef) || ('default_kart' satisfies VehicleId);
}

export function saveSelectedVehicleRef(ref: string): void {
    localStorage.setItem(STORAGE_KEYS.selectedVehicleRef, ref);
}

export function loadSelectedMusicId(): string {
    return localStorage.getItem(STORAGE_KEYS.selectedMusic) || BUILTIN_MUSIC_TRACKS[0]!.id;
}

export function saveSelectedMusicId(id: string): void {
    localStorage.setItem(STORAGE_KEYS.selectedMusic, id);
}

export function loadCourseSkyboxOverrides(): Record<string, string> {
    const keyMap = readJson<Record<string, string>>(STORAGE_KEYS.courseSkyboxes, {});
    const resolved: Record<string, string> = {};
    for (const [courseId, mediaKeyOrUrl] of Object.entries(keyMap)) {
        const val = mediaKeyOrUrl.startsWith('data:')
            ? mediaKeyOrUrl
            : getMediaSync(mediaKeyOrUrl);
        if (val) resolved[courseId] = val;
    }
    return resolved;
}

export function saveCourseSkyboxOverride(courseId: string, pngDataUrl: string): void {
    const keyMap = readJson<Record<string, string>>(STORAGE_KEYS.courseSkyboxes, {});
    const mediaKey = `course_sky_override_${courseId}`;
    void putMedia(mediaKey, pngDataUrl);
    keyMap[courseId] = mediaKey;
    writeJson(STORAGE_KEYS.courseSkyboxes, keyMap);
}

export function clearCourseSkyboxOverride(courseId: string): void {
    const keyMap = readJson<Record<string, string>>(STORAGE_KEYS.courseSkyboxes, {});
    const existing = keyMap[courseId];
    if (existing && !existing.startsWith('data:')) {
        void deleteMedia(existing);
    } else {
        void deleteMedia(`course_sky_override_${courseId}`);
    }
    delete keyMap[courseId];
    writeJson(STORAGE_KEYS.courseSkyboxes, keyMap);
}

const DEFAULT_CPU_NAMES = ['Blocky', 'Redstone', 'Creeper', 'Endy', 'Alex', 'Nether', 'Emerald'];

export function defaultCpuSetups(count = 7): CpuRacerSetup[] {
    const skins = BUILTIN_MINECRAFT_SKINS;
    const vehicles: string[] = ['default_kart', 'buggy', 'ebike', 'robotaxi', 'custom:custom_voxel_gt', 'custom:custom_monster_block', 'custom:custom_formula_x'];
    return Array.from({ length: count }, (_, i) => {
        const name = DEFAULT_CPU_NAMES[i] ?? `CPU ${i + 1}`;
        return {
            name,
            skinId: skins[(i + 1) % skins.length]!.id,
            vehicleRef: vehicles[i % vehicles.length]!,
            pfpDataUrl: generateInitialPfpDataUrl(name, i % 2 === 0 ? '#0ea5e9' : '#10b981', '#ffffff'),
        };
    });
}

export function loadCpuSetups(): CpuRacerSetup[] {
    const fallback = defaultCpuSetups(7);
    const saved = readJson<CpuRacerSetup[]>(STORAGE_KEYS.cpuSetup, fallback);
    if (saved.length < 7) return fallback;
    return saved.map((c, i) => ({
        ...c,
        pfpDataUrl:
            getMediaSync(c.pfpMediaKey) ??
            c.pfpDataUrl ??
            generateInitialPfpDataUrl(c.name || `CPU ${i + 1}`, '#0ea5e9', '#ffffff'),
        minimapIconDataUrl: getMediaSync(c.minimapIconMediaKey) ?? c.minimapIconDataUrl,
    }));
}

export function saveCpuSetups(list: CpuRacerSetup[]): void {
    const out = list.map((c, idx) => {
        const copy: CpuRacerSetup = { ...c };
        if (copy.pfpDataUrl && copy.pfpDataUrl.length > 35000) {
            const key = copy.pfpMediaKey || `cpu_pfp_${idx}`;
            copy.pfpMediaKey = key;
            void putMedia(key, copy.pfpDataUrl);
            delete copy.pfpDataUrl;
        }
        if (copy.minimapIconDataUrl && copy.minimapIconDataUrl.length > 35000) {
            const key = copy.minimapIconMediaKey || `cpu_mm_${idx}`;
            copy.minimapIconMediaKey = key;
            void putMedia(key, copy.minimapIconDataUrl);
            delete copy.minimapIconDataUrl;
        }
        return copy;
    });
    writeJson(STORAGE_KEYS.cpuSetup, out);
}

export function loadTimeTrialRecord(courseId: string): TimeTrialRecord | null {
    const map = readJson<Record<string, Omit<TimeTrialRecord, 'ghostSamples'>>>(STORAGE_KEYS.timeTrials, {});
    const meta = map[courseId];
    if (!meta) return null;
    const ghostRaw = getMediaSync(`tt_ghost_${courseId}`);
    let ghostSamples: GhostPoseSample[] = [];
    if (ghostRaw) {
        try {
            ghostSamples = JSON.parse(ghostRaw) as GhostPoseSample[];
        } catch {
            ghostSamples = [];
        }
    }
    return { ...meta, ghostSamples };
}

export function saveTimeTrialRecord(rec: TimeTrialRecord): void {
    const map = readJson<Record<string, Omit<TimeTrialRecord, 'ghostSamples'>>>(STORAGE_KEYS.timeTrials, {});
    const { ghostSamples, ...meta } = rec;
    map[rec.courseId] = meta;
    writeJson(STORAGE_KEYS.timeTrials, map);
    void putMedia(`tt_ghost_${rec.courseId}`, JSON.stringify(ghostSamples));
}

