import * as THREE from 'three';
import type {
    BodyTexturePreset,
    CustomCourseModelAsset,
    CustomKartSpec,
    VehicleShapeKind,
    VehicleShapePart,
    WheelStyle,
    WheelTexturePreset,
} from '../engine/customContent';
import { loadCustomModelAssetTemplate } from './courseModels';
import type { VehicleModel, VehicleState } from './vehicleModel';
import { createDriverRig, type DriverRenderOptions, type DriverRig } from './robloxRig';

const customTexCache = new Map<string, THREE.Texture>();

export function createBodyTexture(
    preset: BodyTexturePreset,
    primary: string,
    secondary: string,
    accent: string,
    customDataUrl?: string,
): THREE.Texture | null {
    if (preset === 'solid') return null;
    if (preset === 'custom' && customDataUrl) {
        const key = `custom_body:${customDataUrl.slice(0, 64)}:${customDataUrl.length}`;
        const cached = customTexCache.get(key);
        if (cached) return cached;
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 256;
        const ctx = c.getContext('2d')!;
        ctx.fillStyle = primary;
        ctx.fillRect(0, 0, 256, 256);
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.colorSpace = THREE.SRGBColorSpace;
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            ctx.drawImage(img, 0, 0, 256, 256);
            tex.needsUpdate = true;
        };
        img.src = customDataUrl;
        customTexCache.set(key, tex);
        return tex;
    }

    const key = `body:${preset}:${primary}:${secondary}:${accent}`;
    const cached = customTexCache.get(key);
    if (cached) return cached;

    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = primary;
    ctx.fillRect(0, 0, 256, 256);

    if (preset === 'checker') {
        const step = 32;
        for (let y = 0; y < 256; y += step) {
            for (let x = 0; x < 256; x += step) {
                if (((x / step + y / step) | 0) % 2 === 0) {
                    ctx.fillStyle = secondary;
                    ctx.fillRect(x, y, step, step);
                }
            }
        }
    } else if (preset === 'carbon') {
        ctx.fillStyle = primary;
        ctx.fillRect(0, 0, 256, 256);
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        for (let y = 0; y < 256; y += 16) {
            for (let x = 0; x < 256; x += 16) {
                ctx.fillRect(x + ((y / 16) % 2) * 8, y, 8, 8);
            }
        }
        ctx.fillStyle = accent;
        ctx.fillRect(114, 0, 28, 256);
    } else if (preset === 'stripes') {
        ctx.fillStyle = secondary;
        ctx.fillRect(92, 0, 26, 256);
        ctx.fillRect(138, 0, 26, 256);
        ctx.fillStyle = accent;
        ctx.fillRect(118, 0, 20, 256);
    } else if (preset === 'voxel_brick') {
        const sz = 32;
        for (let y = 0; y < 256; y += sz) {
            for (let x = 0; x < 256; x += sz) {
                const shade = ((x * 7 + y * 13) % 30) - 15;
                ctx.fillStyle = shade > 0 ? primary : secondary;
                ctx.globalAlpha = shade > 0 ? 1 : 0.28;
                ctx.fillRect(x, y, sz - 2, sz - 2);
                ctx.globalAlpha = 1;
            }
        }
    } else if (preset === 'flames') {
        ctx.fillStyle = accent;
        for (let i = 0; i < 6; i++) {
            const x = i * 44;
            ctx.beginPath();
            ctx.moveTo(x, 256);
            ctx.quadraticCurveTo(x + 12, 100, x + 22, 40 + (i % 2) * 35);
            ctx.quadraticCurveTo(x + 32, 110, x + 44, 256);
            ctx.fill();
        }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    customTexCache.set(key, tex);
    return tex;
}

