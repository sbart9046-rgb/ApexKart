import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// ---------------------------------------------------------------------------
// Roblox BrickColor ID -> Hex Palette (standard Roblox avatar bodyColors)
// ---------------------------------------------------------------------------
const BRICK_COLORS: Record<number, string> = {
    1: '#f2f3f3', 2: '#a1a5a2', 3: '#f9e999', 5: '#d7c59a', 6: '#c2dab8',
    9: '#e8bac8', 11: '#80bbdb', 12: '#cb8442', 18: '#cc8e69', 21: '#c4281c',
    22: '#c470a0', 23: '#0d69ac', 24: '#f5cd30', 26: '#1b2a35', 27: '#6d6e6c',
    28: '#287f47', 29: '#a1c48c', 36: '#f3cf9b', 37: '#4b974b', 38: '#a05f35',
    39: '#c1cade', 40: '#ececec', 45: '#b4d2e4', 100: '#eec4b6', 101: '#da867a',
    102: '#6e99ca', 103: '#c7c1b7', 104: '#6b327c', 105: '#e29b40', 106: '#da8541',
    107: '#008f9c', 119: '#a4bd47', 125: '#eab892', 135: '#74869d', 138: '#957977',
    140: '#203a56', 141: '#27462d', 151: '#789082', 153: '#957977', 154: '#7b2e2f',
    192: '#694028', 194: '#a3a2a5', 199: '#635f62', 208: '#e5e4df', 217: '#7c5c46',
    226: '#fdea8d', 301: '#506d54', 305: '#527cae', 310: '#5b9a4c', 315: '#0989cf',
    327: '#970000', 330: '#ff98dc', 332: '#7a2e2f', 347: '#d49090', 352: '#c7ac78',
    353: '#ffaf00', 359: '#af9483', 361: '#564236', 364: '#923978', 1001: '#f8f8f8',
    1002: '#cdcdcd', 1003: '#111111', 1004: '#ff0000', 1005: '#ffb000', 1006: '#b480ff',
    1007: '#a34b4b', 1008: '#c1be42', 1009: '#ffff00', 1010: '#0000ff', 1011: '#002060',
    1012: '#2154b9', 1013: '#04afec', 1014: '#aa5500', 1015: '#aa00aa', 1016: '#ff66cc',
    1017: '#ffaf00', 1018: '#12eed4', 1019: '#00ffff', 1020: '#00ff00', 1021: '#3a7d15',
    1022: '#7f8e64', 1023: '#8c5b9f', 1024: '#afddff', 1025: '#ffc9c9', 1026: '#b1a7ff',
    1027: '#9ff3e9', 1028: '#ccffcc', 1029: '#ffffcc', 1030: '#ffcc99', 1031: '#6225d1',
    1032: '#ff00bf',
};

function brickColorToHex(id: number | undefined, fallback = '#f5cd30'): string {
    if (typeof id !== 'number') return fallback;
    return BRICK_COLORS[id] ?? fallback;
}

// ---------------------------------------------------------------------------
// Strict SSRF URL Validation Helper
// ---------------------------------------------------------------------------
function assertSafeHttpsUrl(rawUrl: string, allowedHosts: RegExp[]): URL {
    let parsed: URL;
    try {
        parsed = new URL(rawUrl);
    } catch {
        throw new Error('Invalid URL');
    }
    if (parsed.protocol !== 'https:') {
        throw new Error('Only HTTPS URLs are permitted');
    }
    if (parsed.username || parsed.password) {
        throw new Error('Credentials in URL are not permitted');
    }
    const host = parsed.hostname.toLowerCase();
    // Block internal / private / loopback hostnames & IP ranges
    if (
        host === 'localhost' ||
        host.endsWith('.local') ||
        /^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(host) ||
        /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
        host.includes(':')
    ) {
        throw new Error('Private/local host blocked');
    }
    if (!allowedHosts.some((re) => re.test(host))) {
        throw new Error(`Disallowed host: ${host}`);
    }
    return parsed;
}

