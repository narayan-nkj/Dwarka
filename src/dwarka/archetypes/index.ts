import {
  DWARKA_ARCHETYPE_REGISTRY,
  FORBIDDEN_ARCHETYPES,
  type DwarkaArchetypeId,
} from '../config';
import type { PalacePBRMaterials } from '../../palace/materials';
import type { DwarkaBuildingSpec } from '../types';
import { buildCivicOrExtraArchetype } from './civicVariants';
import { buildDeepastambha } from './deepastambha';
import { buildDvaraGate } from './dvaraGate';
import { buildGurukula } from './gurukula';
import { buildHaatMarket } from './haatMarket';
import { buildKundaTank } from './kundaTank';
import { buildRoyalPalace } from './royalPalace';
import type { ArchetypeBuildResult, DwarkaMaterials, TrackFn } from './shared';
import { buildSudharmaSabha } from './sudharmaSabha';

export type ArchetypeBuilderFn = (
  bldg: DwarkaBuildingSpec,
  mats: DwarkaMaterials,
  track: TrackFn,
  ctx: { ownerLabel: string; isDark: boolean; palaceMats?: PalacePBRMaterials | null }
) => ArchetypeBuildResult;

export const ARCHETYPE_BUILDERS: Record<DwarkaArchetypeId, ArchetypeBuilderFn> = {
  'royal-palace': (b, m, t, ctx) => buildRoyalPalace(b, m, t, ctx.palaceMats),
  'sudharma-sabha': (b, m, t) => buildSudharmaSabha(b, m, t),
  deepastambha: (b, m, t) => buildDeepastambha(b, m, t),
  'dvara-gate': (b, m, t, ctx) => buildDvaraGate(b, m, t, ctx.ownerLabel, ctx.isDark, true),
  torana: (b, m, t) => buildCivicOrExtraArchetype(b, m, t),
  kunda: (b, m, t) => buildKundaTank(b, m, t),
  'haat-market': (b, m, t) => buildHaatMarket(b, m, t),
  gurukula: (b, m, t) => buildGurukula(b, m, t),
  granary: (b, m, t) => buildCivicOrExtraArchetype(b, m, t),
  'courtyard-house-a': (b, m, t) => buildCivicOrExtraArchetype(b, m, t),
  'courtyard-house-b': (b, m, t) => buildCivicOrExtraArchetype(b, m, t),
  'courtyard-house-c': (b, m, t) => buildCivicOrExtraArchetype(b, m, t),
  'palace-wing': (b, m, t) => buildCivicOrExtraArchetype(b, m, t),
  'hilltop-shrine': (b, m, t) => buildCivicOrExtraArchetype(b, m, t),
  'ward-temple': (b, m, t) => buildCivicOrExtraArchetype(b, m, t),
  'watchtower-bastion': (b, m, t) => buildCivicOrExtraArchetype(b, m, t),
  'secondary-kunda': (b, m, t) => buildCivicOrExtraArchetype(b, m, t),
  'rest-house': (b, m, t) => buildCivicOrExtraArchetype(b, m, t),
};

/**
 * Build-time and test-time guard verifying zero forbidden modern archetypes appear in the registry.
 */
export function assertNoForbiddenArchetypes(): void {
  const forbiddenSet = new Set<string>(FORBIDDEN_ARCHETYPES);
  const registryKeys = new Set<string>([
    ...DWARKA_ARCHETYPE_REGISTRY,
    ...Object.keys(ARCHETYPE_BUILDERS),
  ]);
  for (const key of registryKeys) {
    const lower = key.toLowerCase();
    if (forbiddenSet.has(lower)) {
      throw new Error(`Forbidden modern archetype in registry: ${key}`);
    }
    for (const term of FORBIDDEN_ARCHETYPES) {
      if (lower.includes(term)) {
        throw new Error(`Registry key "${key}" matches forbidden modern term "${term}"`);
      }
    }
  }
}

export function buildLandmarkOrMonument(
  bldg: DwarkaBuildingSpec,
  mats: DwarkaMaterials,
  track: TrackFn,
  ctx: { ownerLabel: string; isDark: boolean; palaceMats?: PalacePBRMaterials | null }
): ArchetypeBuildResult {
  const builder = ARCHETYPE_BUILDERS[bldg.archetype];
  if (!builder) {
    return buildCivicOrExtraArchetype(bldg, mats, track);
  }
  return builder(bldg, mats, track, ctx);
}