export function createWheelTexture(
    preset: WheelTexturePreset,
    tireColor: string,
    rimColor: string,
    customDataUrl?: string,
): THREE.Texture | null {
    if (preset === 'solid') return null;
    if (preset === 'custom' && customDataUrl) {
        const key = `custom_wheel:${customDataUrl.slice(0, 64)}:${customDataUrl.length}`;
        const cached = customTexCache.get(key);
        if (cached) return cached;
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 256;
        const ctx = c.getContext('2d')!;
        ctx.fillStyle = tireColor;
        ctx.fillRect(0, 0, 256, 256);
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            ctx.drawImage(img, 0, 0, 256, 256);
            tex.needsUpdate = true;
        };
        img.src = customDataUrl;
        customTexCache.set(key, tex);
        return tex;
    }

    const key = `wheel:${preset}:${tireColor}:${rimColor}`;
    const cached = customTexCache.get(key);
    if (cached) return cached;

    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = tireColor;
    ctx.fillRect(0, 0, 256, 256);

    if (preset === 'racing_lettering') {
        ctx.fillStyle = rimColor;
        for (let y = 0; y < 256; y += 32) {
            ctx.fillRect(0, y, 256, 6);
        }
    } else if (preset === 'voxel_tread') {
        ctx.fillStyle = '#09090b';
        for (let y = 0; y < 256; y += 24) {
            for (let x = 0; x < 256; x += 24) {
                if (((x + y) / 24) % 2 === 0) ctx.fillRect(x, y, 16, 16);
            }
        }
    } else if (preset === 'gold_alloy') {
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(0, 0, 256, 256);
        ctx.fillStyle = '#78350f';
        for (let x = 0; x < 256; x += 32) {
            ctx.fillRect(x, 0, 6, 256);
        }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    customTexCache.set(key, tex);
    return tex;
}

function buildPrimitiveGeometry(kind: VehicleShapeKind): THREE.BufferGeometry {
    switch (kind) {
        case 'cylinder':
            return new THREE.CylinderGeometry(0.5, 0.5, 1, 20);
        case 'sphere':
            return new THREE.SphereGeometry(0.5, 20, 14);
        case 'cone':
            return new THREE.ConeGeometry(0.5, 1, 20);
        case 'torus':
            return new THREE.TorusGeometry(0.38, 0.14, 12, 24);
        case 'wedge': {
            const shape = new THREE.Shape();
            shape.moveTo(-0.5, -0.5);
            shape.lineTo(0.5, -0.5);
            shape.lineTo(-0.5, 0.5);
            shape.closePath();
            const geo = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false });
            geo.translate(0, 0, -0.5);
            geo.rotateY(Math.PI / 2);
            return geo;
        }
        case 'box':
        default:
            return new THREE.BoxGeometry(1, 1, 1);
    }
}

