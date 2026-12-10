import { DWARKA_CONFIG } from '../dwarka/config';

export interface PalacePrecinctLayout {
  centerX: number;
  centerZ: number;
  /** Direction vector pointing toward Harbour Gate (+Z local of palace). */
  forwardX: number;
  forwardZ: number;
  rotationY: number;
  /** Width perpendicular to main axis (min 11.4, grows up to 1.15x on L/XL). */
  width: number;
  /** Depth along main axis (~1.25x width, min 14.25). */
  depth: number;
  area: number;
  /** Axis polygon corners in world coordinates for ground terrace & containment checks. */
  polygon: Array<[number, number]>;
}

/**
 * Reserves the rectangular Royal Palace (Rajaprasada) precinct FIRST at the exact city
 * center facing the harbour boulevard. Never shrinks with k; expands gently up to 1.15x on large islands.
 */
export function reservePalacePrecinct(
  centerX: number,
  centerZ: number,
  harbourDir: [number, number],
  sizeFactorK: number
): PalacePrecinctLayout {
  const grow = sizeFactorK > 1.05 ? Math.min(DWARKA_CONFIG.PALACE.largeGrowMax, 1 + (sizeFactorK - 1.05) * 0.65) : 1.0;
  const width = Number((DWARKA_CONFIG.PALACE.baseWidth * grow).toFixed(2));
  const depth = Number((width * 1.25).toFixed(2));
  const rotationY = Math.atan2(harbourDir[0], harbourDir[1]);

  const fwdX = harbourDir[0];
  const fwdZ = harbourDir[1];
  const rightX = -fwdZ;
  const rightZ = fwdX;
  const hw = width * 0.5;
  const hd = depth * 0.5;

  const corners: Array<[number, number]> = [
    [Number((centerX + rightX * hw + fwdX * hd).toFixed(2)), Number((centerZ + rightZ * hw + fwdZ * hd).toFixed(2))],
    [Number((centerX - rightX * hw + fwdX * hd).toFixed(2)), Number((centerZ - rightZ * hw + fwdZ * hd).toFixed(2))],
    [Number((centerX - rightX * hw - fwdX * hd).toFixed(2)), Number((centerZ - rightZ * hw - fwdZ * hd).toFixed(2))],
    [Number((centerX + rightX * hw - fwdX * hd).toFixed(2)), Number((centerZ + rightZ * hw - fwdZ * hd).toFixed(2))],
  ];

  return {
    centerX,
    centerZ,
    forwardX: fwdX,
    forwardZ: fwdZ,
    rotationY,
    width,
    depth,
    area: Number((width * depth).toFixed(2)),
    polygon: corners,
  };
}

/**
 * Checks whether world coordinate `(x, z)` falls inside the reserved Palace precinct
 * plus an optional safety buffer margin.
 */
export function isInsidePalacePrecinct(
  x: number,
  z: number,
  precinct: PalacePrecinctLayout,
  margin = 0.6
): boolean {
  const dx = x - precinct.centerX;
  const dz = z - precinct.centerZ;
  const rightX = -precinct.forwardZ;
  const rightZ = precinct.forwardX;
  const localRight = dx * rightX + dz * rightZ;
  const localFwd = dx * precinct.forwardX + dz * precinct.forwardZ;
  return (
    Math.abs(localRight) <= precinct.width * 0.5 + margin &&
    Math.abs(localFwd) <= precinct.depth * 0.5 + margin
  );
}
