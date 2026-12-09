import * as THREE from 'three';
import type { DwarkaBuildingSpec, DwarkaGhatSpec, DwarkaPropSpec } from '../types';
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
 * Builds distinct secondary temples, sacred architecture & harbour structures:
 * - granary (carved sandstone warehouse with timber arcade, loading ramps & amphorae)
 * - palace-wing (2-storey royal wing with jharokha bays & dual corner chhatris)
 * - hilltop-shrine (Shiva-inspired Phamsana stone temple on stepped jagati + Nandi mandapa pavilion)
 * - watchtower-bastion (battered octagonal tower with cantilevered guard gallery, battlements & banner)
 * - secondary-kunda (Vishnu-inspired Pushkarini stepped tank with corner chhatris & glowing altar)
 * - rest-house (Dharmashala travertine & timber travellers' court with fountain pool)
 */
export function buildCivicOrExtraArchetype(
  bldg: DwarkaBuildingSpec,
  baseMats: DwarkaMaterials,
  track: TrackFn
): ArchetypeBuildResult {
  const group = new THREE.Group();
  const m = createLandmarkMaterialSet(bldg, baseMats, track);
  const edgeMat = baseMats.edgeMat;
  const ud = { buildingId: bldg.id };
  const flags: FlagRef[] = [];

  const w = bldg.width;
  const d = bldg.depth;
  const h = bldg.height;

  addContactShadow(group, 0, 0.015, 0, w + 0.8, d + 0.8, baseMats.contactShadowMat, track);

  switch (bldg.archetype) {
    case 'granary': {
      addEdgeMesh(group, new THREE.BoxGeometry(w, 0.2, d), 0, 0.1, 0, m.ivoryMat, edgeMat, track, 26, ud);
      addEdgeMesh(group, new THREE.BoxGeometry(w * 0.88, h * 0.68, d * 0.8), 0, 0.2 + h * 0.34, 0, m.pillarMat, edgeMat, track, 26, ud);
      // Vaulted terracotta ridge roof + clerestory vents
      addEdgeMesh(group, new THREE.BoxGeometry(w * 0.96, 0.14, d * 0.88), 0, 0.2 + h * 0.72, 0, m.roofMat, edgeMat, track, 26, ud);
      addEdgeMesh(group, new THREE.BoxGeometry(w * 0.76, 0.16, d * 0.42), 0, 0.2 + h * 0.85, 0, m.roofMat, edgeMat, track, 26, ud);
      for (const sx of [-1, 1]) {
        const ramp = new THREE.BoxGeometry(0.68, 0.12, d * 0.45);
        ramp.rotateZ(sx * 0.28);
        addEdgeMesh(group, ramp, sx * (w * 0.56), 0.16, 0, m.ivoryMat, edgeMat, track, 28, ud);
      }
      return { group, anchorY: h + 0.38, flags, hoverMaterials: m.hoverMaterials };
    }

    case 'watchtower-bastion': {
      // Battered stone base + upper guard chamber + cantilevered timber-bracketed battlements
      addEdgeMesh(group, new THREE.CylinderGeometry(w * 0.36, w * 0.48, h * 0.56, 8), 0, h * 0.28, 0, m.honeyMat, edgeMat, track, 30, ud);
      addEdgeMesh(group, new THREE.CylinderGeometry(w * 0.34, w * 0.36, h * 0.28, 8), 0, h * 0.7, 0, m.wallMat, edgeMat, track, 30, ud);
      addEdgeMesh(group, new THREE.CylinderGeometry(w * 0.44, w * 0.4, 0.16, 8), 0, h * 0.85 + 0.08, 0, m.ivoryMat, m.accentEdgeMat, track, 28, ud);
      addEdgeMesh(group, new THREE.CylinderGeometry(0.28, 0.28, 0.12, 8), 0, h * 0.72, 0, baseMats.warmWindowMat, edgeMat, track, 45, ud, true);
      addEdgeMesh(group, new THREE.CylinderGeometry(0.022, 0.028, 0.58, 6), 0, h * 0.85 + 0.44, 0, baseMats.gold, m.accentEdgeMat, track, 45, ud, true);
      flags.push(createPennantFlag(group, 0.02, h * 0.85 + 0.7, 0, 0.52, 0.19, baseMats.saffron, m.accentEdgeMat, track, 0.9));
      return { group, anchorY: h + 0.88, flags, hoverMaterials: m.hoverMaterials };
    }

    case 'hilltop-shrine': {
      // Open pillared octagonal royal garden mandapa pavilion on a stepped terrace (no tall temple spire)
      for (let t = 0; t < 2; t++) {
        const sc = 1 - t * 0.14;
        addEdgeMesh(group, new THREE.BoxGeometry(w * sc, 0.2, d * sc), 0, 0.1 + t * 0.2, 0, t === 0 ? m.ivoryMat : m.honeyMat, edgeMat, track, 26, ud);
      }
      const pY = 0.4;
      const colH = h * 0.56;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        addCarvedColumn(group, Math.cos(a) * w * 0.3, pY, Math.sin(a) * d * 0.3, colH, 0.044, m.ivoryMat, m.honeyMat, edgeMat, track, ud);
      }
      addEdgeMesh(group, new THREE.CylinderGeometry(w * 0.38, w * 0.42, 0.12, 8), 0, pY + colH + 0.06, 0, m.ivoryMat, m.accentEdgeMat, track, 28, ud);
      addEdgeMesh(group, new THREE.CylinderGeometry(w * 0.2, w * 0.36, h * 0.24, 8), 0, pY + colH + 0.22, 0, m.roofMat, m.accentEdgeMat, track, 30, ud);
      addEdgeMesh(group, new THREE.SphereGeometry(0.08, 8, 6), 0, pY + colH + h * 0.24 + 0.15, 0, baseMats.gold, edgeMat, track, 45, ud, true);
      return { group, anchorY: pY + colH + h * 0.24 + 0.45, flags, hoverMaterials: m.hoverMaterials };
    }

    case 'palace-wing':
    case 'rest-house': {
      const isPalaceWing = bldg.archetype === 'palace-wing';
      addEdgeMesh(group, new THREE.BoxGeometry(w, 0.16, d), 0, 0.08, 0, m.ivoryMat, edgeMat, track, 26, ud);
      const wh = h * 0.68;
      addEdgeMesh(group, new THREE.BoxGeometry(w * 0.94, wh, 0.5), 0, 0.16 + wh * 0.5, -d * 0.34, m.pillarMat, edgeMat, track, 26, ud);
      addEdgeMesh(group, new THREE.BoxGeometry(0.48, wh, d * 0.64), -w * 0.35, 0.16 + wh * 0.5, 0.08, m.jaliMat, edgeMat, track, 26, ud);
      addEdgeMesh(group, new THREE.BoxGeometry(0.48, wh, d * 0.64), w * 0.35, 0.16 + wh * 0.5, 0.08, m.jaliMat, edgeMat, track, 26, ud);
      addEdgeMesh(group, new THREE.BoxGeometry(w * 0.72, wh * 0.32, 0.06), 0, 0.16 + wh * 0.55, -d * 0.34 + 0.26, baseMats.warmWindowMat, edgeMat, track, 45, ud, true);
      addEdgeMesh(group, new THREE.BoxGeometry(w * 0.98, 0.12, 0.58), 0, 0.16 + wh + 0.06, -d * 0.34, isPalaceWing ? m.ivoryMat : m.roofMat, m.accentEdgeMat, track, 26, ud);
      if (isPalaceWing) {
        // Dual roof chhatris
        for (const sx of [-0.65, 0.65]) {
          addCarvedColumn(group, sx, 0.16 + wh + 0.12, -d * 0.34, 0.38, 0.032, baseMats.timber, m.ivoryMat, edgeMat, track, ud);
          const dome = new THREE.ConeGeometry(0.24, 0.22, 8);
          addEdgeMesh(group, dome, sx, 0.16 + wh + 0.6, -d * 0.34, m.roofMat, edgeMat, track, 36, ud, true);
        }
      } else {
        // Central tranquil rest-house fountain pool
        const waterMat = track(new THREE.MeshLambertMaterial({ color: 0x2ba9a4 }));
        addEdgeMesh(group, new THREE.CylinderGeometry(0.32, 0.34, 0.06, 12), 0, 0.19, 0.16, waterMat, edgeMat, track, 45, ud, true);
      }
      return { group, anchorY: 0.16 + wh + 0.68, flags, hoverMaterials: m.hoverMaterials };
    }

    case 'secondary-kunda':
    default: {
      // Royal Pushkarini stepped bathing pool with open-pillared pavilion & lotus finial
      addEdgeMesh(group, new THREE.BoxGeometry(w, 0.18, d), 0, 0.09, 0, m.ivoryMat, m.accentEdgeMat, track, 26, ud);
      const waterMat = track(new THREE.MeshLambertMaterial({ color: 0x26b2ab }));
      addEdgeMesh(group, new THREE.BoxGeometry(w * 0.74, 0.05, d * 0.74), 0, 0.12, 0, waterMat, edgeMat, track, 45, ud, true);
      addEdgeMesh(group, new THREE.BoxGeometry(w * 0.38, 0.22, d * 0.38), 0, 0.2, 0, m.ivoryMat, edgeMat, track, 26, ud);
      for (const sx of [-0.26, 0.26]) {
        for (const sz of [-0.26, 0.26]) {
          addCarvedColumn(group, sx, 0.31, sz, 0.36, 0.032, m.ivoryMat, m.honeyMat, edgeMat, track, ud);
        }
      }
      addEdgeMesh(group, new THREE.BoxGeometry(w * 0.34, 0.08, d * 0.34), 0, 0.7, 0, m.roofMat, m.accentEdgeMat, track, 28, ud);
      addEdgeMesh(group, new THREE.SphereGeometry(0.055, 6, 5), 0, 0.8, 0, baseMats.gold, edgeMat, track, 45, ud, true);
      return { group, anchorY: 0.98, flags, hoverMaterials: m.hoverMaterials };
    }
  }
}

