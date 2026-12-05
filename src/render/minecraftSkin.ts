import * as THREE from 'three';
import { BUILTIN_MINECRAFT_SKINS } from '../engine/customContent';

const texCache = new Map<string, THREE.Texture>();

function createFallbackCanvas(size = 128): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const s = size / 64;
    ctx.fillStyle = '#cfa17d';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(16 * s, 16 * s, 40 * s, 16 * s);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(9 * s, 11 * s, 2 * s, 2 * s);
    ctx.fillRect(13 * s, 11 * s, 2 * s, 2 * s);
    return c;
}

/**
 * Loads any Minecraft skin texture (64x64, 64x32 legacy, 128x128 HD, or 128x64 HD)
 * onto a CanvasTexture using crisp NearestFilter pixelation while preserving 128x128 HD detail.
 */
export function getMinecraftSkinTexture(dataUrl?: string): THREE.Texture {
    const key = dataUrl || BUILTIN_MINECRAFT_SKINS[0]?.dataUrl || 'fallback';
    const cached = texCache.get(key);
    if (cached) return cached;

    const canvas = createFallbackCanvas(128);
    const tex = new THREE.CanvasTexture(canvas);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;

    if (key !== 'fallback' && key.length > 0) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            const w = img.naturalWidth || img.width || 64;
            const h = img.naturalHeight || img.height || 64;
            const targetSize = w >= 256 ? 256 : 128;
            if (canvas.width !== targetSize || canvas.height !== targetSize) {
                canvas.width = targetSize;
                canvas.height = targetSize;
            }
            const ctx = canvas.getContext('2d')!;
            ctx.clearRect(0, 0, targetSize, targetSize);
            ctx.imageSmoothingEnabled = false;
            if (w >= 64 && h === w / 2) {
                // Legacy 2:1 skin format (64x32 or 128x64): draw top half and mirror limbs to bottom half
                const s = targetSize / 64;
                ctx.drawImage(img, 0, 0, w, h, 0, 0, targetSize, targetSize / 2);
                ctx.drawImage(img, 0, 16 * (w / 64), 16 * (w / 64), 16 * (w / 64), 16 * s, 48 * s, 16 * s, 16 * s);
                ctx.drawImage(img, 40 * (w / 64), 16 * (w / 64), 16 * (w / 64), 16 * (w / 64), 32 * s, 48 * s, 16 * s, 16 * s);
            } else {
                ctx.drawImage(img, 0, 0, targetSize, targetSize);
            }
            tex.needsUpdate = true;
        };
        img.src = key;
    }

    texCache.set(key, tex);
    return tex;
}

/**
 * Applies exact 64x64 Minecraft UV coordinates for a cuboid of pixel dims [w, h, d]
 * anchored at top-left pixel (ox, oy) in the 64x64 texture atlas.
 */
function setMinecraftBoxUVs(geo: THREE.BoxGeometry, ox: number, oy: number, w: number, h: number, d: number): THREE.BoxGeometry {
    const uvAttr = geo.getAttribute('uv') as THREE.BufferAttribute;
    const texW = 64;
    const texH = 64;

    const rect = (px: number, py: number, rw: number, rh: number): [number, number, number, number] => {
        const u0 = (px + 0.01) / texW;
        const u1 = (px + rw - 0.01) / texW;
        const v1 = 1 - (py + 0.01) / texH;
        const v0 = 1 - (py + rh - 0.01) / texH;
        return [u0, v0, u1, v1];
    };

    // Three.js BoxGeometry face order:
    // 0: +X (char's left), 1: -X (char's right), 2: +Y (top), 3: -Y (bottom), 4: +Z (front), 5: -Z (back)
    const faces: [number, number, number, number][] = [
        rect(ox + d + w, oy + d, d, h),         // +X Left side
        rect(ox, oy + d, d, h),                 // -X Right side
        rect(ox + d, oy, w, d),                 // +Y Top
        rect(ox + d + w, oy, w, d),             // -Y Bottom
        rect(ox + d, oy + d, w, h),             // +Z Front
        rect(ox + d + w + d, oy + d, w, h),     // -Z Back
    ];

    for (let f = 0; f < 6; f++) {
        const [u0, v0, u1, v1] = faces[f]!;
        const base = f * 4;
        // Standard BoxGeometry vertex order per face: TL(0), TR(1), BL(2), BR(3)
        uvAttr.setXY(base + 0, u0, v1);
        uvAttr.setXY(base + 1, u1, v1);
        uvAttr.setXY(base + 2, u0, v0);
        uvAttr.setXY(base + 3, u1, v0);
    }
    uvAttr.needsUpdate = true;
    return geo;
}

