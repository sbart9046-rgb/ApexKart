import React, { useEffect, useRef, useState } from 'react';
import type { CourseMeta } from '../render/CourseMesh';

export interface MinimapRacerDot {
    x: number;
    z: number;
    isPlayer: boolean;
    iconUrl?: string;
    name?: string;
}

interface MinimapProps {
    meta: CourseMeta | null;
    playerPos: { x: number; z: number; angle: number } | null;
    racers?: MinimapRacerDot[];
    trackColor?: string;
    accentColor?: string;
}

export const Minimap: React.FC<MinimapProps> = ({
    meta,
    playerPos,
    racers,
    trackColor = '#ffffff',
    accentColor = '#ff5500',
}) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const imgCacheRef = useRef<Map<string, { img: HTMLImageElement; loaded: boolean; failed: boolean }>>(new Map());
    const [imgTick, setImgTick] = useState(0);

    const getCachedIcon = (url?: string): HTMLImageElement | null => {
        if (!url) return null;
        const cache = imgCacheRef.current;
        const entry = cache.get(url);
        if (entry) {
            return entry.loaded && !entry.failed && entry.img.naturalWidth > 0 ? entry.img : null;
        }
        const img = new Image();
        if (!url.startsWith('data:') && !url.startsWith('blob:')) {
            img.crossOrigin = 'anonymous';
        }
        const record = { img, loaded: false, failed: false };
        cache.set(url, record);
        img.onload = () => {
            record.loaded = true;
            setImgTick((t) => (t + 1) & 0xffff);
        };
        img.onerror = () => {
            record.failed = true;
        };
        img.src = url;
        // Prune cache if too large
        if (cache.size > 48) {
            const firstKey = cache.keys().next().value;
            if (firstKey !== undefined) cache.delete(firstKey);
        }
        return null;
    };

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas || !meta?.centerline || meta.centerline.length === 0) return;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const w = canvas.width;
        const h = canvas.height;
        ctx.clearRect(0, 0, w, h);

        const pts = meta.centerline.map((c) => ({ x: c.pos[0], z: c.pos[2] }));

        let minX = Infinity;
        let maxX = -Infinity;
        let minZ = Infinity;
        let maxZ = -Infinity;

        for (const p of pts) {
            if (p.x < minX) minX = p.x;
            if (p.x > maxX) maxX = p.x;
            if (p.z < minZ) minZ = p.z;
            if (p.z > maxZ) maxZ = p.z;
        }

        const rangeX = Math.max(1, maxX - minX);
        const rangeZ = Math.max(1, maxZ - minZ);
        const pad = 26;
        const scale = Math.min((w - pad * 2) / rangeX, (h - pad * 2) / rangeZ);

        const toScreen = (x: number, z: number): [number, number] => {
            const sx = pad + (x - minX) * scale + (w - pad * 2 - rangeX * scale) / 2;
            const sy = h - (pad + (z - minZ) * scale + (h - pad * 2 - rangeZ * scale) / 2);
            return [sx, sy];
        };

        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.lineWidth = 14;
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
            const [sx, sy] = toScreen(pts[i]!.x, pts[i]!.z);
            if (i === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
        }
        ctx.closePath();
        ctx.stroke();

        ctx.strokeStyle = trackColor;
        ctx.lineWidth = 5;
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
            const [sx, sy] = toScreen(pts[i]!.x, pts[i]!.z);
            if (i === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
        }
        ctx.closePath();
        ctx.stroke();

        if (meta.start) {
            const [startX, startY] = toScreen(meta.start.pos[0], meta.start.pos[2]);
            ctx.fillStyle = '#ffcc00';
            ctx.beginPath();
            ctx.arc(startX, startY, 4.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#000000';
            ctx.lineWidth = 1.5;
            ctx.stroke();
        }

        const dots: MinimapRacerDot[] =
            racers && racers.length > 0 ? racers : playerPos ? [{ x: playerPos.x, z: playerPos.z, isPlayer: true }] : [];

        const drawIconCircle = (cx: number, cy: number, radius: number, img: HTMLImageElement, borderColor: string, borderWidth: number) => {
            ctx.save();
            ctx.beginPath();
            ctx.arc(cx, cy, radius, 0, Math.PI * 2);
            ctx.clip();
            ctx.drawImage(img, cx - radius, cy - radius, radius * 2, radius * 2);
            ctx.restore();

            ctx.strokeStyle = borderColor;
            ctx.lineWidth = borderWidth;
            ctx.beginPath();
            ctx.arc(cx, cy, radius, 0, Math.PI * 2);
            ctx.stroke();
        };

        // Draw CPU / remote / ghost dots first so player icon sits cleanly on top
        for (const r of dots) {
            if (r.isPlayer) continue;
            const [rx, ry] = toScreen(r.x, r.z);
            const iconImg = getCachedIcon(r.iconUrl);
            if (iconImg) {
                drawIconCircle(rx, ry, 9.5, iconImg, '#38bdf8', 2);
            } else {
                ctx.fillStyle = '#38bdf8';
                ctx.beginPath();
                ctx.arc(rx, ry, 4.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = '#09090b';
                ctx.lineWidth = 1.5;
                ctx.stroke();
            }
        }

        for (const r of dots) {
            if (!r.isPlayer) continue;
            const [px, py] = toScreen(r.x, r.z);
            const iconImg = getCachedIcon(r.iconUrl);
            if (iconImg) {
                ctx.fillStyle = 'rgba(255, 165, 0, 0.35)';
                ctx.beginPath();
                ctx.arc(px, py, 14.5, 0, Math.PI * 2);
                ctx.fill();
                drawIconCircle(px, py, 11.5, iconImg, '#ffffff', 2.4);
            } else {
                ctx.fillStyle = 'rgba(255, 85, 0, 0.35)';
                ctx.beginPath();
                ctx.arc(px, py, 9.5, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = accentColor;
                ctx.beginPath();
                ctx.arc(px, py, 6, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 2;
                ctx.stroke();
            }
        }
    }, [meta, playerPos, racers, trackColor, accentColor, imgTick]);

    return (
        <div className="relative rounded-2xl bg-zinc-950/90 p-2 border border-white/15 shadow-2xl overflow-hidden">
            <canvas ref={canvasRef} width={200} height={200} className="w-[144px] h-[144px] md:w-[184px] md:h-[184px]" />
        </div>
    );
};