function buildShapePartMesh(
    part: VehicleShapePart,
    secondaryColor: string,
    accentColor: string,
    disposableGeos: THREE.BufferGeometry[],
    disposableMats: THREE.Material[],
): THREE.Mesh {
    const geo = buildPrimitiveGeometry(part.shape);
    disposableGeos.push(geo);

    const tex = createBodyTexture(
        part.texturePreset,
        part.color,
        secondaryColor,
        accentColor,
        part.customTextureDataUrl,
    );
    const mat = new THREE.MeshStandardMaterial({
        color:
            part.texturePreset === 'custom'
                ? new THREE.Color('#ffffff')
                : part.texturePreset === 'solid'
                  ? new THREE.Color(part.color)
                  : new THREE.Color('#ffffff'),
        map: tex,
        roughness: part.texturePreset === 'carbon' ? 0.42 : 0.34,
        metalness: 0.25,
    });
    disposableMats.push(mat);

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(part.x, part.y, part.z);
    mesh.scale.set(Math.max(1, part.sx), Math.max(1, part.sy), Math.max(1, part.sz));
    mesh.rotation.set(
        (part.rx * Math.PI) / 180,
        (part.ry * Math.PI) / 180,
        (part.rz * Math.PI) / 180,
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
}

function buildCustomWheelMesh(
    style: WheelStyle,
    radius: number,
    width: number,
    tireMat: THREE.Material,
    rimMat: THREE.Material,
    hubMat: THREE.Material,
    faceSign: number,
    spec?: CustomKartSpec,
    disposableGeos?: THREE.BufferGeometry[],
    disposableMats?: THREE.Material[],
): THREE.Group {
    const g = new THREE.Group();
    g.rotation.order = 'YXZ';

    if (spec?.wheelBuildMode === 'shapes' && spec.customWheelShapes && spec.customWheelShapes.length > 0 && disposableGeos && disposableMats) {
        const sHolder = new THREE.Group();
        const scaleR = radius / 24;
        const scaleW = width / 20;
        sHolder.scale.set(scaleW, scaleR, scaleR);
        for (const wp of spec.customWheelShapes) {
            sHolder.add(buildShapePartMesh(wp, spec.rimColor, spec.accentColor, disposableGeos, disposableMats));
        }
        g.add(sHolder);
        return g;
    }

    if (spec?.wheelBuildMode === 'model3d' && spec.wheelModelAsset) {
        const mHolder = new THREE.Group();
        const placeholder = new THREE.Mesh(
            new THREE.CylinderGeometry(radius, radius, width, 16).rotateZ(Math.PI / 2),
            tireMat,
        );
        mHolder.add(placeholder);
        g.add(mHolder);
        attachNormalizedModelToGroup(
            mHolder,
            spec.wheelModelAsset,
            radius * 2 * (spec.wheelModelScale ?? 1),
            true,
        );
        return g;
    }

    if (style === 'voxel') {
        const tire = new THREE.Mesh(new THREE.BoxGeometry(width, radius * 1.88, radius * 1.88), tireMat);
        tire.castShadow = true;
        g.add(tire);
        const bevel = new THREE.Mesh(new THREE.BoxGeometry(width * 0.94, radius * 2.02, radius * 1.62), tireMat);
        g.add(bevel);
        const bevel2 = new THREE.Mesh(new THREE.BoxGeometry(width * 0.94, radius * 1.62, radius * 2.02), tireMat);
        g.add(bevel2);
        const rim = new THREE.Mesh(new THREE.BoxGeometry(width + 1.5, radius * 1.05, radius * 1.05), rimMat);
        g.add(rim);
        const hub = new THREE.Mesh(new THREE.BoxGeometry(width + 3, radius * 0.42, radius * 0.42), hubMat);
        g.add(hub);
        return g;
    }

    const radialSegs = style === 'knobby' ? 14 : 24;
    const tireGeo = new THREE.CylinderGeometry(radius, radius, width, radialSegs);
    tireGeo.rotateZ(Math.PI / 2);
    const tireMesh = new THREE.Mesh(tireGeo, tireMat);
    tireMesh.castShadow = true;
    g.add(tireMesh);

    if (style === 'knobby') {
        const lugCount = 12;
        for (let i = 0; i < lugCount; i++) {
            const ang = (i / lugCount) * Math.PI * 2;
            const lug = new THREE.Mesh(new THREE.BoxGeometry(width * 0.9, radius * 0.22, radius * 0.22), tireMat);
            lug.position.set(0, Math.cos(ang) * radius * 0.96, Math.sin(ang) * radius * 0.96);
            lug.rotation.x = ang;
            g.add(lug);
        }
    }

    const rimR = radius * (style === 'slick' ? 0.65 : 0.58);
    const rimGeo = new THREE.CylinderGeometry(rimR, rimR, width + 1, 18);
    rimGeo.rotateZ(Math.PI / 2);
    g.add(new THREE.Mesh(rimGeo, rimMat));

    const spokeCount = style === 'turbine' ? 7 : style === 'chrome' ? 6 : 5;
    for (let k = 0; k < spokeCount; k++) {
        const a = (k / spokeCount) * Math.PI * 2;
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(2.5, rimR * 0.92, style === 'turbine' ? 4.5 : 3), hubMat);
        spoke.position.set(faceSign * (width * 0.5 + 0.5), Math.cos(a) * rimR * 0.48, Math.sin(a) * rimR * 0.48);
        spoke.rotation.x = a + (style === 'turbine' ? 0.45 : 0);
        g.add(spoke);
    }

    const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(rimR * 0.34, rimR * 0.34, width + 3, 12).rotateZ(Math.PI / 2),
        hubMat,
    );
    g.add(cap);
    return g;
}

function attachNormalizedModelToGroup(
    targetGroup: THREE.Group,
    asset: CustomCourseModelAsset,
    targetSpan: number,
    centerVertically = false,
): void {
    void loadCustomModelAssetTemplate(asset)
        .then((tmpl) => {
            targetGroup.clear();
            const clone = tmpl.clone(true);
            const box = new THREE.Box3().setFromObject(clone);
            const size = box.getSize(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z, 0.001);
            const scale = targetSpan / maxDim;
            clone.scale.multiplyScalar(scale);
            if (centerVertically) {
                const scaledCenter = box.getCenter(new THREE.Vector3()).multiplyScalar(scale);
                clone.position.set(-scaledCenter.x, -scaledCenter.y, -scaledCenter.z);
            }
            targetGroup.add(clone);
        })
        .catch(() => {
            // Keep placeholder visible if uploaded model fails to parse
        });
}

export class CustomKartModel implements VehicleModel {
    readonly body = new THREE.Group();
    readonly wheels: THREE.Object3D[] = [];
    readonly exhaust: THREE.Vector3;

