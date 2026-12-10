import type { PalaceGeometryCollector } from './bucket';

/**
 * Zone A2.4 — Rajasabha (Royal Court Hall):
 * - Open 7x5 pillared assembly hall (35 lotus-bell Stambha pillars with gold bands) on a stepped dais
 * - 3-tier stepped pyramidal roof with gilded ridges, gavaksha arched motifs per face, and corner finials
 * - Visible through open sides: central stepped dais bearing an EMPTY sculpted golden throne
 *   (tall back, twin columns, gold-fringed chhatra canopy; NO human figures) + diya lamp rows
 */
export function appendRajasabhaHall(
  col: PalaceGeometryCollector,
  y0: number,
  sabhaZCenter: number
): void {
  const w = 4.2;
  const d = 2.2;
  const plinthH = 0.44;

  // Raised 2-step ivory & sandstone dais
  col.addBox('ivoryMarble', w + 0.44, 0.22, d + 0.44, 0, y0 + 0.11, sabhaZCenter);
  col.addBox('sandstone', w + 0.14, 0.22, d + 0.14, 0, y0 + 0.33, sabhaZCenter);

  // Broad ceremonial front & rear steps
  for (const sz of [1, -1]) {
    for (let st = 0; st < 4; st++) {
      col.addBox('ivoryMarble', 1.72, 0.11, 0.2, 0, y0 + 0.055 + st * 0.1, sabhaZCenter + sz * (d * 0.5 + 0.48 - st * 0.14));
    }
  }

  // Exact 7x5 (35) open carved lotus-bell Stambha pillar grid
  const colH = 1.62;
  const pY = y0 + plinthH;
  const cols = 7;
  const rows = 5;
  for (let cx = 0; cx < cols; cx++) {
    for (let rz = 0; rz < rows; rz++) {
      // Leave central 3x1 dais clear so empty golden throne stands prominently visible
      if (rz === 2 && cx >= 2 && cx <= 4) continue;
      const px = -w * 0.44 + (cx / (cols - 1)) * (w * 0.88);
      const pz = sabhaZCenter - d * 0.42 + (rz / (rows - 1)) * (d * 0.84);
      col.addStambhaPillar(px, pY, pz, colH, 0.046, 'ivoryMarble', 'sandstone');
    }
  }

  // Inner Stepped Royal Throne Dais + Empty Golden Throne (Simhasana) + Gold Chhatra Canopy
  col.addBox('ivoryMarble', 1.35, 0.16, 1.05, 0, pY + 0.08, sabhaZCenter);
  col.addBox('gold', 1.15, 0.06, 0.88, 0, pY + 0.19, sabhaZCenter);
  // Empty throne seat, armrests, tall curved back & slim flanking chhatra columns (zero figures)
  const seatY = pY + 0.22;
  col.addBox('gold', 0.44, 0.16, 0.36, 0, seatY + 0.08, sabhaZCenter);
  col.addBox('deepMaroon', 0.36, 0.06, 0.28, 0, seatY + 0.17, sabhaZCenter); // Cushion
  col.addBox('gold', 0.44, 0.48, 0.08, 0, seatY + 0.32, sabhaZCenter - 0.14); // Tall gilded throne back
  for (const sx of [-0.26, 0.26]) {
    col.addCyl('gold', 0.018, 0.022, 0.72, 6, sx, seatY + 0.36, sabhaZCenter);
  }
  col.addCyl('gold', 0.36, 0.42, 0.09, 10, 0, seatY + 0.76, sabhaZCenter); // Chhatra parasol canopy
  col.addBox('saffron', 0.68, 0.05, 0.68, 0, seatY + 0.71, sabhaZCenter); // Gold-fringed saffron trim

  // Rows of glowing Diya lamps flanking dais edge
  for (let i = -2; i <= 2; i++) {
    for (const dz of [-0.48, 0.48]) {
      const lx = i * 0.3;
      const lz = sabhaZCenter + dz;
      col.addCyl('gold', 0.032, 0.045, 0.04, 6, lx, pY + 0.18, lz);
      col.addSphere('lampGlow', 0.038, 6, 5, lx, pY + 0.22, lz);
      col.idleLamps.push({ x: lx, y: pY + 0.22, z: lz, phase: i * 0.7 + dz });
    }
  }

  // Deep overhanging kapota cornice + 3-tier Stepped Pyramidal Roof with gilded ridges & gavaksha motifs
  const roofY = pY + colH;
  col.addBox('sandstone', w + 0.38, 0.14, d + 0.38, 0, roofY + 0.07, sabhaZCenter);
  col.addBox('gold', w + 0.46, 0.06, d + 0.46, 0, roofY + 0.16, sabhaZCenter);

  const tierHeights = [0.36, 0.32, 0.28];
  let curY = roofY + 0.19;
  for (let t = 0; t < 3; t++) {
    const sc = 1 - t * 0.22;
    const tw = w * sc;
    const td = d * sc;
    const th = tierHeights[t];
    col.addBox(t === 2 ? 'gold' : 'deepMaroon', tw, th, td, 0, curY + th * 0.5, sabhaZCenter);
    col.addBox('gold', tw + 0.1, 0.055, td + 0.1, 0, curY + th + 0.025, sabhaZCenter);

    // Gavaksha arched motifs along all 4 tier faces + corner finials
    for (const sx of [-tw * 0.26, 0, tw * 0.26]) {
      for (const sz of [-1, 1]) {
        col.addBox('ivoryMarble', 0.24, th * 0.64, 0.06, sx, curY + th * 0.48, sabhaZCenter + sz * (td * 0.5 + 0.02));
        col.addBox('gold', 0.28, 0.06, 0.08, sx, curY + th * 0.82, sabhaZCenter + sz * (td * 0.5 + 0.02));
      }
    }
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        col.addSphere('gold', 0.065, 6, 5, sx * (tw * 0.46), curY + th + 0.08, sabhaZCenter + sz * (td * 0.46));
      }
    }
    curY += th + 0.05;
  }
  col.addCyl('gold', 0.26, 0.42, 0.24, 8, 0, curY + 0.12, sabhaZCenter);
  col.addSphere('gold', 0.12, 8, 6, 0, curY + 0.32, sabhaZCenter);
}
