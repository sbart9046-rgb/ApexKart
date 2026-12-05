import React, { useState } from 'react';
import { X, Wrench, User, Compass, Music, Users, Globe, Sparkles } from 'lucide-react';
import type {
    AudioClipSpec,
    CpuDrivingProfile,
    CpuRacerSetup,
    CustomKartSpec,
    CustomMusicTrack,
    CustomTrackSpec,
    MinecraftSkinDef,
    PlayerProfile,
    ResultsTier,
} from '../engine/customContent';
import { KartLabTab } from './studio/KartLabTab';
import { SkinStudioTab } from './studio/SkinStudioTab';
import { SkinPlaceTab } from './studio/SkinPlaceTab';
import { PfpMakerTab } from './studio/PfpMakerTab';
import { CourseCpuTab } from './studio/CourseCpuTab';
import { MusicStudioTab } from './studio/MusicStudioTab';
import { CpuGridTab } from './studio/CpuGridTab';

export type StudioTabId = 'kart' | 'skin' | 'skin_place' | 'pfp' | 'course' | 'music' | 'cpus';

interface RaceStudioProps {
    initialTab?: StudioTabId;
    skins: MinecraftSkinDef[];
    equippedSkinId: string;
    playerProfile: PlayerProfile;
    customKarts: CustomKartSpec[];
    selectedVehicleRef: string;
    customCourses: CustomTrackSpec[];
    musicTracks: CustomMusicTrack[];
    selectedMusicId: string;
    fanfares: AudioClipSpec[];
    selectedFanfareId: string;
    countdownTicks: AudioClipSpec[];
    selectedCountdownTickId: string;
    countdownGos: AudioClipSpec[];
    selectedCountdownGoId: string;
    resultsJingles: AudioClipSpec[];
    resultsJingleByTier: Record<ResultsTier, string>;
    resultsMusicList: AudioClipSpec[];
    resultsMusicByTier: Record<ResultsTier, string>;
    licenseMusicList: AudioClipSpec[];
    selectedLicenseMusicId: string;
    characterMusicList: AudioClipSpec[];
    selectedCharacterMusicId: string;
    cpuSetups: CpuRacerSetup[];
    globalCpuProfile: CpuDrivingProfile;
    onSaveSkin: (skin: MinecraftSkinDef, equip?: boolean, pfpOverride?: string) => void;
    onDeleteSkin: (id: string) => void;
    onEquipSkin: (id: string) => void;
    onSaveProfile: (profile: PlayerProfile) => void;
    onSaveKart: (spec: CustomKartSpec, equip?: boolean) => void;
    onDeleteKart: (id: string) => void;
    onEquipKart: (vehicleRef: string) => void;
    onSaveCourse: (course: CustomTrackSpec) => void;
    onDeleteCourse: (id: string) => void;
    onRaceCustomCourse: (course: CustomTrackSpec) => void;
    onSaveMusic: (track: CustomMusicTrack, select?: boolean) => void;
    onDeleteMusic: (id: string) => void;
    onSelectMusic: (id: string) => void;
    onSaveClip: (clip: AudioClipSpec, select?: boolean) => void;
    onDeleteClip: (id: string) => void;
    onSelectFanfare: (id: string) => void;
    onSelectCountdownTick: (id: string) => void;
    onSelectCountdownGo: (id: string) => void;
    onSelectResultsJingleForTier: (tier: ResultsTier, id: string) => void;
    onSelectResultsMusicForTier: (tier: ResultsTier, id: string) => void;
    onSelectLicenseMusic: (id: string) => void;
    onSelectCharacterMusic: (id: string) => void;
    onChangeCpuSetups: (list: CpuRacerSetup[]) => void;
    onChangeGlobalCpuProfile: (profile: CpuDrivingProfile) => void;
    onClose: () => void;
    onToast: (msg: string) => void;
}

const TABS: { id: StudioTabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'kart', label: 'Kart & Wheels', icon: Wrench },
    { id: 'pfp', label: 'Profile & PFP', icon: Sparkles },
    { id: 'skin', label: 'Skin Studio (64/128)', icon: User },
    { id: 'skin_place', label: 'The Skin Place', icon: Globe },
    { id: 'course', label: '3D Course & Baseplate', icon: Compass },
    { id: 'music', label: 'Audio & Fanfare', icon: Music },
    { id: 'cpus', label: 'CPU Lineup', icon: Users },
];

