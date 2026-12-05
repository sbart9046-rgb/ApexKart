import { KCL, type TrackDef } from '../engine/course/types';

export type CupId = 'mushroom' | 'starlight' | 'titan' | 'battle';

export interface CourseCup {
    id: CupId;
    name: string;
    subtitle: string;
    accent: string;
    isBattle?: boolean;
    trackIds: string[];
}

export function isBattleTrack(track: TrackDef | undefined): boolean {
    if (!track) return false;
    return Boolean((track.extra as { isBattle?: boolean } | undefined)?.isBattle);
}

/**
 * Mushroom Cup 1: Sunset Grand Prix
 */
export const SUNSET_GP: TrackDef = {
    id: 'sunset_gp',
    name: 'Sunset Grand Prix',
    description: 'High-speed raceway featuring wide banked turns, elevation crests, and a jump ramp.',
    laps: 3,
    extra: { cupId: 'mushroom' },
    theme: {
        sky: '#f6a27e',
        fog: '#fabd9b',
        ground: '#2e4c28',
        road: '#252830',
        offroad: '#3a6632',
        wall: '#dedfe2',
        accent: '#e63946',
    },
    crossSection: {
        road: 1300,
        offroadL: 250,
        offroadR: 250,
        wallH: 350,
        wallL: true,
        wallR: true,
        invisibleWallH: 4500,
    },
    baseY: 2000,
    validate: {
        maxGrade: 0.25,
    },
    program: [
        { kind: 'straight', len: 14000, name: 'pit_straight' },
        { kind: 'arc', radius: 5000, deg: -90, name: 'turn_1', bank: 12 },
        { kind: 'straight', len: 7000, name: 'hill_approach', rise: 800 },
        { kind: 'arc', radius: 4500, deg: -60, name: 'crest_curve', bank: 8 },
        { kind: 'straight', len: 9000, name: 'back_straight' },
        { kind: 'arc', radius: 4000, deg: -75, name: 'carousel', bank: 15 },
        { kind: 'straight', len: 6000, name: 'mid_chute' },
        { kind: 'arc', radius: 3500, deg: 45, name: 'chicane_left' },
        { kind: 'arc', radius: 3500, deg: -90, name: 'chicane_right' },
        { kind: 'straight', len: 8000, name: 'final_approach', rise: -800 },
        { kind: 'arc', radius: 4500, deg: -90, name: 'final_turn', bank: 10 },
    ],
    closure: ['pit_straight', 'back_straight'],
    finish: { seg: 'pit_straight', at: 3500 },
    spawnBehind: 800,
    zones: [
        { kind: 'dashPanel', span: { seg: 'pit_straight', at: 5500, len: 700 }, lat: [-400, 400] },
        { kind: 'dashPanel', span: { seg: 'back_straight', at: 4000, len: 700 }, lat: [-500, 500] },
        {
            kind: 'ramp',
            range: { seg: 'hill_approach', from: 4500, to: 6500 },
            height: 650,
            attr: KCL.boostRamp(1) | KCL.trickable,
            exp: 1.8,
        },
        { kind: 'dashPanel', span: { seg: 'final_approach', at: 3000, len: 700 } },
    ],
};

/**
 * Mushroom Cup 2: Freakgryt Raceway
 * Faithful recreation of Freakgryt Raceway: green outer grass, golden-yellow stadium infield,
 * grey wide road, twin chicanes, and 3 giant orange/white boost panels on the left straight.
 */
export const FREAKGRYT_RACEWAY: TrackDef = {
    id: 'freakgryt_raceway',
    name: 'Freakgryt Raceway',
    description: 'Golden stadium circuit with double chicanes and 3 consecutive turbo boost panels on the back straight.',
    laps: 3,
    extra: { cupId: 'mushroom', stadiumFloorColor: '#f4e059' },
    theme: {
        sky: '#7cd0ff',
        fog: '#b2e3ff',
        ground: '#10e028',
        road: '#84878f',
        offroad: '#f4e059',
        wall: '#52555d',
        accent: '#ff7b00',
    },
    crossSection: {
        road: 1450,
        offroadL: 240,
        offroadR: 240,
        wallH: 320,
        wallL: true,
        wallR: true,
        invisibleWallH: 4500,
    },
    baseY: 2000,
    validate: {
        maxGrade: 0.25,
    },
    program: [
        { kind: 'straight', len: 10500, name: 'start_straight' },
        { kind: 'arc', radius: 4400, deg: -55, name: 'north_chicane_in', bank: 6 },
        { kind: 'straight', len: 5200, name: 'upper_kink' },
        { kind: 'arc', radius: 4200, deg: 35, name: 'north_chicane_out' },
        { kind: 'arc', radius: 4600, deg: -75, name: 'northwest_bend', bank: 8 },
        { kind: 'straight', len: 4800, name: 'west_entry' },
        { kind: 'arc', radius: 4500, deg: -85, name: 'boost_entry', bank: 10 },
        { kind: 'straight', len: 13500, name: 'triple_boost_straight' },
        { kind: 'arc', radius: 4400, deg: -50, name: 'south_sweeper', bank: 8 },
        { kind: 'straight', len: 5500, name: 'south_notch' },
        { kind: 'arc', radius: 4200, deg: 40, name: 'south_kink' },
        { kind: 'arc', radius: 4500, deg: -80, name: 'southeast_turn', bank: 10 },
        { kind: 'straight', len: 7000, name: 'return_chute' },
        { kind: 'arc', radius: 4500, deg: -90, name: 'finish_turn', bank: 10 },
    ],
    closure: ['start_straight', 'return_chute'],
    finish: { seg: 'start_straight', at: 3200 },
    spawnBehind: 800,
    zones: [
        { kind: 'dashPanel', span: { seg: 'triple_boost_straight', at: 2800, len: 1400 }, lat: [-750, 750] },
        { kind: 'dashPanel', span: { seg: 'triple_boost_straight', at: 6600, len: 1400 }, lat: [-750, 750] },
        { kind: 'dashPanel', span: { seg: 'triple_boost_straight', at: 10400, len: 1400 }, lat: [-750, 750] },
        {
            kind: 'ramp',
            range: { seg: 'return_chute', from: 2600, to: 4400 },
            height: 420,
            attr: KCL.boostRamp(1) | KCL.trickable,
            exp: 1.7,
        },
    ],
};