function makeMcBox(
    scale: number,
    wPx: number,
    hPx: number,
    dPx: number,
    ox: number,
    oy: number,
    mat: THREE.Material,
    inflate = 0,
): THREE.Mesh {
    const geo = new THREE.BoxGeometry(wPx * scale + inflate, hPx * scale + inflate, dPx * scale + inflate);
    setMinecraftBoxUVs(geo, ox, oy, wPx, hPx, dPx);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    return mesh;
}

export interface MinecraftDriverPose {
    timeSec: number;
    steer: number;
    drifting: number;
    boosting: boolean;
    airborne: boolean;
    trick: number;
    trickT: number;
    mode: 'kart' | 'bike';
}

export class MinecraftDriverRig {
    readonly root = new THREE.Group();
    private readonly hipPivot = new THREE.Group();
    private readonly torsoPivot = new THREE.Group();
    private readonly headPivot = new THREE.Group();
    private readonly armLPivot = new THREE.Group();
    private readonly armRPivot = new THREE.Group();
    private readonly legLPivot = new THREE.Group();
    private readonly legRPivot = new THREE.Group();

    private readonly baseMat: THREE.MeshStandardMaterial;
    private readonly overlayMat: THREE.MeshStandardMaterial;
    private readonly pxScale: number;

    constructor(skinDataUrl?: string, pxScale = 3.1) {
        this.pxScale = pxScale;
        const tex = getMinecraftSkinTexture(skinDataUrl);

        this.baseMat = new THREE.MeshStandardMaterial({
            map: tex,
            roughness: 0.78,
            metalness: 0.05,
        });
        this.overlayMat = new THREE.MeshStandardMaterial({
            map: tex,
            transparent: true,
            alphaTest: 0.35,
            roughness: 0.72,
            metalness: 0.08,
            depthWrite: true,
            side: THREE.DoubleSide,
        });

        const s = this.pxScale;
        this.root.add(this.hipPivot);
        this.hipPivot.add(this.torsoPivot);

        // Torso (8 x 12 x 4 px), pivot at waist (y=0 -> top=12*s)
        const torsoMesh = makeMcBox(s, 8, 12, 4, 16, 16, this.baseMat);
        torsoMesh.position.y = 6 * s;
        this.torsoPivot.add(torsoMesh);

        const jacketMesh = makeMcBox(s, 8, 12, 4, 16, 32, this.overlayMat, 1.4);
        jacketMesh.position.y = 6 * s;
        this.torsoPivot.add(jacketMesh);

        // Head (8 x 8 x 8 px), pivot at neck (y = 12*s)
        this.headPivot.position.set(0, 12 * s, 0);
        this.torsoPivot.add(this.headPivot);

        const headMesh = makeMcBox(s, 8, 8, 8, 0, 0, this.baseMat);
        headMesh.position.y = 4 * s;
        this.headPivot.add(headMesh);

        const hatMesh = makeMcBox(s, 8, 8, 8, 32, 0, this.overlayMat, 2.2);
        hatMesh.position.y = 4 * s;
        this.headPivot.add(hatMesh);

        // Left Arm (+X, 4 x 12 x 4 px), pivot at shoulder (x = +6*s, y = 10.5*s)
        this.armLPivot.position.set(6 * s, 10.5 * s, 0);
        this.torsoPivot.add(this.armLPivot);
        const armLMesh = makeMcBox(s, 4, 12, 4, 32, 48, this.baseMat);
        armLMesh.position.y = -4.5 * s;
        this.armLPivot.add(armLMesh);
        const sleeveL = makeMcBox(s, 4, 12, 4, 48, 48, this.overlayMat, 1.2);
        sleeveL.position.y = -4.5 * s;
        this.armLPivot.add(sleeveL);

        // Right Arm (-X, 4 x 12 x 4 px), pivot at shoulder (x = -6*s, y = 10.5*s)
        this.armRPivot.position.set(-6 * s, 10.5 * s, 0);
        this.torsoPivot.add(this.armRPivot);
        const armRMesh = makeMcBox(s, 4, 12, 4, 40, 16, this.baseMat);
        armRMesh.position.y = -4.5 * s;
        this.armRPivot.add(armRMesh);
        const sleeveR = makeMcBox(s, 4, 12, 4, 40, 32, this.overlayMat, 1.2);
        sleeveR.position.y = -4.5 * s;
        this.armRPivot.add(sleeveR);

        // Left Leg (+X, 4 x 12 x 4 px), pivot at hip
        this.legLPivot.position.set(2 * s, 0, 0);
        this.hipPivot.add(this.legLPivot);
        const legLMesh = makeMcBox(s, 4, 12, 4, 16, 48, this.baseMat);
        legLMesh.position.y = -5.5 * s;
        this.legLPivot.add(legLMesh);
        const pantL = makeMcBox(s, 4, 12, 4, 0, 48, this.overlayMat, 1.1);
        pantL.position.y = -5.5 * s;
        this.legLPivot.add(pantL);

        // Right Leg (-X, 4 x 12 x 4 px), pivot at hip
        this.legRPivot.position.set(-2 * s, 0, 0);
        this.hipPivot.add(this.legRPivot);
        const legRMesh = makeMcBox(s, 4, 12, 4, 0, 16, this.baseMat);
        legRMesh.position.y = -5.5 * s;
        this.legRPivot.add(legRMesh);
        const pantR = makeMcBox(s, 4, 12, 4, 0, 32, this.overlayMat, 1.1);
        pantR.position.y = -5.5 * s;
        this.legRPivot.add(pantR);
    }

