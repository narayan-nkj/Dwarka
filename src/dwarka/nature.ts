import * as THREE from 'three';
import type { DwarkaTreeSpec } from '../dwarka/types';
import type { TrackFn } from './archetypes/shared';

export interface NatureMats {
  canopyMat: THREE.MeshLambertMaterial;
  altMat: THREE.MeshLambertMaterial;
  trunkMat: THREE.MeshLambertMaterial;
  edgeMat: THREE.LineBasicMaterial;
  contactShadowMat: THREE.MeshBasicMaterial;
}

/**
 * Builds lush multi-layered ancient Indian sacred flora & coastal vegetation:
 * - Banyan: wide gnarly trunk, hanging aerial roots, multi-lobe cascading canopy
 * - Peepal: spreading sunlit layered emerald & warm-olive crown
 * - Kadamba & Flowering Garden Trees: multi-cluster canopies dotted with golden/cream blossoms
 * - Coconut Palms: segmented curved leaning seaside trunks & radial arching frond blades
 * - Banana Clumps: broad fresh lime-green garden leaves
 */
export function buildDwarkaNature(
  scene: THREE.Scene,
  trees: DwarkaTreeSpec[],
  mats: NatureMats,
  track: TrackFn
): THREE.Group {
  const group = new THREE.Group();
  const kadambas = trees.filter((t) => t.kind === 'kadamba');
  const peepals = trees.filter((t) => t.kind === 'peepal');
  const banyans = trees.filter((t) => t.kind === 'banyan');
  const palms = trees.filter((t) => t.kind === 'coconut-palm');
  const bananas = trees.filter((t) => t.kind === 'banana-clump');

  const dummy = new THREE.Object3D();

  // Soft ground contact shadows beneath vegetation
  if (trees.length > 0) {
    const shGeo = track(new THREE.PlaneGeometry(1.05, 1.05));
    shGeo.rotateX(-Math.PI / 2);
    const shInst = new THREE.InstancedMesh(shGeo, mats.contactShadowMat, trees.length);
    trees.forEach((t, idx) => {
      dummy.position.set(t.x, (t.y ?? 0) + 0.014, t.z);
      dummy.scale.setScalar(t.scale * (t.kind === 'banyan' ? 1.68 : 1.05));
      dummy.rotation.set(0, idx * 0.4, 0);
      dummy.updateMatrix();
      shInst.setMatrixAt(idx, dummy.matrix);
    });
    scene.add(shInst);
  }

  // Sculpted timber trunks for sacred trees
  const trunked = [...kadambas, ...peepals, ...banyans];
  if (trunked.length > 0) {
    const trunkGeo = track(new THREE.CylinderGeometry(0.045, 0.078, 0.42, 7));
    const trunkInst = new THREE.InstancedMesh(trunkGeo, mats.trunkMat, trunked.length);
    trunkInst.castShadow = true;
    trunked.forEach((t, idx) => {
      dummy.position.set(t.x, (t.y ?? 0) + 0.21 * t.scale, t.z);
      dummy.scale.setScalar(t.scale * (t.kind === 'banyan' ? 1.25 : 1.0));
      dummy.rotation.set(0.04 * Math.sin(idx), idx * 0.7, 0.04 * Math.cos(idx));
      dummy.updateMatrix();
      trunkInst.setMatrixAt(idx, dummy.matrix);
    });
    scene.add(trunkInst);
  }

  // Banyan hanging aerial root prop trunks
  if (banyans.length > 0) {
    const aerialGeo = track(new THREE.CylinderGeometry(0.018, 0.024, 0.5, 5));
    const aerialInst = new THREE.InstancedMesh(aerialGeo, mats.trunkMat, banyans.length * 6);
    let cursor = 0;
    for (const b of banyans) {
      const yBase = b.y ?? 0;
      for (let r = 0; r < 6; r++) {
        const ang = (r / 6) * Math.PI * 2 + b.variant * 0.4;
        const rad = 0.28 * b.scale;
        dummy.position.set(
          b.x + Math.cos(ang) * rad,
          yBase + 0.25 * b.scale,
          b.z + Math.sin(ang) * rad
        );
        dummy.scale.setScalar(b.scale);
        dummy.rotation.set(0, ang, 0);
        dummy.updateMatrix();
        aerialInst.setMatrixAt(cursor++, dummy.matrix);
      }
    }
    scene.add(aerialInst);
  }

  const addOffsetLobeBatch = (
    items: DwarkaTreeSpec[],
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    yOff: number,
    offX: number,
    offZ: number,
    sx: number,
    sy: number,
    sz: number,
    rotX = 0,
    radialFan = 1
  ) => {
    if (items.length === 0) return;
    track(geo);
    const inst = new THREE.InstancedMesh(geo, mat, items.length * radialFan);
    inst.castShadow = true;
    inst.receiveShadow = true;
    let cursor = 0;
    items.forEach((t, idx) => {
      const yBase = t.y ?? 0;
      const yaw = idx * 1.15;
      const ox = (offX * Math.cos(yaw) - offZ * Math.sin(yaw)) * t.scale;
      const oz = (offX * Math.sin(yaw) + offZ * Math.cos(yaw)) * t.scale;
      for (let f = 0; f < radialFan; f++) {
        dummy.position.set(t.x + ox, yBase + yOff * t.scale, t.z + oz);
        dummy.scale.set(t.scale * sx, t.scale * sy, t.scale * sz);
        dummy.rotation.set(rotX, yaw + f * ((Math.PI * 2) / radialFan), 0);
        dummy.updateMatrix();
        inst.setMatrixAt(cursor++, dummy.matrix);
      }
    });
    group.add(inst);
  };

  // Kadamba / Flowering Neem: multi-lobe natural crown + pale gold blossom clusters
  const blossomMat = track(new THREE.MeshLambertMaterial({ color: 0xebd175 }));
  addOffsetLobeBatch(kadambas, new THREE.IcosahedronGeometry(0.32, 1), mats.canopyMat, 0.52, 0, 0, 1.08, 0.92, 1.08);
  addOffsetLobeBatch(kadambas, new THREE.IcosahedronGeometry(0.22, 1), mats.altMat, 0.58, 0.14, 0.08, 1.0, 0.85, 1.0);
  addOffsetLobeBatch(kadambas, new THREE.IcosahedronGeometry(0.18, 1), mats.canopyMat, 0.48, -0.14, -0.1, 0.95, 0.82, 0.95);
  addOffsetLobeBatch(kadambas, new THREE.IcosahedronGeometry(0.11, 0), blossomMat, 0.68, 0.06, -0.04, 1.0, 0.72, 1.0);

  // Peepal: asymmetric layered canopy clouds
  addOffsetLobeBatch(peepals, new THREE.DodecahedronGeometry(0.31, 1), mats.altMat, 0.52, 0, 0, 1.18, 0.9, 1.05);
  addOffsetLobeBatch(peepals, new THREE.DodecahedronGeometry(0.24, 1), mats.canopyMat, 0.68, 0.12, -0.08, 0.92, 0.88, 0.92);
  addOffsetLobeBatch(peepals, new THREE.DodecahedronGeometry(0.2, 1), mats.altMat, 0.5, -0.16, 0.1, 0.9, 0.8, 0.9);

  // Banyan: massive multi-cloud sacred umbrella canopy
  addOffsetLobeBatch(banyans, new THREE.IcosahedronGeometry(0.45, 1), mats.canopyMat, 0.58, 0, 0, 1.55, 0.72, 1.55);
  addOffsetLobeBatch(banyans, new THREE.IcosahedronGeometry(0.32, 1), mats.altMat, 0.72, 0.24, 0.12, 1.25, 0.64, 1.25);
  addOffsetLobeBatch(banyans, new THREE.IcosahedronGeometry(0.3, 1), mats.canopyMat, 0.64, -0.22, -0.14, 1.2, 0.64, 1.2);

  // Coastal Coconut Palms: curved segmented trunks leaning seaward & feathery radial frond blades
  if (palms.length > 0) {
    const segLow = track(new THREE.CylinderGeometry(0.04, 0.062, 0.5, 6));
    const segHigh = track(new THREE.CylinderGeometry(0.028, 0.04, 0.48, 6));
    const iLow = new THREE.InstancedMesh(segLow, mats.trunkMat, palms.length);
    const iHigh = new THREE.InstancedMesh(segHigh, mats.trunkMat, palms.length);
    iLow.castShadow = true;
    iHigh.castShadow = true;
    palms.forEach((p, idx) => {
      const yBase = p.y ?? 0;
      const leanX = 0.14 * Math.sin(idx);
      const leanZ = 0.09 * Math.cos(idx);
      dummy.position.set(p.x, yBase + 0.25 * p.scale, p.z);
      dummy.scale.setScalar(p.scale);
      dummy.rotation.set(leanX, idx * 1.1, leanZ);
      dummy.updateMatrix();
      iLow.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(p.x - leanZ * 0.4 * p.scale, yBase + 0.68 * p.scale, p.z + leanX * 0.4 * p.scale);
      dummy.rotation.set(leanX * 1.5, idx * 1.1, leanZ * 1.5);
      dummy.updateMatrix();
      iHigh.setMatrixAt(idx, dummy.matrix);
    });
    scene.add(iLow, iHigh);
    addOffsetLobeBatch(palms, new THREE.BoxGeometry(0.68, 0.036, 0.15), mats.altMat, 0.92, 0, 0, 1, 1, 1, 0.28, 6);
  }

  // Garden Banana Clumps (broad arched leaf sprays)
  addOffsetLobeBatch(bananas, new THREE.BoxGeometry(0.46, 0.04, 0.18), mats.altMat, 0.3, 0, 0, 1, 1, 1, 0.45, 5);

  scene.add(group);
  return group;
}
