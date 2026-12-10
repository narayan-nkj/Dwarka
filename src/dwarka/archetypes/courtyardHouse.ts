import * as THREE from 'three';
import type { DwarkaBuildingSpec } from '../types';
import { type DwarkaMaterials, type TrackFn } from './shared';

interface BatchBoxItem {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  rotY: number;
}

function rotOff(ox: number, oz: number, rotY: number): [number, number] {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  return [ox * c + oz * s, -ox * s + oz * c];
}

/**
 * Instanced architectural builder for diverse ancient Dwarka residences & workshops:
 * - Artisan Workshops (timber front porch veranda + sloped terracotta shed roof + clay vessels)
 * - Merchant Courtyard Houses (U-wings, ivory plinths, timber jharokhas, warm lit windows)
 * - Pitched Clay-Tile Homes (sloped gabled terracotta roofs + external stone staircases)
 * - Noble Haveli Residences (3-storey multi-wing homes, front gate lintels, rooftop chhatris/tulsi)
 */
export function buildInstancedCourtyardHouses(
  scene: THREE.Scene,
  houses: DwarkaBuildingSpec[],
  mats: DwarkaMaterials,
  track: TrackFn
): void {
  if (houses.length === 0) return;

  const plinths: BatchBoxItem[] = [];
  const pillarWalls: BatchBoxItem[] = [];
  const honeyWalls: BatchBoxItem[] = [];
  const jaliWalls: BatchBoxItem[] = [];
  const parapets: BatchBoxItem[] = [];
  const terraRoofs: BatchBoxItem[] = [];
  const terraceCaps: BatchBoxItem[] = [];
  const shalaRoofs: BatchBoxItem[] = [];
  const pitchedRoofs: BatchBoxItem[] = [];
  const timberBeams: BatchBoxItem[] = [];
  const warmWindows: BatchBoxItem[] = [];
  const pots: Array<{ x: number; y: number; z: number }> = [];
  const shadows: BatchBoxItem[] = [];
  const shrines: Array<{ x: number; y: number; z: number; rotY: number }> = [];

  for (let i = 0; i < houses.length; i++) {
    const h = houses[i];
    const w = h.width;
    const d = h.depth;
    const bh = h.height * 1.12;
    const rot = h.rotationY;
    const yGround = h.y ?? 0;
    const plinthH = 0.1 + (h.variant === 2 ? 0.05 : 0);
    const base = yGround + plinthH;

    shadows.push({ x: h.x, y: yGround + 0.012, z: h.z, w: w * 1.28, h: 1, d: d * 1.28, rotY: rot });
    plinths.push({ x: h.x, y: yGround, z: h.z, w: w + 0.14, h: plinthH, d: d + 0.14, rotY: rot });

    const wingT = Math.max(0.32, w * 0.28);
    const backD = Math.max(0.38, d * 0.36);
    const isWorkshop = h.archetype === 'courtyard-house-a' && h.variant === 0;
    const isPitchedTile = i % 5 === 0; // Strictly <= 20% (<= 25% max cap) terracotta pitched roofs
    const isShalaRoof = !isPitchedTile && i % 6 === 2;
    const isHaveli = h.archetype === 'courtyard-house-c';

    // Back main hall wing (varies between colonnaded sandstone, honey-stone plaster, & jali)
    const [bx, bz] = rotOff(0, -d * 0.32, rot);
    if (i % 3 === 1) {
      honeyWalls.push({ x: h.x + bx, y: base, z: h.z + bz, w, h: bh, d: backD, rotY: rot });
    } else {
      pillarWalls.push({ x: h.x + bx, y: base, z: h.z + bz, w, h: bh, d: backD, rotY: rot });
    }

    // Warm glowing interior doorway / upper shuttered window pane on front face of back wing
    const [wxWin, wzWin] = rotOff(0, -d * 0.32 + backD * 0.51, rot);
    warmWindows.push({
      x: h.x + wxWin,
      y: base + bh * 0.26,
      z: h.z + wzWin,
      w: w * 0.32,
      h: bh * 0.42,
      d: 0.04,
      rotY: rot,
    });

    // Roof variation: max <=25% terracotta pitched roofs; majority are limestone flat terraces + parapets & Indian shala barrel vaults
    if (isPitchedTile) {
      pitchedRoofs.push({ x: h.x + bx, y: base + bh + 0.02, z: h.z + bz, w: w + 0.14, h: 0.22, d: backD + 0.14, rotY: rot });
    } else if (isShalaRoof) {
      terraceCaps.push({ x: h.x + bx, y: base + bh, z: h.z + bz, w: w + 0.14, h: 0.07, d: backD + 0.14, rotY: rot });
      shalaRoofs.push({ x: h.x + bx, y: base + bh + 0.07, z: h.z + bz, w: w * 0.88, h: 0.26, d: backD * 0.78, rotY: rot });
    } else {
      terraceCaps.push({ x: h.x + bx, y: base + bh, z: h.z + bz, w: w + 0.14, h: 0.08, d: backD + 0.14, rotY: rot });
      parapets.push({ x: h.x + bx, y: base + bh + 0.08, z: h.z + bz, w: w + 0.04, h: 0.075, d: backD + 0.04, rotY: rot });
    }

    if (isWorkshop) {
      // Shaded timber veranda posts + front clay pottery storage cluster
      for (const sx of [-1, 1]) {
        const [px, pz] = rotOff(sx * (w * 0.38), d * 0.22, rot);
        timberBeams.push({ x: h.x + px, y: base, z: h.z + pz, w: 0.07, h: bh * 0.85, d: 0.07, rotY: rot });
      }
      const [vx, vz] = rotOff(0, d * 0.08, rot);
      terraRoofs.push({ x: h.x + vx, y: base + bh * 0.82, z: h.z + vz, w: w * 0.9, h: 0.06, d: 0.42, rotY: rot });
      const [potX, potZ] = rotOff(w * 0.26, d * 0.34, rot);
      pots.push({ x: h.x + potX, y: base + 0.06, z: h.z + potZ });
      pots.push({ x: h.x + potX + 0.12, y: base + 0.05, z: h.z + potZ - 0.06 });
    } else {
      // Left & Right courtyard side wings (asymmetric stepped heights for organic skyline)
      for (const sx of [-1, 1]) {
        const [wx, wz] = rotOff(sx * (w * 0.5 - wingT * 0.5), d * 0.15, rot);
        const wingH = h.variant === 1 && sx > 0 ? bh * 0.78 : bh * 0.92;
        jaliWalls.push({ x: h.x + wx, y: base, z: h.z + wz, w: wingT, h: wingH, d: d * 0.64, rotY: rot });
        if (h.variant === 2 || isHaveli) {
          terraceCaps.push({ x: h.x + wx, y: base + wingH, z: h.z + wz, w: wingT + 0.1, h: 0.07, d: d * 0.68, rotY: rot });
        } else {
          parapets.push({ x: h.x + wx, y: base + wingH, z: h.z + wz, w: wingT + 0.04, h: 0.06, d: d * 0.64 + 0.04, rotY: rot });
        }
      }

      // External stone stairs in courtyard on 2-storey houses
      if (h.storeys >= 2) {
        const [stX, stZ] = rotOff(-w * 0.22, d * 0.04, rot);
        parapets.push({ x: h.x + stX, y: base, z: h.z + stZ, w: 0.18, h: bh * 0.34, d: 0.36, rotY: rot });
      }
    }

    // Front courtyard stone gate piers + carved door lintel on wealthy & haveli homes
    for (const sx of [-1, 1]) {
      const [fx, fz] = rotOff(sx * w * 0.34, d * 0.46, rot);
      parapets.push({ x: h.x + fx, y: base, z: h.z + fz, w: w * 0.3, h: 0.28, d: 0.14, rotY: rot });
    }
    if (isHaveli) {
      const [lx, lz] = rotOff(0, d * 0.46, rot);
      timberBeams.push({ x: h.x + lx, y: base + 0.28, z: h.z + lz, w: w * 0.74, h: 0.09, d: 0.16, rotY: rot });
    }

    // Corbelled Timber & Terracotta Jharokha Balcony on Types B & C
    if (h.hasJharokha) {
      const [jx, jz] = rotOff(0, -d * 0.11, rot);
      timberBeams.push({ x: h.x + jx, y: base + bh * 0.46, z: h.z + jz, w: w * 0.34, h: 0.07, d: 0.24, rotY: rot });
      warmWindows.push({ x: h.x + jx, y: base + bh * 0.54, z: h.z + jz, w: w * 0.28, h: 0.18, d: 0.18, rotY: rot });
      terraRoofs.push({ x: h.x + jx, y: base + bh * 0.72, z: h.z + jz, w: w * 0.4, h: 0.06, d: 0.3, rotY: rot });
    }

    if (h.hasRooftopShrine) {
      shrines.push({ x: h.x + bx, y: base + bh + 0.08, z: h.z + bz, rotY: rot });
    }
  }

  const unitBox = track(new THREE.BoxGeometry(1, 1, 1));
  const unitEdgeAttr = track(new THREE.EdgesGeometry(unitBox, 26)).attributes.position;
  const dummy = new THREE.Object3D();
  const v = new THREE.Vector3();
  const mergedLines: number[] = [];

  // Contact shadows under houses
  const shGeo = track(new THREE.PlaneGeometry(1, 1));
  shGeo.rotateX(-Math.PI / 2);
  const shInst = new THREE.InstancedMesh(shGeo, mats.contactShadowMat, shadows.length);
  shInst.frustumCulled = false;
  shadows.forEach((it, idx) => {
    dummy.position.set(it.x, it.y, it.z);
    dummy.scale.set(it.w, 1, it.d);
    dummy.rotation.set(0, it.rotY, 0);
    dummy.updateMatrix();
    shInst.setMatrixAt(idx, dummy.matrix);
  });
  scene.add(shInst);

  const emitBatch = (items: BatchBoxItem[], mat: THREE.Material, outline = true, warmJitter = false) => {
    if (items.length === 0) return;
    const inst = new THREE.InstancedMesh(unitBox, mat, items.length);
    inst.castShadow = true;
    inst.receiveShadow = true;
    const jCol = new THREE.Color();
    items.forEach((it, idx) => {
      dummy.position.set(it.x, it.y + it.h * 0.5, it.z);
      dummy.scale.set(it.w, it.h, it.d);
      dummy.rotation.set(0, it.rotY, 0);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
      if (warmJitter) {
        const j = 0.91 + ((idx * 37) % 19) * 0.0095;
        jCol.setRGB(Math.min(1, j), Math.min(1, j * 0.985), Math.min(1, j * 0.95));
        inst.setColorAt(idx, jCol);
      }
      if (outline) {
        for (let i = 0; i < unitEdgeAttr.count; i++) {
          v.fromBufferAttribute(unitEdgeAttr, i).applyMatrix4(dummy.matrix);
          mergedLines.push(v.x, v.y, v.z);
        }
      }
    });
    if (warmJitter && inst.instanceColor) inst.instanceColor.needsUpdate = true;
    scene.add(inst);
  };

  emitBatch(plinths, mats.ivoryStone, false);
  emitBatch(pillarWalls, mats.pillarTexMat, true, true);
  emitBatch(honeyWalls, mats.honeyStone, true, true);
  emitBatch(jaliWalls, mats.jaliTexMat, true, true);
  emitBatch(parapets, mats.parapet, false, true);
  emitBatch(terraceCaps, mats.ivoryStone, true, true);
  emitBatch(terraRoofs, mats.roof, true, true);
  emitBatch(timberBeams, mats.timber, false);
  emitBatch(warmWindows, mats.warmWindowMat, false);

  // Indian Barrel-Vaulted Shala Roofs
  if (shalaRoofs.length > 0) {
    const sGeo = track(new THREE.CylinderGeometry(0.48, 0.5, 1, 8, 1, false, 0, Math.PI));
    sGeo.rotateZ(Math.PI * 0.5);
    const sInst = new THREE.InstancedMesh(sGeo, mats.honeyStone, shalaRoofs.length);
    sInst.castShadow = true;
    sInst.receiveShadow = true;
    shalaRoofs.forEach((it, idx) => {
      dummy.position.set(it.x, it.y, it.z);
      dummy.scale.set(it.w, it.h, it.d);
      dummy.rotation.set(0, it.rotY, 0);
      dummy.updateMatrix();
      sInst.setMatrixAt(idx, dummy.matrix);
    });
    scene.add(sInst);
  }

  // Sloped 4-sided pitched terracotta khaprel roofs
  if (pitchedRoofs.length > 0) {
    const pGeo = track(new THREE.ConeGeometry(0.72, 1, 4));
    pGeo.rotateY(Math.PI / 4);
    const pInst = new THREE.InstancedMesh(pGeo, mats.roof, pitchedRoofs.length);
    pInst.castShadow = true;
    pInst.receiveShadow = true;
    pitchedRoofs.forEach((it, idx) => {
      dummy.position.set(it.x, it.y + it.h * 0.5, it.z);
      dummy.scale.set(it.w, it.h, it.d);
      dummy.rotation.set(0, it.rotY, 0);
      dummy.updateMatrix();
      pInst.setMatrixAt(idx, dummy.matrix);
    });
    scene.add(pInst);
  }

  // Artisan clay pottery amphorae outside workshops
  if (pots.length > 0) {
    const potGeo = track(new THREE.SphereGeometry(0.065, 6, 5));
    const potInst = new THREE.InstancedMesh(potGeo, mats.roof, pots.length);
    pots.forEach((pt, idx) => {
      dummy.position.set(pt.x, pt.y, pt.z);
      dummy.scale.set(1, 1.15, 1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      potInst.setMatrixAt(idx, dummy.matrix);
    });
    scene.add(potInst);
  }

  if (shrines.length > 0) {
    const pyrGeo = track(new THREE.ConeGeometry(0.2, 0.3, 4));
    pyrGeo.rotateY(Math.PI / 4);
    const pyrInst = new THREE.InstancedMesh(pyrGeo, mats.roof, shrines.length);
    const finGeo = track(new THREE.SphereGeometry(0.045, 6, 5));
    const finInst = new THREE.InstancedMesh(finGeo, mats.gold, shrines.length);
    shrines.forEach((sh, idx) => {
      dummy.position.set(sh.x, sh.y + 0.15, sh.z);
      dummy.scale.set(1, 1, 1);
      dummy.rotation.set(0, sh.rotY, 0);
      dummy.updateMatrix();
      pyrInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(sh.x, sh.y + 0.32, sh.z);
      dummy.updateMatrix();
      finInst.setMatrixAt(idx, dummy.matrix);
    });
    scene.add(pyrInst, finInst);
  }

  if (mergedLines.length > 0) {
    const lineGeo = track(new THREE.BufferGeometry());
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(mergedLines, 3));
    scene.add(new THREE.LineSegments(lineGeo, mats.edgeMat));
  }
}