/**
 * Mushroom Cup 3: Wavy Raceway
 * Undulating rollercoaster circuit rising and dipping across smooth rhythmic hills.
 */
export const WAVY_RACEWAY: TrackDef = {
    id: 'wavy_raceway',
    name: 'Wavy Raceway',
    description: 'Rollercoaster highway with continuous up-and-down elevation waves, crests, and air-trick bumps.',
    laps: 3,
    extra: { cupId: 'mushroom' },
    theme: {
        sky: '#38bdf8',
        fog: '#7dd3fc',
        ground: '#15803d',
        road: '#1e293b',
        offroad: '#22c55e',
        wall: '#facc15',
        accent: '#06b6d4',
    },
    crossSection: {
        road: 1450,
        offroadL: 260,
        offroadR: 260,
        wallH: 360,
        wallL: true,
        wallR: true,
        invisibleWallH: 6000,
    },
    baseY: 2200,
    validate: {
        maxGrade: 0.34,
    },
    program: [
        { kind: 'straight', len: 16000, name: 'wave_start', bump: 850 },
        { kind: 'arc', radius: 5200, deg: -75, name: 'crest_turn', rise: 750, bank: 12 },
        { kind: 'straight', len: 12000, name: 'roller_hills', bump: -700, rise: -750 },
        { kind: 'arc', radius: 4800, deg: -105, name: 'valley_sweep', bank: 16 },
        { kind: 'straight', len: 15000, name: 'double_wave', bump: 950 },
        { kind: 'arc', radius: 4600, deg: -90, name: 'sky_rise_corner', rise: 900, bank: 14 },
        { kind: 'straight', len: 12000, name: 'plunge_back', rise: -900, bump: 650 },
        { kind: 'arc', radius: 5000, deg: -90, name: 'final_wave_turn', bank: 12 },
    ],
    closure: ['wave_start', 'roller_hills'],
    finish: { seg: 'wave_start', at: 3200 },
    spawnBehind: 800,
    zones: [
        { kind: 'dashPanel', span: { seg: 'wave_start', at: 7200, len: 900 }, lat: [-500, 500] },
        { kind: 'dashPanel', span: { seg: 'double_wave', at: 5500, len: 900 }, lat: [-500, 500] },
        {
            kind: 'ramp',
            range: { seg: 'plunge_back', from: 4200, to: 6500 },
            height: 600,
            attr: KCL.boostRamp(1) | KCL.trickable,
            exp: 1.8,
        },
    ],
};

/**
 * Mushroom Cup 4: Colossal Speedway (Bigger Course)
 */
export const COLOSSAL_SPEEDWAY: TrackDef = {
    id: 'colossal_speedway',
    name: 'Colossal Speedway',
    description: 'Super-wide giant stadium oval with dual split boost lanes and massive banked sweepers.',
    laps: 3,
    extra: { cupId: 'mushroom' },
    theme: {
        sky: '#1e1b4b',
        fog: '#312e81',
        ground: '#14532d',
        road: '#27272a',
        offroad: '#b91c1c',
        wall: '#f8fafc',
        accent: '#f97316',
    },
    crossSection: {
        road: 1900,
        offroadL: 350,
        offroadR: 350,
        wallH: 420,
        wallL: true,
        wallR: true,
        invisibleWallH: 5000,
    },
    baseY: 2000,
    validate: {
        maxGrade: 0.25,
    },
    program: [
        { kind: 'straight', len: 24000, name: 'front_mega_straight' },
        { kind: 'arc', radius: 7500, deg: -90, name: 'turn_east', bank: 18 },
        { kind: 'straight', len: 16000, name: 'east_chute', bump: 500 },
        { kind: 'arc', radius: 7500, deg: -90, name: 'turn_north', bank: 18 },
        { kind: 'straight', len: 24000, name: 'back_mega_straight' },
        { kind: 'arc', radius: 7500, deg: -90, name: 'turn_west', bank: 18 },
        { kind: 'straight', len: 16000, name: 'west_chute', bump: -400 },
        { kind: 'arc', radius: 7500, deg: -90, name: 'turn_south', bank: 18 },
    ],
    closure: ['front_mega_straight', 'east_chute'],
    finish: { seg: 'front_mega_straight', at: 5000 },
    spawnBehind: 1000,
    zones: [
        { kind: 'dashPanel', span: { seg: 'front_mega_straight', at: 10500, len: 1100 }, lat: [-1100, -300] },
        { kind: 'dashPanel', span: { seg: 'front_mega_straight', at: 15500, len: 1100 }, lat: [300, 1100] },
        { kind: 'dashPanel', span: { seg: 'back_mega_straight', at: 8000, len: 1100 }, lat: [-700, 700] },
        { kind: 'dashPanel', span: { seg: 'back_mega_straight', at: 15000, len: 1100 }, lat: [-700, 700] },
    ],
};

