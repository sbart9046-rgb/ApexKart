/**
 * Full Race Audio Music Engine:
 * 1) 16-step Web Audio chiptune/synthwave sequencer (with Final Lap tempo boost)
 * 2) Custom uploaded audio tracks (MP3 / WAV / OGG resolved from DataURL or IndexedDB mediaStore)
 * 3) Pre-Countdown Race Fanfares (Web Audio brass/arcade presets or uploaded custom audio)
 * 4) Post-Race Results Jingle -> Results Music loop sequence (customizable presets or uploaded audio)
 */

import {
    BUILTIN_FANFARES,
    BUILTIN_MUSIC_TRACKS,
    BUILTIN_RESULTS_JINGLES,
    BUILTIN_RESULTS_MUSIC,
    type AudioClipSpec,
    type CustomMusicTrack,
} from './customContent';
import { getMediaSync } from './mediaStore';

function midiToFreq(midi: number): number {
    return 440 * Math.pow(2, (midi - 69) / 12);
}

interface FanfareNote {
    delay: number;
    dur: number;
    midi: number;
    wave: OscillatorType;
    gain: number;
}

const FANFARE_SCORES: Record<string, FanfareNote[]> = {
    gp: [
        { delay: 0.0, dur: 0.14, midi: 60, wave: 'sawtooth', gain: 0.22 },
        { delay: 0.16, dur: 0.14, midi: 64, wave: 'sawtooth', gain: 0.22 },
        { delay: 0.32, dur: 0.14, midi: 67, wave: 'sawtooth', gain: 0.24 },
        { delay: 0.50, dur: 0.55, midi: 72, wave: 'sawtooth', gain: 0.28 },
        { delay: 0.50, dur: 0.55, midi: 64, wave: 'triangle', gain: 0.18 },
        { delay: 0.50, dur: 0.55, midi: 48, wave: 'triangle', gain: 0.22 },
    ],
    arcade: [
        { delay: 0.0, dur: 0.12, midi: 62, wave: 'square', gain: 0.18 },
        { delay: 0.12, dur: 0.12, midi: 66, wave: 'square', gain: 0.18 },
        { delay: 0.24, dur: 0.12, midi: 69, wave: 'square', gain: 0.2 },
        { delay: 0.36, dur: 0.12, midi: 74, wave: 'square', gain: 0.22 },
        { delay: 0.52, dur: 0.52, midi: 78, wave: 'square', gain: 0.25 },
    ],
    chip: [
        { delay: 0.0, dur: 0.1, midi: 67, wave: 'square', gain: 0.2 },
        { delay: 0.13, dur: 0.1, midi: 67, wave: 'square', gain: 0.2 },
        { delay: 0.26, dur: 0.1, midi: 69, wave: 'square', gain: 0.2 },
        { delay: 0.42, dur: 0.48, midi: 71, wave: 'square', gain: 0.24 },
        { delay: 0.42, dur: 0.48, midi: 59, wave: 'triangle', gain: 0.22 },
    ],
    f1: [
        { delay: 0.0, dur: 0.18, midi: 57, wave: 'sine', gain: 0.26 },
        { delay: 0.35, dur: 0.18, midi: 64, wave: 'sine', gain: 0.26 },
        { delay: 0.70, dur: 0.45, midi: 69, wave: 'triangle', gain: 0.28 },
    ],
    trophy: [
        { delay: 0.0, dur: 0.14, midi: 64, wave: 'sawtooth', gain: 0.2 },
        { delay: 0.14, dur: 0.14, midi: 67, wave: 'sawtooth', gain: 0.2 },
        { delay: 0.28, dur: 0.14, midi: 71, wave: 'sawtooth', gain: 0.22 },
        { delay: 0.44, dur: 0.24, midi: 76, wave: 'sawtooth', gain: 0.26 },
        { delay: 0.72, dur: 0.75, midi: 79, wave: 'sawtooth', gain: 0.28 },
        { delay: 0.72, dur: 0.75, midi: 67, wave: 'triangle', gain: 0.22 },
    ],
    sparkle: [
        { delay: 0.0, dur: 0.14, midi: 72, wave: 'triangle', gain: 0.22 },
        { delay: 0.1, dur: 0.14, midi: 76, wave: 'triangle', gain: 0.22 },
        { delay: 0.2, dur: 0.14, midi: 79, wave: 'triangle', gain: 0.22 },
        { delay: 0.32, dur: 0.55, midi: 84, wave: 'sine', gain: 0.26 },
    ],
    '8bit': [
        { delay: 0.0, dur: 0.12, midi: 60, wave: 'square', gain: 0.18 },
        { delay: 0.13, dur: 0.12, midi: 64, wave: 'square', gain: 0.18 },
        { delay: 0.26, dur: 0.12, midi: 67, wave: 'square', gain: 0.18 },
        { delay: 0.39, dur: 0.22, midi: 72, wave: 'square', gain: 0.22 },
        { delay: 0.65, dur: 0.6, midi: 76, wave: 'square', gain: 0.24 },
    ],
    mid: [
        { delay: 0.0, dur: 0.13, midi: 62, wave: 'triangle', gain: 0.22 },
        { delay: 0.14, dur: 0.13, midi: 66, wave: 'triangle', gain: 0.22 },
        { delay: 0.28, dur: 0.15, midi: 69, wave: 'sawtooth', gain: 0.2 },
        { delay: 0.45, dur: 0.55, midi: 74, wave: 'triangle', gain: 0.26 },
        { delay: 0.45, dur: 0.55, midi: 62, wave: 'sine', gain: 0.2 },
    ],
    consolation: [
        { delay: 0.0, dur: 0.16, midi: 64, wave: 'triangle', gain: 0.22 },
        { delay: 0.17, dur: 0.16, midi: 62, wave: 'triangle', gain: 0.21 },
        { delay: 0.34, dur: 0.16, midi: 60, wave: 'triangle', gain: 0.2 },
        { delay: 0.52, dur: 0.6, midi: 57, wave: 'sine', gain: 0.24 },
        { delay: 0.52, dur: 0.6, midi: 52, wave: 'triangle', gain: 0.18 },
    ],
};

