import { beforeEach, describe, expect, it } from 'vitest';
import { GITHUB_REPOS_SNAPSHOT } from '../data/githubSnapshot';
import type { IslandSizeCategory } from '../types/github';
import { assertNoForbiddenArchetypes } from './archetypes';
import {
  DWARKA_ARCHETYPE_REGISTRY,
  DWARKA_CONFIG,
  FORBIDDEN_ARCHETYPES,
} from './config';
import { generate, getElevationAt, validateDwarkaPlan } from './plan';

describe('Dwarka Master Plan Generator & Blocklist Verification', () => {
  const nonForkRepos = GITHUB_REPOS_SNAPSHOT.filter((r) => !r.isFork);

  beforeEach(() => {
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
        removeItem: (k: string) => store.delete(k),
        clear: () => store.clear(),
      },
    });
  });

  it('passes blocklist test across archetype registry and generated scenes', () => {
    expect(() => assertNoForbiddenArchetypes()).not.toThrow();

    const forbidden = [
      'skyscraper',
      'tower_block',
      'turbine',
      'solar',
      'tank',
      'silo',
      'antenna',
      'mast',
      'billboard',
      'neon',
      'helipad',
      'parking',
      'car',
      'bus',
      'roundabout',
      'power_line',
      ...FORBIDDEN_ARCHETYPES,
    ];

    for (const arch of DWARKA_ARCHETYPE_REGISTRY) {
      for (const bad of forbidden) {
        expect(arch.toLowerCase()).not.toContain(bad);
      }
    }

    const plan = generate(101, nonForkRepos, 'medium');
    for (const b of plan.buildings) {
      for (const bad of forbidden) {
        expect(b.archetype.toLowerCase()).not.toContain(bad);
      }
    }
  });

  it('validates generator invariants across seeds 1 to 200 and all 4 size classes', () => {
    const sizes: IslandSizeCategory[] = ['small', 'medium', 'large', 'extra-large'];
    const seenSizes = new Set<string>();
    const seenRadii = new Set<number>();

    for (let seed = 1; seed <= 200; seed++) {
      const forcedSize = seed <= 40 ? sizes[(seed - 1) % 4] : undefined;
      const plan = generate(seed, nonForkRepos, forcedSize);
      const check = validateDwarkaPlan(plan);
      expect(check.reasons, `Seed ${seed} (${plan.sizeClass}) failed: ${check.reasons.join('; ')}`).toEqual([]);
      expect(check.valid).toBe(true);

      // Wall is closed polygon with 12..24 vertices
      expect(plan.wallPolygon.length).toBeGreaterThanOrEqual(12);
      expect(plan.wallPolygon.length).toBeLessThanOrEqual(24);

      // Gates >= 4, and >= 6 when k > 1.1
      expect(plan.gates.length).toBeGreaterThanOrEqual(4);
      if (plan.sizeFactorK > 1.1) {
        expect(plan.gates.length).toBeGreaterThanOrEqual(6);
      }

      // Ships in configured range
      const moored = plan.ships.filter((s) => s.moored);
      const sailing = plan.ships.filter((s) => !s.moored);
      expect(moored.length).toBeGreaterThanOrEqual(3);
      expect(moored.length).toBeLessThanOrEqual(9);
      expect(sailing.length).toBeGreaterThanOrEqual(2);
      expect(sailing.length).toBeLessThanOrEqual(5);

      // Ward count 4..9
      expect(plan.wardCount).toBeGreaterThanOrEqual(4);
      expect(plan.wardCount).toBeLessThanOrEqual(9);

      // Every repo has exactly 1 landmark
      const landmarks = plan.buildings.filter((b) => b.isLandmark);
      expect(landmarks.length).toBe(nonForkRepos.length);
      expect(new Set(landmarks.map((l) => l.repoId)).size).toBe(nonForkRepos.length);

      // Central Royal Palace at heart of island & tallest royal structure (1.55..2.35x next tallest)
      const palace = landmarks.find((l) => l.archetype === 'royal-palace')!;
      expect(palace).toBeTruthy();
      expect(plan.buildings.some((b) => (b.archetype as string) === 'main-temple')).toBe(false);
      const nextTallest = Math.max(...landmarks.filter((l) => l.id !== palace.id).map((l) => l.height));
      const ratio = palace.height / nextTallest;
      expect(ratio).toBeGreaterThanOrEqual(DWARKA_CONFIG.TEMPLE_HEIGHT_MIN_MULT);
      expect(ratio).toBeLessThanOrEqual(DWARKA_CONFIG.TEMPLE_HEIGHT_MAX_MULT);

      // Central Royal Palace elevated on Citadel terrace, houses seated at exact terrain height
      expect(palace.y).toBeGreaterThan(0);
      expect(getElevationAt(plan, palace.x, palace.z)).toBe(palace.y);
      expect(Math.hypot(palace.x - plan.bounds.centerX, palace.z - plan.bounds.centerZ)).toBeLessThanOrEqual(plan.baseRadiusR * 0.1);
      for (const b of plan.buildings) {
        if (b.archetype !== 'deepastambha' && b.archetype !== 'granary') {
          expect(b.y).toBe(getElevationAt(plan, b.x, b.z));
        }
      }

      // Size factor inside configured range
      const cls = DWARKA_CONFIG.SIZE_CLASSES.find((s) => s.id === plan.sizeClass)!;
      expect(plan.sizeFactorK).toBeGreaterThanOrEqual(cls.kMin);
      expect(plan.sizeFactorK).toBeLessThanOrEqual(cls.kMax);

      // Ambient life cap
      expect(plan.ambientItems.length).toBeLessThanOrEqual(DWARKA_CONFIG.AMBIENT_LIFE.maxItems);

      seenSizes.add(plan.sizeClass);
      seenRadii.add(plan.sizeFactorK);
    }

    expect(seenSizes).toEqual(new Set(sizes));
    expect(seenRadii.size).toBeGreaterThan(100);
  });

  it('is deterministic for the same seed and handles 0, 3, and 10+ repos cleanly', () => {
    const p1 = generate(7777, nonForkRepos, 'large');
    const p2 = generate(7777, nonForkRepos, 'large');
    expect(p1.coastline).toEqual(p2.coastline);
    expect(p1.wallPolygon).toEqual(p2.wallPolygon);
    expect(p1.buildings.map((b) => [b.id, b.x, b.z])).toEqual(
      p2.buildings.map((b) => [b.id, b.x, b.z])
    );

    const emptyPlan = generate(7777, [], 'medium');
    expect(emptyPlan.buildings.filter((b) => b.isLandmark).length).toBe(0);
    expect(emptyPlan.buildings.some((b) => b.archetype === 'royal-palace')).toBe(true);
    expect(emptyPlan.buildings.some((b) => (b.archetype as string) === 'main-temple')).toBe(false);
    expect(validateDwarkaPlan(emptyPlan).valid).toBe(true);

    const fewPlan = generate(7777, nonForkRepos.slice(0, 3), 'small');
    expect(fewPlan.buildings.filter((b) => b.isLandmark).length).toBe(3);
    expect(validateDwarkaPlan(fewPlan).valid).toBe(true);

    const manyPlan = generate(7777, GITHUB_REPOS_SNAPSHOT, 'extra-large');
    expect(manyPlan.buildings.filter((b) => b.isLandmark).length).toBe(GITHUB_REPOS_SNAPSHOT.length);
    expect(validateDwarkaPlan(manyPlan).valid).toBe(true);
    expect(manyPlan.generationTimeMs).toBeLessThan(DWARKA_CONFIG.PERFORMANCE.maxGenerationMsXL);
  });
});