    setSkin(dataUrl?: string): void {
        const tex = getMinecraftSkinTexture(dataUrl);
        this.baseMat.map = tex;
        this.overlayMat.map = tex;
        this.baseMat.needsUpdate = true;
        this.overlayMat.needsUpdate = true;
    }

    pose(p: MinecraftDriverPose): void {
        const st = Math.max(-1, Math.min(1, p.steer));
        const dr = Math.sign(p.drifting);
        const trickActive = p.trick >= 0 && p.airborne;
        const boost = p.boosting ? 1 : 0;
        const idleBob = Math.sin(p.timeSec * 3.5) * 0.02;

        // Seated pitch & lean into turns
        const basePitch = p.mode === 'bike' ? 0.34 : 0.08;
        this.torsoPivot.rotation.set(
            basePitch + boost * (p.mode === 'bike' ? 0.28 : -0.16) + idleBob,
            -st * 0.08,
            -(st * 0.16 + dr * 0.22),
        );
        this.headPivot.rotation.set(
            (p.mode === 'bike' ? -0.18 : 0.04) - boost * 0.1,
            -st * 0.38 - dr * 0.25,
            -(st * 0.08 + dr * 0.1),
        );

        // Seated legs forward
        if (p.mode === 'bike') {
            const insideDab = dr !== 0 ? 1 : 0;
            this.legLPivot.rotation.set(-0.75 + (dr < 0 ? 0.35 : 0), 0.18, dr < 0 ? 0.45 * insideDab : 0.12);
            this.legRPivot.rotation.set(-0.75 + (dr > 0 ? 0.35 : 0), -0.18, dr > 0 ? -0.45 * insideDab : -0.12);
        } else {
            this.legLPivot.rotation.set(-1.38, 0.14, 0.1);
            this.legRPivot.rotation.set(-1.38, -0.14, -0.1);
        }

        // Arms reaching for wheel / handlebars or cheering on tricks!
        if (trickActive) {
            const wave = Math.sin(p.timeSec * 14) * 0.25;
            this.armLPivot.rotation.set(-2.6 + wave, 0.15, 0.4);
            this.armRPivot.rotation.set(-2.6 - wave, -0.15, -0.4);
        } else {
            const reach = p.mode === 'bike' ? -1.18 : -1.08;
            const turnOffset = st * 0.28 + dr * 0.12;
            this.armLPivot.rotation.set(reach + turnOffset, 0.12, -0.08);
            this.armRPivot.rotation.set(reach - turnOffset, -0.12, 0.08);
        }
    }

    dispose(): void {
        this.root.traverse((obj) => {
            if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
        });
        this.baseMat.dispose();
        this.overlayMat.dispose();
    }
}