const RESULTS_MUSIC_TRACKS: Record<string, CustomMusicTrack> = {
    sunset: {
        id: '_res_sunset',
        name: 'Sunset Podium',
        kind: 'sequencer',
        bpm: 112,
        waveform: 'triangle',
        steps: [
            [67, 0, 71, 74, 0, 72, 71, 67, 69, 0, 72, 76, 74, 0, 71, 67],
            [43, 43, 55, 43, 48, 48, 60, 48, 45, 45, 57, 45, 50, 50, 55, 43],
            [1, 0, 2, 0, 1, 2, 2, 0, 1, 0, 2, 0, 1, 2, 3, 2],
        ],
    },
    lounge: {
        id: '_res_lounge',
        name: 'Neon Lounge',
        kind: 'sequencer',
        bpm: 102,
        waveform: 'sine',
        steps: [
            [64, 0, 67, 71, 0, 69, 67, 64, 62, 0, 67, 71, 69, 0, 66, 62],
            [40, 40, 47, 40, 45, 45, 52, 45, 38, 38, 45, 38, 43, 43, 47, 43],
            [1, 2, 0, 2, 1, 2, 0, 2, 1, 2, 0, 2, 1, 2, 2, 0],
        ],
    },
    chiptune: {
        id: '_res_chiptune',
        name: 'Champion Loop',
        kind: 'sequencer',
        bpm: 124,
        waveform: 'square',
        steps: [
            [72, 0, 76, 79, 76, 74, 72, 0, 69, 0, 72, 76, 74, 0, 71, 74],
            [48, 48, 55, 48, 45, 45, 52, 45, 41, 41, 48, 41, 43, 43, 55, 43],
            [1, 2, 3, 2, 1, 2, 3, 2, 1, 2, 3, 2, 1, 2, 3, 3],
        ],
    },
    chill: {
        id: '_res_chill',
        name: 'Cool-Down Replay Theme',
        kind: 'sequencer',
        bpm: 96,
        waveform: 'sine',
        steps: [
            [62, 0, 65, 69, 0, 67, 65, 0, 60, 0, 64, 67, 65, 0, 62, 0],
            [38, 0, 45, 0, 41, 0, 48, 0, 36, 0, 43, 0, 38, 0, 45, 0],
            [1, 0, 2, 0, 1, 2, 0, 0, 1, 0, 2, 0, 1, 2, 0, 2],
        ],
    },
    lic_breeze: {
        id: '_menu_lic_breeze',
        name: 'Licence Menu Breeze',
        kind: 'sequencer',
        bpm: 108,
        waveform: 'sine',
        steps: [
            [67, 0, 71, 74, 0, 76, 74, 71, 69, 0, 72, 74, 71, 0, 67, 0],
            [48, 0, 55, 0, 45, 0, 52, 0, 41, 0, 48, 0, 43, 0, 55, 0],
            [1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 2, 2, 0],
        ],
    },
    lic_lounge: {
        id: '_menu_lic_lounge',
        name: 'Silver Card Lounge',
        kind: 'sequencer',
        bpm: 100,
        waveform: 'triangle',
        steps: [
            [64, 67, 71, 0, 72, 71, 67, 0, 62, 66, 69, 0, 71, 67, 64, 0],
            [40, 0, 47, 0, 45, 0, 52, 0, 38, 0, 45, 0, 43, 0, 47, 0],
            [1, 2, 0, 2, 1, 2, 0, 2, 1, 2, 0, 2, 1, 2, 0, 2],
        ],
    },
    lic_chip: {
        id: '_menu_lic_chip',
        name: 'Retro Title Chime',
        kind: 'sequencer',
        bpm: 118,
        waveform: 'square',
        steps: [
            [72, 0, 76, 79, 0, 76, 72, 0, 69, 0, 72, 76, 0, 74, 71, 67],
            [48, 48, 55, 48, 48, 55, 48, 55, 45, 45, 52, 45, 43, 43, 55, 43],
            [1, 0, 2, 0, 1, 2, 0, 2, 1, 0, 2, 0, 1, 2, 3, 2],
        ],
    },
    char_paddock: {
        id: '_menu_char_paddock',
        name: 'Driver Paddock Theme',
        kind: 'sequencer',
        bpm: 120,
        waveform: 'triangle',
        steps: [
            [64, 67, 0, 71, 74, 0, 72, 71, 69, 72, 0, 76, 74, 0, 71, 67],
            [40, 40, 52, 40, 43, 43, 55, 43, 45, 45, 57, 45, 43, 43, 55, 43],
            [1, 2, 3, 2, 1, 2, 3, 2, 1, 2, 3, 2, 1, 2, 3, 3],
        ],
    },
    char_pulse: {
        id: '_menu_char_pulse',
        name: 'Neon Garage Pulse',
        kind: 'sequencer',
        bpm: 126,
        waveform: 'sawtooth',
        steps: [
            [60, 0, 64, 67, 72, 0, 71, 67, 65, 0, 69, 72, 74, 0, 71, 67],
            [36, 36, 48, 36, 43, 43, 55, 43, 41, 41, 53, 41, 43, 43, 55, 43],
            [1, 2, 1, 2, 1, 2, 3, 2, 1, 2, 1, 2, 1, 2, 3, 2],
        ],
    },
    char_funk: {
        id: '_menu_char_funk',
        name: 'Pixel Roster Funk',
        kind: 'sequencer',
        bpm: 116,
        waveform: 'square',
        steps: [
            [67, 71, 0, 74, 0, 72, 71, 67, 64, 67, 0, 71, 74, 0, 72, 69],
            [43, 43, 55, 43, 48, 48, 60, 48, 40, 40, 52, 40, 50, 50, 55, 43],
            [1, 2, 3, 2, 1, 2, 3, 0, 1, 2, 3, 2, 1, 2, 3, 2],
        ],
    },
};

