import { resolveRepoTechIcon } from '../components/TechIcons';
import {
  getEffectiveCodebaseKb,
  sortReposByRank,
  UNIQUE_REPO_PALETTE,
} from '../dwarka/landmarks';
import { generate, hashString, signedDistPoly } from '../dwarka/plan';
import type {
  BuildingCategory,
  CityBuilding,
  CityDistrict,
  CityModel,
  GitHubProfile,
  GitHubRepoRecord,
  IslandSizeCategory,
} from '../types/github';

export { getEffectiveCodebaseKb, UNIQUE_REPO_PALETTE };

export const DISTRICT_LABELS: Record<CityDistrict, string> = {
  cbd: 'Royal Palace Citadel',
  startup: 'Council & Royal Quarter',
  tech: 'Harbour Quarter',
  research: 'Gurukula & Scholars',
  residential: 'Residential Quarters',
  industrial: 'Harbour & Granary',
  recreation: 'Stepped Tanks & Gardens',
  energy: 'Fortified Walls',
};

export function signedDistanceToIsland(
  x: number,
  z: number,
  poly: Array<[number, number]>
): number {
  return signedDistPoly(x, z, poly);
}

export function getElevationAt(_x: number, _z: number): number {
  return 0;
}

export function classifyCodebaseSize(repoSizeKb: number): BuildingCategory {
  if (repoSizeKb < 200) return 'small-house';
  if (repoSizeKb < 1000) return 'modern-villa';
  if (repoSizeKb < 3200) return 'medium-commercial';
  if (repoSizeKb < 5000) return 'large-commercial';
  if (repoSizeKb < 10000) return 'office-tower';
  if (repoSizeKb < 20000) return 'skyscraper';
  return 'landmark-skyscraper';
}

export function formatBuildingCategory(cat: BuildingCategory): string {
  switch (cat) {
    case 'small-house':
      return 'Courtyard Dwelling';
    case 'modern-villa':
      return 'Pillared Residence';
    case 'medium-commercial':
      return 'Market Pavilion';
    case 'large-commercial':
      return 'Sacred Tank / Hall';
    case 'office-tower':
      return 'Fortified Gatehouse';
    case 'skyscraper':
      return 'Royal Assembly Hall';
    case 'landmark-skyscraper':
      return 'Royal Palace';
  }
}

export function getLanguageAccent(language: string | null, archived: boolean): string {
  if (archived) return '#64748b';
  switch ((language || '').toLowerCase()) {
    case 'typescript':
      return '#0ea5e9';
    case 'python':
      return '#3b82f6';
    case 'javascript':
      return '#eab308';
    case 'html':
    case 'css':
      return '#f97316';
    case 'rust':
    case 'go':
    case 'c++':
    case 'c':
      return '#14b8a6';
    default:
      return '#6366f1';
  }
}

function mapZoneToDistrict(zone: 1 | 2 | 3 | 4 | 5): CityDistrict {
  switch (zone) {
    case 1:
      return 'cbd';
    case 2:
      return 'startup';
    case 3:
      return 'residential';
    case 4:
      return 'tech';
    case 5:
      return 'energy';
  }
}

export function computeCodebaseDimensions(
  repo: GitHubRepoRecord,
  maxRepoKb: number
): {
  category: BuildingCategory;
  normalizedScale: number;
  width: number;
  depth: number;
  height: number;
  floors: number;
} {
  const kb = getEffectiveCodebaseKb(repo);
  const maxRef = Math.max(22000, maxRepoKb, 100);
  const normLog = Math.log(1 + kb) / Math.log(1 + maxRef);
  const normalizedScale = Math.min(1, Math.max(0.14, 0.14 + normLog * 0.86));
  const category = classifyCodebaseSize(kb);
  return {
    category,
    normalizedScale,
    width: 1.8 + normLog * 1.6,
    depth: 1.6 + normLog * 1.4,
    height: 1.5 + normLog * 3.5,
    floors: Math.max(1, Math.round(2 + normLog * 10)),
  };
}

/**
 * Builds the unified `CityModel` backed by the pure seeded Dwarka master planner `generate()`.
 */