/**
 * Builds stepped coastal Ghats with flanking balustrades descending cleanly beneath waterY into turquoise shallows.
 */
export function buildCoastalGhats(
  scene: THREE.Scene,
  ghats: DwarkaGhatSpec[],
  waterY: number,
  mats: DwarkaMaterials,
  track: TrackFn
): void {
  const targetBottomY = waterY - 0.34;
  for (const gh of ghats) {
    const g = new THREE.Group();
    g.position.set(gh.x, 0, gh.z);
    g.rotation.y = gh.rotationY;
    const stepCount = Math.max(gh.steps, 6);
    const totalDrop = Math.max(1.8, -targetBottomY);
    const dy = totalDrop / stepCount;
    const dz = Math.max(0.32, (gh.depth + 0.5) / stepCount);

    for (const sx of [-1, 1]) {
      const balH = totalDrop * 0.72;
      addEdgeMesh(
        g,
        new THREE.BoxGeometry(0.26, balH, gh.depth + 0.75),
        sx * (gh.width * 0.5 + 0.13),
        -balH * 0.38,
        gh.depth * 0.38,
        mats.ivoryStone,
        mats.edgeMat,
        track,
        28
      );
      addEdgeMesh(
        g,
        new THREE.CylinderGeometry(0.05, 0.06, 0.34, 6),
        sx * (gh.width * 0.5 + 0.13),
        0.18,
        -0.1,
        mats.honeyStone,
        mats.edgeMat,
        track,
        38,
        undefined,
        true
      );
    }
    for (let s = 0; s < stepCount; s++) {
      const stepY = -dy * (s + 0.5);
      const stepZ = s * dz;
      addEdgeMesh(
        g,
        new THREE.BoxGeometry(gh.width, dy + 0.08, dz + 0.12),
        0,
        stepY,
        stepZ,
        s % 2 === 0 ? mats.ivoryStone : mats.honeyStone,
        mats.edgeMat,
        track,
        28
      );
    }
    scene.add(g);
  }
}

