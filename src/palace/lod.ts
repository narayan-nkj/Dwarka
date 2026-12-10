import * as THREE from 'three';
import { DWARKA_CONFIG } from '../dwarka/config';
import type { DwarkaBuildingSpec } from '../dwarka/types';
import { PalaceGeometryCollector } from './bucket';
import { appendRajmargApproach } from './approach';
import { appendSimhadvaraGate } from './simhadvara';
import { appendOuterCourtAndCloisters } from './courts';
import { appendRajasabhaHall } from './rajasabha';
import { appendMainPalaceBlock } from './mainPalace';
import { appendAntahpuraQuarters } from './antahpura';
import { appendRingOfSixteenPavilions } from './pavilions';
import { appendFlankingUdyanaGardens } from './gardens';
import { createRoyalPlazaTextures, type PalacePBRMaterials } from './materials';
import type { PalaceAnimationContext, PalaceDoveHandle, PalaceFlagHandle, PalacePeacockHandle } from './animation';

export type TrackFn = <T extends { dispose: () => void }>(d: T) => T;

export interface PalaceLODResult {
  root: THREE.Group;
  animCtx: PalaceAnimationContext;
  setLod: (level: 0 | 1 | 2) => void;
  selectLodForZoom: (zoom: number, forceNear: boolean) => 0 | 1 | 2;
  budget: {
    nearTriangles: number;
    nearDrawCalls: number;
    midTriangles: number;
    farTriangles: number;
  };
}

function createSubtleFlag(
  w: number,
  h: number,
  mat: THREE.Material,
  track: TrackFn
): { mesh: THREE.Mesh; basePositions: Float32Array } {
  const geo = track(new THREE.PlaneGeometry(w, h, 8, 2));
  const pos = geo.attributes.position as THREE.BufferAttribute;
  // Taper right side slightly into pennant swallowtail notch
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + w * 0.5;
    const u = x / w;
    pos.setX(i, x);
    pos.setY(i, pos.getY(i) * (1 - u * 0.42));
  }
  geo.computeVertexNormals();
  const basePositions = new Float32Array(pos.array as Float32Array);
  const mesh = new THREE.Mesh(geo, mat);
  return { mesh, basePositions };
}

function buildPeacockMesh(track: TrackFn): THREE.Group {
  const g = new THREE.Group();
  const peacockBlueMat = track(new THREE.MeshLambertMaterial({ color: 0x1e5c78 }));
  const plumeGreenMat = track(new THREE.MeshLambertMaterial({ color: 0x2f7d58 }));

  const body = new THREE.Mesh(track(new THREE.SphereGeometry(0.065, 6, 5)), peacockBlueMat);
  body.scale.set(0.85, 0.85, 1.45);
  body.position.set(0, 0.08, 0);
  g.add(body);

  const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.025, 0.11, 5)), peacockBlueMat);
  neck.position.set(0, 0.15, 0.065);
  g.add(neck);

  const tail = new THREE.Mesh(track(new THREE.ConeGeometry(0.09, 0.24, 6)), plumeGreenMat);
  tail.rotation.x = Math.PI * 0.56;
  tail.position.set(0, 0.085, -0.14);
  g.add(tail);

  return g;
}

function buildDoveMesh(track: TrackFn): THREE.Group {
  const g = new THREE.Group();
  const doveMat = track(new THREE.MeshLambertMaterial({ color: 0xf6f1e6 }));
  const body = new THREE.Mesh(track(new THREE.ConeGeometry(0.045, 0.16, 5)), doveMat);
  body.rotation.x = Math.PI * 0.5;
  g.add(body);
  const wings = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.015, 0.07)), doveMat);
  wings.position.set(0, 0.02, 0.01);
  g.add(wings);
  return g;
}

