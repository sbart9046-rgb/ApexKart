import * as THREE from 'three';
import { readKclTriangles } from '../engine/kclMesh';
import type { Theme } from '../engine/course/types';
import type {
    CourseLayoutMode,
    CourseModelPlacement,
    CustomCourseModelAsset,
    RoadTexturePreset,
    WallTexturePreset,
} from '../engine/customContent';
import { disposeObject3D, populateCourseModelGroup } from './courseModels';
import {
    createAsphaltTexture,
    createBoostChevronTexture,
    createCheckeredTexture,
    createCurbTexture,
    createSnesBlockWallTexture,
} from './textures';

export interface CourseTextureOptions {
    layoutMode?: CourseLayoutMode;
    baseplatePhotoDataUrl?: string;
    baseplateSize?: number;
    skyboxPngDataUrl?: string;
    roadTexturePreset?: RoadTexturePreset;
    customRoadTextureDataUrl?: string;
    wallTexturePreset?: WallTexturePreset;
    customWallTextureDataUrl?: string;
    models?: CourseModelPlacement[];
    customModelAssets?: CustomCourseModelAsset[];
}

export interface CourseMeta {
    length?: number;
    start?: { pos: [number, number, number]; angleDeg?: number };
    checkpoints?: { left: [number, number]; right: [number, number]; key: number }[];
    respawns?: { pos: [number, number, number]; angleDeg?: number }[];
    centerline?: { pos: [number, number, number]; right?: [number, number, number] }[];
    [key: string]: unknown;
}

export class CourseMesh {
    readonly group = new THREE.Group();
    private boostMats: THREE.MeshStandardMaterial[] = [];
    private pickupBoxes: THREE.Group[] = [];
    private startGantry: THREE.Group | null = null;

    constructor(kclBytes: Uint8Array, meta: CourseMeta, theme: Theme, texOpts?: CourseTextureOptions) {
        this.group.name = 'course-mesh';
        const effectiveWallPreset =
            meta.wallStyle === 'snes_blocks' ? 'snes_blocks' : texOpts?.wallTexturePreset;
        this.buildGeometries(kclBytes, theme, {
            ...(texOpts ?? {}),
            wallTexturePreset: effectiveWallPreset as WallTexturePreset | undefined,
        });
        if (typeof meta.stadiumFloorColor === 'string' && meta.centerline && meta.centerline.length > 0) {
            this.buildStadiumInfield(meta.centerline, meta.stadiumFloorColor);
        }
        if (meta.start) {
            this.buildStartGantry(meta.start, theme);
        }
        if (meta.centerline && meta.centerline.length > 0) {
            this.buildTrackProps(meta, theme);
        }
        if (texOpts?.models && texOpts.models.length > 0) {
            this.buildPlacedModels(texOpts.models, texOpts.customModelAssets, theme);
        }
    }

