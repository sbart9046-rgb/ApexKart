/**
 * The Tour Kart: a bright yellow open two-seater on three wheels (one steering wheel up front, two
 * at the back under their own fenders) with a roll bar and a tour speaker. The driver is a tourist
 * in a bucket hat and sunglasses who leans into the turns (the hat bounces on jumps); the passenger
 * snaps photos on tricks. The turn signals blink while it slides, the tail lights brighten on the
 * brakes, and both are pressed back into their seats on boosts. Tricks: rollercoaster hands up on
 * a flip (the driver lets go of the wheel), a fist pump out of the spin on a side trick.
 *
 * Drives as a heavy kart (see vehicles.ts). The physics keeps that kart's four wheels (x ±63 front
 * at z 75, radius 19; ±70 rear at z -84, radius 26; ground at kart-local y ~ -21): the single
 * front wheel is drawn between the two front physics wheels. Generic by design: no brand, logo or
 * lettering.
 */

import * as THREE from 'three';
import {
    archBand,
    archCut,
    buildCarWheel,
    buildSteeringWheel,
    carViewer,
    CarRig,
    steeringM,
    type CarPose,
} from './carKit';
import { clamp, ellipsoid, grid, Kit, rbox, sideSolid, SIDES, tube, V } from './modelKit';
import { createDriverRig, type DriverRenderOptions, type DriverRig } from './robloxRig';

/** Kart-local height of the ground under the buggy. */
const GROUND_Y = -21;
const PHYS_FRONT_Y = 19;
const FRONT = { z: 75, y: 22, r: 22 };
const REAR = { z: -84, y: 26, r: 26, x: 70 };

const B_WHEEL = 1;
const BONES = 2;

/** Driver on the left (+X). */
const WHEEL_C = V(25, 90, 14);
const WHEEL_AXIS = V(0, 0.62, -0.78).normalize();
const WHEEL_R = 12;
/** Seat height of the driver. */
const SEAT_Y = 64;

const c = (x: number | string) => new THREE.Color(x);

class Buggy extends CarRig {
    readonly exhaust = V(-22, 30 + GROUND_Y, -118);
    protected override steerWheels = [0];
    protected override steerMax = 0.4;
    private readonly mcDriver: DriverRig;

