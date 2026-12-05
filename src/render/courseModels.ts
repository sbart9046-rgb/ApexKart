import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import type {
    BuiltinCourseModelId,
    CourseModelPlacement,
    CustomCourseModelAsset,
} from '../engine/customContent';

const gltfLoader = new GLTFLoader();
const objLoader = new OBJLoader();
const parsedAssetCache = new Map<string, Promise<THREE.Group>>();

function base64ToArrayBuffer(b64: string): ArrayBuffer {
    const clean = b64.includes(',') ? b64.slice(b64.indexOf(',') + 1) : b64;
    const bin = atob(clean);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
}

function normalizeImportedGroup(raw: THREE.Object3D): THREE.Group {
    const root = new THREE.Group();
    root.add(raw);
    raw.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(raw);
    if (!box.isEmpty()) {
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const normScale = 760 / maxDim;
        raw.scale.multiplyScalar(normScale);
        raw.position.set(
            -center.x * normScale,
            -box.min.y * normScale,
            -center.z * normScale,
        );
    }

    root.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            mesh.castShadow = true;
            mesh.receiveShadow = true;
        }
    });
    return root;
}

export function loadCustomModelAssetTemplate(asset: CustomCourseModelAsset): Promise<THREE.Group> {
    const cacheKey = `${asset.id}:${asset.format}:${asset.data.length}`;
    const existing = parsedAssetCache.get(cacheKey);
    if (existing) return existing;

    const promise = (async (): Promise<THREE.Group> => {
        if (asset.format === 'obj') {
            const parsed = objLoader.parse(asset.data);
            parsed.traverse((c) => {
                if ((c as THREE.Mesh).isMesh && !(c as THREE.Mesh).material) {
                    (c as THREE.Mesh).material = new THREE.MeshStandardMaterial({
                        color: 0xd1d5db,
                        roughness: 0.65,
                        metalness: 0.15,
                    });
                }
            });
            return normalizeImportedGroup(parsed);
        }

        const input: ArrayBuffer | string =
            asset.format === 'glb' ? base64ToArrayBuffer(asset.data) : asset.data;
        const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
            gltfLoader.parse(input, '', resolve as (gltf: unknown) => void, reject);
        });
        return normalizeImportedGroup(gltf.scene);
    })();

    parsedAssetCache.set(cacheKey, promise);
    return promise;
}

function makeMat(
    color: number | string,
    roughness: number,
    metalness: number,
    emissive?: number | string,
    emissiveIntensity = 0,
): THREE.MeshStandardMaterial {
    return new THREE.MeshStandardMaterial({
        color: new THREE.Color(color),
        roughness,
        metalness,
        ...(emissive !== undefined ? { emissive: new THREE.Color(emissive), emissiveIntensity } : {}),
    });
}

function enableShadows(group: THREE.Object3D): void {
    group.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
        }
    });
}

/**
 * Composite 3–12 part procedural PBR 3D course models, grounded bottom-center at y = 0.
 * Sized to sf-kart engine units (road width ~2600, kart length ~120).
 */