/**
 * Starlight Cup 1: Neon Metropolis
 */
export const NEON_METROPOLIS: TrackDef = {
    id: 'neon_metropolis',
    name: 'Neon Metropolis',
    description: 'Cyberpunk street circuit with a split freeway island, banked curved walls, and half-pipe.',
    laps: 3,
    extra: { cupId: 'starlight' },
    theme: {
        sky: '#0f0e26',
        fog: '#1c1b3e',
        ground: '#0a0a14',
        road: '#161924',
        offroad: '#251b3d',
        wall: '#00f0ff',
        accent: '#ff0077',
    },
    crossSection: {
        road: 1400,
        offroadL: 200,
        offroadR: 200,
        wallH: 400,
        wallL: true,
        wallR: true,
        invisibleWallH: 5000,
    },
    baseY: 2000,
    validate: {
        maxGrade: 0.25,
    },
    program: [
        { kind: 'straight', len: 16000, name: 'boulevard' },
        { kind: 'arc', radius: 4500, deg: -90, name: 'turn_grid', bank: 15 },
        { kind: 'straight', len: 10000, name: 'highway_split' },
        { kind: 'arc', radius: 5500, deg: -90, name: 'halfpipe_sweeper' },
        { kind: 'straight', len: 12000, name: 'expressway' },
        { kind: 'arc', radius: 4000, deg: -90, name: 'underpass' },
        { kind: 'straight', len: 9000, name: 'tunnel_run' },
        { kind: 'arc', radius: 4500, deg: -90, name: 'launch_corner', bank: 10 },
    ],
    closure: ['boulevard', 'highway_split'],
    finish: { seg: 'boulevard', at: 4000 },
    spawnBehind: 800,
    zones: [
        { kind: 'dashPanel', span: { seg: 'boulevard', at: 6000, len: 800 }, lat: [-800, -200] },
        { kind: 'dashPanel', span: { seg: 'boulevard', at: 7500, len: 800 }, lat: [200, 800] },
        {
            kind: 'island',
            range: { seg: 'highway_split', from: 1500, to: 8500 },
            half: 600,
            ease: 1500,
            respawnLane: 'right',
        },
        { kind: 'dashPanel', span: { seg: 'highway_split', at: 4500, len: 700 }, lat: [-1000, -300] },
        {
            kind: 'halfpipe',
            range: 'halfpipe_sweeper',
            side: 'right',
            height: 750,
            ease: 2500,
        },
        { kind: 'dashPanel', span: { seg: 'expressway', at: 3500, len: 700 }, lat: [-500, 500] },
        { kind: 'dashPanel', span: { seg: 'expressway', at: 7500, len: 700 }, lat: [-500, 500] },
    ],
};

/**
 * Starlight Cup 2: Canyon Peak
 */
export const CANYON_PEAK: TrackDef = {
    id: 'canyon_peak',
    name: 'Canyon Peak',
    description: 'Desert mountain pass with steep roller-coaster crests, swooping hairpins, and canyon jumps.',
    laps: 3,
    extra: { cupId: 'starlight' },
    theme: {
        sky: '#4da6ff',
        fog: '#99ccff',
        ground: '#c27d48',
        road: '#2b2927',
        offroad: '#d89b65',
        wall: '#b36b3b',
        accent: '#ffcc00',
    },
    crossSection: {
        road: 1250,
        offroadL: 300,
        offroadR: 300,
        wallH: 350,
        wallL: true,
        wallR: true,
        invisibleWallH: 5000,
    },
    baseY: 2000,
    validate: {
        maxGrade: 0.25,
    },
    program: [
        { kind: 'straight', len: 12000, name: 'canyon_floor' },
        { kind: 'arc', radius: 4000, deg: -70, name: 'climb_1', rise: 600, bank: 10 },
        { kind: 'straight', len: 7000, name: 'ridge_straight', rise: 500 },
        { kind: 'arc', radius: 3800, deg: -110, name: 'hairpin_ridge', bank: 18 },
        { kind: 'straight', len: 11000, name: 'rollercoaster_dip', bump: -400, rise: -600 },
        { kind: 'arc', radius: 4200, deg: -90, name: 'canyon_sweeper', bank: 14 },
        { kind: 'straight', len: 8000, name: 'jump_chute', rise: -500 },
        { kind: 'arc', radius: 4000, deg: -90, name: 'oasis_turn', bank: 8 },
    ],
    closure: ['canyon_floor', 'jump_chute'],
    finish: { seg: 'canyon_floor', at: 3000 },
    spawnBehind: 700,
    zones: [
        {
            kind: 'ramp',
            range: { seg: 'jump_chute', from: 2000, to: 4200 },
            height: 700,
            attr: KCL.boostRamp(1) | KCL.trickable,
            exp: 1.9,
        },
        { kind: 'dashPanel', span: { seg: 'canyon_floor', at: 5000, len: 700 } },
        { kind: 'dashPanel', span: { seg: 'ridge_straight', at: 3000, len: 700 } },
    ],
};

