import type { DwarkaArchetypeId } from '../dwarka/config';
import type { DwarkaPlan } from '../dwarka/types';

export type ThemeMode = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';
export type ViewMode = 'city' | 'profile';
export type CameraPreset = 'city' | 'district' | 'island' | 'palace';
export type IslandSizeCategory = 'small' | 'medium' | 'large' | 'extra-large';

export type TechIconId =
  | 'typescript'
  | 'python'
  | 'javascript'
  | 'html'
  | 'react'
  | 'security'
  | 'sonar'
  | 'telemetry'
  | 'code';

export interface GitHubProfile {
  login: string;
  name: string;
  bio: string | null;
  location: string | null;
  blog: string | null;
  avatarUrl: string;
  htmlUrl: string;
  publicRepos: number;
  followers: number;
  following: number;
  createdAt: string;
}

export interface GitHubRepoRecord {
  id: number;
  name: string;
  fullName: string;
  description: string | null;
  htmlUrl: string;
  language: string | null;
  languages: Record<string, number>;
  sourceCodeBytes: number | null;
  sourceFileCount: number | null;
  repoSizeKb: number;
  analysisStatus: 'exact-tree' | 'languages-only' | 'repo-size-fallback' | 'unavailable';
  stars: number;
  forks: number;
  defaultBranch: string;
  createdAt: string;
  updatedAt: string;
  pushedAt: string;
  visibility: 'public' | 'private';
  archived: boolean;
  isFork: boolean;
  topics: string[];
  license: string | null;
}

export type SyncStatus = 'syncing' | 'live' | 'cached' | 'stale' | 'error';

export interface GitHubSyncState {
  status: SyncStatus;
  lastSyncedAt: string | null;
  rateLimitRemaining: number | null;
  rateLimitReset: string | null;
  errorMessage: string | null;
  usingSessionToken: boolean;
  excludedForkCount: number;
}

export type CityDistrict =
  | 'cbd'
  | 'tech'
  | 'startup'
  | 'research'
  | 'residential'
  | 'industrial'
  | 'recreation'
  | 'energy';

export type BuildingCategory =
  | 'small-house'
  | 'modern-villa'
  | 'medium-commercial'
  | 'large-commercial'
  | 'office-tower'
  | 'skyscraper'
  | 'landmark-skyscraper';

export type ArchitectureStyle =
  | 'house-gable-garage'
  | 'house-hipped-villa'
  | 'house-flat-modern'
  | 'rowhouse-row'
  | 'townhouse'
  | 'apt-midrise'
  | 'apt-courtyard'
  | 'apt-slab'
  | 'mixed-use-awning'
  | 'midrise-balcony'
  | 'midrise-curtainwall'
  | 'stepped-commercial'
  | 'tower-podium-crown'
  | 'tower-cylindrical'
  | 'warehouse-sawtooth'
  | 'tech-datacenter'
  | 'civic-landmark'
  | 'silo-barn';

export interface CityBuilding {
  buildingId: string;
  repositoryId: number | null;
  repositoryName: string | null;
  displayName: string;
  position: [number, number, number];
  rotationY: number;
  footprintWidth: number;
  footprintDepth: number;
  buildingHeight: number;
  floors: number;
  buildingType: BuildingCategory;
  archStyle: ArchitectureStyle;
  sourceCodeBytes: number | null;
  sourceFileCount: number | null;
  normalizedScale: number;
  isOccupied: boolean;
  isReservedSlot: boolean;
  district: CityDistrict;
  projectMarker: {
    techIcon: TechIconId;
    accent: string;
  };
  housingUnits?: number;
  toneShift?: number;
  hasPool?: boolean;
  zone?: string;
  dwarkaArchetype?: DwarkaArchetypeId;
  landmarkRole?: string | null;
  landmarkRank?: number | null;
  repositoryUrl: string | null;
  repo: GitHubRepoRecord | null;
}

export interface CityBlockSpec {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  rotationY?: number;
  elevation?: number;
  toneShift?: number;
  zone?: string;
  district: CityDistrict;
}

export interface RoadSegment {
  start: [number, number];
  end: [number, number];
  width: number;
}

export interface CurvedRoadSpec {
  id: string;
  points: Array<[number, number]>;
  width: number;
  closed?: boolean;
}

export interface TerrainZoneSpec {
  id: string;
  elevation: number;
  perimeter: Array<[number, number]>;
}

export interface ParkZone {
  id: string;
  position: [number, number];
  size: [number, number];
  rotationY?: number;
  elevation?: number;
  district: CityDistrict;
  kind:
    | 'fountain-plaza'
    | 'basketball-court'
    | 'stadium-track'
    | 'baseball-field'
    | 'pond-park'
    | 'parking-lot'
    | 'farm-field'
    | 'solar-farm'
    | 'water-plant'
    | 'public-square'
    | 'playground'
    | 'school-campus'
    | 'clinic-plaza'
    | 'bus-hub';
}

export interface WindTurbineSpec {
  id: string;
  position: [number, number, number];
  height: number;
  phaseOffset: number;
}

export type TreeKind = 'evergreen' | 'layered-pine' | 'round' | 'ornamental' | 'palm' | 'bush';

export interface TreeSpec {
  x: number;
  z: number;
  scale: number;
  kind: TreeKind;
}

export interface CarRoute {
  id: string;
  waypoints: Array<[number, number]>;
  speed: number;
  phase: number;
  color: string;
}

export interface CityModel {
  owner: GitHubProfile;
  buildings: CityBuilding[];
  blocks: CityBlockSpec[];
  roads: RoadSegment[];
  curvedRoads?: CurvedRoadSpec[];
  terrainZones?: TerrainZoneSpec[];
  roadXLines: number[];
  roadZLines: number[];
  parks: ParkZone[];
  turbines: WindTurbineSpec[];
  trees: TreeSpec[];
  streetlights: Array<[number, number]>;
  benches: Array<{ x: number; z: number; rotY: number }>;
  parkedCars?: Array<{ x: number; z: number; rotY: number }>;
  roundabouts?: Array<{ x: number; z: number; radius: number }>;
  trafficLights?: Array<{ x: number; z: number; rotY: number }>;
  carRoutes: CarRoute[];
  islandPerimeter: Array<[number, number]>;
  islandSeed: number;
  islandSizeCategory: IslandSizeCategory;
  islandSlabScale: number;
  dwarkaPlan: DwarkaPlan;
  islandBounds: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    width: number;
    depth: number;
    centerX: number;
    centerZ: number;
  };
  rocketPadPos?: [number, number];
  observatoryPos?: [number, number];
  monorailWaypoints?: Array<[number, number]>;
  coverageStats?: {
    buildableCells: number;
    coveredCells: number;
    emptyCells: number;
    coveragePct: number;
    houseUnitCount: number;
    otherBuildingCount: number;
    totalRoadLength: number;
    largestEmptyClusterCells: number;
    largestEmptySpanUnits: number;
  };
  stats: {
    totalBuildings: number;
    occupiedCount: number;
    reservedEmptyCount: number;
    totalSourceBytes: number;
    maxSourceBytes: number;
    languages: Array<{ name: string; bytes: number; repoCount: number }>;
  };
}
