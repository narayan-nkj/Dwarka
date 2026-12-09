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
 * Builds Haat (Vibrant Ancient Dwarka Marketplace):
 * - Molded limestone arcade hall with carved timber/sandstone colonnades & terracotta tiled gable/tiered roof
 * - Rich two-row artisan & textile bazaar stalls (indigo, crimson-terracotta, saffron & woven cotton canopies)
 * - Stacked clay pottery amphorae, grain sacks & a parked two-wheeled wooden merchant cart
 */
export function buildHaatMarket(
  bldg: DwarkaBuildingSpec,
  baseMats: DwarkaMaterials,
  track: TrackFn
): ArchetypeBuildResult {
  const group = new THREE.Group();
  const m = createLandmarkMaterialSet(bldg, baseMats, track);
  const edgeMat = baseMats.edgeMat;
  const ud = { buildingId: bldg.id };

  const w = bldg.width;
  const d = bldg.depth;
  const h = bldg.height;

  addContactShadow(group, 0, 0.015, 0, w + 0.9, d + 1.0, baseMats.contactShadowMat, track);

  // Raised carved ivory limestone arcade hall platform
  addEdgeMesh(group, new THREE.BoxGeometry(w, 0.18, d * 0.56), 0, 0.09, -d * 0.18, m.ivoryMat, edgeMat, track, 26, ud);

  const bayCount = 6;
  const hallH = h * 0.6;
  for (let i = 0; i <= bayCount; i++) {
    const px = -w * 0.45 + (i / bayCount) * (w * 0.9);
    for (const pz of [-d * 0.38, 0.02]) {
      addCarvedColumn(group, px, 0.18, pz, hallH, 0.052, baseMats.timber, m.ivoryMat, edgeMat, track, ud);
    }
  }
  // Glowing warm oil-lantern interior beam + overhanging terracotta tiled roof + gold crest
  addEdgeMesh(group, new THREE.BoxGeometry(w * 0.72, 0.12, 0.14), 0, 0.18 + hallH * 0.72, -d * 0.18, baseMats.warmWindowMat, edgeMat, track, 45, ud, true);
  addEdgeMesh(group, new THREE.BoxGeometry(w + 0.22, 0.13, d * 0.62), 0, 0.18 + hallH + 0.065, -d * 0.18, m.ivoryMat, m.accentEdgeMat, track, 26, ud);
  addEdgeMesh(group, new THREE.BoxGeometry(w * 0.9, 0.22, d * 0.42), 0, 0.18 + hallH + 0.23, -d * 0.18, m.roofMat, m.accentEdgeMat, track, 26, ud);

  // Indigo textile canopy accent + ceramic / grain stalls across two bazaar lanes
  const indigoMat = track(new THREE.MeshLambertMaterial({ color: 0x2c4f6e }));
  const stallPerRow = 4;
  for (let row = 0; row < 2; row++) {
    const sz = row === 0 ? d * 0.24 : d * 0.48;
    for (let col = 0; col < stallPerRow; col++) {
      const sx = -w * 0.38 + (col / (stallPerRow - 1)) * (w * 0.76);
      const canopyPalette = [baseMats.saffron, baseMats.cloth, m.roofMat, indigoMat];
      const clothMat = canopyPalette[(row * 2 + col) % canopyPalette.length];

      addEdgeMesh(group, new THREE.BoxGeometry(0.4, 0.17, 0.3), sx, 0.085, sz, baseMats.timber, edgeMat, track, 28, ud);
      addEdgeMesh(group, new THREE.CylinderGeometry(0.016, 0.02, 0.3, 4), sx - 0.15, 0.23, sz, baseMats.timber, edgeMat, track, 45, ud, true);
      addEdgeMesh(group, new THREE.CylinderGeometry(0.016, 0.02, 0.3, 4), sx + 0.15, 0.23, sz, baseMats.timber, edgeMat, track, 45, ud, true);
      const awningGeo = new THREE.ConeGeometry(0.3, 0.26, 4);
      awningGeo.rotateY(Math.PI / 4);
      addEdgeMesh(group, awningGeo, sx, 0.44, sz, clothMat, edgeMat, track, 28, ud);
      // Clay pottery vessels & grain basket on stall counter
      addEdgeMesh(group, new THREE.SphereGeometry(0.06, 6, 5), sx + 0.09, 0.22, sz + 0.05, m.roofMat, edgeMat, track, 45, ud, true);
      addEdgeMesh(group, new THREE.CylinderGeometry(0.06, 0.04, 0.09, 6), sx - 0.08, 0.21, sz - 0.04, m.honeyMat, edgeMat, track, 45, ud, true);
    }
  }

  // Parked two-wheeled wooden merchant supply cart at bazaar end
  addEdgeMesh(group, new THREE.BoxGeometry(0.34, 0.14, 0.22), w * 0.54, 0.16, d * 0.32, baseMats.timber, edgeMat, track, 28, ud);
  addEdgeMesh(group, new THREE.CylinderGeometry(0.11, 0.11, 0.04, 8), w * 0.54, 0.11, d * 0.2, baseMats.timber, edgeMat, track, 36, ud, true);
  addEdgeMesh(group, new THREE.CylinderGeometry(0.11, 0.11, 0.04, 8), w * 0.54, 0.11, d * 0.44, baseMats.timber, edgeMat, track, 36, ud, true);

  return {
    group,
    anchorY: 0.18 + hallH + 0.58,
    flags: [],
    hoverMaterials: m.hoverMaterials,
  };
}
