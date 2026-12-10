import type { IslandSizeCategory } from '../types/github';
import type { PalacePrecinctLayout } from '../palace/precinct';
import type { DwarkaArchetypeId } from './config';

export type DwarkaZoneId = 1 | 2 | 3 | 4 | 5;

export interface DwarkaZoneMarker {
  zoneNumber: DwarkaZoneId;
  label: string;
  x: number;
  z: number;
}

export type DwarkaTreeKind =
  | 'kadamba'
  | 'peepal'
  | 'banyan'
  | 'coconut-palm'
  | 'banana-clump';

export interface DwarkaTreeSpec {
  x: number;
  y?: number;
  z: number;
  scale: number;
  kind: DwarkaTreeKind;
  variant: 0 | 1 | 2;
}

export interface DwarkaGateSpec {
  id: string;
  x: number;
  y?: number;
  z: number;
  rotationY: number;
  isSeaGate: boolean;
  isSecondary: boolean;
  variant: 0 | 1 | 2;
}

export interface DwarkaBastionSpec {
  x: number;
  y?: number;
  z: number;
  radius: number;
  height: number;
}

export interface DwarkaGhatSpec {
  x: number;
  z: number;
  rotationY: number;
  width: number;
  depth: number;
  steps: number;
}

export interface DwarkaPropSpec {
  id: string;
  kind: 'well' | 'lotus-pond' | 'tulsi-planter' | 'lamp-pillar' | 'goshala';
  x: number;
  y?: number;
  z: number;
  rotationY: number;
  scale: number;
}

export interface DwarkaAvenueSegment {
  id: string;
  start: [number, number];
  end: [number, number];
  curvePoints?: Array<[number, number]>;
  width: number;
  isMainAxis?: boolean;
}

export interface DwarkaAvenueNode {
  id: string;
  x: number;
  z: number;
  neighbors: string[];
}

export interface DwarkaShipSpec {
  id: string;
  kind: 'merchant-vessel' | 'fishing-boat';
  moored: boolean;
  x: number;
  z: number;
  heading: number;
  scale: number;
  routeWaypoints?: Array<[number, number]>;
  speed?: number;
  phase?: number;
}

export interface DwarkaAmbientItem {
  id: string;
  kind: 'chariot' | 'cow' | 'elephant' | 'peacock';
  waypoints: Array<[number, number]>;
  speed: number;
  phase: number;
  scale: number;
}

export interface DwarkaBuildingSpec {
  id: string;
  archetype: DwarkaArchetypeId;
  variant: 0 | 1 | 2;
  zone: DwarkaZoneId;
  x: number;
  y: number;
  z: number;
  rotationY: number;
  width: number;
  depth: number;
  height: number;
  storeys: number;
  isLandmark: boolean;
  landmarkRank: number | null;
  landmarkRole: string | null;
  repoId: number | null;
  repoName: string | null;
  accent: string | null;
  hasFlag?: boolean;
  hasJharokha?: boolean;
  hasRooftopShrine?: boolean;
  connectedNodeId: string;
}

export interface DwarkaHarbourSpec {
  coastAngle: number;
  gatePos: [number, number];
  quayCenter: [number, number];
  quayLength: number;
  quayWidth: number;
  quayAngle: number;
  breakwaterPoints: Array<[number, number]>;
  beaconPos: [number, number];
  granaryPos: [number, number];
  ghats: DwarkaGhatSpec[];
}

export interface DwarkaPrecinctSpec {
  center: [number, number];
  halfSize: number;
  plinthWidth: number;
  plazaPos: [number, number];
  plazaRadius: number;
  toranas: Array<{ x: number; z: number; rotationY: number }>;
  cornerShrines: Array<{ x: number; z: number; size: number; height: number }>;
}

export interface WardTempleSpec {
  id: string;
  x: number;
  y?: number;
  z: number;
  rotationY: number;
  variant: 0 | 1 | 2;
  kundaX: number;
  kundaZ: number;
  lampX: number;
  lampZ: number;
}

export interface DwarkaPlan {
  seed: number;
  sizeClass: IslandSizeCategory;
  sizeFactorK: number;
  baseRadiusR: number;
  wardCount: number;
  wardGridRotationRad: number;
  coastline: Array<[number, number]>;
  wallPolygon: Array<[number, number]>;
  acropolisPolygon: Array<[number, number]>;
  acropolisElevation: number;
  bastions: DwarkaBastionSpec[];
  gates: DwarkaGateSpec[];
  precinct: DwarkaPrecinctSpec;
  palacePrecinct: PalacePrecinctLayout;
  wardTemples: WardTempleSpec[];
  harbour: DwarkaHarbourSpec;
  avenues: DwarkaAvenueSegment[];
  avenueGraph: Record<string, DwarkaAvenueNode>;
  buildings: DwarkaBuildingSpec[];
  props: DwarkaPropSpec[];
  trees: DwarkaTreeSpec[];
  ships: DwarkaShipSpec[];
  ambientItems: DwarkaAmbientItem[];
  lampPositions: Array<{ x: number; y: number; z: number; isPlinthAarti: boolean }>;
  zoneMarkers: DwarkaZoneMarker[];
  bounds: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    width: number;
    depth: number;
    centerX: number;
    centerZ: number;
  };
  retriesUsed: number;
  generationTimeMs: number;
}