const ROBLOX_CDN_HOSTS = [/\.rbxcdn\.com$/i, /(^|\.)roblox\.com$/i];
const SCRATCH_CDN_HOSTS = [/(^|\.)scratch\.mit\.edu$/i];
const PMC_HOSTS = [/^(www\.)?planetminecraft\.com$/i, /^static\.planetminecraft\.com$/i];

async function fetchImageAsDataUrl(rawUrl: string, allowedHosts: RegExp[], maxBytes = 4 * 1024 * 1024): Promise<string> {
    const safeUrl = assertSafeHttpsUrl(rawUrl, allowedHosts);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    try {
        const res = await fetch(safeUrl.toString(), {
            headers: {
                'User-Agent': 'Mozilla/5.0 (compatible; ApexKartStudio/1.0)',
                Accept: 'image/png,image/webp,image/jpeg,image/*;q=0.8',
            },
            signal: controller.signal,
            redirect: 'follow',
        });
        if (!res.ok) throw new Error(`Image HTTP ${res.status}`);
        if (res.url) assertSafeHttpsUrl(res.url, allowedHosts);
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (ct && !ct.startsWith('image/')) {
            throw new Error(`Expected image response, got ${ct}`);
        }
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.byteLength === 0 || buf.byteLength > maxBytes) {
            throw new Error('Image size out of bounds');
        }
        const mime = ct.startsWith('image/') ? ct.split(';')[0] : 'image/png';
        return `data:${mime};base64,${buf.toString('base64')}`;
    } finally {
        clearTimeout(timer);
    }
}

// ---------------------------------------------------------------------------
// PlanetMinecraft HTML Skin Extractor
// ---------------------------------------------------------------------------
interface PmcSkinItem {
    id: string;
    slug: string;
    title: string;
    author: string;
    thumbUrl: string;
    pageUrl: string;
    downloadUrl: string;
}

function decodeHtmlEntities(str: string): string {
    return str
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/&#039;|&apos;/g, "'")
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .trim();
}

