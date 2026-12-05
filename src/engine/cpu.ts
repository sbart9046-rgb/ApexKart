/**
 * CPU Racer AI controller for the Kinoko physics engine.
 * Reads course centerline + user CPU driving profile & per-section directives,
 * outputs deterministic RawPadState inputs every 59.94 Hz physics tick.
 */

import { KartObjectManager } from './game/kart/KartObjectManager';
import { DriftState } from './game/kart/KartMove';
import { eStatus } from './game/kart/Status';
import { RaceManager, Stage } from './game/system/RaceManager';
import { ItemDirector } from './game/item/ItemDirector';
import {
    BUTTON_ACCELERATE,
    BUTTON_BRAKE,
    BUTTON_DRIFT,
    BUTTON_ITEM,
    TrickDir,
    type RawPadState,
} from './input';
import type { CpuDrivingProfile } from './customContent';

export interface CenterlineSample {
    pos: [number, number, number];
    right?: [number, number, number];
}

const DIFFICULTY_PARAMS = {
    chill: { throttleDuty: 0.84, maxThrottleFrac: 0.88, lookahead: 1150, steerGain: 1.9, minTurnMt: 90, rubberband: -0.04 },
    standard: { throttleDuty: 0.94, maxThrottleFrac: 0.96, lookahead: 1450, steerGain: 2.35, minTurnMt: 70, rubberband: 0.01 },
    pro: { throttleDuty: 1.0, maxThrottleFrac: 1.0, lookahead: 1700, steerGain: 2.7, minTurnMt: 55, rubberband: 0.045 },
    insane: { throttleDuty: 1.0, maxThrottleFrac: 1.04, lookahead: 1850, steerGain: 3.1, minTurnMt: 42, rubberband: 0.08 },
} as const;

export class CpuDriver {
    private nearestIdx = 0;
    private stuckFrames = 0;
    private reverseFrames = 0;
    private driftingFrames = 0;
    private driftTargetStick = 7;
    private trickSentAir = false;
    private startBoostDone = false;

    constructor(
        readonly playerIdx: number,
        private readonly centerline: readonly CenterlineSample[],
        private readonly profile: CpuDrivingProfile,
        private readonly laneSpread: number, // -0.6..+0.6 base spread per CPU slot
    ) {}

    reset(): void {
        this.nearestIdx = 0;
        this.stuckFrames = 0;
        this.reverseFrames = 0;
        this.driftingFrames = 0;
        this.driftTargetStick = 7;
        this.trickSentAir = false;
        this.startBoostDone = false;
    }