    private readonly isBike: boolean;
    private readonly chassisGroup = new THREE.Group();
    private readonly steerWheelMesh: THREE.Group;
    private readonly mcDriver: DriverRig;
    private readonly groundY: number;
    private readonly frontR: number;
    private readonly rearR: number;
    private readonly frontBase: THREE.Vector3;
    private readonly rearBase: THREE.Vector3;
    private readonly disposableMats: THREE.Material[] = [];
    private readonly disposableGeos: THREE.BufferGeometry[] = [];
    private readonly hoverRings: THREE.Mesh[] = [];
    private spinFront = 0;
    private spinRear = 0;
    private lastT = NaN;

    constructor(private readonly spec: CustomKartSpec, driverOpts?: DriverRenderOptions | string) {
        this.isBike = spec.vehicleClass === 'bike';
        this.frontR = spec.frontRadius;
        this.rearR = spec.rearRadius;
        this.groundY = this.isBike
            ? -59
            : -Math.round((spec.frontRadius + spec.rearRadius) * 0.45);
        this.frontBase = new THREE.Vector3(
            this.isBike ? 0 : spec.frontX,
            spec.frontY + this.groundY,
            spec.frontZ,
        );
        this.rearBase = new THREE.Vector3(
            this.isBike ? 0 : spec.rearX,
            spec.rearY + this.groundY,
            spec.rearZ,
        );

        const bodyTex = createBodyTexture(
            spec.bodyTexturePreset,
            spec.primaryColor,
            spec.secondaryColor,
            spec.accentColor,
            spec.customBodyTextureDataUrl,
        );
        const bodyMat = new THREE.MeshStandardMaterial({
            color:
                spec.bodyTexturePreset === 'solid'
                    ? new THREE.Color(spec.primaryColor)
                    : spec.bodyTexturePreset === 'checker' ||
                        spec.bodyTexturePreset === 'stripes' ||
                        spec.bodyTexturePreset === 'custom'
                      ? new THREE.Color('#ffffff')
                      : new THREE.Color(spec.primaryColor),
            map: bodyTex,
            roughness: spec.bodyTexturePreset === 'carbon' ? 0.42 : 0.28,
            metalness: 0.25,
        });

        const secMat = new THREE.MeshStandardMaterial({
            color: new THREE.Color(spec.secondaryColor),
            roughness: 0.45,
            metalness: 0.2,
        });
        const accMat = new THREE.MeshStandardMaterial({
            color: new THREE.Color(spec.accentColor),
            roughness: 0.3,
            metalness: 0.35,
        });
        const darkMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85, metalness: 0.1 });
        const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe4e4e7, roughness: 0.18, metalness: 0.9 });
        const tailMat = new THREE.MeshStandardMaterial({
            color: 0xef4444,
            emissive: 0xaa0000,
            emissiveIntensity: 0.6,
            roughness: 0.3,
        });

        const wheelTex = createWheelTexture(
            spec.wheelTexturePreset,
            spec.tireColor,
            spec.rimColor,
            spec.customWheelTextureDataUrl,
        );
        const tireMat = new THREE.MeshStandardMaterial({
            color: wheelTex ? new THREE.Color('#ffffff') : new THREE.Color(spec.tireColor),
            map: wheelTex,
            roughness: 0.85,
            metalness: 0.08,
        });
        const rimMat = new THREE.MeshStandardMaterial({
            color: new THREE.Color(spec.rimColor),
            roughness: spec.wheelStyle === 'chrome' ? 0.15 : 0.35,
            metalness: spec.wheelStyle === 'chrome' ? 0.92 : 0.45,
        });

        this.disposableMats.push(bodyMat, secMat, accMat, darkMat, chromeMat, tailMat, tireMat, rimMat);

        const L = spec.lengthScale;
        const W = spec.widthScale;
        const H = spec.heightScale;
        const T = spec.noseTaper;

        const addBox = (
            w: number,
            h: number,
            d: number,
            x: number,
            y: number,
            z: number,
            mat: THREE.Material,
            rotX = 0,
            rotY = 0,
        ) => {
            const geo = new THREE.BoxGeometry(w, h, d);
            this.disposableGeos.push(geo);
            const m = new THREE.Mesh(geo, mat);
            m.position.set(x, y, z);
            m.rotation.set(rotX, rotY, 0);
            m.castShadow = true;
            m.receiveShadow = true;
            this.chassisGroup.add(m);
            return m;
        };

        this.chassisGroup.position.y = this.groundY;
        this.body.add(this.chassisGroup);

        const bodyMode = spec.bodyBuildMode ?? 'preset';

        if (bodyMode === 'shapes' && spec.customBodyShapes && spec.customBodyShapes.length > 0) {
            for (const part of spec.customBodyShapes) {
                this.chassisGroup.add(
                    buildShapePartMesh(
                        part,
                        spec.secondaryColor,
                        spec.accentColor,
                        this.disposableGeos,
                        this.disposableMats,
                    ),
                );
            }
        } else if (bodyMode === 'model3d' && spec.bodyModelAsset) {
            const mdlHolder = new THREE.Group();
            mdlHolder.position.set(0, spec.bodyModelOffsetY ?? 14, 0);
            mdlHolder.rotation.y = ((spec.bodyModelRotY ?? 0) * Math.PI) / 180;
            const fallback = new THREE.Mesh(new THREE.BoxGeometry(58, 22, 140), bodyMat);
            fallback.position.y = 24;
            mdlHolder.add(fallback);
            this.chassisGroup.add(mdlHolder);
            attachNormalizedModelToGroup(
                mdlHolder,
                spec.bodyModelAsset,
                185 * (spec.bodyModelScale ?? 1),
                false,
            );
        } else if (this.isBike) {
            // 2-Wheel Bike Chassis (Sport Bike or Chopper Bike)
            const isChopper = spec.bodyStyle === 'chopper_bike';
            // Main frame & engine block
            addBox(16 * W, 24 * H, 76 * L, 0, 42 * H, -2 * L, darkMat);
            addBox(24 * W, 20 * H, 68 * L, 0, 62 * H, 14 * L, bodyMat, isChopper ? -0.18 : 0.14);
            // Front cowl / fairing
            addBox(22 * W * T, 24 * H, 42 * L, 0, 66 * H, 48 * L, bodyMat, -0.35);
            addBox(14 * W * T, 14 * H, 20 * L, 0, 74 * H, 54 * L, accMat, -0.5);
            // Front forks
            for (const s of [1, -1]) {
                addBox(5, 58, 6, s * 10, 48, (spec.frontZ + 44) * 0.5, chromeMat, -0.32);
                // Rear swingarm
                addBox(5, 8, Math.abs(spec.rearZ) * 0.85, s * 11, spec.rearY + 4, spec.rearZ * 0.5, darkMat);
            }
            // Tail fairing & seat
            addBox(20 * W, 12 * H, 50 * L, 0, spec.seatY - 4, -36 * L, secMat, -0.12);
        } else {
            // 4-Wheel Kart Chassis
            addBox(74 * W, 7 * H, 175 * L, 0, 19, -4 * L, darkMat);
            addBox(88 * W * T, 8 * H, 14 * L, 0, 22, 92 * L, secMat);
            addBox(92 * W, 8 * H, 14 * L, 0, 23, -104 * L, darkMat);

            if (spec.bodyStyle === 'formula') {
                addBox(36 * W, 20 * H, 130 * L, 0, 31 * H, 4 * L, bodyMat);
                addBox(22 * W * T, 13 * H, 65 * L, 0, 26 * H, 75 * L, bodyMat, 0.14);
                addBox(112 * W * T, 4 * H, 22 * L, 0, 18 * H, 96 * L, accMat);
                for (const s of [1, -1]) {
                    addBox(22 * W, 18 * H, 76 * L, s * 32 * W, 28 * H, -10 * L, bodyMat);
                    addBox(16 * W, 13 * H, 5 * L, s * 32 * W, 28 * H, 29 * L, darkMat);
                }
            } else if (spec.bodyStyle === 'monster') {
                addBox(86 * W, 28 * H, 158 * L, 0, 42 * H, -2 * L, bodyMat);
                addBox(80 * W * T, 18 * H, 50 * L, 0, 46 * H, 58 * L, secMat, 0.08);
                addBox(82 * W, 6 * H, 8, 0, 96 * H, -44 * L, chromeMat);
                for (const s of [1, -1]) {
                    addBox(6, 52 * H, 6, s * 38 * W, 72 * H, -44 * L, chromeMat);
                    addBox(22 * W, 10 * H, 44 * L, s * 46 * W, 38 * H, 0, darkMat);
                }
            } else if (spec.bodyStyle === 'roadster') {
                addBox(82 * W, 24 * H, 165 * L, 0, 32 * H, -2 * L, bodyMat);
                addBox(68 * W * T, 14 * H, 56 * L, 0, 40 * H, 52 * L, bodyMat, 0.12);
                addBox(72 * W, 16 * H, 4, 0, 56 * H, 24 * L, accMat, -0.45);
            } else if (spec.bodyStyle === 'voxel') {
                addBox(78 * W, 22 * H, 160 * L, 0, 30 * H, -4 * L, bodyMat);
                addBox(64 * W * T, 16 * H, 54 * L, 0, 36 * H, 54 * L, bodyMat);
                addBox(30 * W * T, 18 * H, 56 * L, 0, 37 * H, 54 * L, secMat);
                for (const s of [1, -1]) {
                    addBox(16 * W, 16 * H, 88 * L, s * 44 * W, 29 * H, -8 * L, bodyMat);
                    addBox(12 * W, 10 * H, 42 * L, s * 44 * W, 38 * H, -10 * L, accMat);
                }
            } else if (spec.bodyStyle === 'hover') {
                addBox(92 * W, 18 * H, 170 * L, 0, 30 * H, -4 * L, bodyMat);
                addBox(60 * W * T, 14 * H, 60 * L, 0, 34 * H, 62 * L, secMat, 0.1);
                for (const [hx, hz] of [
                    [spec.frontX, spec.frontZ],
                    [-spec.frontX, spec.frontZ],
                    [spec.rearX, spec.rearZ],
                    [-spec.rearX, spec.rearZ],
                ]) {
                    const ringGeo = new THREE.TorusGeometry(18, 3.2, 8, 18);
                    ringGeo.rotateX(Math.PI / 2);
                    this.disposableGeos.push(ringGeo);
                    const ring = new THREE.Mesh(ringGeo, accMat);
                    ring.position.set(hx, 15, hz);
                    this.chassisGroup.add(ring);
                    this.hoverRings.push(ring);
                }
            } else {
                addBox(64 * W * T, 18 * H, 66 * L, 0, 29 * H, 62 * L, bodyMat, 0.22);
                addBox(86 * W, 24 * H, 118 * L, 0, 32 * H, -18 * L, bodyMat);
                addBox(20 * W, 25 * H, 122 * L, 0, 33 * H, -18 * L, accMat);
            }

            // Suspension wishbones
            for (const s of [1, -1]) {
                addBox(Math.max(12, spec.frontX - 24), 4, 7, s * (spec.frontX * 0.55), spec.frontY, spec.frontZ, chromeMat);
                addBox(Math.max(12, spec.rearX - 24), 4, 8, s * (spec.rearX * 0.55), spec.rearY, spec.rearZ, chromeMat);
            }
        }

        // Extra user-added textured parts on kart/bike
        if (spec.extraParts && spec.extraParts.length > 0) {
            for (const part of spec.extraParts) {
                this.chassisGroup.add(
                    buildShapePartMesh(
                        part,
                        spec.secondaryColor,
                        spec.accentColor,
                        this.disposableGeos,
                        this.disposableMats,
                    ),
                );
            }
        }

        // Seat & Seatback
        addBox(this.isBike ? 22 * W : 38 * W, 8, 38, 0, spec.seatY, -18, darkMat);
        if (!this.isBike) {
            addBox(38 * W, 42, 8, 0, spec.seatY + 20, -38, darkMat, -0.2);
        }

        // Steering wheel (Kart) or Handlebars (Bike)
        this.steerWheelMesh = new THREE.Group();
        if (this.isBike) {
            this.steerWheelMesh.position.set(0, spec.seatY + 26, 36);
            const bar = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 52, 8).rotateZ(Math.PI / 2), chromeMat);
            this.steerWheelMesh.add(bar);
            for (const s of [1, -1]) {
                const grip = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 13, 8).rotateZ(Math.PI / 2), darkMat);
                grip.position.x = s * 22;
                this.steerWheelMesh.add(grip);
            }
        } else {
            this.steerWheelMesh.position.set(0, spec.seatY + 24, 18);
            this.steerWheelMesh.rotation.x = 0.72;
            const rimRing = new THREE.Mesh(new THREE.TorusGeometry(11, 2.1, 8, 18), darkMat);
            const colCyl = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.5, 24, 8), chromeMat);
            colCyl.rotation.x = Math.PI / 2;
            colCyl.position.z = -12;
            this.steerWheelMesh.add(rimRing, colCyl);
        }
        this.chassisGroup.add(this.steerWheelMesh);

        // Wing / Spoiler
        if (spec.wingStyle !== 'none' && bodyMode !== 'model3d') {
            const wingY = spec.bodyStyle === 'monster' ? 88 * H : 76 * H;
            const wingZ = -92 * L;
            const wingW = this.isBike ? 48 * W : 104 * W;
            for (const s of [1, -1]) {
                addBox(3.5, 36 * H, 14, s * (this.isBike ? 10 : 24) * W, wingY - 18 * H, wingZ + 4, darkMat, 0.15);
            }
            if (spec.wingStyle === 'dual') {
                addBox(wingW, 4, 20, 0, wingY, wingZ, bodyMat, 0.18);
                addBox(wingW * 0.92, 4, 14, 0, wingY + 12, wingZ - 4, accMat, 0.22);
            } else if (spec.wingStyle === 'voxel') {
                addBox(wingW, 7, 24, 0, wingY, wingZ, accMat);
                for (const s of [1, -1]) addBox(6, 20, 28, s * (wingW * 0.5), wingY + 4, wingZ, secMat);
            } else {
                addBox(wingW, 5, 24, 0, wingY, wingZ, bodyMat, 0.18);
                for (const s of [1, -1]) addBox(3, 18, 28, s * (wingW * 0.5), wingY, wingZ, accMat, 0.18);
            }
        }

        // Exhaust
        let exY = this.isBike ? 48 : 30;
        const exZ = -114 * L;
        if (spec.exhaustStyle === 'center') {
            addBox(14, 10, 26, 0, exY, -100 * L, chromeMat);
        } else if (spec.exhaustStyle === 'quad') {
            for (const s of [1, -1]) {
                addBox(7, 7, 24, s * 14, exY, -100 * L, chromeMat);
                addBox(7, 7, 24, s * 24, exY, -100 * L, chromeMat);
            }
        } else if (spec.exhaustStyle === 'side') {
            for (const s of [1, -1]) addBox(8, 8, 36, s * (this.isBike ? 16 : 46) * W, exY - 4, -54 * L, chromeMat);
        } else {
            for (const s of [1, -1]) addBox(9, 9, 28, s * (this.isBike ? 12 : 15), exY, -100 * L, chromeMat);
        }
        this.exhaust = new THREE.Vector3(0, exY + this.groundY, exZ);

        // Brake lights
        for (const s of [1, -1]) {
            addBox(this.isBike ? 8 : 14, 6, 4, s * (this.isBike ? 5 : 28) * W, this.isBike ? 56 : 28, -98 * L, tailMat);
        }

        // 64x64 Minecraft Driver Rig
        this.mcDriver = createDriverRig(driverOpts, 2.75);
        this.mcDriver.root.position.set(0, spec.seatY + 6, -18);
        this.chassisGroup.add(this.mcDriver.root);

        // Build Custom Wheels (4 for Kart, 2 centered for Bike)
        if (this.isBike) {
            const fw = buildCustomWheelMesh(
                spec.wheelStyle,
                spec.frontRadius,
                spec.frontWidth,
                tireMat,
                rimMat,
                accMat,
                1,
                spec,
                this.disposableGeos,
                this.disposableMats,
            );
            const rw = buildCustomWheelMesh(
                spec.wheelStyle,
                spec.rearRadius,
                spec.rearWidth,
                tireMat,
                rimMat,
                accMat,
                -1,
                spec,
                this.disposableGeos,
                this.disposableMats,
            );
            fw.position.set(0, spec.frontY + this.groundY, spec.frontZ);
            rw.position.set(0, spec.rearY + this.groundY, spec.rearZ);
            this.wheels.push(fw, rw);
        } else {
            const fl = buildCustomWheelMesh(
                spec.wheelStyle,
                spec.frontRadius,
                spec.frontWidth,
                tireMat,
                rimMat,
                accMat,
                1,
                spec,
                this.disposableGeos,
                this.disposableMats,
            );
            const fr = buildCustomWheelMesh(
                spec.wheelStyle,
                spec.frontRadius,
                spec.frontWidth,
                tireMat,
                rimMat,
                accMat,
                -1,
                spec,
                this.disposableGeos,
                this.disposableMats,
            );
            const rl = buildCustomWheelMesh(
                spec.wheelStyle,
                spec.rearRadius,
                spec.rearWidth,
                tireMat,
                rimMat,
                accMat,
                1,
                spec,
                this.disposableGeos,
                this.disposableMats,
            );
            const rr = buildCustomWheelMesh(
                spec.wheelStyle,
                spec.rearRadius,
                spec.rearWidth,
                tireMat,
                rimMat,
                accMat,
                -1,
                spec,
                this.disposableGeos,
                this.disposableMats,
            );

            fl.position.set(spec.frontX, spec.frontY + this.groundY, spec.frontZ);
            fr.position.set(-spec.frontX, spec.frontY + this.groundY, spec.frontZ);
            rl.position.set(spec.rearX, spec.rearY + this.groundY, spec.rearZ);
            rr.position.set(-spec.rearX, spec.rearY + this.groundY, spec.rearZ);
            this.wheels.push(fl, fr, rl, rr);
        }
    }

    placeWheels(centers: readonly THREE.Vector3[]): void {
        if (this.isBike) {
            const [f, r] = centers;
            if (f && this.wheels[0]) {
                this.wheels[0].position.set(0, f.y + (this.spec.frontY - 28), this.frontBase.z);
            }
            if (r && this.wheels[1]) {
                this.wheels[1].position.set(0, r.y + (this.spec.rearY - 30), this.rearBase.z);
            }
            return;
        }
        const [fl, fr, rl, rr] = centers;
        if (fl && this.wheels[0]) {
            this.wheels[0].position.set(this.frontBase.x, fl.y + (this.spec.frontY - 22), this.frontBase.z);
        }
        if (fr && this.wheels[1]) {
            this.wheels[1].position.set(-this.frontBase.x, fr.y + (this.spec.frontY - 22), this.frontBase.z);
        }
        if (rl && this.wheels[2]) {
            this.wheels[2].position.set(this.rearBase.x, rl.y + (this.spec.rearY - 28), this.rearBase.z);
        }
        if (rr && this.wheels[3]) {
            this.wheels[3].position.set(-this.rearBase.x, rr.y + (this.spec.rearY - 28), this.rearBase.z);
        }
    }

    setSkin(dataUrl?: string): void {
        this.mcDriver.setSkin?.(dataUrl);
    }

    update(s: VehicleState): void {
        const t = s.timeSec;
        const first = Number.isNaN(this.lastT) || t - this.lastT > 0.25 || t < this.lastT;
        const dt = first ? 0 : t - this.lastT;
        this.lastT = t;

        const omegaF = Math.max(-27, Math.min(27, (s.speed * 60) / Math.max(10, this.frontR)));
        const omegaR = Math.max(-27, Math.min(27, (s.speed * 60) / Math.max(10, this.rearR)));
        this.spinFront = (this.spinFront + omegaF * dt) % (Math.PI * 2);
        this.spinRear = (this.spinRear + omegaR * dt) % (Math.PI * 2);

        if (this.isBike) {
            if (this.wheels[0]) {
                this.wheels[0].rotation.x = this.spinFront;
                this.wheels[0].rotation.y = -s.steer * 0.45;
            }
            if (this.wheels[1]) {
                this.wheels[1].rotation.x = this.spinRear;
                this.wheels[1].rotation.y = 0;
            }
            this.steerWheelMesh.rotation.y = -s.steer * 0.45;
        } else {
            this.wheels.forEach((w, i) => {
                w.rotation.x = i < 2 ? this.spinFront : this.spinRear;
                w.rotation.y = i < 2 ? -s.steer * 0.42 : 0;
            });
            this.steerWheelMesh.rotation.z = -s.steer * 1.3 - Math.sign(s.drifting) * 0.35;
        }

        const speedFactor = Math.min(1, Math.abs(s.speed) / 60);
        const roll = this.isBike
            ? -(s.steer * 0.16 + Math.sign(s.drifting) * 0.22) * speedFactor
            : -(s.steer * 0.025 + Math.sign(s.drifting) * 0.035) * speedFactor;
        const pitch = this.isBike && s.wheelie ? -0.18 : s.boosting ? -0.028 : s.braking ? 0.022 : 0;
        this.chassisGroup.rotation.set(pitch, 0, roll);

        if (this.hoverRings.length > 0) {
            const pulse = 0.9 + Math.sin(t * 14) * 0.1;
            for (const r of this.hoverRings) r.scale.set(pulse, 1, pulse);
        }

        this.mcDriver.pose({
            timeSec: t,
            steer: s.steer,
            drifting: s.drifting,
            boosting: s.boosting,
            airborne: s.airborne,
            trick: s.trick,
            trickT: s.trickT ?? -1,
            mode: this.isBike ? 'bike' : 'kart',
        });
    }

    dispose(): void {
        this.mcDriver.dispose();
        for (const g of this.disposableGeos) g.dispose();
        for (const m of this.disposableMats) m.dispose();
        this.wheels.forEach((w) => {
            w.traverse((obj) => {
                if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
            });
        });
    }
}

export function buildCustomKart(spec: CustomKartSpec, driverOpts?: DriverRenderOptions | string): CustomKartModel {
    return new CustomKartModel(spec, driverOpts);
}
