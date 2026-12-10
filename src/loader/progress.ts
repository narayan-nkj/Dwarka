import { DWARKA_CONFIG } from '../dwarka/config';

export type LoadStageName =
  | 'shell'
  | 'bundle'
  | 'github'
  | 'assets'
  | 'generation'
  | 'gpuCompile'
  | 'firstFrame';

const STAGE_RANGES: Record<LoadStageName, [number, number]> = {
  shell: [0, 0.05],
  bundle: [0.05, 0.2],
  github: [0.2, 0.3],
  assets: [0.3, 0.6],
  generation: [0.6, 0.85],
  gpuCompile: [0.85, 0.98],
  firstFrame: [0.98, 1.0],
};

export interface GlobalDwarkaLoaderHandle {
  setProgress: (p: number) => void;
  getAngle?: () => number;
  getState: () => {
    progress: number;
    angleDeg: number;
    wheelAngleDeg?: number;
    hubAngleDeg?: number;
    omegaDegPerSec: number;
    hubOmegaDegPerSec?: number;
    detailLevel?: number;
    lowTier?: boolean;
    compositor?: boolean;
    heldProgress: number | null;
    reducedMotion: boolean;
    active: boolean;
  };
  isHeld: () => boolean;
  showForRegen: () => void;
  beginExit: (onComplete?: () => void) => void;
}

declare global {
  interface Window {
    __dwarkaLoader?: GlobalDwarkaLoaderHandle;
  }
}

/**
 * Pure monotonic easing tracker tying real pipeline progress stages to smooth loader display
 * while enforcing `LOADER_MIN_MS`, `?loader=slow`, and `?loader=hold:<p>`.
 */
class LoaderProgressController {
  private realProgress = 0.05;
  private displayedProgress = 0;
  private startTs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  private lastStepTs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  private slowMode = false;
  private holdVal: number | null = null;
  private rafId = 0;
  private exited = false;
  private onReadyToExit: (() => void) | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      const param = new URLSearchParams(window.location.search).get('loader');
      if (param === 'slow') this.slowMode = true;
      if (param && param.startsWith('hold:')) {
        const parsed = Number.parseFloat(param.slice(5));
        if (Number.isFinite(parsed)) {
          this.holdVal = Math.max(0, Math.min(1, parsed));
        }
      }
    }
  }

  getRealProgress(): number {
    return this.realProgress;
  }

  getDisplayedProgress(): number {
    return this.displayedProgress;
  }

  setStage(stage: LoadStageName, subProgress = 1): void {
    const [a, b] = STAGE_RANGES[stage];
    const t = Math.max(0, Math.min(1, subProgress));
    const candidate = a + (b - a) * t;
    // Strictly monotonic, never moves backward
    if (candidate > this.realProgress) {
      this.realProgress = candidate;
    }
    this.ensurePump();
  }

  markFirstFrameRendered(onReadyToExit: () => void): void {
    this.onReadyToExit = onReadyToExit;
    this.setStage('firstFrame', 1);
  }

  resetForRegeneration(): void {
    this.exited = false;
    this.realProgress = 0.6;
    this.displayedProgress = 0;
    this.startTs = performance.now();
    this.lastStepTs = this.startTs;
    window.__dwarkaLoader?.showForRegen();
    this.ensurePump();
  }

  private ensurePump(): void {
    if (typeof window === 'undefined' || this.rafId || this.holdVal !== null) return;
    const step = () => {
      this.rafId = 0;
      const loader = window.__dwarkaLoader;
      if (!loader || this.exited) return;

      const now = performance.now();
      const dtSec = Math.min(0.1, Math.max(0.008, (now - this.lastStepTs) / 1000));
      this.lastStepTs = now;
      const minMs = this.slowMode ? 8000 : DWARKA_CONFIG.LOADER.LOADER_MIN_MS;
      const elapsed = now - this.startTs;
      const timeCap = minMs > 0 ? Math.min(1, elapsed / minMs) : 1;

      // Never lie beyond realProgress; ease cleanly inside [displayedProgress, min(realProgress, ceiling)]
      const ceiling = this.realProgress >= 1 ? Math.min(1, timeCap) : Math.min(this.realProgress, Math.max(this.realProgress * 0.92, timeCap));
      const target = Math.max(this.displayedProgress, Math.min(this.realProgress, ceiling));
      const smoothAlpha = 1 - Math.exp(-dtSec * 12.0);
      this.displayedProgress += (target - this.displayedProgress) * smoothAlpha;
      if (this.realProgress >= 1 && timeCap >= 1 && this.displayedProgress > 0.98) {
        this.displayedProgress = 1;
      }

      loader.setProgress(this.displayedProgress);

      if (this.displayedProgress >= 1 && this.realProgress >= 1 && timeCap >= 1) {
        this.exited = true;
        const cb = this.onReadyToExit;
        this.onReadyToExit = null;
        if (cb) cb();
        return;
      }

      this.rafId = requestAnimationFrame(step);
    };
    this.rafId = requestAnimationFrame(step);
  }
}

export const loaderProgress = new LoaderProgressController();