    private buildStadiumInfield(
        centerline: NonNullable<CourseMeta['centerline']>,
        colorHex: string,
    ): void {
        let minX = Infinity;
        let maxX = -Infinity;
        let minZ = Infinity;
        let maxZ = -Infinity;
        let minY = Infinity;
        for (const pt of centerline) {
            if (pt.pos[0] < minX) minX = pt.pos[0];
            if (pt.pos[0] > maxX) maxX = pt.pos[0];
            if (pt.pos[1] < minY) minY = pt.pos[1];
            if (pt.pos[2] < minZ) minZ = pt.pos[2];
            if (pt.pos[2] > maxZ) maxZ = pt.pos[2];
        }
        const cx = (minX + maxX) * 0.5;
        const cz = (minZ + maxZ) * 0.5;
        const span = Math.max(maxX - minX, maxZ - minZ) + 6500;
        const geo = new THREE.PlaneGeometry(span, span);
        const mat = new THREE.MeshStandardMaterial({
            color: new THREE.Color(colorHex),
            roughness: 0.92,
            metalness: 0.04,
            polygonOffset: true,
            polygonOffsetFactor: 2,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(cx, minY - 14, cz);
        mesh.receiveShadow = true;
        this.group.add(mesh);
    }

    private buildPlacedModels(
        models: CourseModelPlacement[],
        assets: CustomCourseModelAsset[] | undefined,
        theme: Theme,
    ): void {
        for (const placement of models) {
            const holder = new THREE.Group();
            holder.name = `course-model-${placement.id}`;
            this.group.add(holder);
            populateCourseModelGroup(holder, placement, assets, theme.accent);
        }
    }

    private createCustomSurfaceTexture(preset: string, theme: Theme, isWall: boolean, dataUrl?: string): THREE.Texture {
        if (preset === 'custom' && dataUrl) {
            const c = document.createElement('canvas');
            c.width = 256;
            c.height = 256;
            const ctx = c.getContext('2d')!;
            ctx.fillStyle = isWall ? theme.wall : theme.road;
            ctx.fillRect(0, 0, 256, 256);
            const tex = new THREE.CanvasTexture(c);
            tex.wrapS = THREE.RepeatWrapping;
            tex.wrapT = THREE.RepeatWrapping;
            tex.repeat.set(6, 6);
            tex.colorSpace = THREE.SRGBColorSpace;
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => {
                ctx.drawImage(img, 0, 0, 256, 256);
                tex.needsUpdate = true;
            };
            img.src = dataUrl;
            return tex;
        }
        if (!isWall) {
            if (preset === 'rainbow') {
                const c = document.createElement('canvas');
                c.width = 256;
                c.height = 256;
                const ctx = c.getContext('2d')!;
                const cols = ['#ef4444', '#f59e0b', '#eab308', '#22c55e', '#3b82f6', '#a855f7'];
                cols.forEach((col, i) => {
                    ctx.fillStyle = col;
                    ctx.fillRect((i * 256) / cols.length, 0, Math.ceil(256 / cols.length), 256);
                });
                ctx.strokeStyle = 'rgba(255,255,255,0.22)';
                for (let y = 0; y < 256; y += 32) {
                    ctx.beginPath();
                    ctx.moveTo(0, y);
                    ctx.lineTo(256, y);
                    ctx.stroke();
                }
                const tex = new THREE.CanvasTexture(c);
                tex.wrapS = THREE.RepeatWrapping;
                tex.wrapT = THREE.RepeatWrapping;
                tex.repeat.set(3, 3);
                tex.colorSpace = THREE.SRGBColorSpace;
                return tex;
            }
            if (preset === 'cobble' || preset === 'voxel_grass') {
                const c = document.createElement('canvas');
                c.width = 128;
                c.height = 128;
                const ctx = c.getContext('2d')!;
                ctx.fillStyle = preset === 'voxel_grass' ? '#3f6212' : '#4b5563';
                ctx.fillRect(0, 0, 128, 128);
                for (let y = 0; y < 128; y += 16) {
                    for (let x = 0; x < 128; x += 16) {
                        const v = ((x * 11 + y * 7) % 3);
                        ctx.fillStyle = preset === 'voxel_grass'
                            ? (v === 0 ? '#4d7c0f' : v === 1 ? '#65a30d' : '#365314')
                            : (v === 0 ? '#6b7280' : v === 1 ? '#374151' : '#52525b');
                        ctx.fillRect(x + 1, y + 1, 14, 14);
                    }
                }
                const tex = new THREE.CanvasTexture(c);
                tex.wrapS = THREE.RepeatWrapping;
                tex.wrapT = THREE.RepeatWrapping;
                tex.repeat.set(8, 8);
                tex.magFilter = THREE.NearestFilter;
                tex.colorSpace = THREE.SRGBColorSpace;
                return tex;
            }
            if (preset === 'checkered') {
                const tex = createCheckeredTexture();
                tex.repeat.set(4, 4);
                return tex;
            }
            return createAsphaltTexture(theme.road);
        }

        if (preset === 'stone' || preset === 'wood' || preset === 'neon') {
            const c = document.createElement('canvas');
            c.width = 128;
            c.height = 64;
            const ctx = c.getContext('2d')!;
            ctx.fillStyle = preset === 'wood' ? '#78350f' : preset === 'neon' ? '#09090b' : '#475569';
            ctx.fillRect(0, 0, 128, 64);
            if (preset === 'neon') {
                ctx.fillStyle = theme.accent;
                ctx.fillRect(0, 24, 128, 14);
            } else if (preset === 'wood') {
                ctx.fillStyle = '#451a03';
                for (let x = 0; x < 128; x += 16) ctx.fillRect(x, 0, 2, 64);
            } else {
                ctx.fillStyle = '#334155';
                for (let x = 0; x < 128; x += 32) ctx.fillRect(x, 0, 2, 64);
                ctx.fillRect(0, 32, 128, 2);
            }
            const tex = new THREE.CanvasTexture(c);
            tex.wrapS = THREE.RepeatWrapping;
            tex.wrapT = THREE.RepeatWrapping;
            tex.repeat.set(14, 1);
            tex.colorSpace = THREE.SRGBColorSpace;
            return tex;
        }
        if ((preset as string) === 'snes_blocks') {
            return createSnesBlockWallTexture();
        }
        return createCurbTexture(theme.accent);
    }

    private buildGeometries(kclBytes: Uint8Array, theme: Theme, texOpts?: CourseTextureOptions): void {
        const kcl = readKclTriangles(kclBytes);
        const P = kcl.positions;
        const N = kcl.normals;
        const A = kcl.attributes;
        const triCount = A.length;

        // Buckets for different surface types
        const buckets: Record<string, { pos: number[]; norm: number[]; uvs: number[] }> = {
            road: { pos: [], norm: [], uvs: [] },
            offroad: { pos: [], norm: [], uvs: [] },
            wall: { pos: [], norm: [], uvs: [] },
            boost: { pos: [], norm: [], uvs: [] },
            ramp: { pos: [], norm: [], uvs: [] },
            halfpipe: { pos: [], norm: [], uvs: [] }
        };

        let minX = Infinity;
        let maxX = -Infinity;
        let minZ = Infinity;
        let maxZ = -Infinity;

        for (let t = 0; t < triCount; t++) {
            const attr = A[t]!;
            const type = attr & 0x1f;

            // Skip invisible collision types
            // 0x0d: invisible wall, 0x10: fall boundary, 0x11: cannon, 0x1c: halfpipe wall
            if (type === 0x0d || type === 0x10 || type === 0x11 || type === 0x1c) {
                continue;
            }

            let bucketKey = 'road';
            if (type === 0x06) {
                bucketKey = 'boost';
            } else if (type === 0x07 || type === 0x08) {
                bucketKey = 'ramp';
            } else if (type === 0x0c || type === 0x0f) {
                bucketKey = 'wall';
            } else if (type === 0x02 || type === 0x03 || type === 0x04) {
                bucketKey = 'offroad';
            } else if (type === 0x13) {
                bucketKey = 'halfpipe';
            }

            const b = buckets[bucketKey]!;
            const fnx = N[t * 3]!;
            const fny = N[t * 3 + 1]!;
            const fnz = N[t * 3 + 2]!;

            for (let v = 0; v < 3; v++) {
                const px = P[t * 9 + v * 3]!;
                const py = P[t * 9 + v * 3 + 1]!;
                const pz = P[t * 9 + v * 3 + 2]!;

                if (px < minX) minX = px;
                if (px > maxX) maxX = px;
                if (pz < minZ) minZ = pz;
                if (pz > maxZ) maxZ = pz;

                b.pos.push(px, py, pz);
                b.norm.push(fnx, fny, fnz);
                b.uvs.push(px * 0.001, pz * 0.001);
            }
        }

        const isBaseplate = texOpts?.layoutMode === 'baseplate';

        if (isBaseplate) {
            const cx = Number.isFinite(minX) ? (minX + maxX) * 0.5 : 0;
            const cz = Number.isFinite(minZ) ? (minZ + maxZ) * 0.5 : 0;
            const margin = Math.max(8000, texOpts?.baseplateSize ?? 28000);
            const spanX = Math.max(margin, (Number.isFinite(minX) ? maxX - minX : 20000) + margin * 0.7);
            const spanZ = Math.max(margin, (Number.isFinite(minZ) ? maxZ - minZ : 20000) + margin * 0.7);
            const side = Math.max(spanX, spanZ);

            const c = document.createElement('canvas');
            c.width = 1024;
            c.height = 1024;
            const ctx = c.getContext('2d')!;
            ctx.fillStyle = theme.road || '#334155';
            ctx.fillRect(0, 0, 1024, 1024);
            // Subtle baseplate studs fallback if no custom photo is uploaded yet
            ctx.fillStyle = 'rgba(255,255,255,0.08)';
            for (let y = 0; y < 1024; y += 64) {
                for (let x = 0; x < 1024; x += 64) {
                    ctx.beginPath();
                    ctx.arc(x + 32, y + 32, 14, 0, Math.PI * 2);
                    ctx.fill();
                }
            }

            const bpTex = new THREE.CanvasTexture(c);
            bpTex.wrapS = THREE.ClampToEdgeWrapping;
            bpTex.wrapT = THREE.ClampToEdgeWrapping;
            bpTex.colorSpace = THREE.SRGBColorSpace;
            if (texOpts?.baseplatePhotoDataUrl) {
                const img = new Image();
                img.crossOrigin = 'anonymous';
                img.onload = () => {
                    ctx.clearRect(0, 0, 1024, 1024);
                    ctx.drawImage(img, 0, 0, 1024, 1024);
                    bpTex.needsUpdate = true;
                };
                img.src = texOpts.baseplatePhotoDataUrl;
            }

            const bpGeo = new THREE.PlaneGeometry(side, side);
            const bpMat = new THREE.MeshStandardMaterial({
                color: new THREE.Color('#ffffff'),
                map: bpTex,
                roughness: 0.78,
                metalness: 0.08,
            });
            const bpMesh = new THREE.Mesh(bpGeo, bpMat);
            bpMesh.rotation.x = -Math.PI / 2;
            bpMesh.position.set(cx, 2498, cz);
            bpMesh.receiveShadow = true;
            this.group.add(bpMesh);

            // Subtle translucent neon boundary marker along track walls so player sees arena edges clearly
            if (buckets.wall.pos.length > 0) {
                const wallGeom = new THREE.BufferGeometry();
                wallGeom.setAttribute('position', new THREE.Float32BufferAttribute(buckets.wall.pos, 3));
                wallGeom.setAttribute('normal', new THREE.Float32BufferAttribute(buckets.wall.norm, 3));
                const wallMat = new THREE.MeshStandardMaterial({
                    color: new THREE.Color(theme.accent),
                    transparent: true,
                    opacity: 0.28,
                    roughness: 0.4,
                });
                this.group.add(new THREE.Mesh(wallGeom, wallMat));
            }
        } else {
            // 1. Road Mesh
            if (buckets.road.pos.length > 0) {
                const geom = new THREE.BufferGeometry();
                geom.setAttribute('position', new THREE.Float32BufferAttribute(buckets.road.pos, 3));
                geom.setAttribute('normal', new THREE.Float32BufferAttribute(buckets.road.norm, 3));
                geom.setAttribute('uv', new THREE.Float32BufferAttribute(buckets.road.uvs, 2));

                const roadMat = new THREE.MeshStandardMaterial({
                    color: texOpts?.roadTexturePreset && texOpts.roadTexturePreset !== 'asphalt'
                        ? new THREE.Color('#ffffff')
                        : new THREE.Color(theme.road),
                    roughness: 0.82,
                    metalness: 0.12,
                    map: this.createCustomSurfaceTexture(
                        texOpts?.roadTexturePreset ?? 'asphalt',
                        theme,
                        false,
                        texOpts?.customRoadTextureDataUrl,
                    ),
                });
                const roadMesh = new THREE.Mesh(geom, roadMat);
                roadMesh.receiveShadow = true;
                this.group.add(roadMesh);
            }

            // 2. Offroad Mesh
            if (buckets.offroad.pos.length > 0) {
                const geom = new THREE.BufferGeometry();
                geom.setAttribute('position', new THREE.Float32BufferAttribute(buckets.offroad.pos, 3));
                geom.setAttribute('normal', new THREE.Float32BufferAttribute(buckets.offroad.norm, 3));
                geom.setAttribute('uv', new THREE.Float32BufferAttribute(buckets.offroad.uvs, 2));

                const offroadMat = new THREE.MeshStandardMaterial({
                    color: new THREE.Color(theme.offroad),
                    roughness: 0.95,
                    metalness: 0.05
                });
                const offroadMesh = new THREE.Mesh(geom, offroadMat);
                offroadMesh.receiveShadow = true;
                this.group.add(offroadMesh);
            }

            // 3. Walls / Barriers Mesh
            if (buckets.wall.pos.length > 0) {
                const geom = new THREE.BufferGeometry();
                geom.setAttribute('position', new THREE.Float32BufferAttribute(buckets.wall.pos, 3));
                geom.setAttribute('normal', new THREE.Float32BufferAttribute(buckets.wall.norm, 3));
                geom.setAttribute('uv', new THREE.Float32BufferAttribute(buckets.wall.uvs, 2));

                const wallMat = new THREE.MeshStandardMaterial({
                    color:
                        texOpts?.wallTexturePreset &&
                        texOpts.wallTexturePreset !== 'curb' &&
                        (texOpts.wallTexturePreset as string) !== 'snes_blocks'
                            ? new THREE.Color('#ffffff')
                            : (texOpts?.wallTexturePreset as string) === 'snes_blocks'
                              ? new THREE.Color('#ffffff')
                              : new THREE.Color(theme.wall),
                    roughness: 0.6,
                    metalness: 0.3,
                    map: this.createCustomSurfaceTexture(
                        texOpts?.wallTexturePreset ?? 'curb',
                        theme,
                        true,
                        texOpts?.customWallTextureDataUrl,
                    ),
                });
                const wallMesh = new THREE.Mesh(geom, wallMat);
                wallMesh.castShadow = true;
                wallMesh.receiveShadow = true;
                this.group.add(wallMesh);
            }
        }

        // 4. Boost Panels (Dash panels)
        if (buckets.boost.pos.length > 0) {
            const geom = new THREE.BufferGeometry();
            geom.setAttribute('position', new THREE.Float32BufferAttribute(buckets.boost.pos, 3));
            geom.setAttribute('normal', new THREE.Float32BufferAttribute(buckets.boost.norm, 3));
            geom.setAttribute('uv', new THREE.Float32BufferAttribute(buckets.boost.uvs, 2));

            const boostMat = new THREE.MeshStandardMaterial({
                color: new THREE.Color(0xff8800),
                emissive: new THREE.Color(0xff4400),
                emissiveIntensity: 0.85,
                roughness: 0.3,
                metalness: 0.2,
                map: createBoostChevronTexture('#ffaa00', '#331100')
            });
            this.boostMats.push(boostMat);
            const boostMesh = new THREE.Mesh(geom, boostMat);
            this.group.add(boostMesh);
        }

        // 5. Jump Ramps
        if (buckets.ramp.pos.length > 0) {
            const geom = new THREE.BufferGeometry();
            geom.setAttribute('position', new THREE.Float32BufferAttribute(buckets.ramp.pos, 3));
            geom.setAttribute('normal', new THREE.Float32BufferAttribute(buckets.ramp.norm, 3));
            geom.setAttribute('uv', new THREE.Float32BufferAttribute(buckets.ramp.uvs, 2));

            const rampMat = new THREE.MeshStandardMaterial({
                color: new THREE.Color(0xffbb00),
                emissive: new THREE.Color(0xee6600),
                emissiveIntensity: 0.6,
                roughness: 0.4,
                metalness: 0.2
            });
            const rampMesh = new THREE.Mesh(geom, rampMat);
            rampMesh.castShadow = true;
            rampMesh.receiveShadow = true;
            this.group.add(rampMesh);
        }

        // 6. Half-pipe Ramps
        if (buckets.halfpipe.pos.length > 0) {
            const geom = new THREE.BufferGeometry();
            geom.setAttribute('position', new THREE.Float32BufferAttribute(buckets.halfpipe.pos, 3));
            geom.setAttribute('normal', new THREE.Float32BufferAttribute(buckets.halfpipe.norm, 3));
            geom.setAttribute('uv', new THREE.Float32BufferAttribute(buckets.halfpipe.uvs, 2));

            const halfpipeMat = new THREE.MeshStandardMaterial({
                color: new THREE.Color(theme.accent),
                roughness: 0.5,
                metalness: 0.4
            });
            const halfpipeMesh = new THREE.Mesh(geom, halfpipeMat);
            halfpipeMesh.receiveShadow = true;
            this.group.add(halfpipeMesh);
        }
    }

    /** Builds the Start / Finish line arch and checkered ground band */
    private buildStartGantry(start: { pos: [number, number, number]; angleDeg?: number }, theme: Theme): void {
        const gantry = new THREE.Group();
        const rad = ((start.angleDeg ?? 0) * Math.PI) / 180;

        gantry.position.set(start.pos[0], start.pos[1], start.pos[2]);
        gantry.rotation.y = rad;

        // Checkered line on the ground
        const checkTex = createCheckeredTexture();
        const lineGeo = new THREE.PlaneGeometry(3000, 320);
        const lineMat = new THREE.MeshBasicMaterial({ map: checkTex, polygonOffset: true, polygonOffsetFactor: -2 });
        const lineMesh = new THREE.Mesh(lineGeo, lineMat);
        lineMesh.rotation.x = -Math.PI / 2;
        lineMesh.position.y = 8;
        gantry.add(lineMesh);

        // Gantry Arch Columns (Left & Right)
        const colGeo = new THREE.CylinderGeometry(50, 50, 1200, 8);
        const colMat = new THREE.MeshStandardMaterial({ color: 0x22252a, metalness: 0.8, roughness: 0.3 });

        const leftCol = new THREE.Mesh(colGeo, colMat);
        leftCol.position.set(-1550, 600, 0);
        leftCol.castShadow = true;
        gantry.add(leftCol);

        const rightCol = new THREE.Mesh(colGeo, colMat);
        rightCol.position.set(1550, 600, 0);
        rightCol.castShadow = true;
        gantry.add(rightCol);

        // Overhead Truss Beam
        const beamGeo = new THREE.BoxGeometry(3200, 180, 120);
        const beamMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(theme.accent), roughness: 0.4 });
        const beam = new THREE.Mesh(beamGeo, beamMat);
        beam.position.set(0, 1200, 0);
        beam.castShadow = true;
        gantry.add(beam);

        // Start Banner Board
        const bannerGeo = new THREE.PlaneGeometry(2200, 150);
        const bannerCanvas = document.createElement('canvas');
        bannerCanvas.width = 512;
        bannerCanvas.height = 128;
        const bctx = bannerCanvas.getContext('2d')!;
        bctx.fillStyle = '#0a0a0f';
        bctx.fillRect(0, 0, 512, 128);
        bctx.fillStyle = theme.accent;
        bctx.font = 'bold 54px sans-serif';
        bctx.textAlign = 'center';
        bctx.textBaseline = 'middle';
        bctx.fillText('FINISH ★ START', 256, 64);
        const bannerTex = new THREE.CanvasTexture(bannerCanvas);
        const bannerMat = new THREE.MeshBasicMaterial({ map: bannerTex });
        const banner = new THREE.Mesh(bannerGeo, bannerMat);
        banner.position.set(0, 1200, 65);
        gantry.add(banner);

        this.startGantry = gantry;
        this.group.add(gantry);
    }