export class MusicEngine {
    private ctx: AudioContext | null = null;
    private master: GainNode | null = null;
    private noiseBuf: AudioBuffer | null = null;
    private timerId: number | null = null;
    private stepIdx = 0;
    private playing = false;
    private paused = false;
    private finalLap = false;
    private volume = 0.42;
    private muted = false;
    private track: CustomMusicTrack = BUILTIN_MUSIC_TRACKS[0]!;
    private activeMenuClipKey: string | null = null;
    private audioEl: HTMLAudioElement | null = null;
    private oneShotAudioEl: HTMLAudioElement | null = null;
    private pendingTimerIds: number[] = [];

    unlock(): void {
        if (!this.ctx) {
            this.ctx = new AudioContext();
            this.master = this.ctx.createGain();
            this.master.gain.value = this.muted ? 0 : this.volume;
            this.master.connect(this.ctx.destination);

            const len = Math.floor(this.ctx.sampleRate * 0.25);
            this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
            const data = this.noiseBuf.getChannelData(0);
            for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        }
        if (this.ctx.state === 'suspended') {
            void this.ctx.resume().catch(() => {});
        }
    }

    private clearPendingTimers(): void {
        for (const id of this.pendingTimerIds) {
            window.clearTimeout(id);
        }
        this.pendingTimerIds = [];
    }

