import * as THREE from 'three';
import { DWARKA_CONFIG } from './config';
import type { DwarkaAmbientItem } from './types';
import { addEdgeMesh, type DwarkaMaterials, type TrackFn } from './archetypes/shared';

export interface AmbientAgent {
  item: DwarkaAmbientItem;
  group: THREE.Group;
  segLens: number[];
  totalLen: number;
}

/**
 * Builds tiny ancient Dwarka ambient line-glyphs (<=24 items, zero humans):
 * - Two-wheeled chariots (ratha) moving on avenue splines
 * - Cows near the goshala
 * - Elephants near the Royal Palace courtyard
 * - Peacocks in 2-4 garden spots
 */
export function buildDwarkaAmbientLife(
  scene: THREE.Scene,
  items: DwarkaAmbientItem[],
  mats: DwarkaMaterials,
  track: TrackFn,
  getElev: (x: number, z: number) => number = () => 0
): { group: THREE.Group; agents: AmbientAgent[] } {
  const root = new THREE.Group();
  const agents: AmbientAgent[] = [];

  if (!DWARKA_CONFIG.AMBIENT_LIFE.enabled) {
    return { group: root, agents };
  }

  const eleMat = track(new THREE.MeshLambertMaterial({ color: 0x736b63 }));
  const peacockMat = track(new THREE.MeshLambertMaterial({ color: 0x1e808a }));

  for (const item of items.slice(0, DWARKA_CONFIG.AMBIENT_LIFE.maxItems)) {
    const g = new THREE.Group();

    if (item.kind === 'chariot') {
      // Ceremonial driverless two-wheeled timber & gold chariot (ratha) drawn by a sculpted horse
      addEdgeMesh(g, new THREE.BoxGeometry(0.28, 0.16, 0.24), 0, 0.16, 0, mats.gold, mats.edgeMat, track, 28);
      addEdgeMesh(g, new THREE.CylinderGeometry(0.11, 0.11, 0.04, 10), 0, 0.11, -0.15, mats.timber, mats.edgeMat, track, 36, undefined, true);
      addEdgeMesh(g, new THREE.CylinderGeometry(0.11, 0.11, 0.04, 10), 0, 0.11, 0.15, mats.timber, mats.edgeMat, track, 36, undefined, true);
      addEdgeMesh(g, new THREE.BoxGeometry(0.26, 0.03, 0.03), 0.24, 0.13, 0, mats.timber, mats.edgeMat, track, 30);
      // Lead horse silhouette in front of shafts (zero driver / human figure)
      addEdgeMesh(g, new THREE.BoxGeometry(0.24, 0.12, 0.10), 0.42, 0.15, 0, mats.ivoryStone, mats.edgeMat, track, 30);
      addEdgeMesh(g, new THREE.BoxGeometry(0.08, 0.14, 0.08), 0.51, 0.24, 0, mats.ivoryStone, mats.edgeMat, track, 30);
    } else if (item.kind === 'elephant') {
      addEdgeMesh(g, new THREE.BoxGeometry(0.38, 0.24, 0.22), 0, 0.2, 0, eleMat, mats.edgeMat, track, 28);
      addEdgeMesh(g, new THREE.BoxGeometry(0.16, 0.1, 0.18), 0, 0.34, 0, mats.saffron, mats.edgeMat, track, 28);
      addEdgeMesh(g, new THREE.BoxGeometry(0.14, 0.14, 0.14), 0.22, 0.24, 0, eleMat, mats.edgeMat, track, 28);
      addEdgeMesh(g, new THREE.BoxGeometry(0.06, 0.16, 0.05), 0.29, 0.14, 0, eleMat, mats.edgeMat, track, 30);
    } else if (item.kind === 'cow') {
      addEdgeMesh(g, new THREE.BoxGeometry(0.22, 0.12, 0.11), 0, 0.12, 0, mats.parapet, mats.edgeMat, track, 28);
      addEdgeMesh(g, new THREE.BoxGeometry(0.08, 0.08, 0.08), 0.13, 0.15, 0, mats.wallPlain, mats.edgeMat, track, 28);
    } else {
      // Peacock in gardens
      addEdgeMesh(g, new THREE.BoxGeometry(0.12, 0.08, 0.06), 0, 0.08, 0, peacockMat, mats.edgeMat, track, 30);
      const fanGeo = new THREE.ConeGeometry(0.13, 0.19, 5);
      fanGeo.rotateZ(Math.PI * 0.42);
      addEdgeMesh(g, fanGeo, -0.1, 0.14, 0, peacockMat, mats.edgeMat, track, 30);
    }

    g.scale.setScalar(item.scale);
    const wp0 = item.waypoints[0] ?? [0, 0];
    g.position.set(wp0[0], getElev(wp0[0], wp0[1]) + 0.02, wp0[1]);
    root.add(g);

    const segLens: number[] = [];
    let totalLen = 0;
    if (item.waypoints.length >= 2) {
      for (let i = 0; i < item.waypoints.length; i++) {
        const a = item.waypoints[i];
        const b = item.waypoints[(i + 1) % item.waypoints.length];
        const sl = Math.hypot(b[0] - a[0], b[1] - a[1]);
        segLens.push(sl);
        totalLen += sl;
      }
    }

    agents.push({ item, group: g, segLens, totalLen });
  }

  scene.add(root);
  return { group: root, agents };
}

export function updateDwarkaAmbientLife(
  agents: AmbientAgent[],
  simTime: number,
  paused: boolean,
  reducedMotion: boolean,
  getElev: (x: number, z: number) => number = () => 0
): void {
  if (paused || reducedMotion || !DWARKA_CONFIG.AMBIENT_LIFE.enabled) return;

  for (const ag of agents) {
    if (ag.item.waypoints.length < 2 || ag.totalLen < 0.05) {
      ag.group.rotation.y = Math.sin(simTime * 0.9 + ag.item.phase * 6) * 0.35;
      continue;
    }
    const dist = (simTime * ag.item.speed + ag.item.phase * ag.totalLen) % ag.totalLen;
    let acc = 0;
    for (let i = 0; i < ag.item.waypoints.length; i++) {
      const seg = ag.segLens[i];
      if (dist <= acc + seg) {
        const t = (dist - acc) / Math.max(0.001, seg);
        const a = ag.item.waypoints[i];
        const b = ag.item.waypoints[(i + 1) % ag.item.waypoints.length];
        const px = a[0] + (b[0] - a[0]) * t;
        const pz = a[1] + (b[1] - a[1]) * t;
        ag.group.position.set(px, getElev(px, pz) + 0.02, pz);
        ag.group.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]);
        break;
      }
      acc += seg;
    }
  }
}
