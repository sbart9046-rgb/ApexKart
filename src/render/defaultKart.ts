import * as THREE from 'three';
import {
    buildCarWheel,
    buildFigure,
    buildSteeringWheel,
    carViewer,
    CarRig,
    steeringM,
    type CarPose,
} from './carKit';
import { Kit, rbox, SIDES, V } from './modelKit';
import { createDriverRig, type DriverRenderOptions, type DriverRig } from './robloxRig';

/** Kart-local height of the ground under the kart. */
const GROUND_Y = -21;
const FRONT = { z: 75, y: 22, r: 22, x: 60 };
const REAR = { z: -85, y: 28, r: 28, x: 65 };

const B_WHEEL = 1;
const BONES = 2;

/** Central driver position */
const WHEEL_C = V(0, 84, 18);
const WHEEL_AXIS = V(0, 0.65, -0.75).normalize();
const WHEEL_R = 12;
const SEAT_Y = 60;

const c = (x: number | string) => new THREE.Color(x);

class DefaultKart extends CarRig {
    readonly exhaust = V(0, 30 + GROUND_Y, -114);
    protected override steerWheels = [0, 1];
    protected override steerMax = 0.42;
    private readonly mcDriver: DriverRig;

    constructor(driverOpts?: DriverRenderOptions | string) {
        super(GROUND_Y, BONES);
        this.mcDriver = createDriverRig(driverOpts, 2.75);
        this.mcDriver.root.position.set(0, SEAT_Y + GROUND_Y + 6, -18);
        this.body.add(this.mcDriver.root);
        const q = this.q;
        const kit = new Kit(q);
        const add = kit.add.bind(kit);

        const P = {
            red: c(0xe63946),
            darkRed: c(0x9d0208),
            white: c(0xfafafa),
            black: c(0x18181b),
            chassis: c(0x27272a),
            chrome: c(0xd4d4d8),
            tail: c(0xef4444),
            seat: c(0x222225),
            skin: c(0xf6d5b8),
            hair: c(0x3f2e1e),
            suit: c(0x1e3a8a),
        };

        // --- Main Tubular Chassis & Floor Pan ---
        add(rbox(q, V(72, 5, 175), V(0, 18, -5), undefined, 2.5), 'matte', P.chassis);
        // Perimeter crash bumpers
        add(rbox(q, V(96, 7, 12), V(0, 20, 96), undefined, 3), 'gloss', P.black);
        add(rbox(q, V(98, 7, 12), V(0, 22, -108), undefined, 3), 'gloss', P.black);

        // --- Front Aerodynamic Nosecone ---
        add(rbox(q, V(62, 18, 55), V(0, 32, 70), new THREE.Euler(0.2, 0, 0), 5), 'gloss', P.red);
        // White center racing stripe
        add(rbox(q, V(16, 19, 56), V(0, 32.5, 70), new THREE.Euler(0.2, 0, 0), 4), 'gloss', P.white);
        // #1 Racing Number Decal
        add(new THREE.CylinderGeometry(11, 11, 1.2, q.cyl * 2).rotateX(1.37).translate(0, 42, 68), 'gloss', P.white);
        add(rbox(q, V(4, 12, 1.5), V(0, 42, 68.5), new THREE.Euler(-0.2, 0, 0), 1), 'gloss', P.black); // Number "1"

        // --- Sidepods (Air Intakes L & R) ---
        for (const s of SIDES) {
            // Main pod
            add(rbox(q, V(18, 22, 95), V(s * 45, 30, -5), new THREE.Euler(0, s * -0.05, 0), 4), 'gloss', P.red);
            // White stripe
            add(rbox(q, V(19, 5, 96), V(s * 45.2, 30, -5), new THREE.Euler(0, s * -0.05, 0), 2), 'gloss', P.white);
            // Front air scoop opening
            add(rbox(q, V(12, 16, 6), V(s * 45, 30, 43), undefined, 2), 'matte', P.black);
        }

        // --- Cockpit & Racing Seat ---
        add(rbox(q, V(34, 8, 38), V(0, SEAT_Y, -18), undefined, 3), 'matte', P.seat);
        add(rbox(q, V(34, 46, 8), V(0, SEAT_Y + 22, -38), new THREE.Euler(-0.22, 0, 0), 4), 'matte', P.seat);
        // Roll bar behind seat
        const hoop = new THREE.CatmullRomCurve3([
            V(22, SEAT_Y + 10, -46),
            V(20, SEAT_Y + 54, -46),
            V(0, SEAT_Y + 58, -46),
            V(-20, SEAT_Y + 54, -46),
            V(-22, SEAT_Y + 10, -46),
        ]);
        add(new THREE.TubeGeometry(hoop, 24, 3, 10, false), 'chrome', P.chrome);

        // --- Engine Block & Chrome Exhaust ---
        add(rbox(q, V(36, 26, 32), V(0, 36, -65), undefined, 3), 'satin', P.chassis);
        // Cylinder head fins
        for (let y = 30; y <= 46; y += 4) {
            add(rbox(q, V(38, 1.5, 34), V(0, y, -65), undefined, 1), 'chrome', P.chrome);
        }
        // Dual Chrome Exhaust Pipes
        for (const s of SIDES) {
            const pipe = new THREE.CylinderGeometry(4.5, 4.5, 30, 10)
                .rotateX(Math.PI / 2)
                .translate(s * 14, 30, -102);
            add(pipe, 'chrome', P.chrome);
            // Black hollow exhaust tip
            add(new THREE.CylinderGeometry(3.5, 3.5, 2, 10).rotateX(Math.PI / 2).translate(s * 14, 30, -116), 'matte', P.black);
        }

        // --- Rear High-Downforce Spoiler / Wing ---
        // Vertical struts
        for (const s of SIDES) {
            add(rbox(q, V(3, 42, 14), V(s * 28, 56, -92), new THREE.Euler(0.15, 0, 0), 1.5), 'gloss', P.black);
        }
        // Main wing plane
        add(rbox(q, V(102, 5, 26), V(0, 78, -96), new THREE.Euler(0.18, 0, 0), 2.5), 'gloss', P.red);
        // Wing endplates
        for (const s of SIDES) {
            add(rbox(q, V(2.5, 20, 32), V(s * 51, 78, -96), new THREE.Euler(0.18, 0, 0), 2), 'gloss', P.white);
        }

        // --- Rear LED Brake / Tail Lights ---
        for (const s of SIDES) {
            add(rbox(q, V(12, 5, 4), V(s * 32, 26, -108), undefined, 1), 'brake', P.tail);
        }

        // --- Steering Column & Wheel on B_WHEEL ---
        buildSteeringWheel(kit, B_WHEEL, WHEEL_R, P.black, P.chrome);
        add(new THREE.CylinderGeometry(2.5, 2.5, 36, q.cyl).rotateX(0.7).translate(0, 68, 28), 'chrome', P.chrome);

        // --- Build 4 Go-Kart Wheels ---
        const frontSpec = {
            r: FRONT.r,
            width: 16,
            tire: c(0x18181b),
            rim: c(0xd4d4d8),
            rimFinish: 'chrome' as const,
            hub: c(0xe63946),
            spokes: 5,
            rimFrac: 0.62,
        };
        const rearSpec = {
            r: REAR.r,
            width: 22,
            tire: c(0x18181b),
            rim: c(0xd4d4d8),
            rimFinish: 'chrome' as const,
            hub: c(0xe63946),
            spokes: 5,
            rimFrac: 0.62,
        };

        // Finish model baking and create 4 wheels
        this.finish(kit, [
            { obj: buildCarWheel(q, this.mats, { ...frontSpec, face: 1 }), center: V(FRONT.x, FRONT.y, FRONT.z), r: FRONT.r },
            { obj: buildCarWheel(q, this.mats, { ...frontSpec, face: -1 }), center: V(-FRONT.x, FRONT.y, FRONT.z), r: FRONT.r },
            { obj: buildCarWheel(q, this.mats, { ...rearSpec, face: 1 }), center: V(REAR.x, REAR.y, REAR.z), r: REAR.r },
            { obj: buildCarWheel(q, this.mats, { ...rearSpec, face: -1 }), center: V(-REAR.x, REAR.y, REAR.z), r: REAR.r },
        ]);
    }

    override placeWheels(centers: readonly THREE.Vector3[]): void {
        const [fl, fr, rl, rr] = centers;
        if (!fl || !fr || !rl || !rr) return;
        this.wheels[0]!.position.copy(fl);
        this.wheels[1]!.position.copy(fr);
        this.wheels[2]!.position.copy(rl);
        this.wheels[3]!.position.copy(rr);
    }

    protected override pose(p: CarPose): void {
        const { t, st, dr, raw } = p;

        // Steering wheel follows steering
        const mW = steeringM(WHEEL_C, WHEEL_AXIS, -st * 1.6 - dr * 0.4);
        this.bones[B_WHEEL]!.matrixWorld.copy(mW);

        this.mcDriver.root.position.set(-st * 2.5 - dr * 3.5, SEAT_Y + GROUND_Y + 6 - p.land * 3, -18);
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

export function buildDefaultKart(driverOpts?: DriverRenderOptions | string): DefaultKart {
    return new DefaultKart(driverOpts);
}

export function viewerBuild(): { object: THREE.Object3D; camera?: { pos: [number, number, number]; target: [number, number, number] } } {
    return carViewer(new DefaultKart(), GROUND_Y);
}
