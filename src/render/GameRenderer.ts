import * as THREE from 'three';
import { CourseMesh, type CourseMeta, type CourseTextureOptions } from './CourseMesh';
import type { Theme } from '../engine/course/types';
import type {
    CustomKartSpec,
    DriverAvatarType,
    RobloxAvatarData,
} from '../engine/customContent';
import type { VehicleId } from '../engine/vehicles';
import { buildVehicleModel } from './vehicleModels';
import type { VehicleModel } from './vehicleModel';
import type { CameraState, KartVisualState } from '../engine/types';

export type CameraViewMode = 'chase' | 'close' | 'hood';

export interface RacerRenderConfig {
    vehicleRef: VehicleId | string;
    driverType?: DriverAvatarType;
    skinDataUrl?: string;
    robloxAvatar?: RobloxAvatarData | null;
    customSpec?: CustomKartSpec;
    pfpDataUrl?: string;
    isPlayer: boolean;
    isGhost?: boolean;
    name: string;
}

interface RacerRig {
    root: THREE.Group;
    trickRoot: THREE.Group;
    model: VehicleModel;
    sparksGroup: THREE.Group;
    sparkMeshes: THREE.Mesh[];
    boostFlame: THREE.Mesh;
    boostLight: THREE.PointLight | null;
    nameTag?: THREE.Sprite;
    isPlayer: boolean;
}

function createNameTagSprite(
    text: string,
    pfpDataUrl?: string,
    isPlayer = false,
    isGhost = false,
): THREE.Sprite {
    const c = document.createElement('canvas');
    c.width = 320;
    c.height = 76;
    const ctx = c.getContext('2d')!;

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;

    let loadedImg: HTMLImageElement | null = null;
    const redraw = () => {
        ctx.clearRect(0, 0, 320, 76);

        ctx.fillStyle = isGhost ? 'rgba(8, 47, 73, 0.85)' : 'rgba(9, 9, 11, 0.88)';
        ctx.beginPath();
        ctx.roundRect(8, 8, 304, 60, 28);
        ctx.fill();

        ctx.strokeStyle = isGhost
            ? 'rgba(34, 211, 238, 0.75)'
            : isPlayer
              ? 'rgba(245, 158, 11, 0.9)'
              : 'rgba(255, 255, 255, 0.35)';
        ctx.lineWidth = 3.5;
        ctx.stroke();

        // Circular PFP avatar badge on left
        ctx.save();
        ctx.beginPath();
        ctx.arc(40, 38, 22, 0, Math.PI * 2);
        ctx.clip();
        if (loadedImg && loadedImg.complete && loadedImg.naturalWidth > 0) {
            ctx.drawImage(loadedImg, 18, 16, 44, 44);
        } else {
            ctx.fillStyle = isGhost ? '#0891b2' : isPlayer ? '#f59e0b' : '#334155';
            ctx.fillRect(18, 16, 44, 44);
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 24px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText((text.trim()[0] || 'R').toUpperCase(), 40, 39);
        }
        ctx.restore();

        ctx.strokeStyle = isPlayer ? '#fbbf24' : '#cbd5e1';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(40, 38, 22, 0, Math.PI * 2);
        ctx.stroke();

        // Name label
        ctx.fillStyle = isGhost ? '#a5f3fc' : isPlayer ? '#fde68a' : '#f8fafc';
        ctx.font = 'bold 25px sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(text.slice(0, 15), 74, 39);

        tex.needsUpdate = true;
    };

    redraw();

    if (pfpDataUrl && !isGhost) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            loadedImg = img;
            redraw();
        };
        img.src = pfpDataUrl;
    }

    const mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        depthTest: true,
        opacity: isGhost ? 0.8 : 1,
    });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(220, 52, 1);
    sp.position.set(0, 148, 0);
    return sp;
}