    /** Builds decorative track props (pickup boxes, distance markers, light posts) */
    private buildTrackProps(meta: CourseMeta, theme: Theme): void {
        const centerline = meta.centerline!;
        const step = Math.max(1, Math.floor(centerline.length / 8));

        // Place rotating pickup item boxes at several stations along the track
        for (let i = step; i < centerline.length; i += step) {
            const pt = centerline[i]!;
            const boxGroup = new THREE.Group();
            boxGroup.position.set(pt.pos[0], pt.pos[1] + 120, pt.pos[2]);

            // Translucent glowing cube
            const boxGeo = new THREE.BoxGeometry(160, 160, 160);
            const boxMat = new THREE.MeshStandardMaterial({
                color: 0xffcc00,
                emissive: 0xff8800,
                emissiveIntensity: 0.7,
                transparent: true,
                opacity: 0.85,
                roughness: 0.2
            });
            const mesh = new THREE.Mesh(boxGeo, boxMat);
            boxGroup.add(mesh);

            // Inner core star
            const coreGeo = new THREE.OctahedronGeometry(60);
            const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
            boxGroup.add(new THREE.Mesh(coreGeo, coreMat));

            this.pickupBoxes.push(boxGroup);
            this.group.add(boxGroup);
        }
    }

    /** Per-frame animation for boost pads and pickup boxes */
    update(timeSec: number): void {
        // Animate boost chevron UV offset
        for (const mat of this.boostMats) {
            if (mat.map) {
                mat.map.offset.y = -(timeSec * 3.5) % 1;
            }
        }

        // Animate rotating pickup boxes
        for (let i = 0; i < this.pickupBoxes.length; i++) {
            const b = this.pickupBoxes[i]!;
            b.rotation.y = timeSec * 2.2 + i * 0.5;
            b.rotation.x = Math.sin(timeSec * 3 + i) * 0.15;
            b.position.y += Math.sin(timeSec * 4 + i) * 0.3;
        }
    }

    dispose(): void {
        disposeObject3D(this.group);
        this.group.clear();
        this.boostMats = [];
        this.pickupBoxes = [];
    }
}