function parsePmcSkinsFromHtml(html: string): PmcSkinItem[] {
    const results: PmcSkinItem[] = [];
    const seenIds = new Set<string>();

    // Pattern 1: resource tiles referencing /skin/<slug>/
    const anchorRe = /href=["'](https?:\/\/www\.planetminecraft\.com)?(\/skin\/([a-z0-9-]+)\/?)["'][^>]*>/gi;
    let m: RegExpExecArray | null;
    while ((m = anchorRe.exec(html)) !== null) {
        const relPath = m[2]!;
        const slug = m[3]!;
        if (!slug || slug.includes('/')) continue;

        // Look around the match (snippet window) for title, image, id
        const start = Math.max(0, m.index - 450);
        const end = Math.min(html.length, m.index + 1600);
        const windowHtml = html.slice(start, end);

        const idMatch = windowHtml.match(/data-id=["'](\d+)["']/) || windowHtml.match(/\/(\d{6,9})[_.-]/);
        const imgMatch = windowHtml.match(/(?:data-src|src)=["'](https:\/\/static\.planetminecraft\.com\/files\/image\/[^"']+\.(?:png|webp|jpg))["']/i);
        const titleMatch =
            windowHtml.match(/title=["']([^"']{2,80})["']/) ||
            windowHtml.match(/class=["']r-title[^"']*["'][^>]*>([^<]{2,80})</i);
        const authorMatch = windowHtml.match(/\/member\/([^/"']+)\//i);

        const imgUrl = imgMatch?.[1] || '';
        const idNum = idMatch?.[1] || String(results.length + 1);
        const key = `${slug}:${idNum}`;
        if (seenIds.has(slug)) continue;
        seenIds.add(slug);

        const titleText = titleMatch?.[1]
            ? decodeHtmlEntities(titleMatch[1])
            : slug.replace(/-/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());

        results.push({
            id: idNum,
            slug,
            title: titleText,
            author: authorMatch?.[1] ? decodeHtmlEntities(authorMatch[1]) : 'PlanetMinecraft',
            thumbUrl: imgUrl ? `/api/pmc/thumb?url=${encodeURIComponent(imgUrl)}` : '',
            pageUrl: `https://www.planetminecraft.com${relPath.endsWith('/') ? relPath : `${relPath}/`}`,
            downloadUrl: `https://www.planetminecraft.com/skin/${slug}/download/file/`,
        });

        if (results.length >= 24) break;
    }

    return results;
}

// ---------------------------------------------------------------------------
// Express App + API Routes
// ---------------------------------------------------------------------------
const app = express();
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
});

/** Roblox Avatar API lookup by username */
app.get('/api/roblox/avatar', async (req, res) => {
    const rawUsername = String(req.query.username || '').trim();
    if (!/^[A-Za-z0-9_]{3,20}$/.test(rawUsername)) {
        res.status(400).json({ error: 'Enter a valid Roblox username (3-20 letters, numbers, or _).' });
        return;
    }

    try {
        // 1. Lookup User ID by username
        const uRes = await fetch('https://users.roblox.com/v1/usernames/users', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ usernames: [rawUsername], excludeBannedUsers: false }),
        });
        if (!uRes.ok) {
            res.status(502).json({ error: `Roblox user lookup failed (${uRes.status})` });
            return;
        }
        const uData = (await uRes.json()) as {
            data?: { id: number; name: string; displayName: string }[];
        };
        const user = uData.data?.[0];
        if (!user) {
            res.status(404).json({ error: `Roblox user "${rawUsername}" was not found.` });
            return;
        }

        const userId = user.id;

        // 2. Parallel fetch avatar details + thumbnails
        const [avatarRes, headRes, bodyRes] = await Promise.all([
            fetch(`https://avatar.roblox.com/v1/users/${userId}/avatar`),
            fetch(`https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${userId}&size=150x150&format=Png&isCircular=false`),
            fetch(`https://thumbnails.roblox.com/v1/users/avatar?userIds=${userId}&size=420x420&format=Png&isCircular=false`),
        ]);

        let bodyColors = {
            head: '#f5cd30',
            torso: '#0d69ac',
            leftArm: '#f5cd30',
            rightArm: '#f5cd30',
            leftLeg: '#4b974b',
            rightLeg: '#4b974b',
        };
        let assets: { id: number; name: string; type: string }[] = [];

        if (avatarRes.ok) {
            const av = (await avatarRes.json()) as {
                bodyColors?: {
                    headColorId?: number;
                    torsoColorId?: number;
                    leftArmColorId?: number;
                    rightArmColorId?: number;
                    leftLegColorId?: number;
                    rightLegColorId?: number;
                };
                assets?: { id: number; name: string; assetType?: { name?: string } }[];
            };
            if (av.bodyColors) {
                bodyColors = {
                    head: brickColorToHex(av.bodyColors.headColorId, '#f5cd30'),
                    torso: brickColorToHex(av.bodyColors.torsoColorId, '#0d69ac'),
                    leftArm: brickColorToHex(av.bodyColors.leftArmColorId, '#f5cd30'),
                    rightArm: brickColorToHex(av.bodyColors.rightArmColorId, '#f5cd30'),
                    leftLeg: brickColorToHex(av.bodyColors.leftLegColorId, '#4b974b'),
                    rightLeg: brickColorToHex(av.bodyColors.rightLegColorId, '#4b974b'),
                };
            }
            if (Array.isArray(av.assets)) {
                assets = av.assets.slice(0, 16).map((a) => ({
                    id: a.id,
                    name: a.name,
                    type: a.assetType?.name || 'Accessory',
                }));
            }
        }

        let headshotDataUrl = '';
        if (headRes.ok) {
            const hd = (await headRes.json()) as { data?: { imageUrl?: string }[] };
            const imgUrl = hd.data?.[0]?.imageUrl;
            if (imgUrl) {
                headshotDataUrl = await fetchImageAsDataUrl(imgUrl, ROBLOX_CDN_HOSTS).catch(() => '');
            }
        }

        let fullBodyDataUrl = '';
        if (bodyRes.ok) {
            const bd = (await bodyRes.json()) as { data?: { imageUrl?: string }[] };
            const imgUrl = bd.data?.[0]?.imageUrl;
            if (imgUrl) {
                fullBodyDataUrl = await fetchImageAsDataUrl(imgUrl, ROBLOX_CDN_HOSTS).catch(() => '');
            }
        }

        res.json({
            userId,
            username: user.name,
            displayName: user.displayName,
            bodyColors,
            assets,
            headshotDataUrl,
            fullBodyDataUrl,
        });
    } catch {
        res.status(502).json({ error: 'Unable to reach Roblox API right now. Please try again.' });
    }
});

/** Scratch (scratch.mit.edu) Profile & Avatar PFP lookup */
app.get('/api/scratch/user', async (req, res) => {
    const rawUsername = String(req.query.username || '').trim();
    if (!/^[A-Za-z0-9_-]{3,20}$/.test(rawUsername)) {
        res.status(400).json({ error: 'Enter a valid Scratch username (3-20 letters, numbers, _, or -).' });
        return;
    }

    try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 9000);
        const uRes = await fetch(`https://api.scratch.mit.edu/users/${encodeURIComponent(rawUsername)}`, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (compatible; ApexKartStudio/1.0)',
                Accept: 'application/json',
            },
            signal: controller.signal,
        });
        clearTimeout(timer);

        if (uRes.status === 404) {
            res.status(404).json({ error: `Scratch user "${rawUsername}" was not found.` });
            return;
        }
        if (!uRes.ok) {
            res.status(502).json({ error: `Scratch API returned ${uRes.status}.` });
            return;
        }

        const uData = (await uRes.json()) as {
            id?: number;
            username?: string;
            profile?: {
                images?: Record<string, string>;
            };
        };
        if (!uData.id || !uData.username) {
            res.status(404).json({ error: `Scratch user "${rawUsername}" was not found.` });
            return;
        }

        const imgs = uData.profile?.images ?? {};
        const avatarUrl =
            imgs['90x90'] ||
            imgs['60x60'] ||
            imgs['55x55'] ||
            `https://uploads.scratch.mit.edu/get_image/user/${uData.id}_90x90.png`;

        let pfpDataUrl = '';
        try {
            pfpDataUrl = await fetchImageAsDataUrl(avatarUrl, SCRATCH_CDN_HOSTS);
        } catch {
            pfpDataUrl = '';
        }

        res.json({
            userId: uData.id,
            username: uData.username,
            pfpDataUrl,
        });
    } catch {
        res.status(502).json({ error: 'Unable to reach scratch.mit.edu right now. Please try again.' });
    }
});