function buildRigFromConfig(cfg: RacerRenderConfig): RacerRig {
    const root = new THREE.Group();
    const trickRoot = new THREE.Group();
    trickRoot.matrixAutoUpdate = false;
    root.add(trickRoot);

    const model = buildVehicleModel(cfg.vehicleRef, {
        driverType: cfg.driverType,
        skinDataUrl: cfg.skinDataUrl,
        robloxAvatar: cfg.robloxAvatar,
        customSpec: cfg.customSpec,
    });

    if (cfg.isGhost) {
        const applyGhostMat = (obj: THREE.Object3D) => {
            obj.traverse((child) => {
                const m = child as THREE.Mesh;
                if (m.material) {
                    const mats = Array.isArray(m.material) ? m.material : [m.material];
                    const cloned = mats.map((orig) => {
                        const c = orig.clone();
                        c.transparent = true;
                        c.opacity = 0.42;
                        if ('emissive' in c && (c as THREE.MeshStandardMaterial).emissive) {
                            (c as THREE.MeshStandardMaterial).emissive = new THREE.Color(0x22d3ee);
                            (c as THREE.MeshStandardMaterial).emissiveIntensity = 0.35;
                        }
                        return c;
                    });
                    m.material = Array.isArray(m.material) ? cloned : cloned[0]!;
                }
                m.castShadow = false;
            });
        };
        applyGhostMat(model.body);
        for (const w of model.wheels) applyGhostMat(w);
    }

    trickRoot.add(model.body);
    for (const w of model.wheels) {
        root.add(w);
    }

    const sparksGroup = new THREE.Group();
    const sparkMeshes: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
        const mat = new THREE.MeshBasicMaterial({ color: 0x33aaff, transparent: true, opacity: cfg.isGhost ? 0.35 : 0.9 });
        const s = new THREE.Mesh(new THREE.OctahedronGeometry(12 + (i % 3) * 5), mat);
        s.visible = false;
        sparkMeshes.push(s);
        sparksGroup.add(s);
    }
    root.add(sparksGroup);

    const flameGeo = new THREE.ConeGeometry(28, 150, 8);
    flameGeo.rotateX(-Math.PI / 2);
    flameGeo.translate(0, 0, -75);
    const flameMat = new THREE.MeshBasicMaterial({
        color: cfg.isGhost ? 0x22d3ee : 0xff6600,
        transparent: true,
        opacity: cfg.isGhost ? 0.45 : 0.95,
    });
    const boostFlame = new THREE.Mesh(flameGeo, flameMat);
    boostFlame.visible = false;
    if (model.exhaust) boostFlame.position.copy(model.exhaust);
    root.add(boostFlame);

    let boostLight: THREE.PointLight | null = null;
    if (cfg.isPlayer && !cfg.isGhost) {
        boostLight = new THREE.PointLight(0xff8800, 0, 1000);
        if (model.exhaust) boostLight.position.copy(model.exhaust);
        root.add(boostLight);
    }

    const nameTag = createNameTagSprite(cfg.name, cfg.pfpDataUrl, cfg.isPlayer, cfg.isGhost);
    root.add(nameTag);

    return {
        root,
        trickRoot,
        model,
        sparksGroup,
        sparkMeshes,
        boostFlame,
        boostLight,
        nameTag,
        isPlayer: cfg.isPlayer,
    };
}

function disposeRig(scene: THREE.Scene, rig: RacerRig): void {
    scene.remove(rig.root);
    rig.model.dispose();
    for (const s of rig.sparkMeshes) {
        s.geometry.dispose();
        (s.material as THREE.Material).dispose();
    }
    rig.boostFlame.geometry.dispose();
    (rig.boostFlame.material as THREE.Material).dispose();
    if (rig.nameTag) {
        (rig.nameTag.material as THREE.SpriteMaterial).map?.dispose();
        rig.nameTag.material.dispose();
    }
}

export class GameRenderer {
    readonly renderer: THREE.WebGLRenderer;
    readonly scene = new THREE.Scene();
    readonly camera: THREE.PerspectiveCamera;

    private courseMesh: CourseMesh | null = null;
    private groundPlane: THREE.Mesh | null = null;
    private skyboxTex: THREE.Texture | null = null;
    private sun: THREE.DirectionalLight;
    private hemi: THREE.HemisphereLight;

