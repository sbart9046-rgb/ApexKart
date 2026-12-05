import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { BuiltCourse } from '../../engine/course/course';
import type {
    CourseModelPlacement,
    CustomTrackSpec,
} from '../../engine/customContent';
import { subdivideClosedLoop } from '../../tracks/customCourse';
import { CourseMesh, type CourseMeta, type CourseTextureOptions } from '../../render/CourseMesh';
import {
    applyPlacementTransform,
    disposeObject3D,
    populateCourseModelGroup,
} from '../../render/courseModels';

export type EditorToolMode = 'sculpt' | 'height' | 'place_model';
export type EditorCameraPreset = 'iso' | 'top' | 'track';

interface CourseEditor3DProps {
    draft: CustomTrackSpec;
    builtCourse: BuiltCourse | null;
    texOpts: CourseTextureOptions;
    selectedPt: number;
    selectedModelId: string | null;
    toolMode: EditorToolMode;
    activeModelTemplateRef: string;
    onSelectPt: (idx: number) => void;
    onSelectModel: (id: string | null) => void;
    onMoveNode: (idx: number, x: number, z: number, heightOffset?: number) => void;
    onInsertNodeNear: (x: number, z: number) => void;
    onMoveModel: (id: string, x: number, y: number, z: number) => void;
    onPlaceModelAt: (x: number, y: number, z: number) => void;
}

const SECTOR_COLORS = [0xf59e0b, 0x38bdf8, 0xa855f7, 0x10b981];

function detectSoftwareGl(): boolean {
    try {
        const c = document.createElement('canvas');
        const gl = c.getContext('webgl2') || c.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) ?? '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
        return true;
    }
}

export function closestLoopSegmentIndex(
    pts: readonly [number, number][],
    wx: number,
    wz: number,
): number {
    const n = pts.length;
    if (n < 2) return 0;
    let bestIdx = 0;
    let bestDistSq = Infinity;
    for (let i = 0; i < n; i++) {
        const a = pts[i]!;
        const b = pts[(i + 1) % n]!;
        const abx = b[0] - a[0];
        const abz = b[1] - a[1];
        const lenSq = abx * abx + abz * abz;
        let t = 0;
        if (lenSq > 1e-4) {
            t = Math.max(0, Math.min(1, ((wx - a[0]) * abx + (wz - a[1]) * abz) / lenSq));
        }
        const px = a[0] + abx * t;
        const pz = a[1] + abz * t;
        const dSq = (wx - px) * (wx - px) + (wz - pz) * (wz - pz);
        if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestIdx = i;
        }
    }
    return bestIdx;
}

