import * as THREE from 'three';
import type { DwarkaBuildingSpec } from '../types';
import {
  addCarvedColumn,
  addContactShadow,
  addEdgeMesh,
  createLandmarkMaterialSet,
  type ArchetypeBuildResult,
  type DwarkaMaterials,
  type TrackFn,
} from './shared';

/**
 * Builds Sudharma Sabha (Great Royal Council & Assembly Hall):
 * - Double-molded ivory limestone & honey sandstone plinth with broad ceremonial steps
 * - 5x7 outer & inner colonnades of carved columns revealing glowing warm amber assembly hall
 * - Deep overhanging timber & carved sandstone chhajja eaves + 4-tier Phamsana terraced roof
 * - Four corner miniature corner kiosks & antique gold central crown pinnacle
 */
export function buildSudharmaSabha(
  bldg: DwarkaBuildingSpec,
  baseMats: DwarkaMaterials,
  track: TrackFn
): ArchetypeBuildResult {
  const group = new THREE.Group();
  const m = createLandmarkMaterialSet(bldg, baseMats, track);
  const edgeMat = baseMats.edgeMat;
  const ud = { buildingId: bldg.id };

  const w = Math.max(bldg.width, 3.8);
  const d = Math.max(bldg.depth, 3.1);
  const h = Math.max(bldg.height, 3.4);
  const plinthH = 0.48;

  addContactShadow(group, 0, 0.015, 0, w + 1.1, d + 1.1, baseMats.contactShadowMat, track);

  // Two-step molded limestone & sandstone plinth + mandala floor
  addEdgeMesh(group, new THREE.BoxGeometry(w + 0.44, 0.24, d + 0.44), 0, 0.12, 0, m.ivoryMat, edgeMat, track, 26, ud);
  addEdgeMesh(group, new THREE.BoxGeometry(w + 0.18, 0.24, d + 0.18), 0, 0.36, 0, m.honeyMat, edgeMat, track, 26, ud);
  addEdgeMesh(group, new THREE.BoxGeometry(w - 0.1, 0.03, d - 0.1), 0, plinthH + 0.015, 0, baseMats.courtyardFloorMat, edgeMat, track, 40, ud, true);

  // Grand ceremonial staircases (+Z and -Z axes)
  for (const sz of [1, -1]) {
    for (let s = 0; s < 4; s++) {
      addEdgeMesh(group, new THREE.BoxGeometry(1.28, 0.12, 0.22), 0, 0.06 + s * 0.11, sz * (d * 0.5 + 0.48 - s * 0.15), m.ivoryMat, edgeMat, track, 28, ud);
    }
  }

  // Open 5x7 carved column grid + recessed glowing inner assembly chamber core
  const colH = h * 0.56;
  const cols = 7;
  const rows = 5;
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      if (c > 0 && c < cols - 1 && r > 0 && r < rows - 1 && (c + r) % 2 === 1) continue;
      const px = -w * 0.45 + (c / (cols - 1)) * (w * 0.9);
      const pz = -d * 0.44 + (r / (rows - 1)) * (d * 0.88);
      addCarvedColumn(group, px, plinthH, pz, colH, 0.062, baseMats.timber, m.ivoryMat, edgeMat, track, ud);
    }
  }
  // Subtle warm glowing central dais & lantern core inside the open pillared hall
  addEdgeMesh(group, new THREE.BoxGeometry(w * 0.42, 0.16, d * 0.36), 0, plinthH + 0.08, 0, m.ivoryMat, edgeMat, track, 28, ud);
  addEdgeMesh(group, new THREE.BoxGeometry(w * 0.26, colH * 0.35, d * 0.22), 0, plinthH + colH * 0.52, 0, baseMats.warmWindowMat, edgeMat, track, 45, ud, true);

  // Deep overhanging carved timber & limestone chhajja eave cornice
  const roofBaseY = plinthH + colH;
  addEdgeMesh(group, new THREE.BoxGeometry(w + 0.42, 0.14, d + 0.42), 0, roofBaseY + 0.05, 0, baseMats.recessStone, edgeMat, track, 26, ud);
  addEdgeMesh(group, new THREE.BoxGeometry(w + 0.52, 0.1, d + 0.52), 0, roofBaseY + 0.14, 0, m.ivoryMat, m.accentEdgeMat, track, 26, ud);

  // 4-tier Phamsana terraced terracotta & sandstone roof
  const tierH = (h * 0.38) / 4;
  for (let t = 0; t < 4; t++) {
    const scale = 1.0 - t * 0.2;
    addEdgeMesh(
      group,
      new THREE.BoxGeometry(w * scale, tierH * 0.9, d * scale),
      0,
      roofBaseY + 0.19 + t * tierH + tierH * 0.45,
      0,
      t % 2 === 0 ? m.roofMat : m.honeyMat,
      t === 3 ? m.accentEdgeMat : edgeMat,
      track,
      26,
      ud
    );
  }

  // Corner decorative stone kiosks on hall roof cornice
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const kx = sx * (w * 0.42);
      const kz = sz * (d * 0.4);
      const kc = new THREE.ConeGeometry(0.18, 0.3, 4);
      kc.rotateY(Math.PI / 4);
      addEdgeMesh(group, kc, kx, roofBaseY + 0.34, kz, m.ivoryMat, edgeMat, track, 28, ud);
    }
  }

  const capY = roofBaseY + 0.19 + 4 * tierH;
  const capPyr = new THREE.ConeGeometry(Math.min(w, d) * 0.25, 0.48, 8);
  addEdgeMesh(group, capPyr, 0, capY + 0.24, 0, m.honeyMat, m.accentEdgeMat, track, 38, ud, true);
  addEdgeMesh(group, new THREE.SphereGeometry(0.1, 8, 6), 0, capY + 0.52, 0, baseMats.gold, edgeMat, track, 45, ud, true);

  return {
    group,
    anchorY: capY + 0.75,
    flags: [],
    hoverMaterials: m.hoverMaterials,
  };
}
