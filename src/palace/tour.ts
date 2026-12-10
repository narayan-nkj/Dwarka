import * as THREE from 'three';
import { DWARKA_CONFIG } from '../dwarka/config';

export interface PalaceLabelAnchor {
  id: string;
  label: string;
  /** Local palace space coordinates (transformed by palace rotationY & center). */
  localPos: [number, number, number];
}

export const PALACE_LABEL_ANCHORS: readonly PalaceLabelAnchor[] = [
  { id: 'simhadvara', label: 'Simhadvara', localPos: [-2.1, 4.1, 7.6] },
  { id: 'outer-court', label: 'Outer Court', localPos: [2.5, 1.5, 4.9] },
  { id: 'rajasabha', label: 'Rajasabha', localPos: [-2.3, 4.3, 2.15] },
  { id: 'antahpura', label: 'Antahpura', localPos: [-3.4, 2.7, -7.8] },
  { id: 'royal-palace', label: 'Royal Palace', localPos: [0, 15.6, -3.35] },
];

export interface PalaceTourWaypoint {
  /** Normalized progress [0..1] along the ~14s tour. */
  t: number;
  /** Offset in palace local coordinates to focus target. */
  localTarget: [number, number, number];
  /** Offset from localTarget to camera position in local space. */
  localCamOffset: [number, number, number];
  /** Orthographic camera zoom factor. */
  zoom: number;
}

/**
 * 5 cinematic waypoints for the ~14s Palace fly-through:
 * 1. Rajmarg Approach & Guardian Elephants
 * 2. Simhadvara Gate & Lion-Capital Pillars
 * 3. Outer Court Reflecting Pool & Rajasabha Hall
 * 4. Main Palace Facades & Chakra Floor Plaza
 * 5. Towering 7-Tier Spire Crown -> Final Palace View
 */
export const PALACE_TOUR_WAYPOINTS: readonly PalaceTourWaypoint[] = [
  { t: 0.0, localTarget: [0, 1.4, 10.5], localCamOffset: [16, 12, 18], zoom: 2.65 },
  { t: 0.24, localTarget: [0, 2.4, 7.2], localCamOffset: [13, 10, 14], zoom: 3.35 },
  { t: 0.50, localTarget: [0, 1.8, 3.2], localCamOffset: [14, 13, 12], zoom: 3.45 },
  { t: 0.74, localTarget: [0, 5.2, -2.5], localCamOffset: [17, 14, 17], zoom: 2.85 },
  { t: 1.0, localTarget: [0, 4.8, -1.6], localCamOffset: [25, 22, 25], zoom: 2.35 },
];

export interface PalaceTourController {
  active: boolean;
  elapsedSec: number;
  durationSec: number;
  cancel: () => void;
  start: (reducedMotion: boolean, onJumpFinal: () => void) => void;
  sample: (
    dtSec: number,
    palaceCenter: THREE.Vector3,
    palaceRotationY: number,
    outTarget: THREE.Vector3,
    outCamOffset: THREE.Vector3
  ) => { done: boolean; zoom: number } | null;
}

const _vLocal = new THREE.Vector3();
const _vOff = new THREE.Vector3();

function smoothstep01(x: number): number {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
}

/**
 * Creates a cancellable 14s eased 5-waypoint fly-through controller for the "Palace" toolbar button.
 */
export function createPalaceTourController(): PalaceTourController {
  const ctrl: PalaceTourController = {
    active: false,
    elapsedSec: 0,
    durationSec: DWARKA_CONFIG.PALACE.tourDurationSec,
    cancel() {
      ctrl.active = false;
    },
    start(reducedMotion, onJumpFinal) {
      if (reducedMotion) {
        ctrl.active = false;
        onJumpFinal();
        return;
      }
      ctrl.elapsedSec = 0;
      ctrl.active = true;
    },
    sample(dtSec, palaceCenter, palaceRotationY, outTarget, outCamOffset) {
      if (!ctrl.active) return null;
      ctrl.elapsedSec += dtSec;
      const u = Math.min(1, ctrl.elapsedSec / ctrl.durationSec);

      let idx = 0;
      while (idx < PALACE_TOUR_WAYPOINTS.length - 2 && u > PALACE_TOUR_WAYPOINTS[idx + 1].t) {
        idx++;
      }
      const a = PALACE_TOUR_WAYPOINTS[idx];
      const b = PALACE_TOUR_WAYPOINTS[Math.min(PALACE_TOUR_WAYPOINTS.length - 1, idx + 1)];
      const segSpan = Math.max(0.001, b.t - a.t);
      const localU = smoothstep01((u - a.t) / segSpan);

      _vLocal.set(
        THREE.MathUtils.lerp(a.localTarget[0], b.localTarget[0], localU),
        THREE.MathUtils.lerp(a.localTarget[1], b.localTarget[1], localU),
        THREE.MathUtils.lerp(a.localTarget[2], b.localTarget[2], localU)
      );
      _vLocal.applyAxisAngle(THREE.Object3D.DEFAULT_UP, palaceRotationY);
      outTarget.copy(palaceCenter).add(_vLocal);

      _vOff.set(
        THREE.MathUtils.lerp(a.localCamOffset[0], b.localCamOffset[0], localU),
        THREE.MathUtils.lerp(a.localCamOffset[1], b.localCamOffset[1], localU),
        THREE.MathUtils.lerp(a.localCamOffset[2], b.localCamOffset[2], localU)
      );
      _vOff.applyAxisAngle(THREE.Object3D.DEFAULT_UP, palaceRotationY);
      outCamOffset.copy(_vOff);

      const zoom = THREE.MathUtils.lerp(a.zoom, b.zoom, localU);
      if (u >= 1) {
        ctrl.active = false;
      }
      return { done: u >= 1, zoom };
    },
  };
  return ctrl;
}