export function buildBuiltinCourseModel(
    id: BuiltinCourseModelId | string,
    accentHex = '#f59e0b',
    tintHex?: string,
): THREE.Group {
    const group = new THREE.Group();
    const accent = tintHex || accentHex;

    switch (id) {
        case 'arch_gate': {
            const steelMat = makeMat(0x27272a, 0.35, 0.8);
            const footingMat = makeMat(0x52525b, 0.85, 0.1);
            const signMat = makeMat(0x111827, 0.45, 0.25);
            const glowMat = makeMat(accent, 0.25, 0.3, accent, 0.85);

            for (const side of [-1, 1]) {
                const foot = new THREE.Mesh(new THREE.BoxGeometry(240, 120, 280), footingMat);
                foot.position.set(side * 1450, 60, 0);
                group.add(foot);

                const pillar = new THREE.Mesh(new THREE.CylinderGeometry(70, 90, 1180, 10), steelMat);
                pillar.position.set(side * 1450, 650, 0);
                group.add(pillar);

                const collar = new THREE.Mesh(new THREE.BoxGeometry(190, 90, 190), glowMat);
                collar.position.set(side * 1450, 980, 0);
                group.add(collar);
            }

            const topBeam = new THREE.Mesh(new THREE.BoxGeometry(3120, 220, 180), steelMat);
            topBeam.position.set(0, 1220, 0);
            group.add(topBeam);

            const board = new THREE.Mesh(new THREE.BoxGeometry(2300, 260, 220), signMat);
            board.position.set(0, 1240, 0);
            group.add(board);

            const trimTop = new THREE.Mesh(new THREE.BoxGeometry(2360, 44, 240), glowMat);
            trimTop.position.set(0, 1380, 0);
            group.add(trimTop);

            const trimBot = new THREE.Mesh(new THREE.BoxGeometry(2360, 44, 240), glowMat);
            trimBot.position.set(0, 1100, 0);
            group.add(trimBot);
            break;
        }

        case 'grandstand': {
            const concreteMat = makeMat(0x475569, 0.88, 0.08);
            const roofMat = makeMat(0x1e293b, 0.35, 0.72);
            const accentMat = makeMat(accent, 0.32, 0.35);
            const crowdColors = [0xef4444, 0x38bdf8, 0xfacc15, 0x22c55e];

            // Stepped tiers (5 rows)
            for (let r = 0; r < 5; r++) {
                const tier = new THREE.Mesh(new THREE.BoxGeometry(2100, 120, 220), concreteMat);
                tier.position.set(0, 60 + r * 115, -320 + r * 175);
                group.add(tier);

                const crowd = new THREE.Mesh(
                    new THREE.BoxGeometry(1960, 56, 90),
                    makeMat(crowdColors[r % crowdColors.length]!, 0.78, 0.05),
                );
                crowd.position.set(0, 145 + r * 115, -320 + r * 175);
                group.add(crowd);
            }

            // Steel rear columns & angled canopy roof
            for (const x of [-950, 0, 950]) {
                const strut = new THREE.Mesh(new THREE.BoxGeometry(90, 950, 110), roofMat);
                strut.position.set(x, 475, 420);
                group.add(strut);
            }

            const roof = new THREE.Mesh(new THREE.BoxGeometry(2240, 60, 1080), roofMat);
            roof.position.set(0, 970, -20);
            roof.rotation.x = 0.14;
            group.add(roof);

            const fascia = new THREE.Mesh(new THREE.BoxGeometry(2250, 85, 65), accentMat);
            fascia.position.set(0, 900, -550);
            group.add(fascia);
            break;
        }

        case 'pine_tree': {
            const barkMat = makeMat(0x5c3a21, 0.92, 0.02);
            const leafMat1 = makeMat(tintHex || '#166534', 0.85, 0.03);
            const leafMat2 = makeMat(tintHex || '#15803d', 0.82, 0.03);
            const stoneMat = makeMat(0x64748b, 0.9, 0.05);

            // Base boulders
            const rock1 = new THREE.Mesh(new THREE.DodecahedronGeometry(120, 0), stoneMat);
            rock1.position.set(-90, 65, 60);
            rock1.scale.set(1.2, 0.7, 1.0);
            group.add(rock1);

            const rock2 = new THREE.Mesh(new THREE.DodecahedronGeometry(95, 0), stoneMat);
            rock2.position.set(85, 50, -50);
            group.add(rock2);

            // Trunk + 3 foliage cones
            const trunk = new THREE.Mesh(new THREE.CylinderGeometry(58, 92, 340, 8), barkMat);
            trunk.position.y = 170;
            group.add(trunk);

            const tier1 = new THREE.Mesh(new THREE.ConeGeometry(340, 420, 8), leafMat1);
            tier1.position.y = 430;
            group.add(tier1);

            const tier2 = new THREE.Mesh(new THREE.ConeGeometry(265, 360, 8), leafMat2);
            tier2.position.y = 670;
            group.add(tier2);

            const tier3 = new THREE.Mesh(new THREE.ConeGeometry(180, 290, 8), leafMat1);
            tier3.position.y = 880;
            group.add(tier3);
            break;
        }

        case 'palm_tree': {
            const trunkMat = makeMat(0x92400e, 0.88, 0.03);
            const frondMat = makeMat(tintHex || '#22c55e', 0.75, 0.05);
            const cocoMat = makeMat(0x451a03, 0.82, 0.05);

            // Segmented curved trunk
            for (let i = 0; i < 6; i++) {
                const seg = new THREE.Mesh(new THREE.CylinderGeometry(52 - i * 4, 62 - i * 4, 155, 7), trunkMat);
                seg.position.set(i * 22, 75 + i * 145, 0);
                seg.rotation.z = -0.07;
                group.add(seg);
            }

            const crownPos = new THREE.Vector3(120, 940, 0);
            for (let c = 0; c < 3; c++) {
                const coco = new THREE.Mesh(new THREE.SphereGeometry(42, 8, 8), cocoMat);
                const ang = (c * Math.PI * 2) / 3;
                coco.position.set(crownPos.x + Math.cos(ang) * 48, crownPos.y - 30, crownPos.z + Math.sin(ang) * 48);
                group.add(coco);
            }

            for (let f = 0; f < 6; f++) {
                const ang = (f * Math.PI * 2) / 6;
                const frondHolder = new THREE.Group();
                frondHolder.position.copy(crownPos);
                frondHolder.rotation.y = ang;
                const blade = new THREE.Mesh(new THREE.BoxGeometry(360, 26, 110), frondMat);
                blade.position.set(175, 10, 0);
                blade.rotation.z = -0.26;
                frondHolder.add(blade);
                group.add(frondHolder);
            }
            break;
        }

        case 'mushroom_tower': {
            const stemMat = makeMat(0xfef3c7, 0.78, 0.05);
            const capMat = makeMat(tintHex || '#ef4444', 0.5, 0.12);
            const spotMat = makeMat(0xffffff, 0.6, 0.05);
            const grassMat = makeMat(0x4d7c0f, 0.92, 0.02);

            const mound = new THREE.Mesh(new THREE.CylinderGeometry(280, 340, 70, 12), grassMat);
            mound.position.y = 35;
            group.add(mound);

            const stem = new THREE.Mesh(new THREE.CylinderGeometry(165, 225, 540, 12), stemMat);
            stem.position.y = 310;
            group.add(stem);

            const gill = new THREE.Mesh(new THREE.CylinderGeometry(420, 175, 95, 14), stemMat);
            gill.position.y = 585;
            group.add(gill);

            const cap = new THREE.Mesh(new THREE.SphereGeometry(450, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), capMat);
            cap.position.y = 600;
            group.add(cap);

            for (let s = 0; s < 5; s++) {
                const ang = (s * Math.PI * 2) / 5;
                const spot = new THREE.Mesh(new THREE.CylinderGeometry(72, 72, 26, 10), spotMat);
                spot.position.set(Math.cos(ang) * 265, 840, Math.sin(ang) * 265);
                spot.rotation.z = -Math.cos(ang) * 0.58;
                spot.rotation.x = Math.sin(ang) * 0.58;
                group.add(spot);
            }
            break;
        }

        case 'crystal_obelisk': {
            const rockMat = makeMat(0x334155, 0.88, 0.12);
            const crystalMat = makeMat(accent, 0.18, 0.65, accent, 0.55);
            const trimMat = makeMat(0xe2e8f0, 0.25, 0.85);

            const base = new THREE.Mesh(new THREE.CylinderGeometry(270, 340, 130, 7), rockMat);
            base.position.y = 65;
            group.add(base);

            const ring = new THREE.Mesh(new THREE.TorusGeometry(240, 22, 8, 12), trimMat);
            ring.rotation.x = Math.PI / 2;
            ring.position.y = 145;
            group.add(ring);

            const mainShard = new THREE.Mesh(new THREE.OctahedronGeometry(260, 0), crystalMat);
            mainShard.scale.set(0.75, 2.25, 0.75);
            mainShard.position.y = 680;
            group.add(mainShard);

            for (let i = 0; i < 3; i++) {
                const ang = (i * Math.PI * 2) / 3 + 0.4;
                const shard = new THREE.Mesh(new THREE.OctahedronGeometry(130, 0), crystalMat);
                shard.scale.set(0.65, 1.75, 0.65);
                shard.position.set(Math.cos(ang) * 190, 360, Math.sin(ang) * 190);
                shard.rotation.z = -Math.cos(ang) * 0.35;
                shard.rotation.x = Math.sin(ang) * 0.35;
                group.add(shard);
            }
            break;
        }

        case 'cyber_pylon': {
            const poleMat = makeMat(0x1f2937, 0.35, 0.82);
            const lampMat = makeMat(0xf8fafc, 0.2, 0.2, 0xfef08a, 1.1);
            const accentMat = makeMat(accent, 0.3, 0.7, accent, 0.4);

            const plinth = new THREE.Mesh(new THREE.BoxGeometry(280, 150, 280), makeMat(0x475569, 0.85, 0.15));
            plinth.position.y = 75;
            group.add(plinth);

            const mast = new THREE.Mesh(new THREE.CylinderGeometry(48, 82, 1320, 8), poleMat);
            mast.position.y = 810;
            group.add(mast);

            const crossArm = new THREE.Mesh(new THREE.BoxGeometry(620, 70, 90), accentMat);
            crossArm.position.y = 1440;
            group.add(crossArm);

            for (const x of [-210, 0, 210]) {
                const housing = new THREE.Mesh(new THREE.BoxGeometry(150, 120, 170), poleMat);
                housing.position.set(x, 1480, 75);
                housing.rotation.x = 0.38;
                group.add(housing);

                const face = new THREE.Mesh(new THREE.BoxGeometry(124, 92, 18), lampMat);
                face.position.set(x, 1450, 150);
                face.rotation.x = 0.38;
                group.add(face);
            }
            break;
        }

        case 'castle_turret':
        default: {
            const brickMat = makeMat(0x94a3b8, 0.88, 0.06);
            const darkStone = makeMat(0x475569, 0.9, 0.08);
            const roofMat = makeMat(tintHex || '#2563eb', 0.45, 0.2);
            const flagMat = makeMat(accent, 0.55, 0.05);

            const plinth = new THREE.Mesh(new THREE.BoxGeometry(580, 130, 580), darkStone);
            plinth.position.y = 65;
            group.add(plinth);

            const tower = new THREE.Mesh(new THREE.BoxGeometry(460, 820, 460), brickMat);
            tower.position.y = 540;
            group.add(tower);

            const parapet = new THREE.Mesh(new THREE.BoxGeometry(540, 120, 540), darkStone);
            parapet.position.y = 990;
            group.add(parapet);

            for (const sx of [-195, 195]) {
                for (const sz of [-195, 195]) {
                    const merlon = new THREE.Mesh(new THREE.BoxGeometry(110, 110, 110), brickMat);
                    merlon.position.set(sx, 1105, sz);
                    group.add(merlon);
                }
            }

            const spire = new THREE.Mesh(new THREE.ConeGeometry(280, 380, 4), roofMat);
            spire.rotation.y = Math.PI / 4;
            spire.position.y = 1230;
            group.add(spire);

            const pole = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 240, 6), darkStone);
            pole.position.y = 1520;
            group.add(pole);

            const banner = new THREE.Mesh(new THREE.BoxGeometry(180, 90, 16), flagMat);
            banner.position.set(95, 1580, 0);
            group.add(banner);
            break;
        }
    }

    enableShadows(group);
    return group;
}