/** PlanetMinecraft Skin Search & Browse */
app.get('/api/pmc/skins', async (req, res) => {
    const q = String(req.query.q || '').trim().slice(0, 80);
    const page = Math.max(1, Math.min(20, Number(req.query.page || 1) || 1));

    const targetUrl = q
        ? `https://www.planetminecraft.com/skins/?keywords=${encodeURIComponent(q)}&p=${page}`
        : page > 1
          ? `https://www.planetminecraft.com/skins/page/${page}/`
          : 'https://www.planetminecraft.com/skins/';

    try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 9500);
        const pmcRes = await fetch(targetUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
                Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                'Accept-Language': 'en-US,en;q=0.9',
            },
            signal: controller.signal,
        });
        clearTimeout(timer);

        const html = await pmcRes.text();
        if (!pmcRes.ok || /cf-browser-verification|Just a moment|Attention Required/i.test(html)) {
            res.json({
                skins: [],
                sourceUrl: targetUrl,
                blocked: true,
                message: 'PlanetMinecraft is currently rate-limiting automated listing requests. Paste a direct PlanetMinecraft skin link below or download the PNG from planetminecraft.com and import it cleanly.',
            });
            return;
        }

        const skins = parsePmcSkinsFromHtml(html);
        res.json({ skins, sourceUrl: targetUrl, blocked: skins.length === 0 });
    } catch {
        res.json({
            skins: [],
            sourceUrl: targetUrl,
            blocked: true,
            message: 'Could not reach PlanetMinecraft right now. You can paste a direct PlanetMinecraft skin URL or upload a PNG file.',
        });
    }
});

