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
 * Builds Deepastambha (Monumental Sacred Harbour Beacon Tower):
 * - Two-tier ivory & sandstone harbour platform
 * - 3 tapering carved stone stages with projecting stone diya lamp brackets & glowing oil flames
 * - Open 8-column lantern cupola crowning the breakwater with flickering flame & antique gold kalasha
 */
export function buildDeepastambha(
  bldg: DwarkaBuildingSpec,
  baseMats: DwarkaMaterials,
  track: TrackFn
): ArchetypeBuildResult {
  const group = new THREE.Group();
  const m = createLandmarkMaterialSet(bldg, baseMats, track);
  const edgeMat = baseMats.edgeMat;
  const ud = { buildingId: bldg.id };

  const h = Math.max(bldg.height, 4.2);
  const baseW = Math.min(bldg.width, 1.55);

  addContactShadow(group, 0, 0.015, 0, baseW + 0.8, baseW + 0.8, baseMats.contactShadowMat, track);

  // Two-stepped ivory & sandstone octagonal bastion pedestal
  addEdgeMesh(group, new THREE.CylinderGeometry(baseW * 0.72, baseW * 0.8, 0.24, 8), 0, 0.12, 0, m.ivoryMat, edgeMat, track, 28, ud);
  addEdgeMesh(group, new THREE.CylinderGeometry(baseW * 0.62, baseW * 0.68, 0.2, 8), 0, 0.34, 0, m.honeyMat, edgeMat, track, 28, ud);

  const yStart = 0.44;
  const stages = [
    { wBot: baseW * 0.94, wTop: baseW * 0.78, h: h * 0.32, y0: yStart },
    { wBot: baseW * 0.74, wTop: baseW * 0.62, h: h * 0.28, y0: yStart + h * 0.32 },
    { wBot: baseW * 0.58, wTop: baseW * 0.46, h: h * 0.22, y0: yStart + h * 0.6 },
  ];

  for (let i = 0; i < stages.length; i++) {
    const st = stages[i];
    const geo = new THREE.CylinderGeometry(st.wTop * 0.68, st.wBot * 0.68, st.h, 8);
    addEdgeMesh(group, geo, 0, st.y0 + st.h * 0.5, 0, i % 2 === 0 ? m.wallMat : m.honeyMat, edgeMat, track, 30, ud);
    addEdgeMesh(
      group,
      new THREE.CylinderGeometry(st.wTop * 0.78, st.wTop * 0.76, 0.1, 8),
      0,
      st.y0 + st.h + 0.05,
      0,
      i === 2 ? baseMats.gold : m.ivoryMat,
      i === 2 ? m.accentEdgeMat : edgeMat,
      track,
      28,
      ud
    );
    // Projecting stone diya brackets with glowing flame droplets around each tier
    const brOff = st.wTop * 0.72;
    for (let k = 0; k < 4; k++) {
      const ang = (k / 4) * Math.PI * 2 + i * 0.78;
      const bx = Math.cos(ang) * brOff;
      const bz = Math.sin(ang) * brOff;
      addEdgeMesh(group, new THREE.BoxGeometry(0.14, 0.06, 0.14), bx, st.y0 + st.h * 0.65, bz, m.roofMat, edgeMat, track, 28, ud);
      addEdgeMesh(group, new THREE.OctahedronGeometry(0.05, 0), bx, st.y0 + st.h * 0.65 + 0.06, bz, baseMats.sanctumGlow, edgeMat, track, 45, ud, true);
    }
  }

  const chY = yStart + h * 0.82 + 0.1;
  const chW = baseW * 0.48;
  const chH = 0.54;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addCarvedColumn(group, sx * chW * 0.4, chY, sz * chW * 0.4, chH, 0.036, baseMats.timber, m.ivoryMat, edgeMat, track, ud);
    }
  }

  const flameGeo = track(new THREE.OctahedronGeometry(0.19, 0));
  const flameMesh = new THREE.Mesh(flameGeo, baseMats.sanctumGlow);
  flameMesh.position.set(0, chY + chH * 0.5, 0);
  group.add(flameMesh);

  const capGeo = new THREE.ConeGeometry(chW * 0.82, 0.42, 8);
  addEdgeMesh(group, capGeo, 0, chY + chH + 0.21, 0, m.roofMat, m.accentEdgeMat, track, 36, ud, true);
  addEdgeMesh(group, new THREE.SphereGeometry(0.075, 8, 6), 0, chY + chH + 0.45, 0, baseMats.gold, edgeMat, track, 45, ud, true);

  return {
    group,
    anchorY: chY + chH + 0.62,
    flags: [],
    flameMesh,
    hoverMaterials: m.hoverMaterials,
  };
}
