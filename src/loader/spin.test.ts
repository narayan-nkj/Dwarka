import { describe, expect, it } from 'vitest';
import { buildChakra } from './buildChakra';
import { loaderProgress } from './progress';
import { renderDwarkaWordmarkSvg, WORDMARK_INK_ASPECT } from './wordmark';
import {
  computeTargetOmegaDeg,
  DEFAULT_SPIN_CONFIG,
  stepChakraSpin,
} from './spin';

describe('Sudarshana Chakra Loader Spin Physics & SVG Builder', () => {
  it('stays completely motionless at p = 0 over 2 seconds (omega(0) = 0, delta = 0)', () => {
    expect(computeTargetOmegaDeg(0)).toBe(0);
    expect(computeTargetOmegaDeg(0.0005)).toBe(0);

    let state = { angleDeg: 0, omegaDegPerSec: 0 };
    for (let i = 0; i < 120; i++) {
      state = stepChakraSpin(state, 0, 1 / 60, DEFAULT_SPIN_CONFIG);
    }
    expect(state.omegaDegPerSec).toBe(0);
    expect(state.angleDeg).toBe(0);
  });

  it('produces strictly increasing angular speed for p in {0.1, 0.25, 0.5, 0.75, 1.0} within hard cap', () => {
    const samples = [0.1, 0.25, 0.5, 0.75, 1.0].map((p) => computeTargetOmegaDeg(p));
    for (let i = 1; i < samples.length; i++) {
      expect(samples[i]).toBeGreaterThan(samples[i - 1]);
    }
    expect(samples[samples.length - 1]).toBeLessThanOrEqual(DEFAULT_SPIN_CONFIG.omegaHardCapDeg);
    expect(samples[samples.length - 1]).toBe(DEFAULT_SPIN_CONFIG.omegaMaxDeg);
  });

  it('matches final integrated angle within 1 degree between 60 Hz and 144 Hz', () => {
    const sim = (hz: number) => {
      const dt = 1 / hz;
      const totalSteps = Math.round(2.0 * hz);
      let s = { angleDeg: 0, omegaDegPerSec: 0 };
      for (let i = 0; i < totalSteps; i++) {
        s = stepChakraSpin(s, 0.75, dt, DEFAULT_SPIN_CONFIG);
      }
      return s.angleDeg;
    };

    const a60 = sim(60);
    const a144 = sim(144);
    expect(Math.abs(a60 - a144)).toBeLessThan(1.0);
  });

  it('ensures loader progress tracking is strictly monotonic', () => {
    loaderProgress.setStage('shell', 1);
    const s0 = loaderProgress.getRealProgress();
    loaderProgress.setStage('bundle', 1);
    const s1 = loaderProgress.getRealProgress();
    loaderProgress.setStage('shell', 0.2); // Should NEVER decrease realProgress
    const s2 = loaderProgress.getRealProgress();
    loaderProgress.setStage('github', 1);
    const s3 = loaderProgress.getRealProgress();
    expect(s1).toBeGreaterThan(s0);
    expect(s2).toBe(s1);
    expect(s3).toBeGreaterThanOrEqual(s2);
  });

  it('generates deterministic parametric Chakra v2 SVG with 12-fold symmetry, 108 teeth, flame tongues, lotus hub, and v1 rollback', () => {
    const svg1 = buildChakra({ N: 12, size: 640, detail: 3, includeRing: true, includeTrail: true });
    const svg2 = buildChakra({ N: 12, size: 640, detail: 3, includeRing: true, includeTrail: true });
    expect(svg1).toBe(svg2);
    expect(svg1).toContain('viewBox="-500 -500 1000 1000"');
    expect(svg1).toContain('data-style="v2"');
    expect(svg1).toContain('data-arms="12"');
    expect(svg1.match(/data-tick="/g)?.length).toBe(108);
    expect(svg1.match(/href="#dwarka-blade"/g)?.length).toBe(12);
    expect(svg1.match(/href="#dwarka-tongue"/g)?.length).toBe(12);
    expect(svg1.match(/href="#dwarka-hub-outer-petal"/g)?.length).toBe(8);
    expect(svg1.match(/href="#dwarka-hub-inner-petal"/g)?.length).toBe(8);
    expect(svg1).toContain('dwarka-layer-rim');
    expect(svg1).toContain('dwarka-chakra-hub');
    expect(svg1).toContain('dwarka-chakra-trail-1');
    expect(svg1).toContain('dwarka-chakra-trail-2');
    expect(svg1).not.toContain('feGaussianBlur');
    expect(svg1).not.toContain('mix-blend-mode');

    const backLean = buildChakra({ TEETH_LEAN: 'back', detail: 3 });
    expect(backLean).not.toBe(svg1);

    const emblem = buildChakra({ N: 12, size: 256, detail: 2, includeRing: false, includeTrail: false });
    expect(emblem).toContain('data-detail="2"');
    expect(emblem).not.toContain('dwarka-chakra-ring');
    expect(emblem).toContain('dwarka-tongue');
    expect(emblem).not.toContain('chakra-detail-3');

    const favicon = buildChakra({ size: 32, detail: 1, includeRing: false, includeTrail: false });
    expect(favicon).toContain('data-arms="8"');
    expect(favicon).toContain('data-detail="1"');
    expect(favicon).not.toContain('dwarka-tongue');

    const mirrored = buildChakra({ N: 12, MIRROR: true });
    expect(mirrored).toContain('transform="scale(-1,1)"');

    const legacyV1 = buildChakra({ CHAKRA_STYLE: 'v1', N: 11, detail: 3 });
    expect(legacyV1).toContain('data-style="v1"');
    expect(legacyV1).toContain('dwarka-petal');

    const wm = renderDwarkaWordmarkSvg();
    expect(wm).toContain('role="img"');
    expect(wm).toContain('aria-label="Dwarka"');
    expect(wm).toContain('dwarka-wm-bar');
    expect(WORDMARK_INK_ASPECT).toBeGreaterThanOrEqual(3.2);
    expect(WORDMARK_INK_ASPECT).toBeLessThanOrEqual(3.8);
  });
});
