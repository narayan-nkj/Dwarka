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
 * Builds Kunda (Modhera-inspired Sacred Stepped Water Temple):
 * - Pale ivory & golden sandstone outer ambulatory parapet with 8 perimeter shrine aedicules
 * - 5 staggered geometric stepped tiers descending into luminous turquoise sacred water
 * - Stone bridge causeway leading to an open-pillared central Phamsana Mandapa Pavilion & gold kalasha
 */
export function buildKundaTank(
  bldg: DwarkaBuildingSpec,
  baseMats: DwarkaMaterials,
  track: TrackFn
): ArchetypeBuildResult {
  const group = new THREE.Group();
  const m = createLandmarkMaterialSet(bldg, baseMats, track);
  const edgeMat = baseMats.edgeMat;
  const ud = { buildingId: bldg.id };

  const w = Math.max(bldg.width, 3.8);
  const d = Math.max(bldg.depth, 3.8);

  addContactShadow(group, 0, 0.015, 0, w + 0.9, d + 0.9, baseMats.contactShadowMat, track);

  // Molded limestone & sandstone outer ambulatory rim
  addEdgeMesh(group, new THREE.BoxGeometry(w, 0.24, d), 0, 0.12, 0, m.ivoryMat, m.accentEdgeMat, track, 26, ud);

  // 5 staggered descending geometric stone step tiers
  for (let s = 1; s <= 5; s++) {
    const scale = 1 - s * 0.11;
    const stepY = 0.22 - s * 0.028;
    addEdgeMesh(
      group,
      new THREE.BoxGeometry(w * scale, 0.045, d * scale),
      0,
      stepY,
      0,
      s % 2 === 0 ? m.ivoryMat : m.honeyMat,
      edgeMat,
      track,
      26,
      ud
    );
  }

  // Geometric staggered triangular step flights along the 4 inner walls (Modhera Surya Kunda signature!)
  for (let side = 0; side < 4; side++) {
    const isZ = side < 2;
    const sign = side % 2 === 0 ? 1 : -1;
    for (const off of [-w * 0.22, w * 0.22]) {
      for (let st = 0; st < 3; st++) {
        const bw = 0.36 - st * 0.08;
        const inset = (w * 0.36) - st * 0.14;
        const px = isZ ? off : sign * inset;
        const pz = isZ ? sign * inset : off;
        addEdgeMesh(group, new THREE.BoxGeometry(bw, 0.08, bw), px, 0.22 - st * 0.03, pz, m.ivoryMat, edgeMat, track, 28, ud);
      }
    }
  }

  // Luminous turquoise sacred water core
  const waterMat = track(
    new THREE.MeshLambertMaterial({
      color: 0x26b2ab,
      emissive: 0x0b4242,
      emissiveIntensity: 0.42,
    })
  );
  addEdgeMesh(group, new THREE.BoxGeometry(w * 0.56, 0.04, d * 0.56), 0, 0.105, 0, waterMat, edgeMat, track, 45, ud, true);

  // Balustraded stone bridge causeway from front rim (+Z) to central pavilion
  addEdgeMesh(group, new THREE.BoxGeometry(0.56, 0.18, d * 0.48), 0, 0.14, d * 0.24, m.ivoryMat, edgeMat, track, 26, ud);
  for (const bx of [-0.24, 0.24]) {
    addEdgeMesh(group, new THREE.BoxGeometry(0.07, 0.14, d * 0.44), bx, 0.28, d * 0.24, m.honeyMat, edgeMat, track, 28, ud);
  }

  // Central carved island dais + 4-column open Royal Pushkarini Pavilion
  const platW = w * 0.30;
  addEdgeMesh(group, new THREE.BoxGeometry(platW, 0.30, platW), 0, 0.18, 0, m.ivoryMat, edgeMat, track, 26, ud);
  const shrineH = Math.max(0.95, bldg.height * 0.68);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addCarvedColumn(group, sx * platW * 0.34, 0.33, sz * platW * 0.34, shrineH * 0.56, 0.048, m.honeyMat, m.ivoryMat, edgeMat, track, ud);
    }
  }

  const roofY = 0.33 + shrineH * 0.56;
  addEdgeMesh(group, new THREE.BoxGeometry(platW * 1.15, 0.09, platW * 1.15), 0, roofY + 0.045, 0, m.ivoryMat, edgeMat, track, 26, ud);
  addEdgeMesh(group, new THREE.BoxGeometry(platW * 0.88, 0.14, platW * 0.88), 0, roofY + 0.16, 0, m.roofMat, m.accentEdgeMat, track, 28, ud);
  addEdgeMesh(group, new THREE.BoxGeometry(platW * 0.54, 0.14, platW * 0.54), 0, roofY + 0.3, 0, m.honeyMat, m.accentEdgeMat, track, 28, ud);
  addEdgeMesh(group, new THREE.SphereGeometry(0.085, 8, 6), 0, roofY + 0.44, 0, baseMats.gold, edgeMat, track, 45, ud, true);

  // Corner & cardinal open pillared terrace kiosks framing the stepped tank
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [-1, 0], [1, 0]]) {
    const px = sx * (w * 0.43);
    const pz = sz * (d * 0.43);
    addEdgeMesh(group, new THREE.BoxGeometry(0.26, 0.24, 0.26), px, 0.34, pz, m.honeyMat, edgeMat, track, 28, ud);
    addEdgeMesh(group, new THREE.BoxGeometry(0.32, 0.1, 0.32), px, 0.52, pz, m.roofMat, edgeMat, track, 28, ud);
    addEdgeMesh(group, new THREE.SphereGeometry(0.036, 6, 5), px, 0.61, pz, baseMats.gold, edgeMat, track, 45, ud, true);
  }

  return {
    group,
    anchorY: roofY + shrineH * 0.55 + 0.35,
    flags: [],
    hoverMaterials: m.hoverMaterials,
  };
}