    private stopOneShot(): void {
        this.clearPendingTimers();
        if (this.oneShotAudioEl) {
            this.oneShotAudioEl.onended = null;
            this.oneShotAudioEl.pause();
            this.oneShotAudioEl.src = '';
            this.oneShotAudioEl = null;
        }
    }

    private resolveTrackAudioUrl(track: CustomMusicTrack): string | undefined {
        return track.audioDataUrl || getMediaSync(track.audioMediaKey);
    }

    private resolveClipAudioUrl(clip: AudioClipSpec): string | undefined {
        return clip.audioDataUrl || getMediaSync(clip.audioMediaKey);
    }

    setTrack(track: CustomMusicTrack): void {
        const wasPlaying = this.playing;
        this.stop();
        this.track = track;
        if (wasPlaying) this.start();
    }

    setVolume(v: number): void {
        this.volume = Math.max(0, Math.min(1, v));
        if (this.master && this.ctx) {
            this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.03);
        }
        if (this.audioEl) {
            this.audioEl.volume = this.muted ? 0 : this.volume;
        }
        if (this.oneShotAudioEl) {
            this.oneShotAudioEl.volume = this.muted ? 0 : Math.min(1, this.volume * 1.15);
        }
    }

    setMuted(muted: boolean): void {
        this.muted = muted;
        this.setVolume(this.volume);
    }

    setFinalLap(final: boolean): void {
        if (this.finalLap === final) return;
        this.finalLap = final;
        if (this.audioEl) {
            this.audioEl.playbackRate = final ? 1.12 : 1.0;
        }
        if (this.playing && !this.paused && this.track.kind !== 'audio') {
            this.rescheduleSequencer();
        }
    }

    start(): void {
        this.unlock();
        this.stopSequencerAndLoopOnly();
        this.playing = true;
        this.paused = false;

        const audioUrl = this.resolveTrackAudioUrl(this.track);
        if (this.track.kind === 'audio' && audioUrl) {
            const audio = new Audio(audioUrl);
            audio.loop = true;
            audio.volume = this.muted ? 0 : this.volume;
            audio.playbackRate = this.finalLap ? 1.12 : 1.0;
            this.audioEl = audio;
            void audio.play().catch(() => {});
        } else {
            this.stepIdx = 0;
            this.rescheduleSequencer();
        }
    }

    private playSynthScore(notes: FanfareNote[], onDone?: () => void): void {
        this.unlock();
        const ctx = this.ctx;
        const master = this.master;
        if (!ctx || !master || notes.length === 0) {
            onDone?.();
            return;
        }
        const startPlay = () => {
            if (this.muted) {
                const maxDur = Math.max(...notes.map((n) => n.delay + n.dur));
                if (onDone) this.pendingTimerIds.push(window.setTimeout(onDone, Math.round(maxDur * 1000)));
                return;
            }
            const t0 = ctx.currentTime + 0.02;
            let maxDur = 0;
            for (const n of notes) {
                maxDur = Math.max(maxDur, n.delay + n.dur);
                const osc = ctx.createOscillator();
                osc.type = n.wave;
                osc.frequency.setValueAtTime(midiToFreq(n.midi), t0 + n.delay);
                const g = ctx.createGain();
                g.gain.setValueAtTime(0.001, t0 + n.delay);
                g.gain.linearRampToValueAtTime(n.gain, t0 + n.delay + 0.02);
                g.gain.exponentialRampToValueAtTime(0.001, t0 + n.delay + n.dur);
                osc.connect(g).connect(master);
                osc.start(t0 + n.delay);
                osc.stop(t0 + n.delay + n.dur + 0.03);
            }
            if (onDone) {
                this.pendingTimerIds.push(window.setTimeout(onDone, Math.round(maxDur * 1000) + 80));
            }
        };

        if (ctx.state === 'suspended') {
            void ctx.resume().then(startPlay).catch(() => onDone?.());
        } else {
            startPlay();
        }
    }

    /** Plays a customizable one-shot audio clip (Race Fanfare or Results Jingle), invoking onComplete afterward. */
    playClipOnce(clip: AudioClipSpec | undefined, onComplete?: () => void): void {
        this.unlock();
        this.stopOneShot();

        if (!clip || clip.presetKey === 'none') {
            onComplete?.();
            return;
        }

        const audioUrl = this.resolveClipAudioUrl(clip);
        if (clip.kind === 'audio' && audioUrl) {
            const el = new Audio(audioUrl);
            el.volume = this.muted ? 0 : Math.min(1, this.volume * 1.15);
            this.oneShotAudioEl = el;
            let doneFired = false;
            const finish = () => {
                if (doneFired) return;
                doneFired = true;
                el.onended = null;
                onComplete?.();
            };
            el.onended = finish;
            // Safety cap at 6s so a long uploaded clip never holds countdown/results music forever
            this.pendingTimerIds.push(window.setTimeout(finish, 6000));
            void el.play().catch(() => finish());
            return;
        }

        const score = FANFARE_SCORES[clip.presetKey || 'gp'] ?? FANFARE_SCORES.gp!;
        this.playSynthScore(score, onComplete);
    }

    /** Plays the Race Fanfare before countdown, then begins the main Race Music cleanly. */
    startWithFanfare(fanfareClip?: AudioClipSpec): void {
        this.stop();
        const clip = fanfareClip ?? BUILTIN_FANFARES[0]!;
        if (clip.presetKey === 'none') {
            this.start();
            return;
        }
        this.playClipOnce(clip, () => {
            this.start();
        });
    }

    /** Plays customizable Results Jingle first, then loops customizable Results Music. */
    playResultsSequence(jingleClip?: AudioClipSpec, resultsMusicClip?: AudioClipSpec): void {
        this.stop();
        const jingle = jingleClip ?? BUILTIN_RESULTS_JINGLES[0]!;
        const rMusic = resultsMusicClip ?? BUILTIN_RESULTS_MUSIC[0]!;

        const beginResultsMusic = () => {
            if (rMusic.presetKey === 'none') return;
            const audioUrl = this.resolveClipAudioUrl(rMusic);
            if (rMusic.kind === 'audio' && audioUrl) {
                this.playing = true;
                this.paused = false;
                const audio = new Audio(audioUrl);
                audio.loop = true;
                audio.volume = this.muted ? 0 : this.volume;
                this.audioEl = audio;
                void audio.play().catch(() => {});
                return;
            }
            const synthTrack = RESULTS_MUSIC_TRACKS[rMusic.presetKey || 'sunset'] ?? RESULTS_MUSIC_TRACKS.sunset!;
            this.track = synthTrack;
            this.finalLap = false;
            this.start();
        };

        this.playClipOnce(jingle, beginResultsMusic);
    }

    /** Plays looping custom music for License Select / Character Select screens without resetting if already active. */
    playMenuLoop(clip: AudioClipSpec | undefined): void {
        const key = clip ? `${clip.id}|${clip.kind}|${clip.presetKey ?? ''}|${clip.audioMediaKey ?? ''}` : 'none';
        if (this.playing && this.activeMenuClipKey === key) {
            return;
        }
        this.stop();
        if (!clip || clip.presetKey === 'none') {
            this.activeMenuClipKey = null;
            return;
        }
        this.activeMenuClipKey = key;
        const audioUrl = this.resolveClipAudioUrl(clip);
        if (clip.kind === 'audio' && audioUrl) {
            this.track = {
                id: clip.id,
                name: clip.name,
                kind: 'audio',
                bpm: 120,
                waveform: 'triangle',
                steps: [[], [], []],
                audioDataUrl: audioUrl,
                audioMediaKey: clip.audioMediaKey,
            };
            this.finalLap = false;
            this.start();
            return;
        }
        const synthTrack =
            RESULTS_MUSIC_TRACKS[clip.presetKey || 'lic_breeze'] ?? RESULTS_MUSIC_TRACKS.lic_breeze!;
        this.track = synthTrack;
        this.finalLap = false;
        this.start();
    }

    setPaused(pause: boolean): void {
        this.paused = pause;
        if (this.audioEl) {
            if (pause) this.audioEl.pause();
            else if (this.playing) void this.audioEl.play().catch(() => {});
        }
        if (this.track.kind !== 'audio') {
            if (pause) {
                if (this.timerId !== null) {
                    window.clearInterval(this.timerId);
                    this.timerId = null;
                }
            } else if (this.playing) {
                this.rescheduleSequencer();
            }
        }
    }

    private stopSequencerAndLoopOnly(): void {
        this.playing = false;
        this.paused = false;
        if (this.timerId !== null) {
            window.clearInterval(this.timerId);
            this.timerId = null;
        }
        if (this.audioEl) {
            this.audioEl.pause();
            this.audioEl.src = '';
            this.audioEl = null;
        }
    }

    stop(): void {
        this.activeMenuClipKey = null;
        this.stopSequencerAndLoopOnly();
        this.stopOneShot();
    }

    private rescheduleSequencer(): void {
        if (this.timerId !== null) {
            window.clearInterval(this.timerId);
            this.timerId = null;
        }
        const effectiveBpm = this.track.bpm * (this.finalLap ? 1.14 : 1.0);
        const stepMs = (60 / effectiveBpm / 4) * 1000;
        this.timerId = window.setInterval(() => {
            if (!this.playing || this.paused) return;
            this.triggerStep(this.stepIdx);
            this.stepIdx = (this.stepIdx + 1) % 16;
        }, Math.max(60, stepMs));
    }

    private triggerStep(idx: number): void {
        const ctx = this.ctx;
        const master = this.master;
        if (!ctx || !master || ctx.state !== 'running' || this.muted) return;

        const now = ctx.currentTime;
        const stepDur = 60 / (this.track.bpm * (this.finalLap ? 1.14 : 1.0)) / 4;
        const [lead, bass, drums] = this.track.steps;

        const leadNote = lead[idx] ?? 0;
        if (leadNote > 0) {
            const osc = ctx.createOscillator();
            osc.type = this.track.waveform;
            osc.frequency.setValueAtTime(midiToFreq(leadNote), now);
            const g = ctx.createGain();
            g.gain.setValueAtTime(0.001, now);
            g.gain.linearRampToValueAtTime(0.16, now + 0.01);
            g.gain.exponentialRampToValueAtTime(0.001, now + stepDur * 0.9);
            osc.connect(g).connect(master);
            osc.start(now);
            osc.stop(now + stepDur * 0.95);
        }

        const bassNote = bass[idx] ?? 0;
        if (bassNote > 0) {
            const osc = ctx.createOscillator();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(midiToFreq(bassNote), now);
            const g = ctx.createGain();
            g.gain.setValueAtTime(0.001, now);
            g.gain.linearRampToValueAtTime(0.24, now + 0.01);
            g.gain.exponentialRampToValueAtTime(0.001, now + stepDur * 0.85);
            osc.connect(g).connect(master);
            osc.start(now);
            osc.stop(now + stepDur * 0.9);
        }

        const drum = drums[idx] ?? 0;
        if (drum === 1 || drum === 3) {
            const osc = ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(140, now);
            osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
            const g = ctx.createGain();
            g.gain.setValueAtTime(0.35, now);
            g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
            osc.connect(g).connect(master);
            osc.start(now);
            osc.stop(now + 0.13);
        }
        if ((drum === 2 || drum === 3) && this.noiseBuf) {
            const src = ctx.createBufferSource();
            src.buffer = this.noiseBuf;
            const filt = ctx.createBiquadFilter();
            filt.type = 'highpass';
            filt.frequency.value = 6500;
            const g = ctx.createGain();
            g.gain.setValueAtTime(0.11, now);
            g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
            src.connect(filt).connect(g).connect(master);
            src.start(now);
            src.stop(now + 0.06);
        }
    }
}