/**
 * Starlight Cup 3: Skywave Viaduct
 */
export const SKYWAVE_VIADUCT: TrackDef = {
    id: 'skywave_viaduct',
    name: 'Skywave Viaduct',
    description: 'Floating sky-bridge rollercoaster with high-altitude undulating waves, half-pipe corner, and trick kickers.',
    laps: 3,
    extra: { cupId: 'starlight' },
    theme: {
        sky: '#0284c7',
        fog: '#38bdf8',
        ground: '#0f172a',
        road: '#334155',
        offroad: '#64748b',
        wall: '#e0f2fe',
        accent: '#f43f5e',
    },
    crossSection: {
        road: 1500,
        offroadL: 240,
        offroadR: 240,
        wallH: 380,
        wallL: true,
        wallR: true,
        invisibleWallH: 6000,
    },
    baseY: 3200,
    validate: {
        maxGrade: 0.34,
    },
    program: [
        { kind: 'straight', len: 18000, name: 'sky_runway', rise: 900 },
        { kind: 'arc', radius: 5500, deg: -90, name: 'cloud_sweeper', bank: 15 },
        { kind: 'straight', len: 14000, name: 'wave_span', bump: -850 },
        { kind: 'arc', radius: 5200, deg: -90, name: 'jetstream_curve', rise: -900, bank: 14 },
        { kind: 'straight', len: 16000, name: 'lower_deck', bump: 900 },
        { kind: 'arc', radius: 5000, deg: -90, name: 'sunset_arc', bank: 14 },
        { kind: 'straight', len: 12000, name: 'ascension_straight', bump: -600 },
        { kind: 'arc', radius: 5000, deg: -90, name: 'apex_turn', bank: 12 },
    ],
    closure: ['sky_runway', 'wave_span'],
    finish: { seg: 'sky_runway', at: 3800 },
    spawnBehind: 900,
    zones: [
        { kind: 'dashPanel', span: { seg: 'sky_runway', at: 8500, len: 900 } },
        { kind: 'halfpipe', range: 'cloud_sweeper', side: 'right', height: 680, ease: 2000 },
        { kind: 'dashPanel', span: { seg: 'lower_deck', at: 7000, len: 900 } },
        {
            kind: 'ramp',
            range: { seg: 'ascension_straight', from: 3500, to: 6000 },
            height: 620,
            attr: KCL.boostRamp(1) | KCL.trickable,
            exp: 1.8,
        },
    ],
};

/**
 * Starlight Cup 4: Alpine Coaster
 */
export const ALPINE_COASTER: TrackDef = {
    id: 'alpine_coaster',
    name: 'Alpine Coaster',
    description: 'High-speed snowy mountain pass with winding switchbacks, deep valley plunges, and crest boosts.',
    laps: 3,
    extra: { cupId: 'starlight' },
    theme: {
        sky: '#dbeafe',
        fog: '#bfdbfe',
        ground: '#cbd5e1',
        road: '#334155',
        offroad: '#e2e8f0',
        wall: '#1d4ed8',
        accent: '#38bdf8',
    },
    crossSection: {
        road: 1450,
        offroadL: 280,
        offroadR: 280,
        wallH: 360,
        wallL: true,
        wallR: true,
        invisibleWallH: 5500,
    },
    baseY: 2600,
    validate: {
        maxGrade: 0.34,
    },
    program: [
        { kind: 'straight', len: 15000, name: 'lodge_straight', rise: -500 },
        { kind: 'arc', radius: 5000, deg: -90, name: 'pine_curve', bank: 12 },
        { kind: 'straight', len: 14000, name: 'glacier_drop', rise: -550, bump: 450 },
        { kind: 'arc', radius: 4600, deg: -70, name: 'ice_hairpin', bank: 16 },
        { kind: 'arc', radius: 4400, deg: 40, name: 'snow_chicane' },
        { kind: 'arc', radius: 4600, deg: -60, name: 'summit_entry', rise: 450 },
        { kind: 'straight', len: 15000, name: 'alpine_climb', rise: 600, bump: -400 },
        { kind: 'arc', radius: 5200, deg: -90, name: 'chalet_corner', bank: 14 },
        { kind: 'straight', len: 11000, name: 'home_ridge' },
        { kind: 'arc', radius: 5000, deg: -90, name: 'finish_bend', bank: 10 },
    ],
    closure: ['lodge_straight', 'glacier_drop'],
    finish: { seg: 'lodge_straight', at: 3500 },
    spawnBehind: 850,
    zones: [
        { kind: 'dashPanel', span: { seg: 'glacier_drop', at: 5000, len: 900 } },
        { kind: 'dashPanel', span: { seg: 'alpine_climb', at: 6500, len: 900 } },
        {
            kind: 'ramp',
            range: { seg: 'home_ridge', from: 3500, to: 5800 },
            height: 550,
            attr: KCL.boostRamp(1) | KCL.trickable,
            exp: 1.8,
        },
    ],
};

