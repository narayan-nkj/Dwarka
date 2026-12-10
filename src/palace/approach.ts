import type { PalaceGeometryCollector } from './bucket';

/**
 * Zone A2.1 — Rajmarg Processional Approach:
 * - Paired stone entrance terrace & lighter ceremonial paving strip leading into Simhadvara
 * - Flanking double rows of Kadamba avenue trees
 * - Carved lamp pillars spaced at ~1.2 road widths
 * - Tall saffron banner standards every ~3 road widths
 * - Pair of sculpted ancient stone guardian elephants (sculpture only, zero humans)
 */
export function appendRajmargApproach(
  col: PalaceGeometryCollector,
  y0: number,
  precinctHalfD: number,
  roadW: number,
  bannerTargets: Array<{ x: number; y: number; z: number; h: number }>
): void {
  const startZ = precinctHalfD + 0.15;
  const length = 6.2;

  // Lighter marble-limestone ceremonial approach pavement strip (2x standard avenue width)
  col.addBox('ivoryMarble', roadW, 0.045, length, 0, y0 + 0.022, startZ + length * 0.5);
  // Subtle golden processional centerline inlay borders
  for (const sx of [-1, 1]) {
    col.addBox('sandstone', 0.14, 0.065, length, sx * (roadW * 0.48), y0 + 0.032, startZ + length * 0.5);
  }

  // Lamp pillars spaced along both edges (~1.2 road widths)
  const lampStep = roadW * 1.1;
  for (let d = 0.6; d <= length - 0.5; d += lampStep) {
    const lz = startZ + d;
    for (const sx of [-1, 1]) {
      const lx = sx * (roadW * 0.52);
      col.addCyl('sandstone', 0.042, 0.06, 0.62, 6, lx, y0 + 0.31, lz);
      col.addCyl('gold', 0.1, 0.06, 0.05, 8, lx, y0 + 0.64, lz);
      col.addSphere('lampGlow', 0.055, 6, 5, lx, y0 + 0.72, lz);
      col.idleLamps.push({ x: lx, y: y0 + 0.72, z: lz, phase: d * 0.9 + sx });
    }
  }

  // Tall saffron banner poles & Kadamba tree double rows
  for (let bIdx = 0; bIdx < 2; bIdx++) {
    const bz = startZ + 1.4 + bIdx * (roadW * 1.45);
    for (const sx of [-1, 1]) {
      const bx = sx * (roadW * 0.64);
      col.addBox('ivoryMarble', 0.24, 0.14, 0.24, bx, y0 + 0.07, bz);
      col.addCyl('gold', 0.022, 0.032, 1.55, 6, bx, y0 + 0.92, bz);
      bannerTargets.push({ x: bx, y: y0 + 1.68, z: bz, h: 0.26 });

      // Paired avenue Kadamba tree beside outer curb
      const tx = sx * (roadW * 0.88);
      col.addCyl('timber', 0.05, 0.075, 0.48, 6, tx, y0 + 0.24, bz + 0.45);
      col.addSphere('foliageDark', 0.32, 8, 6, tx, y0 + 0.62, bz + 0.45, 0.92);
      col.addSphere('foliageLight', 0.22, 7, 5, tx + sx * 0.1, y0 + 0.72, bz + 0.38, 0.85);
    }
  }

  // Twin sculpted stone guardian elephants flanking the precinct entrance threshold
  for (const sx of [-1, 1]) {
    const ex = sx * (roadW * 0.36);
    const ez = startZ + 0.35;
    // Pedestal plinth
    col.addBox('ivoryMarble', 0.68, 0.26, 0.86, ex, y0 + 0.13, ez);
    // Low-poly ancient stone elephant sculpture (body, howdah caparison, legs, head, raised trunk, gold tusks)
    col.addBox('sandstone', 0.42, 0.34, 0.56, ex, y0 + 0.5, ez - 0.04);
    col.addBox('saffron', 0.34, 0.09, 0.32, ex, y0 + 0.7, ez - 0.06);
    col.addBox('ivoryMarble', 0.24, 0.24, 0.24, ex, y0 + 0.58, ez + 0.28);
    // Four sturdy stone legs
    for (const lx of [-0.14, 0.14]) {
      for (const lz of [-0.2, 0.18]) {
        col.addCyl('sandstone', 0.06, 0.07, 0.18, 6, ex + lx, y0 + 0.35, ez + lz);
      }
    }
    // Raised ceremonial trunk & gold tusks
    col.addCyl('sandstone', 0.036, 0.052, 0.28, 6, ex, y0 + 0.64, ez + 0.43, 0, -0.45);
    for (const tx of [-0.08, 0.08]) {
      col.addCyl('gold', 0.014, 0.022, 0.16, 5, ex + tx, y0 + 0.52, ez + 0.42, 0, 0.8);
    }
  }
}
