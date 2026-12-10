import * as THREE from 'three';
import type { PalaceLODResult } from '../../palace/lod';
import type { DwarkaBuildingSpec } from '../types';

export type TrackFn = <T extends { dispose: () => void }>(item: T) => T;

export interface HoverMaterialRole {
  mat: THREE.MeshLambertMaterial | THREE.MeshStandardMaterial;
  kind: 'wall' | 'trim' | 'roof' | 'canopy';
  texRole?: 'pillar' | 'jali' | 'roofTile' | 'shikhara';
}

export interface DwarkaMaterials {
  wallPlain: THREE.MeshStandardMaterial;
  honeyStone: THREE.MeshStandardMaterial;
  ivoryStone: THREE.MeshStandardMaterial;
  recessStone: THREE.MeshStandardMaterial;
  shikharaMat: THREE.MeshStandardMaterial;
  courtyardFloorMat: THREE.MeshStandardMaterial;
  parapet: THREE.MeshStandardMaterial;
  timber: THREE.MeshStandardMaterial;
  roof: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  cloth: THREE.MeshLambertMaterial;
  saffron: THREE.MeshLambertMaterial;
  sanctumGlow: THREE.MeshBasicMaterial;
  warmWindowMat: THREE.MeshStandardMaterial;
  pillarTexMat: THREE.MeshStandardMaterial;
  jaliTexMat: THREE.MeshStandardMaterial;
  roofTileMat: THREE.MeshStandardMaterial;
  edgeMat: THREE.LineBasicMaterial;
  accentLightMat: THREE.MeshBasicMaterial;
  contactShadowMat: THREE.MeshBasicMaterial;
  textures: {
    pillarLight: THREE.CanvasTexture;
    pillarDark: THREE.CanvasTexture;
    jaliLight: THREE.CanvasTexture;
    jaliDark: THREE.CanvasTexture;
    roofTileLight: THREE.CanvasTexture;
    roofTileDark: THREE.CanvasTexture;
    shikharaLight: THREE.CanvasTexture;
    shikharaDark: THREE.CanvasTexture;
  };
}

export interface FlagRef {
  mesh: THREE.Mesh;
  baseRotY: number;
  phase: number;
  period: number;
}

export interface ArchetypeBuildResult {
  group: THREE.Group;
  anchorY: number;
  flags: FlagRef[];
  flameMesh?: THREE.Mesh;
  spireTipLocalY?: number;
  hoverMaterials: HoverMaterialRole[];
  palaceLOD?: PalaceLODResult;
}

export function addEdgeMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material | THREE.Material[],
  edgeMat: THREE.LineBasicMaterial,
  track: TrackFn,
  thresholdDeg = 28,
  userData?: Record<string, unknown>,
  skipEdges = false
): THREE.Mesh {
  track(geo);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (userData) mesh.userData = userData;
  if (!skipEdges && thresholdDeg < 85) {
    mesh.add(new THREE.LineSegments(track(new THREE.EdgesGeometry(geo, thresholdDeg)), edgeMat));
  }
  parent.add(mesh);
  return mesh;
}

export function addContactShadow(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  shadowMat: THREE.MeshBasicMaterial,
  track: TrackFn
): THREE.Mesh {
  const geo = track(new THREE.PlaneGeometry(w, d));
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, shadowMat);
  mesh.position.set(x, y, z);
  mesh.renderOrder = 1;
  parent.add(mesh);
  return mesh;
}