    /** Computes the CPU's pad inputs for the upcoming frame. */
    decide(frameCount: number): RawPadState {
        const rm = RaceManager.Instance();
        const kom = KartObjectManager.Instance();
        if (!rm || !kom || this.centerline.length < 4) {
            return { buttons: BUTTON_ACCELERATE, stickXRaw: 7, stickYRaw: 7, trick: TrickDir.None };
        }

        const stage = rm.stage();
        const k = kom.object(this.playerIdx);
        const pos = k.pos();
        const st = k.status();
        const move = k.move();
        const cfg = DIFFICULTY_PARAMS[this.profile.difficulty];

        // Start boost when countdown ends (slight difficulty variance so CPUs feel natural)
        if (stage === Stage.Countdown) {
            if (!this.startBoostDone && rm.getCountdownTimer() === 1) {
                this.startBoostDone = true;
                if (this.profile.difficulty === 'pro' || this.profile.difficulty === 'insane' || (this.profile.difficulty === 'standard' && this.playerIdx % 2 === 1)) {
                    k.move().applyStartBoost(this.profile.difficulty === 'insane' ? 70 : 48);
                }
            }
            return { buttons: 0, stickXRaw: 7, stickYRaw: 7, trick: TrickDir.None };
        }

        const n = this.centerline.length;
        // 1. Update closest centerline node via local search window, falling back to full scan if off-course
        let bestIdx = this.nearestIdx;
        let bestDistSq = Infinity;
        for (let offset = -12; offset <= 28; offset++) {
            const idx = (this.nearestIdx + offset + n) % n;
            const c = this.centerline[idx]!.pos;
            const dx = c[0] - pos.x;
            const dy = c[1] - pos.y;
            const dz = c[2] - pos.z;
            const d2 = dx * dx + dz * dz + dy * dy * 0.35;
            if (d2 < bestDistSq) {
                bestDistSq = d2;
                bestIdx = idx;
            }
        }
        if (bestDistSq > 4500 * 4500) {
            for (let idx = 0; idx < n; idx++) {
                const c = this.centerline[idx]!.pos;
                const dx = c[0] - pos.x;
                const dz = c[2] - pos.z;
                const d2 = dx * dx + dz * dz;
                if (d2 < bestDistSq) {
                    bestDistSq = d2;
                    bestIdx = idx;
                }
            }
        }
        this.nearestIdx = bestIdx;

        // 2. Section directive matching
        const directives = this.profile.sectionDirectives;
        const directive = directives.length > 0
            ? directives[Math.floor((bestIdx / n) * directives.length) % directives.length]
            : undefined;

        const sectionSpeedMult = directive ? directive.speedMult : 1.0;
        const sectionLaneFrac = directive ? directive.laneOffset : 0;
        const sectionDrift = directive ? directive.driftMode : 'auto';

        // 3. Measure curvature ahead + pick lookahead point
        const stepApprox = 320; // typical centerline step ~250-500 units
        const lookSteps = Math.max(2, Math.round(cfg.lookahead / stepApprox));
        const targetIdx = (bestIdx + lookSteps) % n;
        const farIdx = (bestIdx + lookSteps * 2 + 2) % n;
        const nearSample = this.centerline[bestIdx]!;
        const targetSample = this.centerline[targetIdx]!;
        const farSample = this.centerline[farIdx]!;

        // Tangent at target and corner curvature sign (positive = turning left in XZ right-handed)
        const v1x = targetSample.pos[0] - nearSample.pos[0];
        const v1z = targetSample.pos[2] - nearSample.pos[2];
        const v2x = farSample.pos[0] - targetSample.pos[0];
        const v2z = farSample.pos[2] - targetSample.pos[2];
        const len1 = Math.hypot(v1x, v1z) || 1;
        const len2 = Math.hypot(v2x, v2z) || 1;
        // Cross product in XZ: right-handed left turn vs right turn
        const cross = (v1x * v2z - v1z * v2x) / (len1 * len2);
        const turnSharpness = Math.abs(cross);

        // Compute right vector from tangent (facing +Z, right is -X, left is +X)
        const tx = v1x / len1;
        const tz = v1z / len1;
        const leftX = tz;
        const leftZ = -tx;

        // Lateral offset (in world units, positive = driver's left)
        const roadHalfWidth = 900;
        // Racing line bias: inside apex pulls toward corner direction when > 0
        const apexShift = this.profile.racingLineBias * Math.sign(cross || 1) * Math.min(1, turnSharpness * 2.5) * 480;
        let latOffset = this.laneSpread * 420 + sectionLaneFrac * roadHalfWidth + apexShift;

        // Rival kart avoidance vs blocking/aggression
        const playerKart = kom.object(0);
        const count = kom.count();
        for (let i = 0; i < count; i++) {
            if (i === this.playerIdx) continue;
            const other = kom.object(i);
            const op = other.pos();
            const dx = op.x - pos.x;
            const dz = op.z - pos.z;
            const d2 = dx * dx + dz * dz;
            if (d2 > 0 && d2 < 450 * 450) {
                const latDot = dx * leftX + dz * leftZ;
                const fwdDot = dx * tx + dz * tz;
                if (fwdDot > -80 && fwdDot < 350) {
                    const steerAway = latDot >= 0 ? -240 : 240;
                    if (i === 0 && this.profile.aggression > 0.65 && fwdDot > 20) {
                        // Aggressive CPU nudges slightly toward blocking player
                        latOffset += (latDot >= 0 ? 1 : -1) * 140 * (this.profile.aggression - 0.5);
                    } else {
                        latOffset += steerAway * (1.1 - this.profile.aggression * 0.6);
                    }
                }
            }
        }
        latOffset = Math.max(-780, Math.min(780, latOffset));

        const aimX = targetSample.pos[0] + leftX * latOffset;
        const aimZ = targetSample.pos[2] + leftZ * latOffset;

        // 4. Steer angle relative to kart's current bodyFront
        const fwd = k.bodyFront();
        const fx = fwd.x;
        const fz = fwd.z;
        const fLen = Math.hypot(fx, fz) || 1;
        const fnx = fx / fLen;
        const fnz = fz / fLen;

        const toTargetX = aimX - pos.x;
        const toTargetZ = aimZ - pos.z;
        const tLen = Math.hypot(toTargetX, toTargetZ) || 1;
        const tnx = toTargetX / tLen;
        const tnz = toTargetZ / tLen;

        // In world frame (+Z forward, +X left): sinAngle > 0 means target is to driver's LEFT
        const sinAngle = fnz * tnx - fnx * tnz;
        const cosAngle = fnx * tnx + fnz * tnz;
        const yawErr = Math.atan2(sinAngle, cosAngle); // + = need left turn (-steer), - = need right turn

        // 5. Stuck detection & reverse recovery
        const speed = move.speed();
        if (stage === Stage.Race && Math.abs(speed) < 6 && st.offBit(eStatus.BeforeRespawn, eStatus.InRespawn)) {
            this.stuckFrames++;
            if (this.stuckFrames > 65) {
                this.reverseFrames = 32;
                this.stuckFrames = 0;
            }
        } else {
            this.stuckFrames = Math.max(0, this.stuckFrames - 2);
        }

        if (this.reverseFrames > 0) {
            this.reverseFrames--;
            return {
                buttons: BUTTON_BRAKE,
                stickXRaw: yawErr > 0 ? 14 : 0,
                stickYRaw: 7,
                trick: TrickDir.None,
            };
        }

        // Convert yawErr into Wii stickXRaw (0 = full left, 7 = center, 14 = full right)
        let normSteer = Math.max(-1, Math.min(1, -yawErr * cfg.steerGain));
        let stickXRaw = Math.round(7 + normSteer * 7);
        stickXRaw = Math.max(0, Math.min(14, stickXRaw));

        // 6. Rubberbanding + section speed modulation + throttle duty cycle
        const playerComp = rm.player(0).raceCompletion();
        const myComp = rm.player(this.playerIdx).raceCompletion();
        const gap = playerComp - myComp; // positive = CPU is behind player
        let desiredThrottle = cfg.maxThrottleFrac * sectionSpeedMult;
        if (Math.abs(gap) > 0.04) {
            desiredThrottle += Math.max(-0.12, Math.min(0.14, gap * (1.2 + cfg.rubberband * 5)));
        }
        desiredThrottle = Math.max(0.55, Math.min(1.0, desiredThrottle));
        // Pulse accelerator deterministically if below 1.0
        const throttlePeriod = 10;
        const holdGas = (frameCount % throttlePeriod) < Math.round(desiredThrottle * throttlePeriod);
        let buttons = holdGas ? BUTTON_ACCELERATE : 0;

        // 7. Drifting & Mini-Turbo management
        const grounded = st.onBit(eStatus.TouchingGround);
        const isDrifting = st.onBit(eStatus.DriftManual, eStatus.DriftAuto);
        const driftState = move.driftState();
        const sharpCorner = Math.abs(yawErr) > 0.24 || turnSharpness > 0.22;

        const allowDrift =
            sectionDrift === 'force' ||
            (sectionDrift === 'auto' && this.profile.driftStyle !== 'never' && (sharpCorner || (this.profile.driftStyle === 'aggressive' && Math.abs(yawErr) > 0.14)));

        if (isDrifting) {
            this.driftingFrames++;
            const mtReady = driftState >= (this.profile.difficulty === 'insane' || this.profile.difficulty === 'pro' ? DriftState.ChargedSmt : DriftState.ChargedMt);
            const angleCleared = Math.abs(yawErr) < 0.08 && this.driftingFrames > 26;
            if ((mtReady && angleCleared) || (this.driftingFrames > cfg.minTurnMt && Math.abs(yawErr) < 0.06)) {
                // Release drift to fire mini-turbo!
                this.driftingFrames = 0;
            } else {
                buttons |= BUTTON_DRIFT;
            }
        } else {
            this.driftingFrames = 0;
            if (allowDrift && grounded && speed > 44 && Math.abs(yawErr) > 0.22) {
                buttons |= BUTTON_DRIFT;
                this.driftTargetStick = yawErr > 0 ? 0 : 14;
                stickXRaw = this.driftTargetStick;
            }
        }

        // 8. Trick off ramps if enabled
        let trick = TrickDir.None;
        const ramp = st.onBit(eStatus.Trickable) || k.state().boostRampType() >= 0;
        if (this.profile.useTricks && !grounded && ramp && !this.trickSentAir && k.state().airtime() >= 2 && k.state().airtime() <= 9) {
            this.trickSentAir = true;
            trick = this.playerIdx % 2 === 0 ? TrickDir.Up : TrickDir.Right;
        }
        if (grounded) this.trickSentAir = false;

        // 9. Use stored boost item on straightaways if enabled
        if (this.profile.useBoosts && stage === Stage.Race && grounded && Math.abs(yawErr) < 0.12 && turnSharpness < 0.12 && st.offBit(eStatus.Boost, eStatus.MushroomBoost)) {
            try {
                const countStored = ItemDirector.Instance()!.kartItem(this.playerIdx).inventory().currentCount();
                if (countStored > 0 && (gap > 0.02 || countStored >= 2 || frameCount % 90 === 0)) {
                    buttons |= BUTTON_ITEM;
                }
            } catch {
                // ignore
            }
        }

        // Keep track of playerKart reference so compiler doesn't warn unused
        void playerKart;

        return {
            buttons,
            stickXRaw,
            stickYRaw: 7,
            trick,
        };
    }
}