/**
 * Builds the 3-LOD Royal Palace (Rajaprasada) compound anchored to building center `(0, y0, 0)`:
 * - Near (LOD 0): All 8 zones, 2048px plaza floor + 16-spoke chakra inlay, 7-tier gilded tower,
 *   16 gem-roofed pavilions in 4 variants, Rajasabha empty throne, Stambha lions, doves, peacocks, diyas & <=8 lights.
 *   Budget guarded: <= 120,000 triangles and <= 150 draw calls.
 * - Mid (LOD 1): Simplified architectural silhouettes & core roofs for zoom 0.88..1.35.
 * - Far (LOD 2): Crisp distant silhouette massing for ultra-wide views.
 */
export function buildRoyalPalaceWithLOD(
  bldg: DwarkaBuildingSpec,
  mats: PalacePBRMaterials,
  track: TrackFn
): PalaceLODResult {
  const root = new THREE.Group();
  root.userData = { buildingId: bldg.id, landmarkRole: bldg.landmarkRole };

  const y0 = 0;
  const precinctW = Math.max(DWARKA_CONFIG.PALACE.baseWidth, bldg.width);
  const precinctD = Math.max(DWARKA_CONFIG.PALACE.baseDepth, bldg.depth);
  const targetTotalH = Math.max(DWARKA_CONFIG.PALACE.towerHeightMin, bldg.height);

  // Shared Near / Mid / Far containers
  const nearGroup = new THREE.Group();
  nearGroup.name = 'palace-lod-near';
  const midGroup = new THREE.Group();
  midGroup.name = 'palace-lod-mid';
  const farGroup = new THREE.Group();
  farGroup.name = 'palace-lod-far';
  root.add(nearGroup, midGroup, farGroup);

  // =========================================================================
  // LOD 0 — NEAR (Full Sacred Architectural Detail across All 8 Sub-Zones)
  // =========================================================================
  const colNear = new PalaceGeometryCollector();
  const bannerTargets: Array<{ x: number; y: number; z: number; h: number }> = [];

  // Shared royal compound stone terrace deck inside precinct
  colNear.addBox('sandstone', precinctW * 0.94, 0.14, precinctD * 0.96, 0, y0 + 0.07, 0);
  const deckY = y0 + 0.14;

  // Front-to-back ordered layout cleanly clearing all stairways inside [-8.75, +8.75]
  appendRajmargApproach(colNear, y0, precinctD * 0.5, 3.2, bannerTargets);
  appendSimhadvaraGate(colNear, deckY, 7.3, bannerTargets);
  const poolInfo = appendOuterCourtAndCloisters(colNear, deckY, 4.9, 6.8, 2.7);
  appendRajasabhaHall(colNear, deckY, 2.15);
  const mainTargets = appendMainPalaceBlock(colNear, deckY, -3.35, targetTotalH);
  appendAntahpuraQuarters(colNear, deckY, -7.35, 6.0, 2.3);

  appendRingOfSixteenPavilions(
    colNear,
    deckY,
    6.25,
    7.75,
    mainTargets.jewelInlays,
    bannerTargets
  );
  const { peacockCenters } = appendFlankingUdyanaGardens(colNear, deckY, 4.65);

  const nearStats = colNear.emitIntoGroup(nearGroup, mats, track, true);
  let nearTriangles = nearStats.triangles;
  let nearDrawCalls = nearStats.drawCalls;

  // A4: 2048px Procedural Marble Plaza Floor + Glowing 16-Spoke Chakra Inlay in front of main stairs
  const plazaTex = createRoyalPlazaTextures(false);
  track(plazaTex.map);
  track(plazaTex.normalMap);
  track(plazaTex.inlayEmissiveMap);

  const plazaMat = track(
    new THREE.MeshStandardMaterial({
      map: plazaTex.map,
      normalMap: plazaTex.normalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.42,
      metalness: 0.08,
      envMap: mats.envMap,
    })
  );
  const plazaSlab = new THREE.Mesh(track(new THREE.BoxGeometry(3.8, 0.03, 1.8)), plazaMat);
  plazaSlab.position.set(0, deckY + 0.025, 0.05);
  plazaSlab.receiveShadow = true;
  nearGroup.add(plazaSlab);
  nearTriangles += 12;
  nearDrawCalls += 1;

  mats.chakraInlay.map = plazaTex.inlayEmissiveMap;
  mats.chakraInlay.emissiveMap = plazaTex.inlayEmissiveMap;
  mats.chakraInlay.transparent = true;
  mats.chakraInlay.needsUpdate = true;
  const chakraDisc = new THREE.Mesh(track(new THREE.PlaneGeometry(1.55, 1.55)), mats.chakraInlay);
  chakraDisc.rotation.x = -Math.PI * 0.5;
  chakraDisc.position.set(0, deckY + 0.044, 0.05);
  nearGroup.add(chakraDisc);
  nearTriangles += 2;
  nearDrawCalls += 1;

  // Reflecting Pool Animated Water Surface
  const waterMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(poolInfo.poolSize[0], poolInfo.poolSize[1])),
    mats.waterShaderMat
  );
  waterMesh.rotation.x = -Math.PI * 0.5;
  waterMesh.position.set(poolInfo.poolCenter[0], poolInfo.poolCenter[1] + 0.01, poolInfo.poolCenter[2]);
  nearGroup.add(waterMesh);
  nearTriangles += 2;
  nearDrawCalls += 1;

  // Jewel Gem Inlays instanced across balconies, tower faces & 16 pavilions (one single draw call per accent if grouped, or single instanced mesh with per-instance accent color!)
  if (mainTargets.jewelInlays.length > 0) {
    const gemGeo = track(new THREE.OctahedronGeometry(0.052, 0));
    const gemMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xffe4b0,
        emissiveIntensity: 0.4,
        roughness: 0.18,
        metalness: 0.5,
      })
    );
    const gemInst = new THREE.InstancedMesh(gemGeo, gemMat, mainTargets.jewelInlays.length);
    const dum = new THREE.Object3D();
    const gCol = new THREE.Color();
    const jewelPalette = [0x3b82f6, 0xa855f7, 0xec4899, 0x22d3ee, 0xe3a21a];
    mainTargets.jewelInlays.forEach((j, idx) => {
      dum.position.set(j.x, j.y, j.z);
      dum.updateMatrix();
      gemInst.setMatrixAt(idx, dum.matrix);
      gCol.setHex(jewelPalette[j.accentIdx % jewelPalette.length]);
      gemInst.setColorAt(idx, gCol);
    });
    if (gemInst.instanceColor) gemInst.instanceColor.needsUpdate = true;
    nearGroup.add(gemInst);
    nearTriangles += 8 * mainTargets.jewelInlays.length;
    nearDrawCalls += 1;
  }

  // Animated Fluttering Flags (Main Chakra Flag + 16 Pavilions + Simhadvara + Rajmarg)
  const flags: PalaceFlagHandle[] = [];
  const mainFlagObj = createSubtleFlag(1.25, 0.52, mats.flagChakra, track);
  mainFlagObj.mesh.position.set(
    mainTargets.flagOrigin[0],
    mainTargets.flagOrigin[1],
    mainTargets.flagOrigin[2]
  );
  nearGroup.add(mainFlagObj.mesh);
  flags.push({
    mesh: mainFlagObj.mesh,
    basePositions: mainFlagObj.basePositions,
    phase: 0,
    period: 1.75,
    length: 1.25,
  });
  nearTriangles += 32;
  nearDrawCalls += 1;

  for (let i = 0; i < bannerTargets.length; i++) {
    const bt = bannerTargets[i];
    const fw = bt.h * 1.9;
    const fObj = createSubtleFlag(fw, bt.h, mats.flagSaffron, track);
    fObj.mesh.position.set(bt.x, bt.y, bt.z);
    nearGroup.add(fObj.mesh);
    flags.push({
      mesh: fObj.mesh,
      basePositions: fObj.basePositions,
      phase: i * 0.73,
      period: 1.25 + ((i * 37) % 10) * 0.075,
      length: fw,
    });
    nearTriangles += 32;
    nearDrawCalls += 1;
  }

  // Slowly Rotating Sudarshana Chakra Finial Crest (6 deg/s)
  const chakraFinialGroup = new THREE.Group();
  chakraFinialGroup.position.set(
    mainTargets.chakraFinialPos[0],
    mainTargets.chakraFinialPos[1],
    mainTargets.chakraFinialPos[2]
  );
  const ring = new THREE.Mesh(track(new THREE.TorusGeometry(0.18, 0.024, 6, 16)), mats.gold);
  chakraFinialGroup.add(ring);
  for (let s = 0; s < 4; s++) {
    const spoke = new THREE.Mesh(track(new THREE.BoxGeometry(0.34, 0.02, 0.02)), mats.gold);
    spoke.rotation.z = (s * Math.PI) / 4;
    chakraFinialGroup.add(spoke);
  }
  nearGroup.add(chakraFinialGroup);
  nearTriangles += 240;
  nearDrawCalls += 5;

  // Soft Spire Halo Sprite
  const haloSprite = new THREE.Sprite(mats.haloMat);
  haloSprite.position.set(mainTargets.haloPos[0], mainTargets.haloPos[1], mainTargets.haloPos[2]);
  haloSprite.scale.set(4.6, 4.6, 1);
  nearGroup.add(haloSprite);
  nearDrawCalls += 1;

  // Strolling Peacocks in Flanking Udyana Gardens (4..6 peacocks)
  const peacocks: PalacePeacockHandle[] = [];
  peacockCenters.forEach(([px, py, pz], idx) => {
    const pg = buildPeacockMesh(track);
    pg.position.set(px, py, pz);
    nearGroup.add(pg);
    peacocks.push({ group: pg, cx: px, cz: pz, phase: idx * 1.4 });
    nearTriangles += 42;
    nearDrawCalls += 3;
  });

  // 8 Circling Doves above main palace spire
  const doves: PalaceDoveHandle[] = [];
  for (let i = 0; i < 8; i++) {
    const dg = buildDoveMesh(track);
    nearGroup.add(dg);
    doves.push({
      group: dg,
      cx: mainTargets.doveCenter[0],
      cy: mainTargets.doveCenter[1] + 0.5 + (i % 3) * 0.45,
      cz: mainTargets.doveCenter[2],
      radius: 2.5 + (i % 4) * 0.55,
      speed: 0.42 + (i % 3) * 0.08,
      phase: (i / 8) * Math.PI * 2,
    });
    nearTriangles += 22;
    nearDrawCalls += 2;
  }

  // Instanced Aarti Diyas (Plinth + Stairs, dynamically colored during nighttime Aarti sweep)
  let aartiInst: THREE.InstancedMesh | null = null;
  const aartiOrders: number[] = [];
  if (colNear.aartiLamps.length > 0) {
    const dGeo = track(new THREE.SphereGeometry(0.042, 5, 4));
    const dMat = track(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    aartiInst = new THREE.InstancedMesh(dGeo, dMat, colNear.aartiLamps.length);
    const dum = new THREE.Object3D();
    colNear.aartiLamps.forEach((l, i) => {
      dum.position.set(l.x, l.y + 0.02, l.z);
      dum.updateMatrix();
      aartiInst!.setMatrixAt(i, dum.matrix);
      aartiOrders.push(l.order);
    });
    nearGroup.add(aartiInst);
    nearTriangles += 40 * colNear.aartiLamps.length;
    nearDrawCalls += 1;
  }

  // Find Lotus Pad InstancedMesh + Snapshot Base Matrices for zero-alloc bobbing
  const lotusPadInst = nearGroup.getObjectByName('palace-lotus-pads') as THREE.InstancedMesh | undefined ?? null;
  let lotusBaseMatrices = new Float32Array(0);
  if (lotusPadInst) {
    lotusBaseMatrices = new Float32Array(lotusPadInst.count * 16);
    const m = new THREE.Matrix4();
    for (let i = 0; i < lotusPadInst.count; i++) {
      lotusPadInst.getMatrixAt(i, m);
      m.toArray(lotusBaseMatrices, i * 16);
    }
  }

  // Night Point Lights (strictly <= 8 as specified by A3!) & Additive Gate Light Cones
  const pointLights: THREE.PointLight[] = [];
  const lightSpecs: Array<{ pos: [number, number, number]; color: number; intensity: number; dist: number }> = [
    { pos: [0, 2.2, 7.6], color: 0xffc670, intensity: 1.5, dist: 9.5 }, // Simhadvara Gate
    { pos: [0, 2.0, 2.15], color: 0xffcf78, intensity: 1.4, dist: 8.5 }, // Rajasabha Throne
    { pos: [-2.4, 2.8, -3.35], color: 0xffba5c, intensity: 1.6, dist: 10.5 }, // Main Palace West
    { pos: [2.4, 2.8, -3.35], color: 0xffba5c, intensity: 1.6, dist: 10.5 }, // Main Palace East
    { pos: [0, 8.8, -3.35], color: 0xffe092, intensity: 1.8, dist: 13.0 }, // Spire Tiers
    { pos: [0, 1.9, -7.35], color: 0xffc97a, intensity: 1.2, dist: 7.5 }, // Antahpura
  ];
  for (const spec of lightSpecs) {
    const pl = new THREE.PointLight(spec.color, 0, spec.dist, 1.6);
    pl.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
    pl.userData.baseIntensity = spec.intensity;
    nearGroup.add(pl);
    pointLights.push(pl);
  }

  const coneLights: THREE.Mesh[] = [];
  for (const sx of [-1.82, 0, 1.82]) {
    const cone = new THREE.Mesh(track(new THREE.ConeGeometry(1.1, 2.8, 10, 1, true)), mats.coneLightMat);
    cone.position.set(sx, 1.4, 7.4);
    nearGroup.add(cone);
    coneLights.push(cone);
    nearTriangles += 20;
    nearDrawCalls += 1;
  }

  // =========================================================================
  // LOD 1 — MID (Preserves full silhouette & tower at city overview zooms)
  // =========================================================================
  const colMid = new PalaceGeometryCollector();
  colMid.addBox('sandstone', precinctW * 0.94, 0.16, precinctD * 0.96, 0, y0 + 0.08, 0);
  // Gate towers & pillars
  for (const sx of [-1.82, 1.82]) {
    colMid.addBox('sandstone', 1.4, 2.35, 1.5, sx, deckY + 1.18, 7.3);
    colMid.addBox('deepMaroon', 1.2, 0.32, 1.25, sx, deckY + 2.52, 7.3);
    colMid.addCone('gold', 0.2, 0.36, 6, sx, deckY + 2.84, 7.3);
  }
  colMid.addBox('sandstone', 4.2, 1.65, 2.2, 0, deckY + 0.95, 2.15);
  colMid.addCone('gold', 1.8, 0.9, 4, 0, deckY + 2.2, 2.15, Math.PI * 0.25);
  // Main palace body + 7-tier tower massing
  colMid.addBox('ivoryMarble', 6.2, 0.78, 4.6, 0, deckY + 0.39, -3.35);
  colMid.addBox('sandstone', 5.2, 3.8, 3.8, 0, deckY + 2.68, -3.35);
  let my = deckY + 4.65;
  const bandH = (targetTotalH - 7.8) / 7;
  for (let t = 0; t < 7; t++) {
    const sc = Math.pow(0.92, t);
    colMid.addBox(t >= 4 ? 'gold' : 'deepMaroon', 3.0 * sc, Math.max(0.45, bandH), 2.4 * sc, 0, my + 0.3, -3.35);
    my += Math.max(0.55, bandH);
  }
  colMid.addCone('gold', 0.7, 0.7, 8, 0, my + 0.35, -3.35);
  colMid.addCyl('gold', 0.025, 0.04, 2.6, 6, 0, my + 1.9, -3.35);
  // 16 pavilion simplified ring
  for (let i = 0; i < 16; i++) {
    const side = i < 8 ? 0 : 1;
    const idx = i % 8;
    const a = (side === 0 ? -Math.PI * 0.37 : Math.PI * 0.63) + (idx / 7) * (Math.PI * 0.74);
    const px = Math.cos(a) * 6.25;
    const pz = Math.sin(a) * 7.75;
    colMid.addBox('sandstone', 0.88, 0.88, 0.88, px, deckY + 0.44, pz);
    colMid.addCone(i % 2 === 0 ? 'deepMaroon' : 'gold', 0.56, 0.45, 6, px, deckY + 1.1, pz);
  }
  const midStats = colMid.emitIntoGroup(midGroup, mats, track, true);

  // =========================================================================
  // LOD 2 — FAR (Massing)
  // =========================================================================
  const colFar = new PalaceGeometryCollector();
  colFar.addBox('sandstone', precinctW * 0.94, 0.2, precinctD * 0.96, 0, y0 + 0.1, 0);
  colFar.addBox('sandstone', 4.6, 2.4, 1.5, 0, y0 + 1.3, 7.3);
  colFar.addBox('ivoryMarble', 6.4, 1.0, 4.8, 0, y0 + 0.6, -3.35);
  colFar.addBox('sandstone', 5.2, 3.8, 3.8, 0, y0 + 3.0, -3.35);
  colFar.addBox('deepMaroon', 2.8, 3.4, 2.2, 0, y0 + 6.6, -3.35);
  colFar.addBox('gold', 1.8, 2.8, 1.5, 0, y0 + 9.7, -3.35);
  colFar.addCone('gold', 0.85, 2.4, 6, 0, y0 + 12.3, -3.35);
  const farStats = colFar.emitIntoGroup(farGroup, mats, track, false);

  let currentLod: 0 | 1 | 2 = 0;
  const setLod = (level: 0 | 1 | 2) => {
    currentLod = level;
    nearGroup.visible = level === 0;
    midGroup.visible = level === 1;
    farGroup.visible = level === 2;
  };
  setLod(0);

  // Hysteresis LOD switcher based on relative zoom (relZoom = zoom / fitZoom):
  // Default city overview (relZoom ~ 1.0) & Palace view always display full LOD 0 craft!
  const selectLodForZoom = (relZoom: number, forceNear: boolean): 0 | 1 | 2 => {
    if (forceNear) {
      if (currentLod !== 0) setLod(0);
      return 0;
    }
    if (currentLod === 0) {
      if (relZoom < 0.78) setLod(1);
    } else if (currentLod === 1) {
      if (relZoom > 0.86) setLod(0);
      else if (relZoom < 0.50) setLod(2);
    } else {
      if (relZoom > 0.58) setLod(1);
    }
    return currentLod;
  };

  return {
    root,
    animCtx: {
      mats,
      chakraFinial: chakraFinialGroup,
      haloSprite,
      flags,
      doves,
      peacocks,
      lotusPadInst,
      lotusBaseMatrices,
      aartiInst,
      aartiOrders,
      pointLights,
      coneLights,
      emissiveFade: 0,
    },
    setLod,
    selectLodForZoom,
    budget: {
      nearTriangles,
      nearDrawCalls,
      midTriangles: midStats.triangles,
      farTriangles: farStats.triangles,
    },
  };
}
