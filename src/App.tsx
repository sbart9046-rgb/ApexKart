import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { GameRenderer, type CameraViewMode, type RacerRenderConfig } from './render/GameRenderer';
import type { CourseMeta, CourseTextureOptions } from './render/CourseMesh';
import { getSnesSkyboxDataUrl } from './render/skybox';
import { Sim, type CpuRacerSimConfig } from './engine/sim';
import { InputManager, BUTTON_ACCELERATE, BUTTON_BRAKE, BUTTON_DRIFT, BUTTON_ITEM, type RawPadState } from './engine/input';
import { AudioEngine, type AudioFrame } from './engine/audio';
import { MusicEngine } from './engine/music';
import { getMediaSync, hydrateAllMedia } from './engine/mediaStore';
import {
    DRIVER_SLOT,
    packCustomVehicleFiles,
    packVehicleFiles,
    vehicleSlot,
    type VehicleDataFile,
} from './engine/vehicleData';
import { CourseRules, type RulesMeta } from './engine/rules/course';
import { buildCourse, type BuiltCourse } from './engine/course/course';
import type { CenterlineSample } from './engine/cpu';
import { CUSTOM_TRACKS, SUNSET_GP, isBattleTrack } from './tracks/definitions';
import {
    customSpecToTrackDef,
    getGlobalCpuProfileOverride,
    saveGlobalCpuProfileOverride,
} from './tracks/customCourse';
import {
    BUILTIN_CHARACTER_MUSIC,
    BUILTIN_COUNTDOWN_GOS,
    BUILTIN_COUNTDOWN_TICKS,
    BUILTIN_FANFARES,
    BUILTIN_LICENSE_MUSIC,
    BUILTIN_RESULTS_JINGLES,
    BUILTIN_RESULTS_MUSIC,
    DEFAULT_CPU_PROFILE,
    DEFAULT_RESULTS_JINGLE_BY_TIER,
    DEFAULT_RESULTS_MUSIC_BY_TIER,
    clearCourseSkyboxOverride,
    deleteAudioClip,
    deleteCustomCourse,
    deleteCustomKart,
    deleteCustomMusicTrack,
    deleteLicenseSlot,
    deleteUserSkin,
    getResultsTierForRank,
    loadActiveLicenseIdx,
    loadAllAudioClips,
    loadAllCustomCourses,
    loadAllCustomKarts,
    loadAllMusicTracks,
    loadAllSkins,
    loadCourseSkyboxOverrides,
    loadCpuSetups,
    loadLicenses,
    loadOnlineCourseMusicOverrides,
    loadPlayerProfile,
    loadPlayerSkinId,
    loadSelectedCharacterMusicId,
    loadSelectedCountdownGoId,
    loadSelectedCountdownTickId,
    loadSelectedFanfareId,
    loadSelectedLicenseMusicId,
    loadSelectedMusicId,
    loadSelectedResultsJingleByTier,
    loadSelectedResultsMusicByTier,
    loadSelectedVehicleRef,
    loadTimeTrialRecord,
    saveActiveLicenseIdx,
    saveAudioClip,
    saveCourseSkyboxOverride,
    saveCpuSetups,
    saveCustomCourse,
    saveCustomKart,
    saveCustomMusicTrack,
    saveLicenseSlot,
    saveOnlineCourseMusicOverride,
    savePlayerProfile,
    savePlayerSkinId,
    saveSelectedCharacterMusicId,
    saveSelectedCountdownGoId,
    saveSelectedCountdownTickId,
    saveSelectedFanfareId,
    saveSelectedLicenseMusicId,
    saveSelectedMusicId,
    saveSelectedResultsJingleForTier,
    saveSelectedResultsMusicForTier,
    saveSelectedVehicleRef,
    saveTimeTrialRecord,
    saveUserSkin,
    type AudioClipSpec,
    type CpuDrivingProfile,
    type CpuRacerSetup,
    type CustomKartSpec,
    type CustomMusicTrack,
    type CustomTrackSpec,
    type GhostPoseSample,
    type LicenseSlot,
    type MinecraftSkinDef,
    type PlayerProfile,
    type ResultsTier,
} from './engine/customContent';
import {
    OnlineClient,
    type OnlineClientSnapshot,
    type OnlinePlayerProfile,
    type OnlineTelemetryPayload,
} from './engine/onlineClient';
import type { KartVisualState, RacerStanding } from './engine/types';
import type { VehicleId } from './engine/vehicles';
import { HudOverlay, type BattleHudInfo, type GameRaceMode } from './ui/HudOverlay';
import { LicenseSelectScreen } from './ui/LicenseSelectScreen';
import { CharacterSelectScreen } from './ui/CharacterSelectScreen';
import { MenuModal } from './ui/MenuModal';
import type { MinimapRacerDot } from './ui/Minimap';
import { OnlineLobbyModal } from './ui/OnlineLobbyModal';
import { RaceStudio, type StudioTabId } from './ui/RaceStudio';

import vehicleDataJson from '../public/data/vehicles/vehicles.json';

const VEHICLE_DATA = vehicleDataJson as unknown as VehicleDataFile;
const COMMON_FILES = packVehicleFiles(VEHICLE_DATA);
const BUILTIN_IDS = new Set<VehicleId>(['default_kart', 'buggy', 'ebike', 'robotaxi']);
const IDLE_PAD: RawPadState = { buttons: 0, stickXRaw: 7, stickYRaw: 7, trick: 0 };

function interpolateGhostState(
    samples: GhostPoseSample[],
    frame: number,
    fallbackPos: THREE.Vector3,
    fallbackRot: THREE.Quaternion,
): KartVisualState | null {
    if (samples.length === 0) return null;
    if (frame <= samples[0]!.f) {
        const s = samples[0]!;
        return {
            pos: new THREE.Vector3(s.p[0], s.p[1], s.p[2]),
            rot: new THREE.Quaternion(s.q[0], s.q[1], s.q[2], s.q[3]),
            wheels: [],
            driftDir: 0,
            mtTier: 0,
            mtChargeRatio: 0,
            boosting: false,
            wheelie: false,
            speed: 0,
        };
    }
    const last = samples[samples.length - 1]!;
    if (frame >= last.f) {
        return {
            pos: new THREE.Vector3(last.p[0], last.p[1], last.p[2]),
            rot: new THREE.Quaternion(last.q[0], last.q[1], last.q[2], last.q[3]),
            wheels: [],
            driftDir: 0,
            mtTier: 0,
            mtChargeRatio: 0,
            boosting: false,
            wheelie: false,
            speed: 0,
        };
    }

    // Binary search surrounding samples
    let lo = 0;
    let hi = samples.length - 1;
    while (lo + 1 < hi) {
        const mid = (lo + hi) >> 1;
        if (samples[mid]!.f <= frame) lo = mid;
        else hi = mid;
    }
    const a = samples[lo]!;
    const b = samples[hi]!;
    const span = Math.max(1, b.f - a.f);
    const alpha = Math.max(0, Math.min(1, (frame - a.f) / span));

    const pos = new THREE.Vector3(a.p[0], a.p[1], a.p[2]).lerp(new THREE.Vector3(b.p[0], b.p[1], b.p[2]), alpha);
    const rot = new THREE.Quaternion(a.q[0], a.q[1], a.q[2], a.q[3]).slerp(
        new THREE.Quaternion(b.q[0], b.q[1], b.q[2], b.q[3]),
        alpha,
    );

    return {
        pos: Number.isNaN(pos.x) ? fallbackPos.clone() : pos,
        rot: Number.isNaN(rot.x) ? fallbackRot.clone() : rot,
        wheels: [],
        driftDir: 0,
        mtTier: 0,
        mtChargeRatio: 0,
        boosting: false,
        wheelie: false,
        speed: 45,
    };
}

