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
 * Builds Gurukula (tranquil Vedic ashram courtyard compound):
 * - Molded limestone plinth surrounding landscaped garden courtyard & turquoise lotus basin
 * - Cloistered sandstone scholars' quarters with timber overhanging eaves, clay roofs & arched porches
 * - Central open octagonal timber-and-stone recitation Yajnashala pavilion
 */
export function buildGurukula(
  bldg: DwarkaBuildingSpec,
  baseMats: DwarkaMaterials,
  track: TrackFn
): ArchetypeBuildResult {
  const group = new THREE.Group();
  const m = createLandmarkMaterialSet(bldg, baseMats, track);
  const edgeMat = baseMats.edgeMat;
  const ud = { buildingId: bldg.id };

  const w = Math.max(bldg.width, 3.6);
  const d = Math.max(bldg.depth, 3.2);
  const h = Math.max(bldg.height, 2.0);

  addContactShadow(group, 0, 0.015, 0, w + 0.9, d + 0.9, baseMats.contactShadowMat, track);

  // Carved plinth & tranquil garden court lawn
  addEdgeMesh(group, new THREE.BoxGeometry(w, 0.18, d), 0, 0.09, 0, m.ivoryMat, edgeMat, track, 26, ud);
  const gardenMat = track(new THREE.MeshLambertMaterial({ color: 0x557b43 }));
  addEdgeMesh(group, new THREE.BoxGeometry(w * 0.58, 0.03, d * 0.56), 0, 0.195, 0.04, gardenMat, edgeMat, track, 45, ud, true);

  const cellH = h * 0.54;
  // North, West, East wings with sculpted clay tile roofs & overhanging chhajja eaves
  addEdgeMesh(group, new THREE.BoxGeometry(w * 0.94, cellH, 0.6), 0, 0.18 + cellH * 0.5, -d * 0.38, m.pillarMat, edgeMat, track, 26, ud);
  addEdgeMesh(group, new THREE.BoxGeometry(w * 1.0, 0.11, 0.7), 0, 0.18 + cellH + 0.055, -d * 0.38, m.roofMat, edgeMat, track, 26, ud);
  addEdgeMesh(group, new THREE.BoxGeometry(w * 0.86, 0.14, 0.42), 0, 0.18 + cellH + 0.16, -d * 0.38, m.roofMat, edgeMat, track, 26, ud);

  for (const sx of [-1, 1]) {
    addEdgeMesh(group, new THREE.BoxGeometry(0.58, cellH, d * 0.68), sx * w * 0.38, 0.18 + cellH * 0.5, 0.06, m.pillarMat, edgeMat, track, 26, ud);
    addEdgeMesh(group, new THREE.BoxGeometry(0.68, 0.1, d * 0.74), sx * w * 0.38, 0.18 + cellH + 0.05, 0.06, m.roofMat, edgeMat, track, 26, ud);
    // Warm lit study arches inside wings
    addEdgeMesh(group, new THREE.BoxGeometry(0.06, cellH * 0.44, d * 0.48), sx * (w * 0.38 - sx * 0.28), 0.18 + cellH * 0.45, 0.06, baseMats.warmWindowMat, edgeMat, track, 45, ud, true);
  }

  // Front entry gate pavilions framing courtyard archway
  addEdgeMesh(group, new THREE.BoxGeometry(w * 0.32, cellH * 0.86, 0.46), -w * 0.3, 0.18 + cellH * 0.43, d * 0.4, m.jaliMat, edgeMat, track, 26, ud);
  addEdgeMesh(group, new THREE.BoxGeometry(w * 0.32, cellH * 0.86, 0.46), w * 0.3, 0.18 + cellH * 0.43, d * 0.4, m.jaliMat, edgeMat, track, 26, ud);
  // Front Torana beam lintel connecting ashram gate piers
  addEdgeMesh(group, new THREE.BoxGeometry(w * 0.36, 0.12, 0.24), 0, 0.18 + cellH * 0.8, d * 0.4, m.honeyMat, edgeMat, track, 28, ud);

  // Central octagonal teaching & yajnashala pavilion with warm sacred hearth light
  const pavH = h * 0.7;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addCarvedColumn(group, sx * 0.4, 0.2, sz * 0.4, pavH, 0.044, baseMats.timber, m.ivoryMat, edgeMat, track, ud);
    }
  }
  addEdgeMesh(group, new THREE.OctahedronGeometry(0.09, 0), 0, 0.34, 0, baseMats.sanctumGlow, edgeMat, track, 45, ud, true);
  const pavRoof = new THREE.ConeGeometry(0.78, 0.52, 8);
  addEdgeMesh(group, pavRoof, 0, 0.2 + pavH + 0.26, 0, m.roofMat, m.accentEdgeMat, track, 36, ud, true);
  addEdgeMesh(group, new THREE.SphereGeometry(0.065, 8, 6), 0, 0.2 + pavH + 0.54, 0, baseMats.gold, edgeMat, track, 45, ud, true);

  return {
    group,
    anchorY: 0.2 + pavH + 0.78,
    flags: [],
    hoverMaterials: m.hoverMaterials,
  };
}