/**
 * Apex Titan Cup 1 (Bigger Course): Titan Horizon
 */
export const TITAN_HORIZON: TrackDef = {
    id: 'titan_horizon',
    name: 'Titan Horizon',
    description: 'Enormous desert grand prix circuit with wide 4000-unit lanes, huge undulations, and twin boost lanes.',
    laps: 2,
    extra: { cupId: 'titan' },
    theme: {
        sky: '#fb923c',
        fog: '#fdba74',
        ground: '#9a3412',
        road: '#1c1917',
        offroad: '#d97706',
        wall: '#fef3c7',
        accent: '#f59e0b',
    },
    crossSection: {
        road: 2000,
        offroadL: 400,
        offroadR: 400,
        wallH: 450,
        wallL: true,
        wallR: true,
        invisibleWallH: 6000,
    },
    baseY: 2400,
    validate: {
        maxGrade: 0.30,
    },
    program: [
        { kind: 'straight', len: 26000, name: 'titan_start', bump: 900 },
        { kind: 'arc', radius: 7500, deg: -90, name: 'mesa_sweeper', bank: 18 },
        { kind: 'straight', len: 22000, name: 'mirage_wave', rise: 1100, bump: -700 },
        { kind: 'arc', radius: 6800, deg: -90, name: 'sun_apex', bank: 16 },
        { kind: 'straight', len: 26000, name: 'dunes_highway', rise: -1100, bump: 800 },
        { kind: 'arc', radius: 7500, deg: -90, name: 'canyon_basin', bank: 18 },
        { kind: 'straight', len: 20000, name: 'horizon_sprint' },
        { kind: 'arc', radius: 7200, deg: -90, name: 'titan_final', bank: 14 },
    ],
    closure: ['titan_start', 'mirage_wave'],
    finish: { seg: 'titan_start', at: 5000 },
    spawnBehind: 1100,
    zones: [
        { kind: 'dashPanel', span: { seg: 'titan_start', at: 11000, len: 1200 }, lat: [-1000, 1000] },
        { kind: 'dashPanel', span: { seg: 'dunes_highway', at: 12000, len: 1200 }, lat: [-900, 900] },
        {
            kind: 'ramp',
            range: { seg: 'horizon_sprint', from: 7000, to: 10500 },
            height: 750,
            attr: KCL.boostRamp(1) | KCL.trickable,
            exp: 1.85,
        },
    ],
};

/**
 * Apex Titan Cup 2 (Bigger Course): Emerald Bay GP
 */
export const EMERALD_BAY_GP: TrackDef = {
    id: 'emerald_bay_gp',
    name: 'Emerald Bay GP',
    description: 'Giant coastal bay circuit with a divided harbor island freeway, rolling hills, and sweeping turns.',
    laps: 2,
    extra: { cupId: 'titan' },
    theme: {
        sky: '#0ea5e9',
        fog: '#7dd3fc',
        ground: '#0369a1',
        road: '#1f2937',
        offroad: '#eab308',
        wall: '#10b981',
        accent: '#34d399',
    },
    crossSection: {
        road: 1850,
        offroadL: 350,
        offroadR: 350,
        wallH: 400,
        wallL: true,
        wallR: true,
        invisibleWallH: 5800,
    },
    baseY: 2200,
    validate: {
        maxGrade: 0.30,
    },
    program: [
        { kind: 'straight', len: 24000, name: 'boardwalk_start' },
        { kind: 'arc', radius: 7000, deg: -90, name: 'harbor_bend', bank: 15 },
        { kind: 'straight', len: 20000, name: 'bay_causeway', rise: 850 },
        { kind: 'arc', radius: 6600, deg: -90, name: 'lighthouse_turn', bank: 18 },
        { kind: 'straight', len: 24000, name: 'emerald_hills', bump: 950, rise: -850 },
        { kind: 'arc', radius: 6800, deg: -90, name: 'surf_corner', bank: 14 },
        { kind: 'straight', len: 18000, name: 'pier_run' },
        { kind: 'arc', radius: 7000, deg: -90, name: 'lagoon_curve', bank: 15 },
    ],
    closure: ['boardwalk_start', 'bay_causeway'],
    finish: { seg: 'boardwalk_start', at: 4500 },
    spawnBehind: 1000,
    zones: [
        {
            kind: 'island',
            range: { seg: 'boardwalk_start', from: 9000, to: 19500 },
            half: 700,
            ease: 2000,
            respawnLane: 'right',
        },
        { kind: 'dashPanel', span: { seg: 'boardwalk_start', at: 14000, len: 1000 }, lat: [-1500, -750] },
        { kind: 'dashPanel', span: { seg: 'boardwalk_start', at: 14000, len: 1000 }, lat: [750, 1500] },
        { kind: 'dashPanel', span: { seg: 'emerald_hills', at: 11000, len: 1000 } },
    ],
};

