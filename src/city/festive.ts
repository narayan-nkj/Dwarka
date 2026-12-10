import * as THREE from 'three';
import type { DwarkaAvenueSegment, DwarkaBuildingSpec } from '../dwarka/types';
import type { DwarkaMaterials, FlagRef, TrackFn } from '../dwarka/archetypes/shared';
import { createPennantFlag } from '../dwarka/archetypes/shared';

export interface FestiveLayerHandles {
  terraceDiyas: THREE.InstancedMesh | null;
}

/**
 * Adds sacred festive dressing across Dwarka's main boulevards & wards (Part B6):
 * - Catenary marigold garland swags (instanced orange/gold blossoms) across major avenue junctions
 * - Saffron banner poles framing principal approaches
 * - Warm terrace diya flame rows on larger Courtyard Houses that illuminate at night
 */
export function buildFestiveDressing(
  scene: THREE.Scene,
  avenues: DwarkaAvenueSegment[],
  buildings: DwarkaBuildingSpec[],
  mats: DwarkaMaterials,
  track: TrackFn,
  elevAt: (x: number, z: number) => number,
  flagsOut: FlagRef[]
): FestiveLayerHandles {
  const garlandDots: Array<{ x: number; y: number; z: number; isGold: boolean }> = [];
  const mainAvenues = avenues.filter((a) => a.isMainAxis).slice(0, 6);

  for (let i = 0; i < mainAvenues.length; i++) {
    const av = mainAvenues[i];
    const pts = av.curvePoints && av.curvePoints.length >= 2 ? av.curvePoints : [av.start, av.end];
    const mid = pts[Math.floor(pts.length * 0.5)];
    const prev = pts[Math.max(0, Math.floor(pts.length * 0.5) - 1)];
    const next = pts[Math.min(pts.length - 1, Math.floor(pts.length * 0.5) + 1)];
    const dx = next[0] - prev[0];
    const dz = next[1] - prev[1];
    const len = Math.max(0.1, Math.hypot(dx, dz));
    const nx = -dz / len;
    const nz = dx / len;
    const spanHalf = av.width * 0.56;
    const baseY = elevAt(mid[0], mid[1]);

    // Slender gold-timber banner poles on both street curbs supporting a marigold swag
    for (const side of [-1, 1]) {
      const px = mid[0] + nx * spanHalf * side;
      const pz = mid[1] + nz * spanHalf * side;
      const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.025, 0.032, 1.45, 5)), mats.timber);
      pole.position.set(px, baseY + 0.725, pz);
      scene.add(pole);
      flagsOut.push(
        createPennantFlag(scene, px, baseY + 1.42, pz, 0.3, 0.13, mats.saffron, mats.edgeMat, track, i + side * 0.4)
      );
    }
    const beads = 9;
    for (let b = 0; b < beads; b++) {
      const u = b / (beads - 1);
      const t = u * 2 - 1;
      const sag = (1 - t * t) * 0.22;
      garlandDots.push({
        x: mid[0] + nx * spanHalf * t,
        y: baseY + 1.28 - sag,
        z: mid[1] + nz * spanHalf * t,
        isGold: b % 3 === 0,
      });
    }
  }

  if (garlandDots.length > 0) {
    const gGeo = track(new THREE.SphereGeometry(0.045, 5, 4));
    const gMat = track(new THREE.MeshLambertMaterial({ color: 0xffffff }));
    const gInst = new THREE.InstancedMesh(gGeo, gMat, garlandDots.length);
    const dum = new THREE.Object3D();
    const col = new THREE.Color();
    garlandDots.forEach((d, idx) => {
      dum.position.set(d.x, d.y, d.z);
      dum.updateMatrix();
      gInst.setMatrixAt(idx, dum.matrix);
      col.setHex(d.isGold ? 0xf6c657 : 0xe8722c);
      gInst.setColorAt(idx, col);
    });
    if (gInst.instanceColor) gInst.instanceColor.needsUpdate = true;
    scene.add(gInst);
  }

  // Rows of subtle diyas atop wealthy 2- and 3-storey Courtyard Haveli rooftops
  const diyaSpots: Array<[number, number, number]> = [];
  let hCount = 0;
  for (const b of buildings) {
    if (b.archetype === 'courtyard-house-b' || b.archetype === 'courtyard-house-c') {
      hCount++;
      if (hCount % 3 !== 0 || diyaSpots.length >= 90) continue;
      const topY = (b.y ?? 0) + b.height * 1.12 + 0.16;
      diyaSpots.push([b.x - b.width * 0.24, topY, b.z]);
      diyaSpots.push([b.x + b.width * 0.24, topY, b.z]);
    }
  }

  let terraceDiyas: THREE.InstancedMesh | null = null;
  if (diyaSpots.length > 0) {
    const dGeo = track(new THREE.SphereGeometry(0.036, 5, 4));
    const dMat = track(new THREE.MeshBasicMaterial({ color: 0xffd77d }));
    terraceDiyas = new THREE.InstancedMesh(dGeo, dMat, diyaSpots.length);
    const dum = new THREE.Object3D();
    diyaSpots.forEach(([x, y, z], idx) => {
      dum.position.set(x, y, z);
      dum.updateMatrix();
      terraceDiyas!.setMatrixAt(idx, dum.matrix);
    });
    scene.add(terraceDiyas);
  }

  return { terraceDiyas };
}

export function updateFestiveDressing(h: FestiveLayerHandles, isNight: boolean): void {
  if (h.terraceDiyas) {
    h.terraceDiyas.visible = isNight;
  }
}