export function applyPlacementTransform(obj: THREE.Object3D, p: CourseModelPlacement): void {
    obj.position.set(p.x, p.y, p.z);
    obj.rotation.set(0, THREE.MathUtils.degToRad(p.rotYDeg), 0);
    const s = Math.max(0.15, Math.min(8, p.scale || 1));
    obj.scale.setScalar(s);
}

/**
 * Populates `holder` synchronously with a built-in model OR loads & attaches the uploaded .glb/.gltf/.obj
 * asynchronously when `modelRef` starts with `asset:`.
 */
export function populateCourseModelGroup(
    holder: THREE.Group,
    placement: CourseModelPlacement,
    assets: CustomCourseModelAsset[] | undefined,
    accentHex: string,
    onAsyncReady?: () => void,
): void {
    holder.clear();
    applyPlacementTransform(holder, placement);

    if (placement.modelRef.startsWith('asset:')) {
        const assetId = placement.modelRef.slice(6);
        const asset = assets?.find((a) => a.id === assetId);
        if (asset) {
            // Light wireframe placeholder while parsing
            const placeholder = new THREE.Mesh(
                new THREE.BoxGeometry(360, 480, 360),
                new THREE.MeshBasicMaterial({ color: 0xf59e0b, wireframe: true }),
            );
            placeholder.position.y = 240;
            holder.add(placeholder);

            loadCustomModelAssetTemplate(asset)
                .then((tpl) => {
                    if (!holder.parent) return;
                    holder.remove(placeholder);
                    placeholder.geometry.dispose();
                    (placeholder.material as THREE.Material).dispose();
                    holder.add(tpl.clone(true));
                    onAsyncReady?.();
                })
                .catch(() => {
                    // Fallback to turret if malformed
                    if (!holder.parent) return;
                    holder.remove(placeholder);
                    holder.add(buildBuiltinCourseModel('castle_turret', accentHex, placement.tint));
                    onAsyncReady?.();
                });
            return;
        }
    }

    holder.add(buildBuiltinCourseModel(placement.modelRef, accentHex, placement.tint));
}

export function disposeObject3D(root: THREE.Object3D): void {
    root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) {
            mesh.geometry.dispose();
        }
        if (mesh.material) {
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const m of mats) {
                const std = m as THREE.MeshStandardMaterial;
                std.map?.dispose();
                m.dispose();
            }
        }
    });
}