export default function App() {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    // Persistent customization libraries
    const [skins, setSkins] = useState<MinecraftSkinDef[]>(() => loadAllSkins());
    const [equippedSkinId, setEquippedSkinId] = useState<string>(() => loadPlayerSkinId());
    const [playerProfile, setPlayerProfile] = useState<PlayerProfile>(() => loadPlayerProfile());
    const [customKarts, setCustomKarts] = useState<CustomKartSpec[]>(() => loadAllCustomKarts());
    const [selectedVehicleRef, setSelectedVehicleRef] = useState<string>(() => loadSelectedVehicleRef());
    const [customCourses, setCustomCourses] = useState<CustomTrackSpec[]>(() => loadAllCustomCourses());
    const [musicTracks, setMusicTracks] = useState<CustomMusicTrack[]>(() => loadAllMusicTracks());
    const [selectedMusicId, setSelectedMusicId] = useState<string>(() => loadSelectedMusicId());

    const [fanfares, setFanfares] = useState<AudioClipSpec[]>(() => loadAllAudioClips('fanfare'));
    const [selectedFanfareId, setSelectedFanfareId] = useState<string>(() => loadSelectedFanfareId());
    const [countdownTicks, setCountdownTicks] = useState<AudioClipSpec[]>(() => loadAllAudioClips('countdown_tick'));
    const [selectedCountdownTickId, setSelectedCountdownTickId] = useState<string>(() => loadSelectedCountdownTickId());
    const [countdownGos, setCountdownGos] = useState<AudioClipSpec[]>(() => loadAllAudioClips('countdown_go'));
    const [selectedCountdownGoId, setSelectedCountdownGoId] = useState<string>(() => loadSelectedCountdownGoId());
    const [resultsJingles, setResultsJingles] = useState<AudioClipSpec[]>(() => loadAllAudioClips('results_jingle'));
    const [resultsJingleByTier, setResultsJingleByTier] = useState<Record<ResultsTier, string>>(() =>
        loadSelectedResultsJingleByTier(),
    );
    const [resultsMusicList, setResultsMusicList] = useState<AudioClipSpec[]>(() => loadAllAudioClips('results_music'));
    const [resultsMusicByTier, setResultsMusicByTier] = useState<Record<ResultsTier, string>>(() =>
        loadSelectedResultsMusicByTier(),
    );
    const [licenseMusicList, setLicenseMusicList] = useState<AudioClipSpec[]>(() => loadAllAudioClips('license_music'));
    const [selectedLicenseMusicId, setSelectedLicenseMusicId] = useState<string>(() => loadSelectedLicenseMusicId());
    const [characterMusicList, setCharacterMusicList] = useState<AudioClipSpec[]>(() => loadAllAudioClips('character_music'));
    const [selectedCharacterMusicId, setSelectedCharacterMusicId] = useState<string>(() =>
        loadSelectedCharacterMusicId(),
    );

    const [licenses, setLicenses] = useState<LicenseSlot[]>(() => loadLicenses());
    const [activeLicenseIdx, setActiveLicenseIdx] = useState<number>(() => loadActiveLicenseIdx());
    const [onlineMusicOverrides, setOnlineMusicOverrides] = useState<Record<string, string>>(() =>
        loadOnlineCourseMusicOverrides(),
    );
    const [courseSkyboxOverrides, setCourseSkyboxOverrides] = useState<Record<string, string>>(() =>
        loadCourseSkyboxOverrides(),
    );
    const [menuStep, setMenuStep] = useState<'license' | 'character' | 'menu'>('license');

    const [cpuSetups, setCpuSetups] = useState<CpuRacerSetup[]>(() => loadCpuSetups());
    const [globalCpuProfile, setGlobalCpuProfile] = useState<CpuDrivingProfile>(() => getGlobalCpuProfileOverride());

    // Race Mode & Online Lobby state
    const [raceMode, setRaceMode] = useState<GameRaceMode>('grand_prix');
    const [onlineLobbyOpen, setOnlineLobbyOpen] = useState(false);
    const onlineClientRef = useRef<OnlineClient>(new OnlineClient());
    const [onlineSnapshot, setOnlineSnapshot] = useState<OnlineClientSnapshot>(() =>
        onlineClientRef.current.getSnapshot(),
    );

    // Race UI & studio state
    const [gameState, setGameState] = useState<'start' | 'racing' | 'paused' | 'finished'>('start');
    const [selectedCourseId, setSelectedCourseId] = useState<string>(SUNSET_GP.id);
    const [currentCourseName, setCurrentCourseName] = useState<string>(SUNSET_GP.name);
    const [studioOpen, setStudioOpen] = useState(false);
    const [studioTab, setStudioTab] = useState<StudioTabId>('kart');

    const [cameraMode, setCameraMode] = useState<CameraViewMode>('chase');
    const [isMuted, setIsMuted] = useState(false);
    const [toast, setToast] = useState<string | null>(null);
    const [bestTimeTrialFrames, setBestTimeTrialFrames] = useState<number | null>(null);
    const [results, setResults] = useState<
        | {
              totalFrames: number;
              lapTimes: number[];
              standings: RacerStanding[];
              playerRank: number;
              isNewRecord?: boolean;
              battleScore?: number;
          }
        | undefined
    >(undefined);
    const [battleHud, setBattleHud] = useState<BattleHudInfo | null>(null);

    const [hudState, setHudState] = useState({
        lap: 1,
        maxLap: 3,
        rank: 1,
        totalRacers: 1,
        standings: [] as RacerStanding[],
        raceFrames: null as number | null,
        lapTimes: [] as number[],
        speed: 0,
        mtChargeRatio: 0,
        mtTier: 0,
        boosting: false,
        driftDir: 0,
        speedUps: 0,
        countdown: null as string | null,
    });
    const [playerPos, setPlayerPos] = useState<{ x: number; z: number; angle: number } | null>(null);
    const [racerDots, setRacerDots] = useState<MinimapRacerDot[]>([]);

    // Engine singletons & race refs
    const rendererRef = useRef<GameRenderer | null>(null);
    const audioRef = useRef<AudioEngine | null>(null);
    const musicRef = useRef<MusicEngine | null>(null);
    const simRef = useRef<Sim | null>(null);
    const inputRef = useRef<InputManager | null>(null);
    const builtCourseRef = useRef<BuiltCourse | null>(null);

    const ghostReplaySamplesRef = useRef<GhostPoseSample[]>([]);
    const recordedGhostRef = useRef<GhostPoseSample[]>([]);
    const lastGhostSampleFrameRef = useRef<number>(-99);
    const remoteTelemetryRef = useRef<Map<string, OnlineTelemetryPayload>>(new Map());
    const lastTelemetrySentMsRef = useRef<number>(0);

    const activePfpMapRef = useRef<{ player: string; cpus: string[] }>({ player: '', cpus: [] });
    const activeMinimapIconMapRef = useRef<{ player: string; cpus: string[]; remote: string[] }>({
        player: '',
        cpus: [],
        remote: [],
    });

    const touchSteerRef = useRef(0);
    const touchGasRef = useRef(false);
    const touchBrakeRef = useRef(false);
    const touchDriftRef = useRef(false);
    const triggerItemRef = useRef(false);
    const toastTimerRef = useRef<number | null>(null);

    const battleStateRef = useRef<{
        active: boolean;
        remainingSec: number;
        balloons: number[];
        scores: number[];
        hitCooldowns: number[];
    }>({
        active: false,
        remainingSec: 90,
        balloons: [],
        scores: [],
        hitCooldowns: [],
    });
    const activeLicenseIdxRef = useRef(activeLicenseIdx);
    activeLicenseIdxRef.current = activeLicenseIdx;
    const licensesRef = useRef(licenses);
    licensesRef.current = licenses;
    const onlineMusicOverridesRef = useRef(onlineMusicOverrides);
    onlineMusicOverridesRef.current = onlineMusicOverrides;

    const raceModeRef = useRef(raceMode);
    raceModeRef.current = raceMode;
    const selectedCourseIdRef = useRef(selectedCourseId);
    selectedCourseIdRef.current = selectedCourseId;
    const playerProfileRef = useRef(playerProfile);
    playerProfileRef.current = playerProfile;

    const showToast = useCallback((msg: string) => {
        setToast(msg);
        if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
    }, []);

    const activeFanfareClip =
        fanfares.find((f) => f.id === selectedFanfareId) ?? fanfares[0] ?? BUILTIN_FANFARES[0]!;
    const activeCountdownTickClip =
        countdownTicks.find((c) => c.id === selectedCountdownTickId) ?? countdownTicks[0] ?? BUILTIN_COUNTDOWN_TICKS[0]!;
    const activeCountdownGoClip =
        countdownGos.find((c) => c.id === selectedCountdownGoId) ?? countdownGos[0] ?? BUILTIN_COUNTDOWN_GOS[0]!;

    const resolveResultsJingle = (tier: ResultsTier) =>
        resultsJingles.find((f) => f.id === resultsJingleByTier[tier]) ?? resultsJingles[0] ?? BUILTIN_RESULTS_JINGLES[0]!;
    const resolveResultsMusic = (tier: ResultsTier) =>
        resultsMusicList.find((f) => f.id === resultsMusicByTier[tier]) ?? resultsMusicList[0] ?? BUILTIN_RESULTS_MUSIC[0]!;

    const activeResultsByTier: Record<ResultsTier, { jingle: AudioClipSpec; music: AudioClipSpec }> = {
        '1_2': { jingle: resolveResultsJingle('1_2'), music: resolveResultsMusic('1_2') },
        '3_4': { jingle: resolveResultsJingle('3_4'), music: resolveResultsMusic('3_4') },
        '5_8': { jingle: resolveResultsJingle('5_8'), music: resolveResultsMusic('5_8') },
    };

    const activeLicenseMusicClip =
        licenseMusicList.find((f) => f.id === selectedLicenseMusicId) ??
        licenseMusicList[0] ??
        BUILTIN_LICENSE_MUSIC[0]!;
    const activeCharacterMusicClip =
        characterMusicList.find((f) => f.id === selectedCharacterMusicId) ??
        characterMusicList[0] ??
        BUILTIN_CHARACTER_MUSIC[0]!;

    const activeClipsRef = useRef({
        fanfare: activeFanfareClip,
        countdownTick: activeCountdownTickClip,
        countdownGo: activeCountdownGoClip,
        resultsByTier: activeResultsByTier,
        licenseMusic: activeLicenseMusicClip,
        characterMusic: activeCharacterMusicClip,
    });
    activeClipsRef.current = {
        fanfare: activeFanfareClip,
        countdownTick: activeCountdownTickClip,
        countdownGo: activeCountdownGoClip,
        resultsByTier: activeResultsByTier,
        licenseMusic: activeLicenseMusicClip,
        characterMusic: activeCharacterMusicClip,
    };

    useEffect(() => {
        audioRef.current?.setCountdownClips(activeCountdownTickClip, activeCountdownGoClip);
    }, [activeCountdownTickClip, activeCountdownGoClip]);

    const recordLicenseProgress = useCallback((opts: { won?: boolean; trial?: boolean; vrDelta?: number }) => {
        const idx = activeLicenseIdxRef.current;
        const current = licensesRef.current[idx];
        if (!current) return;
        const updated: LicenseSlot = {
            ...current,
            empty: false,
            wins: current.wins + (opts.won ? 1 : 0),
            trialsCompleted: current.trialsCompleted + (opts.trial ? 1 : 0),
            vr: Math.max(1000, current.vr + (opts.vrDelta ?? 0)),
        };
        saveLicenseSlot(updated);
        setLicenses(loadLicenses());
    }, []);

    // Setup physics Sim + Three renderer + racers + ghost + online + music
    const setupRace = useCallback(
        (opts?: {
            courseId?: string;
            vehicleRef?: string;
            skinId?: string;
            musicId?: string;
            mode?: GameRaceMode;
            hostCustomCourseSpec?: CustomTrackSpec;
            remotePlayers?: OnlinePlayerProfile[];
            overrideCustomCourses?: CustomTrackSpec[];
            overrideCustomKarts?: CustomKartSpec[];
            overrideSkins?: MinecraftSkinDef[];
            overrideCpuSetups?: CpuRacerSetup[];
            overrideGlobalCpu?: CpuDrivingProfile;
            overrideProfile?: PlayerProfile;
            overrideMusicTracks?: CustomMusicTrack[];
            overrideCourseSkyboxes?: Record<string, string>;
        }) => {
            const canvas = canvasRef.current;
            if (!canvas) return;

            const cId = opts?.courseId ?? selectedCourseId;
            const vRef = opts?.vehicleRef ?? selectedVehicleRef;
            const sId = opts?.skinId ?? equippedSkinId;
            const modeToRun = opts?.mode ?? raceMode;
            const cList = opts?.overrideCustomCourses ?? customCourses;
            const kList = opts?.overrideCustomKarts ?? customKarts;
            const sList = opts?.overrideSkins ?? skins;
            const cpus = opts?.overrideCpuSetups ?? cpuSetups;
            const gCpu = opts?.overrideGlobalCpu ?? globalCpuProfile;
            const profile = opts?.overrideProfile ?? playerProfile;
            const mList = opts?.overrideMusicTracks ?? musicTracks;

            // 1. Resolve TrackDef & Texture Options & CPU Profile & Course Custom Audio
            const customCourse = opts?.hostCustomCourseSpec ?? cList.find((c) => c.id === cId);
            const builtinCourse = CUSTOM_TRACKS.find((t) => t.id === cId) ?? SUNSET_GP;

            let trackDef = builtinCourse;
            let texOpts: CourseTextureOptions | undefined;
            let cpuProfile: CpuDrivingProfile = gCpu;
            let raceMusicId = opts?.musicId ?? selectedMusicId;

            if (customCourse) {
                const conv = customSpecToTrackDef(customCourse);
                trackDef = conv.trackDef;
                texOpts = conv.texOpts;
                cpuProfile = customCourse.cpuProfile ?? DEFAULT_CPU_PROFILE;
                if (!opts?.musicId && customCourse.musicTrackId) {
                    raceMusicId = customCourse.musicTrackId;
                }
            }

            const skyboxMap = opts?.overrideCourseSkyboxes ?? courseSkyboxOverrides;
            const overrideSkyUrl = skyboxMap[cId];
            const builtinDefaultSkybox =
                (trackDef.extra as { defaultSkybox?: string } | undefined)?.defaultSkybox === 'snes'
                    ? getSnesSkyboxDataUrl()
                    : undefined;
            const resolvedSkyUrl = overrideSkyUrl || texOpts?.skyboxPngDataUrl || builtinDefaultSkybox;
            if (resolvedSkyUrl) {
                texOpts = {
                    ...(texOpts ?? {}),
                    skyboxPngDataUrl: resolvedSkyUrl,
                };
            }

            setCurrentCourseName(trackDef.name);
            const built = buildCourse(trackDef);
            builtCourseRef.current = built;

            // 2. Build Player Vehicle Physics Files & Render Config
            const playerSkin = sList.find((s) => s.id === sId) ?? sList[0];
            let simCommon = COMMON_FILES;
            let playerSlot = vehicleSlot('default_kart');
            let playerCustomSpec: CustomKartSpec | undefined;

            if (vRef.startsWith('custom:')) {
                const cid = vRef.slice(7);
                playerCustomSpec = kList.find((k) => k.id === cid) ?? kList[0];
                if (playerCustomSpec) {
                    simCommon = packCustomVehicleFiles(COMMON_FILES, VEHICLE_DATA, playerCustomSpec);
                    playerSlot = vehicleSlot(playerCustomSpec.vehicleClass === 'bike' ? 'ebike' : 'default_kart');
                }
            } else if (BUILTIN_IDS.has(vRef as VehicleId)) {
                playerSlot = vehicleSlot(vRef as VehicleId);
            }

            const pName = profile.playerName.trim() || 'You';
            const playerPfp = profile.pfpDataUrl || playerSkin?.dataUrl || '';
            const playerMinimapIcon =
                profile.minimapIconSource && profile.minimapIconSource !== 'pfp' && profile.minimapIconDataUrl
                    ? profile.minimapIconDataUrl
                    : playerPfp;
            const renderRacers: RacerRenderConfig[] = [
                {
                    vehicleRef: vRef,
                    driverType: 'minecraft',
                    skinDataUrl: playerSkin?.dataUrl,
                    customSpec: playerCustomSpec,
                    pfpDataUrl: playerPfp,
                    isPlayer: true,
                    name: pName,
                },
            ];

            // 3. Build CPU Racers (Grand Prix & Balloon Battle run CPUs; Time Trial & Online run 0 local CPUs)
            const hasCpus = modeToRun === 'grand_prix' || modeToRun === 'battle';
            const count = hasCpus
                ? Math.max(modeToRun === 'battle' ? 3 : 0, Math.min(7, cpuProfile.cpuCount))
                : 0;
            const cpuSimConfigs: CpuRacerSimConfig[] = [];
            const cpuPfps: string[] = [];
            const cpuMinimapIcons: string[] = [];

            battleStateRef.current = {
                active: modeToRun === 'battle',
                remainingSec: 90,
                balloons: Array.from({ length: 1 + count }, () => 3),
                scores: Array.from({ length: 1 + count }, () => 0),
                hitCooldowns: Array.from({ length: 1 + count }, () => 0),
            };
            setBattleHud(
                modeToRun === 'battle' ? { remainingSeconds: 90, playerBalloons: 3, playerScore: 0 } : null,
            );

            for (let i = 0; i < count; i++) {
                const setup = cpus[i] ?? {
                    name: `CPU ${i + 1}`,
                    skinId: sList[(i + 1) % sList.length]?.id ?? '',
                    vehicleRef: 'default_kart',
                };
                const cpuSkin = sList.find((s) => s.id === setup.skinId) ?? sList[(i + 1) % sList.length];
                let cpuSpec: CustomKartSpec | undefined;
                let cpuSlot = vehicleSlot('default_kart');
                if (setup.vehicleRef.startsWith('custom:')) {
                    cpuSpec = kList.find((k) => k.id === setup.vehicleRef.slice(7));
                    if (cpuSpec) {
                        cpuSlot = vehicleSlot(cpuSpec.vehicleClass === 'bike' ? 'ebike' : 'default_kart');
                        const sameSlotAsPlayer =
                            playerCustomSpec &&
                            (playerCustomSpec.vehicleClass === 'bike') === (cpuSpec.vehicleClass === 'bike');
                        if (!sameSlotAsPlayer) {
                            simCommon = packCustomVehicleFiles(simCommon, VEHICLE_DATA, cpuSpec);
                        }
                    }
                } else if (BUILTIN_IDS.has(setup.vehicleRef as VehicleId)) {
                    cpuSlot = vehicleSlot(setup.vehicleRef as VehicleId);
                }

                const spread = (i % 2 === 0 ? 1 : -1) * (0.28 + Math.floor(i / 2) * 0.14);
                cpuSimConfigs.push({
                    name: setup.name,
                    character: DRIVER_SLOT,
                    vehicle: cpuSlot,
                    driftIsAuto: false,
                    profile: cpuProfile,
                    laneSpread: spread,
                });

                const cPfp = setup.pfpDataUrl || cpuSkin?.dataUrl || '';
                const cMinimapIcon = setup.minimapIconDataUrl || cPfp;
                cpuPfps.push(cPfp);
                cpuMinimapIcons.push(cMinimapIcon);
                renderRacers.push({
                    vehicleRef: setup.vehicleRef,
                    driverType: 'minecraft',
                    skinDataUrl: cpuSkin?.dataUrl,
                    customSpec: cpuSpec,
                    pfpDataUrl: cPfp,
                    isPlayer: false,
                    name: setup.name,
                });
            }

            activePfpMapRef.current = { player: playerPfp, cpus: cpuPfps };
            activeMinimapIconMapRef.current = {
                player: playerMinimapIcon,
                cpus: cpuMinimapIcons,
                remote: (opts?.remotePlayers ?? []).map((rp) => rp.pfpDataUrl || ''),
            };

            // 4. Renderer setup (+ Ghost & Remote Online Racers)
            if (!rendererRef.current) {
                rendererRef.current = new GameRenderer(canvas);
            }
            rendererRef.current.setRacers(renderRacers);
            rendererRef.current.setCourse(built.kcl, built.meta as CourseMeta, trackDef.theme, texOpts);

            // Time Trial Ghost loading
            const ttRec = loadTimeTrialRecord(trackDef.id);
            setBestTimeTrialFrames(ttRec?.bestTotalFrames ?? null);
            recordedGhostRef.current = [];
            lastGhostSampleFrameRef.current = -99;
            if (modeToRun === 'time_trial' && ttRec && ttRec.ghostSamples.length > 1) {
                ghostReplaySamplesRef.current = ttRec.ghostSamples;
                rendererRef.current.setGhostRacer({
                    vehicleRef: vRef,
                    driverType: 'minecraft',
                    skinDataUrl: playerSkin?.dataUrl,
                    customSpec: playerCustomSpec,
                    pfpDataUrl: playerPfp,
                    isPlayer: false,
                    isGhost: true,
                    name: `Ghost (${ttRec.playerName})`,
                });
            } else {
                ghostReplaySamplesRef.current = [];
                rendererRef.current.setGhostRacer(null);
            }

            // Remote Multiplayer Racers
            if (modeToRun === 'online' && opts?.remotePlayers && opts.remotePlayers.length > 0) {
                rendererRef.current.setRemoteRacers(
                    opts.remotePlayers.map((rp) => ({
                        vehicleRef: rp.vehicleRef,
                        driverType: 'minecraft',
                        skinDataUrl: rp.skinDataUrl,
                        customSpec: rp.customKartSpec,
                        pfpDataUrl: rp.pfpDataUrl,
                        isPlayer: false,
                        name: rp.name,
                    })),
                );
            } else {
                rendererRef.current.setRemoteRacers([]);
            }

            // 5. Input & Audio & Music setup
            if (!inputRef.current) {
                inputRef.current = new InputManager(canvas);
            }
            if (!audioRef.current) {
                audioRef.current = new AudioEngine();
            }
            const voice =
                playerCustomSpec?.vehicleClass === 'bike' || vRef === 'ebike'
                    ? 'ebike'
                    : vRef === 'buggy' || vRef === 'default_kart' || vRef.startsWith('custom:')
                      ? 'putt'
                      : 'ev';
            audioRef.current.setEngineVoice(voice);
            audioRef.current.setCountdownClips(activeClipsRef.current.countdownTick, activeClipsRef.current.countdownGo);

            if (!musicRef.current) {
                musicRef.current = new MusicEngine();
            }

            // Priority: Online Room Course Music Override -> Course's custom uploaded audio -> Course/Global musicTrackId
            const onlineOverrideMusicId = modeToRun === 'online' ? onlineMusicOverridesRef.current[cId] : undefined;
            const onlineOverrideTrack = onlineOverrideMusicId
                ? mList.find((m) => m.id === onlineOverrideMusicId)
                : undefined;

            const courseAudioUrl =
                customCourse?.customCourseAudioDataUrl || getMediaSync(customCourse?.customCourseAudioMediaKey);

            if (onlineOverrideTrack) {
                musicRef.current.setTrack(onlineOverrideTrack);
            } else if (customCourse && courseAudioUrl) {
                musicRef.current.setTrack({
                    id: `course_audio_${customCourse.id}`,
                    name: customCourse.customCourseAudioName || `${customCourse.name} Theme`,
                    kind: 'audio',
                    bpm: 130,
                    waveform: 'square',
                    steps: [[], [], []],
                    audioDataUrl: courseAudioUrl,
                    audioMediaKey: customCourse.customCourseAudioMediaKey,
                });
            } else {
                const musicObj = mList.find((m) => m.id === raceMusicId) ?? mList[0];
                if (musicObj) {
                    musicRef.current.setTrack(musicObj);
                }
            }
            musicRef.current.setFinalLap(false);
            musicRef.current.setMuted(isMuted);

            // 6. Initialize Kinoko Physics Sim
            const courseFiles = new Map<string, Uint8Array>([
                ['course.kcl', built.kcl],
                ['course.kmp', built.kmp],
            ]);
            const sim = new Sim(simCommon, courseFiles);
            sim.laps = trackDef.laps;
            sim.vehicle = playerSlot;
            const centerline = ((built.meta as CourseMeta).centerline ?? []) as unknown as CenterlineSample[];
            sim.setCpuRacers(cpuSimConfigs, centerline, pName);

            if (built.meta?.segments) {
                sim.setRules(new CourseRules(built.meta as unknown as RulesMeta));
            }

            sim.start();
            simRef.current = sim;

            setHudState({
                lap: 1,
                maxLap: trackDef.laps,
                rank: 1,
                totalRacers: 1 + count + (opts?.remotePlayers?.length ?? 0),
                standings: [],
                raceFrames: null,
                lapTimes: [],
                speed: 0,
                mtChargeRatio: 0,
                mtTier: 0,
                boosting: false,
                driftDir: 0,
                speedUps: 0,
                countdown: null,
            });
            setResults(undefined);
            showToast(`${trackDef.name} Ready!`);
        },
        [
            courseSkyboxOverrides,
            cpuSetups,
            customCourses,
            customKarts,
            equippedSkinId,
            globalCpuProfile,
            isMuted,
            musicTracks,
            playerProfile,
            raceMode,
            selectedCourseId,
            selectedMusicId,
            selectedVehicleRef,
            showToast,
            skins,
        ],
    );

    // Initial setup + async IndexedDB hydration for large audio/photo/skybox/ghost blobs
    useEffect(() => {
        setupRace();

        let cancelled = false;
        void hydrateAllMedia().then(() => {
            if (cancelled) return;
            const hydratedCourses = loadAllCustomCourses();
            const hydratedKarts = loadAllCustomKarts();
            const hydratedCpuSetups = loadCpuSetups();
            const hydratedSkins = loadAllSkins();
            const hydratedTracks = loadAllMusicTracks();
            const hydratedProfile = loadPlayerProfile();
            const hydratedLicenses = loadLicenses();
            const hydratedSkyboxes = loadCourseSkyboxOverrides();
            setCustomCourses(hydratedCourses);
            setCustomKarts(hydratedKarts);
            setCpuSetups(hydratedCpuSetups);
            setSkins(hydratedSkins);
            setMusicTracks(hydratedTracks);
            setFanfares(loadAllAudioClips('fanfare'));
            setCountdownTicks(loadAllAudioClips('countdown_tick'));
            setCountdownGos(loadAllAudioClips('countdown_go'));
            setResultsJingles(loadAllAudioClips('results_jingle'));
            setResultsMusicList(loadAllAudioClips('results_music'));
            setLicenseMusicList(loadAllAudioClips('license_music'));
            setCharacterMusicList(loadAllAudioClips('character_music'));
            setLicenses(hydratedLicenses);
            setPlayerProfile(hydratedProfile);
            setCourseSkyboxOverrides(hydratedSkyboxes);

            setupRace({
                overrideCustomCourses: hydratedCourses,
                overrideCustomKarts: hydratedKarts,
                overrideCpuSetups: hydratedCpuSetups,
                overrideSkins: hydratedSkins,
                overrideMusicTracks: hydratedTracks,
                overrideProfile: hydratedProfile,
                overrideCourseSkyboxes: hydratedSkyboxes,
            });
        });

        return () => {
            cancelled = true;
            musicRef.current?.stop();
            onlineClientRef.current.disconnect();
            rendererRef.current?.dispose();
            rendererRef.current = null;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Subscribe to Online Multiplayer Client events
    useEffect(() => {
        const client = onlineClientRef.current;
        const unsubState = client.subscribe((snap) => setOnlineSnapshot(snap));
        const unsubEvent = client.onEvent((ev) => {
            if (ev.type === 'room:started') {
                const room = ev.room;
                const myId = client.getSnapshot().clientId;
                const remotePlayers = room.players.filter((p) => p.clientId !== myId);
                remoteTelemetryRef.current.clear();

                setRaceMode('online');
                setSelectedCourseId(room.courseId);
                setOnlineLobbyOpen(false);
                audioRef.current?.unlock();

                setupRace({
                    courseId: room.courseId,
                    mode: 'online',
                    hostCustomCourseSpec: room.customCourseSpec,
                    remotePlayers,
                });
                musicRef.current?.startWithFanfare(activeClipsRef.current.fanfare);
                setGameState('racing');
                showToast(`Online Race Started · Room ${room.id}!`);
            } else if (ev.type === 'player:telemetry') {
                remoteTelemetryRef.current.set(ev.clientId, ev.telemetry);
            } else if (ev.type === 'player:finished') {
                const finisher = ev.room.players.find((p) => p.clientId === ev.clientId);
                if (finisher) showToast(`${finisher.name} finished!`);
            }
        });

        return () => {
            unsubState();
            unsubEvent();
        };
    }, [setupRace, showToast]);

    // Sync local player's profile into active online lobby if connected in a room
    const buildLocalOnlineProfile = useCallback((): Partial<OnlinePlayerProfile> => {
        const skin = skins.find((s) => s.id === equippedSkinId) ?? skins[0];
        const customSpec = selectedVehicleRef.startsWith('custom:')
            ? customKarts.find((k) => k.id === selectedVehicleRef.slice(7))
            : undefined;
        return {
            name: playerProfile.playerName || 'Player',
            pfpDataUrl: playerProfile.pfpDataUrl,
            driverType: playerProfile.driverType,
            skinDataUrl: skin?.dataUrl,
            robloxAvatar: playerProfile.robloxAvatar,
            vehicleRef: selectedVehicleRef,
            customKartSpec: customSpec,
        };
    }, [customKarts, equippedSkinId, playerProfile, selectedVehicleRef, skins]);

    // Keep music play/pause & Select Licence / Characters menu music synced cleanly
    useEffect(() => {
        const music = musicRef.current;
        if (!music) return;
        if (studioOpen) {
            music.setPaused(true);
            return;
        }
        if (gameState === 'racing') {
            music.setPaused(false);
        } else if (gameState === 'paused') {
            music.setPaused(true);
        } else if (gameState === 'start') {
            const clip =
                menuStep === 'license' ? activeClipsRef.current.licenseMusic : activeClipsRef.current.characterMusic;
            music.playMenuLoop(clip);
        }
    }, [gameState, menuStep, studioOpen, selectedLicenseMusicId, selectedCharacterMusicId]);

    // Ensure Web Audio unlocks cleanly on the user's first pointer/key gesture so menu music begins automatically
    useEffect(() => {
        const wakeMenuAudio = () => {
            audioRef.current?.unlock();
            musicRef.current?.unlock();
            if (gameState === 'start' && !studioOpen && !onlineLobbyOpen) {
                const clip =
                    menuStep === 'license'
                        ? activeClipsRef.current.licenseMusic
                        : activeClipsRef.current.characterMusic;
                musicRef.current?.playMenuLoop(clip);
            }
        };
        window.addEventListener('pointerdown', wakeMenuAudio, { once: true });
        window.addEventListener('keydown', wakeMenuAudio, { once: true });
        return () => {
            window.removeEventListener('pointerdown', wakeMenuAudio);
            window.removeEventListener('keydown', wakeMenuAudio);
        };
    }, [gameState, menuStep, onlineLobbyOpen, studioOpen]);

    // Keyboard shortcuts
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (studioOpen || onlineLobbyOpen || e.repeat) return;
            if (e.code === 'KeyC') {
                if (rendererRef.current) {
                    const nextMode = rendererRef.current.cycleCameraMode();
                    setCameraMode(nextMode);
                    showToast(`Camera: ${nextMode.toUpperCase()}`);
                }
            } else if (e.code === 'KeyR' && (gameState === 'racing' || gameState === 'finished')) {
                setupRace();
                musicRef.current?.startWithFanfare(activeClipsRef.current.fanfare);
                setGameState('racing');
            } else if (e.code === 'Escape' || e.code === 'KeyP') {
                setGameState((prev) => (prev === 'racing' ? 'paused' : prev === 'paused' ? 'racing' : prev));
            } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyE') {
                triggerItemRef.current = true;
            }
        };

        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [gameState, onlineLobbyOpen, setupRace, showToast, studioOpen]);

    const handleStartRace = useCallback(() => {
        audioRef.current?.unlock();
        setupRace();
        musicRef.current?.startWithFanfare(activeClipsRef.current.fanfare);
        setGameState('racing');
    }, [setupRace]);

    // Fixed 59.94 Hz Kinoko physics loop + post-race auto-drive + Time Trial ghost + Online telemetry
    useEffect(() => {
        let animId: number;
        let lastTime = performance.now();
        let accumulator = 0;
        const PHYSICS_STEP_MS = 1000 / 59.94;

        const loop = (now: number) => {
            animId = requestAnimationFrame(loop);

            const dt = Math.min(100, now - lastTime);
            lastTime = now;

            const sim = simRef.current;
            const renderer = rendererRef.current;
            const audio = audioRef.current;
            const input = inputRef.current;

            if (!sim || !renderer || !input) return;

            const shouldStepSim = (gameState === 'racing' || gameState === 'finished') && !studioOpen;
            if (shouldStepSim) {
                accumulator += dt;

                while (accumulator >= PHYSICS_STEP_MS) {
                    accumulator -= PHYSICS_STEP_MS;

                    let pad = IDLE_PAD;
                    if (gameState === 'racing') {
                        pad = input.sample();
                        if (touchGasRef.current) pad.buttons |= BUTTON_ACCELERATE;
                        if (touchBrakeRef.current) pad.buttons |= BUTTON_BRAKE;
                        if (touchDriftRef.current) pad.buttons |= BUTTON_DRIFT;
                        if (touchSteerRef.current !== 0) {
                            pad.stickXRaw = touchSteerRef.current < 0 ? 0 : 14;
                        }
                        if (triggerItemRef.current) {
                            pad.buttons |= BUTTON_ITEM;
                            triggerItemRef.current = false;
                        }
                    }

                    sim.step(pad);

                    // Time Trial Ghost Sampling
                    const frame = sim.frame();
                    if (
                        gameState === 'racing' &&
                        raceModeRef.current === 'time_trial' &&
                        sim.racing() &&
                        frame - lastGhostSampleFrameRef.current >= 3
                    ) {
                        lastGhostSampleFrameRef.current = frame;
                        const kp = sim.kartPos();
                        const kr = sim.kartRot();
                        recordedGhostRef.current.push({
                            f: frame,
                            p: [kp.x, kp.y, kp.z],
                            q: [kr.x, kr.y, kr.z, kr.w],
                        });
                    }

                    if (gameState === 'racing') {
                        for (const ev of sim.events) {
                            audio?.event(ev);

                            if (ev.type === 'startBoost') showToast('ROCKET START!');
                            else if (ev.type === 'mtCharged') showToast('MINI-TURBO CHARGED!');
                            else if (ev.type === 'mtBoost') showToast('TURBO BOOST!');
                            else if (ev.type === 'dashPanel') showToast('BOOST PANEL!');
                            else if (ev.type === 'speedUp') showToast('SPEED-UP ACTIVATED!');
                            else if (ev.type === 'trickLand') showToast('TRICK LANDED! +BOOST');
                            else if (ev.type === 'lap') {
                                if (ev.final) musicRef.current?.setFinalLap(true);
                                showToast(ev.final ? 'FINAL LAP!' : `LAP ${ev.lap} COMPLETE!`);
                            } else if (ev.type === 'finish') {
                                const view = sim.view(1.0);
                                const totalFrames = view.hud.raceFrames ?? 0;

                                // Post-race Auto-Drive + Placement-Tier Results Jingle -> Results Music!
                                sim.enablePlayerAutoDrive(true);
                                audio?.quiet();
                                let effectiveRank = view.hud.rank;
                                if (raceModeRef.current === 'online') {
                                    const onlineSnapAtFinish = onlineClientRef.current.getSnapshot();
                                    const remoteAhead =
                                        onlineSnapAtFinish.room?.players.filter(
                                            (p) => p.clientId !== onlineSnapAtFinish.clientId && p.finished,
                                        ).length ?? 0;
                                    effectiveRank = Math.max(effectiveRank, 1 + remoteAhead);
                                }
                                const finishTier = getResultsTierForRank(effectiveRank);
                                const tierAudio = activeClipsRef.current.resultsByTier[finishTier];
                                musicRef.current?.playResultsSequence(tierAudio.jingle, tierAudio.music);

                                let isNewRecord = false;
                                if (raceModeRef.current === 'time_trial' && totalFrames > 0) {
                                    const cId = selectedCourseIdRef.current;
                                    const prevBest = loadTimeTrialRecord(cId);
                                    if (!prevBest || totalFrames < prevBest.bestTotalFrames) {
                                        isNewRecord = true;
                                        const bestLap =
                                            view.hud.lapTimes.length > 0 ? Math.min(...view.hud.lapTimes) : null;
                                        saveTimeTrialRecord({
                                            courseId: cId,
                                            bestTotalFrames: totalFrames,
                                            bestLapFrames: bestLap,
                                            playerName: playerProfileRef.current.playerName || 'Player',
                                            updatedAt: Date.now(),
                                            ghostSamples: recordedGhostRef.current,
                                        });
                                        setBestTimeTrialFrames(totalFrames);
                                    }
                                    recordLicenseProgress({ trial: true, vrDelta: isNewRecord ? 35 : 15 });
                                } else if (raceModeRef.current === 'grand_prix') {
                                    recordLicenseProgress({
                                        won: effectiveRank === 1,
                                        vrDelta: effectiveRank === 1 ? 65 : effectiveRank <= 3 ? 25 : 5,
                                    });
                                }

                                if (raceModeRef.current === 'online') {
                                    onlineClientRef.current.sendFinish(totalFrames);
                                    recordLicenseProgress({
                                        won: effectiveRank === 1,
                                        vrDelta: effectiveRank === 1 ? 80 : 20,
                                    });
                                }

                                showToast(isNewRecord ? 'NEW TIME TRIAL RECORD!' : 'RACE FINISH! AUTO-DRIVE ON');
                                setGameState('finished');
                                const enriched = view.hud.standings.map((s) => ({
                                    ...s,
                                    pfpDataUrl:
                                        s.isPlayer
                                            ? activePfpMapRef.current.player
                                            : (activePfpMapRef.current.cpus[s.racerIdx - 1] ?? ''),
                                }));
                                setResults({
                                    totalFrames,
                                    lapTimes: view.hud.lapTimes,
                                    standings: enriched,
                                    playerRank: effectiveRank,
                                    isNewRecord,
                                });
                            }
                        }
                    }
                    sim.events.length = 0;

                    // Balloon Battle Countdown + Bump/Boost Clash Detection
                    if (gameState === 'racing' && raceModeRef.current === 'battle' && sim.racing()) {
                        const b = battleStateRef.current;
                        const dtSec = PHYSICS_STEP_MS * 0.001;
                        b.remainingSec = Math.max(0, b.remainingSec - dtSec);
                        for (let i = 0; i < b.hitCooldowns.length; i++) {
                            if (b.hitCooldowns[i]! > 0) b.hitCooldowns[i] = Math.max(0, b.hitCooldowns[i]! - dtSec);
                        }

                        const snapView = sim.view(1.0);
                        const karts = snapView.karts;
                        const pKart = karts[0];
                        if (pKart && b.hitCooldowns[0] === 0) {
                            const popRadiusSq = pKart.boosting ? 260 * 260 : 175 * 175;
                            for (let ci = 1; ci < karts.length; ci++) {
                                if ((b.hitCooldowns[ci] ?? 0) > 0) continue;
                                const ck = karts[ci]!;
                                const dx = ck.pos.x - pKart.pos.x;
                                const dy = ck.pos.y - pKart.pos.y;
                                const dz = ck.pos.z - pKart.pos.z;
                                if (dx * dx + dy * dy + dz * dz < popRadiusSq) {
                                    b.hitCooldowns[0] = 1.6;
                                    b.hitCooldowns[ci] = 2.4;
                                    if (pKart.boosting || pKart.speed >= ck.speed * 0.88) {
                                        b.scores[0] = (b.scores[0] ?? 0) + 1;
                                        b.balloons[ci] = Math.max(1, (b.balloons[ci] ?? 3) - 1);
                                        showToast('BALLOON POPPED! +1 PT');
                                    } else {
                                        b.scores[ci] = (b.scores[ci] ?? 0) + 1;
                                        b.balloons[0] = Math.max(1, (b.balloons[0] ?? 3) - 1);
                                        showToast('OUCH! LOST A BALLOON!');
                                    }
                                    break;
                                }
                            }
                        }

                        if (b.remainingSec <= 0) {
                            sim.enablePlayerAutoDrive(true);
                            audio?.quiet();
                            const sorted = snapView.hud.standings
                                .map((s) => {
                                    const score = b.scores[s.racerIdx] ?? 0;
                                    const bl = b.balloons[s.racerIdx] ?? 3;
                                    return {
                                        ...s,
                                        completion: score * 10 + bl,
                                        pfpDataUrl: s.isPlayer
                                            ? activePfpMapRef.current.player
                                            : (activePfpMapRef.current.cpus[s.racerIdx - 1] ?? ''),
                                        _score: score,
                                    };
                                })
                                .sort((x, y) => y.completion - x.completion);
                            sorted.forEach((s, idx) => {
                                s.rank = idx + 1;
                            });
                            const pRank = sorted.find((s) => s.isPlayer)?.rank ?? 1;
                            const battleTier = getResultsTierForRank(pRank);
                            const battleAudio = activeClipsRef.current.resultsByTier[battleTier];
                            musicRef.current?.playResultsSequence(battleAudio.jingle, battleAudio.music);
                            const pScore = b.scores[0] ?? 0;
                            recordLicenseProgress({ won: pRank === 1, vrDelta: pRank === 1 ? 75 : 20 });
                            setGameState('finished');
                            setResults({
                                totalFrames: snapView.hud.raceFrames ?? 5400,
                                lapTimes: [],
                                standings: sorted,
                                playerRank: pRank,
                                battleScore: pScore,
                            });
                            showToast(pRank === 1 ? 'BATTLE VICTORY!' : 'TIME UP · BATTLE COMPLETE!');
                            break;
                        }
                    }
                }
            } else {
                audio?.quiet();
            }

            if (gameState === 'finished') {
                audio?.quiet();
            }

            const lerp = accumulator / PHYSICS_STEP_MS;
            const view = sim.view(lerp);

            // Compute Ghost state (Time Trial)
            let ghostState: KartVisualState | null = null;
            if (raceModeRef.current === 'time_trial' && ghostReplaySamplesRef.current.length > 1) {
                ghostState = interpolateGhostState(
                    ghostReplaySamplesRef.current,
                    sim.frame(),
                    view.kart.pos,
                    view.kart.rot,
                );
            }

            // Compute Online Telemetry Broadcast & Remote Karts
            const remoteKarts: KartVisualState[] = [];
            const onlineSnap = onlineClientRef.current.getSnapshot();
            let mergedStandings: RacerStanding[] = view.hud.standings.map((s) => ({
                ...s,
                pfpDataUrl: s.isPlayer
                    ? activePfpMapRef.current.player
                    : (activePfpMapRef.current.cpus[s.racerIdx - 1] ?? ''),
            }));

            if (raceModeRef.current === 'online' && onlineSnap.room) {
                if (gameState === 'racing' && now - lastTelemetrySentMsRef.current >= 50) {
                    lastTelemetrySentMsRef.current = now;
                    onlineClientRef.current.sendTelemetry({
                        pos: [view.kart.pos.x, view.kart.pos.y, view.kart.pos.z],
                        rot: [view.kart.rot.x, view.kart.rot.y, view.kart.rot.z, view.kart.rot.w],
                        wheels: view.kart.wheels.map((w) => [w.x, w.y, w.z]),
                        speed: view.kart.speed,
                        steer: view.kart.steer ?? 0,
                        driftDir: view.kart.driftDir,
                        mtTier: view.kart.mtTier,
                        mtChargeRatio: view.kart.mtChargeRatio,
                        boosting: view.kart.boosting,
                        wheelie: view.kart.wheelie,
                        airborne: Boolean(view.kart.airborne),
                        lap: view.hud.lap,
                        completion: view.hud.standings[0]?.completion ?? 0,
                    });
                }

                const remotePeers = onlineSnap.room.players.filter((p) => p.clientId !== onlineSnap.clientId);
                const list: RacerStanding[] = [
                    {
                        racerIdx: 0,
                        name: playerProfileRef.current.playerName || 'You',
                        pfpDataUrl: activePfpMapRef.current.player,
                        isPlayer: true,
                        rank: 1,
                        lap: Math.min(view.hud.maxLap, Math.max(1, view.hud.lap)),
                        completion: view.hud.standings[0]?.completion ?? 0,
                        finished: gameState === 'finished',
                        finishFrames: gameState === 'finished' ? (view.hud.raceFrames ?? 0) : null,
                    },
                ];

                remotePeers.forEach((rp, idx) => {
                    const t = remoteTelemetryRef.current.get(rp.clientId);
                    if (t) {
                        remoteKarts.push({
                            pos: new THREE.Vector3(t.pos[0], t.pos[1], t.pos[2]),
                            rot: new THREE.Quaternion(t.rot[0], t.rot[1], t.rot[2], t.rot[3]),
                            wheels: (t.wheels ?? []).map((w) => new THREE.Vector3(w[0], w[1], w[2])),
                            driftDir: t.driftDir,
                            mtTier: t.mtTier,
                            mtChargeRatio: t.mtChargeRatio,
                            boosting: t.boosting,
                            wheelie: t.wheelie,
                            airborne: t.airborne,
                            steer: t.steer,
                            speed: t.speed,
                        });
                    } else {
                        remoteKarts.push({
                            pos: view.kart.pos.clone().add(new THREE.Vector3((idx + 1) * 140, 0, -240)),
                            rot: view.kart.rot.clone(),
                            wheels: [],
                            driftDir: 0,
                            mtTier: 0,
                            mtChargeRatio: 0,
                            boosting: false,
                            wheelie: false,
                            speed: 0,
                        });
                    }
                    list.push({
                        racerIdx: 100 + idx,
                        name: rp.name,
                        pfpDataUrl: rp.pfpDataUrl,
                        isPlayer: false,
                        rank: 1,
                        lap: t?.lap ?? 1,
                        completion: t?.completion ?? 0,
                        finished: rp.finished,
                        finishFrames: rp.finishFrames,
                    });
                });

                list.sort((x, y) => {
                    if (x.finished && y.finished) return (x.finishFrames ?? 0) - (y.finishFrames ?? 0);
                    if (x.finished) return -1;
                    if (y.finished) return 1;
                    return y.completion - x.completion;
                });
                list.forEach((s, i) => {
                    s.rank = i + 1;
                });
                mergedStandings = list;
            }

            if (audio && gameState === 'racing' && !studioOpen) {
                const audioFrame: AudioFrame = {
                    speed: view.kart.speed,
                    throttle: view.kart.throttle ?? false,
                    grounded: !(view.kart.airborne ?? false),
                    drifting: view.kart.driftDir !== 0,
                    mtChargeRatio: view.kart.mtChargeRatio,
                    boosting: view.kart.boosting,
                    offroad: false,
                    racing: view.hud.countdown === null,
                };
                audio.update(audioFrame);
            }

            renderer.render(
                {
                    kart: view.kart,
                    karts: view.karts,
                    camera: view.camera,
                    ghost: ghostState,
                    remoteKarts,
                },
                now * 0.001,
            );

            const playerRank = mergedStandings.find((s) => s.isPlayer)?.rank ?? view.hud.rank;

            setHudState({
                lap: view.hud.lap,
                maxLap: view.hud.maxLap,
                rank: playerRank,
                totalRacers: Math.max(view.hud.totalRacers, mergedStandings.length),
                standings: mergedStandings,
                raceFrames: view.hud.raceFrames,
                lapTimes: view.hud.lapTimes,
                speed: view.kart.speed,
                mtChargeRatio: view.kart.mtChargeRatio,
                mtTier: view.kart.mtTier,
                boosting: view.kart.boosting,
                driftDir: view.kart.driftDir,
                speedUps: view.hud.speedUps,
                countdown: gameState === 'finished' ? null : view.hud.countdown,
            });

            if (raceModeRef.current === 'battle' && battleStateRef.current.active) {
                const b = battleStateRef.current;
                setBattleHud({
                    remainingSeconds: b.remainingSec,
                    playerBalloons: b.balloons[0] ?? 3,
                    playerScore: b.scores[0] ?? 0,
                });
            }

            setPlayerPos({
                x: view.kart.pos.x,
                z: view.kart.pos.z,
                angle: 0,
            });

            const dots: MinimapRacerDot[] = view.karts.map((k, idx) => ({
                x: k.pos.x,
                z: k.pos.z,
                isPlayer: idx === 0,
                iconUrl:
                    idx === 0
                        ? activeMinimapIconMapRef.current.player
                        : activeMinimapIconMapRef.current.cpus[idx - 1] || activePfpMapRef.current.cpus[idx - 1],
            }));
            remoteKarts.forEach((rk, rIdx) => {
                dots.push({
                    x: rk.pos.x,
                    z: rk.pos.z,
                    isPlayer: false,
                    iconUrl: activeMinimapIconMapRef.current.remote[rIdx],
                });
            });
            if (ghostState) {
                dots.push({ x: ghostState.pos.x, z: ghostState.pos.z, isPlayer: false });
            }
            setRacerDots(dots);
        };

        animId = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(animId);
    }, [gameState, recordLicenseProgress, showToast, studioOpen]);

    const handleToggleSound = () => {
        const next = !isMuted;
        setIsMuted(next);
        audioRef.current?.setMuted(next);
        musicRef.current?.setMuted(next);
        if (!next) {
            audioRef.current?.unlock();
            musicRef.current?.unlock();
        }
        showToast(next ? 'Audio Muted' : 'Audio On');
    };

    const handleCycleCamera = () => {
        if (!rendererRef.current) return;
        const next = rendererRef.current.cycleCameraMode();
        setCameraMode(next);
        showToast(`Camera: ${next.toUpperCase()}`);
    };

    const activeCustomCourse = customCourses.find((c) => c.id === selectedCourseId);
    const activeCpuCount = activeCustomCourse?.cpuProfile.cpuCount ?? globalCpuProfile.cpuCount;

    const handleSelectLicense = (slotIdx: number) => {
        const slot = licenses[slotIdx];
        if (!slot || slot.empty) return;
        setActiveLicenseIdx(slotIdx);
        saveActiveLicenseIdx(slotIdx);
        setPlayerProfile(slot.profile);
        savePlayerProfile(slot.profile);
        setEquippedSkinId(slot.equippedSkinId);
        savePlayerSkinId(slot.equippedSkinId);
        setSelectedVehicleRef(slot.selectedVehicleRef);
        saveSelectedVehicleRef(slot.selectedVehicleRef);
        setupRace({
            overrideProfile: slot.profile,
            skinId: slot.equippedSkinId,
            vehicleRef: slot.selectedVehicleRef,
        });
        setMenuStep('character');
    };

    return (
        <div className="relative w-screen h-screen overflow-hidden bg-zinc-950 select-none">
            <canvas ref={canvasRef} className="w-full h-full block focus:outline-none" tabIndex={0} />

            {gameState !== 'start' && (
                <HudOverlay
                    courseName={currentCourseName}
                    courseMeta={builtCourseRef.current?.meta as CourseMeta}
                    raceMode={raceMode}
                    battleHud={battleHud}
                    bestTimeTrialFrames={bestTimeTrialFrames}
                    onlineRoomCode={onlineSnapshot.room?.id ?? null}
                    playerName={playerProfile.playerName || 'You'}
                    playerPfpDataUrl={playerProfile.pfpDataUrl}
                    playerPos={playerPos}
                    racerDots={racerDots}
                    lap={hudState.lap}
                    maxLap={hudState.maxLap}
                    rank={hudState.rank}
                    totalRacers={hudState.totalRacers}
                    standings={hudState.standings}
                    raceFrames={hudState.raceFrames}
                    lapTimes={hudState.lapTimes}
                    speed={hudState.speed}
                    mtChargeRatio={hudState.mtChargeRatio}
                    mtTier={hudState.mtTier}
                    boosting={hudState.boosting}
                    driftDir={hudState.driftDir}
                    speedUps={hudState.speedUps}
                    countdown={hudState.countdown}
                    toast={toast}
                    cameraMode={cameraMode}
                    isMuted={isMuted}
                    onToggleSound={handleToggleSound}
                    onCycleCamera={handleCycleCamera}
                    onRestart={handleStartRace}
                    onPause={() => setGameState((prev) => (prev === 'racing' ? 'paused' : prev === 'paused' ? 'racing' : prev))}
                    onUseSpeedUp={() => {
                        triggerItemRef.current = true;
                    }}
                    onTouchSteer={(dir) => {
                        touchSteerRef.current = dir;
                    }}
                    onTouchThrottle={(on) => {
                        touchGasRef.current = on;
                    }}
                    onTouchBrake={(on) => {
                        touchBrakeRef.current = on;
                    }}
                    onTouchDrift={(on) => {
                        touchDriftRef.current = on;
                    }}
                />
            )}

            {/* Screen 1: Classic 4-Slot Select Licence */}
            {gameState === 'start' && menuStep === 'license' && !studioOpen && !onlineLobbyOpen && (
                <LicenseSelectScreen
                    licenses={licenses}
                    activeLicenseIdx={activeLicenseIdx}
                    skins={skins}
                    isMuted={isMuted}
                    licenseMusicName={activeLicenseMusicClip.name}
                    onSelectAndEnter={handleSelectLicense}
                    onSaveLicense={(slot) => {
                        saveLicenseSlot(slot);
                        const next = loadLicenses();
                        setLicenses(next);
                        if (slot.slotIdx === activeLicenseIdx) {
                            setPlayerProfile(slot.profile);
                            savePlayerProfile(slot.profile);
                        }
                    }}
                    onDeleteLicense={(idx) => {
                        deleteLicenseSlot(idx);
                        setLicenses(loadLicenses());
                    }}
                    onOpenAudioStudio={() => {
                        setStudioTab('music');
                        setStudioOpen(true);
                    }}
                    onToggleSound={handleToggleSound}
                    onToast={showToast}
                />
            )}

            {/* Screen 2: Classic Characters Select */}
            {gameState === 'start' && menuStep === 'character' && !studioOpen && !onlineLobbyOpen && (
                <CharacterSelectScreen
                    skins={skins}
                    equippedSkinId={equippedSkinId}
                    playerProfile={playerProfile}
                    isMuted={isMuted}
                    characterMusicName={activeCharacterMusicClip.name}
                    onSelectSkin={(id) => {
                        setEquippedSkinId(id);
                        savePlayerSkinId(id);
                        const cur = licenses[activeLicenseIdx];
                        if (cur && !cur.empty) {
                            saveLicenseSlot({ ...cur, equippedSkinId: id });
                            setLicenses(loadLicenses());
                        }
                        setupRace({ skinId: id });
                    }}
                    onBackToLicense={() => setMenuStep('license')}
                    onContinueToRaceMenu={() => setMenuStep('menu')}
                    onOpenSkinStudio={() => {
                        setStudioTab('skin');
                        setStudioOpen(true);
                    }}
                    onOpenSkinPlace={() => {
                        setStudioTab('skin_place');
                        setStudioOpen(true);
                    }}
                    onOpenAudioStudio={() => {
                        setStudioTab('music');
                        setStudioOpen(true);
                    }}
                    onToggleSound={handleToggleSound}
                />
            )}

            {/* Screen 3: Cups, Battle/GP/TimeTrial/Online, Vehicle Select & Results */}
            {(gameState === 'paused' || gameState === 'finished' || (gameState === 'start' && menuStep === 'menu')) &&
                !studioOpen &&
                !onlineLobbyOpen && (
                    <MenuModal
                        mode={gameState}
                    raceMode={raceMode}
                    selectedCourseId={selectedCourseId}
                    selectedVehicleRef={selectedVehicleRef}
                    equippedSkinId={equippedSkinId}
                    playerProfile={playerProfile}
                    skins={skins}
                    customKarts={customKarts}
                    customCourses={customCourses}
                    musicTracks={musicTracks}
                    selectedMusicId={selectedMusicId}
                    selectedFanfareName={activeFanfareClip.name}
                    selectedResultsAudioLabel={(() => {
                        const tier = results ? getResultsTierForRank(results.playerRank) : '1_2';
                        const pair = activeResultsByTier[tier];
                        return `${pair.jingle.name} -> ${pair.music.name}`;
                    })()}
                    cpuCount={activeCpuCount}
                    bestTimeTrialFrames={bestTimeTrialFrames}
                    onlineRoomCode={onlineSnapshot.room?.id ?? null}
                    onChangeRaceMode={(nextMode) => {
                        setRaceMode(nextMode);
                        setupRace({ mode: nextMode });
                    }}
                    onOpenOnlineLobby={() => setOnlineLobbyOpen(true)}
                    onSelectCourse={(id) => {
                        setSelectedCourseId(id);
                        const t = CUSTOM_TRACKS.find((tr) => tr.id === id);
                        const nextMode =
                            isBattleTrack(t) && raceMode !== 'online'
                                ? 'battle'
                                : !isBattleTrack(t) && raceMode === 'battle'
                                  ? 'grand_prix'
                                  : raceMode;
                        if (nextMode !== raceMode) setRaceMode(nextMode);
                        const defaultCourseMusic = (t?.extra as { defaultMusicId?: string } | undefined)
                            ?.defaultMusicId;
                        if (defaultCourseMusic && musicTracks.some((m) => m.id === defaultCourseMusic)) {
                            setSelectedMusicId(defaultCourseMusic);
                            saveSelectedMusicId(defaultCourseMusic);
                        }
                        setupRace({
                            courseId: id,
                            mode: nextMode,
                            ...(defaultCourseMusic ? { musicId: defaultCourseMusic } : {}),
                        });
                    }}
                    onSelectVehicle={(ref) => {
                        setSelectedVehicleRef(ref);
                        saveSelectedVehicleRef(ref);
                        const cur = licenses[activeLicenseIdx];
                        if (cur && !cur.empty) {
                            saveLicenseSlot({ ...cur, selectedVehicleRef: ref });
                            setLicenses(loadLicenses());
                        }
                        setupRace({ vehicleRef: ref });
                    }}
                    onSelectSkin={(id) => {
                        setEquippedSkinId(id);
                        savePlayerSkinId(id);
                        setupRace({ skinId: id });
                    }}
                    onSelectMusic={(id) => {
                        setSelectedMusicId(id);
                        saveSelectedMusicId(id);
                        setupRace({ musicId: id });
                    }}
                    onOpenStudio={(tab) => {
                        setStudioTab(tab);
                        setStudioOpen(true);
                    }}
                    onOpenLicenseSelect={() => {
                        setGameState('start');
                        setMenuStep('license');
                    }}
                    onOpenCharacterSelect={() => {
                        setGameState('start');
                        setMenuStep('character');
                    }}
                    courseSkyboxUrl={
                        courseSkyboxOverrides[selectedCourseId] ||
                        customCourses.find((c) => c.id === selectedCourseId)?.skyboxPngDataUrl ||
                        ((
                            CUSTOM_TRACKS.find((tr) => tr.id === selectedCourseId)?.extra as
                                | { defaultSkybox?: string }
                                | undefined
                        )?.defaultSkybox === 'snes'
                            ? getSnesSkyboxDataUrl()
                            : undefined)
                    }
                    hasCustomCourseSkybox={Boolean(courseSkyboxOverrides[selectedCourseId])}
                    onUploadCourseSkybox={(courseId, pngDataUrl) => {
                        saveCourseSkyboxOverride(courseId, pngDataUrl);
                        const nextMap = { ...courseSkyboxOverrides, [courseId]: pngDataUrl };
                        setCourseSkyboxOverrides(nextMap);
                        setupRace({ courseId, overrideCourseSkyboxes: nextMap });
                        showToast('Custom Skybox PNG applied!');
                    }}
                    onResetCourseSkybox={(courseId) => {
                        clearCourseSkyboxOverride(courseId);
                        const nextMap = { ...courseSkyboxOverrides };
                        delete nextMap[courseId];
                        setCourseSkyboxOverrides(nextMap);
                        setupRace({ courseId, overrideCourseSkyboxes: nextMap });
                        showToast('Skybox reset to course default');
                    }}
                    onResume={() => {
                        if (gameState === 'paused') {
                            audioRef.current?.unlock();
                            musicRef.current?.setPaused(false);
                            setGameState('racing');
                        } else {
                            handleStartRace();
                        }
                    }}
                    onRestart={handleStartRace}
                    onReturnToMenu={() => {
                        musicRef.current?.stop();
                        setupRace();
                        setGameState('start');
                        setMenuStep('menu');
                    }}
                    results={results}
                />
            )}

            {onlineLobbyOpen && (
                <OnlineLobbyModal
                    client={onlineClientRef.current}
                    snapshot={onlineSnapshot}
                    localProfile={buildLocalOnlineProfile()}
                    selectedCourseId={selectedCourseId}
                    customCourses={customCourses}
                    musicTracks={musicTracks}
                    onlineMusicOverrides={onlineMusicOverrides}
                    onSaveMusicTrack={(track) => {
                        saveCustomMusicTrack(track);
                        setMusicTracks(loadAllMusicTracks());
                    }}
                    onSetOnlineCourseMusic={(courseId, musicTrackId) => {
                        saveOnlineCourseMusicOverride(courseId, musicTrackId);
                        setOnlineMusicOverrides(loadOnlineCourseMusicOverrides());
                    }}
                    onClose={() => setOnlineLobbyOpen(false)}
                    onToast={showToast}
                />
            )}

            {studioOpen && (
                <RaceStudio
                    initialTab={studioTab}
                    skins={skins}
                    equippedSkinId={equippedSkinId}
                    playerProfile={playerProfile}
                    customKarts={customKarts}
                    selectedVehicleRef={selectedVehicleRef}
                    customCourses={customCourses}
                    musicTracks={musicTracks}
                    selectedMusicId={selectedMusicId}
                    fanfares={fanfares}
                    selectedFanfareId={selectedFanfareId}
                    countdownTicks={countdownTicks}
                    selectedCountdownTickId={selectedCountdownTickId}
                    countdownGos={countdownGos}
                    selectedCountdownGoId={selectedCountdownGoId}
                    resultsJingles={resultsJingles}
                    resultsJingleByTier={resultsJingleByTier}
                    resultsMusicList={resultsMusicList}
                    resultsMusicByTier={resultsMusicByTier}
                    licenseMusicList={licenseMusicList}
                    selectedLicenseMusicId={selectedLicenseMusicId}
                    characterMusicList={characterMusicList}
                    selectedCharacterMusicId={selectedCharacterMusicId}
                    cpuSetups={cpuSetups}
                    globalCpuProfile={globalCpuProfile}
                    onSaveSkin={(skin, equip, pfpOverride) => {
                        saveUserSkin(skin);
                        const nextSkins = loadAllSkins();
                        setSkins(nextSkins);
                        if (equip) {
                            setEquippedSkinId(skin.id);
                            savePlayerSkinId(skin.id);
                            let nextProf = playerProfile;
                            if (pfpOverride) {
                                nextProf = { ...playerProfile, driverType: 'minecraft', pfpDataUrl: pfpOverride };
                                setPlayerProfile(nextProf);
                                savePlayerProfile(nextProf);
                            }
                            setupRace({ skinId: skin.id, overrideSkins: nextSkins, overrideProfile: nextProf });
                        }
                    }}
                    onDeleteSkin={(id) => {
                        deleteUserSkin(id);
                        const nextSkins = loadAllSkins();
                        setSkins(nextSkins);
                        if (equippedSkinId === id) {
                            const fallback = nextSkins[0]!.id;
                            setEquippedSkinId(fallback);
                            savePlayerSkinId(fallback);
                        }
                    }}
                    onEquipSkin={(id) => {
                        setEquippedSkinId(id);
                        savePlayerSkinId(id);
                        setupRace({ skinId: id });
                    }}
                    onSaveProfile={(nextProfile) => {
                        setPlayerProfile(nextProfile);
                        savePlayerProfile(nextProfile);
                        const cur = licenses[activeLicenseIdx];
                        if (cur) {
                            saveLicenseSlot({ ...cur, empty: false, profile: nextProfile });
                            setLicenses(loadLicenses());
                        }
                        setupRace({ overrideProfile: nextProfile });
                    }}
                    onSaveKart={(spec, equip) => {
                        saveCustomKart(spec);
                        const nextKarts = loadAllCustomKarts();
                        setCustomKarts(nextKarts);
                        if (equip) {
                            const ref = `custom:${spec.id}`;
                            setSelectedVehicleRef(ref);
                            saveSelectedVehicleRef(ref);
                            setupRace({ vehicleRef: ref, overrideCustomKarts: nextKarts });
                        } else if (selectedVehicleRef === `custom:${spec.id}`) {
                            setupRace({ overrideCustomKarts: nextKarts });
                        }
                    }}
                    onDeleteKart={(id) => {
                        deleteCustomKart(id);
                        const nextKarts = loadAllCustomKarts();
                        setCustomKarts(nextKarts);
                        if (selectedVehicleRef === `custom:${id}`) {
                            setSelectedVehicleRef('default_kart');
                            saveSelectedVehicleRef('default_kart');
                        }
                    }}
                    onEquipKart={(ref) => {
                        setSelectedVehicleRef(ref);
                        saveSelectedVehicleRef(ref);
                        setupRace({ vehicleRef: ref });
                    }}
                    onSaveCourse={(course) => {
                        saveCustomCourse(course);
                        const nextCourses = loadAllCustomCourses();
                        setCustomCourses(nextCourses);
                        setSelectedCourseId(course.id);
                        setupRace({ courseId: course.id, overrideCustomCourses: nextCourses });
                    }}
                    onDeleteCourse={(id) => {
                        deleteCustomCourse(id);
                        const nextCourses = loadAllCustomCourses();
                        setCustomCourses(nextCourses);
                        if (selectedCourseId === id) {
                            setSelectedCourseId(SUNSET_GP.id);
                            setupRace({ courseId: SUNSET_GP.id, overrideCustomCourses: nextCourses });
                        }
                    }}
                    onRaceCustomCourse={(course) => {
                        saveCustomCourse(course);
                        const nextCourses = loadAllCustomCourses();
                        setCustomCourses(nextCourses);
                        setSelectedCourseId(course.id);
                        audioRef.current?.unlock();
                        setupRace({ courseId: course.id, overrideCustomCourses: nextCourses });
                        musicRef.current?.startWithFanfare(activeClipsRef.current.fanfare);
                        setGameState('racing');
                    }}
                    onSaveMusic={(track, select) => {
                        saveCustomMusicTrack(track);
                        const nextTracks = loadAllMusicTracks();
                        setMusicTracks(nextTracks);
                        if (select) {
                            setSelectedMusicId(track.id);
                            saveSelectedMusicId(track.id);
                            musicRef.current?.setTrack(track);
                        }
                    }}
                    onDeleteMusic={(id) => {
                        deleteCustomMusicTrack(id);
                        const nextTracks = loadAllMusicTracks();
                        setMusicTracks(nextTracks);
                        if (selectedMusicId === id) {
                            const fallback = nextTracks[0]!.id;
                            setSelectedMusicId(fallback);
                            saveSelectedMusicId(fallback);
                        }
                    }}
                    onSelectMusic={(id) => {
                        setSelectedMusicId(id);
                        saveSelectedMusicId(id);
                        const found = musicTracks.find((m) => m.id === id);
                        if (found) musicRef.current?.setTrack(found);
                    }}
                    onSaveClip={(clip, select) => {
                        saveAudioClip(clip);
                        if (clip.role === 'fanfare') {
                            setFanfares(loadAllAudioClips('fanfare'));
                            if (select) {
                                setSelectedFanfareId(clip.id);
                                saveSelectedFanfareId(clip.id);
                            }
                        } else if (clip.role === 'countdown_tick') {
                            setCountdownTicks(loadAllAudioClips('countdown_tick'));
                            if (select) {
                                setSelectedCountdownTickId(clip.id);
                                saveSelectedCountdownTickId(clip.id);
                            }
                        } else if (clip.role === 'countdown_go') {
                            setCountdownGos(loadAllAudioClips('countdown_go'));
                            if (select) {
                                setSelectedCountdownGoId(clip.id);
                                saveSelectedCountdownGoId(clip.id);
                            }
                        } else if (clip.role === 'results_jingle') {
                            setResultsJingles(loadAllAudioClips('results_jingle'));
                            if (select) {
                                saveSelectedResultsJingleForTier('1_2', clip.id);
                                setResultsJingleByTier(loadSelectedResultsJingleByTier());
                            }
                        } else if (clip.role === 'results_music') {
                            setResultsMusicList(loadAllAudioClips('results_music'));
                            if (select) {
                                saveSelectedResultsMusicForTier('1_2', clip.id);
                                setResultsMusicByTier(loadSelectedResultsMusicByTier());
                            }
                        } else if (clip.role === 'license_music') {
                            setLicenseMusicList(loadAllAudioClips('license_music'));
                            if (select) {
                                setSelectedLicenseMusicId(clip.id);
                                saveSelectedLicenseMusicId(clip.id);
                            }
                        } else {
                            setCharacterMusicList(loadAllAudioClips('character_music'));
                            if (select) {
                                setSelectedCharacterMusicId(clip.id);
                                saveSelectedCharacterMusicId(clip.id);
                            }
                        }
                    }}
                    onDeleteClip={(id) => {
                        deleteAudioClip(id);
                        const nextF = loadAllAudioClips('fanfare');
                        const nextCT = loadAllAudioClips('countdown_tick');
                        const nextCG = loadAllAudioClips('countdown_go');
                        const nextRJ = loadAllAudioClips('results_jingle');
                        const nextRM = loadAllAudioClips('results_music');
                        const nextLM = loadAllAudioClips('license_music');
                        const nextCM = loadAllAudioClips('character_music');
                        setFanfares(nextF);
                        setCountdownTicks(nextCT);
                        setCountdownGos(nextCG);
                        setResultsJingles(nextRJ);
                        setResultsMusicList(nextRM);
                        setLicenseMusicList(nextLM);
                        setCharacterMusicList(nextCM);
                        if (selectedFanfareId === id) {
                            setSelectedFanfareId(nextF[0]!.id);
                            saveSelectedFanfareId(nextF[0]!.id);
                        }
                        if (selectedCountdownTickId === id) {
                            setSelectedCountdownTickId(nextCT[0]!.id);
                            saveSelectedCountdownTickId(nextCT[0]!.id);
                        }
                        if (selectedCountdownGoId === id) {
                            setSelectedCountdownGoId(nextCG[0]!.id);
                            saveSelectedCountdownGoId(nextCG[0]!.id);
                        }
                        (['1_2', '3_4', '5_8'] as const).forEach((tier) => {
                            if (resultsJingleByTier[tier] === id) {
                                saveSelectedResultsJingleForTier(tier, DEFAULT_RESULTS_JINGLE_BY_TIER[tier]);
                            }
                            if (resultsMusicByTier[tier] === id) {
                                saveSelectedResultsMusicForTier(tier, DEFAULT_RESULTS_MUSIC_BY_TIER[tier]);
                            }
                        });
                        setResultsJingleByTier(loadSelectedResultsJingleByTier());
                        setResultsMusicByTier(loadSelectedResultsMusicByTier());
                        if (selectedLicenseMusicId === id) {
                            setSelectedLicenseMusicId(nextLM[0]!.id);
                            saveSelectedLicenseMusicId(nextLM[0]!.id);
                        }
                        if (selectedCharacterMusicId === id) {
                            setSelectedCharacterMusicId(nextCM[0]!.id);
                            saveSelectedCharacterMusicId(nextCM[0]!.id);
                        }
                    }}
                    onSelectFanfare={(id) => {
                        setSelectedFanfareId(id);
                        saveSelectedFanfareId(id);
                    }}
                    onSelectCountdownTick={(id) => {
                        setSelectedCountdownTickId(id);
                        saveSelectedCountdownTickId(id);
                    }}
                    onSelectCountdownGo={(id) => {
                        setSelectedCountdownGoId(id);
                        saveSelectedCountdownGoId(id);
                    }}
                    onSelectResultsJingleForTier={(tier, id) => {
                        saveSelectedResultsJingleForTier(tier, id);
                        setResultsJingleByTier(loadSelectedResultsJingleByTier());
                    }}
                    onSelectResultsMusicForTier={(tier, id) => {
                        saveSelectedResultsMusicForTier(tier, id);
                        setResultsMusicByTier(loadSelectedResultsMusicByTier());
                    }}
                    onSelectLicenseMusic={(id) => {
                        setSelectedLicenseMusicId(id);
                        saveSelectedLicenseMusicId(id);
                    }}
                    onSelectCharacterMusic={(id) => {
                        setSelectedCharacterMusicId(id);
                        saveSelectedCharacterMusicId(id);
                    }}
                    onChangeCpuSetups={(list) => {
                        setCpuSetups(list);
                        saveCpuSetups(list);
                        setupRace({ overrideCpuSetups: list });
                    }}
                    onChangeGlobalCpuProfile={(profile) => {
                        setGlobalCpuProfile(profile);
                        saveGlobalCpuProfileOverride(profile);
                        setupRace({ overrideGlobalCpu: profile });
                    }}
                    onClose={() => setStudioOpen(false)}
                    onToast={showToast}
                />
            )}
        </div>
    );
}
