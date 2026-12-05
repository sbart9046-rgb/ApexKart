import React, { useEffect, useRef, useState } from 'react';
import { Music, Play, Square, Upload, Plus, Trash2, Check, Volume2, Trophy, Sparkles } from 'lucide-react';
import {
    BUILTIN_MUSIC_TRACKS,
    type AudioClipRole,
    type AudioClipSpec,
    type CustomMusicTrack,
    type ResultsTier,
} from '../../engine/customContent';
import { MusicEngine } from '../../engine/music';
import { AudioEngine } from '../../engine/audio';

interface MusicStudioTabProps {
    tracks: CustomMusicTrack[];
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
    onSaveTrack: (track: CustomMusicTrack, select?: boolean) => void;
    onDeleteTrack: (id: string) => void;
    onSelectTrack: (id: string) => void;
    onSaveClip: (clip: AudioClipSpec, select?: boolean) => void;
    onDeleteClip: (id: string) => void;
    onSelectFanfare: (id: string) => void;
    onSelectCountdownTick: (id: string) => void;
    onSelectCountdownGo: (id: string) => void;
    onSelectResultsJingleForTier: (tier: ResultsTier, id: string) => void;
    onSelectResultsMusicForTier: (tier: ResultsTier, id: string) => void;
    onSelectLicenseMusic: (id: string) => void;
    onSelectCharacterMusic: (id: string) => void;
    onToast: (msg: string) => void;
}

const LEAD_NOTES = [0, 60, 62, 64, 67, 69, 71, 72, 74];
const BASS_NOTES = [0, 36, 38, 40, 43, 45, 48];
const NOTE_NAMES: Record<number, string> = {
    0: '·',
    36: 'C2',
    38: 'D2',
    40: 'E2',
    43: 'G2',
    45: 'A2',
    48: 'C3',
    60: 'C4',
    62: 'D4',
    64: 'E4',
    67: 'G4',
    69: 'A4',
    71: 'B4',
    72: 'C5',
    74: 'D5',
};