/** PlanetMinecraft Image Thumbnail Proxy (avoids CORS / hotlink failures) */
app.get('/api/pmc/thumb', async (req, res) => {
    const rawUrl = String(req.query.url || '');
    try {
        const safeUrl = assertSafeHttpsUrl(rawUrl, PMC_HOSTS);
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 8000);
        const imgRes = await fetch(safeUrl.toString(), {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                Referer: 'https://www.planetminecraft.com/',
            },
            signal: controller.signal,
        });
        clearTimeout(timer);
        if (!imgRes.ok) {
            res.status(404).end();
            return;
        }
        const buf = Buffer.from(await imgRes.arrayBuffer());
        const ct = imgRes.headers.get('content-type') || 'image/png';
        if (!ct.startsWith('image/') || buf.byteLength > 2 * 1024 * 1024) {
            res.status(400).end();
            return;
        }
        res.setHeader('Content-Type', ct);
        res.setHeader('Cache-Control', 'public, max-age=3600');
        res.send(buf);
    } catch {
        res.status(400).end();
    }
});

/** PlanetMinecraft Direct 64x64 Skin Texture Importer (accepts skin page or download URL) */
app.get('/api/pmc/texture', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    try {
        const normalized = rawUrl.startsWith('http')
            ? rawUrl
            : `https://www.planetminecraft.com/skin/${rawUrl.replace(/^\/+|\/+$/g, '')}/`;
        const safeUrl = assertSafeHttpsUrl(normalized, PMC_HOSTS);

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 10000);
        let targetRes = await fetch(safeUrl.toString(), {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
                Referer: 'https://www.planetminecraft.com/',
                Accept: 'image/png,text/html,*/*;q=0.8',
            },
            signal: controller.signal,
            redirect: 'follow',
        });
        clearTimeout(timer);

        if (targetRes.url) assertSafeHttpsUrl(targetRes.url, PMC_HOSTS);
        let ct = (targetRes.headers.get('content-type') || '').toLowerCase();

        // If we got HTML (e.g., skin page), try locating the raw skin file URL
        if (ct.includes('text/html')) {
            const html = await targetRes.text();
            const fileMatch =
                html.match(/href=["']([^"']*\/skin\/[^"']+\/download\/file\/[^"']*)["']/i) ||
                html.match(/src=["'](https:\/\/www\.planetminecraft\.com\/files\/resource_media\/skin\/[^"']+\.png)["']/i) ||
                html.match(/(https:\/\/static\.planetminecraft\.com\/files\/image\/minecraft\/skin\/[^"'\s]+\.png)/i);

            if (!fileMatch?.[1]) {
                res.status(422).json({ error: 'Could not extract downloadable skin texture from this PlanetMinecraft page.' });
                return;
            }
            const nextRaw = fileMatch[1].startsWith('http')
                ? fileMatch[1]
                : `https://www.planetminecraft.com${fileMatch[1]}`;
            const nextSafe = assertSafeHttpsUrl(nextRaw, PMC_HOSTS);
            targetRes = await fetch(nextSafe.toString(), {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                    Referer: safeUrl.toString(),
                    Accept: 'image/png,image/*;q=0.9',
                },
                redirect: 'follow',
            });
            if (targetRes.url) assertSafeHttpsUrl(targetRes.url, PMC_HOSTS);
            ct = (targetRes.headers.get('content-type') || '').toLowerCase();
        }

        if (!targetRes.ok || !ct.startsWith('image/')) {
            res.status(502).json({ error: 'PlanetMinecraft did not return an image file.' });
            return;
        }

        const buf = Buffer.from(await targetRes.arrayBuffer());
        if (buf.byteLength === 0 || buf.byteLength > 2 * 1024 * 1024) {
            res.status(400).json({ error: 'Invalid skin file size.' });
            return;
        }
        res.json({
            dataUrl: `data:${ct.split(';')[0]};base64,${buf.toString('base64')}`,
        });
    } catch {
        res.status(400).json({ error: 'Invalid or unreachable PlanetMinecraft skin URL.' });
    }
});

// ---------------------------------------------------------------------------
// HTTP + WebSocket Server (Authoritative Multiplayer Rooms)
// ---------------------------------------------------------------------------
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

interface OnlinePlayerProfile {
    clientId: string;
    name: string;
    pfpDataUrl?: string;
    driverType: 'minecraft' | 'roblox';
    skinDataUrl?: string;
    robloxAvatar?: unknown;
    vehicleRef: string;
    customKartSpec?: unknown;
    ready: boolean;
    slotIdx: number;
    finished: boolean;
    finishFrames: number | null;
    telemetry?: unknown;
}

interface OnlineRoom {
    id: string;
    name: string;
    hostClientId: string;
    courseId: string;
    courseName: string;
    customCourseSpec?: unknown;
    laps: number;
    maxPlayers: number;
    status: 'lobby' | 'racing';
    startTimeMs: number;
    players: Map<string, OnlinePlayerProfile>;
}

const rooms = new Map<string, OnlineRoom>();
const clientSockets = new Map<string, WebSocket>();
const socketRoom = new Map<string, string>();
let nextClientNum = 1;

function makeRoomCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 5; i++) code += chars[Math.floor(Math.random() * chars.length)]!;
    return rooms.has(code) ? makeRoomCode() : code;
}

