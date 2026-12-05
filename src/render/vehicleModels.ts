/** Builds the model of any vehicle (built-in SF or user Custom Kart) with either a Minecraft 64x64 skin or Roblox Avatar driver. */

import type { CustomKartSpec, DriverAvatarType, RobloxAvatarData } from '../engine/customContent';
import type { VehicleId } from '../engine/vehicles';
import { buildBuggy } from './buggy';
import { buildCustomKart } from './customKart';
import { buildDefaultKart } from './defaultKart';
import { buildEBike } from './ebike';
import { buildRobotaxi } from './robotaxi';
import type { DriverRenderOptions } from './robloxRig';
import type { Livery, VehicleModel } from './vehicleModel';

export function buildVehicleModel(
    vehicleRef: VehicleId | string,
    options?: {
        driverType?: DriverAvatarType;
        skinDataUrl?: string;
        robloxAvatar?: RobloxAvatarData | null;
        customSpec?: CustomKartSpec;
        livery?: Livery;
    },
): VehicleModel {
    const driverOpts: DriverRenderOptions = {
        driverType: options?.driverType ?? 'minecraft',
        skinDataUrl: options?.skinDataUrl,
        robloxAvatar: options?.robloxAvatar,
    };
    if (options?.customSpec) {
        return buildCustomKart(options.customSpec, driverOpts);
    }
    if (vehicleRef === 'default_kart') return buildDefaultKart(driverOpts);
    if (vehicleRef === 'robotaxi') return buildRobotaxi(driverOpts);
    if (vehicleRef === 'buggy') return buildBuggy(driverOpts);
    return buildEBike(options?.livery, driverOpts);
}
