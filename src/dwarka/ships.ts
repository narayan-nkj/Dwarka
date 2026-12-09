import * as THREE from 'three';
import type { DwarkaShipSpec } from './types';
import { addEdgeMesh, createPennantFlag, type DwarkaMaterials, type FlagRef, type TrackFn } from './archetypes/shared';

export interface DwarkaShipAgent {
  spec: DwarkaShipSpec;
  group: THREE.Group;
  curve: THREE.CatmullRomCurve3 | null;
  progress: number;
  wakeLine: THREE.LineSegments;
  wakeMat: THREE.LineBasicMaterial;
  flags: FlagRef[];
}

/**
 * Builds detailed ancient wooden vessels of coastal Dwarka:
 * 1. Merchant Kotia Ship: Planked timber hull, high curved stem prow, carved stern cabin pavilion
 *    with saffron awning, steering oar, stacked amphorae/cargo crates, billowing main & topsail
 *    woven cloth sails, saffron banners & warm bow lantern
 * 2. Fishing Hora Boat: Slender double-ended curved hull, lateen cloth sail & net baskets
 */
export function buildDwarkaShips(
  scene: THREE.Scene,
  ships: DwarkaShipSpec[],
  waterY: number,
  mats: DwarkaMaterials,
  track: TrackFn
): DwarkaShipAgent[] {
  const agents: DwarkaShipAgent[] = [];
  const tmpPt = new THREE.Vector3();
  const tmpNext = new THREE.Vector3();

  for (let i = 0; i < ships.length; i++) {
    const s = ships[i];
    const group = new THREE.Group();
    const flags: FlagRef[] = [];

    if (s.kind === 'merchant-vessel') {
      // Main planked timber hull + lower dark keel trim + upper gunwale rail
      addEdgeMesh(group, new THREE.BoxGeometry(1.9, 0.34, 0.78), 0, 0.17, 0, mats.timber, mats.edgeMat, track, 28);
      addEdgeMesh(group, new THREE.BoxGeometry(1.96, 0.08, 0.82), 0, 0.34, 0, mats.honeyStone, mats.edgeMat, track, 28);
      // Curved raised prow + gold bowsprit ornament
      const prow = new THREE.ConeGeometry(0.4, 0.68, 4);
      prow.rotateY(Math.PI / 4);
      prow.rotateZ(-Math.PI / 2);
      addEdgeMesh(group, prow, 1.24, 0.22, 0, mats.timber, mats.edgeMat, track, 28);
      addEdgeMesh(group, new THREE.SphereGeometry(0.06, 6, 5), 1.56, 0.25, 0, mats.gold, mats.edgeMat, track, 45, undefined, true);
      // Raised stern quarterdeck cabin with shaded terracotta/saffron awning & bow lantern
      addEdgeMesh(group, new THREE.BoxGeometry(0.62, 0.34, 0.68), -0.66, 0.48, 0, mats.ivoryStone, mats.edgeMat, track, 28);
      addEdgeMesh(group, new THREE.BoxGeometry(0.68, 0.09, 0.72), -0.66, 0.68, 0, mats.roof, mats.edgeMat, track, 28);
      addEdgeMesh(group, new THREE.OctahedronGeometry(0.06, 0), -0.96, 0.56, 0, mats.sanctumGlow, mats.edgeMat, track, 45, undefined, true);
      // Steering oar extending off stern
      const oar = new THREE.BoxGeometry(0.65, 0.04, 0.1);
      oar.rotateZ(0.42);
      addEdgeMesh(group, oar, -1.16, 0.14, 0.28, mats.timber, mats.edgeMat, track, 30);
      // Deck cargo crates & amphorae
      addEdgeMesh(group, new THREE.BoxGeometry(0.24, 0.18, 0.24), -0.16, 0.42, 0.14, mats.ivoryStone, mats.edgeMat, track, 30);
      addEdgeMesh(group, new THREE.SphereGeometry(0.08, 6, 5), -0.12, 0.4, -0.16, mats.roof, mats.edgeMat, track, 45, undefined, true);
      // Tall central timber mast + main yard & topsail yard + billowing unbleached linen sails + pennant
      addEdgeMesh(group, new THREE.CylinderGeometry(0.032, 0.048, 1.75, 6), 0.14, 1.12, 0, mats.timber, mats.edgeMat, track, 40, undefined, true);
      addEdgeMesh(group, new THREE.BoxGeometry(0.055, 0.055, 1.18), 0.16, 1.58, 0, mats.timber, mats.edgeMat, track, 30);
      addEdgeMesh(group, new THREE.BoxGeometry(0.05, 0.88, 1.08), 0.24, 1.14, 0, mats.cloth, mats.edgeMat, track, 28);
      flags.push(createPennantFlag(group, 0.14, 1.98, 0, 0.52, 0.17, mats.saffron, mats.edgeMat, track, i * 0.7));
    } else {
      // Coastal wooden fishing boat (curved plank hull, basket, lateen linen sail)
      addEdgeMesh(group, new THREE.BoxGeometry(1.04, 0.21, 0.42), 0, 0.105, 0, mats.timber, mats.edgeMat, track, 28);
      const prow = new THREE.ConeGeometry(0.21, 0.42, 4);
      prow.rotateY(Math.PI / 4);
      prow.rotateZ(-Math.PI / 2);
      addEdgeMesh(group, prow, 0.72, 0.12, 0, mats.timber, mats.edgeMat, track, 28);
      addEdgeMesh(group, new THREE.CylinderGeometry(0.022, 0.03, 0.94, 6), 0.06, 0.62, 0, mats.timber, mats.edgeMat, track, 40, undefined, true);
      const sailGeo = new THREE.ConeGeometry(0.34, 0.82, 3);
      sailGeo.scale(1, 1, 0.16);
      addEdgeMesh(group, sailGeo, -0.05, 0.66, 0, mats.cloth, mats.edgeMat, track, 28);
    }

    group.scale.setScalar(s.scale);

    let curve: THREE.CatmullRomCurve3 | null = null;
    if (!s.moored && s.routeWaypoints && s.routeWaypoints.length >= 3) {
      curve = new THREE.CatmullRomCurve3(
        s.routeWaypoints.map(([wx, wz]) => new THREE.Vector3(wx, waterY - 0.03, wz)),
        true
      );
      const prog = s.phase ?? 0;
      curve.getPointAt(prog, tmpPt);
      curve.getPointAt((prog + 0.01) % 1, tmpNext);
      group.position.copy(tmpPt);
      group.rotation.y = -Math.atan2(tmpNext.z - tmpPt.z, tmpNext.x - tmpPt.x);
    } else {
      group.position.set(s.x, waterY - 0.03, s.z);
      group.rotation.y = -s.heading;
    }

    scene.add(group);

    // Subtle seafoam wake behind sailing vessels
    const wakeGeo = track(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-0.95, 0.025, -0.15),
        new THREE.Vector3(-2.5, 0.025, -0.38),
        new THREE.Vector3(-0.95, 0.025, 0.15),
        new THREE.Vector3(-2.5, 0.025, 0.38),
      ])
    );
    const wakeMat = track(
      new THREE.LineBasicMaterial({
        color: 0xeef8f6,
        transparent: true,
        opacity: s.moored ? 0.0 : 0.38,
      })
    );
    const wakeLine = new THREE.LineSegments(wakeGeo, wakeMat);
    group.add(wakeLine);

    agents.push({
      spec: s,
      group,
      curve,
      progress: s.phase ?? 0,
      wakeLine,
      wakeMat,
      flags,
    });
  }

  return agents;
}

export function updateDwarkaShips(
  agents: DwarkaShipAgent[],
  dt: number,
  simTime: number,
  waterY: number,
  paused: boolean
): void {
  if (paused) return;
  const pt = new THREE.Vector3();
  const next = new THREE.Vector3();

  for (let i = 0; i < agents.length; i++) {
    const a = agents[i];
    const bob = Math.sin(simTime * 1.4 + i * 1.1) * 0.03;
    const roll = Math.sin(simTime * 1.1 + i * 0.8) * 0.025;

    if (!a.spec.moored && a.curve) {
      const len = Math.max(10, a.curve.getLength());
      const speed = a.spec.speed ?? 0.32;
      a.progress = (a.progress + (speed * dt) / len) % 1;
      a.curve.getPointAt(a.progress, pt);
      a.curve.getPointAt((a.progress + 0.008) % 1, next);
      a.group.position.set(pt.x, waterY - 0.03 + bob, pt.z);
      a.group.rotation.y = -Math.atan2(next.z - pt.z, next.x - pt.x);
      a.group.rotation.x = roll;
    } else {
      a.group.position.y = waterY - 0.03 + bob;
      a.group.rotation.x = roll * 0.8;
    }
  }
}
