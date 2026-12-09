import { beforeEach, describe, expect, it } from 'vitest';
import {
  buildCityModel,
  classifyCodebaseSize,
  computeCodebaseDimensions,
  signedDistanceToIsland,
} from './cityModel';
import { GITHUB_PROFILE_SNAPSHOT, GITHUB_REPOS_SNAPSHOT } from './githubSnapshot';
import { filterSourceTree, isSourceCodePath, parseLinkNextUrl } from '../services/github';
import type { GitHubRepoRecord } from '../types/github';

describe('Codebase analyzer, Dwarka landmark binding & size scaling', () => {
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

  it('excludes node_modules, vendor, build output, lockfiles & binaries from source tree size', () => {
    expect(isSourceCodePath('src/index.ts')).toBe(true);
    expect(isSourceCodePath('node_modules/react/index.js')).toBe(false);
    expect(isSourceCodePath('dist/assets/bundle.min.js')).toBe(false);
    expect(isSourceCodePath('package-lock.json')).toBe(false);
    expect(isSourceCodePath('assets/preview.png')).toBe(false);

    const summary = filterSourceTree([
      { path: 'src/app.tsx', type: 'blob', size: 24000 },
      { path: 'node_modules/three/three.js', type: 'blob', size: 900000 },
      { path: 'dist/index.js', type: 'blob', size: 400000 },
      { path: 'package-lock.json', type: 'blob', size: 150000 },
      { path: 'backend/main.py', type: 'blob', size: 18000 },
    ]);
    expect(summary.sourceCodeBytes).toBe(42000);
    expect(summary.sourceFileCount).toBe(2);
    expect(
      parseLinkNextUrl('<https://api.github.com/u?page=2>; rel="next"')
    ).toContain('page=2');
  });

  it('scales buildings strictly by analyzed codebase size (KB), never commits', () => {
    expect(classifyCodebaseSize(45)).toBe('small-house');
    expect(classifyCodebaseSize(520)).toBe('modern-villa');
    expect(classifyCodebaseSize(2100)).toBe('medium-commercial');
    expect(classifyCodebaseSize(4200)).toBe('large-commercial');
    expect(classifyCodebaseSize(7500)).toBe('office-tower');
    expect(classifyCodebaseSize(15000)).toBe('skyscraper');
    expect(classifyCodebaseSize(25000)).toBe('landmark-skyscraper');

    const smallRepo = GITHUB_REPOS_SNAPSHOT.find((r) => r.name === 'Taskflow')!;
    const largeRepo = GITHUB_REPOS_SNAPSHOT.find((r) => r.name === 'SAGAR-SonarVision')!;
    const sDims = computeCodebaseDimensions(smallRepo, 25000);
    const lDims = computeCodebaseDimensions(largeRepo, 25000);
    expect(lDims.height).toBeGreaterThan(sDims.height);
    expect(lDims.width).toBeGreaterThan(sDims.width);
  });

  it('maps repos to Dwarka landmarks excluding forks by default with persistent unique colors', () => {
    const model1 = buildCityModel(GITHUB_PROFILE_SNAPSHOT, GITHUB_REPOS_SNAPSHOT, { seed: 42 });
    const nonForkRepos = GITHUB_REPOS_SNAPSHOT.filter((r) => !r.isFork);

    expect(model1.owner.login).toBe('narayan-nkj');
    expect(model1.stats.occupiedCount).toBe(nonForkRepos.length);
    expect(model1.stats.reservedEmptyCount).toBeGreaterThan(0);

    const occupied1 = model1.buildings.filter((b) => b.isOccupied);
    const uniqueAccents1 = new Set(occupied1.map((b) => b.projectMarker.accent));
    expect(uniqueAccents1.size).toBe(occupied1.length);

    const modelWithForks = buildCityModel(GITHUB_PROFILE_SNAPSHOT, GITHUB_REPOS_SNAPSHOT, {
      includeForks: true,
      seed: 42,
    });
    expect(modelWithForks.stats.occupiedCount).toBe(GITHUB_REPOS_SNAPSHOT.length);

    const chakra1 = model1.buildings.find((b) => b.repositoryName === 'CHAKRA-DPI-AWS');
    expect(chakra1?.isOccupied).toBe(true);

    const newRepo: GitHubRepoRecord = {
      ...nonForkRepos[0],
      id: 987654321,
      name: 'micro-experiment',
      fullName: 'narayan-nkj/micro-experiment',
      isFork: false,
      repoSizeKb: 42,
      sourceCodeBytes: 18_000,
      sourceFileCount: 6,
      languages: { Python: 18_000 },
    };
    const model2 = buildCityModel(GITHUB_PROFILE_SNAPSHOT, [...GITHUB_REPOS_SNAPSHOT, newRepo], {
      seed: 42,
    });
    const chakra2 = model2.buildings.find((b) => b.repositoryName === 'CHAKRA-DPI-AWS');
    const added = model2.buildings.find((b) => b.repositoryName === 'micro-experiment');

    expect(chakra2?.projectMarker.accent).toBe(chakra1?.projectMarker.accent);
    expect(added?.isOccupied).toBe(true);
  });

  it('generates distinct small, medium, large, and extra-large Dwarka islands while preserving all repos', () => {
    const nonForkRepos = GITHUB_REPOS_SNAPSHOT.filter((r) => !r.isFork);

    const smallModel = buildCityModel(GITHUB_PROFILE_SNAPSHOT, GITHUB_REPOS_SNAPSHOT, {
      seed: 4242,
      sizeCategory: 'small',
    });
    const medModel = buildCityModel(GITHUB_PROFILE_SNAPSHOT, GITHUB_REPOS_SNAPSHOT, {
      seed: 4242,
      sizeCategory: 'medium',
    });
    const largeModel = buildCityModel(GITHUB_PROFILE_SNAPSHOT, GITHUB_REPOS_SNAPSHOT, {
      seed: 4242,
      sizeCategory: 'large',
    });
    const xlModel = buildCityModel(GITHUB_PROFILE_SNAPSHOT, GITHUB_REPOS_SNAPSHOT, {
      seed: 4242,
      sizeCategory: 'extra-large',
    });

    expect(smallModel.islandSizeCategory).toBe('small');
    expect(medModel.islandSizeCategory).toBe('medium');
    expect(largeModel.islandSizeCategory).toBe('large');
    expect(xlModel.islandSizeCategory).toBe('extra-large');

    expect(medModel.islandBounds.width).toBeGreaterThan(smallModel.islandBounds.width + 8);
    expect(largeModel.islandBounds.width).toBeGreaterThan(medModel.islandBounds.width + 8);
    expect(xlModel.islandBounds.width).toBeGreaterThan(largeModel.islandBounds.width + 4);

    for (const m of [smallModel, medModel, largeModel, xlModel]) {
      expect(m.stats.occupiedCount).toBe(nonForkRepos.length);
      for (const p of m.buildings) {
        if (p.dwarkaArchetype === 'deepastambha' || p.dwarkaArchetype === 'granary' || p.dwarkaArchetype === 'dvara-gate') {
          continue;
        }
        expect(signedDistanceToIsland(p.position[0], p.position[2], m.islandPerimeter)).toBeLessThan(-0.5);
      }
    }

    const repeatSmall = buildCityModel(GITHUB_PROFILE_SNAPSHOT, GITHUB_REPOS_SNAPSHOT, {
      seed: 4242,
      sizeCategory: 'small',
    });
    expect(repeatSmall.islandBounds).toEqual(smallModel.islandBounds);
    expect(repeatSmall.islandPerimeter).toEqual(smallModel.islandPerimeter);
  });
});
