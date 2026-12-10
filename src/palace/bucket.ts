import * as THREE from 'three';
import { bakeBoxAO, mergeStaticGeometries, type PalacePBRMaterials } from './materials';

export type BucketMaterialKey =
  | 'gold'
  | 'ivoryMarble'
  | 'sandstone'
  | 'honeyStone'
  | 'deepMaroon'
  | 'saffron'
  | 'timber'
  | 'jaliPanel'
  | 'emissiveWindow'
  | 'lampGlow'
  | 'foliageDark'
  | 'foliageLight'
  | 'lotusPink';

export interface InstanceTransform {
  x: number;
  y: number;
  z: number;
  rx?: number;
  ry?: number;
  rz?: number;
  sx?: number;
  sy?: number;
  sz?: number;
  colorJitter?: number;
}

export class PalaceGeometryCollector {
  private buckets: Record<BucketMaterialKey, THREE.BufferGeometry[]> = {
    gold: [],
    ivoryMarble: [],
    sandstone: [],
    honeyStone: [],
    deepMaroon: [],
    saffron: [],
    timber: [],
    jaliPanel: [],
    emissiveWindow: [],
    lampGlow: [],
    foliageDark: [],
    foliageLight: [],
    lotusPink: [],
  };

  /** Reusable instanced records for pillars, balusters, lamps, pads, flowers. */
  public stambhaInstances: InstanceTransform[] = [];
  public balusterInstances: InstanceTransform[] = [];
  public flowerInstances: Array<InstanceTransform & { palette: 'saffron' | 'white' | 'pink' }> = [];
  public lotusPadInstances: InstanceTransform[] = [];
  public aartiLamps: Array<{ x: number; y: number; z: number; order: number }> = [];
  public idleLamps: Array<{ x: number; y: number; z: number; phase: number }> = [];