/**
 * Apex Titan Cup 3 (Bigger Course): Volcano Vortex
 */
export const VOLCANO_VORTEX: TrackDef = {
    id: 'volcano_vortex',
    name: 'Volcano Vortex',
    description: 'Colossal caldera circuit climbing high around lava walls with giant plunges and trick kickers.',
    laps: 2,
    extra: { cupId: 'titan' },
    theme: {
        sky: '#450a0a',
        fog: '#7f1d1d',
        ground: '#dc2626',
        road: '#18181b',
        offroad: '#991b1b',
        wall: '#f97316',
        accent: '#fbbf24',
    },
    crossSection: {
        road: 1800,
        offroadL: 340,
        offroadR: 340,
        wallH: 420,
        wallL: true,
        wallR: true,
        invisibleWallH: 6000,
    },
    baseY: 2200,
    validate: {
        maxGrade: 0.34,
    },
    program: [
        { kind: 'straight', len: 22000, name: 'caldera_gate', rise: 1100 },
        { kind: 'arc', radius: 6600, deg: -90, name: 'rim_curve', bank: 18 },
        { kind: 'straight', len: 20000, name: 'ash_wave', bump: -950 },
        { kind: 'arc', radius: 6400, deg: -90, name: 'magma_apex', rise: -1100, bank: 16 },
        { kind: 'straight', len: 22000, name: 'obsidian_straight', bump: 900 },
        { kind: 'arc', radius: 6600, deg: -90, name: 'ember_turn', bank: 15 },
        { kind: 'straight', len: 18000, name: 'vortex_sprint' },
        { kind: 'arc', radius: 6600, deg: -90, name: 'crater_exit', bank: 14 },
    ],
    closure: ['caldera_gate', 'ash_wave'],
    finish: { seg: 'caldera_gate', at: 4500 },
    spawnBehind: 1000,
    zones: [
        { kind: 'dashPanel', span: { seg: 'caldera_gate', at: 10500, len: 1100 } },
        { kind: 'dashPanel', span: { seg: 'obsidian_straight', at: 9500, len: 1100 } },
        {
            kind: 'ramp',
            range: { seg: 'vortex_sprint', from: 6000, to: 9000 },
            height: 750,
            attr: KCL.boostRamp(1) | KCL.trickable,
            exp: 1.9,
        },
    ],
};

/**
 * Battle Arenas Cup 1: Block Battle Stadium
 */
export const BATTLE_BLOCK_STADIUM: TrackDef = {
    id: 'battle_block_stadium',
    name: 'Block Battle Stadium',
    description: 'Extra-wide arena stadium for bumper battle takedowns, ramps, and high-speed turbo clashes.',
    laps: 9,
    extra: { cupId: 'battle', isBattle: true },
    theme: {
        sky: '#2563eb',
        fog: '#60a5fa',
        ground: '#166534',
        road: '#334155',
        offroad: '#dc2626',
        wall: '#fbbf24',
        accent: '#f59e0b',
    },
    crossSection: {
        road: 2800,
        offroadL: 350,
        offroadR: 350,
        wallH: 480,
        wallL: true,
        wallR: true,
        invisibleWallH: 6000,
    },
    baseY: 2000,
    validate: {
        maxGrade: 0.30,
    },
    program: [
        { kind: 'straight', len: 13000, name: 'arena_south' },
        { kind: 'arc', radius: 5200, deg: -90, name: 'corner_se', bank: 8 },
        { kind: 'straight', len: 13000, name: 'arena_east' },
        { kind: 'arc', radius: 5200, deg: -90, name: 'corner_ne', bank: 8 },
        { kind: 'straight', len: 13000, name: 'arena_north' },
        { kind: 'arc', radius: 5200, deg: -90, name: 'corner_nw', bank: 8 },
        { kind: 'straight', len: 13000, name: 'arena_west' },
        { kind: 'arc', radius: 5200, deg: -90, name: 'corner_sw', bank: 8 },
    ],
    closure: ['arena_south', 'arena_east'],
    finish: { seg: 'arena_south', at: 4000 },
    spawnBehind: 900,
    zones: [
        { kind: 'dashPanel', span: { seg: 'arena_south', at: 7500, len: 1200 }, lat: [-1600, 1600] },
        { kind: 'dashPanel', span: { seg: 'arena_north', at: 6500, len: 1200 }, lat: [-1600, 1600] },
        {
            kind: 'ramp',
            range: { seg: 'arena_east', from: 4500, to: 7500 },
            height: 550,
            attr: KCL.boostRamp(1) | KCL.trickable,
            lat: [-1400, 1400],
            exp: 1.7,
        },
        {
            kind: 'ramp',
            range: { seg: 'arena_west', from: 4500, to: 7500 },
            height: 550,
            attr: KCL.boostRamp(1) | KCL.trickable,
            lat: [-1400, 1400],
            exp: 1.7,
        },
    ],
};

