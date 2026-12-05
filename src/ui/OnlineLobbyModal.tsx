import React, { useEffect, useState } from 'react';
import {
    Wifi,
    X,
    Plus,
    RefreshCw,
    Play,
    Check,
    Copy,
    LogOut,
    Crown,
    Users,
    Music,
    Upload,
} from 'lucide-react';
import type {
    OnlineClient,
    OnlineClientSnapshot,
    OnlinePlayerProfile,
} from '../engine/onlineClient';
import { CUSTOM_TRACKS } from '../tracks/definitions';
import type { CustomMusicTrack, CustomTrackSpec } from '../engine/customContent';

interface OnlineLobbyModalProps {
    client: OnlineClient;
    snapshot: OnlineClientSnapshot;
    localProfile: Partial<OnlinePlayerProfile>;
    selectedCourseId: string;
    customCourses: CustomTrackSpec[];
    musicTracks: CustomMusicTrack[];
    onlineMusicOverrides: Record<string, string>;
    onSaveMusicTrack: (track: CustomMusicTrack) => void;
    onSetOnlineCourseMusic: (courseId: string, musicTrackId: string) => void;
    onClose: () => void;
    onToast: (msg: string) => void;
}

export const OnlineLobbyModal: React.FC<OnlineLobbyModalProps> = ({
    client,
    snapshot,
    localProfile,
    selectedCourseId,
    customCourses,
    musicTracks,
    onlineMusicOverrides,
    onSaveMusicTrack,
    onSetOnlineCourseMusic,
    onClose,
    onToast,
}) => {
    const [roomName, setRoomName] = useState(`${localProfile.name || 'Racer'}'s Room`);
    const [joinCode, setJoinCode] = useState('');

    useEffect(() => {
        client.connect();
        const id = window.setInterval(() => {
            if (client.getSnapshot().connected && !client.getSnapshot().room) {
                client.listRooms();
            }
        }, 4000);
        return () => window.clearInterval(id);
    }, [client]);

    const allCourses = [
        ...CUSTOM_TRACKS.map((t) => ({
            id: t.id,
            name: t.name,
            laps: t.laps,
            customSpec: undefined as CustomTrackSpec | undefined,
        })),
        ...customCourses.map((c) => ({
            id: c.id,
            name: c.name,
            laps: c.laps,
            customSpec: c as CustomTrackSpec | undefined,
        })),
    ];

    const currentCourse = allCourses.find((c) => c.id === selectedCourseId) ?? allCourses[0]!;
    const room = snapshot.room;
    const isHost = Boolean(room && snapshot.clientId && room.hostClientId === snapshot.clientId);
    const meInRoom = room?.players.find((p) => p.clientId === snapshot.clientId);

    // Strip ultra-heavy binary baseplates/audio from WS broadcast payload if too huge; keep geometry/models/sky/textures compact
    const compactCourseForSync = (c?: CustomTrackSpec): CustomTrackSpec | undefined => {
        if (!c) return undefined;
        return {
            ...c,
            customCourseAudioDataUrl: undefined,
        };
    };

    return (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-zinc-950/90">
            <div className="w-full max-w-3xl bg-zinc-900 border border-white/15 rounded-3xl p-5 sm:p-6 text-white shadow-2xl flex flex-col gap-5 max-h-[92vh] overflow-y-auto">
                {/* Header */}
                <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-cyan-500/20 border border-cyan-400/50 text-cyan-300 flex items-center justify-center">
                            <Wifi className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-lg font-black italic uppercase tracking-tight">
                                Online Multiplayer Lobby
                            </h2>
                            <p className="text-xs text-zinc-400">
                                {snapshot.connected
                                    ? room
                                        ? `Connected · Room ${room.id}`
                                        : 'Connected to Live Multiplayer Server'
                                    : snapshot.connecting
                                      ? 'Connecting to multiplayer server...'
                                      : 'Disconnected'}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-zinc-200 cursor-pointer"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                {snapshot.error && (
                    <div className="bg-red-500/15 border border-red-400/40 rounded-xl px-3.5 py-2.5 text-xs font-bold text-red-200">
                        {snapshot.error}
                    </div>
                )}

                {!room ? (
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                        {/* Left: Create or Join by Code */}
                        <div className="md:col-span-5 flex flex-col gap-3">
                            <div className="bg-zinc-950/80 border border-white/10 rounded-2xl p-4 flex flex-col gap-3">
                                <div className="text-xs font-black uppercase tracking-wider text-amber-400">
                                    Host a Room
                                </div>
                                <input
                                    type="text"
                                    value={roomName}
                                    onChange={(e) => setRoomName(e.target.value)}
                                    maxLength={36}
                                    placeholder="Room Name"
                                    className="bg-zinc-900 border border-white/15 rounded-xl px-3 py-2 text-xs font-bold text-white"
                                />
                                <div className="text-[11px] text-zinc-400">
                                    Starting Course: <strong className="text-white">{currentCourse.name}</strong>
                                </div>
                                <button
                                    type="button"
                                    disabled={!snapshot.connected}
                                    onClick={() =>
                                        client.createRoom({
                                            roomName: roomName.trim() || `${localProfile.name || 'Racer'}'s Room`,
                                            courseId: currentCourse.id,
                                            courseName: currentCourse.name,
                                            customCourseSpec: compactCourseForSync(currentCourse.customSpec),
                                            laps: currentCourse.laps,
                                            profile: localProfile,
                                        })
                                    }
                                    className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-black text-xs font-black uppercase cursor-pointer"
                                >
                                    <Plus className="w-4 h-4" /> Create Room
                                </button>
                            </div>

                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    if (!joinCode.trim()) return;
                                    client.joinRoom(joinCode.trim().toUpperCase(), localProfile);
                                }}
                                className="bg-zinc-950/80 border border-white/10 rounded-2xl p-4 flex flex-col gap-2.5"
                            >
                                <div className="text-xs font-black uppercase tracking-wider text-cyan-300">
                                    Join by Room Code
                                </div>
                                <div className="flex gap-2">
                                    <input
                                        type="text"
                                        value={joinCode}
                                        onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                                        maxLength={6}
                                        placeholder="e.g. A7K9P"
                                        className="flex-1 bg-zinc-900 border border-white/15 rounded-xl px-3 py-2 text-xs font-mono font-bold uppercase text-white"
                                    />
                                    <button
                                        type="submit"
                                        disabled={!snapshot.connected || !joinCode.trim()}
                                        className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-black text-xs font-black uppercase cursor-pointer"
                                    >
                                        Join
                                    </button>
                                </div>
                            </form>
                        </div>

                        {/* Right: Active Rooms List */}
                        <div className="md:col-span-7 bg-zinc-950/80 border border-white/10 rounded-2xl p-4 flex flex-col gap-3">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-black uppercase tracking-wider text-zinc-300">
                                    Public Rooms ({snapshot.rooms.length})
                                </span>
                                <button
                                    type="button"
                                    onClick={() => client.listRooms()}
                                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white cursor-pointer"
                                >
                                    <RefreshCw className="w-3 h-3" /> Refresh
                                </button>
                            </div>

                            {snapshot.rooms.length === 0 ? (
                                <div className="flex-1 min-h-[180px] flex flex-col items-center justify-center text-center text-xs text-zinc-500 gap-1">
                                    <Users className="w-7 h-7 text-zinc-600 mb-1" />
                                    No active rooms right now.
                                    <span>Create a room on the left and share the code with friends!</span>
                                </div>
                            ) : (
                                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                                    {snapshot.rooms.map((r) => (
                                        <div
                                            key={r.id}
                                            className="p-3 rounded-xl bg-zinc-900 border border-white/10 flex items-center justify-between gap-2"
                                        >
                                            <div className="min-w-0">
                                                <div className="text-xs font-bold text-white truncate">
                                                    {r.name}{' '}
                                                    <span className="font-mono text-cyan-300 ml-1">[{r.id}]</span>
                                                </div>
                                                <div className="text-[11px] text-zinc-400 truncate">
                                                    {r.courseName} · {r.playerCount}/{r.maxPlayers} racers ·{' '}
                                                    {r.status === 'racing' ? 'In Race' : 'In Lobby'}
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => client.joinRoom(r.id, localProfile)}
                                                className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-black text-xs font-black uppercase cursor-pointer shrink-0"
                                            >
                                                Join
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                ) : (
                    /* Active Room Staging View */
                    <div className="flex flex-col gap-4">
                        <div className="bg-zinc-950/85 border border-white/10 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                                    Room Code
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className="font-mono text-2xl font-black text-cyan-300 tracking-widest">
                                        {room.id}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            void navigator.clipboard?.writeText(room.id);
                                            onToast(`Copied room code ${room.id}`);
                                        }}
                                        className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-zinc-200 cursor-pointer"
                                        title="Copy Room Code"
                                    >
                                        <Copy className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            </div>

                            {isHost ? (
                                <div className="flex flex-wrap items-center gap-2">
                                    <select
                                        value={room.courseId}
                                        onChange={(e) => {
                                            const picked = allCourses.find((c) => c.id === e.target.value);
                                            if (picked) {
                                                client.updateConfig({
                                                    courseId: picked.id,
                                                    courseName: picked.name,
                                                    customCourseSpec: compactCourseForSync(picked.customSpec) ?? null,
                                                    laps: picked.laps,
                                                });
                                            }
                                        }}
                                        className="bg-zinc-900 border border-white/15 rounded-xl px-3 py-2 text-xs font-bold text-white"
                                    >
                                        {allCourses.map((c) => (
                                            <option key={c.id} value={c.id}>
                                                {c.name}
                                            </option>
                                        ))}
                                    </select>
                                    <select
                                        value={room.laps}
                                        onChange={(e) => client.updateConfig({ laps: Number(e.target.value) })}
                                        className="bg-zinc-900 border border-white/15 rounded-xl px-2.5 py-2 text-xs font-bold text-white"
                                    >
                                        {[1, 2, 3].map((l) => (
                                            <option key={l} value={l}>
                                                {l} Lap{l > 1 ? 's' : ''}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            ) : (
                                <div className="text-right">
                                    <div className="text-xs font-bold text-white">{room.courseName}</div>
                                    <div className="text-[11px] text-zinc-400">{room.laps} Laps · Host Picks Track</div>
                                </div>
                            )}

                            <button
                                type="button"
                                onClick={() => client.leaveRoom()}
                                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-400/40 text-red-200 text-xs font-bold cursor-pointer"
                            >
                                <LogOut className="w-3.5 h-3.5" /> Leave
                            </button>
                        </div>

                        {/* Connected Racers Grid */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {room.players.map((p) => {
                                const isMe = p.clientId === snapshot.clientId;
                                const isRHost = p.clientId === room.hostClientId;
                                return (
                                    <div
                                        key={p.clientId}
                                        className={`p-3 rounded-2xl border flex items-center justify-between gap-2.5 ${
                                            isMe
                                                ? 'bg-amber-500/15 border-amber-400/60'
                                                : 'bg-zinc-950/75 border-white/10'
                                        }`}
                                    >
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            {p.pfpDataUrl ? (
                                                <img
                                                    src={p.pfpDataUrl}
                                                    alt={p.name}
                                                    referrerPolicy="no-referrer"
                                                    className="w-10 h-10 rounded-full border-2 border-white/30 object-cover shrink-0"
                                                />
                                            ) : (
                                                <div className="w-10 h-10 rounded-full bg-cyan-600 flex items-center justify-center font-black text-white shrink-0">
                                                    {p.name[0]?.toUpperCase() || 'R'}
                                                </div>
                                            )}
                                            <div className="min-w-0">
                                                <div className="text-xs font-bold text-white flex items-center gap-1 truncate">
                                                    <span>{p.name}</span>
                                                    {isRHost && <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                                                    {isMe && <span className="text-[10px] text-amber-300">(YOU)</span>}
                                                </div>
                                                <div className="text-[10px] text-zinc-400 uppercase">
                                                    Minecraft · {p.vehicleRef}
                                                </div>
                                            </div>
                                        </div>

                                        <span
                                            className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase ${
                                                p.ready || isRHost
                                                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                                                    : 'bg-zinc-800 text-zinc-400'
                                            }`}
                                        >
                                            {isRHost ? 'HOST' : p.ready ? 'READY' : 'WAITING'}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Custom Music Override for Any Online Server's Course (Host or Guest) */}
                        <div className="bg-zinc-950/85 border border-cyan-400/30 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <div className="p-2 rounded-xl bg-cyan-500/20 text-cyan-300 shrink-0">
                                    <Music className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                    <div className="text-xs font-black uppercase text-cyan-200 truncate">
                                        Custom Music for Server Course ({room.courseName})
                                    </div>
                                    <div className="text-[11px] text-zinc-400">
                                        Plays your chosen track even when racing on someone else&apos;s server.
                                    </div>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                                <select
                                    value={onlineMusicOverrides[room.courseId] ?? ''}
                                    onChange={(e) => {
                                        onSetOnlineCourseMusic(room.courseId, e.target.value);
                                        onToast(
                                            e.target.value
                                                ? `Assigned custom music for ${room.courseName}`
                                                : `Reset ${room.courseName} to default music`,
                                        );
                                    }}
                                    className="bg-zinc-900 border border-white/15 rounded-xl px-2.5 py-1.5 text-xs font-bold text-white max-w-[185px]"
                                >
                                    <option value="">Course Default Music</option>
                                    {musicTracks.map((m) => (
                                        <option key={m.id} value={m.id}>
                                            {m.name}
                                        </option>
                                    ))}
                                </select>

                                <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 text-xs font-bold cursor-pointer whitespace-nowrap">
                                    <Upload className="w-3.5 h-3.5" /> Upload MP3/WAV
                                    <input
                                        type="file"
                                        accept="audio/*"
                                        className="hidden"
                                        onChange={(e) => {
                                            const file = e.target.files?.[0];
                                            e.target.value = '';
                                            if (!file) return;
                                            const reader = new FileReader();
                                            reader.onload = () => {
                                                const url = typeof reader.result === 'string' ? reader.result : '';
                                                if (!url) return;
                                                const newTrack: CustomMusicTrack = {
                                                    id: `srv_music_${Date.now()}`,
                                                    name: file.name.replace(/\.[^.]+$/, '') || 'Server Course Audio',
                                                    kind: 'audio',
                                                    isBuiltin: false,
                                                    bpm: 132,
                                                    waveform: 'square',
                                                    steps: [[], [], []],
                                                    audioDataUrl: url,
                                                };
                                                onSaveMusicTrack(newTrack);
                                                onSetOnlineCourseMusic(room.courseId, newTrack.id);
                                                onToast(`Loaded "${newTrack.name}" for ${room.courseName}!`);
                                            };
                                            reader.readAsDataURL(file);
                                        }}
                                    />
                                </label>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                            {!isHost ? (
                                <button
                                    type="button"
                                    onClick={() => client.updateProfile(localProfile, !(meInRoom?.ready ?? false))}
                                    className={`flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-black uppercase cursor-pointer ${
                                        meInRoom?.ready
                                            ? 'bg-emerald-500 text-black'
                                            : 'bg-white/10 hover:bg-white/20 text-white'
                                    }`}
                                >
                                    <Check className="w-4 h-4" />
                                    {meInRoom?.ready ? 'Ready for Grid!' : 'Mark Ready'}
                                </button>
                            ) : (
                                <span className="text-xs text-zinc-400">
                                    Share code <strong className="font-mono text-cyan-300">{room.id}</strong> or start immediately!
                                </span>
                            )}

                            {isHost && (
                                <button
                                    type="button"
                                    onClick={() => client.startRace()}
                                    className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-black uppercase tracking-wider cursor-pointer shadow-lg"
                                >
                                    <Play className="w-4 h-4 fill-black" /> Start Online Race ({room.players.length})
                                </button>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};
