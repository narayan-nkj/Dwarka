import { isInsidePalacePrecinct, reservePalacePrecinct } from '../palace/precinct';
import type { GitHubRepoRecord, IslandSizeCategory } from '../types/github';
import { DWARKA_CONFIG, type DwarkaArchetypeId } from './config';
import {
  assignUniqueRepoColors,
  getEffectiveCodebaseKb,
  getLandmarkRoleForRank,
  sortReposByRank,
} from './landmarks';
import type {
  DwarkaAmbientItem,
  DwarkaAvenueNode,
  DwarkaAvenueSegment,
  DwarkaBastionSpec,
  DwarkaBuildingSpec,
  DwarkaGateSpec,
  DwarkaGhatSpec,
  DwarkaHarbourSpec,
  DwarkaPlan,
  DwarkaPrecinctSpec,
  DwarkaPropSpec,
  DwarkaShipSpec,
  DwarkaTreeKind,
  DwarkaTreeSpec,
  DwarkaZoneMarker,
  WardTempleSpec,
} from './types';

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createRng(seed: number): () => number {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function wrapAngleRad(a: number): number {
  let d = a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function signedDistPoly(
  x: number,
  z: number,
  poly: Array<[number, number]>
): number {
  let inside = false;
  let minDistSq = Infinity;
  const n = poly.length;

  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = poly[i][0];
    const zi = poly[i][1];
    const xj = poly[j][0];
    const zj = poly[j][1];

    const intersect = zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi;
    if (intersect) inside = !inside;

    const dx = xj - xi;
    const dz = zj - zi;
    const lenSq = dx * dx + dz * dz;
    const t = lenSq > 1e-9 ? Math.max(0, Math.min(1, ((x - xi) * dx + (z - zi) * dz) / lenSq)) : 0;
    const px = xi + t * dx;
    const pz = zi + t * dz;
    const dSq = (x - px) * (x - px) + (z - pz) * (z - pz);
    if (dSq < minDistSq) minDistSq = dSq;
  }

  const dist = Math.sqrt(minDistSq);
  return inside ? -dist : dist;
}

export function computePolyBounds(poly: Array<[number, number]>) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const [x, z] of poly) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  return {
    minX: Number(minX.toFixed(2)),
    maxX: Number(maxX.toFixed(2)),
    minZ: Number(minZ.toFixed(2)),
    maxZ: Number(maxZ.toFixed(2)),
    width: Number((maxX - minX).toFixed(2)),
    depth: Number((maxZ - minZ).toFixed(2)),
    centerX: Number(((minX + maxX) * 0.5).toFixed(2)),
    centerZ: Number(((minZ + maxZ) * 0.5).toFixed(2)),
  };
}

function pointToSegDist(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): number {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-8) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

function pointToAvenueDist(px: number, pz: number, av: DwarkaAvenueSegment): number {
  const pts = av.curvePoints && av.curvePoints.length >= 2 ? av.curvePoints : [av.start, av.end];
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = pointToSegDist(px, pz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
    if (d < best) best = d;
  }
  return best;
}

/**
 * Generates gently curving quad-bezier polyline points between two street nodes.
 */
function buildCurvedRoadPoints(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  bendFactor: number,
  segments = 6
): Array<[number, number]> {
  const dx = bx - ax;
  const dz = bz - az;
  const len = Math.hypot(dx, dz);
  if (len < 1.2 || Math.abs(bendFactor) < 1e-4) {
    return [
      [Number(ax.toFixed(2)), Number(az.toFixed(2))],
      [Number(bx.toFixed(2)), Number(bz.toFixed(2))],
    ];
  }
  const nx = -dz / len;
  const nz = dx / len;
  const cx = (ax + bx) * 0.5 + nx * len * bendFactor;
  const cz = (az + bz) * 0.5 + nz * len * bendFactor;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const u = 1 - t;
    const x = u * u * ax + 2 * u * t * cx + t * t * bx;
    const z = u * u * az + 2 * u * t * cz + t * t * bz;
    pts.push([Number(x.toFixed(2)), Number(z.toFixed(2))]);
  }
  return pts;
}

/**
 * Single-source-of-truth terrain height lookup for structures, props, avenues, and trees.
 */
export function getElevationAt(plan: Pick<DwarkaPlan, 'acropolisPolygon' | 'acropolisElevation'>, x: number, z: number): number {
  if (plan.acropolisPolygon.length >= 3 && signedDistPoly(x, z, plan.acropolisPolygon) <= 0.02) {
    return plan.acropolisElevation;
  }
  return 0;
}

function rayIntersectPolyDist(
  ox: number,
  oz: number,
  dx: number,
  dz: number,
  poly: Array<[number, number]>
): number {
  let best = Infinity;
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % n];
    const vx = b[0] - a[0];
    const vz = b[1] - a[1];
    const denom = dx * vz - dz * vx;
    if (Math.abs(denom) < 1e-8) continue;
    const qx = a[0] - ox;
    const qz = a[1] - oz;
    const t = (qx * vz - qz * vx) / denom;
    const u = (qx * dz - qz * dx) / denom;
    if (t > 0 && u >= -1e-4 && u <= 1 + 1e-4 && t < best) {
      best = t;
    }
  }
  return Number.isFinite(best) ? best : 25;
}

/**
 * Axis-aligned / oriented footprint bounding box overlap check with margin.
 * Uses conservative bounding radius + axis-aligned extents check so rotated
 * buildings never intersect.
 */
function footprintsOverlap(
  ax: number,
  az: number,
  aw: number,
  ad: number,
  arot: number,
  bx: number,
  bz: number,
  bw: number,
  bd: number,
  brot: number,
  margin = 0.25
): boolean {
  const aHalfX = (Math.abs(aw * Math.cos(arot)) + Math.abs(ad * Math.sin(arot))) * 0.5;
  const aHalfZ = (Math.abs(aw * Math.sin(arot)) + Math.abs(ad * Math.cos(arot))) * 0.5;
  const bHalfX = (Math.abs(bw * Math.cos(brot)) + Math.abs(bd * Math.sin(brot))) * 0.5;
  const bHalfZ = (Math.abs(bw * Math.sin(brot)) + Math.abs(bd * Math.cos(brot))) * 0.5;
  return (
    Math.abs(ax - bx) < aHalfX + bHalfX + margin &&
    Math.abs(az - bz) < aHalfZ + bHalfZ + margin
  );
}

function footprintRadius(w: number, d: number): number {
  return Math.hypot(w * 0.5, d * 0.5);
}

export function isInsideWallOrQuay(
  x: number,
  z: number,
  wallPolygon: Array<[number, number]>,
  harbour: DwarkaHarbourSpec,
  allowQuay = false
): boolean {
  if (signedDistPoly(x, z, wallPolygon) <= -0.15) return true;
  if (!allowQuay) return false;
  const dx = x - harbour.quayCenter[0];
  const dz = z - harbour.quayCenter[1];
  const c = Math.cos(-harbour.quayAngle);
  const s = Math.sin(-harbour.quayAngle);
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  if (Math.abs(lx) <= harbour.quayLength * 0.65 && Math.abs(lz) <= harbour.quayWidth * 0.75) {
    return true;
  }
  if (Math.hypot(x - harbour.beaconPos[0], z - harbour.beaconPos[1]) <= 3.2) return true;
  if (Math.hypot(x - harbour.gatePos[0], z - harbour.gatePos[1]) <= 3.5) return true;
  return false;
}

export interface PlanValidationResult {
  valid: boolean;
  reasons: string[];
}

export function validateDwarkaPlan(plan: DwarkaPlan): PlanValidationResult {
  const reasons: string[] = [];

  if (plan.wallPolygon.length < 12 || plan.wallPolygon.length > 24) {
    reasons.push(`Wall vertex count ${plan.wallPolygon.length} out of [12,24]`);
  }
  if (plan.gates.length < 4) {
    reasons.push(`Gate count ${plan.gates.length} < 4`);
  }

  // Central Royal Palace within +-10% R of island center (never depicted as a temple)
  const palace = plan.buildings.find((b) => b.archetype === 'royal-palace');
  if (palace) {
    const distCenter = Math.hypot(
      palace.x - plan.bounds.centerX,
      palace.z - plan.bounds.centerZ
    );
    if (distCenter > plan.baseRadiusR * 0.1) {
      reasons.push(`Royal Palace too far from center: ${distCenter.toFixed(2)}`);
    }
    const otherLandmarks = plan.buildings.filter((b) => b.isLandmark && b.id !== palace.id);
    if (otherLandmarks.length > 0) {
      const nextTallest = Math.max(...otherLandmarks.map((b) => b.height));
      const ratio = palace.height / Math.max(0.1, nextTallest);
      if (
        ratio < DWARKA_CONFIG.TEMPLE_HEIGHT_MIN_MULT - 0.02 ||
        ratio > DWARKA_CONFIG.TEMPLE_HEIGHT_MAX_MULT + 0.02
      ) {
        reasons.push(`Royal Palace height ratio ${ratio.toFixed(2)} out of [${DWARKA_CONFIG.TEMPLE_HEIGHT_MIN_MULT}, ${DWARKA_CONFIG.TEMPLE_HEIGHT_MAX_MULT}]`);
      }
    }
  }

  // No overlapping footprints among buildings
  for (let i = 0; i < plan.buildings.length; i++) {
    const a = plan.buildings[i];
    const allowQuay =
      a.archetype === 'deepastambha' ||
      a.archetype === 'dvara-gate' ||
      a.archetype === 'granary' ||
      a.archetype === 'watchtower-bastion';
    if (!isInsideWallOrQuay(a.x, a.z, plan.wallPolygon, plan.harbour, allowQuay)) {
      reasons.push(`Building ${a.id} (${a.archetype}) outside wall/quay`);
      break;
    }
    for (let j = i + 1; j < plan.buildings.length; j++) {
      const b = plan.buildings[j];
      if (
        footprintsOverlap(
          a.x,
          a.z,
          a.width,
          a.depth,
          a.rotationY,
          b.x,
          b.z,
          b.width,
          b.depth,
          b.rotationY,
          0.12
        )
      ) {
        reasons.push(`Overlap between ${a.id} and ${b.id}`);
        break;
      }
      if (a.isLandmark && b.isLandmark) {
        if (a.archetype !== 'royal-palace' && b.archetype !== 'royal-palace') {
          const minSep =
            DWARKA_CONFIG.LANDMARK_SPACING_MULT *
            Math.max(footprintRadius(a.width, a.depth), footprintRadius(b.width, b.depth));
          const d = Math.hypot(a.x - b.x, a.z - b.z);
          if (d < minSep) {
            reasons.push(`Landmark spacing ${a.id}-${b.id}: ${d.toFixed(2)} < ${minSep.toFixed(2)}`);
            break;
          }
        }
      }
    }
    if (reasons.length > 0) break;
  }

  // Avenue graph connectivity BFS
  const nodeIds = Object.keys(plan.avenueGraph);
  if (nodeIds.length === 0) {
    reasons.push('Empty avenue graph');
  } else {
    const visited = new Set<string>();
    const startId = plan.avenueGraph['precinct-center'] ? 'precinct-center' : nodeIds[0];
    const queue = [startId];
    visited.add(startId);
    while (queue.length > 0) {
      const cur = queue.shift()!;
      const node = plan.avenueGraph[cur];
      if (!node) continue;
      for (const nb of node.neighbors) {
        if (!visited.has(nb) && plan.avenueGraph[nb]) {
          visited.add(nb);
          queue.push(nb);
        }
      }
    }
    for (const id of nodeIds) {
      if (!visited.has(id)) {
        reasons.push(`Disconnected avenue node ${id}`);
        break;
      }
    }
    for (const b of plan.buildings) {
      if (b.isLandmark && !visited.has(b.connectedNodeId)) {
        reasons.push(`Unreachable landmark ${b.id} -> ${b.connectedNodeId}`);
        break;
      }
    }
  }

  return { valid: reasons.length === 0, reasons };
}