export const RaceStudio: React.FC<RaceStudioProps> = ({
    initialTab = 'kart',
    skins,
    equippedSkinId,
    playerProfile,
    customKarts,
    selectedVehicleRef,
    customCourses,
    musicTracks,
    selectedMusicId,
    fanfares,
    selectedFanfareId,
    countdownTicks,
    selectedCountdownTickId,
    countdownGos,
    selectedCountdownGoId,
    resultsJingles,
    resultsJingleByTier,
    resultsMusicList,
    resultsMusicByTier,
    licenseMusicList,
    selectedLicenseMusicId,
    characterMusicList,
    selectedCharacterMusicId,
    cpuSetups,
    globalCpuProfile,
    onSaveSkin,
    onDeleteSkin,
    onEquipSkin,
    onSaveProfile,
    onSaveKart,
    onDeleteKart,
    onEquipKart,
    onSaveCourse,
    onDeleteCourse,
    onRaceCustomCourse,
    onSaveMusic,
    onDeleteMusic,
    onSelectMusic,
    onSaveClip,
    onDeleteClip,
    onSelectFanfare,
    onSelectCountdownTick,
    onSelectCountdownGo,
    onSelectResultsJingleForTier,
    onSelectResultsMusicForTier,
    onSelectLicenseMusic,
    onSelectCharacterMusic,
    onChangeCpuSetups,
    onChangeGlobalCpuProfile,
    onClose,
    onToast,
}) => {
    const [tab, setTab] = useState<StudioTabId>(initialTab);
    const activeSkin = skins.find((s) => s.id === equippedSkinId) ?? skins[0];

    return (
        <div className="fixed inset-0 z-50 bg-zinc-950 text-white flex flex-col overflow-hidden">
            {/* Top Studio Header Bar */}
            <header className="border-b border-white/10 bg-zinc-900/95 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-amber-500 text-black flex items-center justify-center font-black">
                        RS
                    </div>
                    <div>
                        <h2 className="text-base sm:text-lg font-black italic tracking-tight uppercase text-white">
                            Race Studio
                        </h2>
                        <p className="text-[11px] text-zinc-400">
                            Karts, Scratch &amp; PFP profiles, PlanetMinecraft skins, 3D courses, baseplates &amp; custom audio
                        </p>
                    </div>
                </div>

                {/* Primary Studio Tabs */}
                <nav className="flex flex-wrap items-center gap-1 bg-zinc-950 p-1 rounded-2xl border border-white/10">
                    {TABS.map(({ id, label, icon: Icon }) => (
                        <button
                            key={id}
                            onClick={() => setTab(id)}
                            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition cursor-pointer ${
                                tab === id
                                    ? 'bg-amber-500 text-black shadow-sm'
                                    : 'text-zinc-400 hover:text-white hover:bg-white/5'
                            }`}
                        >
                            <Icon className="w-3.5 h-3.5" />
                            <span>{label}</span>
                        </button>
                    ))}
                </nav>

                <button
                    onClick={onClose}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white transition cursor-pointer"
                >
                    <X className="w-4 h-4" /> Back to Track
                </button>
            </header>

            {/* Studio Content Workspace */}
            <main className="flex-1 overflow-y-auto p-4 sm:p-6 max-w-7xl w-full mx-auto">
                {tab === 'kart' && (
                    <KartLabTab
                        karts={customKarts}
                        selectedVehicleRef={selectedVehicleRef}
                        playerSkinDataUrl={activeSkin?.dataUrl ?? ''}
                        onSaveKart={onSaveKart}
                        onDeleteKart={onDeleteKart}
                        onEquipKart={onEquipKart}
                        onToast={onToast}
                    />
                )}
                {tab === 'pfp' && (
                    <PfpMakerTab
                        profile={playerProfile}
                        equippedSkin={activeSkin}
                        onSaveProfile={onSaveProfile}
                        onToast={onToast}
                    />
                )}
                {tab === 'skin' && (
                    <SkinStudioTab
                        skins={skins}
                        equippedSkinId={equippedSkinId}
                        onSaveSkin={onSaveSkin}
                        onDeleteSkin={onDeleteSkin}
                        onEquipSkin={onEquipSkin}
                        onToast={onToast}
                    />
                )}
                {tab === 'skin_place' && (
                    <SkinPlaceTab
                        skins={skins}
                        onImportSkin={(skin, equip, pfp) => onSaveSkin(skin, equip, pfp)}
                        onToast={onToast}
                    />
                )}
                {tab === 'course' && (
                    <CourseCpuTab
                        courses={customCourses}
                        musicTracks={musicTracks}
                        onSaveCourse={onSaveCourse}
                        onDeleteCourse={onDeleteCourse}
                        onRaceCustomCourse={(c) => {
                            onRaceCustomCourse(c);
                            onClose();
                        }}
                        onToast={onToast}
                    />
                )}
                {tab === 'music' && (
                    <MusicStudioTab
                        tracks={musicTracks}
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
                        onSaveTrack={onSaveMusic}
                        onDeleteTrack={onDeleteMusic}
                        onSelectTrack={onSelectMusic}
                        onSaveClip={onSaveClip}
                        onDeleteClip={onDeleteClip}
                        onSelectFanfare={onSelectFanfare}
                        onSelectCountdownTick={onSelectCountdownTick}
                        onSelectCountdownGo={onSelectCountdownGo}
                        onSelectResultsJingleForTier={onSelectResultsJingleForTier}
                        onSelectResultsMusicForTier={onSelectResultsMusicForTier}
                        onSelectLicenseMusic={onSelectLicenseMusic}
                        onSelectCharacterMusic={onSelectCharacterMusic}
                        onToast={onToast}
                    />
                )}
                {tab === 'cpus' && (
                    <CpuGridTab
                        cpuSetups={cpuSetups}
                        globalCpuProfile={globalCpuProfile}
                        skins={skins}
                        customKarts={customKarts}
                        playerProfile={playerProfile}
                        equippedSkin={activeSkin}
                        onSaveProfile={onSaveProfile}
                        onChangeCpuSetups={onChangeCpuSetups}
                        onChangeGlobalCpuProfile={onChangeGlobalCpuProfile}
                        onToast={onToast}
                    />
                )}
            </main>
        </div>
    );
};
