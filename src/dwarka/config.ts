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

  /** Fixed central Royal Palace (Rajaprasada) precinct half-width (depth 1.25x, never shrinks with k). */
  PRECINCT_HALF_SIZE: 7.4,

  /** Royal Palace (Rajaprasada) reserved compound proportions & performance budgets. */
  PALACE: {
    name: 'Royal Palace (Rajaprasada)',
    hallName: 'Rajasabha',
    baseWidth: 14.0,
    baseDepth: 17.5,
    largeGrowMax: 1.15,
    towerHeightMin: 13.8,
    towerRatioVsNextMin: 2.0,
    mainTempleMaxRatio: 0.78,
    pavilionsCount: 16,
    pavilionVariants: 4,
    pointLightCountMax: 8,
    budgetTrianglesMax: 120000,
    budgetDrawCallsMax: 150,
    tourDurationSec: 14.0,
    aartiIntervalSec: 25.0,
    aartiSweepSec: 4.0,
    royalTokens: {
      ivoryMarble: 0xf5ecdc,
      sandstone: 0xdfb984,
      deepMaroon: 0x782626,
      saffron: 0xd97336,
      warmGold: 0xe3a21a,
    },
  },

  /** Vernacular, ward temples & atmospheric tunables for the rest of Dwarka. */
  CITY_DETAIL: {
    maxRedRoofFraction: 0.25,
    wardTemplesMin: 3,
    wardTemplesMax: 5,
    nightFirefliesMax: 120,
  },

  /** Sudarshana Chakra Loader tunables & spin physics. */
  LOADER: {
    CHAKRA_STYLE: 'v2' as 'v1' | 'v2',
    TEETH_LEAN: 'forward' as 'forward' | 'back',
    HUB_COUNTER_ROTATION: -0.4,
    arms: 12,
    mirror: false,
    ticks: 108,
    omegaMaxDeg: 450,
    omegaHardCapDeg: 600,
    gamma: 1.4,
    lagSec: 0.35,
    LOADER_MIN_MS: 1800,
    regenShowDelayMs: 300,
    SPIN_TRAIL: true,
    PROGRESS_RING: true,
    colors: {
      bg: '#000000',
      gold: '#E3A21A',
      lightGold: '#F6C657',
      deepGold: '#9A6A0C',
      cream: '#F5E6B8',
      glow: '#FFF4D6',
      bladeBlack: '#0A0703',
      amberDark: '#3A2508',
      petalLitInner: '#3A2508',
      petalLitOuter: '#120B03',
      ember: '#4A2E0A',
      emberCenter: '#1A1004',
    },
  },

  /** Central Royal Palace height multiplier relative to second-tallest landmark (>= 2.0x). */
  TEMPLE_HEIGHT_MIN_MULT: 2.0,
  TEMPLE_HEIGHT_MAX_MULT: 4.5,
  TEMPLE_HEIGHT_TARGET_MULT: 2.25,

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
    lampMaxCount: 180,
    lampTwinkleMinHz: 0.2,
    lampTwinkleMaxHz: 0.6,
    aartiIntervalSec: 25.0,
    aartiSweepSec: 4.0,
    flagFlutterDeg: 6.0,
    flagPeriodMinSec: 1.2,
    flagPeriodMaxSec: 2.0,
  },

  /** Ambient ancient city life (chariots, cows, elephants, peacocks, doves, butterflies; zero humans). */
  AMBIENT_LIFE: {
    enabled: true,
    maxItems: 30,
    maxChariots: 6,
    maxCows: 6,
    maxElephants: 4,
    maxPeacocks: 6,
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
  'greek-order',
  'roman-column',
  'pediment',
  'european-gable',
  'dormer',
  'onion-dome',
  'minaret',
  'human-figure',
  'curtain-wall',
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
  | 'ward-temple'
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
  'ward-temple',
  'watchtower-bastion',
  'secondary-kunda',
  'rest-house',
] as const;
