import type { CustomKartSpec, CustomTrackSpec, DriverAvatarType, RobloxAvatarData } from './customContent';

export interface OnlineTelemetryPayload {
    pos: [number, number, number];
    rot: [number, number, number, number];
    wheels: [number, number, number][];
    speed: number;
    steer: number;
    driftDir: number;
    mtTier: number;
    mtChargeRatio: number;
    boosting: boolean;
    wheelie: boolean;
    airborne: boolean;
    lap: number;
    completion: number;
}

export interface OnlinePlayerProfile {
    clientId: string;
    name: string;
    pfpDataUrl?: string;
    driverType: DriverAvatarType;
    skinDataUrl?: string;
    robloxAvatar?: RobloxAvatarData | null;
    vehicleRef: string;
    customKartSpec?: CustomKartSpec;
    ready: boolean;
    slotIdx: number;
    finished: boolean;
    finishFrames: number | null;
    telemetry?: OnlineTelemetryPayload;
}

export interface OnlineRoomSummary {
    id: string;
    name: string;
    courseId: string;
    courseName: string;
    playerCount: number;
    maxPlayers: number;
    status: 'lobby' | 'racing';
}

export interface OnlineRoomState {
    id: string;
    name: string;
    hostClientId: string;
    courseId: string;
    courseName: string;
    customCourseSpec?: CustomTrackSpec;
    laps: number;
    maxPlayers: number;
    status: 'lobby' | 'racing';
    startTimeMs: number;
    players: OnlinePlayerProfile[];
}

export interface OnlineClientSnapshot {
    connected: boolean;
    connecting: boolean;
    clientId: string | null;
    rooms: OnlineRoomSummary[];
    room: OnlineRoomState | null;
    error: string | null;
}

export type OnlineRaceEvent =
    | { type: 'room:started'; room: OnlineRoomState }
    | { type: 'player:telemetry'; clientId: string; slotIdx: number; telemetry: OnlineTelemetryPayload }
    | { type: 'player:finished'; clientId: string; finishFrames: number | null; room: OnlineRoomState };

type StateListener = (snap: OnlineClientSnapshot) => void;
type EventListener = (ev: OnlineRaceEvent) => void;

export class OnlineClient {
    private ws: WebSocket | null = null;
    private stateListeners = new Set<StateListener>();
    private eventListeners = new Set<EventListener>();
    private snapshot: OnlineClientSnapshot = {
        connected: false,
        connecting: false,
        clientId: null,
        rooms: [],
        room: null,
        error: null,
    };

    getSnapshot(): OnlineClientSnapshot {
        return this.snapshot;
    }

    subscribe(fn: StateListener): () => void {
        this.stateListeners.add(fn);
        fn(this.snapshot);
        return () => this.stateListeners.delete(fn);
    }

    onEvent(fn: EventListener): () => void {
        this.eventListeners.add(fn);
        return () => this.eventListeners.delete(fn);
    }

    private emitState(patch: Partial<OnlineClientSnapshot>): void {
        this.snapshot = { ...this.snapshot, ...patch };
        for (const fn of this.stateListeners) fn(this.snapshot);
    }

    connect(): void {
        if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
            return;
        }
        const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const url = `${proto}//${window.location.host}/ws`;
        this.emitState({ connecting: true, error: null });

        const ws = new WebSocket(url);
        this.ws = ws;

        ws.onopen = () => {
            this.emitState({ connected: true, connecting: false, error: null });
            this.listRooms();
        };

        ws.onmessage = (evt) => {
            let msg: Record<string, unknown>;
            try {
                msg = JSON.parse(String(evt.data)) as Record<string, unknown>;
            } catch {
                return;
            }
            const t = String(msg.type || '');
            if (t === 'welcome') {
                this.emitState({
                    clientId: String(msg.clientId || ''),
                    rooms: (msg.rooms as OnlineRoomSummary[]) ?? [],
                });
            } else if (t === 'room:list') {
                this.emitState({ rooms: (msg.rooms as OnlineRoomSummary[]) ?? [] });
            } else if (t === 'room:joined' || t === 'room:update') {
                this.emitState({ room: (msg.room as OnlineRoomState) ?? null, error: null });
            } else if (t === 'room:left') {
                this.emitState({
                    room: null,
                    rooms: (msg.rooms as OnlineRoomSummary[]) ?? [],
                });
            } else if (t === 'room:started') {
                const room = msg.room as OnlineRoomState;
                this.emitState({ room, error: null });
                for (const fn of this.eventListeners) fn({ type: 'room:started', room });
            } else if (t === 'player:telemetry') {
                const ev: OnlineRaceEvent = {
                    type: 'player:telemetry',
                    clientId: String(msg.clientId || ''),
                    slotIdx: Number(msg.slotIdx || 0),
                    telemetry: msg.telemetry as OnlineTelemetryPayload,
                };
                for (const fn of this.eventListeners) fn(ev);
            } else if (t === 'player:finished') {
                const room = msg.room as OnlineRoomState;
                this.emitState({ room });
                const ev: OnlineRaceEvent = {
                    type: 'player:finished',
                    clientId: String(msg.clientId || ''),
                    finishFrames: typeof msg.finishFrames === 'number' ? msg.finishFrames : null,
                    room,
                };
                for (const fn of this.eventListeners) fn(ev);
            } else if (t === 'error') {
                this.emitState({ error: String(msg.message || 'Online error') });
            }
        };

        ws.onclose = () => {
            this.ws = null;
            this.emitState({ connected: false, connecting: false });
        };

        ws.onerror = () => {
            this.emitState({ connecting: false, error: 'Unable to reach multiplayer server.' });
        };
    }

    disconnect(): void {
        if (this.ws) {
            try {
                this.ws.close();
            } catch {
                // ignore
            }
            this.ws = null;
        }
        this.emitState({ connected: false, connecting: false, room: null });
    }

    private send(payload: Record<string, unknown>): void {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(payload));
        }
    }

    listRooms(): void {
        this.send({ type: 'room:list' });
    }

    createRoom(opts: {
        roomName: string;
        courseId: string;
        courseName: string;
        customCourseSpec?: CustomTrackSpec;
        laps: number;
        profile: Partial<OnlinePlayerProfile>;
    }): void {
        this.send({ type: 'room:create', ...opts });
    }

    joinRoom(roomId: string, profile: Partial<OnlinePlayerProfile>): void {
        this.send({ type: 'room:join', roomId, profile });
    }

    leaveRoom(): void {
        this.send({ type: 'room:leave' });
    }

    updateConfig(patch: {
        courseId?: string;
        courseName?: string;
        customCourseSpec?: CustomTrackSpec | null;
        laps?: number;
    }): void {
        this.send({ type: 'room:config', ...patch });
    }

    updateProfile(profile: Partial<OnlinePlayerProfile>, ready?: boolean): void {
        this.send({ type: 'room:profile', profile, ready });
    }

    startRace(): void {
        this.send({ type: 'room:start' });
    }

    returnToLobby(): void {
        this.send({ type: 'room:returnLobby' });
    }

    sendTelemetry(telemetry: OnlineTelemetryPayload): void {
        this.send({ type: 'player:telemetry', telemetry });
    }

    sendFinish(finishFrames: number | null): void {
        this.send({ type: 'player:finish', finishFrames });
    }
}