/**
 * Battle Arenas Cup 2: Solar Sand Bowl
 */
export const BATTLE_SOLAR_BOWL: TrackDef = {
    id: 'battle_solar_bowl',
    name: 'Solar Sand Bowl',
    description: 'Golden desert battle stadium with wavy center dunes, boost pads, and wide combat zones.',
    laps: 9,
    extra: { cupId: 'battle', isBattle: true, stadiumFloorColor: '#f4e059' },
    theme: {
        sky: '#38bdf8',
        fog: '#bae6fd',
        ground: '#10e028',
        road: '#b45309',
        offroad: '#f4e059',
        wall: '#78350f',
        accent: '#ff7b00',
    },
    crossSection: {
        road: 2700,
        offroadL: 400,
        offroadR: 400,
        wallH: 450,
        wallL: true,
        wallR: true,
        invisibleWallH: 6000,
    },
    baseY: 2000,
    validate: {
        maxGrade: 0.34,
    },
    program: [
        { kind: 'straight', len: 14000, name: 'bowl_south', bump: 650 },
        { kind: 'arc', radius: 5400, deg: -90, name: 'dune_se', bank: 10 },
        { kind: 'straight', len: 14000, name: 'bowl_east', bump: -600 },
        { kind: 'arc', radius: 5400, deg: -90, name: 'dune_ne', bank: 10 },
        { kind: 'straight', len: 14000, name: 'bowl_north', bump: 650 },
        { kind: 'arc', radius: 5400, deg: -90, name: 'dune_nw', bank: 10 },
        { kind: 'straight', len: 14000, name: 'bowl_west', bump: -600 },
        { kind: 'arc', radius: 5400, deg: -90, name: 'dune_sw', bank: 10 },
    ],
    closure: ['bowl_south', 'bowl_east'],
    finish: { seg: 'bowl_south', at: 4000 },
    spawnBehind: 900,
    zones: [
        { kind: 'dashPanel', span: { seg: 'bowl_east', at: 6500, len: 1400 }, lat: [-1500, 1500] },
        { kind: 'dashPanel', span: { seg: 'bowl_west', at: 6500, len: 1400 }, lat: [-1500, 1500] },
    ],
};

/**
 * Battle Arenas Cup 3: Cyber Neon Arena
 */
export const BATTLE_NEON_GRID: TrackDef = {
    id: 'battle_neon_grid',
    name: 'Cyber Neon Arena',
    description: 'Futuristic glowing grid arena with half-pipe walls and quad dash lanes for non-stop balloon battles.',
    laps: 9,
    extra: { cupId: 'battle', isBattle: true },
    theme: {
        sky: '#09091e',
        fog: '#1e1b4b',
        ground: '#09090b',
        road: '#18181b',
        offroad: '#312e81',
        wall: '#00f0ff',
        accent: '#ec4899',
    },
    crossSection: {
        road: 2650,
        offroadL: 350,
        offroadR: 350,
        wallH: 460,
        wallL: true,
        wallR: true,
        invisibleWallH: 6000,
    },
    baseY: 2000,
    validate: {
        maxGrade: 0.30,
    },
    program: [
        { kind: 'straight', len: 13500, name: 'grid_south' },
        { kind: 'arc', radius: 5200, deg: -90, name: 'grid_se', bank: 12 },
        { kind: 'straight', len: 13500, name: 'grid_east' },
        { kind: 'arc', radius: 5200, deg: -90, name: 'grid_ne', bank: 12 },
        { kind: 'straight', len: 13500, name: 'grid_north' },
        { kind: 'arc', radius: 5200, deg: -90, name: 'grid_nw', bank: 12 },
        { kind: 'straight', len: 13500, name: 'grid_west' },
        { kind: 'arc', radius: 5200, deg: -90, name: 'grid_sw', bank: 12 },
    ],
    closure: ['grid_south', 'grid_east'],
    finish: { seg: 'grid_south', at: 4000 },
    spawnBehind: 900,
    zones: [
        { kind: 'halfpipe', range: 'grid_se', side: 'right', height: 680, ease: 1800 },
        { kind: 'halfpipe', range: 'grid_nw', side: 'right', height: 680, ease: 1800 },
        { kind: 'dashPanel', span: { seg: 'grid_south', at: 8000, len: 1200 }, lat: [-1500, 1500] },
        { kind: 'dashPanel', span: { seg: 'grid_north', at: 6500, len: 1200 }, lat: [-1500, 1500] },
    ],
};

