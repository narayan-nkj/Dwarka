import type { PalaceGeometryCollector } from './bucket';

/**
 * Zone A2.3 (Outer Court) & Zone A4 (Royal Plaza):
 * - Expansive paved Outer Court framed by 3-sided pillared cloisters (2 rows x 9 pillars per side)
 * - Rectangular reflecting pool (~40% of Outer Court area) with stepped marble coping,
 *   12 instanced lotus pads & 4 open pink lotus blooms
 * - A4 Plaza spec metadata returned for main plaza texture mesh
 */
export function appendOuterCourtAndCloisters(
  col: PalaceGeometryCollector,
  y0: number,
  courtZCenter: number,
  courtW: number,
  courtD: number
): { poolCenter: [number, number, number]; poolSize: [number, number] } {
  // Paved limestone court floor
  col.addBox('sandstone', courtW, 0.06, courtD, 0, y0 + 0.03, courtZCenter);

  // Three-sided pillared cloister (West, East, and South flanking wings, 2 rows x 9 pillars each side)
  const cloisterH = 1.48;
  const rows = 2;
  const colsPerSide = 9;

  // East & West cloister colonnades
  for (const sx of [-1, 1]) {
    const outerX = sx * (courtW * 0.45);
    col.addBox('honeyStone', 0.22, cloisterH, courtD * 0.94, outerX + sx * 0.32, y0 + cloisterH * 0.5, courtZCenter);
    for (let r = 0; r < rows; r++) {
      const px = outerX - sx * r * 0.52;
      for (let c = 0; c < colsPerSide; c++) {
        const pz = courtZCenter - courtD * 0.42 + (c / (colsPerSide - 1)) * (courtD * 0.84);
        col.addStambhaPillar(px, y0 + 0.06, pz, cloisterH - 0.06, 0.044, 'ivoryMarble', 'sandstone');
      }
    }
    // Flat cloister roof slab with gilded gold edge beam
    const roofCenterX = outerX - sx * 0.14;
    col.addBox('ivoryMarble', 1.15, 0.1, courtD * 0.96, roofCenterX, y0 + cloisterH + 0.05, courtZCenter);
    col.addBox('gold', 1.19, 0.055, courtD * 0.98, roofCenterX, y0 + cloisterH + 0.12, courtZCenter);
  }

  // Front cloister galleries flanking Simhadvara passage (+Z end of outer court)
  for (const sx of [-1, 1]) {
    const segW = courtW * 0.28;
    const segCx = sx * (courtW * 0.31);
    const zFront = courtZCenter + courtD * 0.44;
    for (let r = 0; r < rows; r++) {
      const pz = zFront - r * 0.46;
      for (let c = 0; c < 4; c++) {
        const px = segCx - segW * 0.42 + (c / 3) * (segW * 0.84);
        col.addStambhaPillar(px, y0 + 0.06, pz, cloisterH - 0.06, 0.044, 'ivoryMarble', 'sandstone');
      }
    }
    col.addBox('ivoryMarble', segW, 0.1, 0.92, segCx, y0 + cloisterH + 0.05, zFront - 0.2);
    col.addBox('gold', segW + 0.06, 0.05, 0.96, segCx, y0 + cloisterH + 0.12, zFront - 0.2);
  }

  // Stepped Rectangular Reflecting Pool (~40% of central court space)
  const poolW = courtW * 0.46;
  const poolD = courtD * 0.64;
  col.addBox('ivoryMarble', poolW + 0.48, 0.14, poolD + 0.48, 0, y0 + 0.07, courtZCenter);
  col.addBox('sandstone', poolW + 0.22, 0.1, poolD + 0.22, 0, y0 + 0.12, courtZCenter);
  const waterY = y0 + 0.145;

  // 12 instanced lotus pads arranged naturally in pool + 4 open pink lotus blooms
  for (let i = 0; i < 12; i++) {
    const fx = ((i * 37) % 100) / 100 - 0.5;
    const fz = ((i * 61) % 100) / 100 - 0.5;
    const lx = fx * (poolW * 0.72);
    const lz = courtZCenter + fz * (poolD * 0.72);
    col.lotusPadInstances.push({
      x: lx,
      y: waterY + 0.014,
      z: lz,
      ry: i * 1.1,
      sx: 0.85 + (i % 3) * 0.22,
      sz: 0.85 + ((i + 1) % 3) * 0.22,
    });
    if (i < 4) {
      // Sculpted multi-petal pink lotus blossom
      col.addCone('lotusPink', 0.09, 0.07, 6, lx, waterY + 0.045, lz, i * 0.7);
      col.addSphere('gold', 0.032, 6, 5, lx, waterY + 0.065, lz);
    }
  }

  return {
    poolCenter: [0, waterY, courtZCenter],
    poolSize: [poolW, poolD],
  };
}