export const CourseEditor3D: React.FC<CourseEditor3DProps> = ({
    draft,
    builtCourse,
    texOpts,
    selectedPt,
    selectedModelId,
    toolMode,
    onSelectPt,
    onSelectModel,
    onMoveNode,
    onInsertNodeNear,
    onMoveModel,
    onPlaceModelAt,
}) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const mountRef = useRef<HTMLDivElement | null>(null);

    const [cameraPreset, setCameraPreset] = useState<EditorCameraPreset>('iso');
    const [hoverWorld, setHoverWorld] = useState<{ x: number; y: number; z: number } | null>(null);

    // Refs synced with latest props so Three.js loop & handlers never rebuild the WebGL context
    const draftRef = useRef(draft);
    draftRef.current = draft;
    const selectedPtRef = useRef(selectedPt);
    selectedPtRef.current = selectedPt;
    const selectedModelIdRef = useRef(selectedModelId);
    selectedModelIdRef.current = selectedModelId;
    const toolModeRef = useRef(toolMode);
    toolModeRef.current = toolMode;

    const callbacksRef = useRef({
        onSelectPt,
        onSelectModel,
        onMoveNode,
        onInsertNodeNear,
        onMoveModel,
        onPlaceModelAt,
    });
    callbacksRef.current = {
        onSelectPt,
        onSelectModel,
        onMoveNode,
        onInsertNodeNear,
        onMoveModel,
        onPlaceModelAt,
    };

    const sceneApiRef = useRef<{
        requestRender: () => void;
        syncCourse: () => void;
        syncInteractive: () => void;
        applyCameraPreset: (preset: EditorCameraPreset) => void;
    } | null>(null);

    const hoverWorldRef = useRef<{ x: number; y: number; z: number } | null>(null);

    // Keyboard 'u' shortcut to insert node cleanly at 3D cursor or after selectedPt
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            const target = e.target as HTMLElement | null;
            if (
                target &&
                (target.tagName === 'INPUT' ||
                    target.tagName === 'TEXTAREA' ||
                    target.tagName === 'SELECT' ||
                    target.isContentEditable)
            ) {
                return;
            }
            if (e.key === 'u' || e.key === 'U') {
                e.preventDefault();
                const hw = hoverWorldRef.current;
                const d = draftRef.current;
                if (hw) {
                    callbacksRef.current.onInsertNodeNear(hw.x, hw.z);
                } else {
                    const n = d.controlPoints.length;
                    const idx = Math.max(0, Math.min(n - 1, selectedPtRef.current));
                    const a = d.controlPoints[idx]!;
                    const b = d.controlPoints[(idx + 1) % n]!;
                    callbacksRef.current.onInsertNodeNear(
                        Math.round((a[0] + b[0]) * 0.5),
                        Math.round((a[1] + b[1]) * 0.5),
                    );
                }
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    // One-time WebGL Scene setup
    useEffect(() => {
        const mount = mountRef.current;
        if (!mount) return;

        const isSoftwareGl = detectSoftwareGl();
        const width = mount.clientWidth || 640;
        const height = mount.clientHeight || 420;

        const renderer = new THREE.WebGLRenderer({
            antialias: !isSoftwareGl,
            powerPreference: 'high-performance',
        });
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.08;
        renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
        renderer.shadowMap.enabled = !isSoftwareGl;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.setSize(width, height);
        renderer.domElement.style.display = 'block';
        renderer.domElement.style.width = '100%';
        renderer.domElement.style.height = '100%';
        renderer.domElement.style.touchAction = 'none';
        mount.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        const pmrem = new THREE.PMREMGenerator(renderer);
        const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        scene.environment = envTex;
        pmrem.dispose();

        const camera = new THREE.PerspectiveCamera(46, width / height, 80, 1200000);
        camera.position.set(10000, 32000, -28000);

        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = !isSoftwareGl;
        controls.dampingFactor = 0.08;
        controls.maxPolarAngle = Math.PI * 0.485;
        controls.minDistance = 2500;
        controls.maxDistance = 350000;
        controls.target.set(10000, 2500, 2000);
        controls.update();

        // Warm/cool studio outdoor lighting
        const hemi = new THREE.HemisphereLight(0xdff1ff, 0x334155, 1.15);
        scene.add(hemi);

        const sun = new THREE.DirectionalLight(0xfff7ed, 1.65);
        sun.position.set(22000, 45000, 18000);
        sun.castShadow = !isSoftwareGl;
        sun.shadow.mapSize.set(1024, 1024);
        sun.shadow.bias = -0.0005;
        sun.shadow.normalBias = 0.02;
        const sc = sun.shadow.camera;
        sc.left = -100000;
        sc.right = 100000;
        sc.top = 100000;
        sc.bottom = -100000;
        sc.near = 1000;
        sc.far = 260000;
        scene.add(sun);

        // Ground & grid
        const groundPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(1600000, 1600000),
            new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.96, metalness: 0.04 }),
        );
        groundPlane.rotation.x = -Math.PI / 2;
        groundPlane.position.y = 2470;
        groundPlane.receiveShadow = true;
        scene.add(groundPlane);

        const grid = new THREE.GridHelper(320000, 64, 0x475569, 0x334155);
        grid.position.set(8000, 2478, 2000);
        (grid.material as THREE.Material).transparent = true;
        (grid.material as THREE.Material).opacity = 0.4;
        scene.add(grid);

        // Groups
        const trackGroup = new THREE.Group();
        const splineGuideGroup = new THREE.Group();
        const nodesGroup = new THREE.Group();
        const modelsGroup = new THREE.Group();
        scene.add(trackGroup, splineGuideGroup, nodesGroup, modelsGroup);

        // Ghost U-key cursor preview
        const ghostGroup = new THREE.Group();
        const ghostRing = new THREE.Mesh(
            new THREE.RingGeometry(320, 460, 24),
            new THREE.MeshBasicMaterial({
                color: 0x22d3ee,
                side: THREE.DoubleSide,
                transparent: true,
                opacity: 0.85,
            }),
        );
        ghostRing.rotation.x = -Math.PI / 2;
        const ghostPillar = new THREE.Mesh(
            new THREE.CylinderGeometry(80, 120, 620, 10),
            new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.45 }),
        );
        ghostPillar.position.y = 310;
        ghostGroup.add(ghostRing, ghostPillar);

        const previewLineMat = new THREE.LineBasicMaterial({
            color: 0x22d3ee,
            transparent: true,
            opacity: 0.85,
        });
        const previewLineGeo = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(),
            new THREE.Vector3(),
            new THREE.Vector3(),
        ]);
        const previewLine = new THREE.Line(previewLineGeo, previewLineMat);
        previewLine.frustumCulled = false;
        scene.add(previewLine);
        ghostGroup.visible = false;
        previewLine.visible = false;
        scene.add(ghostGroup);

        // Smooth camera damping transition target
        const camTransition = {
            active: false,
            pos: new THREE.Vector3(),
            target: new THREE.Vector3(),
        };

        controls.addEventListener('start', () => {
            camTransition.active = false;
        });

        let frameId = 0;
        let renderBusy = false;
        let renderDirty = false;
        let disposed = false;

        function afterDraw(cb: () => void) {
            const gl = renderer.getContext() as WebGL2RenderingContext;
            if (!gl.fenceSync) {
                frameId = window.setTimeout(cb, 80);
                return;
            }
            const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
            gl.flush();
            const poll = () => {
                if (disposed) return;
                const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
                if (state === gl.UNSIGNALED) {
                    frameId = window.setTimeout(poll, 6);
                } else {
                    if (sync) gl.deleteSync(sync);
                    frameId = window.setTimeout(cb, 80);
                }
            };
            frameId = window.setTimeout(poll, 6);
        }

        let lastTime = performance.now();

        function requestRender() {
            if (disposed) return;
            if (renderBusy) {
                renderDirty = true;
                return;
            }
            renderBusy = true;
            frameId = requestAnimationFrame(() => {
                if (disposed) return;
                renderDirty = false;
                const now = performance.now();
                const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
                lastTime = now;

                if (camTransition.active) {
                    const alpha = isSoftwareGl ? 1 : 1 - Math.exp(-9 * dt);
                    camera.position.lerp(camTransition.pos, alpha);
                    controls.target.lerp(camTransition.target, alpha);
                    if (
                        camera.position.distanceTo(camTransition.pos) < 30 &&
                        controls.target.distanceTo(camTransition.target) < 30
                    ) {
                        camera.position.copy(camTransition.pos);
                        controls.target.copy(camTransition.target);
                        camTransition.active = false;
                    }
                }

                controls.update();
                renderer.render(scene, camera);

                const done = () => {
                    renderBusy = false;
                    if (renderDirty || camTransition.active || (controls.enableDamping && isDraggingRef)) {
                        requestRender();
                    }
                };
                if (isSoftwareGl) afterDraw(done);
                else done();
            });
        }

        controls.addEventListener('change', () => requestRender());

        // Track CourseMesh reference for cleanup
        let activeBuiltCourseMesh: CourseMesh | null = null;
        let modelCacheMap = new Map<
            string,
            {
                group: THREE.Group;
                ring: THREE.Mesh;
                key: string;
            }
        >();

        let activeSkyTex: THREE.Texture | null = null;
        let lastSkyUrl = '';

        const rebuildCourseGeometry = (built: BuiltCourse | null, tOpts: CourseTextureOptions) => {
            const d = draftRef.current;
            const skyUrl = tOpts.skyboxPngDataUrl || '';
            if (skyUrl) {
                if (skyUrl !== lastSkyUrl) {
                    lastSkyUrl = skyUrl;
                    const prevTex = activeSkyTex;
                    const img = new Image();
                    img.crossOrigin = 'anonymous';
                    img.onload = () => {
                        if (disposed) return;
                        const tex = new THREE.Texture(img);
                        tex.mapping = THREE.EquirectangularReflectionMapping;
                        tex.colorSpace = THREE.SRGBColorSpace;
                        tex.needsUpdate = true;
                        activeSkyTex = tex;
                        scene.background = tex;
                        prevTex?.dispose();
                        requestRender();
                    };
                    img.src = skyUrl;
                } else if (activeSkyTex) {
                    scene.background = activeSkyTex;
                }
                scene.fog = new THREE.Fog(d.theme.fog, 140000, 750000);
            } else {
                lastSkyUrl = '';
                activeSkyTex?.dispose();
                activeSkyTex = null;
                scene.background = new THREE.Color(d.theme.sky);
                scene.fog = new THREE.Fog(d.theme.fog, 65000, 480000);
            }
            (groundPlane.material as THREE.MeshStandardMaterial).color.set(d.theme.ground);

            if (activeBuiltCourseMesh) {
                trackGroup.remove(activeBuiltCourseMesh.group);
                activeBuiltCourseMesh.dispose();
                activeBuiltCourseMesh = null;
            }
            while (trackGroup.children.length > 0) {
                const c = trackGroup.children[0]!;
                trackGroup.remove(c);
                disposeObject3D(c);
            }

            if (built) {
                // Render road & walls from CourseMesh (skip models inside CourseMesh since editor mounts selectable interactive models separately)
                const meshOpts: CourseTextureOptions = {
                    ...tOpts,
                    models: [],
                };
                activeBuiltCourseMesh = new CourseMesh(
                    built.kcl,
                    built.meta as CourseMeta,
                    d.theme,
                    meshOpts,
                );
                trackGroup.add(activeBuiltCourseMesh.group);
            } else {
                // Smooth live fallback 3D road ribbon when curve momentarily violates radius check during drag
                const sub = subdivideClosedLoop(d.controlPoints, 8);
                const heights = d.nodeHeights ?? [];
                const getSubY = (idx: number): number => {
                    const exact = (idx / 8);
                    const i0 = Math.floor(exact) % d.controlPoints.length;
                    const i1 = (i0 + 1) % d.controlPoints.length;
                    const f = exact - Math.floor(exact);
                    return 2500 + (heights[i0] ?? 0) * (1 - f) + (heights[i1] ?? 0) * f;
                };
                const hw = d.roadWidth || 1300;
                const positions: number[] = [];
                for (let i = 0; i < sub.length; i++) {
                    const next = (i + 1) % sub.length;
                    const a = sub[i]!;
                    const b = sub[next]!;
                    const ay = getSubY(i);
                    const by = getSubY(next);
                    const dx = b[0] - a[0];
                    const dz = b[1] - a[1];
                    const len = Math.hypot(dx, dz) || 1;
                    const rx = (-dz / len) * hw;
                    const rz = (dx / len) * hw;

                    const axL = a[0] - rx, azL = a[1] - rz;
                    const axR = a[0] + rx, azR = a[1] + rz;
                    const bxL = b[0] - rx, bzL = b[1] - rz;
                    const bxR = b[0] + rx, bzR = b[1] + rz;

                    positions.push(axL, ay, azL, axR, ay, azR, bxR, by, bzR);
                    positions.push(axL, ay, azL, bxR, by, bzR, bxL, by, bzL);
                }
                const geo = new THREE.BufferGeometry();
                geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
                geo.computeVertexNormals();
                const mat = new THREE.MeshStandardMaterial({
                    color: 0xef4444,
                    roughness: 0.7,
                    metalness: 0.1,
                    side: THREE.DoubleSide,
                    transparent: true,
                    opacity: 0.78,
                });
                trackGroup.add(new THREE.Mesh(geo, mat));
            }
            requestRender();
        };

        const nodeHitTargets: THREE.Object3D[] = [];
        const modelHitTargets: THREE.Object3D[] = [];

        const rebuildInteractive = () => {
            const d = draftRef.current;
            const selPt = selectedPtRef.current;
            const selModelId = selectedModelIdRef.current;

            // 1. Rebuild sector-colored spline guide & node handles
            while (splineGuideGroup.children.length > 0) {
                const c = splineGuideGroup.children[0]!;
                splineGuideGroup.remove(c);
                disposeObject3D(c);
            }
            while (nodesGroup.children.length > 0) {
                const c = nodesGroup.children[0]!;
                nodesGroup.remove(c);
                disposeObject3D(c);
            }
            nodeHitTargets.length = 0;

            const smooth = subdivideClosedLoop(d.controlPoints, 8);
            const heights = d.nodeHeights ?? [];
            const smoothY = (idx: number): number => {
                if (heights.length === 0) return 2518;
                const exact = idx / 8;
                const i0 = Math.floor(exact) % d.controlPoints.length;
                const i1 = (i0 + 1) % d.controlPoints.length;
                const f = exact - Math.floor(exact);
                return 2518 + (heights[i0] ?? 0) * (1 - f) + (heights[i1] ?? 0) * f;
            };

            const qLen = Math.max(1, Math.floor(smooth.length / 4));
            for (let s = 0; s < 4; s++) {
                const startI = s * qLen;
                const endI = s === 3 ? smooth.length : (s + 1) * qLen;
                const linePts: THREE.Vector3[] = [];
                for (let i = startI; i <= endI; i++) {
                    const idx = i % smooth.length;
                    const pt = smooth[idx]!;
                    linePts.push(new THREE.Vector3(pt[0], smoothY(idx) + 18, pt[1]));
                }
                const lGeo = new THREE.BufferGeometry().setFromPoints(linePts);
                const lMat = new THREE.LineBasicMaterial({ color: SECTOR_COLORS[s]!, linewidth: 2 });
                splineGuideGroup.add(new THREE.Line(lGeo, lMat));
            }

            d.controlPoints.forEach(([wx, wz], idx) => {
                const wy = 2500 + (heights[idx] ?? 0);
                const isSel = idx === selPt;
                const isStart = idx === 0;
                const feat = d.features.find((f) => f.pointIdx === idx);

                const holder = new THREE.Group();
                holder.position.set(wx, wy, wz);

                const stemMat = new THREE.MeshStandardMaterial({
                    color: isSel ? 0xfacc15 : isStart ? 0x22c55e : 0xf8fafc,
                    emissive: isSel ? 0xf59e0b : isStart ? 0x16a34a : 0x334155,
                    emissiveIntensity: isSel ? 0.85 : 0.35,
                    roughness: 0.35,
                    metalness: 0.25,
                });

                const stem = new THREE.Mesh(new THREE.CylinderGeometry(85, 130, 520, 12), stemMat);
                stem.position.y = 260;
                holder.add(stem);

                const knob = new THREE.Mesh(new THREE.SphereGeometry(isSel ? 240 : 185, 16, 12), stemMat);
                knob.position.y = 560;
                knob.userData = { kind: 'node', index: idx };
                holder.add(knob);
                nodeHitTargets.push(knob);

                // Invisible generous hit cylinder for easy 3D grabbing
                const hitMesh = new THREE.Mesh(
                    new THREE.CylinderGeometry(360, 360, 720, 10),
                    new THREE.MeshBasicMaterial({ visible: false }),
                );
                hitMesh.position.y = 360;
                hitMesh.userData = { kind: 'node', index: idx };
                holder.add(hitMesh);
                nodeHitTargets.push(hitMesh);

                if (isSel) {
                    const ring = new THREE.Mesh(
                        new THREE.RingGeometry(340, 460, 24),
                        new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }),
                    );
                    ring.rotation.x = -Math.PI / 2;
                    ring.position.y = 24;
                    holder.add(ring);
                }

                if (feat) {
                    const fColor =
                        feat.kind === 'boost'
                            ? 0x22d3ee
                            : feat.kind === 'ramp'
                              ? 0xf59e0b
                              : feat.kind === 'bump'
                                ? 0xec4899
                                : 0xa855f7;
                    const badge = new THREE.Mesh(
                        new THREE.OctahedronGeometry(165, 0),
                        new THREE.MeshStandardMaterial({
                            color: fColor,
                            emissive: fColor,
                            emissiveIntensity: 0.7,
                            roughness: 0.25,
                        }),
                    );
                    badge.position.y = 880;
                    holder.add(badge);
                }

                nodesGroup.add(holder);
            });

            // 2. Diff-sync 3D placed models so uploaded GLB/GLTF/OBJ models don't flicker on node drags
            const placements = d.models ?? [];
            const nextIds = new Set(placements.map((m) => m.id));
            modelHitTargets.length = 0;

            for (const [id, entry] of modelCacheMap.entries()) {
                if (!nextIds.has(id)) {
                    modelsGroup.remove(entry.group);
                    disposeObject3D(entry.group);
                    modelCacheMap.delete(id);
                }
            }

            for (const p of placements) {
                const modelKey = `${p.modelRef}|${p.tint ?? ''}`;
                let entry = modelCacheMap.get(p.id);
                if (!entry) {
                    const root = new THREE.Group();
                    const modelContent = new THREE.Group();
                    root.add(modelContent);

                    const selRing = new THREE.Mesh(
                        new THREE.RingGeometry(480, 620, 28),
                        new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide }),
                    );
                    selRing.rotation.x = -Math.PI / 2;
                    selRing.position.y = 35;
                    root.add(selRing);

                    const hitBox = new THREE.Mesh(
                        new THREE.BoxGeometry(820, 1200, 820),
                        new THREE.MeshBasicMaterial({ visible: false }),
                    );
                    hitBox.position.y = 600;
                    hitBox.userData = { kind: 'model', id: p.id };
                    root.add(hitBox);

                    populateCourseModelGroup(modelContent, { ...p, x: 0, y: 0, z: 0, rotYDeg: 0, scale: 1 }, d.customModelAssets, d.theme.accent, () => requestRender());
                    modelsGroup.add(root);
                    entry = { group: root, ring: selRing, key: modelKey };
                    modelCacheMap.set(p.id, entry);
                } else if (entry.key !== modelKey) {
                    const modelContent = entry.group.children[0] as THREE.Group;
                    disposeObject3D(modelContent);
                    populateCourseModelGroup(modelContent, { ...p, x: 0, y: 0, z: 0, rotYDeg: 0, scale: 1 }, d.customModelAssets, d.theme.accent, () => requestRender());
                    entry.key = modelKey;
                }

                applyPlacementTransform(entry.group, p);
                entry.ring.visible = p.id === selModelId;
                const hit = entry.group.children[2];
                if (hit) modelHitTargets.push(hit);
            }

            requestRender();
        };

        const applyCameraPreset = (preset: EditorCameraPreset) => {
            const pts = draftRef.current.controlPoints;
            let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
            for (const [x, z] of pts) {
                minX = Math.min(minX, x);
                maxX = Math.max(maxX, x);
                minZ = Math.min(minZ, z);
                maxZ = Math.max(maxZ, z);
            }
            const cx = (minX + maxX) * 0.5 || 8000;
            const cz = (minZ + maxZ) * 0.5 || 2000;
            const span = Math.max(maxX - minX, maxZ - minZ, 16000);

            camTransition.active = true;
            if (preset === 'top') {
                camTransition.target.set(cx, 2500, cz);
                camTransition.pos.set(cx, 2500 + span * 1.45, cz - 200);
            } else if (preset === 'track') {
                const pt = pts[Math.max(0, Math.min(pts.length - 1, selectedPtRef.current))] ?? [0, 0];
                const next = pts[(selectedPtRef.current + 1) % pts.length] ?? [0, 5000];
                const h = 2500 + (draftRef.current.nodeHeights?.[selectedPtRef.current] ?? 0);
                const dirX = next[0] - pt[0];
                const dirZ = next[1] - pt[1];
                const len = Math.hypot(dirX, dirZ) || 1;
                camTransition.target.set(pt[0] + (dirX / len) * 2600, h + 300, pt[1] + (dirZ / len) * 2600);
                camTransition.pos.set(pt[0] - (dirX / len) * 4200, h + 2100, pt[1] - (dirZ / len) * 4200);
            } else {
                camTransition.target.set(cx, 2500, cz);
                camTransition.pos.set(cx - span * 0.12, 2500 + span * 0.92, cz - span * 1.05);
            }
            requestRender();
        };

        // Raycasting & 3D Dragging
        const raycaster = new THREE.Raycaster();
        const pointer = new THREE.Vector2();
        const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -2500);
        const hitPoint = new THREE.Vector3();

        let isDraggingRef = false;
        let dragState:
            | { kind: 'node'; index: number; vertical: boolean; startClientY: number; startHeight: number; startX: number; startZ: number }
            | { kind: 'model'; id: string; vertical: boolean; startClientY: number; startY: number; offsetX: number; offsetZ: number }
            | null = null;

        const updatePointerNDC = (ev: PointerEvent) => {
            const rect = renderer.domElement.getBoundingClientRect();
            pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
            pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
        };

        const updateHoverPreview = (ev: PointerEvent) => {
            if (dragState) {
                ghostGroup.visible = false;
                previewLine.visible = false;
                return;
            }
            updatePointerNDC(ev);
            raycaster.setFromCamera(pointer, camera);

            // Intersect course geometry first, else base ground plane Y=2500
            let worldX = 0;
            let worldY = 2500;
            let worldZ = 0;
            const courseHits = raycaster.intersectObjects(trackGroup.children, true);
            if (courseHits.length > 0) {
                worldX = courseHits[0]!.point.x;
                worldY = courseHits[0]!.point.y;
                worldZ = courseHits[0]!.point.z;
            } else {
                dragPlane.set(new THREE.Vector3(0, 1, 0), -2500);
                const ok = raycaster.ray.intersectPlane(dragPlane, hitPoint);
                if (!ok) return;
                worldX = hitPoint.x;
                worldZ = hitPoint.z;
            }

            const sx = Math.round(worldX / 50) * 50;
            const sy = Math.round(worldY / 20) * 20;
            const sz = Math.round(worldZ / 50) * 50;
            hoverWorldRef.current = { x: sx, y: sy, z: sz };
            setHoverWorld({ x: sx, y: sy, z: sz });

            // Update 3D U-key ghost preview along closest segment
            const pts = draftRef.current.controlPoints;
            if (pts.length >= 2) {
                const segIdx = closestLoopSegmentIndex(pts, sx, sz);
                const a = pts[segIdx]!;
                const b = pts[(segIdx + 1) % pts.length]!;
                const ha = 2520 + (draftRef.current.nodeHeights?.[segIdx] ?? 0);
                const hb = 2520 + (draftRef.current.nodeHeights?.[(segIdx + 1) % pts.length] ?? 0);
                const hy = (ha + hb) * 0.5;
                ghostGroup.position.set(sx, hy, sz);
                ghostGroup.visible = true;

                const posAttr = previewLineGeo.getAttribute('position') as THREE.BufferAttribute;
                posAttr.setXYZ(0, a[0], ha + 40, a[1]);
                posAttr.setXYZ(1, sx, hy + 40, sz);
                posAttr.setXYZ(2, b[0], hb + 40, b[1]);
                posAttr.needsUpdate = true;
                previewLine.visible = true;
                (previewLine.material as THREE.LineBasicMaterial).color.setHex(
                    toolModeRef.current === 'place_model' ? 0xf59e0b : 0x22d3ee,
                );
                (ghostPillar.material as THREE.MeshBasicMaterial).color.setHex(
                    toolModeRef.current === 'place_model' ? 0xf59e0b : 0x22d3ee,
                );
            }
            requestRender();
        };

        const onPointerDown = (ev: PointerEvent) => {
            if (ev.button !== 0) return;
            updatePointerNDC(ev);
            raycaster.setFromCamera(pointer, camera);

            // Check Place Model mode when clicking terrain/road (unless clicking existing model)
            const modelHits = raycaster.intersectObjects(modelHitTargets, false);
            const nodeHits = raycaster.intersectObjects(nodeHitTargets, false);

            const isVert = ev.shiftKey || toolModeRef.current === 'height';

            if (nodeHits.length > 0 && toolModeRef.current !== 'place_model') {
                const idx = nodeHits[0]!.object.userData.index as number;
                const d = draftRef.current;
                const curPt = d.controlPoints[idx]!;
                const curH = d.nodeHeights?.[idx] ?? 0;
                callbacksRef.current.onSelectPt(idx);
                callbacksRef.current.onSelectModel(null);

                controls.enabled = false;
                isDraggingRef = true;
                dragState = {
                    kind: 'node',
                    index: idx,
                    vertical: isVert,
                    startClientY: ev.clientY,
                    startHeight: curH,
                    startX: curPt[0],
                    startZ: curPt[1],
                };
                dragPlane.set(new THREE.Vector3(0, 1, 0), -(2500 + curH));
                renderer.domElement.setPointerCapture(ev.pointerId);
                return;
            }

            if (modelHits.length > 0) {
                const id = modelHits[0]!.object.userData.id as string;
                const modelObj = (draftRef.current.models ?? []).find((m) => m.id === id);
                if (modelObj) {
                    callbacksRef.current.onSelectModel(id);
                    controls.enabled = false;
                    isDraggingRef = true;
                    dragPlane.set(new THREE.Vector3(0, 1, 0), -modelObj.y);
                    const hasHit = raycaster.ray.intersectPlane(dragPlane, hitPoint);
                    dragState = {
                        kind: 'model',
                        id,
                        vertical: isVert,
                        startClientY: ev.clientY,
                        startY: modelObj.y,
                        offsetX: hasHit ? modelObj.x - hitPoint.x : 0,
                        offsetZ: hasHit ? modelObj.z - hitPoint.z : 0,
                    };
                    renderer.domElement.setPointerCapture(ev.pointerId);
                    return;
                }
            }

            if (toolModeRef.current === 'place_model') {
                const hw = hoverWorldRef.current;
                if (hw) {
                    callbacksRef.current.onPlaceModelAt(hw.x, Math.max(2480, hw.y), hw.z);
                }
            }
        };

        const onPointerMove = (ev: PointerEvent) => {
            if (!dragState) {
                updateHoverPreview(ev);
                return;
            }
            updatePointerNDC(ev);
            raycaster.setFromCamera(pointer, camera);

            if (dragState.kind === 'node') {
                if (dragState.vertical) {
                    const dyPx = dragState.startClientY - ev.clientY;
                    const newH = Math.round(
                        Math.max(-2000, Math.min(4500, dragState.startHeight + dyPx * 14)) / 20,
                    ) * 20;
                    callbacksRef.current.onMoveNode(dragState.index, dragState.startX, dragState.startZ, newH);
                } else {
                    const ok = raycaster.ray.intersectPlane(dragPlane, hitPoint);
                    if (ok) {
                        const sx = Math.round(hitPoint.x / 50) * 50;
                        const sz = Math.round(hitPoint.z / 50) * 50;
                        callbacksRef.current.onMoveNode(dragState.index, sx, sz);
                    }
                }
            } else if (dragState.kind === 'model') {
                const dragModelId = dragState.id;
                const m = (draftRef.current.models ?? []).find((item) => item.id === dragModelId);
                if (!m) return;
                if (dragState.vertical) {
                    const dyPx = dragState.startClientY - ev.clientY;
                    const newY = Math.round(Math.max(1500, Math.min(8500, dragState.startY + dyPx * 14)) / 20) * 20;
                    callbacksRef.current.onMoveModel(m.id, m.x, newY, m.z);
                } else {
                    const ok = raycaster.ray.intersectPlane(dragPlane, hitPoint);
                    if (ok) {
                        const sx = Math.round((hitPoint.x + dragState.offsetX) / 50) * 50;
                        const sz = Math.round((hitPoint.z + dragState.offsetZ) / 50) * 50;
                        callbacksRef.current.onMoveModel(m.id, sx, m.y, sz);
                    }
                }
            }
        };

        const onPointerUp = (ev: PointerEvent) => {
            if (dragState) {
                dragState = null;
                isDraggingRef = false;
                controls.enabled = true;
                try {
                    renderer.domElement.releasePointerCapture(ev.pointerId);
                } catch {
                    // ignore
                }
                requestRender();
            }
        };

        const onPointerLeave = () => {
            ghostGroup.visible = false;
            previewLine.visible = false;
            hoverWorldRef.current = null;
            setHoverWorld(null);
            requestRender();
        };

        renderer.domElement.addEventListener('pointerdown', onPointerDown);
        renderer.domElement.addEventListener('pointermove', onPointerMove);
        renderer.domElement.addEventListener('pointerup', onPointerUp);
        renderer.domElement.addEventListener('pointerleave', onPointerLeave);

        const resizeObserver = new ResizeObserver(() => {
            if (disposed || !mount) return;
            const w = mount.clientWidth || 640;
            const h = mount.clientHeight || 420;
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
            requestRender();
        });
        resizeObserver.observe(mount);

        sceneApiRef.current = {
            requestRender,
            syncCourse: () => rebuildCourseGeometry(latestBuiltRef.current, latestTexOptsRef.current),
            syncInteractive: rebuildInteractive,
            applyCameraPreset,
        };

        // Initial build & fit
        rebuildCourseGeometry(latestBuiltRef.current, latestTexOptsRef.current);
        rebuildInteractive();
        applyCameraPreset('iso');

        return () => {
            disposed = true;
            cancelAnimationFrame(frameId);
            clearTimeout(frameId);
            resizeObserver.disconnect();
            renderer.domElement.removeEventListener('pointerdown', onPointerDown);
            renderer.domElement.removeEventListener('pointermove', onPointerMove);
            renderer.domElement.removeEventListener('pointerup', onPointerUp);
            renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
            controls.dispose();
            if (activeBuiltCourseMesh) activeBuiltCourseMesh.dispose();
            for (const entry of modelCacheMap.values()) disposeObject3D(entry.group);
            modelCacheMap.clear();
            envTex.dispose();
            disposeObject3D(scene);
            renderer.dispose();
            if (renderer.domElement.parentNode === mount) {
                mount.removeChild(renderer.domElement);
            }
        };
    }, []);

    const latestBuiltRef = useRef(builtCourse);
    latestBuiltRef.current = builtCourse;
    const latestTexOptsRef = useRef(texOpts);
    latestTexOptsRef.current = texOpts;

    // Sync rebuilt course mesh when course layout / textures / baseplate / skybox / validation changes
    useEffect(() => {
        sceneApiRef.current?.syncCourse();
    }, [
        builtCourse,
        texOpts.layoutMode,
        texOpts.baseplatePhotoDataUrl,
        texOpts.baseplateSize,
        texOpts.skyboxPngDataUrl,
        texOpts.roadTexturePreset,
        texOpts.customRoadTextureDataUrl,
        texOpts.wallTexturePreset,
        texOpts.customWallTextureDataUrl,
        draft.theme.sky,
        draft.theme.ground,
        draft.theme.road,
        draft.theme.wall,
        draft.theme.accent,
        draft.roadWidth,
        draft.controlPoints,
        draft.nodeHeights,
    ]);

    // Sync nodes, sector spline, and placed 3D models cleanly
    useEffect(() => {
        sceneApiRef.current?.syncInteractive();
    }, [draft.controlPoints, draft.nodeHeights, draft.features, draft.models, draft.customModelAssets, draft.theme.accent, selectedPt, selectedModelId]);

    const handlePresetClick = (preset: EditorCameraPreset) => {
        setCameraPreset(preset);
        sceneApiRef.current?.applyCameraPreset(preset);
    };

    return (
        <div
            ref={containerRef}
            className="relative rounded-2xl overflow-hidden border border-white/15 bg-zinc-950 h-[360px] sm:h-[420px] select-none"
        >
            {/* Dedicated Isolated Three.js Mount Container */}
            <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

            {/* Top-Left Camera Preset Switcher */}
            <div className="absolute top-2.5 left-2.5 z-10 flex items-center gap-1 bg-zinc-950/90 border border-white/15 rounded-xl p-1">
                {([
                    { id: 'iso', label: '3D Orbit' },
                    { id: 'top', label: 'Top View' },
                    { id: 'track', label: 'Node Cam' },
                ] as const).map((cam) => (
                    <button
                        key={cam.id}
                        type="button"
                        onClick={() => handlePresetClick(cam.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition ${
                            cameraPreset === cam.id
                                ? 'bg-amber-500 text-black'
                                : 'text-zinc-300 hover:text-white hover:bg-white/10'
                        }`}
                    >
                        {cam.label}
                    </button>
                ))}
            </div>

            {/* Bottom-Left Compact 3D Coordinate & U-Key Shortcut Bar */}
            <div className="absolute bottom-2.5 left-2.5 right-2.5 z-10 pointer-events-none flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="bg-zinc-950/90 border border-white/15 rounded-lg px-2.5 py-1 text-zinc-200 flex items-center gap-2">
                    <span className="font-mono font-bold text-cyan-300">U</span>
                    <span>Insert node at cursor</span>
                    <span aria-hidden="true" className="text-zinc-500">·</span>
                    <span>Drag node/model XZ</span>
                    <span aria-hidden="true" className="text-zinc-500">·</span>
                    <span>Shift+Drag Height (Y)</span>
                </div>
                {hoverWorld && (
                    <div className="bg-zinc-950/90 border border-white/15 rounded-lg px-2.5 py-1 font-mono tabular-nums text-zinc-300">
                        X:{hoverWorld.x} Y:{hoverWorld.y} Z:{hoverWorld.z}
                    </div>
                )}
            </div>
        </div>
    );
};