export function buildCityModel(
  owner: GitHubProfile,
  repos: GitHubRepoRecord[],
  options?: { includeForks?: boolean; seed?: number | string; sizeCategory?: IslandSizeCategory }
): CityModel {
  const visibleRepos = options?.includeForks ? repos : repos.filter((r) => !r.isFork);
  const sortedRepos = sortReposByRank(visibleRepos);
  const repoMap = new Map<number, GitHubRepoRecord>();
  sortedRepos.forEach((r) => repoMap.set(r.id, r));
  const maxRepoKb = Math.max(0, ...sortedRepos.map((r) => getEffectiveCodebaseKb(r)));

  const seedInput =
    options?.seed !== undefined ? options.seed : hashString(owner.login || 'narayan-nkj');
  const plan = generate(seedInput, visibleRepos, options?.sizeCategory);

  let reservedAssigned = 0;
  const buildings: CityBuilding[] = plan.buildings.map((db, idx) => {
    const repo = db.repoId !== null ? repoMap.get(db.repoId) ?? null : null;
    const isOccupied = Boolean(repo && db.isLandmark);
    const isReservedSlot =
      !isOccupied &&
      (db.archetype === 'courtyard-house-c' ||
        (db.archetype === 'courtyard-house-b' && idx % 4 === 0 && reservedAssigned < 10));
    if (isReservedSlot) reservedAssigned++;

    const kb = repo ? getEffectiveCodebaseKb(repo) : 400;
    const maxRef = Math.max(22000, maxRepoKb, 100);
    const normLog = Math.log(1 + kb) / Math.log(1 + maxRef);

    return {
      buildingId: db.id,
      repositoryId: repo?.id ?? null,
      repositoryName: repo?.name ?? null,
      displayName: repo ? repo.name : isReservedSlot ? 'Reserved Courtyard Plot' : db.landmarkRole ?? 'Courtyard Residence',
      position: [db.x, db.y, db.z],
      rotationY: db.rotationY,
      footprintWidth: db.width,
      footprintDepth: db.depth,
      buildingHeight: db.height,
      floors: db.storeys,
      buildingType: repo
        ? db.landmarkRank === 1
          ? 'landmark-skyscraper'
          : db.landmarkRank && db.landmarkRank <= 3
            ? 'skyscraper'
            : 'office-tower'
        : db.archetype === 'courtyard-house-c'
          ? 'modern-villa'
          : 'small-house',
      archStyle: 'civic-landmark',
      sourceCodeBytes: repo ? repo.sourceCodeBytes ?? repo.repoSizeKb * 1024 : null,
      sourceFileCount: repo?.sourceFileCount ?? null,
      normalizedScale: repo ? Math.min(1, Math.max(0.14, 0.14 + normLog * 0.86)) : 0.25,
      isOccupied,
      isReservedSlot,
      district: mapZoneToDistrict(db.zone),
      projectMarker: {
        techIcon: repo ? resolveRepoTechIcon(repo) : 'code',
        accent: db.accent ?? '#94a3b8',
      },
      housingUnits: db.zone === 3 && !isOccupied ? db.storeys : 0,
      toneShift: 0,
      zone: `zone-${db.zone}`,
      dwarkaArchetype: db.archetype,
      landmarkRole: db.landmarkRole,
      landmarkRank: db.landmarkRank,
      repositoryUrl: repo?.htmlUrl ?? null,
      repo,
    };
  });

  const occupied = buildings.filter((b) => b.isOccupied);
  const reservedEmpty = buildings.filter((b) => !b.isOccupied && b.isReservedSlot);

  const langTotals = new Map<string, { bytes: number; repoCount: number }>();
  let totalSourceBytes = 0;
  for (const r of sortedRepos) {
    totalSourceBytes += r.sourceCodeBytes ?? r.repoSizeKb * 1024;
    for (const [lang, bytes] of Object.entries(r.languages || {})) {
      const cur = langTotals.get(lang) ?? { bytes: 0, repoCount: 0 };
      langTotals.set(lang, { bytes: cur.bytes + bytes, repoCount: cur.repoCount + 1 });
    }
    if (Object.keys(r.languages || {}).length === 0 && r.language) {
      const cur = langTotals.get(r.language) ?? { bytes: 0, repoCount: 0 };
      langTotals.set(r.language, { bytes: cur.bytes, repoCount: cur.repoCount + 1 });
    }
  }

  return {
    owner,
    buildings,
    blocks: [],
    roads: plan.avenues.map((av) => ({
      start: av.start,
      end: av.end,
      width: av.width,
    })),
    curvedRoads: [],
    terrainZones: [],
    roadXLines: [],
    roadZLines: [],
    parks: [],
    turbines: [],
    trees: plan.trees.map((t) => ({
      x: t.x,
      z: t.z,
      scale: t.scale,
      kind: t.kind === 'coconut-palm' ? 'palm' : 'round',
    })),
    streetlights: plan.lampPositions.map((lp) => [lp.x, lp.z]),
    benches: [],
    parkedCars: [],
    roundabouts: [],
    trafficLights: [],
    carRoutes: [],
    islandPerimeter: plan.coastline,
    islandSeed: plan.seed,
    islandSizeCategory: plan.sizeClass,
    islandSlabScale: plan.sizeFactorK,
    dwarkaPlan: plan,
    islandBounds: plan.bounds,
    stats: {
      totalBuildings: buildings.length,
      occupiedCount: occupied.length,
      reservedEmptyCount: reservedEmpty.length,
      totalSourceBytes,
      maxSourceBytes: Math.max(0, ...sortedRepos.map((r) => r.sourceCodeBytes ?? 0)),
      languages: Array.from(langTotals.entries())
        .map(([name, info]) => ({ name, bytes: info.bytes, repoCount: info.repoCount }))
        .sort((a, b) => b.bytes - a.bytes),
    },
  };
}