    private rigs: RacerRig[] = [];
    private ghostRig: RacerRig | null = null;
    private remoteRigs: RacerRig[] = [];

    public cameraMode: CameraViewMode = 'chase';

    constructor(private readonly canvas: HTMLCanvasElement) {
        this.renderer = new THREE.WebGLRenderer({
            canvas,
            antialias: true,
            powerPreference: 'high-performance',
        });
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFShadowMap;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;

        this.camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 10, 1200000);

        this.hemi = new THREE.HemisphereLight(0xdff1ff, 0x3d4b38, 1.15);
        this.scene.add(this.hemi);

        this.sun = new THREE.DirectionalLight(0xffffff, 1.6);
        this.sun.position.set(20000, 40000, 15000);
        this.sun.castShadow = true;
        this.sun.shadow.mapSize.set(2048, 2048);
        const sc = this.sun.shadow.camera;
        sc.left = -6000;
        sc.right = 6000;
        sc.top = 6000;
        sc.bottom = -6000;
        sc.near = 100;
        sc.far = 250000;
        this.scene.add(this.sun);
        this.scene.add(this.sun.target);

        this.setVehicle('default_kart');
        this.resize();
        window.addEventListener('resize', () => this.resize());
    }

    private clearRigs(): void {
        for (const rig of this.rigs) disposeRig(this.scene, rig);
        this.rigs = [];
    }

    setRacers(racers: RacerRenderConfig[]): void {
        this.clearRigs();
        for (const cfg of racers) {
            const rig = buildRigFromConfig(cfg);
            this.scene.add(rig.root);
            this.rigs.push(rig);
        }
    }

    setGhostRacer(cfg: RacerRenderConfig | null): void {
        if (this.ghostRig) {
            disposeRig(this.scene, this.ghostRig);
            this.ghostRig = null;
        }
        if (cfg) {
            this.ghostRig = buildRigFromConfig({ ...cfg, isPlayer: false, isGhost: true });
            this.ghostRig.root.visible = false;
            this.scene.add(this.ghostRig.root);
        }
    }

    setRemoteRacers(cfgs: RacerRenderConfig[]): void {
        for (const rig of this.remoteRigs) disposeRig(this.scene, rig);
        this.remoteRigs = [];
        for (const cfg of cfgs) {
            const rig = buildRigFromConfig({ ...cfg, isPlayer: false });
            rig.root.visible = false;
            this.scene.add(rig.root);
            this.remoteRigs.push(rig);
        }
    }

    setVehicle(vehicleId: VehicleId, skinDataUrl?: string, customSpec?: CustomKartSpec): void {
        this.setRacers([
            {
                vehicleRef: vehicleId,
                skinDataUrl,
                customSpec,
                isPlayer: true,
                name: 'Player 1',
            },
        ]);
    }

    setCourse(kclBytes: Uint8Array, meta: CourseMeta, theme: Theme, texOpts?: CourseTextureOptions): void {
        if (this.courseMesh) {
            this.scene.remove(this.courseMesh.group);
            this.courseMesh.dispose();
            this.courseMesh = null;
        }
        if (this.groundPlane) {
            this.scene.remove(this.groundPlane);
            this.groundPlane.geometry.dispose();
            (this.groundPlane.material as THREE.Material).dispose();
            this.groundPlane = null;
        }
        if (this.skyboxTex) {
            this.skyboxTex.dispose();
            this.skyboxTex = null;
        }

        this.scene.background = new THREE.Color(theme.sky);
        if (texOpts?.skyboxPngDataUrl) {
            this.scene.fog = new THREE.Fog(theme.fog, 140000, 750000);
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => {
                const tex = new THREE.Texture(img);
                tex.mapping = THREE.EquirectangularReflectionMapping;
                tex.colorSpace = THREE.SRGBColorSpace;
                tex.needsUpdate = true;
                this.skyboxTex = tex;
                this.scene.background = tex;
            };
            img.src = texOpts.skyboxPngDataUrl;
        } else {
            this.scene.fog = new THREE.Fog(theme.fog, 55000, 480000);
        }

        const groundGeo = new THREE.PlaneGeometry(1800000, 1800000);
        const groundMat = new THREE.MeshStandardMaterial({
            color: new THREE.Color(theme.ground),
            roughness: 0.95,
            metalness: 0.05,
        });
        this.groundPlane = new THREE.Mesh(groundGeo, groundMat);
        this.groundPlane.rotation.x = -Math.PI / 2;
        this.groundPlane.position.y = -150;
        this.groundPlane.receiveShadow = true;
        this.scene.add(this.groundPlane);

        this.courseMesh = new CourseMesh(kclBytes, meta, theme, texOpts);
        this.scene.add(this.courseMesh.group);
    }

    cycleCameraMode(): CameraViewMode {
        if (this.cameraMode === 'chase') this.cameraMode = 'close';
        else if (this.cameraMode === 'close') this.cameraMode = 'hood';
        else this.cameraMode = 'chase';
        return this.cameraMode;
    }

    private updateRig(rig: RacerRig, kart: KartVisualState, timeSec: number): void {
        rig.root.position.copy(kart.pos);
        rig.root.quaternion.copy(kart.rot);
        rig.root.updateMatrixWorld(true);

        if (rig.nameTag) {
            rig.nameTag.visible = !(rig.isPlayer && this.cameraMode === 'hood');
        }

        if (kart.trickT !== undefined && kart.trickT >= 0 && kart.trickDir) {
            const progress = kart.trickT;
            const dir = kart.trickDir;
            const q = new THREE.Quaternion();
            if (dir === 1) q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), progress * Math.PI * 2);
            else if (dir === 2) q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -progress * Math.PI * 2);
            else if (dir === 3) q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), progress * Math.PI * 2);
            else if (dir === 4) q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -progress * Math.PI * 2);
            rig.trickRoot.matrix.makeRotationFromQuaternion(q);
        } else {
            rig.trickRoot.matrix.identity();
        }

        const toKartMat = new THREE.Matrix4().copy(rig.root.matrixWorld).invert();
        const localWheels = kart.wheels.map((w) => w.clone().applyMatrix4(toKartMat));

        if (rig.model.placeWheels) {
            rig.model.placeWheels(localWheels);
        } else {
            for (let i = 0; i < rig.model.wheels.length; i++) {
                const w = rig.model.wheels[i];
                const pos = localWheels[i];
                if (w && pos) w.position.copy(pos);
            }
        }

        rig.model.update({
            timeSec,
            speed: kart.speed,
            steer: kart.steer ?? 0,
            drifting: kart.driftDir,
            throttle: kart.throttle ?? false,
            braking: kart.braking ?? false,
            wheelie: kart.wheelie,
            airborne: kart.airborne ?? false,
            boosting: kart.boosting,
            trick: kart.trickDir ?? -1,
            trickT: kart.trickT ?? -1,
            trickEngineRot: kart.trickEngineRot ?? false,
        });

        if (kart.mtTier > 0) {
            rig.sparksGroup.visible = true;
            const sparkColor = kart.mtTier === 1 ? 0x2299ff : 0xff7700;
            const isLeft = kart.driftDir < 0;
            const offsetX = isLeft ? 45 : -45;
            for (let i = 0; i < rig.sparkMeshes.length; i++) {
                const s = rig.sparkMeshes[i]!;
                s.visible = true;
                (s.material as THREE.MeshBasicMaterial).color.setHex(sparkColor);
                s.position.set(
                    offsetX + (Math.random() - 0.5) * 40,
                    15 + Math.random() * 28,
                    -70 - (i * 20 + Math.random() * 28),
                );
            }
        } else {
            rig.sparksGroup.visible = false;
            for (const s of rig.sparkMeshes) s.visible = false;
        }

        if (kart.boosting) {
            rig.boostFlame.visible = true;
            if (rig.boostLight) rig.boostLight.intensity = 2.5;
            const flicker = 0.8 + Math.random() * 0.4;
            rig.boostFlame.scale.set(flicker, flicker, flicker * 1.3);
        } else {
            rig.boostFlame.visible = false;
            if (rig.boostLight) rig.boostLight.intensity = 0;
        }
    }

    render(
        view: {
            kart: KartVisualState;
            karts?: KartVisualState[];
            camera: CameraState;
            ghost?: KartVisualState | null;
            remoteKarts?: KartVisualState[];
        },
        timeSec: number,
    ): void {
        const { kart, karts, camera, ghost, remoteKarts } = view;
        const list = karts && karts.length > 0 ? karts : [kart];

        for (let i = 0; i < this.rigs.length; i++) {
            const kState = list[i];
            const rig = this.rigs[i]!;
            if (kState) {
                rig.root.visible = true;
                this.updateRig(rig, kState, timeSec);
            } else {
                rig.root.visible = false;
            }
        }

        if (this.ghostRig) {
            if (ghost) {
                this.ghostRig.root.visible = true;
                this.updateRig(this.ghostRig, ghost, timeSec);
            } else {
                this.ghostRig.root.visible = false;
            }
        }

        for (let i = 0; i < this.remoteRigs.length; i++) {
            const rk = remoteKarts?.[i];
            const rig = this.remoteRigs[i]!;
            if (rk) {
                rig.root.visible = true;
                this.updateRig(rig, rk, timeSec);
            } else {
                rig.root.visible = false;
            }
        }

        this.sun.position.set(kart.pos.x + 15000, kart.pos.y + 35000, kart.pos.z + 10000);
        this.sun.target.position.copy(kart.pos);

        const kartFwd = new THREE.Vector3(0, 0, 1).applyQuaternion(kart.rot).normalize();
        const kartUp = new THREE.Vector3(0, 1, 0).applyQuaternion(kart.rot).normalize();

        if (this.cameraMode === 'hood') {
            const eyePos = kart.pos.clone().addScaledVector(kartFwd, 60).addScaledVector(kartUp, 55);
            const targetPos = kart.pos.clone().addScaledVector(kartFwd, 1500).addScaledVector(kartUp, 40);
            this.camera.position.copy(eyePos);
            this.camera.lookAt(targetPos);
            this.camera.fov = kart.boosting ? 75 : 62;
        } else if (this.cameraMode === 'close') {
            const camPos = kart.pos.clone().addScaledVector(kartFwd, -380).addScaledVector(kartUp, 210);
            const targetPos = kart.pos.clone().addScaledVector(kartFwd, 300).addScaledVector(kartUp, 120);
            this.camera.position.copy(camPos);
            this.camera.lookAt(targetPos);
            this.camera.fov = kart.boosting ? 68 : 58;
        } else {
            this.camera.position.copy(camera.pos);
            this.camera.lookAt(camera.target);
            if (camera.up) this.camera.up.copy(camera.up);
            else this.camera.up.set(0, 1, 0);
            this.camera.fov = Number.isNaN(camera.fov) ? 55 : camera.fov;
        }
        this.camera.updateProjectionMatrix();

        if (this.courseMesh) {
            this.courseMesh.update(timeSec);
        }

        this.renderer.render(this.scene, this.camera);
    }

    resize(): void {
        const w = window.innerWidth;
        const h = window.innerHeight;
        this.renderer.setSize(w, h, false);
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
    }

    dispose(): void {
        if (this.courseMesh) this.courseMesh.dispose();
        if (this.skyboxTex) this.skyboxTex.dispose();
        if (this.groundPlane) {
            this.groundPlane.geometry.dispose();
            (this.groundPlane.material as THREE.Material).dispose();
        }
        this.clearRigs();
        if (this.ghostRig) disposeRig(this.scene, this.ghostRig);
        for (const rig of this.remoteRigs) disposeRig(this.scene, rig);
        this.remoteRigs = [];
        this.renderer.dispose();
    }
}
