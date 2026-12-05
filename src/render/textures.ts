import * as THREE from 'three';

/**
 * Creates procedural textures via Canvas so the applet has zero external asset dependencies.
 */

/** Checkered start/finish line texture */
export function createCheckeredTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    const cols = 16;
    const rows = 4;
    const cellW = canvas.width / cols;
    const cellH = canvas.height / rows;

    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#141418';
            ctx.fillRect(c * cellW, r * cellH, cellW, cellH);
        }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

/** Animated boost panel chevron texture */
export function createBoostChevronTexture(color = '#ff9900', bgColor = '#221100'): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = color;
    ctx.lineWidth = 32;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'miter';

    // 3 forward chevrons
    for (let y = 40; y < 240; y += 75) {
        ctx.beginPath();
        ctx.moveTo(30, y + 40);
        ctx.lineTo(128, y);
        ctx.lineTo(226, y + 40);
        ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 2);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

/** Racing barrier curb / stripe texture */
export function createCurbTexture(accent = '#e63946'): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;

    const stripes = 8;
    const w = canvas.width / stripes;
    for (let i = 0; i < stripes; i++) {
        ctx.fillStyle = i % 2 === 0 ? accent : '#f0f0f4';
        ctx.fillRect(i * w, 0, w, canvas.height);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(16, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

/** Asphalt surface texture */
export function createAsphaltTexture(baseColor = '#24272e'): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle noise for tarmac texture
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
        const noise = (Math.random() - 0.5) * 16;
        d[i] = Math.min(255, Math.max(0, d[i]! + noise));
        d[i + 1] = Math.min(255, Math.max(0, d[i + 1]! + noise));
        d[i + 2] = Math.min(255, Math.max(0, d[i + 2]! + noise));
    }
    ctx.putImageData(imgData, 0, 0);

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 8);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

/** Retro SNES Mario Circuit multi-color red/yellow/blue/green beveled track wall blocks */
export function createSnesBlockWallTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;

    const colors = [
        { fill: '#e11d48', hi: '#fda4af', lo: '#881337' },
        { fill: '#eab308', hi: '#fef08a', lo: '#854d0e' },
        { fill: '#2563eb', hi: '#93c5fd', lo: '#1e3a8a' },
        { fill: '#16a34a', hi: '#86efac', lo: '#14532d' },
    ];
    const cols = 8;
    const rows = 2;
    const bw = canvas.width / cols;
    const bh = canvas.height / rows;

    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            const p = colors[(c + r * 2) % colors.length]!;
            const x = c * bw;
            const y = r * bh;
            ctx.fillStyle = p.fill;
            ctx.fillRect(x, y, bw, bh);
            ctx.fillStyle = p.hi;
            ctx.fillRect(x, y, bw, 4);
            ctx.fillRect(x, y, 4, bh);
            ctx.fillStyle = p.lo;
            ctx.fillRect(x, y + bh - 4, bw, 4);
            ctx.fillRect(x + bw - 4, y, 4, bh);
            ctx.strokeStyle = '#111827';
            ctx.lineWidth = 2;
            ctx.strokeRect(x + 1, y + 1, bw - 2, bh - 2);
        }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(18, 1);
    tex.magFilter = THREE.NearestFilter;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}