    constructor(driverOpts?: DriverRenderOptions | string) {
        super(GROUND_Y, BONES);
        this.mcDriver = createDriverRig(driverOpts, 2.75);
        this.mcDriver.root.position.set(25, SEAT_Y + GROUND_Y + 6, -24);
        this.body.add(this.mcDriver.root);
        const q = this.q;
        const kit = new Kit(q);
        const add = kit.add.bind(kit);
        const P = {
            paint: c(0xf6c21a),
            black: c(0x17181b),
            trim: c(0x2f3237),
            chrome: c(0xdfe4ea),
            glass: c(0xb9dcf2),
            seat: c(0x2a2c31),
            head: c(0xfff4d6),
            tail: c(0xff2a1c),
            amber: c(0xffa020),
            cream: c(0xf6efe0),
        };

        // --- The tub: a side outline (nose over the front wheel, a low cockpit rim, the engine deck).
        const tub: [number, number][] = [
            [112, 50],
            [104, 40],
            ...archCut(FRONT.z, FRONT.y, FRONT.r + 6, 40, 12),
            [48, 34],
            [40, 16],
            [30, 13],
            [-94, 13],
            [-108, 22],
            [-114, 42],
            [-112, 62],
            [-98, 71],
            [-64, 73],
            [-58, 63],
            [26, 63],
            [36, 72],
            [50, 82],
            [66, 81],
            [86, 75],
            [102, 67],
            [111, 59],
        ];
        const tubW = (z: number, y: number) => {
            let w = 54;
            if (z > 20) w -= (z - 20) * 0.42;
            if (z < -92) w -= (-92 - z) * 0.75;
            if (y < 24) w -= (24 - y) * 0.6;
            if (y > 66 && z > 30) w -= (y - 66) * 0.3;
            return Math.max(8, w);
        };
        add(sideSolid(q, tub, tubW, 9, false), 'gloss', P.paint);
        add(archBand(q, 0, FRONT.z, FRONT.y, FRONT.r + 5, 0.6, Math.PI - 0.6, 2, tubW(FRONT.z, 44) - 2), 'matte', P.black); // front wheel well
        for (const s of SIDES) {
            add(rbox(q, V(3, 7, 150), V(s * (tubW(-20, 36) + 0.6), 36, -22), undefined, 2), 'satin', P.trim); // rub rail
            add(rbox(q, V(1.5, 3, 150), V(s * (tubW(-20, 56) + 0.4), 56, -22), undefined, 1), 'gloss', P.black); // pinstripe
            add(new THREE.CylinderGeometry(8, 8, 1.2, q.cyl * 2).rotateZ(Math.PI / 2).translate(s * (tubW(-80, 48) + 0.4), 48, -80), 'gloss', P.cream); // roundel
            add(new THREE.CylinderGeometry(9.5, 9.5, 1, q.cyl * 2).rotateZ(Math.PI / 2).translate(s * (tubW(-80, 48) + 0.2), 48, -80), 'gloss', P.black);
        }

        // --- Rear wheels hang outside the tub on fenders and stays.
        for (const s of SIDES) {
            add(archBand(q, s * REAR.x, REAR.z, REAR.y, REAR.r + 6, 0.2, Math.PI - 0.2, 3, 12), 'gloss', P.paint);
            add(rbox(q, V(20, 6, 10), V(s * 60, 52, REAR.z), undefined, 2), 'satin', P.trim);
            add(rbox(q, V(6, 4, 8), V(s * 74, 50, REAR.z - REAR.r - 3), undefined, 1.5), 'brake', P.tail);
        }

        // --- Nose: round headlamp with a chrome bezel, blinkers, a little windscreen and dash.
        add(ellipsoid(q, V(0, 64, 110), V(9, 9, 5)), 'light', P.head);
        add(new THREE.TorusGeometry(9.5, 1.8, 6, q.cyl * 2).translate(0, 64, 111), 'chrome', P.chrome);
        for (const s of SIDES) add(ellipsoid(q, V(s * 17, 58, 105), V(3.5, 2.6, 3), undefined, true), 'blink', P.amber);
        add(
            grid(10, 5, (u, v, o) => {
                const x = (u * 2 - 1) * 36 * (1 - 0.15 * v);
                o.set(x, 82 + v * 22, 50 - v * 8 - x * x * 0.004);
            }),
            'glass',
            P.glass,
        );
        add(rbox(q, V(76, 8, 14), V(0, 84, 38), new THREE.Euler(-0.2, 0, 0), 3), 'matte', P.black);
        add(new THREE.CylinderGeometry(4.5, 4.5, 2, q.cyl).rotateX(1.2).translate(-12, 88.5, 36), 'gloss', P.cream);

        // --- Cockpit: two bucket seats, the roll bar and the tour speaker.
        for (const s of SIDES) {
            add(rbox(q, V(34, 7, 32), V(s * 25, 64, -26), undefined, 3), 'matte', P.seat);
            add(rbox(q, V(34, 40, 8), V(s * 25, 84, -46), new THREE.Euler(-0.2, 0, 0), 4), 'matte', P.seat);
        }
        const hoop = new THREE.CatmullRomCurve3([V(50, 60, -56), V(49, 110, -56), V(40, 128, -56), V(0, 131, -56), V(-40, 128, -56), V(-49, 110, -56), V(-50, 60, -56)]);
        add(new THREE.TubeGeometry(hoop, 36, 2.8, 10, false), 'chrome', P.chrome);
        add(rbox(q, V(24, 15, 12), V(0, 139, -56), undefined, 3), 'satin', P.black);
        add(new THREE.CylinderGeometry(5, 5, 1, q.cyl).rotateX(Math.PI / 2).translate(-5, 139, -49.6), 'satin', P.trim);
        add(new THREE.CylinderGeometry(5, 5, 1, q.cyl).rotateX(Math.PI / 2).translate(5, 139, -49.6), 'satin', P.trim);

        // --- Engine deck vents and a little exhaust.
        for (let i = 0; i < 3; ++i) add(rbox(q, V(56, 1.5, 5), V(0, 72.5 - i * 0.5, -76 - i * 9), new THREE.Euler(-0.08, 0, 0), 0.6), 'satin', P.black);
        add(tube(q, V(-22, 30, -104), V(-22, 30, -118), 3.6), 'chrome', P.chrome);

        buildSteeringWheel(kit, B_WHEEL, WHEEL_R, P.black, P.trim);

        const rim = c(0xe9e4d6);
        const tire = c(0x1b1b1e);
        this.finish(kit, [
            { obj: buildCarWheel(q, this.mats, { r: FRONT.r, width: 18, tire, rim, rimFinish: 'gloss', hub: P.chrome, spokes: 6, rimFrac: 0.62 }), center: V(0, FRONT.y, FRONT.z), r: FRONT.r },
            { obj: buildCarWheel(q, this.mats, { r: REAR.r, width: 22, tire, rim, rimFinish: 'gloss', hub: P.chrome, spokes: 6, rimFrac: 0.62, face: 1 }), center: V(REAR.x, REAR.y, REAR.z), r: REAR.r },
            { obj: buildCarWheel(q, this.mats, { r: REAR.r, width: 22, tire, rim, rimFinish: 'gloss', hub: P.chrome, spokes: 6, rimFrac: 0.62, face: -1 }), center: V(-REAR.x, REAR.y, REAR.z), r: REAR.r },
        ]);
    }

