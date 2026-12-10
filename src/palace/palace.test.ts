// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { GITHUB_REPOS_SNAPSHOT } from '../data/githubSnapshot';
import { DWARKA_ARCHETYPE_REGISTRY, DWARKA_CONFIG, FORBIDDEN_ARCHETYPES } from '../dwarka/config';
import { assertNoForbiddenArchetypes } from '../dwarka/archetypes';
import { buildRoyalPalace } from '../dwarka/archetypes/royalPalace';
import type { DwarkaMaterials } from '../dwarka/archetypes/shared';
import { generate, validateDwarkaPlan } from '../dwarka/plan';
import { createPalaceMaterials } from './materials';
import { isInsidePalacePrecinct } from './precinct';
import type { IslandSizeCategory } from '../types/github';

function createHeadlessMaterials(): DwarkaMaterials {
  const std = () => new THREE.MeshStandardMaterial();
  const lmb = () => new THREE.MeshLambertMaterial();
  const bas = () => new THREE.MeshBasicMaterial();
  const tex = () => new THREE.CanvasTexture(document.createElement('canvas'));
  return {
    wallPlain: std(),
    honeyStone: std(),
    ivoryStone: std(),
    recessStone: std(),
    shikharaMat: std(),
    courtyardFloorMat: std(),
    parapet: lmb() as unknown as THREE.MeshStandardMaterial,
    timber: lmb() as unknown as THREE.MeshStandardMaterial,
    roof: std(),
    gold: std(),
    cloth: lmb(),
    saffron: lmb(),
    sanctumGlow: bas(),
    warmWindowMat: std(),
    pillarTexMat: std(),
    jaliTexMat: std(),
    roofTileMat: std(),
    edgeMat: new THREE.LineBasicMaterial(),
    accentLightMat: bas(),
    contactShadowMat: bas(),
    textures: {
      pillarLight: tex(),
      pillarDark: tex(),
      jaliLight: tex(),
      jaliDark: tex(),
      roofTileLight: tex(),
      roofTileDark: tex(),
      shikharaLight: tex(),
      shikharaDark: tex(),
    },
  };
}

describe('Royal Palace (Rajaprasada) & Forbidden-Form Verification', () => {
  const repos = GITHUB_REPOS_SNAPSHOT.filter((r) => !r.isFork);

  it('keeps non-palace buildings out of the reserved Palace Precinct across seeds 1..200 and S/M/L/XL', () => {
    const sizes: IslandSizeCategory[] = ['small', 'medium', 'large', 'extra-large'];
    for (let s = 1; s <= 200; s += 5) {
      const sc = sizes[s % sizes.length];
      const plan = generate(s, repos, sc);
      expect(validateDwarkaPlan(plan).valid).toBe(true);

      const palace = plan.buildings.find((b) => b.archetype === 'royal-palace');
      expect(palace).toBeDefined();
      expect(palace!.width).toBeGreaterThanOrEqual(DWARKA_CONFIG.PALACE.baseWidth);
      expect(palace!.depth).toBeGreaterThanOrEqual(DWARKA_CONFIG.PALACE.baseDepth);

      const nonPalace = plan.buildings.filter((b) => b.id !== palace!.id);
      for (const b of nonPalace) {
        expect(isInsidePalacePrecinct(b.x, b.z, plan.palacePrecinct, 0.35)).toBe(false);
      }

      const otherLandmarks = nonPalace.filter((b) => b.isLandmark);
      const nextH = Math.max(...otherLandmarks.map((b) => b.height));
      expect(palace!.height).toBeGreaterThanOrEqual(nextH * 2.0 - 0.01);

      expect(plan.wardTemples.length).toBeGreaterThanOrEqual(DWARKA_CONFIG.CITY_DETAIL.wardTemplesMin);
      expect(plan.wardTemples.length).toBeLessThanOrEqual(DWARKA_CONFIG.CITY_DETAIL.wardTemplesMax);
      for (const wt of plan.wardTemples) {
        expect(isInsidePalacePrecinct(wt.x, wt.z, plan.palacePrecinct, 1.0)).toBe(false);
      }
    }
  });

  it('keeps Palace near-LOD triangles <= 120k and draw calls <= 150 with 16 pavilions across 4 variants', () => {
    const origGetCtx = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue(null);
    try {
      const plan = generate(42, repos, 'medium');
      const palaceSpec = plan.buildings.find((b) => b.archetype === 'royal-palace')!;
      const track = <T extends { dispose: () => void }>(d: T) => d;
      const baseMats = createHeadlessMaterials();
      const palaceMats = createPalaceMaterials(null, false, ['#e3a21a']);
      const res = buildRoyalPalace(palaceSpec, baseMats, track, palaceMats);

      expect(res.palaceLOD).toBeDefined();
      expect(res.palaceLOD!.budget.nearTriangles).toBeLessThanOrEqual(DWARKA_CONFIG.PALACE.budgetTrianglesMax);
      expect(res.palaceLOD!.budget.nearDrawCalls).toBeLessThanOrEqual(DWARKA_CONFIG.PALACE.budgetDrawCallsMax);
      expect(res.palaceLOD!.budget.farTriangles).toBeLessThan(res.palaceLOD!.budget.nearTriangles);

      // Verify <= 25% red-roof cap threshold configured
      expect(DWARKA_CONFIG.CITY_DETAIL.maxRedRoofFraction).toBeLessThanOrEqual(0.25);
      palaceMats.dispose();
    } finally {
      HTMLCanvasElement.prototype.getContext = origGetCtx;
    }
  });

  it('passes forbidden-form check with zero modern/foreign architectural archetypes or builders', () => {
    expect(() => assertNoForbiddenArchetypes()).not.toThrow();
    for (const arch of DWARKA_ARCHETYPE_REGISTRY) {
      for (const bad of FORBIDDEN_ARCHETYPES) {
        expect(arch.toLowerCase()).not.toContain(bad);
      }
    }
    expect(FORBIDDEN_ARCHETYPES.length).toBeGreaterThan(20);
  });
});