export const MusicStudioTab: React.FC<MusicStudioTabProps> = ({
    tracks,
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
    onSaveTrack,
    onDeleteTrack,
    onSelectTrack,
    onSaveClip,
    onDeleteClip,
    onSelectFanfare,
    onSelectCountdownTick,
    onSelectCountdownGo,
    onSelectResultsJingleForTier,
    onSelectResultsMusicForTier,
    onSelectLicenseMusic,
    onSelectCharacterMusic,
    onToast,
}) => {
    const [section, setSection] = useState<'bgm' | 'fanfare' | 'countdown' | 'results' | 'menu_music'>('bgm');
    const [resultsTier, setResultsTier] = useState<ResultsTier>('1_2');

    const initial = tracks.find((t) => t.id === selectedMusicId) ?? tracks[0] ?? BUILTIN_MUSIC_TRACKS[0]!;
    const [draft, setDraft] = useState<CustomMusicTrack>(() => ({
        ...initial,
        steps: [
            [...initial.steps[0]],
            [...initial.steps[1]],
            [...initial.steps[2]],
        ],
    }));
    const [isPreviewing, setIsPreviewing] = useState(false);
    const previewMusicRef = useRef<MusicEngine | null>(null);
    const previewAudioRef = useRef<AudioEngine | null>(null);

    useEffect(() => {
        return () => {
            previewMusicRef.current?.stop();
            previewMusicRef.current = null;
            previewAudioRef.current?.stopCountdownPreview();
            previewAudioRef.current = null;
        };
    }, []);

    useEffect(() => {
        if (isPreviewing && previewMusicRef.current && section === 'bgm') {
            previewMusicRef.current.setTrack(draft);
        }
    }, [draft, isPreviewing, section]);

    const togglePreview = () => {
        previewAudioRef.current?.stopCountdownPreview();
        if (!previewMusicRef.current) previewMusicRef.current = new MusicEngine();
        if (isPreviewing) {
            previewMusicRef.current.stop();
            setIsPreviewing(false);
        } else {
            previewMusicRef.current.setTrack(draft);
            previewMusicRef.current.start();
            setIsPreviewing(true);
        }
    };

    const previewClip = (clip: AudioClipSpec) => {
        if (clip.role === 'countdown_tick' || clip.role === 'countdown_go') {
            previewMusicRef.current?.stop();
            setIsPreviewing(false);
            if (!previewAudioRef.current) previewAudioRef.current = new AudioEngine();
            previewAudioRef.current.previewCountdownClip(clip.role === 'countdown_tick' ? 'tick' : 'go', clip);
            onToast(`Previewing: ${clip.name}`);
            return;
        }
        previewAudioRef.current?.stopCountdownPreview();
        if (!previewMusicRef.current) previewMusicRef.current = new MusicEngine();
        previewMusicRef.current.stop();
        setIsPreviewing(false);
        if (clip.role === 'license_music' || clip.role === 'character_music') {
            previewMusicRef.current.playMenuLoop(clip);
        } else if (clip.role === 'results_music') {
            previewMusicRef.current.playResultsSequence(
                { id: '_none', name: 'None', role: 'results_jingle', kind: 'preset', presetKey: 'none' },
                clip,
            );
        } else {
            previewMusicRef.current.playClipOnce(clip);
        }
        onToast(`Previewing: ${clip.name}`);
    };

    const previewCountdownSequence = () => {
        previewMusicRef.current?.stop();
        setIsPreviewing(false);
        if (!previewAudioRef.current) previewAudioRef.current = new AudioEngine();
        const tick = countdownTicks.find((c) => c.id === selectedCountdownTickId) ?? countdownTicks[0];
        const go = countdownGos.find((c) => c.id === selectedCountdownGoId) ?? countdownGos[0];
        previewAudioRef.current.previewCountdownSequence(tick, go);
        onToast('Playing 3 · 2 · 1 (Sound 1 ×3) -> GO! (Sound 2)');
    };

    const previewFullResults = (tier: ResultsTier = resultsTier) => {
        previewAudioRef.current?.stopCountdownPreview();
        if (!previewMusicRef.current) previewMusicRef.current = new MusicEngine();
        const jingleId = resultsJingleByTier[tier];
        const musicId = resultsMusicByTier[tier];
        const jingle = resultsJingles.find((c) => c.id === jingleId) ?? resultsJingles[0];
        const rMusic = resultsMusicList.find((c) => c.id === musicId) ?? resultsMusicList[0];
        previewMusicRef.current.playResultsSequence(jingle, rMusic);
        const tierLabel = tier === '1_2' ? '1st–2nd Place' : tier === '3_4' ? '3rd–4th Place' : '5th–8th Place';
        onToast(`Playing ${tierLabel} Results Jingle -> Results Music`);
    };

    const cycleStep = (channel: 0 | 1 | 2, stepIdx: number) => {
        setDraft((d) => {
            const copy: [number[], number[], number[]] = [[...d.steps[0]], [...d.steps[1]], [...d.steps[2]]];
            const cur = copy[channel]![stepIdx] ?? 0;
            if (channel === 0) {
                const pos = LEAD_NOTES.indexOf(cur);
                copy[0]![stepIdx] = LEAD_NOTES[(pos + 1) % LEAD_NOTES.length]!;
            } else if (channel === 1) {
                const pos = BASS_NOTES.indexOf(cur);
                copy[1]![stepIdx] = BASS_NOTES[(pos + 1) % BASS_NOTES.length]!;
            } else {
                copy[2]![stepIdx] = (cur + 1) % 4;
            }
            return { ...d, kind: 'sequencer', steps: copy };
        });
    };

    const handleUploadAudio = (file: File | undefined) => {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            const url = typeof reader.result === 'string' ? reader.result : '';
            if (!url) return;
            const uploaded: CustomMusicTrack = {
                id: `music_audio_${Date.now()}`,
                name: file.name.replace(/\.[^.]+$/, '') || 'Uploaded Track',
                kind: 'audio',
                isBuiltin: false,
                bpm: 130,
                waveform: 'square',
                steps: draft.steps,
                audioDataUrl: url,
            };
            setDraft(uploaded);
            onSaveTrack(uploaded, true);
            onToast(`Loaded custom race audio: ${uploaded.name}`);
        };
        reader.readAsDataURL(file);
    };

    const handleUploadRoleClip = (
        role: AudioClipRole,
        file: File | undefined,
        onUploadedSelect?: (id: string) => void,
    ) => {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            const url = typeof reader.result === 'string' ? reader.result : '';
            if (!url) return;
            const clip: AudioClipSpec = {
                id: `clip_${role}_${Date.now()}`,
                name: file.name.replace(/\.[^.]+$/, '') || 'Custom Audio Clip',
                role,
                kind: 'audio',
                audioDataUrl: url,
                isBuiltin: false,
            };
            onSaveClip(clip, !onUploadedSelect);
            onUploadedSelect?.(clip.id);
            onToast(`Saved & selected: ${clip.name}`);
        };
        reader.readAsDataURL(file);
    };

    const handleSave = (select: boolean) => {
        const cleanId = draft.isBuiltin ? `music_${Date.now()}` : draft.id;
        const saved: CustomMusicTrack = {
            ...draft,
            id: cleanId,
            name: draft.name.trim() || 'Custom Beat',
            isBuiltin: false,
        };
        setDraft(saved);
        onSaveTrack(saved, select);
        onToast(select ? `${saved.name} saved & active!` : `${saved.name} saved!`);
    };

    const renderClipList = (
        title: string,
        icon: React.ReactNode,
        role: AudioClipRole,
        items: AudioClipSpec[],
        selectedId: string,
        onSelect: (id: string) => void,
        onUploadedSelect?: (id: string) => void,
    ) => (
        <div className="bg-zinc-900/75 border border-white/10 rounded-2xl p-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                <div className="flex items-center gap-2 text-sm font-black uppercase tracking-wider text-white">
                    {icon}
                    <span>{title}</span>
                </div>
                <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 text-xs font-bold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" /> Upload MP3/WAV
                    <input
                        type="file"
                        accept="audio/*"
                        className="hidden"
                        onChange={(e) => {
                            handleUploadRoleClip(role, e.target.files?.[0], onUploadedSelect);
                            e.target.value = '';
                        }}
                    />
                </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {items.map((clip) => {
                    const active = clip.id === selectedId;
                    return (
                        <div
                            key={clip.id}
                            onClick={() => onSelect(clip.id)}
                            className={`p-3 rounded-xl border cursor-pointer flex items-center justify-between gap-2 transition ${
                                active
                                    ? 'bg-amber-500/15 border-amber-400 text-white'
                                    : 'bg-zinc-950/70 border-white/10 hover:border-white/25 text-zinc-300'
                            }`}
                        >
                            <div className="min-w-0">
                                <div className="text-xs font-bold truncate">{clip.name}</div>
                                <div className="text-[10px] text-zinc-400">
                                    {clip.kind === 'audio' ? 'Uploaded Audio File' : 'Built-in Synth Preset'}
                                </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        previewClip(clip);
                                    }}
                                    className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-emerald-300"
                                    title="Preview Audio"
                                >
                                    <Play className="w-3.5 h-3.5 fill-emerald-300" />
                                </button>
                                {active && (
                                    <span className="px-2 py-0.5 rounded bg-amber-500 text-black text-[10px] font-black">
                                        ACTIVE
                                    </span>
                                )}
                                {!clip.isBuiltin && (
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onDeleteClip(clip.id);
                                        }}
                                        className="p-1 rounded text-red-400 hover:bg-red-500/20"
                                    >
                                        <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );

    return (
        <div className="flex flex-col gap-4 h-full">
            {/* Audio Category Selector */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-zinc-900/70 border border-white/10 rounded-2xl p-2">
                <div className="flex flex-wrap gap-1.5">
                    {([
                        { id: 'bgm', label: 'Race Music & Course Audio' },
                        { id: 'menu_music', label: 'Licence & Character Music' },
                        { id: 'fanfare', label: 'Pre-Countdown Fanfare' },
                        { id: 'countdown', label: '3-2-1-GO! Sounds' },
                        { id: 'results', label: 'Results Jingle & Podium Music' },
                    ] as const).map((s) => (
                        <button
                            key={s.id}
                            onClick={() => {
                                previewMusicRef.current?.stop();
                                previewAudioRef.current?.stopCountdownPreview();
                                setIsPreviewing(false);
                                setSection(s.id);
                            }}
                            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                                section === s.id
                                    ? 'bg-amber-500 text-black'
                                    : 'text-zinc-300 hover:text-white hover:bg-white/5'
                            }`}
                        >
                            {s.label}
                        </button>
                    ))}
                </div>
                <button
                    onClick={() => {
                        previewMusicRef.current?.stop();
                        previewAudioRef.current?.stopCountdownPreview();
                        setIsPreviewing(false);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-zinc-200"
                >
                    <Square className="w-3 h-3" /> Stop All Preview
                </button>
            </div>

            {section === 'fanfare' && (
                <div className="space-y-4">
                    {renderClipList(
                        'Pre-Countdown Race Fanfare',
                        <Sparkles className="w-4 h-4 text-amber-400" />,
                        'fanfare',
                        fanfares,
                        selectedFanfareId,
                        onSelectFanfare,
                    )}
                    <div className="bg-zinc-900/60 border border-white/10 rounded-2xl p-4 text-xs text-zinc-400">
                        This fanfare plays cleanly before the <strong className="text-white">3 · 2 · 1 · GO!</strong> countdown starts on every race, then crossfades into the course music track.
                    </div>
                </div>
            )}

            {section === 'countdown' && (
                <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 bg-zinc-900/60 border border-white/10 rounded-2xl p-4">
                        <div className="text-xs text-zinc-300">
                            The <strong className="text-amber-300">First Sound</strong> plays <strong className="text-white">3 times</strong> (on 3, 2, 1), and the <strong className="text-emerald-300">Second Sound</strong> plays right after (on GO!).
                        </div>
                        <button
                            onClick={previewCountdownSequence}
                            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-black uppercase cursor-pointer"
                        >
                            <Volume2 className="w-4 h-4" /> Test 3 · 2 · 1 · GO! Sequence
                        </button>
                    </div>
                    {renderClipList(
                        'First Sound: 3 · 2 · 1 (Plays 3 Times)',
                        <Volume2 className="w-4 h-4 text-amber-400" />,
                        'countdown_tick',
                        countdownTicks,
                        selectedCountdownTickId,
                        onSelectCountdownTick,
                    )}
                    {renderClipList(
                        'Second Sound: GO! (Plays After First Sound)',
                        <Sparkles className="w-4 h-4 text-emerald-400" />,
                        'countdown_go',
                        countdownGos,
                        selectedCountdownGoId,
                        onSelectCountdownGo,
                    )}
                </div>
            )}

            {section === 'menu_music' && (
                <div className="space-y-4">
                    {renderClipList(
                        'Select Licence Screen Music',
                        <Sparkles className="w-4 h-4 text-sky-400" />,
                        'license_music',
                        licenseMusicList,
                        selectedLicenseMusicId,
                        onSelectLicenseMusic,
                    )}
                    {renderClipList(
                        'Characters Select Screen Music',
                        <Music className="w-4 h-4 text-indigo-400" />,
                        'character_music',
                        characterMusicList,
                        selectedCharacterMusicId,
                        onSelectCharacterMusic,
                    )}
                </div>
            )}

            {section === 'results' && (
                <div className="space-y-4">
                    {/* Placement Rank Tier Selector: 1st-2nd, 3rd-4th, 5th-8th */}
                    <div className="bg-zinc-900/75 border border-white/10 rounded-2xl p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <div className="text-xs font-black uppercase tracking-wider text-white">
                                    Placement Results Audio Tiers
                                </div>
                                <div className="text-[11px] text-zinc-400">
                                    Set separate finish jingles and post-race music loops for 1st–2nd, 3rd–4th, and 5th–8th place.
                                </div>
                            </div>
                            <button
                                onClick={() => previewFullResults(resultsTier)}
                                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-black uppercase cursor-pointer"
                            >
                                <Volume2 className="w-4 h-4" /> Test{' '}
                                {resultsTier === '1_2' ? '1st–2nd' : resultsTier === '3_4' ? '3rd–4th' : '5th–8th'}{' '}
                                Sequence
                            </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            {(
                                [
                                    {
                                        id: '1_2' as const,
                                        title: '1st – 2nd Place',
                                        badge: 'GOLD / SILVER',
                                        accent: 'text-amber-300',
                                    },
                                    {
                                        id: '3_4' as const,
                                        title: '3rd – 4th Place',
                                        badge: 'PODIUM / TOP HALF',
                                        accent: 'text-sky-300',
                                    },
                                    {
                                        id: '5_8' as const,
                                        title: '5th – 8th Place',
                                        badge: 'FINISH TIER',
                                        accent: 'text-rose-300',
                                    },
                                ] as const
                            ).map((t) => {
                                const selected = resultsTier === t.id;
                                const jName =
                                    resultsJingles.find((c) => c.id === resultsJingleByTier[t.id])?.name ?? 'Default';
                                const mName =
                                    resultsMusicList.find((c) => c.id === resultsMusicByTier[t.id])?.name ?? 'Default';
                                return (
                                    <button
                                        key={t.id}
                                        type="button"
                                        onClick={() => setResultsTier(t.id)}
                                        className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                                            selected
                                                ? 'bg-amber-500/15 border-amber-400 text-white'
                                                : 'bg-zinc-950/70 border-white/10 hover:border-white/25 text-zinc-300'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs font-black uppercase">{t.title}</span>
                                            <span className={`text-[9px] font-black tracking-wider ${t.accent}`}>
                                                {t.badge}
                                            </span>
                                        </div>
                                        <div className="text-[10px] text-zinc-400 truncate mt-1">
                                            Jingle: <span className="text-zinc-200">{jName}</span>
                                        </div>
                                        <div className="text-[10px] text-zinc-400 truncate">
                                            Music: <span className="text-zinc-200">{mName}</span>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {renderClipList(
                        `Results Finish Jingle (${
                            resultsTier === '1_2' ? '1st–2nd Place' : resultsTier === '3_4' ? '3rd–4th Place' : '5th–8th Place'
                        })`,
                        <Trophy className="w-4 h-4 text-amber-400" />,
                        'results_jingle',
                        resultsJingles,
                        resultsJingleByTier[resultsTier],
                        (id) => onSelectResultsJingleForTier(resultsTier, id),
                        (id) => onSelectResultsJingleForTier(resultsTier, id),
                    )}
                    {renderClipList(
                        `Post-Race Results Music (${
                            resultsTier === '1_2' ? '1st–2nd Place' : resultsTier === '3_4' ? '3rd–4th Place' : '5th–8th Place'
                        })`,
                        <Music className="w-4 h-4 text-cyan-400" />,
                        'results_music',
                        resultsMusicList,
                        resultsMusicByTier[resultsTier],
                        (id) => onSelectResultsMusicForTier(resultsTier, id),
                        (id) => onSelectResultsMusicForTier(resultsTier, id),
                    )}
                </div>
            )}

            {section === 'bgm' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 flex-1">
                    {/* Left: Track List + Upload */}
                    <div className="lg:col-span-4 flex flex-col gap-3 bg-zinc-900/70 border border-white/10 rounded-2xl p-4">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">Music Tracks</span>
                            <div className="flex gap-1.5">
                                <label className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 text-xs font-bold cursor-pointer">
                                    <Upload className="w-3.5 h-3.5" /> Upload MP3/WAV
                                    <input
                                        type="file"
                                        accept="audio/*"
                                        className="hidden"
                                        onChange={(e) => {
                                            handleUploadAudio(e.target.files?.[0]);
                                            e.target.value = '';
                                        }}
                                    />
                                </label>
                                <button
                                    onClick={() =>
                                        setDraft({
                                            ...BUILTIN_MUSIC_TRACKS[0]!,
                                            id: `music_${Date.now()}`,
                                            name: `Synth Loop ${tracks.length + 1}`,
                                            isBuiltin: false,
                                        })
                                    }
                                    className="flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-xs font-bold"
                                >
                                    <Plus className="w-3.5 h-3.5" /> New
                                </button>
                            </div>
                        </div>

                        <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                            {tracks.map((m) => {
                                const editing = m.id === draft.id;
                                const active = m.id === selectedMusicId;
                                return (
                                    <div
                                        key={m.id}
                                        onClick={() =>
                                            setDraft({
                                                ...m,
                                                steps: [[...m.steps[0]], [...m.steps[1]], [...m.steps[2]]],
                                            })
                                        }
                                        className={`p-3 rounded-xl border cursor-pointer flex items-center justify-between gap-2 ${
                                            editing
                                                ? 'bg-amber-500/15 border-amber-400/70'
                                                : 'bg-zinc-950/60 border-white/10 hover:border-white/25'
                                        }`}
                                    >
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <Music className="w-4 h-4 text-amber-400 shrink-0" />
                                            <div className="min-w-0">
                                                <div className="text-xs font-bold text-white truncate">{m.name}</div>
                                                <div className="text-[10px] text-zinc-400">
                                                    {m.kind === 'audio' ? 'Uploaded Audio File' : `${m.bpm} BPM • ${m.waveform}`}
                                                </div>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-1 shrink-0">
                                            {active ? (
                                                <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                                                    ACTIVE
                                                </span>
                                            ) : (
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        onSelectTrack(m.id);
                                                        onToast(`Selected music: ${m.name}`);
                                                    }}
                                                    className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[10px] font-bold text-white"
                                                >
                                                    Use
                                                </button>
                                            )}
                                            {!m.isBuiltin && (
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        onDeleteTrack(m.id);
                                                    }}
                                                    className="p-1 rounded text-red-400 hover:bg-red-500/20"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Right: 16-Step Sequencer & Controls */}
                    <div className="lg:col-span-8 flex flex-col gap-4 bg-zinc-900/70 border border-white/10 rounded-2xl p-4 sm:p-5">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                            <input
                                type="text"
                                value={draft.name}
                                onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                                className="bg-zinc-950 border border-white/15 rounded-xl px-3 py-1.5 text-sm font-bold text-white focus:outline-none focus:border-amber-400 w-56"
                            />
                            <button
                                onClick={togglePreview}
                                className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black uppercase ${
                                    isPreviewing
                                        ? 'bg-red-500 hover:bg-red-400 text-white'
                                        : 'bg-emerald-500 hover:bg-emerald-400 text-black'
                                }`}
                            >
                                {isPreviewing ? <Square className="w-3.5 h-3.5 fill-white" /> : <Play className="w-3.5 h-3.5 fill-black" />}
                                {isPreviewing ? 'Stop Preview' : 'Play Loop'}
                            </button>
                        </div>

                        {draft.kind === 'audio' ? (
                            <div className="flex-1 flex flex-col items-center justify-center bg-zinc-950/70 border border-white/10 rounded-xl p-6 text-center gap-3">
                                <Music className="w-10 h-10 text-cyan-400" />
                                <div className="text-sm font-bold text-white">Custom Audio File Ready: {draft.name}</div>
                                <p className="text-xs text-zinc-400 max-w-md">
                                    Stored persistently via IndexedDB so large MP3/WAV tracks work reliably across races and courses, with Final Lap speedup.
                                </p>
                            </div>
                        ) : (
                            <>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <label className="flex flex-col gap-1 bg-zinc-950/70 border border-white/10 rounded-xl p-3">
                                        <div className="flex justify-between text-xs text-zinc-300">
                                            <span>Tempo (BPM)</span>
                                            <span className="font-mono font-bold text-amber-400">{draft.bpm} BPM</span>
                                        </div>
                                        <input
                                            type="range"
                                            min={90}
                                            max={185}
                                            value={draft.bpm}
                                            onChange={(e) => setDraft((d) => ({ ...d, bpm: Number(e.target.value) }))}
                                            className="w-full accent-amber-400 h-1.5"
                                        />
                                    </label>

                                    <div className="bg-zinc-950/70 border border-white/10 rounded-xl p-3">
                                        <div className="text-xs text-zinc-400 mb-1.5 font-semibold">Lead Synth Waveform</div>
                                        <div className="grid grid-cols-4 gap-1.5">
                                            {(['square', 'sawtooth', 'triangle', 'sine'] as const).map((wf) => (
                                                <button
                                                    key={wf}
                                                    onClick={() => setDraft((d) => ({ ...d, waveform: wf }))}
                                                    className={`py-1 rounded-lg border text-[11px] font-bold uppercase ${
                                                        draft.waveform === wf
                                                            ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                                                            : 'bg-zinc-900 border-white/10 text-zinc-400'
                                                    }`}
                                                >
                                                    {wf}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                {/* 16-Step Click Sequencer */}
                                <div className="bg-zinc-950/75 border border-white/10 rounded-xl p-3.5 space-y-3 overflow-x-auto">
                                    <div className="text-xs text-zinc-400">
                                        Click any step block to cycle notes/drums (supports Final Lap speedup):
                                    </div>
                                    {[
                                        { ch: 0 as const, label: 'Lead Synth', color: 'bg-amber-500 text-black' },
                                        { ch: 1 as const, label: 'Bassline', color: 'bg-cyan-500 text-black' },
                                        { ch: 2 as const, label: 'Drums', color: 'bg-rose-500 text-white' },
                                    ].map(({ ch, label, color }) => (
                                        <div key={label} className="flex items-center gap-2 min-w-[600px]">
                                            <span className="w-20 text-[11px] font-bold text-zinc-300 shrink-0">{label}</span>
                                            <div className="grid grid-cols-[repeat(16,minmax(0,1fr))] gap-1 flex-1">
                                                {Array.from({ length: 16 }, (_, i) => {
                                                    const val = draft.steps[ch]?.[i] ?? 0;
                                                    const active = val > 0;
                                                    const display =
                                                        ch === 2
                                                            ? val === 0
                                                                ? '·'
                                                                : val === 1
                                                                  ? 'K'
                                                                  : val === 2
                                                                    ? 'H'
                                                                    : 'K+H'
                                                            : NOTE_NAMES[val] ?? `${val}`;
                                                    return (
                                                        <button
                                                            key={i}
                                                            onClick={() => cycleStep(ch, i)}
                                                            className={`h-9 rounded-md font-mono text-[10px] font-bold border transition ${
                                                                active
                                                                    ? `${color} border-white/30`
                                                                    : i % 4 === 0
                                                                      ? 'bg-zinc-800 border-white/15 text-zinc-500'
                                                                      : 'bg-zinc-900 border-white/10 text-zinc-600'
                                                            }`}
                                                        >
                                                            {display}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </>
                        )}

                        <div className="flex justify-end gap-2.5 border-t border-white/10 pt-3 mt-auto">
                            <button
                                onClick={() => handleSave(false)}
                                className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-white/15 text-xs font-bold text-white"
                            >
                                Save Track
                            </button>
                            <button
                                onClick={() => handleSave(true)}
                                className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-black uppercase tracking-wider"
                            >
                                <Check className="w-4 h-4" /> Save & Set Race Music
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
