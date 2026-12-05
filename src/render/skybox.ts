/**
 * Built-in procedural equirectangular PNG skyboxes (2:1 aspect ratio)
 * so themed retro courses render crisp custom horizons without external files.
 */

let cachedSnesSkybox: string | null = null;

export function getSnesSkyboxDataUrl(): string {
    if (cachedSnesSkybox) return cachedSnesSkybox;
    if (typeof document === 'undefined') return '';

    const w = 1024;
    const h = 512;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;

    // 1. Vibrant SNES Mario Circuit sky gradient (upper hemisphere)
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.56);
    skyGrad.addColorStop(0, '#1d66f2');
    skyGrad.addColorStop(0.45, '#47a3ff');
    skyGrad.addColorStop(0.85, '#8ee0ff');
    skyGrad.addColorStop(1, '#c8f2ff');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. Crisp pixel-art cumulus clouds wrapping cleanly across X
    const clouds: [number, number, number, number][] = [
        [90, 128, 120, 32],
        [280, 96, 150, 36],
        [490, 140, 110, 28],
        [670, 102, 165, 38],
        [875, 134, 130, 30],
    ];
    for (const [cx, cy, cw, ch] of clouds) {
        for (const offset of [0, w, -w]) {
            const x = cx + offset;
            // Cloud highlight
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(x, cy, cw, ch);
            ctx.fillRect(x + cw * 0.16, cy - ch * 0.55, cw * 0.68, ch * 0.65);
            ctx.fillRect(x + cw * 0.34, cy - ch * 0.95, cw * 0.32, ch * 0.55);
            // Retro SNES soft sky-blue cloud underside
            ctx.fillStyle = '#9dd8ff';
            ctx.fillRect(x + 4, cy + ch * 0.72, cw - 8, ch * 0.28);
        }
    }

    // 3. Distant pale-green & emerald retro Mushroom Kingdom hills along the equator
    const hillLayers = [
        { baseY: h * 0.54, amp: 34, freq: 6, color: '#2ea84f', highlight: '#45c767' },
        { baseY: h * 0.57, amp: 24, freq: 10, color: '#148829', highlight: '#22b13d' },
    ];
    for (const layer of hillLayers) {
        ctx.fillStyle = layer.color;
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 4) {
            const th = (x / w) * Math.PI * 2;
            const hill = Math.abs(Math.sin(th * (layer.freq * 0.5))) * layer.amp;
            ctx.lineTo(x, layer.baseY - hill);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();

        // Retro hill eyes / highlight band
        ctx.fillStyle = layer.highlight;
        for (let i = 0; i < layer.freq; i++) {
            const hx = ((i + 0.5) / layer.freq) * w;
            ctx.fillRect(hx - 6, layer.baseY - layer.amp * 0.55, 3, 9);
            ctx.fillRect(hx + 4, layer.baseY - layer.amp * 0.55, 3, 9);
        }
    }

    // 4. Lower hemisphere (underneath horizon blends with SNES green grass)
    const groundGrad = ctx.createLinearGradient(0, h * 0.58, 0, h);
    groundGrad.addColorStop(0, '#0ea800');
    groundGrad.addColorStop(1, '#086800');
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, h * 0.58, w, h * 0.42);

    cachedSnesSkybox = c.toDataURL('image/png');
    return cachedSnesSkybox;
}
