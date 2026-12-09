import * as THREE from 'three';
import type { DwarkaBuildingSpec } from '../types';
import {
  addContactShadow,
  addEdgeMesh,
  createCarvedPlaqueTexture,
  createLandmarkMaterialSet,
  createPennantFlag,
  type ArchetypeBuildResult,
  type DwarkaMaterials,
  type FlagRef,
  type TrackFn,
} from './shared';

/**
 * Builds Monumental Dvara (Fortified Coastal Gatehouse & Main Sea Gate):
 * - Massive battered golden-sandstone bastion towers with cantilevered stone machicolations
 * - Pale ivory kangura battlements & upper guard gallery kiosks
 * - Studded carved teak doors + overhead Torana crest + warm lantern portal sconces
 * - Gold-trimmed inscribed stone plaques ("NARAYAN-NKJ" & "द्वारका") on Main Sea Gate
 */
export function buildDvaraGate(
  bldg: DwarkaBuildingSpec,
  baseMats: DwarkaMaterials,
  track: TrackFn,
  ownerLabel = 'NARAYAN-NKJ',
  isDark = true,
  showPlaque = true
): ArchetypeBuildResult {
  const group = new THREE.Group();
  const m = createLandmarkMaterialSet(bldg, baseMats, track);
  const edgeMat = baseMats.edgeMat;
  const ud = { buildingId: bldg.id };
  const flags: FlagRef[] = [];

  const w = bldg.width;
  const d = bldg.depth;
  const h = bldg.height;
  const towerW = w * 0.3;
  const spanX = w * 0.35;

  addContactShadow(group, 0, 0.015, 0, w + 1.0, d + 1.0, baseMats.contactShadowMat, track);

  for (const sx of [-1, 1]) {
    const tx = sx * spanX;
    // Battered sandstone foundation + main tower shaft + overhanging ivory gallery
    addEdgeMesh(group, new THREE.BoxGeometry(towerW + 0.24, 0.28, d + 0.24), tx, 0.14, 0, m.ivoryMat, edgeMat, track, 26, ud);
    addEdgeMesh(group, new THREE.BoxGeometry(towerW + 0.1, h * 0.36, d + 0.1), tx, 0.28 + h * 0.18, 0, m.honeyMat, edgeMat, track, 26, ud);
    addEdgeMesh(group, new THREE.BoxGeometry(towerW, h * 0.48, d), tx, 0.28 + h * 0.6, 0, m.wallMat, edgeMat, track, 26, ud);

    // Warm lit watch-slit window aperture per tower
    addEdgeMesh(group, new THREE.BoxGeometry(0.18, h * 0.22, d + 0.06), tx, 0.28 + h * 0.56, 0, baseMats.warmWindowMat, edgeMat, track, 45, ud, true);

    // Cantilevered parapet cornice + kangura crenellations
    const topY = 0.28 + h * 0.84;
    addEdgeMesh(group, new THREE.BoxGeometry(towerW + 0.22, 0.16, d + 0.22), tx, topY + 0.08, 0, m.ivoryMat, m.accentEdgeMat, track, 26, ud);
    for (const cx of [-towerW * 0.34, 0, towerW * 0.34]) {
      for (const cz of [-d * 0.4, d * 0.4]) {
        addEdgeMesh(group, new THREE.BoxGeometry(0.19, 0.24, 0.15), tx + cx, topY + 0.28, cz, m.parapetMat, edgeMat, track, 28, ud);
      }
    }

    // Gold pole & fluttering saffron royal pennant
    addEdgeMesh(group, new THREE.CylinderGeometry(0.022, 0.028, 0.72, 6), tx, topY + 0.52, 0, baseMats.gold, m.accentEdgeMat, track, 45, ud, true);
    flags.push(
      createPennantFlag(group, tx + 0.02, topY + 0.86, 0, 0.62, 0.22, baseMats.saffron, m.accentEdgeMat, track, sx > 0 ? 0.4 : 1.7)
    );
  }

  // Carved timber & iron-studded double doors + flanking glowing gate sconce lanterns
  const doorMat = track(new THREE.MeshLambertMaterial({ color: 0x3a2414 }));
  addEdgeMesh(group, new THREE.BoxGeometry(w * 0.44, h * 0.48, 0.16), 0, 0.22 + h * 0.24, -d * 0.16, doorMat, edgeMat, track, 28, ud);
  for (const sx of [-0.36, 0.36]) {
    addEdgeMesh(group, new THREE.OctahedronGeometry(0.075, 0), sx, 0.58, d * 0.36, baseMats.sanctumGlow, edgeMat, track, 45, ud, true);
  }

  // Carved gateway lintel gallery + stepped terracotta/sandstone Torana crest
  const lintelY = 0.28 + h * 0.58;
  addEdgeMesh(group, new THREE.BoxGeometry(w * 0.52, h * 0.22, d * 0.78), 0, lintelY, 0, m.ivoryMat, m.accentEdgeMat, track, 26, ud);
  addEdgeMesh(group, new THREE.BoxGeometry(w * 0.4, h * 0.18, d * 0.56), 0, lintelY + h * 0.18, 0, m.roofMat, edgeMat, track, 26, ud);
  addEdgeMesh(group, new THREE.SphereGeometry(0.08, 8, 6), 0, lintelY + h * 0.32, 0, baseMats.gold, edgeMat, track, 45, ud, true);

  // Carved stone name plaques mounted on the Main Sea Gate
  if (showPlaque) {
    const texMain = track(createCarvedPlaqueTexture(ownerLabel.toUpperCase(), isDark, false));
    const plaqueMat = track(new THREE.MeshBasicMaterial({ map: texMain }));
    const plaqueGeo = track(new THREE.BoxGeometry(1.62, 0.44, 0.08));
    const plaqueMesh = new THREE.Mesh(plaqueGeo, plaqueMat);
    plaqueMesh.position.set(0, lintelY + 0.02, d * 0.4 + 0.09);
    plaqueMesh.userData = ud;
    plaqueMesh.add(new THREE.LineSegments(track(new THREE.EdgesGeometry(plaqueGeo, 26)), edgeMat));
    group.add(plaqueMesh);

    const texDeva = track(createCarvedPlaqueTexture('द्वारका', isDark, true));
    const devaMat = track(new THREE.MeshBasicMaterial({ map: texDeva }));
    const devaGeo = track(new THREE.BoxGeometry(0.98, 0.29, 0.07));
    const devaMesh = new THREE.Mesh(devaGeo, devaMat);
    devaMesh.position.set(0, lintelY + h * 0.24, d * 0.28 + 0.08);
    devaMesh.userData = ud;
    devaMesh.add(new THREE.LineSegments(track(new THREE.EdgesGeometry(devaGeo, 26)), edgeMat));
    group.add(devaMesh);
  }

  return {
    group,
    anchorY: h + 1.15,
    flags,
    hoverMaterials: m.hoverMaterials,
  };
}
