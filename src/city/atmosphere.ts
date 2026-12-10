import * as THREE from 'three';
import { DWARKA_CONFIG } from '../dwarka/config';
import type { TrackFn } from '../dwarka/archetypes/shared';

export interface CityAtmosphereHandles {
  cloudShadows: Array<{ mesh: THREE.Mesh; baseX: number; baseZ: number; speed: number }>;
  godRays: THREE.Group | null;
  fireflies: THREE.Points | null;
  fireflyBase: Float32Array;
  moonGlint: THREE.Mesh | null;
}

/**
 * Adds atmospheric polish for Day & Night modes (Part B9):
 * - Day: softly drifting translucent cloud shadow patches, gentle diagonal sun rays near center spire
 * - Night: up to 120 golden pollen / firefly particles hovering over gardens & groves + moon-glint on sea
 */
export function buildCityAtmosphere(
  scene: THREE.Scene,
  palaceCenter: [number, number],
  boundsWidth: number,
  waterY: number,
  track: TrackFn
): CityAtmosphereHandles {
  // 1. Drifting Cloud Shadows (Day)
  const cloudShadows: CityAtmosphereHandles['cloudShadows'] = [];
  const shadowGeo = track(new THREE.CircleGeometry(6.5, 16));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x162430,
      transparent: true,
      opacity: 0.075,
      depthWrite: false,
    })
  );
  for (let i = 0; i < 4; i++) {
    const mesh = new THREE.Mesh(shadowGeo, shadowMat);
    const bx = (i - 1.5) * (boundsWidth * 0.22);
    const bz = ((i % 2 === 0 ? 1 : -1) * boundsWidth * 0.14);
    mesh.position.set(bx, 0.04, bz);
    mesh.scale.set(1.25 + (i % 2) * 0.35, 1, 0.8 + (i % 3) * 0.18);
    scene.add(mesh);
    cloudShadows.push({ mesh, baseX: bx, baseZ: bz, speed: 0.55 + i * 0.12 });
  }

  // 2. Soft Sacred Day God Rays angled beside the central Royal Palace Spire
  const godRays = new THREE.Group();
  godRays.position.set(palaceCenter[0], 0, palaceCenter[1]);
  const rayMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xfff2cf,
      transparent: true,
      opacity: 0.045,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  for (let r = 0; r < 3; r++) {
    const rMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(4.2, 22.0)), rayMat);
    rMesh.position.set(-2.5 + r * 2.4, 9.5, -1.8);
    rMesh.rotation.y = Math.PI * 0.25;
    rMesh.rotation.z = -0.28;
    godRays.add(rMesh);
  }
  scene.add(godRays);

  // 3. Night Golden Fireflies / Divine Pollen Particles (strictly <= 120)
  const count = Math.min(DWARKA_CONFIG.CITY_DETAIL.nightFirefliesMax, 110);
  const posArr = new Float32Array(count * 3);
  const fireflyBase = new Float32Array(count * 3);
  let s = 918273;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const spreadR = boundsWidth * 0.36;
  for (let i = 0; i < count; i++) {
    const a = rnd() * Math.PI * 2;
    const rad = 2.0 + Math.sqrt(rnd()) * spreadR;
    const x = palaceCenter[0] + Math.cos(a) * rad;
    const z = palaceCenter[1] + Math.sin(a) * rad * 0.78;
    const y = 0.65 + rnd() * 5.2;
    posArr[i * 3] = x;
    posArr[i * 3 + 1] = y;
    posArr[i * 3 + 2] = z;
    fireflyBase[i * 3] = x;
    fireflyBase[i * 3 + 1] = y;
    fireflyBase[i * 3 + 2] = z;
  }
  const ffGeo = track(new THREE.BufferGeometry());
  ffGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  const ffMat = track(
    new THREE.PointsMaterial({
      color: 0xffe08a,
      size: 0.22,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const fireflies = new THREE.Points(ffGeo, ffMat);
  scene.add(fireflies);

  // 4. Shimmering Moon-Glint Path on the Deep Night Sea
  const glintGeo = track(new THREE.PlaneGeometry(14, 48));
  glintGeo.rotateX(-Math.PI / 2);
  const glintMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xd9e8ff,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const moonGlint = new THREE.Mesh(glintGeo, glintMat);
  moonGlint.position.set(boundsWidth * 0.38, waterY + 0.015, -boundsWidth * 0.26);
  moonGlint.rotation.y = Math.PI * 0.22;
  scene.add(moonGlint);

  return { cloudShadows, godRays, fireflies, fireflyBase, moonGlint };
}

export function updateCityAtmosphere(
  h: CityAtmosphereHandles,
  elapsedSec: number,
  boundsWidth: number,
  isNight: boolean,
  isPaused: boolean,
  reducedMotion: boolean
): void {
  const halfSpan = boundsWidth * 0.48;
  for (let i = 0; i < h.cloudShadows.length; i++) {
    const cs = h.cloudShadows[i];
    cs.mesh.visible = !isNight;
    if (!isNight && !isPaused && !reducedMotion) {
      const span = halfSpan * 2;
      const offset = ((cs.baseX + halfSpan + elapsedSec * cs.speed) % span) - halfSpan;
      cs.mesh.position.x = offset;
    }
  }
  if (h.godRays) {
    h.godRays.visible = !isNight;
  }
  if (h.moonGlint) {
    h.moonGlint.visible = isNight;
    const mat = h.moonGlint.material as THREE.MeshBasicMaterial;
    mat.opacity = isNight && !isPaused && !reducedMotion ? 0.08 + Math.sin(elapsedSec * 1.4) * 0.025 : isNight ? 0.08 : 0.0;
  }
  if (h.fireflies) {
    h.fireflies.visible = isNight;
    if (isNight && !isPaused && !reducedMotion) {
      const attr = h.fireflies.geometry.attributes.position as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const base = h.fireflyBase;
      const n = attr.count;
      for (let i = 0; i < n; i++) {
        const ix = i * 3;
        arr[ix] = base[ix] + Math.sin(elapsedSec * 0.65 + i * 1.3) * 0.35;
        arr[ix + 1] = base[ix + 1] + Math.sin(elapsedSec * 0.9 + i * 0.7) * 0.28;
        arr[ix + 2] = base[ix + 2] + Math.cos(elapsedSec * 0.6 + i * 1.1) * 0.35;
      }
      attr.needsUpdate = true;
    }
  }
}