function resolveSizeClass(
  rng: () => number,
  override?: IslandSizeCategory
): { sizeClass: IslandSizeCategory; k: number } {
  const spec = override
    ? DWARKA_CONFIG.SIZE_CLASSES.find((s) => s.id === override) ?? DWARKA_CONFIG.SIZE_CLASSES[1]
    : (() => {
        const roll = rng();
        let acc = 0;
        for (const s of DWARKA_CONFIG.SIZE_CLASSES) {
          acc += s.weight;
          if (roll <= acc) return s;
        }
        return DWARKA_CONFIG.SIZE_CLASSES[1];
      })();

  const k = Number((spec.kMin + rng() * (spec.kMax - spec.kMin)).toFixed(4));
  return { sizeClass: spec.id, k };
}

function buildPlanAttempt(
  seed: number,
  repos: GitHubRepoRecord[],
  sizeOverride?: IslandSizeCategory,
  retriesUsed = 0
): DwarkaPlan {
  const t0 = performance.now();
  const rng = createRng(seed ^ 0x9e3779b9);

  const { sizeClass, k } = resolveSizeClass(rng, sizeOverride);
  const R = DWARKA_CONFIG.BASE_RADIUS_R;
  const rEff = R * k;
  const baseRx = R * DWARKA_CONFIG.AXIS_RATIO_X * k;
  const baseRz = R * DWARKA_CONFIG.AXIS_RATIO_Z * k;

  // 1. Irregular organic Dwarka island coastline (varied per seed)
  const p2 = rng() * Math.PI * 2;
  const p3 = rng() * Math.PI * 2;
  const p5 = rng() * Math.PI * 2;
  const p7 = rng() * Math.PI * 2;
  const a2 = 0.04 + rng() * 0.04;
  const a3 = 0.035 + rng() * 0.04;
  const a5 = 0.018 + rng() * 0.024;
  const a7 = 0.01 + rng() * 0.014;

  const bayCount = 2 + Math.floor(rng() * 3);
  const bays = Array.from({ length: bayCount }, (_, i) => ({
    angle: ((i + 0.3 + rng() * 0.45) / bayCount) * Math.PI * 2 - Math.PI,
    depth: 0.12 + rng() * 0.11,
    spread: 0.1 + rng() * 0.08,
  }));

  const penCount = 1 + Math.floor(rng() * 3);
  const peninsulas = Array.from({ length: penCount }, (_, i) => {
    let ang = ((i + 0.18 + rng() * 0.55) / penCount) * Math.PI * 2 - Math.PI;
    if (bays.some((b) => Math.abs(wrapAngleRad(b.angle - ang)) < 0.45)) {
      ang = wrapAngleRad(ang + 0.65);
    }
    return {
      angle: ang,
      ext: 0.14 + rng() * 0.15,
      spread: 0.09 + rng() * 0.08,
    };
  });

  const coastCount = 48;
  const rawCoast: Array<[number, number]> = [];
  const evalCoastAt = (theta: number): [number, number] => {
    const harmonic =
      a2 * Math.sin(theta * 2 + p2) +
      a3 * Math.cos(theta * 3 + p3) +
      a5 * Math.sin(theta * 5 + p5) +
      a7 * Math.cos(theta * 7 + p7);
    let mod = harmonic;
    for (const b of bays) {
      const d = wrapAngleRad(theta - b.angle);
      mod -= b.depth * Math.exp(-(d * d) / b.spread);
    }
    for (const p of peninsulas) {
      const d = wrapAngleRad(theta - p.angle);
      mod += p.ext * Math.exp(-(d * d) / p.spread);
    }
    const radialScale = Math.max(0.78, Math.min(1.32, 1.0 + mod));
    return [Math.cos(theta) * baseRx * radialScale, Math.sin(theta) * baseRz * radialScale];
  };

  for (let i = 0; i < coastCount; i++) {
    rawCoast.push(evalCoastAt((i / coastCount) * Math.PI * 2));
  }
  const rawBounds = computePolyBounds(rawCoast);
  const coastline: Array<[number, number]> = rawCoast.map(([x, z]) => [
    Number((x - rawBounds.centerX).toFixed(2)),
    Number((z - rawBounds.centerZ).toFixed(2)),
  ]);
  const bounds = computePolyBounds(coastline);

  // 2. Fortified Wall Polygon (12 to 24 vertices, inset cleanly from coast)
  const wallVertCount = 12 + Math.floor(rng() * 13); // 12..24
  const wallInset = 3.2 + k * 0.7;
  const wallPolygon: Array<[number, number]> = [];
  for (let i = 0; i < wallVertCount; i++) {
    const theta = (i / wallVertCount) * Math.PI * 2;
    const dx = Math.cos(theta);
    const dz = Math.sin(theta);
    const rCoast = rayIntersectPolyDist(0, 0, dx, dz, coastline);
    const rWall = Math.max(rCoast * 0.72, rCoast - wallInset);
    wallPolygon.push([Number((dx * rWall).toFixed(2)), Number((dz * rWall).toFixed(2))]);
  }

  // 3. Choose Harbour Coast (varied per seed across 4 cardinal coasts) & Ward Grid Orientation
  const cardinalDirs: Array<[number, number]> = [
    [0, 1],   // South (+Z)
    [1, 0],   // East (+X)
    [-1, 0],  // West (-X)
    [0, -1],  // North (-Z)
  ];
  const harbourIdx = Math.floor(rng() * cardinalDirs.length);
  const hDir = cardinalDirs[harbourIdx];
  const perpRight: [number, number] = [-hDir[1], hDir[0]];
  const royalSign = rng() < 0.5 ? 1 : -1;
  const rDir: [number, number] = [perpRight[0] * royalSign, perpRight[1] * royalSign];
  const oppDir: [number, number] = [-hDir[0], -hDir[1]];
  const fourthDir: [number, number] = [-rDir[0], -rDir[1]];

  const wardGridRotationRad = (rng() - 0.5) * 2 * ((12 * Math.PI) / 180);
  const wardCount = Math.max(4, Math.min(9, Math.round(4 + 5 * ((k - 0.78) / 0.50))));

  // 4. Zone 1: Reserved Central Royal Palace Precinct (Rajaprasada — reserved FIRST at center facing Harbour)
  const templeOffsetMag = Math.min(2.0, R * 0.04) * (rng() * 0.5);
  const templeOffsetAng = rng() * Math.PI * 2;
  const precinctCx = Number((Math.cos(templeOffsetAng) * templeOffsetMag).toFixed(2));
  const precinctCz = Number((Math.sin(templeOffsetAng) * templeOffsetMag).toFixed(2));
  const palacePrecinct = reservePalacePrecinct(precinctCx, precinctCz, hDir, k);
  const halfP = Math.max(palacePrecinct.width, palacePrecinct.depth) * 0.5;
  const halfPW = palacePrecinct.width * 0.5;
  const halfPD = palacePrecinct.depth * 0.5;

  const plazaDist = halfPD + 1.4;
  const plazaPos: [number, number] = [
    Number((precinctCx + hDir[0] * plazaDist).toFixed(2)),
    Number((precinctCz + hDir[1] * plazaDist).toFixed(2)),
  ];

  // Unified elevated Royal Citadel stone terrace cleanly surrounding the reserved Palace Precinct
  const acropolisElevation = DWARKA_CONFIG.ACROPOLIS_ELEVATION;
  const acroPadW = halfPW + 0.85;
  const acroPadD = halfPD + 0.85;
  const acroPlazaForward = plazaDist + 1.85;
  const acropolisPolygon: Array<[number, number]> = [
    [Number((precinctCx + (hDir[0] * acroPlazaForward + rDir[0] * (halfPW * 0.65))).toFixed(2)), Number((precinctCz + (hDir[1] * acroPlazaForward + rDir[1] * (halfPW * 0.65))).toFixed(2))],
    [Number((precinctCx + (hDir[0] * acroPadD + rDir[0] * acroPadW)).toFixed(2)), Number((precinctCz + (hDir[1] * acroPadD + rDir[1] * acroPadW)).toFixed(2))],
    [Number((precinctCx + (oppDir[0] * acroPadD + rDir[0] * acroPadW)).toFixed(2)), Number((precinctCz + (oppDir[1] * acroPadD + rDir[1] * acroPadW)).toFixed(2))],
    [Number((precinctCx + (oppDir[0] * (acroPadD + 0.45) + rDir[0] * (halfPW * 0.7))).toFixed(2)), Number((precinctCz + (oppDir[1] * (acroPadD + 0.45) + rDir[1] * (halfPW * 0.7))).toFixed(2))],
    [Number((precinctCx + (oppDir[0] * (acroPadD + 0.45) + fourthDir[0] * (halfPW * 0.7))).toFixed(2)), Number((precinctCz + (oppDir[1] * (acroPadD + 0.45) + fourthDir[1] * (halfPW * 0.7))).toFixed(2))],
    [Number((precinctCx + (oppDir[0] * acroPadD + fourthDir[0] * acroPadW)).toFixed(2)), Number((precinctCz + (oppDir[1] * acroPadD + fourthDir[1] * acroPadW)).toFixed(2))],
    [Number((precinctCx + (hDir[0] * acroPadD + fourthDir[0] * acroPadW)).toFixed(2)), Number((precinctCz + (hDir[1] * acroPadD + fourthDir[1] * acroPadW)).toFixed(2))],
    [Number((precinctCx + (hDir[0] * acroPlazaForward + fourthDir[0] * (halfPW * 0.65))).toFixed(2)), Number((precinctCz + (hDir[1] * acroPlazaForward + fourthDir[1] * (halfPW * 0.65))).toFixed(2))],
  ];

  const elevAt = (x: number, z: number) =>
    getElevationAt({ acropolisPolygon, acropolisElevation }, x, z);

  const precinct: DwarkaPrecinctSpec = {
    center: [precinctCx, precinctCz],
    halfSize: halfP,
    plinthWidth: palacePrecinct.width,
    plazaPos,
    plazaRadius: 2.0,
    toranas: [],
    cornerShrines: [],
  };

  // 5. Avenue Graph & Gates (4 primary cardinal gates + 2 secondary when k > 1.1)
  const avenueGraph: Record<string, DwarkaAvenueNode> = {};
  const avenues: DwarkaAvenueSegment[] = [];

  const addNode = (id: string, x: number, z: number) => {
    if (!avenueGraph[id]) {
      avenueGraph[id] = { id, x: Number(x.toFixed(2)), z: Number(z.toFixed(2)), neighbors: [] };
    }
    return avenueGraph[id];
  };
  const connectNodes = (
    aId: string,
    bId: string,
    width: number,
    isMainAxis = false,
    bendFactor = 0
  ) => {
    const a = avenueGraph[aId];
    const b = avenueGraph[bId];
    if (!a || !b) return;
    const alreadyConnected = a.neighbors.includes(bId) && b.neighbors.includes(aId);
    if (!a.neighbors.includes(bId)) a.neighbors.push(bId);
    if (!b.neighbors.includes(aId)) b.neighbors.push(aId);
    if (alreadyConnected) return;
    const curvePoints =
      Math.abs(bendFactor) > 0.005
        ? buildCurvedRoadPoints(a.x, a.z, b.x, b.z, bendFactor, 6)
        : undefined;
    avenues.push({
      id: `av-${aId}-${bId}`,
      start: [a.x, a.z],
      end: [b.x, b.z],
      curvePoints,
      width,
      isMainAxis,
    });
  };

  addNode('precinct-center', precinctCx, precinctCz);
  addNode('chakra-plaza', plazaPos[0], plazaPos[1]);
  connectNodes('precinct-center', 'chakra-plaza', 1.6, true);

  const ringDist = halfP + 1.35;
  const pRingNodes = [
    addNode('pr-s', precinctCx + hDir[0] * ringDist, precinctCz + hDir[1] * ringDist),
    addNode('pr-r', precinctCx + rDir[0] * ringDist, precinctCz + rDir[1] * ringDist),
    addNode('pr-n', precinctCx + oppDir[0] * ringDist, precinctCz + oppDir[1] * ringDist),
    addNode('pr-l', precinctCx + fourthDir[0] * ringDist, precinctCz + fourthDir[1] * ringDist),
  ];
  // Connect precinct ring & corner connectors
  const pCorners = [
    addNode(
      'pr-c0',
      precinctCx + (hDir[0] + rDir[0]) * ringDist,
      precinctCz + (hDir[1] + rDir[1]) * ringDist
    ),
    addNode(
      'pr-c1',
      precinctCx + (oppDir[0] + rDir[0]) * ringDist,
      precinctCz + (oppDir[1] + rDir[1]) * ringDist
    ),
    addNode(
      'pr-c2',
      precinctCx + (oppDir[0] + fourthDir[0]) * ringDist,
      precinctCz + (oppDir[1] + fourthDir[1]) * ringDist
    ),
    addNode(
      'pr-c3',
      precinctCx + (hDir[0] + fourthDir[0]) * ringDist,
      precinctCz + (hDir[1] + fourthDir[1]) * ringDist
    ),
  ];
  connectNodes(pRingNodes[0].id, 'chakra-plaza', 1.6, true);
  connectNodes('precinct-center', pRingNodes[1].id, 1.35, true);
  connectNodes('precinct-center', pRingNodes[2].id, 1.35, true);
  connectNodes('precinct-center', pRingNodes[3].id, 1.35, true);
  connectNodes(pRingNodes[0].id, pCorners[0].id, 1.2);
  connectNodes(pCorners[0].id, pRingNodes[1].id, 1.2);
  connectNodes(pRingNodes[1].id, pCorners[1].id, 1.2);
  connectNodes(pCorners[1].id, pRingNodes[2].id, 1.2);
  connectNodes(pRingNodes[2].id, pCorners[2].id, 1.2);
  connectNodes(pCorners[2].id, pRingNodes[3].id, 1.2);
  connectNodes(pRingNodes[3].id, pCorners[3].id, 1.2);
  connectNodes(pCorners[3].id, pRingNodes[0].id, 1.2);

  // Outer ring road nodes inset from wallPolygon
  const outerRingNodes: DwarkaAvenueNode[] = [];
  const wallOuterRingScale = 0.86;
  for (let i = 0; i < wallPolygon.length; i++) {
    const wp = wallPolygon[i];
    const n = addNode(`ring-${i}`, wp[0] * wallOuterRingScale, wp[1] * wallOuterRingScale);
    outerRingNodes.push(n);
  }
  for (let i = 0; i < outerRingNodes.length; i++) {
    const bend = ((i % 2 === 0 ? 1 : -1) * 0.05) + (rng() - 0.5) * 0.05;
    connectNodes(
      outerRingNodes[i].id,
      outerRingNodes[(i + 1) % outerRingNodes.length].id,
      1.2,
      false,
      bend
    );
  }

  const findNearestOuterRingNode = (x: number, z: number): DwarkaAvenueNode => {
    let best = outerRingNodes[0];
    let bestD = Infinity;
    for (const n of outerRingNodes) {
      const d = Math.hypot(n.x - x, n.z - z);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return best;
  };

  // Gates on the 4 primary axes (+ 2 secondary gates when k > 1.1)
  const gates: DwarkaGateSpec[] = [];
  const primaryDirs: Array<{ dir: [number, number]; startNodeId: string; isSea: boolean; id: string }> = [
    { dir: hDir, startNodeId: 'chakra-plaza', isSea: true, id: 'gate-sea' },
    { dir: rDir, startNodeId: pRingNodes[1].id, isSea: false, id: 'gate-royal' },
    { dir: oppDir, startNodeId: pRingNodes[2].id, isSea: false, id: 'gate-north' },
    { dir: fourthDir, startNodeId: pRingNodes[3].id, isSea: false, id: 'gate-west' },
  ];

  const gateMidNodes: Record<string, string> = {};
  for (let gi = 0; gi < primaryDirs.length; gi++) {
    const gd = primaryDirs[gi];
    const rWall = rayIntersectPolyDist(precinctCx, precinctCz, gd.dir[0], gd.dir[1], wallPolygon);
    const gx = Number((precinctCx + gd.dir[0] * rWall).toFixed(2));
    const gz = Number((precinctCz + gd.dir[1] * rWall).toFixed(2));
    const rotY = Math.atan2(gd.dir[0], gd.dir[1]);
    gates.push({
      id: gd.id,
      x: gx,
      z: gz,
      rotationY: rotY,
      isSeaGate: gd.isSea,
      isSecondary: false,
      variant: (gi % 3) as 0 | 1 | 2,
    });

    // Mid-avenue node & ring intersection node
    const midDist = Math.min(rWall * 0.56, Math.max(ringDist + 4.0, rWall * 0.52));
    const midId = `mid-${gd.id}`;
    addNode(midId, precinctCx + gd.dir[0] * midDist, precinctCz + gd.dir[1] * midDist);
    gateMidNodes[gd.id] = midId;

    const ringHit = findNearestOuterRingNode(gx * 0.86, gz * 0.86);
    const gNodeId = `node-${gd.id}`;
    addNode(gNodeId, gx, gz);

    const bend = gd.isSea ? 0 : (gi % 2 === 0 ? 1 : -1) * 0.06;
    connectNodes(gd.startNodeId, midId, gd.isSea ? 1.65 : 1.45, true, bend * 0.5);
    connectNodes(midId, ringHit.id, gd.isSea ? 1.6 : 1.38, true, bend);
    connectNodes(ringHit.id, gNodeId, gd.isSea ? 1.6 : 1.35, true, 0);
  }

  if (k > 1.1) {
    const secAngles = [
      Math.atan2(oppDir[1] + rDir[1], oppDir[0] + rDir[0]),
      Math.atan2(oppDir[1] + fourthDir[1], oppDir[0] + fourthDir[0]),
    ];
    secAngles.forEach((ang, idx) => {
      const dx = Math.cos(ang);
      const dz = Math.sin(ang);
      const rWall = rayIntersectPolyDist(precinctCx, precinctCz, dx, dz, wallPolygon);
      const gx = Number((precinctCx + dx * rWall).toFixed(2));
      const gz = Number((precinctCz + dz * rWall).toFixed(2));
      const id = `gate-sec-${idx + 1}`;
      gates.push({
        id,
        x: gx,
        z: gz,
        rotationY: Math.atan2(dx, dz),
        isSeaGate: false,
        isSecondary: true,
        variant: ((idx + 1) % 3) as 0 | 1 | 2,
      });
      const ringHit = findNearestOuterRingNode(gx * 0.86, gz * 0.86);
      const gNodeId = `node-${id}`;
      addNode(gNodeId, gx, gz);
      connectNodes(ringHit.id, gNodeId, 1.15, false);
    });
  }

  // 6. Zone 4: Harbour (touching chosen coast)
  const seaGate = gates.find((g) => g.isSeaGate)!;
  const rCoastHarbour = rayIntersectPolyDist(
    precinctCx,
    precinctCz,
    hDir[0],
    hDir[1],
    coastline
  );
  const quayLength = Number((7.8 + 4.4 * k).toFixed(2));
  const quayWidth = 3.4;
  const quayCenter: [number, number] = [
    Number((precinctCx + hDir[0] * (rCoastHarbour + quayLength * 0.36)).toFixed(2)),
    Number((precinctCz + hDir[1] * (rCoastHarbour + quayLength * 0.36)).toFixed(2)),
  ];
  const quayAngle = Math.atan2(hDir[1], hDir[0]);

  const tipDist = rCoastHarbour + quayLength * 0.94;
  const bwMidDist = rCoastHarbour + quayLength * 0.56;
  const breakwaterPoints: Array<[number, number]> = [
    [
      Number((precinctCx + hDir[0] * (rCoastHarbour - 0.5) + perpRight[0] * 4.2).toFixed(2)),
      Number((precinctCz + hDir[1] * (rCoastHarbour - 0.5) + perpRight[1] * 4.2).toFixed(2)),
    ],
    [
      Number((precinctCx + hDir[0] * bwMidDist + perpRight[0] * 4.8).toFixed(2)),
      Number((precinctCz + hDir[1] * bwMidDist + perpRight[1] * 4.8).toFixed(2)),
    ],
    [
      Number((precinctCx + hDir[0] * tipDist + perpRight[0] * 3.1).toFixed(2)),
      Number((precinctCz + hDir[1] * tipDist + perpRight[1] * 3.1).toFixed(2)),
    ],
  ];
  const beaconPos: [number, number] = breakwaterPoints[2];
  addNode('node-beacon', beaconPos[0], beaconPos[1]);
  connectNodes('node-gate-sea', 'node-beacon', 1.25, false);

  const granaryPos: [number, number] = [
    Number((precinctCx + hDir[0] * (rCoastHarbour + 0.6) - perpRight[0] * 2.4).toFixed(2)),
    Number((precinctCz + hDir[1] * (rCoastHarbour + 0.6) - perpRight[1] * 2.4).toFixed(2)),
  ];

  // Stepped Ghats facing perpendicularly outward down into coastal waters
  const ghats: DwarkaGhatSpec[] = [];
  const ghatStep = Math.max(4, Math.floor(coastline.length / (8 + Math.round(k * 3))));
  for (let i = 0; i < coastline.length; i += ghatStep) {
    const pt = coastline[i];
    const next = coastline[(i + 1) % coastline.length];
    if (Math.hypot(pt[0] - quayCenter[0], pt[1] - quayCenter[1]) < quayWidth * 0.8 + 2.0) continue;
    let nx = -(next[1] - pt[1]);
    let nz = next[0] - pt[0];
    if (nx * pt[0] + nz * pt[1] < 0) {
      nx = -nx;
      nz = -nz;
    }
    const outRotY = Math.atan2(nx, nz);
    ghats.push({
      x: Number((pt[0] * 1.015).toFixed(2)),
      z: Number((pt[1] * 1.015).toFixed(2)),
      rotationY: outRotY,
      width: 2.8,
      depth: 2.4,
      steps: 7,
    });
  }

  const harbour: DwarkaHarbourSpec = {
    coastAngle: quayAngle,
    gatePos: [seaGate.x, seaGate.z],
    quayCenter,
    quayLength,
    quayWidth,
    quayAngle,
    breakwaterPoints,
    beaconPos,
    granaryPos,
    ghats,
  };

  // 7. Bastions along the Fortified Wall (at vertices + every 12..16 units)
  const bastions: DwarkaBastionSpec[] = [];
  const nearGate = (x: number, z: number) =>
    gates.some((g) => Math.hypot(g.x - x, g.z - z) < 2.2);

  for (let i = 0; i < wallPolygon.length; i++) {
    const a = wallPolygon[i];
    const b = wallPolygon[(i + 1) % wallPolygon.length];
    if (!nearGate(a[0], a[1])) {
      bastions.push({ x: a[0], z: a[1], radius: 0.72, height: 1.55 });
    }
    const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (segLen > 13.5) {
      const steps = Math.floor(segLen / 13.5);
      for (let s = 1; s <= steps; s++) {
        const t = s / (steps + 1);
        const bx = Number((a[0] + (b[0] - a[0]) * t).toFixed(2));
        const bz = Number((a[1] + (b[1] - a[1]) * t).toFixed(2));
        if (!nearGate(bx, bz)) {
          bastions.push({ x: bx, z: bz, radius: 0.62, height: 1.4 });
        }
      }
    }
  }

  // 8. Repo-to-Landmark Assignment & Hero Placement
  const sortedRepos = sortReposByRank(repos);
  const uniqueColors = assignUniqueRepoColors(sortedRepos);
  const maxRepoKb = Math.max(0, ...sortedRepos.map((r) => getEffectiveCodebaseKb(r)));

  const buildings: DwarkaBuildingSpec[] = [];
  const landmarksPlaced: DwarkaBuildingSpec[] = [];

  const canPlaceBuilding = (
    x: number,
    z: number,
    w: number,
    d: number,
    rotY: number,
    isLandmark: boolean,
    allowQuay = false,
    checkAvenueOverlap = true
  ): boolean => {
    if (!isInsideWallOrQuay(x, z, wallPolygon, harbour, allowQuay)) return false;
    if (!isLandmark && isInsidePalacePrecinct(x, z, palacePrecinct, Math.max(w, d) * 0.5 + 0.6)) {
      return false;
    }
    // Prevent non-precinct buildings from straddling the Acropolis terrace wall step
    if (!isLandmark && Math.abs(signedDistPoly(x, z, acropolisPolygon)) < Math.max(w, d) * 0.52 + 0.4) {
      return false;
    }
    if (checkAvenueOverlap) {
      for (const av of avenues) {
        if (
          pointToAvenueDist(x, z, av) <
          av.width * 0.5 + Math.min(w, d) * 0.44
        ) {
          return false;
        }
      }
    }
    for (const existing of buildings) {
      if (
        footprintsOverlap(
          x,
          z,
          w,
          d,
          rotY,
          existing.x,
          existing.z,
          existing.width,
          existing.depth,
          existing.rotationY,
          0.25
        )
      ) {
        return false;
      }
      if (isLandmark && existing.isLandmark) {
        const minSep =
          DWARKA_CONFIG.LANDMARK_SPACING_MULT *
          Math.max(footprintRadius(w, d), footprintRadius(existing.width, existing.depth));
        if (Math.hypot(x - existing.x, z - existing.z) < minSep) {
          return false;
        }
      }
    }
    return true;
  };

  const reservedHeroSpots: Array<{ x: number; z: number; w: number; d: number; rotY: number; isPrecinct?: boolean }> = [
    { x: precinctCx, z: precinctCz, w: palacePrecinct.width, d: palacePrecinct.depth, rotY: palacePrecinct.rotationY, isPrecinct: true },
    { x: beaconPos[0], z: beaconPos[1], w: 1.5, d: 1.5, rotY: quayAngle },
    { x: seaGate.x, z: seaGate.z, w: 3.4, d: 1.8, rotY: seaGate.rotationY },
  ];

  const pickClearSpot = (
    axisDir: [number, number],
    perpDir: [number, number],
    baseDist: number,
    baseSide: number,
    perpOffset: number,
    w: number,
    d: number,
    rotY: number,
    _isLandmark: boolean
  ): [number, number] => {
    const distScales = [1.0, 0.92, 0.82, 1.08, 1.16, 0.72];
    const sideOpts = [baseSide, -baseSide, baseSide * 1.35, -baseSide * 1.35];
    for (const ds of distScales) {
      for (const sd of sideOpts) {
        const cx = Number((precinctCx + axisDir[0] * baseDist * ds + perpDir[0] * perpOffset * sd).toFixed(2));
        const cz = Number((precinctCz + axisDir[1] * baseDist * ds + perpDir[1] * perpOffset * sd).toFixed(2));
        if (isInsidePalacePrecinct(cx, cz, palacePrecinct, Math.max(w, d) * 0.52 + 0.8)) continue;
        if (signedDistPoly(cx, cz, acropolisPolygon) < Math.max(w, d) * 0.45 + 0.55) continue;
        if (
          isInsideWallOrQuay(cx, cz, wallPolygon, harbour, false) &&
          signedDistPoly(cx, cz, wallPolygon) <= -Math.max(w, d) * 0.48 &&
          !reservedHeroSpots.some((ex) => {
            if (ex.isPrecinct) {
              return footprintsOverlap(cx, cz, w, d, rotY, ex.x, ex.z, ex.w, ex.d, ex.rotY, 0.8);
            }
            const minSep =
              DWARKA_CONFIG.LANDMARK_SPACING_MULT *
              Math.max(footprintRadius(w, d), footprintRadius(ex.w, ex.d));
            return (
              Math.hypot(cx - ex.x, cz - ex.z) < minSep ||
              footprintsOverlap(cx, cz, w, d, rotY, ex.x, ex.z, ex.w, ex.d, ex.rotY, 0.25)
            );
          })
        ) {
          reservedHeroSpots.push({ x: cx, z: cz, w, d, rotY });
          return [cx, cz];
        }
      }
    }
    const fx = Number((precinctCx + axisDir[0] * Math.max(baseDist, halfP + 3.2) + perpDir[0] * perpOffset * baseSide).toFixed(2));
    const fz = Number((precinctCz + axisDir[1] * Math.max(baseDist, halfP + 3.2) + perpDir[1] * perpOffset * baseSide).toFixed(2));
    reservedHeroSpots.push({ x: fx, z: fz, w, d, rotY });
    return [fx, fz];
  };

  // Compute Royal Quarter coordinates (0.28..0.38 * rEff from center, clamped inside wall)
  const rWallRoyal = rayIntersectPolyDist(precinctCx, precinctCz, rDir[0], rDir[1], wallPolygon);
  const royalAxisDist = Math.max(
    halfP + 4.0,
    Math.min(rWallRoyal - 3.8, rEff * (0.29 + rng() * 0.08))
  );
  const royalAxisCenter: [number, number] = [
    Number((precinctCx + rDir[0] * royalAxisDist).toFixed(2)),
    Number((precinctCz + rDir[1] * royalAxisDist).toFixed(2)),
  ];
  const royalPerp: [number, number] = [-rDir[1], rDir[0]];
  const palaceSide = rng() < 0.5 ? 1 : -1;
  const royalPlazaNodeId = 'node-royal-quarter';
  addNode(royalPlazaNodeId, royalAxisCenter[0], royalAxisCenter[1]);
  connectNodes(pRingNodes[1].id, royalPlazaNodeId, 1.45, true);
  connectNodes(royalPlazaNodeId, gateMidNodes['gate-royal'], 1.45, true);

  const royalWingPos = pickClearSpot(
    rDir,
    royalPerp,
    royalAxisDist,
    palaceSide,
    3.6,
    4.0,
    3.2,
    Math.atan2(-royalPerp[0] * palaceSide, -royalPerp[1] * palaceSide),
    true
  );
  const sudharmaPos = pickClearSpot(
    rDir,
    royalPerp,
    royalAxisDist,
    -palaceSide,
    3.6,
    3.8,
    3.1,
    Math.atan2(royalPerp[0] * palaceSide, royalPerp[1] * palaceSide),
    true
  );

  // Harbour Market Hall (on the avenue leading from Sea Gate to Precinct)
  const rWallSea = rayIntersectPolyDist(precinctCx, precinctCz, hDir[0], hDir[1], wallPolygon);
  const haatDist = Math.min(rWallSea - 3.2, Math.max(plazaDist + 3.8, rWallSea * 0.66));
  const haatSide = rng() < 0.5 ? 1 : -1;
  const haatPos = pickClearSpot(
    hDir,
    perpRight,
    haatDist,
    haatSide,
    3.1,
    3.8,
    2.2,
    Math.atan2(hDir[0], hDir[1]),
    true
  );

  // Sacred Tank (kunda) & Gurukula candidate positions (varied per seed across opposite quadrants)
  const rWallFourth = rayIntersectPolyDist(precinctCx, precinctCz, fourthDir[0], fourthDir[1], wallPolygon);
  const kundaDist = Math.min(
    rWallFourth - 3.6,
    Math.max(halfP + 4.4, rEff * (0.34 + rng() * 0.14))
  );
  const kundaPerp: [number, number] = [-fourthDir[1], fourthDir[0]];
  const kundaSide = rng() < 0.5 ? 1 : -1;
  const kundaPos = pickClearSpot(fourthDir, kundaPerp, kundaDist, kundaSide, 3.6, 3.6, 3.6, 0, true);
  addNode('node-kunda', kundaPos[0], kundaPos[1]);
  connectNodes(gateMidNodes['gate-west'], 'node-kunda', 1.15, false);

  const rWallOpp = rayIntersectPolyDist(precinctCx, precinctCz, oppDir[0], oppDir[1], wallPolygon);
  const guruDist = Math.min(rWallOpp - 3.8, Math.max(halfP + 4.4, rEff * (0.36 + rng() * 0.14)));
  const guruPerp: [number, number] = [-oppDir[1], oppDir[0]];
  const guruSide = rng() < 0.5 ? 1 : -1;
  const gurukulaPos = pickClearSpot(oppDir, guruPerp, guruDist, guruSide, 3.6, 3.5, 3.1, 0, true);
  addNode('node-gurukula', gurukulaPos[0], gurukulaPos[1]);
  connectNodes(gateMidNodes['gate-north'], 'node-gurukula', 1.15, false);

  // Extra landmark slots for >8 repos
  const ex1 = pickClearSpot(rDir, royalPerp, Math.min(rWallRoyal - 3.2, royalAxisDist + 4.8), palaceSide, 3.8, 2.6, 2.2, Math.atan2(rDir[0], rDir[1]), true);
  const ex2 = pickClearSpot(oppDir, guruPerp, guruDist * 0.85, -guruSide, 3.8, 2.6, 2.2, 0, true);
  const ex3 = pickClearSpot(fourthDir, kundaPerp, kundaDist * 0.88, -kundaSide, 3.8, 2.6, 2.2, 0, true);
  const ex4 = pickClearSpot(hDir, perpRight, haatDist, -haatSide, 3.3, 2.6, 2.2, quayAngle, true);
  const extraSlots: Array<{ x: number; z: number; rotY: number; nodeId: string }> = [
    { x: ex1[0], z: ex1[1], rotY: Math.atan2(rDir[0], rDir[1]), nodeId: royalPlazaNodeId },
    { x: ex2[0], z: ex2[1], rotY: 0, nodeId: gateMidNodes['gate-north'] },
    { x: ex3[0], z: ex3[1], rotY: 0, nodeId: gateMidNodes['gate-west'] },
    { x: ex4[0], z: ex4[1], rotY: quayAngle, nodeId: gateMidNodes['gate-sea'] },
  ];

  const getArchetypeSpec = (
    archetype: DwarkaArchetypeId,
    normLog: number
  ): { w: number; d: number; h: number; storeys: number; x: number; z: number; rotY: number; allowQuay: boolean; nodeId: string } => {
    switch (archetype) {
      case 'royal-palace':
        return {
          w: palacePrecinct.width,
          d: palacePrecinct.depth,
          h: Math.max(DWARKA_CONFIG.PALACE.towerHeightMin, 14.5 + normLog * 1.8),
          storeys: 3,
          x: precinctCx,
          z: precinctCz,
          rotY: palacePrecinct.rotationY,
          allowQuay: false,
          nodeId: 'precinct-center',
        };
      case 'palace-wing':
        return {
          w: 3.6 + normLog * 0.35,
          d: 2.9 + normLog * 0.3,
          h: 3.4 + normLog * 0.85,
          storeys: 2,
          x: royalWingPos[0],
          z: royalWingPos[1],
          rotY: Math.atan2(-royalPerp[0] * palaceSide, -royalPerp[1] * palaceSide),
          allowQuay: false,
          nodeId: royalPlazaNodeId,
        };
      case 'sudharma-sabha':
        return {
          w: 4.1 + normLog * 0.3,
          d: 3.3 + normLog * 0.3,
          h: 4.0 + normLog * 0.9,
          storeys: 2,
          x: sudharmaPos[0],
          z: sudharmaPos[1],
          rotY: Math.atan2(royalPerp[0] * palaceSide, royalPerp[1] * palaceSide),
          allowQuay: false,
          nodeId: royalPlazaNodeId,
        };
      case 'deepastambha':
        return {
          w: 1.55,
          d: 1.55,
          h: 4.6 + normLog * 1.1,
          storeys: 3,
          x: beaconPos[0],
          z: beaconPos[1],
          rotY: quayAngle,
          allowQuay: true,
          nodeId: 'node-beacon',
        };
      case 'dvara-gate':
        return {
          w: 3.4,
          d: 1.8,
          h: 2.6 + normLog * 0.6,
          storeys: 2,
          x: seaGate.x,
          z: seaGate.z,
          rotY: seaGate.rotationY,
          allowQuay: true,
          nodeId: 'node-gate-sea',
        };
      case 'kunda':
        return {
          w: 3.6,
          d: 3.6,
          h: 1.45 + normLog * 0.4,
          storeys: 1,
          x: kundaPos[0],
          z: kundaPos[1],
          rotY: 0,
          allowQuay: false,
          nodeId: 'node-kunda',
        };
      case 'haat-market':
        return {
          w: 3.8,
          d: 2.2,
          h: 1.65 + normLog * 0.45,
          storeys: 1,
          x: haatPos[0],
          z: haatPos[1],
          rotY: Math.atan2(hDir[0], hDir[1]),
          allowQuay: false,
          nodeId: gateMidNodes['gate-sea'],
        };
      case 'gurukula':
        return {
          w: 3.5,
          d: 3.1,
          h: 1.75 + normLog * 0.45,
          storeys: 2,
          x: gurukulaPos[0],
          z: gurukulaPos[1],
          rotY: 0,
          allowQuay: false,
          nodeId: 'node-gurukula',
        };
      default: {
        const slot = extraSlots[buildings.length % extraSlots.length];
        return {
          w: 2.6,
          d: 2.2,
          h: 1.85 + normLog * 0.5,
          storeys: 2,
          x: slot.x,
          z: slot.z,
          rotY: slot.rotY,
          allowQuay: false,
          nodeId: slot.nodeId,
        };
      }
    }
  };

  // Place occupied repo landmarks (or structural landmarks without pins if 0 repos)
  const landmarkDefs: Array<{ repo: GitHubRepoRecord | null; rankIdx: number }> =
    sortedRepos.length > 0
      ? sortedRepos.map((repo, rankIdx) => ({ repo, rankIdx }))
      : [0, 1, 2, 3, 4, 5, 6, 7].map((rankIdx) => ({ repo: null, rankIdx }));

  // Ensure Main Temple, Palace, Sabha, Beacon, Sea Gate, Kunda, Haat, Gurukula are always built even if <8 repos!
  const placedRanks = new Set<number>();
  for (const item of landmarkDefs) {
    placedRanks.add(item.rankIdx);
    const role = getLandmarkRoleForRank(item.rankIdx);
    const kb = item.repo ? getEffectiveCodebaseKb(item.repo) : 4000;
    const maxRef = Math.max(22000, maxRepoKb, 100);
    const normLog = Math.log(1 + kb) / Math.log(1 + maxRef);
    const spec = getArchetypeSpec(role.archetype, normLog);

    const bldg: DwarkaBuildingSpec = {
      id: item.repo ? `landmark-repo-${item.repo.id}` : `landmark-civic-${role.archetype}`,
      archetype: role.archetype,
      variant: (Math.floor(rng() * 3) as 0 | 1 | 2),
      zone: role.zone,
      x: spec.x,
      y: 0,
      z: spec.z,
      rotationY: spec.rotY,
      width: Number(spec.w.toFixed(2)),
      depth: Number(spec.d.toFixed(2)),
      height: Number(spec.h.toFixed(2)),
      storeys: spec.storeys,
      isLandmark: item.repo !== null,
      landmarkRank: item.repo ? role.rank : null,
      landmarkRole: role.roleTitle,
      repoId: item.repo?.id ?? null,
      repoName: item.repo?.name ?? null,
      accent: item.repo ? (uniqueColors.get(item.repo.id) ?? '#0ea5e9') : null,
      hasFlag:
        role.archetype === 'royal-palace' ||
        role.archetype === 'dvara-gate',
      connectedNodeId: spec.nodeId,
    };
    buildings.push(bldg);
    if (bldg.isLandmark) landmarksPlaced.push(bldg);
  }

  // Add remaining essential Dwarka royal & civic monuments when repo count < 8
  for (let rIdx = 0; rIdx < 8; rIdx++) {
    if (placedRanks.has(rIdx)) continue;
    const role = getLandmarkRoleForRank(rIdx);
    const spec = getArchetypeSpec(role.archetype, 0.45);
    buildings.push({
      id: `monument-${role.archetype}`,
      archetype: role.archetype,
      variant: (rIdx % 3) as 0 | 1 | 2,
      zone: role.zone,
      x: spec.x,
      y: 0,
      z: spec.z,
      rotationY: spec.rotY,
      width: Number(spec.w.toFixed(2)),
      depth: Number(spec.d.toFixed(2)),
      height: Number(spec.h.toFixed(2)),
      storeys: spec.storeys,
      isLandmark: false,
      landmarkRank: null,
      landmarkRole: role.roleTitle,
      repoId: null,
      repoName: null,
      accent: null,
      hasFlag: role.archetype === 'royal-palace' || role.archetype === 'dvara-gate',
      connectedNodeId: spec.nodeId,
    });
  }

  // Enforce central Royal Palace spire as the tallest crown (>= 2.0x next tallest)
  const centralPalace = buildings.find((b) => b.archetype === 'royal-palace');
  if (centralPalace) {
    const others = buildings.filter((b) => b.id !== centralPalace.id && (b.isLandmark || b.zone <= 4));
    const maxOtherH = Math.max(4.4, ...others.map((b) => b.height));
    centralPalace.height = Number(
      Math.max(
        DWARKA_CONFIG.PALACE.towerHeightMin,
        maxOtherH * DWARKA_CONFIG.TEMPLE_HEIGHT_TARGET_MULT
      ).toFixed(2)
    );
    // Keep any secondary shrine/temple strictly <= 78% of Palace spire and outside precinct
    const maxTempleCap = centralPalace.height * DWARKA_CONFIG.PALACE.mainTempleMaxRatio;
    for (const b of buildings) {
      if (b.id !== centralPalace.id && b.archetype === 'hilltop-shrine' && b.height > maxTempleCap) {
        b.height = Number(maxTempleCap.toFixed(2));
      }
    }
  }

  // Add Granary on the Harbour Quay (if clear)
  if (canPlaceBuilding(granaryPos[0], granaryPos[1], 3.0, 1.7, quayAngle, false, true, false)) {
    buildings.push({
      id: 'harbour-granary',
      archetype: 'granary',
      variant: (Math.floor(rng() * 2) as 0 | 1),
      zone: 4,
      x: granaryPos[0],
      y: 0,
      z: granaryPos[1],
      rotationY: quayAngle,
      width: 3.0,
      depth: 1.7,
      height: 1.25,
      storeys: 1,
      isLandmark: false,
      landmarkRank: null,
      landmarkRole: 'Harbour Granary',
      repoId: null,
      repoName: null,
      accent: null,
      connectedNodeId: 'node-gate-sea',
    });
  }

  // 9. Zone 3: Residential Wards (4 to 9 ward blocks) with Courtyard Houses, Wells, Lotus Ponds, Tulsi
  const props: DwarkaPropSpec[] = [];
  const wardCenters: Array<[number, number]> = [];
  const cosW = Math.cos(wardGridRotationRad);
  const sinW = Math.sin(wardGridRotationRad);

  const cellStep = k < 0.9 ? 6.2 : 6.8;
  const maxGridExtent = Math.floor((rEff * 0.85) / cellStep);
  const wardCandidates: Array<{ x: number; z: number; dist: number }> = [];

  for (let gx = -maxGridExtent; gx <= maxGridExtent; gx++) {
    for (let gz = -maxGridExtent; gz <= maxGridExtent; gz++) {
      const lx = gx * cellStep;
      const lz = gz * cellStep;
      const wx = precinctCx + lx * cosW - lz * sinW;
      const wz = precinctCz + lx * sinW + lz * cosW;
      const distC = Math.hypot(wx - precinctCx, wz - precinctCz);
      if (distC < halfP + 4.5) continue;
      if (signedDistPoly(wx, wz, wallPolygon) > -4.6) continue;
      // Avoid major axial roads
      if (
        avenues.some(
          (av) =>
            pointToSegDist(wx, wz, av.start[0], av.start[1], av.end[0], av.end[1]) < 3.4
        )
      ) {
        continue;
      }
      // Avoid landmarks
      if (
        buildings.some(
          (b) => Math.hypot(wx - b.x, wz - b.z) < Math.max(b.width, b.depth) + 2.8
        )
      ) {
        continue;
      }
      wardCandidates.push({ x: wx, z: wz, dist: distC });
    }
  }

  // Spread wards evenly across angular sectors around the entire city
  const sectorCount = wardCount;
  const sectorBuckets: Array<Array<{ x: number; z: number; dist: number }>> = Array.from(
    { length: sectorCount },
    () => []
  );
  for (const cand of wardCandidates) {
    const ang = Math.atan2(cand.z - precinctCz, cand.x - precinctCx) + Math.PI; // 0..2pi
    const sIdx = Math.min(sectorCount - 1, Math.floor((ang / (Math.PI * 2)) * sectorCount));
    sectorBuckets[sIdx].push(cand);
  }
  sectorBuckets.forEach((b) => b.sort((a, c) => a.dist - c.dist));

  const selectedWards: Array<{ x: number; z: number }> = [];
  const minWardSep = 6.2;
  // Round-robin pass through all sectors
  let pass = 0;
  while (selectedWards.length < wardCount && pass < 8) {
    for (let s = 0; s < sectorCount && selectedWards.length < wardCount; s++) {
      const cand = sectorBuckets[s][pass];
      if (!cand) continue;
      if (selectedWards.every((w) => Math.hypot(w.x - cand.x, w.z - cand.z) >= minWardSep)) {
        selectedWards.push({ x: Number(cand.x.toFixed(2)), z: Number(cand.z.toFixed(2)) });
      }
    }
    pass++;
  }
  // Fallback fill if any sector was blocked by harbour/palace
  if (selectedWards.length < wardCount) {
    for (const cand of wardCandidates) {
      if (selectedWards.length >= wardCount) break;
      if (selectedWards.every((w) => Math.hypot(w.x - cand.x, w.z - cand.z) >= minWardSep)) {
        selectedWards.push({ x: Number(cand.x.toFixed(2)), z: Number(cand.z.toFixed(2)) });
      }
    }
  }
  const activeWards = selectedWards.slice(0, Math.max(4, Math.min(wardCount, selectedWards.length)));
  if (activeWards.length === 0 && wardCandidates.length > 0) {
    activeWards.push({ x: Number(wardCandidates[0].x.toFixed(2)), z: Number(wardCandidates[0].z.toFixed(2)) });
  }

  // Connect each ward to nearest avenue node & populate courtyard houses around a central well
  let houseCounter = 0;
  activeWards.forEach((ward, wIdx) => {
    wardCenters.push([ward.x, ward.z]);
    const wNodeId = `ward-${wIdx}`;
    addNode(wNodeId, ward.x, ward.z);

    let nearestNode = outerRingNodes[0];
    let nearestD = Infinity;
    for (const key of Object.keys(avenueGraph)) {
      if (key === wNodeId) continue;
      const n = avenueGraph[key];
      const d = Math.hypot(n.x - ward.x, n.z - ward.z);
      if (d < nearestD) {
        nearestD = d;
        nearestNode = n;
      }
    }
    connectNodes(nearestNode.id, wNodeId, 0.95, false);

    // Central well (circular parapet) at ward center
    props.push({
      id: `well-${wIdx}`,
      kind: 'well',
      x: ward.x,
      z: ward.z,
      rotationY: wardGridRotationRad,
      scale: 0.72,
    });

    if (wIdx % 2 === 1) {
      const lpX = ward.x + cosW * 2.2;
      const lpZ = ward.z + sinW * 2.2;
      if (signedDistPoly(lpX, lpZ, wallPolygon) < -2.4) {
        props.push({
          id: `lotus-pond-${wIdx}`,
          kind: 'lotus-pond',
          x: Number(lpX.toFixed(2)),
          z: Number(lpZ.toFixed(2)),
          rotationY: wardGridRotationRad,
          scale: 0.95,
        });
      }
    }

    if (wIdx === activeWards.length - 1) {
      // Small cattle yard (goshala) near outer residential ward
      const gx = ward.x - cosW * 2.6;
      const gz = ward.z - sinW * 2.6;
      if (signedDistPoly(gx, gz, wallPolygon) < -2.5) {
        props.push({
          id: 'goshala-yard',
          kind: 'goshala',
          x: Number(gx.toFixed(2)),
          z: Number(gz.toFixed(2)),
          rotationY: wardGridRotationRad,
          scale: 1.0,
        });
      }
    }

    // Varied residential block morphology (lane rows, open square, staggered courtyard clusters)
    const blockLayouts: Array<Array<[number, number, number]>> = [
      // Pattern 0: Twin facing courtyard lanes with open central public well court
      [[-2.2, -1.9, 0], [0.2, -2.1, 0], [2.2, -1.9, 0], [-2.2, 1.9, Math.PI], [0.2, 2.1, Math.PI], [2.2, 1.9, Math.PI]],
      // Pattern 1: L-shaped noble & artisan square with wide garden terrace opening
      [[-2.1, -2.0, 0], [0.4, -2.1, 0], [2.3, -1.2, -Math.PI / 2], [2.2, 1.3, -Math.PI / 2], [-1.9, 2.0, Math.PI], [-2.3, 0.1, Math.PI / 2]],
      // Pattern 2: Staggered market-lane compounds around a tree-shaded square
      [[-2.3, -1.6, Math.PI / 2], [0.8, -2.2, 0], [2.4, -0.4, -Math.PI / 2], [1.6, 2.1, Math.PI], [-0.9, 2.2, Math.PI], [-2.2, 0.9, Math.PI / 2]],
    ];
    const pattern = blockLayouts[wIdx % blockLayouts.length];
    pattern.forEach(([ox, oz, localFacing], hIdx) => {
      const hx = Number((ward.x + ox * cosW - oz * sinW).toFixed(2));
      const hz = Number((ward.z + ox * sinW + oz * cosW).toFixed(2));
      const roll = rng();
      const arch: DwarkaArchetypeId =
        roll < 0.36
          ? 'courtyard-house-a'
          : roll < 0.74
            ? 'courtyard-house-b'
            : 'courtyard-house-c';
      const w = arch === 'courtyard-house-c' ? 1.8 : arch === 'courtyard-house-b' ? 1.6 : 1.46;
      const d = arch === 'courtyard-house-c' ? 1.62 : arch === 'courtyard-house-b' ? 1.44 : 1.34;
      const h =
        arch === 'courtyard-house-c'
          ? 1.24 + rng() * 0.28
          : arch === 'courtyard-house-b'
            ? 0.96 + rng() * 0.22
            : 0.65 + rng() * 0.16;
      const rotY = wardGridRotationRad + localFacing;

      if (canPlaceBuilding(hx, hz, w, d, rotY, false, false, true)) {
        houseCounter++;
        buildings.push({
          id: `house-${wIdx}-${hIdx}`,
          archetype: arch,
          variant: (houseCounter % 3) as 0 | 1 | 2,
          zone: 3,
          x: hx,
          y: 0,
          z: hz,
          rotationY: rotY,
          width: Number(w.toFixed(2)),
          depth: Number(d.toFixed(2)),
          height: Number(h.toFixed(2)),
          storeys: arch === 'courtyard-house-c' ? 3 : arch === 'courtyard-house-b' ? 2 : 1,
          isLandmark: false,
          landmarkRank: null,
          landmarkRole: 'Courtyard Residence',
          repoId: null,
          repoName: null,
          accent: null,
          hasJharokha: arch === 'courtyard-house-b' || arch === 'courtyard-house-c',
          hasRooftopShrine: arch === 'courtyard-house-c' && rng() < 0.35,
          connectedNodeId: wNodeId,
        });

        if (hIdx % 3 === 0) {
          props.push({
            id: `tulsi-${wIdx}-${hIdx}`,
            kind: 'tulsi-planter',
            x: Number((hx + (rng() - 0.5) * 0.35).toFixed(2)),
            z: Number((hz + (rng() - 0.5) * 0.35).toFixed(2)),
            rotationY: rotY,
            scale: 0.4,
          });
        }
      }
    });

    // Connect walkable neighborhood lane to adjacent ward if clear and reasonably close
    if (wIdx > 0) {
      const prevWard = activeWards[wIdx - 1];
      if (Math.hypot(ward.x - prevWard.x, ward.z - prevWard.z) < 16) {
        connectNodes(`ward-${wIdx - 1}`, wNodeId, 0.85, false, ((wIdx % 2 === 0 ? 1 : -1) * 0.05));
      }
    }
  });

  // Helper to face building front (+Z local) toward nearest avenue
  const orientTowardNearestAvenue = (x: number, z: number, fallbackRot: number): number => {
    let bestD = Infinity;
    let bestX = x;
    let bestZ = z;
    for (const av of avenues) {
      const pts = av.curvePoints && av.curvePoints.length >= 2 ? av.curvePoints : [av.start, av.end];
      for (let i = 0; i < pts.length - 1; i++) {
        const ax = pts[i][0];
        const az = pts[i][1];
        const bx = pts[i + 1][0];
        const bz = pts[i + 1][1];
        const dx = bx - ax;
        const dz = bz - az;
        const lenSq = dx * dx + dz * dz;
        const t = lenSq > 1e-8 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / lenSq)) : 0;
        const cx = ax + t * dx;
        const cz = az + t * dz;
        const d = Math.hypot(x - cx, z - cz);
        if (d < bestD) {
          bestD = d;
          bestX = cx;
          bestZ = cz;
        }
      }
    }
    if (bestD < 10) {
      return Number(Math.atan2(bestX - x, bestZ - z).toFixed(3));
    }
    return fallbackRot;
  };

  // Avenue-facing shophouses & civic residences flanking main boulevards
  for (const av of avenues) {
    if (!av.isMainAxis) continue;
    const pts = av.curvePoints && av.curvePoints.length >= 2 ? av.curvePoints : [av.start, av.end];
    for (let si = 0; si < pts.length - 1; si++) {
      const ax = pts[si][0];
      const az = pts[si][1];
      const bx = pts[si + 1][0];
      const bz = pts[si + 1][1];
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz);
      if (len < 2.2) continue;
      const steps = Math.max(1, Math.floor(len / 2.25));
      const nx = -dz / len;
      const nz = dx / len;
      for (let st = 0; st < steps; st++) {
        const t = (st + 0.5) / steps;
        const px = ax + dx * t;
        const pz = az + dz * t;
        if (signedDistPoly(px, pz, acropolisPolygon) < 0.8) continue;
        for (const side of [-1, 1]) {
          const offset = av.width * 0.5 + 1.05;
          const hx = Number((px + nx * side * offset).toFixed(2));
          const hz = Number((pz + nz * side * offset).toFixed(2));
          const roll = rng();
          const arch: DwarkaArchetypeId =
            roll < 0.3 ? 'courtyard-house-a' : roll < 0.72 ? 'courtyard-house-b' : 'courtyard-house-c';
          const w = arch === 'courtyard-house-c' ? 1.72 : arch === 'courtyard-house-b' ? 1.54 : 1.42;
          const d = arch === 'courtyard-house-c' ? 1.56 : arch === 'courtyard-house-b' ? 1.4 : 1.3;
          const h = arch === 'courtyard-house-c' ? 1.24 + rng() * 0.22 : arch === 'courtyard-house-b' ? 0.94 + rng() * 0.18 : 0.65 + rng() * 0.14;
          const rotY = Number(Math.atan2(-nx * side, -nz * side).toFixed(3));
          if (canPlaceBuilding(hx, hz, w, d, rotY, false, false, true)) {
            houseCounter++;
            buildings.push({
              id: `house-avenue-${houseCounter}`,
              archetype: arch,
              variant: (houseCounter % 3) as 0 | 1 | 2,
              zone: 3,
              x: hx,
              y: 0,
              z: hz,
              rotationY: rotY,
              width: w,
              depth: d,
              height: Number(h.toFixed(2)),
              storeys: arch === 'courtyard-house-c' ? 3 : arch === 'courtyard-house-b' ? 2 : 1,
              isLandmark: false,
              landmarkRank: null,
              landmarkRole: 'Courtyard Residence',
              repoId: null,
              repoName: null,
              accent: null,
              hasJharokha: arch !== 'courtyard-house-a',
              hasRooftopShrine: arch === 'courtyard-house-c' && rng() < 0.35,
              connectedNodeId: findNearestOuterRingNode(hx, hz).id,
            });
          }
        }
      }
    }
  }

  // Outer-ring courtyard houses flanking the curved outer boulevard
  for (let oi = 0; oi < outerRingNodes.length; oi++) {
    const nA = outerRingNodes[oi];
    const nB = outerRingNodes[(oi + 1) % outerRingNodes.length];
    const segLen = Math.hypot(nB.x - nA.x, nB.z - nA.z);
    const steps = Math.max(1, Math.floor(segLen / 2.6));
    for (let st = 0; st < steps; st++) {
      const t = (st + 0.5) / steps;
      const mx = nA.x + (nB.x - nA.x) * t;
      const mz = nA.z + (nB.z - nA.z) * t;
      const dx = nB.x - nA.x;
      const dz = nB.z - nA.z;
      const dLen = Math.max(0.01, Math.hypot(dx, dz));
      const nx = -dz / dLen;
      const nz = dx / dLen;
      for (const side of [-1, 1]) {
        const hx = Number((mx + nx * side * 1.65).toFixed(2));
        const hz = Number((mz + nz * side * 1.65).toFixed(2));
        const arch: DwarkaArchetypeId = (oi + st) % 3 === 0 ? 'courtyard-house-b' : 'courtyard-house-a';
        const w = arch === 'courtyard-house-b' ? 1.54 : 1.42;
        const d = arch === 'courtyard-house-b' ? 1.4 : 1.28;
        const h = arch === 'courtyard-house-b' ? 0.96 : 0.64;
        const rotY = Number(Math.atan2(-nx * side, -nz * side).toFixed(3));
        if (canPlaceBuilding(hx, hz, w, d, rotY, false, false, true)) {
          houseCounter++;
          buildings.push({
            id: `house-ring-${houseCounter}`,
            archetype: arch,
            variant: (houseCounter % 3) as 0 | 1 | 2,
            zone: 3,
            x: hx,
            y: 0,
            z: hz,
            rotationY: rotY,
            width: w,
            depth: d,
            height: h,
            storeys: arch === 'courtyard-house-b' ? 2 : 1,
            isLandmark: false,
            landmarkRank: null,
            landmarkRole: 'Courtyard Residence',
            repoId: null,
            repoName: null,
            accent: null,
            hasJharokha: arch === 'courtyard-house-b',
            hasRooftopShrine: false,
            connectedNodeId: nA.id,
          });
        }
      }
    }
  }

  // 9B. Secondary Ward Nagara Temples + Stepped Kundas + Deepastambhas (Part B3, 3..5 scaled with k)
  // Placed BEFORE extra infill courtyard houses so all wards keep prime corner sites
  const wardTemples: WardTempleSpec[] = [];
  const wardTempleTarget = Math.max(
    DWARKA_CONFIG.CITY_DETAIL.wardTemplesMin,
    Math.min(DWARKA_CONFIG.CITY_DETAIL.wardTemplesMax, Math.round(3 + (k - 0.78) * 4))
  );
  const candPool = [
    ...wardCandidates,
    ...activeWards.map((aw) => ({ x: aw.x + cosW * 2.2, z: aw.z - sinW * 2.2, dist: Math.hypot(aw.x, aw.z) })),
  ];
  for (let a = 0; a < 24; a++) {
    const ang = (a / 24) * Math.PI * 2;
    const rr = halfP + 3.6 + (a % 3) * 3.8;
    candPool.push({
      x: Number((precinctCx + Math.cos(ang) * rr * DWARKA_CONFIG.AXIS_RATIO_X).toFixed(2)),
      z: Number((precinctCz + Math.sin(ang) * rr * DWARKA_CONFIG.AXIS_RATIO_Z).toFixed(2)),
      dist: rr,
    });
  }
  for (let pass = 0; pass < 3 && wardTemples.length < wardTempleTarget; pass++) {
    const minSep = pass === 0 ? 7.2 : pass === 1 ? 4.5 : 3.2;
    for (let i = 0; i < candPool.length && wardTemples.length < wardTempleTarget; i++) {
      const cand = candPool[i];
      if (isInsidePalacePrecinct(cand.x, cand.z, palacePrecinct, pass === 0 ? 2.8 : 1.1)) continue;
      if (wardTemples.some((t) => Math.hypot(t.x - cand.x, t.z - cand.z) < minSep)) continue;
      if (!canPlaceBuilding(cand.x, cand.z, 1.85, 1.85, 0, false, false, pass < 2)) continue;
      let kx = Number((cand.x + cosW * 1.65).toFixed(2));
      let kz = Number((cand.z + sinW * 1.65).toFixed(2));
      if (signedDistPoly(kx, kz, wallPolygon) > -1.3 || isInsidePalacePrecinct(kx, kz, palacePrecinct, 0.9)) {
        kx = Number((cand.x - cosW * 1.65).toFixed(2));
        kz = Number((cand.z - sinW * 1.65).toFixed(2));
      }
      if (signedDistPoly(kx, kz, wallPolygon) > -1.0 || isInsidePalacePrecinct(kx, kz, palacePrecinct, 0.7)) continue;
      const lx = Number((cand.x - cosW * 1.1).toFixed(2));
      const lz = Number((cand.z + sinW * 1.0).toFixed(2));
      wardTemples.push({
        id: `ward-temple-${wardTemples.length}`,
        x: Number(cand.x.toFixed(2)),
        z: Number(cand.z.toFixed(2)),
        rotationY: wardGridRotationRad + (wardTemples.length % 4) * (Math.PI * 0.5),
        variant: (wardTemples.length % 3) as 0 | 1 | 2,
        kundaX: kx,
        kundaZ: kz,
        lampX: lx,
        lampZ: lz,
      });
    }
  }
  // Reserve ward temple footprints so infill courtyard houses never overlap them
  for (const wt of wardTemples) {
    reservedHeroSpots.push({ x: wt.x, z: wt.z, w: 2.3, d: 2.3, rotY: wt.rotationY });
    reservedHeroSpots.push({ x: wt.kundaX, z: wt.kundaZ, w: 1.6, d: 1.6, rotY: wt.rotationY });
  }

  // Additional courtyard houses filling urban neighborhood pockets scaled with k
  const extraTarget = Math.round(68 + 82 * ((k - 0.78) / 0.50));
  let infillPlaced = 0;
  for (let attempt = 0; attempt < extraTarget * 10 && infillPlaced < extraTarget; attempt++) {
    const ang = rng() * Math.PI * 2;
    const rad = halfP + 4.2 + rng() * (rEff * 0.72);
    const hx = Number((precinctCx + Math.cos(ang) * rad * DWARKA_CONFIG.AXIS_RATIO_X).toFixed(2));
    const hz = Number((precinctCz + Math.sin(ang) * rad * DWARKA_CONFIG.AXIS_RATIO_Z).toFixed(2));
    if (wardTemples.some((wt) => Math.hypot(hx - wt.x, hz - wt.z) < 2.2 || Math.hypot(hx - wt.kundaX, hz - wt.kundaZ) < 1.8)) continue;
    const roll = rng();
    const arch: DwarkaArchetypeId =
      roll < 0.4 ? 'courtyard-house-a' : roll < 0.78 ? 'courtyard-house-b' : 'courtyard-house-c';
    const w = arch === 'courtyard-house-c' ? 1.68 : arch === 'courtyard-house-b' ? 1.52 : 1.4;
    const d = arch === 'courtyard-house-c' ? 1.54 : arch === 'courtyard-house-b' ? 1.38 : 1.28;
    const h = arch === 'courtyard-house-c' ? 1.22 : arch === 'courtyard-house-b' ? 0.94 : 0.64;
    const rotY = orientTowardNearestAvenue(hx, hz, wardGridRotationRad + (Math.floor(rng() * 4) * Math.PI) / 2);
    if (canPlaceBuilding(hx, hz, w, d, rotY, false, false, true)) {
      houseCounter++;
      infillPlaced++;
      buildings.push({
        id: `house-infill-${houseCounter}`,
        archetype: arch,
        variant: (houseCounter % 3) as 0 | 1 | 2,
        zone: 3,
        x: hx,
        y: 0,
        z: hz,
        rotationY: rotY,
        width: w,
        depth: d,
        height: h,
        storeys: arch === 'courtyard-house-c' ? 3 : arch === 'courtyard-house-b' ? 2 : 1,
        isLandmark: false,
        landmarkRank: null,
        landmarkRole: 'Courtyard Residence',
        repoId: null,
        repoName: null,
        accent: null,
        hasJharokha: arch !== 'courtyard-house-a',
        hasRooftopShrine: arch === 'courtyard-house-c' && rng() < 0.3,
        connectedNodeId: findNearestOuterRingNode(hx, hz).id,
      });
    }
  }

  // 10. Sacred Trees & Groves (organic clustered distribution, zero intersections with roads/walls/buildings)
  const trees: DwarkaTreeSpec[] = [];
  const treeTarget = Math.round(165 + 150 * ((k - 0.78) / 0.50));

  const isTreeSpotClear = (tx: number, tz: number, isPalm = false): boolean => {
    if (signedDistPoly(tx, tz, coastline) > -1.05) return false;
    // Do not clip into fortified wall polygon or bastions
    if (Math.abs(signedDistPoly(tx, tz, wallPolygon)) < 0.85) return false;
    if (Math.abs(signedDistPoly(tx, tz, acropolisPolygon)) < 0.85) return false;
    if (!isPalm && signedDistPoly(tx, tz, acropolisPolygon) <= 0.1) return false;
    if (bastions.some((ba) => Math.hypot(tx - ba.x, tz - ba.z) < ba.radius + 0.65)) return false;
    if (avenues.some((av) => pointToAvenueDist(tx, tz, av) < av.width * 0.68 + 0.5)) return false;
    if (buildings.some((b) => Math.hypot(tx - b.x, tz - b.z) < Math.max(b.width, b.depth) * 0.66 + 0.65)) {
      return false;
    }
    if (props.some((pr) => pr.kind !== 'lamp-pillar' && Math.hypot(tx - pr.x, tz - pr.z) < 1.15)) {
      return false;
    }
    if (trees.some((t) => Math.hypot(tx - t.x, tz - t.z) < 0.55)) return false;
    return true;
  };

  // Banyan near Gurukula
  if (isTreeSpotClear(gurukulaPos[0] + 2.35, gurukulaPos[1] + 1.9)) {
    trees.push({
      x: Number((gurukulaPos[0] + 2.35).toFixed(2)),
      z: Number((gurukulaPos[1] + 1.9).toFixed(2)),
      scale: 1.38,
      kind: 'banyan',
      variant: 0,
    });
  }

  // Organic coastal coconut palm clumps along beaches outside walls (non-uniform clusters)
  const palmClusterCount = Math.round(9 + k * 7);
  for (let c = 0; c < palmClusterCount; c++) {
    const baseIdx = Math.floor(rng() * coastline.length);
    const pt = coastline[baseIdx];
    const inFactor = 0.90 + rng() * 0.04;
    const cx = pt[0] * inFactor;
    const cz = pt[1] * inFactor;
    const clusterSize = 2 + Math.floor(rng() * 3);
    for (let m = 0; m < clusterSize; m++) {
      const px = Number((cx + (rng() - 0.5) * 2.1).toFixed(2));
      const pz = Number((cz + (rng() - 0.5) * 2.1).toFixed(2));
      if (signedDistPoly(px, pz, wallPolygon) > 0.75 && isTreeSpotClear(px, pz, true)) {
        trees.push({
          x: px,
          z: pz,
          scale: 0.78 + rng() * 0.42,
          kind: 'coconut-palm',
          variant: ((c + m) % 3) as 0 | 1 | 2,
        });
      }
    }
  }

  // Natural multi-tree sacred groves filling garden pockets evenly
  const interiorKinds: DwarkaTreeKind[] = ['kadamba', 'peepal', 'banyan', 'banana-clump'];
  const groveAnchors = Math.round(28 + k * 24);
  for (let g = 0; g < groveAnchors * 4 && trees.length < treeTarget; g++) {
    const ang = rng() * Math.PI * 2;
    const rad = halfP + 2.2 + rng() * rEff * 0.80;
    const gx = precinctCx + Math.cos(ang) * rad * DWARKA_CONFIG.AXIS_RATIO_X;
    const gz = precinctCz + Math.sin(ang) * rad * DWARKA_CONFIG.AXIS_RATIO_Z;
    if (!isTreeSpotClear(gx, gz)) continue;
    const clusterSize = 2 + Math.floor(rng() * 4);
    for (let m = 0; m < clusterSize && trees.length < treeTarget; m++) {
      const tx = Number((gx + (rng() - 0.5) * 2.2).toFixed(2));
      const tz = Number((gz + (rng() - 0.5) * 2.2).toFixed(2));
      if (!isTreeSpotClear(tx, tz)) continue;
      const kind = interiorKinds[Math.floor(rng() * interiorKinds.length)];
      trees.push({
        x: tx,
        z: tz,
        scale: kind === 'banyan' ? 1.12 + rng() * 0.22 : 0.72 + rng() * 0.42,
        kind,
        variant: ((g + m) % 3) as 0 | 1 | 2,
      });
    }
  }

  // 11. Lamp Pillars & Divine Aarti Plinth Lamps
  const lampPositions: DwarkaPlan['lampPositions'] = [];
  // Plinth aarti ring (16 lamps around Main Temple jagati)
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    lampPositions.push({
      x: Number((precinctCx + Math.cos(ang) * 2.55).toFixed(2)),
      y: 0.68,
      z: Number((precinctCz + Math.sin(ang) * 2.55).toFixed(2)),
      isPlinthAarti: true,
    });
  }
  // Avenue & precinct lamps along curved axes (capped by DIVINE_LAYER.lampMaxCount)
  for (const av of avenues) {
    if (lampPositions.length >= DWARKA_CONFIG.DIVINE_LAYER.lampMaxCount) break;
    if (!av.isMainAxis) continue;
    const pts = av.curvePoints && av.curvePoints.length >= 2 ? av.curvePoints : [av.start, av.end];
    for (let pi = 0; pi < pts.length - 1; pi++) {
      if (lampPositions.length >= DWARKA_CONFIG.DIVINE_LAYER.lampMaxCount) break;
      const a = pts[pi];
      const b = pts[pi + 1];
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const len = Math.hypot(dx, dz);
      if (len < 1.8) continue;
      const nx = -dz / len;
      const nz = dx / len;
      const count = pts.length > 2 ? 1 : Math.min(4, Math.floor(len / 4.2));
      for (let s = 1; s <= count; s++) {
        if (lampPositions.length >= DWARKA_CONFIG.DIVINE_LAYER.lampMaxCount) break;
        const t = s / (count + 1);
        const side = (s + pi) % 2 === 0 ? 1 : -1;
        const lx = Number((a[0] + dx * t + nx * (av.width * 0.62) * side).toFixed(2));
        const lz = Number((a[1] + dz * t + nz * (av.width * 0.62) * side).toFixed(2));
        if (buildings.some((bd) => Math.hypot(lx - bd.x, lz - bd.z) < Math.max(bd.width, bd.depth) * 0.55)) {
          continue;
        }
        lampPositions.push({ x: lx, y: 0.42, z: lz, isPlinthAarti: false });
        props.push({
          id: `lamp-pillar-${lampPositions.length}`,
          kind: 'lamp-pillar',
          x: lx,
          z: lz,
          rotationY: 0,
          scale: 1,
        });
      }
    }
  }

  // 12. Ancient Ships (3..9 moored at quay, 2..5 sailing looping routes around the island)
  const ships: DwarkaShipSpec[] = [];
  const mooredCount = Math.max(3, Math.min(9, Math.round(3 + 6 * ((k - 0.78) / 0.50))));
  const sailingCount = Math.max(2, Math.min(5, Math.round(2 + 3 * ((k - 0.78) / 0.50))));

  for (let m = 0; m < mooredCount; m++) {
    const along = 0.42 + (m / Math.max(1, mooredCount - 1)) * 0.52;
    const isInnerBasin = m % 3 === 0;
    const side = isInnerBasin ? 1 : -1;
    const lateral = isInnerBasin ? quayWidth * 0.68 + 0.65 : quayWidth * 0.74 + 1.05;
    const distOut = rCoastHarbour + quayLength * along;
    const sx = Number((precinctCx + hDir[0] * distOut + perpRight[0] * lateral * side).toFixed(2));
    const sz = Number((precinctCz + hDir[1] * distOut + perpRight[1] * lateral * side).toFixed(2));
    ships.push({
      id: `ship-moored-${m}`,
      kind: m % 2 === 0 ? 'merchant-vessel' : 'fishing-boat',
      moored: true,
      x: sx,
      z: sz,
      heading: quayAngle + (side > 0 ? 0.22 : -0.22),
      scale: m % 2 === 0 ? 1.24 : 0.92,
    });
  }

  for (let s = 0; s < sailingCount; s++) {
    const ringPad = 9.5 + s * 3.8 + quayLength * 0.45;
    const routeWaypoints: Array<[number, number]> = [];
    const wpCount = 12;
    for (let wi = 0; wi < wpCount; wi++) {
      const ang = (wi / wpCount) * Math.PI * 2 + s * 0.4;
      const rC = rayIntersectPolyDist(0, 0, Math.cos(ang), Math.sin(ang), coastline);
      const rS = rC + ringPad + Math.sin(wi * 2 + s) * 1.8;
      routeWaypoints.push([
        Number((Math.cos(ang) * rS).toFixed(2)),
        Number((Math.sin(ang) * rS).toFixed(2)),
      ]);
    }
    const startWp = routeWaypoints[0];
    ships.push({
      id: `ship-sail-${s}`,
      kind: s % 2 === 0 ? 'merchant-vessel' : 'fishing-boat',
      moored: false,
      x: startWp[0],
      z: startWp[1],
      heading: 0,
      scale: s % 2 === 0 ? 1.28 : 0.96,
      routeWaypoints,
      speed:
        DWARKA_CONFIG.SEA_AND_SHIPS.shipMinSpeed +
        rng() *
          (DWARKA_CONFIG.SEA_AND_SHIPS.shipMaxSpeed -
            DWARKA_CONFIG.SEA_AND_SHIPS.shipMinSpeed),
      phase: rng(),
    });
  }

  // 13. Ambient Ancient Life (<=24 items: chariots, cows, elephants, peacocks; zero humans)
  const ambientItems: DwarkaAmbientItem[] = [];
  const mainLoops: Array<Array<[number, number]>> = [
    [
      [pRingNodes[0].x, pRingNodes[0].z],
      [pCorners[0].x, pCorners[0].z],
      [pRingNodes[1].x, pRingNodes[1].z],
      [pCorners[1].x, pCorners[1].z],
      [pRingNodes[2].x, pRingNodes[2].z],
      [pCorners[2].x, pCorners[2].z],
      [pRingNodes[3].x, pRingNodes[3].z],
      [pCorners[3].x, pCorners[3].z],
    ],
    [
      [precinctCx + hDir[0] * (plazaDist + 1.5), precinctCz + hDir[1] * (plazaDist + 1.5)],
      [precinctCx + hDir[0] * (rWallSea - 2.0), precinctCz + hDir[1] * (rWallSea - 2.0)],
    ],
    [
      [precinctCx + rDir[0] * (ringDist + 1.5), precinctCz + rDir[1] * (ringDist + 1.5)],
      [royalAxisCenter[0], royalAxisCenter[1]],
    ],
  ];

  const chariotCount = Math.min(DWARKA_CONFIG.AMBIENT_LIFE.maxChariots, 3 + Math.round(k * 2));
  for (let c = 0; c < chariotCount; c++) {
    ambientItems.push({
      id: `chariot-${c}`,
      kind: 'chariot',
      waypoints: mainLoops[c % mainLoops.length],
      speed: 0.75 + rng() * 0.45,
      phase: rng(),
      scale: 0.95,
    });
  }

  // Elephants near Royal Palace courtyard
  const eleCount = Math.min(DWARKA_CONFIG.AMBIENT_LIFE.maxElephants, 2 + Math.floor(rng() * 3));
  for (let e = 0; e < eleCount; e++) {
    const ex = royalAxisCenter[0] + royalPerp[0] * (1.2 + e * 0.45) * palaceSide;
    const ez = royalAxisCenter[1] + royalPerp[1] * (1.2 + e * 0.45) * palaceSide;
    ambientItems.push({
      id: `elephant-${e}`,
      kind: 'elephant',
      waypoints: [
        [Number(ex.toFixed(2)), Number(ez.toFixed(2))],
        [Number((ex + rDir[0] * 1.4).toFixed(2)), Number((ez + rDir[1] * 1.4).toFixed(2))],
      ],
      speed: 0.22 + rng() * 0.12,
      phase: rng(),
      scale: 0.85,
    });
  }

  // Cows near Goshala
  const goshala = props.find((p) => p.kind === 'goshala');
  const cowCount = Math.min(DWARKA_CONFIG.AMBIENT_LIFE.maxCows, 3 + Math.floor(rng() * 4));
  if (goshala) {
    for (let c = 0; c < cowCount; c++) {
      const ang = (c / cowCount) * Math.PI * 2;
      const cx = goshala.x + Math.cos(ang) * 0.85;
      const cz = goshala.z + Math.sin(ang) * 0.85;
      ambientItems.push({
        id: `cow-${c}`,
        kind: 'cow',
        waypoints: [
          [Number(cx.toFixed(2)), Number(cz.toFixed(2))],
          [Number((cx + 0.45).toFixed(2)), Number((cz + 0.35).toFixed(2))],
        ],
        speed: 0.14 + rng() * 0.08,
        phase: rng(),
        scale: 0.75,
      });
    }
  }

  // Peacocks in 2..4 garden spots
  const peacockCount = Math.min(DWARKA_CONFIG.AMBIENT_LIFE.maxPeacocks, 2 + Math.floor(rng() * 3));
  for (let p = 0; p < peacockCount; p++) {
    const pond = props.find((pr) => pr.kind === 'lotus-pond');
    const px = pond ? pond.x + (p - 1) * 0.8 : precinctCx + fourthDir[0] * 7.2 + p * 0.7;
    const pz = pond ? pond.z + 0.9 : precinctCz + fourthDir[1] * 7.2;
    ambientItems.push({
      id: `peacock-${p}`,
      kind: 'peacock',
      waypoints: [[Number(px.toFixed(2)), Number(pz.toFixed(2))]],
      speed: 0.1,
      phase: rng(),
      scale: 0.8,
    });
  }

  // 14. Five Numbered Zone Markers for 2D Master Plan
  // Pick a distinct Residential Ward centroid that clears Markers 1 (Temple), 2 (Palace), and 4 (Harbour)
  let wardMarkerPos: [number, number] = [
    precinctCx + fourthDir[0] * (rEff * 0.45),
    precinctCz + fourthDir[1] * (rEff * 0.45),
  ];
  if (wardCenters.length > 0) {
    let bestScore = -Infinity;
    for (const wc of wardCenters) {
      const d1 = Math.hypot(wc[0] - precinctCx, wc[1] - precinctCz);
      const d2 = Math.hypot(wc[0] - royalWingPos[0], wc[1] - royalWingPos[1]);
      const d4 = Math.hypot(wc[0] - quayCenter[0], wc[1] - quayCenter[1]);
      const score = Math.min(d1, d2, d4);
      if (score > bestScore) {
        bestScore = score;
        wardMarkerPos = wc;
      }
    }
  }
  const wallMarkerPt = wallPolygon[Math.floor(wallPolygon.length * 0.35)] ?? wallPolygon[0];

  const zoneMarkers: DwarkaZoneMarker[] = [
    { zoneNumber: 1, label: 'Royal Palace (Rajaprasada)', x: precinctCx, z: precinctCz },
    { zoneNumber: 2, label: 'Rajasabha & Wing', x: sudharmaPos[0], z: sudharmaPos[1] },
    {
      zoneNumber: 3,
      label: 'Residential Quarters',
      x: Number(wardMarkerPos[0].toFixed(2)),
      z: Number(wardMarkerPos[1].toFixed(2)),
    },
    { zoneNumber: 4, label: 'Harbour', x: quayCenter[0], z: quayCenter[1] },
    { zoneNumber: 5, label: 'Fortified Walls', x: wallMarkerPt[0], z: wallMarkerPt[1] },
  ];

  // Stamp exact terrain elevation on every building, gate, bastion, prop, tree, and lamp
  for (const b of buildings) {
    if (b.archetype === 'deepastambha') {
      b.y = 0.08;
    } else if (b.archetype === 'granary') {
      b.y = 0.08;
    } else {
      b.y = elevAt(b.x, b.z);
    }
  }
  for (const g of gates) g.y = elevAt(g.x, g.z);
  for (const ba of bastions) ba.y = elevAt(ba.x, ba.z);
  for (const p of props) p.y = elevAt(p.x, p.z);
  for (const t of trees) t.y = elevAt(t.x, t.z);
  for (const wt of wardTemples) wt.y = elevAt(wt.x, wt.z);
  for (const lp of lampPositions) {
    lp.y = Number((lp.y + elevAt(lp.x, lp.z)).toFixed(3));
  }

  const generationTimeMs = Number((performance.now() - t0).toFixed(2));

  return {
    seed,
    sizeClass,
    sizeFactorK: k,
    baseRadiusR: R,
    wardCount,
    wardGridRotationRad: Number(wardGridRotationRad.toFixed(4)),
    coastline,
    wallPolygon,
    acropolisPolygon,
    acropolisElevation,
    bastions,
    gates,
    precinct,
    palacePrecinct,
    wardTemples,
    harbour,
    avenues,
    avenueGraph,
    buildings,
    props,
    trees,
    ships,
    ambientItems: ambientItems.slice(0, DWARKA_CONFIG.AMBIENT_LIFE.maxItems),
    lampPositions,
    zoneMarkers,
    bounds,
    retriesUsed,
    generationTimeMs,
  };
}

/**
 * Pure, seeded Dwarka master plan generator with automatic rule validation and retries.
 */
export function generate(
  seedInput: number | string,
  repos: GitHubRepoRecord[],
  sizeClass?: IslandSizeCategory
): DwarkaPlan {
  const baseSeed =
    typeof seedInput === 'number' ? (seedInput >>> 0) || 1 : hashString(seedInput || 'dwarka');

  let lastPlan: DwarkaPlan | null = null;
  for (let retry = 0; retry <= DWARKA_CONFIG.MAX_SEED_RETRIES; retry++) {
    const attemptSeed = (baseSeed + retry) >>> 0 || 1;
    const candidate = buildPlanAttempt(attemptSeed, repos, sizeClass, retry);
    const check = validateDwarkaPlan(candidate);
    if (check.valid) {
      return candidate;
    }
    lastPlan = candidate;
  }

  return lastPlan!;
}
