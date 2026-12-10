export interface ChakraSpinConfig {
  /** Target angular velocity at progress p = 1 in deg/s (default 450). */
  omegaMaxDeg: number;
  /** Hard speed cap in deg/s (default 600). */
  omegaHardCapDeg: number;
  /** Nonlinear exponent in omega_target = omega_max * p^gamma (default 1.4). */
  gamma: number;
  /** First-order velocity smoothing time constant in seconds (default 0.35). */
  lagSec: number;
  /** Threshold below which p forces zero target velocity (default 0.0005). */
  zeroProgressEps?: number;
  /** Threshold below which omega snaps cleanly to 0 deg/s (default 0.01). */
  zeroOmegaEps?: number;
}

export interface ChakraSpinState {
  angleDeg: number;
  omegaDegPerSec: number;
}

export const DEFAULT_SPIN_CONFIG: ChakraSpinConfig = {
  omegaMaxDeg: 450,
  omegaHardCapDeg: 600,
  gamma: 1.4,
  lagSec: 0.35,
  zeroProgressEps: 0.0005,
  zeroOmegaEps: 0.01,
};

/**
 * Pure clockwise spin-law target angular speed (deg/s) for normalized progress p in [0, 1].
 * Strictly 0 at p <= 0.0005 and strictly monotonic up to omegaMaxDeg, capped at omegaHardCapDeg.
 */
export function computeTargetOmegaDeg(
  progress: number,
  cfg: ChakraSpinConfig = DEFAULT_SPIN_CONFIG
): number {
  const zeroEps = cfg.zeroProgressEps ?? 0.0005;
  if (!Number.isFinite(progress) || progress <= zeroEps) return 0;
  const clamped = Math.min(1, Math.max(0, progress));
  const raw = cfg.omegaMaxDeg * Math.pow(clamped, cfg.gamma);
  return Math.min(cfg.omegaHardCapDeg, Math.max(0, raw));
}

/**
 * Advances spin state by `dtSec` (clamped <= 50ms) using analytical first-order
 * exponential lag and trapezoidal angle integration so 60 Hz and 144 Hz runs match within < 0.2 deg.
 */
export function stepChakraSpin(
  state: ChakraSpinState,
  progress: number,
  dtSec: number,
  cfg: ChakraSpinConfig = DEFAULT_SPIN_CONFIG
): ChakraSpinState {
  const dt = Math.min(0.05, Math.max(0, dtSec));
  if (dt === 0) return { ...state };

  const target = computeTargetOmegaDeg(progress, cfg);
  const prevOmega = state.omegaDegPerSec;
  const zeroOmegaEps = cfg.zeroOmegaEps ?? 0.01;

  let nextOmega: number;
  let deltaAngle = 0;
  if (target === 0 && prevOmega < zeroOmegaEps) {
    nextOmega = 0;
  } else {
    const tau = Math.max(0.001, cfg.lagSec);
    const alpha = 1 - Math.exp(-dt / tau);
    nextOmega = prevOmega + (target - prevOmega) * alpha;
    deltaAngle = target * dt - tau * (nextOmega - prevOmega);
    if (nextOmega < zeroOmegaEps && target === 0) {
      nextOmega = 0;
    }
    nextOmega = Math.min(cfg.omegaHardCapDeg, Math.max(0, nextOmega));
  }

  const nextAngle = state.angleDeg + Math.max(0, deltaAngle);

  return {
    angleDeg: nextAngle,
    omegaDegPerSec: nextOmega,
  };
}