  addGeo(
    key: BucketMaterialKey,
    geo: THREE.BufferGeometry,
    x: number,
    y: number,
    z: number,
    ry = 0,
    rx = 0,
    rz = 0
  ): void {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
      new THREE.Vector3(1, 1, 1)
    );
    geo.applyMatrix4(m);
    bakeBoxAO(geo, key === 'ivoryMarble' ? 0.86 : 0.78);
    this.buckets[key].push(geo);
  }

  addBox(
    key: BucketMaterialKey,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    ry = 0,
    rx = 0,
    rz = 0
  ): void {
    this.addGeo(key, new THREE.BoxGeometry(w, h, d), x, y, z, ry, rx, rz);
  }

  addCyl(
    key: BucketMaterialKey,
    rt: number,
    rb: number,
    h: number,
    segs: number,
    x: number,
    y: number,
    z: number,
    ry = 0,
    rx = 0,
    rz = 0
  ): void {
    this.addGeo(key, new THREE.CylinderGeometry(rt, rb, h, segs), x, y, z, ry, rx, rz);
  }

  addCone(
    key: BucketMaterialKey,
    r: number,
    h: number,
    segs: number,
    x: number,
    y: number,
    z: number,
    ry = 0
  ): void {
    this.addGeo(key, new THREE.ConeGeometry(r, h, segs), x, y, z, ry);
  }

  addSphere(
    key: BucketMaterialKey,
    r: number,
    wSegs: number,
    hSegs: number,
    x: number,
    y: number,
    z: number,
    sy = 1
  ): void {
    const g = new THREE.SphereGeometry(r, wSegs, hSegs);
    if (sy !== 1) g.scale(1, sy, 1);
    this.addGeo(key, g, x, y, z);
  }

  /**
   * Adds a carved ancient Indian Stambha pillar (stepped purna-kalasha/kumbha base,
   * octagonal shaft, lotus-bell capital, gold collar band, and bracket abacus).
   */
  addStambhaPillar(
    x: number,
    yBase: number,
    z: number,
    height: number,
    radius: number,
    shaftKey: BucketMaterialKey = 'ivoryMarble',
    capKey: BucketMaterialKey = 'sandstone'
  ): void {
    const baseH = Math.min(0.16, height * 0.14);
    const bellH = Math.min(0.18, height * 0.15);
    const abacusH = Math.min(0.09, height * 0.08);
    const shaftH = Math.max(0.15, height - baseH - bellH - abacusH);

    this.addBox(capKey, radius * 2.7, baseH, radius * 2.7, x, yBase + baseH * 0.5, z);
    this.addCyl(shaftKey, radius * 0.85, radius * 1.05, shaftH, 8, x, yBase + baseH + shaftH * 0.5, z);
    // Gold ornamental ring band around pillar neck
    this.addCyl('gold', radius * 1.08, radius * 1.08, Math.min(0.05, shaftH * 0.14), 8, x, yBase + baseH + shaftH * 0.86, z);
    // Inverted lotus-bell capital
    this.addCyl(capKey, radius * 1.38, radius * 0.92, bellH, 8, x, yBase + baseH + shaftH + bellH * 0.5, z);
    // Spreading square bracket abacus
    this.addBox(capKey, radius * 3.1, abacusH, radius * 3.1, x, yBase + baseH + shaftH + bellH + abacusH * 0.5, z);
  }

  /**
   * Emits merged static meshes per material and returns triangle + draw call stats.
   */
  emitIntoGroup(
    target: THREE.Group,
    mats: PalacePBRMaterials,
    track: <T extends { dispose: () => void }>(d: T) => T,
    addEdges = true
  ): { triangles: number; drawCalls: number } {
    let triangles = 0;
    let drawCalls = 0;
    const keys = Object.keys(this.buckets) as BucketMaterialKey[];

    for (const k of keys) {
      const list = this.buckets[k];
      if (list.length === 0) continue;
      const merged = mergeStaticGeometries(list);
      list.forEach((g) => g.dispose());
      list.length = 0;
      if (!merged) continue;

      track(merged);
      const posCount = merged.attributes.position?.count ?? 0;
      triangles += merged.index ? merged.index.count / 3 : posCount / 3;
      drawCalls += 1;

      const mat = mats[k];
      const mesh = new THREE.Mesh(merged, mat);
      const isEmissiveOnly = k === 'lampGlow' || k === 'emissiveWindow';
      mesh.castShadow = !isEmissiveOnly;
      mesh.receiveShadow = !isEmissiveOnly;
      target.add(mesh);

      if (addEdges && k !== 'lampGlow' && k !== 'foliageDark' && k !== 'foliageLight' && k !== 'lotusPink' && k !== 'gold') {
        const eg = track(new THREE.EdgesGeometry(merged, 32));
        const lines = new THREE.LineSegments(eg, mats.edgeMat);
        target.add(lines);
        drawCalls += 1;
      }
    }

    // Instanced Vedika balusters
    if (this.balusterInstances.length > 0) {
      const bGeo = track(new THREE.BoxGeometry(0.065, 0.24, 0.065));
      bakeBoxAO(bGeo, 0.8);
      const inst = new THREE.InstancedMesh(bGeo, mats.ivoryMarble, this.balusterInstances.length);
      inst.castShadow = true;
      inst.receiveShadow = true;
      const d = new THREE.Object3D();
      this.balusterInstances.forEach((it, idx) => {
        d.position.set(it.x, it.y, it.z);
        d.rotation.set(it.rx ?? 0, it.ry ?? 0, it.rz ?? 0);
        d.scale.set(it.sx ?? 1, it.sy ?? 1, it.sz ?? 1);
        d.updateMatrix();
        inst.setMatrixAt(idx, d.matrix);
      });
      target.add(inst);
      triangles += 12 * this.balusterInstances.length;
      drawCalls += 1;
    }

    // Instanced garden lotus pads
    if (this.lotusPadInstances.length > 0) {
      const padGeo = track(new THREE.CylinderGeometry(0.14, 0.14, 0.015, 8));
      const padInst = new THREE.InstancedMesh(padGeo, mats.foliageLight, this.lotusPadInstances.length);
      const d = new THREE.Object3D();
      this.lotusPadInstances.forEach((it, idx) => {
        d.position.set(it.x, it.y, it.z);
        d.rotation.set(0, it.ry ?? 0, 0);
        d.scale.set(it.sx ?? 1, 1, it.sz ?? 1);
        d.updateMatrix();
        padInst.setMatrixAt(idx, d.matrix);
      });
      padInst.name = 'palace-lotus-pads';
      target.add(padInst);
      triangles += 32 * this.lotusPadInstances.length;
      drawCalls += 1;
    }

    // Instanced flower bed blossoms (saffron, white, pink)
    if (this.flowerInstances.length > 0) {
      const flGeo = track(new THREE.IcosahedronGeometry(0.07, 0));
      const flInst = new THREE.InstancedMesh(flGeo, mats.lotusPink, this.flowerInstances.length);
      // Tint white/saffron/pink via per-instance color
      const d = new THREE.Object3D();
      const c = new THREE.Color();
      const tintMat = track(new THREE.MeshLambertMaterial({ color: 0xffffff }));
      flInst.material = tintMat;
      this.flowerInstances.forEach((fl, idx) => {
        d.position.set(fl.x, fl.y, fl.z);
        d.rotation.set(0, fl.ry ?? 0, 0);
        d.scale.setScalar(fl.sx ?? 1);
        d.updateMatrix();
        flInst.setMatrixAt(idx, d.matrix);
        c.setHex(fl.palette === 'saffron' ? 0xe87b35 : fl.palette === 'white' ? 0xf5ecdc : 0xeb84a6);
        flInst.setColorAt(idx, c);
      });
      if (flInst.instanceColor) flInst.instanceColor.needsUpdate = true;
      target.add(flInst);
      triangles += 20 * this.flowerInstances.length;
      drawCalls += 1;
    }

    return { triangles: Math.round(triangles), drawCalls };
  }
}
