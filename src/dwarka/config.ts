import type { IslandSizeCategory } from '../types/github';

export interface SizeClassSpec {
  id: IslandSizeCategory;
  shortLabel: 'S' | 'M' | 'L' | 'XL';
  weight: number;
  kMin: number;
  kMax: number;
}

/**
 * Tunable configuration for procedural Dwarka generation, divine layer,
 * ambient life, performance budgets, and forbidden modern archetypes.
 */
export const DWARKA_CONFIG = {
  /** Base island radius R (world units) before size factor k scaling. */
  BASE_RADIUS_R: 46,

  /** Coastline aspect ratio (Rx / R, Rz / R) preserving isometric framing. */
  AXIS_RATIO_X: 1.16,
  AXIS_RATIO_Z: 0.80,

  /** Fixed central Royal Palace citadel courtyard half-size (never shrinks with k). */
  PRECINCT_HALF_SIZE: 6.8,

  /** Central Royal Palace height multiplier relative to second-tallest civic landmark. */
  TEMPLE_HEIGHT_MIN_MULT: 1.55,
  TEMPLE_HEIGHT_MAX_MULT: 2.35,
  TEMPLE_HEIGHT_TARGET_MULT: 1.88,

  /** Size class distribution & k ranges relative to base radius R (smooth, bounded variation). */
  SIZE_CLASSES: [
    { id: 'small', shortLabel: 'S', weight: 0.22, kMin: 0.78, kMax: 0.90 },
    { id: 'medium', shortLabel: 'M', weight: 0.43, kMin: 0.90, kMax: 1.05 },
    { id: 'large', shortLabel: 'L', weight: 0.25, kMin: 1.05, kMax: 1.18 },
    { id: 'extra-large', shortLabel: 'XL', weight: 0.10, kMin: 1.18, kMax: 1.28 },
  ] as readonly SizeClassSpec[],

  /** Maximum seed retries if a placement rule check fails. */
  MAX_SEED_RETRIES: 20,

  /** Minimum spacing multiplier relative to combined/max landmark footprint radius. */
  LANDMARK_SPACING_MULT: 1.45,

  /** Elevated Royal Citadel terrace height (world units above city ground terrace). */
  ACROPOLIS_ELEVATION: 0.46,

  /** Evening lamp light, beacon flame & flag animation layer (paused by pause / reduced motion). */
  DIVINE_LAYER: {
    enabled: true,
    haloRings: 0,
    haloMinOpacity: 0.0,
    haloMaxOpacity: 0.0,
    haloPeriodSec: 8.0,
    rayCount: 0,
    rayMaxOpacity: 0.0,
    rayPeriodSec: 240.0,
    lampMaxCount: 150,
    lampTwinkleMinHz: 0.2,
    lampTwinkleMaxHz: 0.6,
    aartiIntervalSec: 20.0,
    aartiSweepSec: 4.0,
    flagFlutterDeg: 6.0,
    flagPeriodMinSec: 1.2,
    flagPeriodMaxSec: 2.0,
  },

  /** Ambient ancient city life (chariots, cows, elephants, peacocks; zero humans). */
  AMBIENT_LIFE: {
    enabled: true,
    maxItems: 24,
    maxChariots: 6,
    maxCows: 6,
    maxElephants: 4,
    maxPeacocks: 4,
  },

  /** Sea ripple & ship motion tunables. */
  SEA_AND_SHIPS: {
    rippleRingCount: 4,
    rippleMaxOpacity: 0.18,
    shipMinSpeed: 0.2,
    shipMaxSpeed: 0.5,
  },

  /** Performance & line-segment budget guardrails. */
  PERFORMANCE: {
    maxGenerationMsXL: 600,
    /** Measured baseline before-city segment count ~58,000; 1.25x = 72,500. */
    maxLineSegments: 70000,
  },

  /** Reverent artistic interpretation disclaimer required in UI and docs. */
  ABOUT_LINE:
    'Dwarka, an artistic interpretation inspired by the legends of the city of Lord Krishna.',
} as const;

/**
 * Blocklist of modern archetypes and terms that must NEVER appear in the Dwarka
 * archetype registry or generated scene graph.
 */
export const FORBIDDEN_ARCHETYPES = [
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
  'roundabout_markings',
  'power_line',
  'tower-podium-crown',
  'tower-cylindrical',
  'stepped-commercial',
  'midrise-curtainwall',
  'midrise-balcony',
  'tech-datacenter',
  'warehouse-sawtooth',
  'house-gable-garage',
  'house-hipped-villa',
  'house-flat-modern',
  'rowhouse-row',
  'townhouse',
  'apt-midrise',
  'apt-courtyard',
  'apt-slab',
  'mixed-use-awning',
  'silo-barn',
  'basketball-court',
  'stadium-track',
  'baseball-field',
  'parking-lot',
  'solar-farm',
  'water-plant',
  'playground',
  'clinic-plaza',
  'bus-hub',
  'rocket',
  'blimp',
  'balloon',
  'monorail',
  'plane',
  'lighthouse',
  'modern-pier',
] as const;

export type DwarkaArchetypeId =
  | 'royal-palace'
  | 'sudharma-sabha'
  | 'deepastambha'
  | 'dvara-gate'
  | 'torana'
  | 'kunda'
  | 'haat-market'
  | 'gurukula'
  | 'granary'
  | 'courtyard-house-a'
  | 'courtyard-house-b'
  | 'courtyard-house-c'
  | 'palace-wing'
  | 'hilltop-shrine'
  | 'watchtower-bastion'
  | 'secondary-kunda'
  | 'rest-house';

export const DWARKA_ARCHETYPE_REGISTRY: readonly DwarkaArchetypeId[] = [
  'royal-palace',
  'sudharma-sabha',
  'deepastambha',
  'dvara-gate',
  'torana',
  'kunda',
  'haat-market',
  'gurukula',
  'granary',
  'courtyard-house-a',
  'courtyard-house-b',
  'courtyard-house-c',
  'palace-wing',
  'hilltop-shrine',
  'watchtower-bastion',
  'secondary-kunda',
  'rest-house',
] as const;