function serializeRoom(room: OnlineRoom) {
    return {
        id: room.id,
        name: room.name,
        hostClientId: room.hostClientId,
        courseId: room.courseId,
        courseName: room.courseName,
        customCourseSpec: room.customCourseSpec,
        laps: room.laps,
        maxPlayers: room.maxPlayers,
        status: room.status,
        startTimeMs: room.startTimeMs,
        players: [...room.players.values()].sort((a, b) => a.slotIdx - b.slotIdx),
    };
}

function sendJson(ws: WebSocket | undefined, msg: unknown) {
    if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(msg));
    }
}

function broadcastRoom(room: OnlineRoom, msg: unknown, excludeClientId?: string) {
    const payload = JSON.stringify(msg);
    for (const [cid] of room.players) {
        if (cid === excludeClientId) continue;
        const sock = clientSockets.get(cid);
        if (sock && sock.readyState === WebSocket.OPEN) {
            sock.send(payload);
        }
    }
}

function getRoomSummaryList() {
    return [...rooms.values()].map((r) => ({
        id: r.id,
        name: r.name,
        courseId: r.courseId,
        courseName: r.courseName,
        playerCount: r.players.size,
        maxPlayers: r.maxPlayers,
        status: r.status,
    }));
}

function removePlayerFromCurrentRoom(clientId: string) {
    const rid = socketRoom.get(clientId);
    if (!rid) return;
    socketRoom.delete(clientId);
    const room = rooms.get(rid);
    if (!room) return;
    room.players.delete(clientId);
    if (room.players.size === 0) {
        rooms.delete(rid);
        return;
    }
    if (room.hostClientId === clientId) {
        const nextHost = room.players.keys().next().value;
        if (nextHost) room.hostClientId = nextHost;
    }
    // Re-index slots cleanly when in lobby
    if (room.status === 'lobby') {
        let slot = 0;
        for (const p of room.players.values()) p.slotIdx = slot++;
    }
    broadcastRoom(room, { type: 'room:update', room: serializeRoom(room) });
}