export function addLineLoopSegments(
  parent: THREE.Object3D,
  points: number[],
  edgeMat: THREE.LineBasicMaterial,
  track: TrackFn
): THREE.LineSegments {
  const geo = track(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  const lines = new THREE.LineSegments(geo, edgeMat);
  parent.add(lines);
  return lines;
}

export function createPennantFlag(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  length: number,
  height: number,
  mat: THREE.Material,
  edgeMat: THREE.LineBasicMaterial,
  track: TrackFn,
  phase: number
): FlagRef {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(length, -height * 0.25);
  shape.lineTo(length * 0.72, -height * 0.5);
  shape.lineTo(length, -height * 0.78);
  shape.lineTo(0, -height);
  shape.closePath();

  const geo = track(new THREE.ShapeGeometry(shape));
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.add(new THREE.LineSegments(track(new THREE.EdgesGeometry(geo, 12)), edgeMat));
  parent.add(mesh);

  return {
    mesh,
    baseRotY: 0,
    phase,
    period: 1.35 + (phase % 0.6),
  };
}

/**
 * Generates an ancient carved sandstone colonnade & shaded timber veranda texture.
 */
export function createStonePillarTexture(dark: boolean): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = dark ? '#7e6346' : '#dbb582';
  ctx.fillRect(0, 0, size, size);

  // Subtle horizontal ashlar stone bands
  const rows = 8;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const shade = (r % 2 === 0 ? 1 : -1) * 6;
    ctx.fillStyle = dark
      ? `rgba(${126 + shade}, ${99 + shade}, ${70 + shade}, 0.45)`
      : `rgba(${219 + shade}, ${181 + shade}, ${130 + shade}, 0.45)`;
    ctx.fillRect(0, r * rowH, size, rowH);
  }
  ctx.strokeStyle = dark ? 'rgba(38, 26, 16, 0.35)' : 'rgba(118, 84, 52, 0.24)';
  ctx.lineWidth = 1.1;
  for (let y = 32; y < size; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  // Carved sandstone & aged timber pillar shafts + deep shaded cusped arches
  const cols = 4;
  const colW = size / cols;
  for (let c = 0; c < cols; c++) {
    const x0 = c * colW;
    // Column shafts
    ctx.fillStyle = dark ? '#9a7e5c' : '#eadbc2';
    ctx.fillRect(x0 + 3, 14, 7, size - 20);
    ctx.fillRect(x0 + colW - 10, 14, 7, size - 20);

    // Timber beam lintel & shaded veranda interior
    ctx.fillStyle = dark ? '#362316' : '#4a3120';
    ctx.beginPath();
    ctx.moveTo(x0 + 11, size - 8);
    ctx.lineTo(x0 + 11, size * 0.42);
    ctx.quadraticCurveTo(x0 + colW * 0.5, size * 0.16, x0 + colW - 11, size * 0.42);
    ctx.lineTo(x0 + colW - 11, size - 8);
    ctx.closePath();
    ctx.fill();

    // Sandstone arch intrados highlight
    ctx.strokeStyle = dark ? '#b8976b' : '#f2e8d4';
    ctx.lineWidth = 2;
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
 * Generates sandstone & filigree jali lattice wall texture with recessed timber doorway.
 */
export function createJaliTexture(dark: boolean): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = dark ? '#8a6f4e' : '#e2c191';
  ctx.fillRect(0, 0, size, size);

  // Subtle limestone dado & cornice bands
  ctx.fillStyle = dark ? '#a19179' : '#efe5d2';
  ctx.fillRect(0, 0, size, 18);
  ctx.fillRect(0, size - 16, size, 16);

  ctx.strokeStyle = dark ? 'rgba(42, 28, 16, 0.36)' : 'rgba(122, 86, 52, 0.26)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(8, 22, size - 16, size - 44);

  // Recessed jali lattice panels (dark shaded core with warm sandstone diamond filigree)
  for (const px of [28, 144]) {
    const pw = 84;
    const py = 40;
    const ph = 86;
    ctx.fillStyle = dark ? '#2a1d14' : '#4a3525';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = dark ? '#b4946a' : '#e8cfab';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(px, py, pw, ph);

    ctx.strokeStyle = dark ? 'rgba(202, 174, 134, 0.55)' : 'rgba(242, 224, 194, 0.65)';
    ctx.lineWidth = 1.1;
    for (let d = -ph; d < pw + ph; d += 14) {
      ctx.beginPath();
      ctx.moveTo(px + Math.max(0, d), py + Math.max(0, -d));
      ctx.lineTo(px + Math.min(pw, d + ph), py + Math.min(ph, pw - d));
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(px + Math.max(0, d), py + Math.min(ph, ph - Math.max(0, -d)));
      ctx.lineTo(px + Math.min(pw, d + ph), py + Math.max(0, ph - (pw - d)));
      ctx.stroke();
    }
  }

  // Central carved timber arched doorway
  ctx.fillStyle = dark ? '#2b1b10' : '#4d311d';
  ctx.strokeStyle = dark ? '#c2a478' : '#efe3cc';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(102, size - 16);
  ctx.lineTo(102, 166);
  ctx.quadraticCurveTo(128, 136, 154, 166);
  ctx.lineTo(154, size - 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates carved sandstone plaque texture with restrained gold trim for the Main Sea Gate (`NARAYAN-NKJ` or `द्वारका`).
 */
export function createCarvedPlaqueTexture(
  text: string,
  dark: boolean,
  isDevanagari = false
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 84;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = dark ? '#382a1e' : '#efe5d2';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#c9993c';
  ctx.lineWidth = 3.2;
  ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);
  ctx.lineWidth = 1.2;
  ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);

  ctx.fillStyle = dark ? '#f3ddb1' : '#3a2818';
  ctx.font = isDevanagari
    ? '600 32px "Noto Serif Devanagari", "Kohinoor Devanagari", serif'
    : '700 24px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds an authentic carved Indian stone/timber column with square kumbha pedestal base,
 * tapered octagonal shaft, fluted neck collar, and spreading bracket capital.
 */
export function addCarvedColumn(
  parent: THREE.Object3D,
  x: number,
  yBase: number,
  z: number,
  height: number,
  radius: number,
  shaftMat: THREE.Material,
  trimMat: THREE.Material,
  edgeMat: THREE.LineBasicMaterial,
  track: TrackFn,
  ud?: Record<string, unknown>
): void {
  const baseH = Math.min(0.14, height * 0.14);
  const capH = Math.min(0.14, height * 0.14);
  const shaftH = Math.max(0.12, height - baseH - capH);
  addEdgeMesh(parent, new THREE.BoxGeometry(radius * 2.8, baseH, radius * 2.8), x, yBase + baseH * 0.5, z, trimMat, edgeMat, track, 30, ud);
  addEdgeMesh(parent, new THREE.CylinderGeometry(radius * 0.84, radius * 1.04, shaftH, 8), x, yBase + baseH + shaftH * 0.5, z, shaftMat, edgeMat, track, 45, ud, true);
  addEdgeMesh(parent, new THREE.BoxGeometry(radius * 3.1, capH, radius * 3.1), x, yBase + baseH + shaftH + capH * 0.5, z, trimMat, edgeMat, track, 30, ud);
}

export function createLandmarkMaterialSet(
  bldg: DwarkaBuildingSpec,
  baseMats: DwarkaMaterials,
  track: TrackFn
) {
  const hoverMaterials: HoverMaterialRole[] = [];
  const cloneMat = <T extends THREE.MeshLambertMaterial | THREE.MeshStandardMaterial>(
    src: T,
    kind: HoverMaterialRole['kind'],
    texRole?: HoverMaterialRole['texRole']
  ): T => {
    if (!bldg.isLandmark) return src;
    const cloned = track(src.clone()) as T;
    hoverMaterials.push({ mat: cloned, kind, texRole });
    return cloned;
  };

  const wallMat = cloneMat(baseMats.wallPlain, 'wall');
  const honeyMat = cloneMat(baseMats.honeyStone, 'wall');
  const ivoryMat = cloneMat(baseMats.ivoryStone, 'trim');
  const shikharaMat = cloneMat(baseMats.shikharaMat, 'wall', 'shikhara');
  const parapetMat = cloneMat(baseMats.parapet, 'trim');
  const roofMat = cloneMat(baseMats.roof, 'roof');
  const pillarMat = cloneMat(baseMats.pillarTexMat, 'wall', 'pillar');
  const jaliMat = cloneMat(baseMats.jaliTexMat, 'wall', 'jali');

  const accentEdgeMat = bldg.isLandmark && bldg.accent
    ? track(
        new THREE.LineBasicMaterial({
          color: bldg.accent,
          transparent: true,
          opacity: 0.95,
        })
      )
    : baseMats.edgeMat;

  const accentSolidMat = track(
    new THREE.MeshLambertMaterial({
      color: bldg.isLandmark && bldg.accent ? bldg.accent : baseMats.parapet.color.getHex(),
    })
  );
  if (bldg.isLandmark) {
    hoverMaterials.push({ mat: accentSolidMat, kind: 'canopy' });
  }

  return {
    wallMat,
    honeyMat,
    ivoryMat,
    shikharaMat,
    parapetMat,
    roofMat,
    pillarMat,
    jaliMat,
    accentEdgeMat,
    accentSolidMat,
    hoverMaterials,
  };
}
