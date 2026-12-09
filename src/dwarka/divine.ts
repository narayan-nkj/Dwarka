import * as THREE from 'three';
import { DWARKA_CONFIG } from './config';
import type { FlagRef, TrackFn } from './archetypes/shared';

export interface DwarkaDivineRefs {
  haloRings: Array<{ mesh: THREE.LineLoop; mat: THREE.LineBasicMaterial; idx: number }>;
  raysGroup: THREE.Group;
  raysMat: THREE.LineBasicMaterial;
  lampInst: THREE.InstancedMesh | null;
  lampMeta: Array<{ x: number; y: number; z: number; phase: number; freq: number; isPlinthAarti: boolean; aartiOrder: number }>;
  lampColors: Float32Array;
  flags: FlagRef[];
  beaconFlame: THREE.Mesh | null;
  focusRingMesh: THREE.Mesh;
  focusRingMat: THREE.MeshBasicMaterial;
  focusPulseStart: number;
}

/**
 * Builds the subtle white-light-only Divine Layer:
 * - 3 concentric thin halo rings around the Main Temple spire tip (opacity 0.10..0.20, ~8s breathing)
 * - 24 hairlines radiating from the spire tip (opacity <= 0.08, 360° in ~240s)
 * - Tiny white points along avenues, ghats, precinct wall, quay (0.2..0.6 Hz twinkle + 20s aarti sweep over 4s)
 * - Fluttering pennant flags & flickering Deepastambha beacon flame
 * All disabled/static under reduced motion and paused with the Pause button.
 */
