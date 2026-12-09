import * as THREE from 'three';
import { drawTechIconCanvas } from '../components/TechIcons';
import type { TechIconId } from '../types/github';

export function createRoofTileTexture(dark: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = dark ? '#7e4332' : '#b9664b';
  ctx.fillRect(0, 0, 128, 128);

  // Scalloped clay khaprel roof tiles with warm sun/shadow variation
  for (let row = 0; row < 8; row++) {
    const y = row * 16;
    ctx.fillStyle = row % 2 === 0
      ? (dark ? 'rgba(255, 198, 160, 0.06)' : 'rgba(255, 224, 194, 0.12)')
      : (dark ? 'rgba(24, 10, 6, 0.14)' : 'rgba(72, 28, 16, 0.08)');
    ctx.fillRect(0, y, 128, 16);

    ctx.strokeStyle = dark ? 'rgba(34, 16, 10, 0.45)' : 'rgba(116, 48, 28, 0.34)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(0, y + 15);
    ctx.lineTo(128, y + 15);
    ctx.stroke();

    // Vertical clay rib seams
    ctx.strokeStyle = dark ? 'rgba(40, 18, 12, 0.3)' : 'rgba(130, 56, 34, 0.22)';
    ctx.lineWidth = 1;
    const xOffset = (row % 2) * 8;
    for (let x = xOffset; x < 128; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 16);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStonePavingTexture(dark: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = dark ? '#564e44' : '#cfc2aa';
  ctx.fillRect(0, 0, 256, 256);

  // Hand-laid sandstone flagstone courses
  const rows = 8;
  const rowH = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const cols = r % 2 === 0 ? 4 : 5;
    const colW = 256 / cols;
    for (let c = 0; c < cols; c++) {
      const shade = ((r * 7 + c * 13) % 5) - 2;
      ctx.fillStyle = dark
        ? `rgba(${94 + shade * 4}, ${84 + shade * 4}, ${72 + shade * 3}, 0.55)`
        : `rgba(${212 + shade * 4}, ${198 + shade * 4}, ${173 + shade * 4}, 0.65)`;
      ctx.fillRect(c * colW + 2, y + 2, colW - 4, rowH - 4);
    }
    ctx.strokeStyle = dark ? 'rgba(28, 22, 16, 0.42)' : 'rgba(122, 104, 80, 0.28)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 14, 64, 64, 62);
  grad.addColorStop(0, 'rgba(32, 20, 10, 0.42)');
  grad.addColorStop(0.55, 'rgba(32, 20, 10, 0.18)');
  grad.addColorStop(1, 'rgba(32, 20, 10, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates weathered golden-honey sandstone ashlar texture with organic block variation
 * and carved mortar seams (avoids flat orange/uniform tones).
 */
export function createSandstoneAshlarTexture(dark: boolean, ivory = false): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = ivory
    ? (dark ? '#cec2aa' : '#efe7d4')
    : (dark ? '#b68f5d' : '#dfb984');
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const cols = r % 2 === 0 ? 4 : 5;
    const colW = size / cols;
    for (let c = 0; c < cols; c++) {
      const h = ((r * 17 + c * 31) % 11) - 5;
      const baseR = ivory ? (dark ? 204 : 238) : (dark ? 182 : 222);
      const baseG = ivory ? (dark ? 192 : 228) : (dark ? 144 : 184);
      const baseB = ivory ? (dark ? 166 : 206) : (dark ? 96 : 132);
      ctx.fillStyle = `rgb(${baseR + h * 2}, ${baseG + h * 2}, ${baseB + h})`;
      ctx.fillRect(c * colW + 1.5, y + 1.5, colW - 3, rowH - 3);
    }
    ctx.strokeStyle = dark ? 'rgba(42, 26, 12, 0.36)' : 'rgba(104, 72, 38, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  // Subtle carved lotus / rosette band at frieze height
  ctx.strokeStyle = dark ? 'rgba(64, 42, 20, 0.3)' : 'rgba(130, 92, 50, 0.22)';
  ctx.lineWidth = 1;
  for (let x = 16; x < size; x += 32) {
    ctx.beginPath();
    ctx.arc(x, 16, 6, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates grayscale bump relief map for ancient carved stonework and temple friezes.
 */
export function createSandstoneBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#a0a0a0';
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const cols = r % 2 === 0 ? 4 : 5;
    const colW = size / cols;
    for (let c = 0; c < cols; c++) {
      const shade = 148 + (((r * 13 + c * 29) % 7) - 3) * 10;
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(c * colW + 2, y + 2, colW - 4, rowH - 4);
    }
    ctx.fillStyle = '#484848';
    ctx.fillRect(0, y, size, 2);
  }

  // Gavaksha carved relief recesses
  ctx.strokeStyle = '#525252';
  ctx.lineWidth = 2;
  for (let x = 24; x < size; x += 48) {
    ctx.strokeRect(x - 10, 40, 20, 32);
    ctx.beginPath();
    ctx.arc(x, 148, 9, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Intricate carved Nagara Shikhara exterior stone relief texture (miniature gavaksha arches,
 * lotus mouldings, dark carved recesses, and ivory highlights).
 */
export function createShikharaCarvingTexture(dark: boolean): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = dark ? '#b88f58' : '#deb47b';
  ctx.fillRect(0, 0, size, size);

  // Horizontal bhumi stone moldings with dark carved shadow recesses
  for (let row = 0; row < 4; row++) {
    const y = row * 64;
    ctx.fillStyle = dark ? '#7e5c34' : '#9c6e3c';
    ctx.fillRect(0, y + 48, size, 16);
    ctx.fillStyle = dark ? '#dbc8a8' : '#f2e6cf';
    ctx.fillRect(0, y, size, 8);

    // Repeating miniature chandrasala (horseshoe gavaksha) arches across the frieze
    for (let x = 16; x < size; x += 32) {
      ctx.fillStyle = dark ? '#4d341c' : '#6c4928';
      ctx.beginPath();
      ctx.arc(x, y + 28, 8, Math.PI, 0);
      ctx.lineTo(x + 8, y + 44);
      ctx.lineTo(x - 8, y + 44);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = dark ? '#e5d4b6' : '#f7eedb';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(x, y + 28, 10, Math.PI, 0);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates ornate radial geometric courtyard & mandapa stone floor pattern.
 */
export function createTempleFloorTexture(dark: boolean): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = dark ? '#9a8c76' : '#e6dac4';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = dark ? 'rgba(54, 38, 22, 0.4)' : 'rgba(130, 98, 62, 0.28)';
  ctx.lineWidth = 1.4;
  for (let i = 32; i < size; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Inscribed concentric ceremonial lotus medallion at slab center
  ctx.strokeStyle = dark ? '#d4ad58' : '#b88c38';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(128, 128, 82, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(128, 128, 48, 0, Math.PI * 2);
  ctx.stroke();
  for (let p = 0; p < 8; p++) {
    const a = (p / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 48, 128 + Math.sin(a) * 48);
    ctx.lineTo(128 + Math.cos(a) * 82, 128 + Math.sin(a) * 82);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPinSpriteTexture(
  icon: TechIconId,
  accent: string,
  monochrome = false
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  ctx.shadowColor = 'rgba(0, 0, 0, 0.36)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;

  const r = 20;
  const x = 14;
  const y = 12;
  const w = 68;
  const h = 68;

  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();

  ctx.fillStyle = monochrome ? '#333333' : accent;
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.stroke();

  drawTechIconCanvas(ctx, icon, 48, 46);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createIslandShadowTexture(dark: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(256, 256, 76, 256, 256, 252);
  if (dark) {
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.56)');
    grad.addColorStop(0.58, 'rgba(0, 0, 0, 0.30)');
    grad.addColorStop(0.84, 'rgba(0, 0, 0, 0.12)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  } else {
    grad.addColorStop(0, 'rgba(30, 38, 48, 0.24)');
    grad.addColorStop(0.62, 'rgba(36, 46, 58, 0.14)');
    grad.addColorStop(0.86, 'rgba(56, 74, 92, 0.06)');
    grad.addColorStop(1, 'rgba(56, 74, 92, 0)');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