wss.on('connection', (ws) => {
    const clientId = `racer_${Date.now().toString(36)}_${nextClientNum++}`;
    clientSockets.set(clientId, ws);
    sendJson(ws, { type: 'welcome', clientId, rooms: getRoomSummaryList() });

    ws.on('message', (raw) => {
        let msg: Record<string, unknown>;
        try {
            msg = JSON.parse(String(raw)) as Record<string, unknown>;
        } catch {
            return;
        }
        const type = String(msg.type || '');

        if (type === 'room:list') {
            sendJson(ws, { type: 'room:list', rooms: getRoomSummaryList() });
            return;
        }

        if (type === 'room:create') {
            removePlayerFromCurrentRoom(clientId);
            const code = makeRoomCode();
            const prof = (msg.profile || {}) as Partial<OnlinePlayerProfile>;
            const room: OnlineRoom = {
                id: code,
                name: String(msg.roomName || `${prof.name || 'Player'}'s Room`).slice(0, 36),
                hostClientId: clientId,
                courseId: String(msg.courseId || 'sunset_gp'),
                courseName: String(msg.courseName || 'Sunset Coast GP'),
                customCourseSpec: msg.customCourseSpec ?? undefined,
                laps: Math.max(1, Math.min(3, Number(msg.laps || 3))),
                maxPlayers: 8,
                status: 'lobby',
                startTimeMs: 0,
                players: new Map(),
            };
            room.players.set(clientId, {
                clientId,
                name: String(prof.name || 'Player').slice(0, 20),
                pfpDataUrl: typeof prof.pfpDataUrl === 'string' ? prof.pfpDataUrl.slice(0, 220000) : undefined,
                driverType: prof.driverType === 'roblox' ? 'roblox' : 'minecraft',
                skinDataUrl: typeof prof.skinDataUrl === 'string' ? prof.skinDataUrl.slice(0, 60000) : undefined,
                robloxAvatar: prof.robloxAvatar,
                vehicleRef: String(prof.vehicleRef || 'default_kart'),
                customKartSpec: prof.customKartSpec,
                ready: true,
                slotIdx: 0,
                finished: false,
                finishFrames: null,
            });
            rooms.set(code, room);
            socketRoom.set(clientId, code);
            sendJson(ws, { type: 'room:joined', room: serializeRoom(room) });
            return;
        }

        if (type === 'room:join') {
            const code = String(msg.roomId || '').trim().toUpperCase();
            const room = rooms.get(code);
            if (!room) {
                sendJson(ws, { type: 'error', message: `Room ${code} not found.` });
                return;
            }
            if (room.players.size >= room.maxPlayers) {
                sendJson(ws, { type: 'error', message: `Room ${code} is full.` });
                return;
            }
            removePlayerFromCurrentRoom(clientId);
            const prof = (msg.profile || {}) as Partial<OnlinePlayerProfile>;
            room.players.set(clientId, {
                clientId,
                name: String(prof.name || `Racer ${room.players.size + 1}`).slice(0, 20),
                pfpDataUrl: typeof prof.pfpDataUrl === 'string' ? prof.pfpDataUrl.slice(0, 220000) : undefined,
                driverType: prof.driverType === 'roblox' ? 'roblox' : 'minecraft',
                skinDataUrl: typeof prof.skinDataUrl === 'string' ? prof.skinDataUrl.slice(0, 60000) : undefined,
                robloxAvatar: prof.robloxAvatar,
                vehicleRef: String(prof.vehicleRef || 'default_kart'),
                customKartSpec: prof.customKartSpec,
                ready: false,
                slotIdx: room.players.size,
                finished: false,
                finishFrames: null,
            });
            socketRoom.set(clientId, code);
            const serialized = serializeRoom(room);
            sendJson(ws, { type: 'room:joined', room: serialized });
            broadcastRoom(room, { type: 'room:update', room: serialized }, clientId);
            return;
        }

        if (type === 'room:leave') {
            removePlayerFromCurrentRoom(clientId);
            sendJson(ws, { type: 'room:left', rooms: getRoomSummaryList() });
            return;
        }

        const rid = socketRoom.get(clientId);
        const room = rid ? rooms.get(rid) : undefined;
        if (!room) return;

        if (type === 'room:config' && room.hostClientId === clientId) {
            if (typeof msg.courseId === 'string') room.courseId = msg.courseId;
            if (typeof msg.courseName === 'string') room.courseName = msg.courseName;
            if ('customCourseSpec' in msg) room.customCourseSpec = msg.customCourseSpec;
            if (typeof msg.laps === 'number') room.laps = Math.max(1, Math.min(3, Math.round(msg.laps)));
            broadcastRoom(room, { type: 'room:update', room: serializeRoom(room) });
            return;
        }

        if (type === 'room:profile') {
            const p = room.players.get(clientId);
            if (!p) return;
            const patch = (msg.profile || {}) as Partial<OnlinePlayerProfile>;
            if (typeof patch.name === 'string') p.name = patch.name.slice(0, 20);
            if (typeof patch.pfpDataUrl === 'string') p.pfpDataUrl = patch.pfpDataUrl.slice(0, 220000);
            if (patch.driverType === 'roblox' || patch.driverType === 'minecraft') p.driverType = patch.driverType;
            if (typeof patch.skinDataUrl === 'string') p.skinDataUrl = patch.skinDataUrl.slice(0, 60000);
            if ('robloxAvatar' in patch) p.robloxAvatar = patch.robloxAvatar;
            if (typeof patch.vehicleRef === 'string') p.vehicleRef = patch.vehicleRef;
            if ('customKartSpec' in patch) p.customKartSpec = patch.customKartSpec;
            if (typeof msg.ready === 'boolean') p.ready = msg.ready;
            broadcastRoom(room, { type: 'room:update', room: serializeRoom(room) });
            return;
        }

        if (type === 'room:start' && room.hostClientId === clientId) {
            room.status = 'racing';
            room.startTimeMs = Date.now() + 300;
            let s = 0;
            for (const p of room.players.values()) {
                p.slotIdx = s++;
                p.finished = false;
                p.finishFrames = null;
            }
            broadcastRoom(room, { type: 'room:started', room: serializeRoom(room) });
            return;
        }

        if (type === 'room:returnLobby' && room.hostClientId === clientId) {
            room.status = 'lobby';
            for (const p of room.players.values()) {
                p.finished = false;
                p.finishFrames = null;
                p.telemetry = undefined;
            }
            broadcastRoom(room, { type: 'room:update', room: serializeRoom(room) });
            return;
        }

        if (type === 'player:telemetry') {
            const p = room.players.get(clientId);
            if (!p) return;
            p.telemetry = msg.telemetry;
            broadcastRoom(
                room,
                {
                    type: 'player:telemetry',
                    clientId,
                    slotIdx: p.slotIdx,
                    telemetry: msg.telemetry,
                },
                clientId,
            );
            return;
        }

        if (type === 'player:finish') {
            const p = room.players.get(clientId);
            if (!p) return;
            p.finished = true;
            p.finishFrames = typeof msg.finishFrames === 'number' ? msg.finishFrames : null;
            broadcastRoom(room, {
                type: 'player:finished',
                clientId,
                finishFrames: p.finishFrames,
                room: serializeRoom(room),
            });
        }
    });

    ws.on('close', () => {
        clientSockets.delete(clientId);
        removePlayerFromCurrentRoom(clientId);
    });
});

// ---------------------------------------------------------------------------
// Start Server with Vite Middleware (Dev) or Static Dist (Prod) on Port 3000
// ---------------------------------------------------------------------------
async function start() {
    if (!IS_PROD) {
        const { createServer: createViteServer } = await import('vite');
        const vite = await createViteServer({
            server: { middlewareMode: true, hmr: process.env.DISABLE_HMR !== 'true' },
            appType: 'spa',
        });
        app.use(vite.middlewares);
    } else {
        const distDir = path.join(__dirname, 'dist');
        app.use(express.static(distDir));
        app.get('*', (_req, res) => {
            res.sendFile(path.join(distDir, 'index.html'));
        });
    }

    server.listen(PORT, '0.0.0.0', () => {
        console.log(`Apex Kart server running on http://0.0.0.0:${PORT}`);
    });
}

void start();