export function buildDwarkaDivineLayer(
  scene: THREE.Scene,
  spireTipWorld: [number, number, number],
  lampPositions: Array<{ x: number; y: number; z: number; isPlinthAarti: boolean }>,
  flags: FlagRef[],
  beaconFlame: THREE.Mesh | null,
  isDark: boolean,
  track: TrackFn
): DwarkaDivineRefs {
  const cfg = DWARKA_CONFIG.DIVINE_LAYER;
  const lightHex = isDark ? 0xffe6a3 : 0xfff5d4;

  // 1. Halo: 3 concentric thin rings around spire tip
  const haloRings: DwarkaDivineRefs['haloRings'] = [];
  const haloGroup = new THREE.Group();
  haloGroup.position.set(spireTipWorld[0], spireTipWorld[1], spireTipWorld[2]);
  // Orient halo perpendicular to camera-ish/upright facing slightly forward
  haloGroup.rotation.y = Math.PI / 4;

  for (let i = 0; i < cfg.haloRings; i++) {
    const rad = 0.85 + i * 0.55;
    const pts: THREE.Vector3[] = [];
    const segs = 40;
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * rad, Math.sin(a) * rad, 0));
    }
    const geo = track(new THREE.BufferGeometry().setFromPoints(pts));
    const mat = track(
      new THREE.LineBasicMaterial({
        color: lightHex,
        transparent: true,
        opacity: cfg.haloMinOpacity + (cfg.haloMaxOpacity - cfg.haloMinOpacity) * 0.5,
        depthWrite: false,
      })
    );
    const loop = new THREE.LineLoop(geo, mat);
    haloGroup.add(loop);
    haloRings.push({ mesh: loop, mat, idx: i });
  }
  if (!cfg.enabled) haloGroup.visible = false;
  scene.add(haloGroup);

  // 2. Rays: 24 hairlines radiating from spire tip (opacity <= 0.08)
  const raysGroup = new THREE.Group();
  raysGroup.position.set(spireTipWorld[0], spireTipWorld[1], spireTipWorld[2]);
  raysGroup.rotation.y = Math.PI / 4;
  const rayVerts: number[] = [];
  for (let i = 0; i < cfg.rayCount; i++) {
    const a = (i / cfg.rayCount) * Math.PI * 2;
    const inner = 0.35;
    const outer = i % 2 === 0 ? 4.2 : 2.8;
    rayVerts.push(
      Math.cos(a) * inner,
      Math.sin(a) * inner,
      0,
      Math.cos(a) * outer,
      Math.sin(a) * outer,
      0
    );
  }
  const raysGeo = track(new THREE.BufferGeometry());
  raysGeo.setAttribute('position', new THREE.Float32BufferAttribute(rayVerts, 3));
  const raysMat = track(
    new THREE.LineBasicMaterial({
      color: lightHex,
      transparent: true,
      opacity: cfg.rayMaxOpacity,
      depthWrite: false,
    })
  );
  raysGroup.add(new THREE.LineSegments(raysGeo, raysMat));
  if (!cfg.enabled) raysGroup.visible = false;
  scene.add(raysGroup);

  // 3. Lamps: instanced tiny white points with per-instance color intensity (for twinkle + aarti sequence)
  const lampMeta: DwarkaDivineRefs['lampMeta'] = [];
  let lampInst: THREE.InstancedMesh | null = null;
  const lampColors = new Float32Array(Math.max(1, lampPositions.length) * 3);

  if (lampPositions.length > 0 && cfg.enabled) {
    const lampGeo = track(new THREE.OctahedronGeometry(0.065, 0));
    const lampMat = track(
      new THREE.MeshBasicMaterial({
        color: isDark ? 0xffcb74 : 0xffe4a0,
        transparent: true,
        opacity: isDark ? 0.96 : 0.78,
      })
    );
    lampInst = new THREE.InstancedMesh(lampGeo, lampMat, lampPositions.length);
    const dummy = new THREE.Object3D();
    const c = new THREE.Color(0xffffff);
    let aartiIdx = 0;

    lampPositions.forEach((lp, idx) => {
      dummy.position.set(lp.x, lp.y, lp.z);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      lampInst!.setMatrixAt(idx, dummy.matrix);
      lampInst!.setColorAt(idx, c);

      lampMeta.push({
        x: lp.x,
        y: lp.y,
        z: lp.z,
        phase: (idx * 1.37) % (Math.PI * 2),
        freq:
          cfg.lampTwinkleMinHz +
          ((idx * 0.173) % 1) * (cfg.lampTwinkleMaxHz - cfg.lampTwinkleMinHz),
        isPlinthAarti: lp.isPlinthAarti,
        aartiOrder: lp.isPlinthAarti ? aartiIdx++ : 0,
      });
    });
    if (lampInst.instanceColor) lampInst.instanceColor.needsUpdate = true;
    scene.add(lampInst);
  }

  // 4. Single white ring pulse when selecting a row in the Repos list
  const focusRingGeo = track(new THREE.RingGeometry(1.4, 1.65, 36));
  focusRingGeo.rotateX(-Math.PI / 2);
  const focusRingMat = track(
    new THREE.MeshBasicMaterial({
      color: lightHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );
  const focusRingMesh = new THREE.Mesh(focusRingGeo, focusRingMat);
  focusRingMesh.visible = false;
  scene.add(focusRingMesh);

  return {
    haloRings,
    raysGroup,
    raysMat,
    lampInst,
    lampMeta,
    lampColors,
    flags,
    beaconFlame,
    focusRingMesh,
    focusRingMat,
    focusPulseStart: -1,
  };
}

export function triggerDivineFocusPulse(refs: DwarkaDivineRefs, x: number, z: number, nowSec: number): void {
  refs.focusRingMesh.position.set(x, 0.16, z);
  refs.focusRingMesh.scale.setScalar(0.6);
  refs.focusRingMesh.visible = true;
  refs.focusRingMat.opacity = 0.85;
  refs.focusPulseStart = nowSec;
}

const _tmpColor = new THREE.Color();

export function updateDwarkaDivineLayer(
  refs: DwarkaDivineRefs,
  simTime: number,
  wallClockSec: number,
  paused: boolean,
  reducedMotion: boolean
): void {
  // Focus pulse works gently (or snaps cleanly in reduced motion)
  if (refs.focusRingMesh.visible && refs.focusPulseStart >= 0) {
    const elapsed = wallClockSec - refs.focusPulseStart;
    if (reducedMotion || elapsed > 1.15) {
      refs.focusRingMesh.visible = false;
      refs.focusRingMat.opacity = 0;
      refs.focusPulseStart = -1;
    } else {
      const t = elapsed / 1.15;
      refs.focusRingMesh.scale.setScalar(0.6 + t * 2.4);
      refs.focusRingMat.opacity = 0.85 * (1 - t);
    }
  }

  const cfg = DWARKA_CONFIG.DIVINE_LAYER;
  if (!cfg.enabled) return;

  if (reducedMotion) {
    // Static halo and static lamps under prefers-reduced-motion; rays static
    for (const hr of refs.haloRings) {
      hr.mat.opacity = cfg.haloMinOpacity;
    }
    refs.raysMat.opacity = cfg.rayMaxOpacity * 0.5;
    return;
  }

  if (paused) return;

  // Halo breathing over ~8s (0.10 to 0.20)
  for (const hr of refs.haloRings) {
    const wave = 0.5 + 0.5 * Math.sin((simTime / cfg.haloPeriodSec) * Math.PI * 2 + hr.idx * 0.9);
    hr.mat.opacity = cfg.haloMinOpacity + wave * (cfg.haloMaxOpacity - cfg.haloMinOpacity);
  }

  // Rays rotating 360° in ~240s
  refs.raysGroup.rotation.z = (simTime / cfg.rayPeriodSec) * Math.PI * 2;

  // Flags flutter (±6 deg, 1.2..2.0s)
  const maxRad = (cfg.flagFlutterDeg * Math.PI) / 180;
  for (const fl of refs.flags) {
    fl.mesh.rotation.y = fl.baseRotY + Math.sin((simTime / fl.period) * Math.PI * 2 + fl.phase) * maxRad;
  }

  // Beacon flame flicker
  if (refs.beaconFlame) {
    const fScale = 0.86 + 0.22 * Math.sin(simTime * 11.3) + 0.1 * Math.cos(simTime * 17.7);
    refs.beaconFlame.scale.set(0.95, fScale, 0.95);
  }

  // Lamps twinkle (0.2..0.6 Hz) + 20s aarti sequence (4s sweep around plinth)
  if (refs.lampInst && refs.lampMeta.length > 0) {
    const aartiCycle = simTime % cfg.aartiIntervalSec;
    const isAarti = aartiCycle < cfg.aartiSweepSec;
    const aartiNorm = isAarti ? aartiCycle / cfg.aartiSweepSec : 0;

    for (let i = 0; i < refs.lampMeta.length; i++) {
      const lm = refs.lampMeta[i];
      let bright = 0.45 + 0.4 * Math.sin(simTime * lm.freq * Math.PI * 2 + lm.phase);
      if (lm.isPlinthAarti && isAarti) {
        const idxNorm = lm.aartiOrder / 16;
        const dist = Math.abs(aartiNorm - idxNorm);
        if (aartiNorm >= idxNorm) {
          bright = dist < 0.14 ? 1.0 : 0.85;
        }
      }
      _tmpColor.setScalar(bright);
      refs.lampInst.setColorAt(i, _tmpColor);
    }
    if (refs.lampInst.instanceColor) {
      refs.lampInst.instanceColor.needsUpdate = true;
    }
  }
}