/**
 * Retro / Mushroom Cup: SNES Mario Circuit
 * Strictly flat classic circuit (no wavy hills or ramps) with retro tan dirt shoulders,
 * grey asphalt, green outer grass, multi-color SNES wall blocks, dedicated skybox & chiptune.
 */
export const SNES_MARIO_CIRCUIT: TrackDef = {
    id: 'snes_mario_circuit',
    name: 'SNES Mario Circuit',
    description: 'Flat retro circuit with hairpin turns, zero wavy hills or ramps, custom SNES skybox & classic chiptune.',
    laps: 3,
    extra: {
        cupId: 'mushroom',
        defaultMusicId: 'music_snes_mario',
        defaultSkybox: 'snes',
        stadiumFloorColor: '#b59e72',
        wallStyle: 'snes_blocks',
    },
    theme: {
        sky: '#4aa8ff',
        fog: '#9dd4ff',
        ground: '#0ea800',
        road: '#6d7074',
        offroad: '#b59e72',
        wall: '#d62828',
        accent: '#facc15',
    },
    crossSection: {
        road: 1300,
        offroadL: 280,
        offroadR: 280,
        wallH: 260,
        wallL: true,
        wallR: true,
        invisibleWallH: 4500,
    },
    baseY: 2000,
    validate: {
        maxGrade: 0.25,
    },
    program: [
        { kind: 'straight', len: 13500, name: 'start_straight' },
        { kind: 'arc', radius: 4200, deg: -140, name: 'nw_sweeper' },
        { kind: 'straight', len: 3600, name: 'dip_in' },
        { kind: 'arc', radius: 3400, deg: 130, name: 'top_u_bend' },
        { kind: 'straight', len: 3200, name: 'ne_approach' },
        { kind: 'arc', radius: 4200, deg: -115, name: 'ne_corner' },
        { kind: 'straight', len: 2600, name: 'east_rim' },
        { kind: 'arc', radius: 4100, deg: -120, name: 'east_drop_corner' },
        { kind: 'straight', len: 14500, name: 'diag_backstraight' },
        { kind: 'arc', radius: 3300, deg: 155, name: 'center_hairpin' },
        { kind: 'straight', len: 10500, name: 'mid_east_straight' },
        { kind: 'arc', radius: 4200, deg: -145, name: 'se_sweeper' },
        { kind: 'straight', len: 3400, name: 'lower_approach' },
        { kind: 'arc', radius: 3600, deg: -55, name: 'lower_chicane_r' },
        { kind: 'straight', len: 1800, name: 'lower_crest' },
        { kind: 'arc', radius: 3600, deg: 50, name: 'lower_chicane_l' },
        { kind: 'straight', len: 2800, name: 'sw_exit' },
        { kind: 'arc', radius: 4200, deg: -120, name: 'final_sw_corner' },
    ],
    closure: ['start_straight', 'mid_east_straight'],
    finish: { seg: 'start_straight', at: 4200 },
    spawnBehind: 850,
    zones: [],
};

export const COURSE_CUPS: CourseCup[] = [
    {
        id: 'mushroom',
        name: 'Mushroom Cup',
        subtitle: 'Classic circuits, Freakgryt Raceway, Wavy hills & SNES Mario Circuit',
        accent: '#f59e0b',
        trackIds: ['sunset_gp', 'freakgryt_raceway', 'wavy_raceway', 'colossal_speedway', 'snes_mario_circuit'],
    },
    {
        id: 'starlight',
        name: 'Starlight Cup',
        subtitle: 'Elevated skyways, mountain coasters & neon splits',
        accent: '#38bdf8',
        trackIds: ['neon_metropolis', 'canyon_peak', 'skywave_viaduct', 'alpine_coaster'],
    },
    {
        id: 'titan',
        name: 'Apex Titan Cup',
        subtitle: 'Massive super-sized highways & harbor circuits',
        accent: '#fb7185',
        trackIds: ['titan_horizon', 'emerald_bay_gp', 'volcano_vortex'],
    },
    {
        id: 'battle',
        name: 'Battle Arenas',
        subtitle: 'Wide balloon-pop combat stadiums',
        accent: '#a855f7',
        isBattle: true,
        trackIds: ['battle_block_stadium', 'battle_solar_bowl', 'battle_neon_grid'],
    },
];

export const CUSTOM_TRACKS: TrackDef[] = [
    SUNSET_GP,
    FREAKGRYT_RACEWAY,
    WAVY_RACEWAY,
    COLOSSAL_SPEEDWAY,
    SNES_MARIO_CIRCUIT,
    NEON_METROPOLIS,
    CANYON_PEAK,
    SKYWAVE_VIADUCT,
    ALPINE_COASTER,
    TITAN_HORIZON,
    EMERALD_BAY_GP,
    VOLCANO_VORTEX,
    BATTLE_BLOCK_STADIUM,
    BATTLE_SOLAR_BOWL,
    BATTLE_NEON_GRID,
];
