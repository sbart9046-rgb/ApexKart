import * as THREE from 'three';
import type { DriverAvatarType, RobloxAvatarData } from '../engine/customContent';
import { MinecraftDriverRig, type MinecraftDriverPose } from './minecraftSkin';

export interface DriverRenderOptions {
    driverType?: DriverAvatarType;
    skinDataUrl?: string;
    robloxAvatar?: RobloxAvatarData | null;
}

export interface DriverRig {
    readonly root: THREE.Group;
    pose(p: MinecraftDriverPose): void;
    setSkin?(dataUrl?: string): void;
    dispose(): void;
}

export function normalizeDriverOpts(
    input?: DriverRenderOptions | string,
): DriverRenderOptions {
    if (typeof input === 'string') return { driverType: 'minecraft', skinDataUrl: input };
    return { driverType: 'minecraft', skinDataUrl: input?.skinDataUrl };
}

/** Builds a 64x64 Minecraft skin driver rig (in-kart drivers always use 64x64 skins). */
export function createDriverRig(
    input?: DriverRenderOptions | string,
    pxScale = 2.8,
): DriverRig {
    const opts = normalizeDriverOpts(input);
    return new MinecraftDriverRig(opts.skinDataUrl, pxScale);
}
