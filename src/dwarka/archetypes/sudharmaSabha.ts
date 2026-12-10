import * as THREE from 'three';
import type { DwarkaBuildingSpec } from '../types';
import {
  addCarvedColumn,
  addContactShadow,
  addEdgeMesh,
  createLandmarkMaterialSet,
  createPennantFlag,
  type ArchetypeBuildResult,
  type DwarkaMaterials,
  type FlagRef,
  type TrackFn,
} from './shared';

/**
 * Rebuilt Sudharma Sabha (Ancient Indian Sabhamandapa Assembly Hall):
 * - Authentic ancient Indian stone-and-timber architecture (zero classical colonnades).
 * - Multi-tier carved honey-sandstone Jagati plinth with elephant balustrades & ceremonial stairs.
 * - Carved honey-sandstone & timber Stambha pillars (ghata-pallava bases, octagonal shafts,
 *   lotus-bell capitals, bracketed kapota overhanging eaves, gold collar rings).
 * - Multi-tier Indian Phamsana stepped roof with terracotta/maroon slabs, gavaksha arches,
 *   corner pyramidal kuta pavilions, ribbed stone Amalaka & gilded Kalasha with saffron pennant.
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
  const flags: FlagRef[] = [];

  const w = Math.max(bldg.width, 4.1);
  const d = Math.max(bldg.depth, 3.3);
  const h = Math.max(bldg.height, 3.6);

  addContactShadow(group, 0, 0.015, 0, w + 1.0, d + 1.0, baseMats.contactShadowMat, track);

  // 1. Two-Tier Sandstone & Terracotta Carved Jagati Plinth (Warm Sandstone Banding)
  addEdgeMesh(group, new THREE.BoxGeometry(w + 0.56, 0.24, d + 0.56), 0, 0.12, 0, m.honeyMat, edgeMat, track, 26, ud);
  addEdgeMesh(group, new THREE.BoxGeometry(w + 0.22, 0.22, d + 0.22), 0, 0.35, 0, m.wallMat, edgeMat, track, 26, ud);
  // Decorative maroon molding frieze inset around plinth
  addEdgeMesh(group, new THREE.BoxGeometry(w + 0.26, 0.06, d + 0.26), 0, 0.44, 0, m.roofMat, edgeMat, track, 30, ud);
  const plinthH = 0.47;

  // Front & Rear Ceremonial Sopana Staircases + Elephant Balustrades
  for (const sz of [1, -1]) {
    for (let st = 0; st < 4; st++) {
      addEdgeMesh(
        group,
        new THREE.BoxGeometry(1.48 - st * 0.06, 0.11, 0.24),
        0,
        0.055 + st * 0.11,
        sz * (d * 0.5 + 0.56 - st * 0.14),
        m.honeyMat,
        edgeMat,
        track,
        28,
        ud
      );
    }
    for (const bx of [-0.82, 0.82]) {
      addEdgeMesh(
        group,
        new THREE.BoxGeometry(0.18, 0.26, 0.72),
        bx,
        0.18,
        sz * (d * 0.5 + 0.36),
        m.ivoryMat,
        m.accentEdgeMat,
        track,
        28,
        ud
      );
      addEdgeMesh(
        group,
        new THREE.SphereGeometry(0.06, 7, 5),
        bx,
        0.35,
        sz * (d * 0.5 + 0.66),
        baseMats.gold,
        edgeMat,
        track,
        45,
        ud,
        true
      );
    }
  }

  // 2. Open Carved Stambha Pillar Grid (warm sandstone shafts + gold lotus-bell capitals, NOT white columns)
  const colH = h * 0.46;
  const rows = 5;
  const cols = 7;
  for (let cx = 0; cx < cols; cx++) {
    for (let rz = 0; rz < rows; rz++) {
      const px = -w * 0.42 + (cx / (cols - 1)) * (w * 0.84);
      const pz = -d * 0.4 + (rz / (rows - 1)) * (d * 0.8);
      if (rz > 0 && rz < rows - 1 && cx > 0 && cx < cols - 1) {
        if ((cx + rz) % 2 !== 0) continue;
      }
      addCarvedColumn(group, px, plinthH, pz, colH, 0.058, m.honeyMat, baseMats.gold, edgeMat, track, ud);
    }
  }

  // Inner carved sanctum/dais screen with warm glowing niches inside pillared pavilion
  addEdgeMesh(group, new THREE.BoxGeometry(w * 0.42, 0.16, d * 0.42), 0, plinthH + 0.08, 0, m.ivoryMat, edgeMat, track, 26, ud);
  addEdgeMesh(group, new THREE.BoxGeometry(w * 0.36, 0.08, d * 0.36), 0, plinthH + 0.18, 0, baseMats.gold, m.accentEdgeMat, track, 28, ud);
  for (const sx of [-1, 1]) {
    addEdgeMesh(group, new THREE.BoxGeometry(0.06, colH * 0.45, d * 0.34), sx * w * 0.25, plinthH + colH * 0.32, 0, m.jaliMat, edgeMat, track, 28, ud);
  }
  addEdgeMesh(group, new THREE.CylinderGeometry(0.18, 0.22, 0.26, 8), 0, plinthH + 0.33, 0, baseMats.warmWindowMat, edgeMat, track, 45, ud, true);

  // 3. Overhanging Kapota Terracotta-Trimmed Chhajja Eave + Corner Bracket Roof
  const eaveY = plinthH + colH;
  addEdgeMesh(group, new THREE.BoxGeometry(w + 0.46, 0.12, d + 0.46), 0, eaveY + 0.06, 0, m.honeyMat, edgeMat, track, 26, ud);
  addEdgeMesh(group, new THREE.BoxGeometry(w + 0.62, 0.09, d + 0.62), 0, eaveY + 0.15, 0, m.roofMat, m.accentEdgeMat, track, 26, ud);

  // 4. Five-Tier Indian Phamsana Stepped Roof with Gavaksha Motifs & Corner Kuta Shrines
  const tiers = 5;
  let ry = eaveY + 0.20;
  const tierH = (h * 0.36) / tiers;
  for (let t = 0; t < tiers; t++) {
    const sc = 1 - t * 0.16;
    const tw = w * 0.96 * sc;
    const td = d * 0.94 * sc;
    const mat = t % 2 === 0 ? m.roofMat : m.honeyMat;
    addEdgeMesh(group, new THREE.BoxGeometry(tw, tierH * 0.72, td), 0, ry + tierH * 0.36, 0, mat, m.accentEdgeMat, track, 26, ud);
    addEdgeMesh(group, new THREE.BoxGeometry(tw + 0.09, tierH * 0.28, td + 0.09), 0, ry + tierH * 0.84, 0, m.ivoryMat, edgeMat, track, 28, ud);

    // Gavaksha arched window dormers on cardinal faces
    if (t < 4) {
      for (const sz of [-1, 1]) {
        addEdgeMesh(group, new THREE.BoxGeometry(0.28, tierH * 0.86, 0.08), 0, ry + tierH * 0.45, sz * (td * 0.5 + 0.03), m.honeyMat, edgeMat, track, 30, ud);
        addEdgeMesh(group, new THREE.SphereGeometry(0.065, 6, 5), 0, ry + tierH * 0.52, sz * (td * 0.5 + 0.07), baseMats.gold, edgeMat, track, 45, ud, true);
      }
      for (const sx of [-1, 1]) {
        addEdgeMesh(group, new THREE.BoxGeometry(0.08, tierH * 0.86, 0.28), sx * (tw * 0.5 + 0.03), ry + tierH * 0.45, 0, m.honeyMat, edgeMat, track, 30, ud);
      }
    }
    ry += tierH;
  }

  // Corner pyramidal Kuta shrines atop lower eave
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const kx = sx * (w * 0.42);
      const kz = sz * (d * 0.4);
      addEdgeMesh(group, new THREE.BoxGeometry(0.42, 0.22, 0.42), kx, eaveY + 0.3, kz, m.honeyMat, edgeMat, track, 28, ud);
      const pyr = new THREE.ConeGeometry(0.28, 0.28, 4);
      pyr.rotateY(Math.PI / 4);
      addEdgeMesh(group, pyr, kx, eaveY + 0.54, kz, m.roofMat, edgeMat, track, 30, ud);
      addEdgeMesh(group, new THREE.SphereGeometry(0.045, 6, 5), kx, eaveY + 0.71, kz, baseMats.gold, edgeMat, track, 45, ud, true);
    }
  }

  // 5. Ribbed Stone Amalaka, Gilded Kalasha Finial & Saffron Pennant
  addEdgeMesh(group, new THREE.CylinderGeometry(0.42, 0.46, 0.14, 14), 0, ry + 0.07, 0, m.honeyMat, m.accentEdgeMat, track, 32, ud);
  addEdgeMesh(group, new THREE.SphereGeometry(0.18, 10, 8), 0, ry + 0.24, 0, baseMats.gold, edgeMat, track, 40, ud, true);
  addEdgeMesh(group, new THREE.CylinderGeometry(0.02, 0.028, 0.72, 6), 0, ry + 0.66, 0, baseMats.gold, m.accentEdgeMat, track, 45, ud, true);
  flags.push(createPennantFlag(group, 0.02, ry + 0.96, 0, 0.62, 0.24, baseMats.saffron, m.accentEdgeMat, track, 0.4));

  return {
    group,
    anchorY: ry + 1.08,
    flags,
    hoverMaterials: m.hoverMaterials,
  };
}
