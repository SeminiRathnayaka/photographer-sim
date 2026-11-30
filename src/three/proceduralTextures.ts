import * as THREE from 'three';

function hash2D(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy);
  const b = hash2D(ix + 1, iy);
  const c = hash2D(ix, iy + 1);
  const d = hash2D(ix + 1, iy + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function createSandTextures(maxAnisotropy: number) {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const cImg = cCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const nx = x / 48;
      const ny = y / 48;
      const ripple = Math.sin(ny * 8 + smoothNoise(nx * 2, ny * 2) * 2.5) * 0.5 + 0.5;
      const grain = hash2D(x * 1.3, y * 1.7);
      const tone = 0.86 + ripple * 0.1 + (grain - 0.5) * 0.06;

      cImg.data[idx] = Math.min(255, Math.floor(228 * tone));
      cImg.data[idx + 1] = Math.min(255, Math.floor(196 * tone));
      cImg.data[idx + 2] = Math.min(255, Math.floor(152 * tone));
      cImg.data[idx + 3] = 255;

      const h = Math.floor(Math.max(0, Math.min(255, (ripple * 0.65 + grain * 0.35) * 255)));
      bImg.data[idx] = h;
      bImg.data[idx + 1] = h;
      bImg.data[idx + 2] = h;
      bImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(16, 16);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(16, 16);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function createWetAsphaltTextures(maxAnisotropy: number) {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const cImg = cCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const n1 = smoothNoise(x / 64, y / 64);
      const n2 = smoothNoise(x / 20, y / 20);
      const puddleMask = Math.max(0, Math.min(1, (n1 * 0.7 + n2 * 0.3 - 0.45) * 4.5));
      const grit = hash2D(x, y);

      // Wet tarmac is dark slate; puddles are slightly deeper charcoal
      const base = 36 + grit * 14 - puddleMask * 14;
      cImg.data[idx] = base;
      cImg.data[idx + 1] = base + 2;
      cImg.data[idx + 2] = base + 6;
      cImg.data[idx + 3] = 255;

      // Roughness: puddles = 18/255 (~0.07 mirror), damp asphalt = 155/255 (~0.61)
      const roughVal = Math.floor(155 * (1 - puddleMask) + 16 * puddleMask + (grit - 0.5) * 20);
      const clamped = Math.max(10, Math.min(230, roughVal));
      rImg.data[idx] = clamped;
      rImg.data[idx + 1] = clamped;
      rImg.data[idx + 2] = clamped;
      rImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(8, 12);
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(8, 12);
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap };
}

export function createForestGroundTextures(maxAnisotropy: number) {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;
  const cImg = cCtx.createImageData(size, size);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;
  const bImg = bCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const moss = smoothNoise(x / 40, y / 40);
      const detail = hash2D(x * 1.1, y * 1.1);
      const mix = moss * 0.75 + detail * 0.25;

      // Rich pine needle earth + lush moss patches
      const r = Math.floor(42 + (1 - mix) * 38 + detail * 12);
      const g = Math.floor(62 + mix * 48 + detail * 10);
      const b = Math.floor(32 + (1 - mix) * 20);
      cImg.data[idx] = r;
      cImg.data[idx + 1] = g;
      cImg.data[idx + 2] = b;
      cImg.data[idx + 3] = 255;

      const h = Math.floor(mix * 255);
      bImg.data[idx] = h;
      bImg.data[idx + 1] = h;
      bImg.data[idx + 2] = h;
      bImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(14, 14);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(14, 14);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function createBarkTexture(darkHex: string, lightHex: string, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = darkHex;
  ctx.fillRect(0, 0, 256, 512);

  for (let i = 0; i < 220; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 512;
    const w = 2 + Math.random() * 5;
    const h = 18 + Math.random() * 60;
    ctx.fillStyle = lightHex;
    ctx.globalAlpha = 0.25 + Math.random() * 0.4;
    ctx.fillRect(x, y, w, h);
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createNeonSignTexture(
  title: string,
  subtitle: string,
  primaryColor: string,
  bgColor = '#0c0d14'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 192);

  // Outer neon border
  ctx.strokeStyle = primaryColor;
  ctx.lineWidth = 6;
  ctx.shadowColor = primaryColor;
  ctx.shadowBlur = 18;
  ctx.strokeRect(14, 14, 484, 164);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 82);

  ctx.fillStyle = primaryColor;
  ctx.font = '600 22px monospace';
  ctx.fillText(subtitle, 256, 138);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRadialShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.25)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

export function createGodRayTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, 'rgba(255, 244, 210, 0.35)');
  grad.addColorStop(0.5, 'rgba(255, 238, 190, 0.14)');
  grad.addColorStop(1, 'rgba(255, 238, 190, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);

  // Horizontal soft falloff mask
  const img = ctx.getImageData(0, 0, 128, 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 128; x++) {
      const u = (x / 127) * 2 - 1;
      const fade = Math.max(0, 1 - u * u);
      const idx = (y * 128 + x) * 4;
      img.data[idx + 3] = Math.floor(img.data[idx + 3] * fade);
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
