import * as THREE from 'three';

export interface RacerStanding {
    racerIdx: number;
    name: string;
    pfpDataUrl?: string;
    isPlayer: boolean;
    rank: number;
    lap: number;
    completion: number;
    finished: boolean;
    finishFrames: number | null;
}

export interface HudData {
    raceFrames: number | null; // null before race timer starts
    lap: number;
    maxLap: number;
    lapTimes: number[]; // frames
    speed: number;
    mtCharge: number;
    mtChargeMax: number;
    mtCharged: boolean;
    tags: { label: string; on: boolean }[];
    countdown: string | null;
    speedUps: number;
    rank: number;
    totalRacers: number;
    standings: RacerStanding[];
    paused: boolean;
    debug: string | null;
}

export interface KartVisualState {
    pos: THREE.Vector3;
    rot: THREE.Quaternion;
    /** World-space wheel centers in tire order (bike: front, rear; kart: front L/R, rear L/R). */
    wheels: THREE.Vector3[];
    driftDir: number; // -1 left, 0 none, 1 right
    /** Mini-turbo tier reached in this drift: 0 charging, 1 mini-turbo (blue), 2 super (orange). */
    mtTier: number;
    mtChargeRatio: number;
    boosting: boolean;
    wheelie: boolean;
    airborne?: boolean;
    /** Steering (kart state stick X, -1 left .. 1 right). */
    steer?: number;
    /** Accelerator held. */
    throttle?: boolean;
    /** Braking (or reversing): the brake without the accelerator while rolling. */
    braking?: boolean;
    /** The trick in progress: its direction (TrickDir: 1 up, 2 down, 3 left, 4 right; 0 none). */
    trickDir?: number;
    /** Progress of the trick's flourish, 0..1 (-1: no trick). */
    trickT?: number;
    /** The engine rotates the kart itself in this trick. */
    trickEngineRot?: boolean;
    speed: number;
}

export interface CameraState {
    pos: THREE.Vector3;
    target: THREE.Vector3;
    fov: number;
    up?: THREE.Vector3;
}

export function formatFrames(frames: number): string {
    const ms = Math.floor((frames * 1000) / 59.94);
    const m = Math.floor(ms / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    const r = ms % 1000;
    return `${m}:${String(s).padStart(2, '0')}.${String(r).padStart(3, '0')}`;
}