    /** One front wheel between the two front physics wheels; the rear ones where the physics has them. */
    override placeWheels(centers: readonly THREE.Vector3[]): void {
        const [fl, fr, rl, rr] = centers;
        if (!fl || !fr || !rl || !rr) return;
        this.wheels[0]!.position.copy(fl).add(fr).multiplyScalar(0.5).add(V(0, FRONT.r - PHYS_FRONT_Y, 0));
        this.wheels[1]!.position.copy(rl);
        this.wheels[2]!.position.copy(rr);
    }

    protected pose(p: CarPose): void {
        const { t, st, dr, tw, raw } = p;
        const mW = steeringM(WHEEL_C, WHEEL_AXIS, -st * 1.6 - dr * 0.5);
        this.bones[B_WHEEL]!.matrixWorld.copy(mW);
        const flash = tw > 0.6 && Math.sin(t * 23) > 0.75 ? 1 : 0;
        const blinker = Math.abs(p.raw.drifting) > 0 && Math.sin(t * Math.PI * 3) > 0 ? 1 : 0;
        this.blink(Math.max(flash, blinker));

        this.mcDriver.root.position.set(25 - st * 2 - dr * 3, SEAT_Y + GROUND_Y + 6 - p.land * 4, -24);
        this.mcDriver.pose({
            timeSec: t,
            steer: st,
            drifting: dr,
            boosting: raw.boosting,
            airborne: raw.airborne,
            trick: raw.trick,
            trickT: raw.trickT ?? -1,
            mode: 'kart',
        });
    }

    override dispose(): void {
        this.mcDriver.dispose();
        super.dispose();
    }
}

export function buildBuggy(driverOpts?: DriverRenderOptions | string): Buggy {
    return new Buggy(driverOpts);
}

/** Standalone viewer (sfviewer.html?model=buggy[&steer=1&drift=1&boost=1&brake=1&speed=80&air=1][&trick=1..4[&trickT=0.5][&rot=1]]; see vehicleModel.ts viewerTrick). */
export function viewerBuild(): { object: THREE.Object3D; camera?: { pos: [number, number, number]; target: [number, number, number] } } {
    return carViewer(new Buggy(), GROUND_Y);
}
