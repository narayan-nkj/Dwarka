import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { TrackFn } from '../dwarka/archetypes/shared';

function normalizeStaticMeshGeo(geo: THREE.BufferGeometry, needsColor: boolean): THREE.BufferGeometry | null {
  if (!geo.attributes.position || geo.attributes.position.count === 0) return null;
  const c = geo.index ? geo.toNonIndexed() : geo.clone();
  const count = c.attributes.position.count;
  if (!c.attributes.normal) {
    c.computeVertexNormals();
  }
  if (!c.attributes.uv) {
    c.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
  }
  if (needsColor) {
    if (!c.attributes.color) {
      const ones = new Float32Array(count * 3).fill(1);
      c.setAttribute('color', new THREE.BufferAttribute(ones, 3));
    }
  } else if (c.attributes.color) {
    c.deleteAttribute('color');
  }
  // Keep only canonical position / normal / uv (/ color) so mixed primitives merge cleanly
  for (const attrName of Object.keys(c.attributes)) {
    if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv' && attrName !== 'color') {
      c.deleteAttribute(attrName);
    }
  }
  return c;
}

function normalizeLineGeo(geo: THREE.BufferGeometry): THREE.BufferGeometry | null {
  if (!geo.attributes.position || geo.attributes.position.count === 0) return null;
  const c = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const attrName of Object.keys(c.attributes)) {
    if (attrName !== 'position') {
      c.deleteAttribute(attrName);
    }
  }
  return c;
}

/**
 * Merges static city meshes & edge lines into batched per-material draw calls inside `root`,
 * skipping `preserved` objects (dynamic agents, landmarks, instanced meshes, sprites, palace LOD).
 */
export function consolidateStaticScene(
  scene: THREE.Scene,
  preserved: Set<THREE.Object3D>,
  track: TrackFn
): { mergedMeshes: number; mergedLineBatches: number; collapsedSourceNodes: number } {
  scene.updateMatrixWorld(true);

  const meshBuckets = new Map<
    string,
    {
      mat: THREE.Material;
      castShadow: boolean;
      receiveShadow: boolean;
      renderOrder: number;
      items: Array<{ node: THREE.Mesh; geo: THREE.BufferGeometry }>;
    }
  >();

  const lineBuckets = new Map<
    string,
    {
      mat: THREE.Material;
      renderOrder: number;
      items: Array<{ node: THREE.LineSegments; geo: THREE.BufferGeometry }>;
    }
  >();

  const isInsidePreserved = (obj: THREE.Object3D): boolean => {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (preserved.has(cur)) return true;
      cur = cur.parent;
    }
    return false;
  };

  scene.traverse((obj) => {
    if (obj === scene || isInsidePreserved(obj)) return;
    if (!obj.visible) return;
    if ((obj as THREE.InstancedMesh).isInstancedMesh) return;
    if ((obj as THREE.Sprite).isSprite) return;

    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      if (Array.isArray(m.material) || !m.material) return;
      if ((m.material as THREE.ShaderMaterial).isShaderMaterial) return;
      if (m.matrixWorld.determinant() < 0) return;
      const mat = m.material as THREE.Material & { vertexColors?: boolean };
      const cloned = normalizeStaticMeshGeo(m.geometry, Boolean(mat.vertexColors));
      if (!cloned) return;
      cloned.applyMatrix4(m.matrixWorld);
      const key = `${mat.uuid}|${m.castShadow ? 1 : 0}|${m.receiveShadow ? 1 : 0}|${m.renderOrder}`;
      let b = meshBuckets.get(key);
      if (!b) {
        b = { mat, castShadow: m.castShadow, receiveShadow: m.receiveShadow, renderOrder: m.renderOrder, items: [] };
        meshBuckets.set(key, b);
      }
      b.items.push({ node: m, geo: cloned });
    } else if ((obj as THREE.LineSegments).isLineSegments) {
      const ls = obj as THREE.LineSegments;
      if (Array.isArray(ls.material) || !ls.material) return;
      const cloned = normalizeLineGeo(ls.geometry);
      if (!cloned) return;
      cloned.applyMatrix4(ls.matrixWorld);
      const key = `${ls.material.uuid}|${ls.renderOrder}`;
      let b = lineBuckets.get(key);
      if (!b) {
        b = { mat: ls.material, renderOrder: ls.renderOrder, items: [] };
        lineBuckets.set(key, b);
      }
      b.items.push({ node: ls, geo: cloned });
    }
  });

  let mergedMeshes = 0;
  let mergedLineBatches = 0;
  let collapsedSourceNodes = 0;

  for (const b of meshBuckets.values()) {
    if (b.items.length < 2) {
      b.items.forEach((it) => it.geo.dispose());
      continue;
    }
    const mergedGeo = mergeGeometries(
      b.items.map((it) => it.geo),
      false
    );
    b.items.forEach((it) => it.geo.dispose());
    if (!mergedGeo) continue;
    track(mergedGeo);
    const batMesh = new THREE.Mesh(mergedGeo, b.mat);
    batMesh.name = 'dwarka-static-batch';
    batMesh.castShadow = b.castShadow;
    batMesh.receiveShadow = b.receiveShadow;
    batMesh.renderOrder = b.renderOrder;
    scene.add(batMesh);
    for (const it of b.items) {
      it.node.removeFromParent();
      collapsedSourceNodes++;
    }
    mergedMeshes++;
  }

  for (const lb of lineBuckets.values()) {
    if (lb.items.length < 2) {
      lb.items.forEach((it) => it.geo.dispose());
      continue;
    }
    const mergedGeo = mergeGeometries(
      lb.items.map((it) => it.geo),
      false
    );
    lb.items.forEach((it) => it.geo.dispose());
    if (!mergedGeo) continue;
    track(mergedGeo);
    const batLines = new THREE.LineSegments(mergedGeo, lb.mat);
    batLines.name = 'dwarka-static-edge-batch';
    batLines.renderOrder = lb.renderOrder;
    scene.add(batLines);
    for (const it of lb.items) {
      it.node.removeFromParent();
      collapsedSourceNodes++;
    }
    mergedLineBatches++;
  }

  return { mergedMeshes, mergedLineBatches, collapsedSourceNodes };
}
