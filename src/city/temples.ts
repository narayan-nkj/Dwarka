import * as THREE from 'three';
import type { WardTempleSpec } from '../dwarka/types';
import {
  addCarvedColumn,
  addContactShadow,
  addEdgeMesh,
  createPennantFlag,
  type DwarkaMaterials,
  type FlagRef,
  type TrackFn,
} from '../dwarka/archetypes/shared';

/**
 * Builds a ward-scale ancient Indian Nagara shrine + stepped miniature kunda tank
 * + stacked Deepastambha lamp tower (Part B3, scaled with city size k).
 */
export function buildWardTemplesAndTanks(
  scene: THREE.Scene,
  temples: WardTempleSpec[],
  mats: DwarkaMaterials,
  track: TrackFn,
  elevAt: (x: number, z: number) => number,
  flagsOut: FlagRef[]
): void {
  const waterMat = track(
    new THREE.MeshLambertMaterial({
      color: 0x1e8fa3,
      transparent: true,
      opacity: 0.9,
    })
  );

  for (const wt of temples) {
    const ty = elevAt(wt.x, wt.z);
    const grp = new THREE.Group();
    grp.position.set(wt.x, ty, wt.z);
    grp.rotation.y = wt.rotationY;

    addContactShadow(grp, 0, 0.015, 0, 2.2, 2.2, mats.contactShadowMat, track);

    // 2-tier jagati stone platform & front steps
    addEdgeMesh(grp, new THREE.BoxGeometry(1.72, 0.16, 1.84), 0, 0.08, 0, mats.ivoryStone, mats.edgeMat, track, 28);
    addEdgeMesh(grp, new THREE.BoxGeometry(1.36, 0.14, 1.48), 0, 0.23, 0, mats.honeyStone, mats.edgeMat, track, 28);
    addEdgeMesh(grp, new THREE.BoxGeometry(0.68, 0.14, 0.34), 0, 0.07, 1.0, mats.ivoryStone, mats.edgeMat, track, 28);

    const pTop = 0.3;
    // Open pillared Ardha-Mandapa porch (4 lotus-bell Stambha pillars) + pyramid roof
    for (const sx of [-0.36, 0.36]) {
      for (const sz of [0.22, 0.56]) {
        addCarvedColumn(grp, sx, pTop, sz, 0.72, 0.036, mats.ivoryStone, mats.gold, mats.edgeMat, track);
      }
    }
    addEdgeMesh(grp, new THREE.BoxGeometry(0.92, 0.09, 0.56), 0, pTop + 0.76, 0.39, mats.ivoryStone, mats.edgeMat, track, 30);
    const mandapaPyr = new THREE.ConeGeometry(0.54, 0.38, 4);
    mandapaPyr.rotateY(Math.PI / 4);
    addEdgeMesh(grp, mandapaPyr, 0, pTop + 0.99, 0.39, mats.roof, mats.edgeMat, track, 32);

    // Garbhagriha Sanctum + Glowing Carved Doorway + Convective Nagara Shikhara Tiers (4 bands + amalaka + kalasha + pennant)
    addEdgeMesh(grp, new THREE.BoxGeometry(0.86, 0.88, 0.86), 0, pTop + 0.44, -0.22, mats.shikharaMat, mats.edgeMat, track, 26);
    addEdgeMesh(grp, new THREE.BoxGeometry(0.28, 0.46, 0.06), 0, pTop + 0.34, 0.22, mats.sanctumGlow, mats.edgeMat, track, 45, undefined, true);

    const spireBase = pTop + 0.88;
    const bands = 4 + (wt.variant % 2);
    let cy = spireBase;
    for (let b = 0; b < bands; b++) {
      const t = b / bands;
      const bw = 0.82 * (1 - Math.pow(t, 1.25) * 0.62);
      const bh = 0.28;
      addEdgeMesh(grp, new THREE.BoxGeometry(bw, bh, bw), 0, cy + bh * 0.5, -0.22, mats.shikharaMat, mats.edgeMat, track, 28);
      // Corner bhumi-amalaka riblets
      if (b % 2 === 0) {
        for (const cx of [-1, 1]) {
          for (const cz of [-1, 1]) {
            addEdgeMesh(grp, new THREE.CylinderGeometry(0.055, 0.065, bh * 0.6, 6), cx * bw * 0.48, cy + bh * 0.5, -0.22 + cz * bw * 0.48, mats.gold, mats.edgeMat, track, 45, undefined, true);
          }
        }
      }
      cy += bh;
    }
    // Ribbed Amalaka disc + Kalasha finial + saffron pennant
    addEdgeMesh(grp, new THREE.CylinderGeometry(0.18, 0.2, 0.1, 12), 0, cy + 0.05, -0.22, mats.gold, mats.edgeMat, track, 36);
    addEdgeMesh(grp, new THREE.SphereGeometry(0.08, 8, 6), 0, cy + 0.18, -0.22, mats.gold, mats.edgeMat, track, 40);
    addEdgeMesh(grp, new THREE.CylinderGeometry(0.015, 0.02, 0.55, 6), 0, cy + 0.48, -0.22, mats.gold, mats.edgeMat, track, 45, undefined, true);
    flagsOut.push(
      createPennantFlag(grp, 0.015, cy + 0.72, -0.22, 0.22, 0.11, mats.saffron, mats.edgeMat, track, wt.x * 0.7 + wt.z)
    );

    scene.add(grp);

    // Paired Stepped Tank (Kunda) beside ward temple
    const ky = elevAt(wt.kundaX, wt.kundaZ);
    const kGrp = new THREE.Group();
    kGrp.position.set(wt.kundaX, ky, wt.kundaZ);
    kGrp.rotation.y = wt.rotationY;
    for (let s = 0; s < 3; s++) {
      const sz = 1.45 - s * 0.28;
      addEdgeMesh(kGrp, new THREE.BoxGeometry(sz, 0.09, sz), 0, 0.05 + s * 0.04, 0, mats.ivoryStone, mats.edgeMat, track, 30);
    }
    addEdgeMesh(kGrp, new THREE.BoxGeometry(0.76, 0.06, 0.76), 0, 0.145, 0, waterMat, mats.edgeMat, track, 45, undefined, true);
    scene.add(kGrp);

    // Paired Miniature Deepastambha Lamp Tower (stacked lamp rings)
    const ly = elevAt(wt.lampX, wt.lampZ);
    const lGrp = new THREE.Group();
    lGrp.position.set(wt.lampX, ly, wt.lampZ);
    addEdgeMesh(lGrp, new THREE.BoxGeometry(0.32, 0.14, 0.32), 0, 0.07, 0, mats.ivoryStone, mats.edgeMat, track, 30);
    addEdgeMesh(lGrp, new THREE.CylinderGeometry(0.055, 0.095, 1.05, 8), 0, 0.66, 0, mats.honeyStone, mats.edgeMat, track, 32);
    for (let r = 0; r < 3; r++) {
      const ry = 0.55 + r * 0.26;
      addEdgeMesh(lGrp, new THREE.CylinderGeometry(0.13 - r * 0.015, 0.11 - r * 0.015, 0.04, 8), 0, ry, 0, mats.gold, mats.edgeMat, track, 40);
    }
    addEdgeMesh(lGrp, new THREE.SphereGeometry(0.06, 6, 5), 0, 1.24, 0, mats.sanctumGlow, mats.edgeMat, track, 45, undefined, true);
    scene.add(lGrp);
  }
}
