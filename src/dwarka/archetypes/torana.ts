import * as THREE from 'three';
import { addCarvedColumn, addEdgeMesh, type DwarkaMaterials, type TrackFn } from './shared';

/**
 * Builds an ornate carved Torana ceremonial archway (inspired by Modhera & Siddhpur Kirti-Toranas):
 * - Stepped ivory plinth pads & sculpted honey-sandstone shafts with bracket capitals
 * - Twin architrave beams & central ornamental arched/makara finial crest
 */
export function buildToranaGateway(
  x: number,
  z: number,
  rotationY: number,
  mats: DwarkaMaterials,
  track: TrackFn,
  yBase = 0
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, yBase, z);
  g.rotation.y = rotationY;

  const span = 0.88;
  const colH = 1.48;
  for (const sx of [-1, 1]) {
    addEdgeMesh(g, new THREE.BoxGeometry(0.32, 0.18, 0.32), sx * span, 0.09, 0, mats.ivoryStone, mats.edgeMat, track, 26);
    addCarvedColumn(g, sx * span, 0.18, 0, colH, 0.088, mats.honeyStone, mats.ivoryStone, mats.edgeMat, track);
    // Outward projecting makara bracket corbels
    addEdgeMesh(g, new THREE.BoxGeometry(0.24, 0.12, 0.16), sx * (span + 0.18), 0.18 + colH - 0.12, 0, mats.ivoryStone, mats.edgeMat, track, 28);
  }

  // Ornate architrave + curved festoon + sacred gold crown medallion
  addEdgeMesh(g, new THREE.BoxGeometry(span * 2.68, 0.16, 0.26), 0, 0.18 + colH + 0.08, 0, mats.honeyStone, mats.edgeMat, track, 26);
  addEdgeMesh(g, new THREE.BoxGeometry(span * 2.28, 0.12, 0.20), 0, 0.18 + colH + 0.22, 0, mats.ivoryStone, mats.edgeMat, track, 26);
  addEdgeMesh(g, new THREE.BoxGeometry(0.56, 0.14, 0.16), 0, 0.18 + colH + 0.34, 0, mats.roof, mats.edgeMat, track, 26);
  addEdgeMesh(g, new THREE.SphereGeometry(0.12, 10, 8), 0, 0.18 + colH + 0.48, 0, mats.gold, mats.edgeMat, track, 45, undefined, true);

  return g;
}