/**
 * Builds instanced & detailed Dwarka public, ritual, and artisan props:
 * - Stone Wells with timber cross-beams & bucket pulley frame
 * - Carved Lotus Ponds with blooming pink lotuses & emerald pads
 * - Sacred Tulsi shrines (vrindavan)
 * - Carved Deepastambha Avenue Lamp Pillars
 * - Goshala yard
 */
export function buildDwarkaProps(
  scene: THREE.Scene,
  props: DwarkaPropSpec[],
  mats: DwarkaMaterials,
  track: TrackFn
): void {
  const wells = props.filter((p) => p.kind === 'well');
  const ponds = props.filter((p) => p.kind === 'lotus-pond');
  const tulsis = props.filter((p) => p.kind === 'tulsi-planter');
  const lampPillars = props.filter((p) => p.kind === 'lamp-pillar');
  const goshalas = props.filter((p) => p.kind === 'goshala');

  const dummy = new THREE.Object3D();

  // Wells (circular stone parapet + turquoise water + timber beam cross-frame + small bench beside well)
  if (wells.length > 0) {
    const wellGeo = track(new THREE.CylinderGeometry(0.44, 0.48, 0.26, 14, 1, true));
    const waterDiscGeo = track(new THREE.CircleGeometry(0.42, 14));
    waterDiscGeo.rotateX(-Math.PI / 2);
    const postGeo = track(new THREE.BoxGeometry(0.05, 0.42, 0.05));
    const beamGeo = track(new THREE.BoxGeometry(0.96, 0.05, 0.06));
    const benchGeo = track(new THREE.BoxGeometry(0.56, 0.12, 0.22));
    const waterMat = track(new THREE.MeshLambertMaterial({ color: 0x26aba6 }));
    const wellEdge = track(new THREE.EdgesGeometry(wellGeo, 28));
    wells.forEach((w) => {
      const yBase = w.y ?? 0;
      const mesh = new THREE.Mesh(wellGeo, mats.ivoryStone);
      mesh.position.set(w.x, yBase + 0.13, w.z);
      mesh.scale.setScalar(w.scale);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.add(new THREE.LineSegments(wellEdge, mats.edgeMat));
      scene.add(mesh);

      const water = new THREE.Mesh(waterDiscGeo, waterMat);
      water.position.set(w.x, yBase + 0.15, w.z);
      water.scale.setScalar(w.scale);
      scene.add(water);

      for (const sx of [-0.42, 0.42]) {
        const post = new THREE.Mesh(postGeo, mats.timber);
        post.position.set(w.x + sx * w.scale, yBase + 0.24 * w.scale, w.z);
        post.scale.setScalar(w.scale);
        scene.add(post);
      }
      const beam = new THREE.Mesh(beamGeo, mats.timber);
      beam.position.set(w.x, yBase + 0.44 * w.scale, w.z);
      beam.rotation.y = w.rotationY;
      beam.scale.setScalar(w.scale);
      scene.add(beam);

      // Public stone bench beside the plaza well
      const bench = new THREE.Mesh(benchGeo, mats.parapet);
      bench.position.set(w.x + 0.72 * w.scale, yBase + 0.06, w.z + 0.1);
      bench.rotation.y = w.rotationY;
      bench.castShadow = true;
      scene.add(bench);
    });
  }

  // Lotus Ponds (sculpted stone rim + turquoise basin + green pads + pink blooming lotus buds)
  if (ponds.length > 0) {
    const basinWaterMat = track(new THREE.MeshLambertMaterial({ color: 0x26b0aa }));
    const padMat = track(new THREE.MeshLambertMaterial({ color: 0x457d3e }));
    const bloomMat = track(new THREE.MeshLambertMaterial({ color: 0xec959e }));
    for (const p of ponds) {
      const yBase = p.y ?? 0;
      const copingGeo = track(new THREE.CylinderGeometry(1.08 * p.scale, 1.12 * p.scale, 0.1, 20));
      const coping = new THREE.Mesh(copingGeo, mats.ivoryStone);
      coping.position.set(p.x, yBase + 0.05, p.z);
      coping.receiveShadow = true;
      scene.add(coping);

      const waterGeo = track(new THREE.CylinderGeometry(0.92 * p.scale, 0.92 * p.scale, 0.03, 20));
      const water = new THREE.Mesh(waterGeo, basinWaterMat);
      water.position.set(p.x, yBase + 0.09, p.z);
      scene.add(water);

      const padGeo = track(new THREE.CircleGeometry(0.15 * p.scale, 8));
      padGeo.rotateX(-Math.PI / 2);
      const bloomGeo = track(new THREE.ConeGeometry(0.055 * p.scale, 0.09 * p.scale, 5));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.3;
        const rad = (0.35 + (i % 2) * 0.22) * p.scale;
        const px = p.x + Math.cos(a) * rad;
        const pz = p.z + Math.sin(a) * rad;
        const pad = new THREE.Mesh(padGeo, padMat);
        pad.position.set(px, yBase + 0.11, pz);
        scene.add(pad);
        if (i % 2 === 0) {
          const bloom = new THREE.Mesh(bloomGeo, bloomMat);
          bloom.position.set(px, yBase + 0.15, pz);
          scene.add(bloom);
        }
      }
    }
  }

  // Instanced Sacred Tulsi Vrindavan planters
  if (tulsis.length > 0) {
    const baseGeo = track(new THREE.BoxGeometry(0.28, 0.08, 0.28));
    const tulsiGeo = track(new THREE.BoxGeometry(0.22, 0.22, 0.22));
    const basilGeo = track(new THREE.IcosahedronGeometry(0.14, 0));
    const basilMat = track(new THREE.MeshLambertMaterial({ color: 0x4b793c }));
    const bInst = new THREE.InstancedMesh(baseGeo, mats.ivoryStone, tulsis.length);
    const inst = new THREE.InstancedMesh(tulsiGeo, mats.roof, tulsis.length);
    const bushInst = new THREE.InstancedMesh(basilGeo, basilMat, tulsis.length);
    tulsis.forEach((t, idx) => {
      const yBase = t.y ?? 0;
      dummy.position.set(t.x, yBase + 0.04 * t.scale, t.z);
      dummy.scale.setScalar(t.scale);
      dummy.rotation.set(0, t.rotationY, 0);
      dummy.updateMatrix();
      bInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(t.x, yBase + 0.16 * t.scale, t.z);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(t.x, yBase + 0.31 * t.scale, t.z);
      dummy.updateMatrix();
      bushInst.setMatrixAt(idx, dummy.matrix);
    });
    scene.add(bInst, inst, bushInst);
  }

  // Instanced Avenue Lamp Pillars (carved sandstone pedestal + oil diya brass crown)
  if (lampPillars.length > 0) {
    const padGeo = track(new THREE.BoxGeometry(0.14, 0.08, 0.14));
    const shaftGeo = track(new THREE.CylinderGeometry(0.028, 0.046, 0.44, 6));
    const ringGeo = track(new THREE.CylinderGeometry(0.085, 0.055, 0.055, 8));
    const padInst = new THREE.InstancedMesh(padGeo, mats.ivoryStone, lampPillars.length);
    const shaftInst = new THREE.InstancedMesh(shaftGeo, mats.honeyStone, lampPillars.length);
    const ringInst = new THREE.InstancedMesh(ringGeo, mats.gold, lampPillars.length);
    lampPillars.forEach((lp, idx) => {
      const yBase = lp.y ?? 0;
      dummy.position.set(lp.x, yBase + 0.04, lp.z);
      dummy.scale.setScalar(1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      padInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(lp.x, yBase + 0.24, lp.z);
      dummy.updateMatrix();
      shaftInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(lp.x, yBase + 0.45, lp.z);
      dummy.updateMatrix();
      ringInst.setMatrixAt(idx, dummy.matrix);
    });
    scene.add(padInst, shaftInst, ringInst);
  }

  // Goshala cattle yard enclosure
  for (const g of goshalas) {
    const grp = new THREE.Group();
    grp.position.set(g.x, g.y ?? 0, g.z);
    grp.rotation.y = g.rotationY;
    const earthMat = track(new THREE.MeshLambertMaterial({ color: 0xb69c75 }));
    addEdgeMesh(grp, new THREE.BoxGeometry(2.2, 0.05, 1.8), 0, 0.025, 0, earthMat, mats.edgeMat, track, 30);
    addEdgeMesh(grp, new THREE.BoxGeometry(1.9, 0.38, 0.62), 0, 0.24, -0.52, mats.pillarTexMat, mats.edgeMat, track, 28);
    addEdgeMesh(grp, new THREE.BoxGeometry(2.04, 0.1, 0.76), 0, 0.47, -0.52, mats.roof, mats.edgeMat, track, 28);
    for (const fx of [-0.95, 0, 0.95]) {
      addEdgeMesh(grp, new THREE.BoxGeometry(0.06, 0.22, 0.06), fx, 0.14, 0.85, mats.timber, mats.edgeMat, track, 30);
    }
    scene.add(grp);
  }
}
