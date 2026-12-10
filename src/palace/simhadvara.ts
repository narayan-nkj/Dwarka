import type { PalaceGeometryCollector } from './bucket';

/**
 * Zone A2.2 — Simhadvara (Lion Gate):
 * - Massive twin 3-tier gatehouse towers framing the ceremonial entrance passage
 * - Carved Torana archway with makara-ended lintel scroll ends
 * - Battlemented parapets (vedika/kangura) & gilded kalasha finials
 * - Twin free-standing Lion-Capital Stambha Pillars (1.4x gate height) in front with gold-trimmed lions
 */
export function appendSimhadvaraGate(
  col: PalaceGeometryCollector,
  y0: number,
  gateZ: number,
  bannerTargets: Array<{ x: number; y: number; z: number; h: number }>
): { lionPillarHeight: number; archCenterY: number } {
  const gateW = 5.4;
  const towerW = 1.48;
  const towerD = 1.62;
  const towerSpan = 1.82;
  const baseGateH = 2.65;

  // Flanking 3-tier sandstone & ivory gate towers
  for (const sx of [-1, 1]) {
    const tx = sx * towerSpan;
    // Plinth & batter base
    col.addBox('ivoryMarble', towerW + 0.32, 0.3, towerD + 0.32, tx, y0 + 0.15, gateZ);
    // Tier 1 lower sandstone tower shaft + arched lamp niche
    col.addBox('sandstone', towerW + 0.12, 0.96, towerD + 0.12, tx, y0 + 0.78, gateZ);
    col.addBox('emissiveWindow', 0.24, 0.36, 0.08, tx, y0 + 0.8, gateZ + towerD * 0.56);
    // Tier 2 mid honey gallery + kapota cornice
    col.addBox('ivoryMarble', towerW + 0.24, 0.1, towerD + 0.24, tx, y0 + 1.31, gateZ);
    col.addBox('honeyStone', towerW * 0.9, 0.76, towerD * 0.9, tx, y0 + 1.74, gateZ);
    // Tier 3 upper recessed turret + battlemented parapet + maroon roof + gold kalasha
    col.addBox('ivoryMarble', towerW * 1.02, 0.1, towerD * 1.02, tx, y0 + 2.17, gateZ);
    col.addBox('deepMaroon', towerW * 0.76, 0.26, towerD * 0.76, tx, y0 + 2.35, gateZ);
    col.addBox('gold', towerW * 0.82, 0.06, towerD * 0.82, tx, y0 + 2.24, gateZ);
    col.addCone('gold', 0.22, 0.38, 8, tx, y0 + 2.67, gateZ);
    col.addSphere('gold', 0.09, 8, 6, tx, y0 + 2.9, gateZ);

    // Corner kangura battlement merlons
    for (const bx of [-towerW * 0.4, 0, towerW * 0.4]) {
      for (const bz of [-towerD * 0.4, towerD * 0.4]) {
        col.addBox('ivoryMarble', 0.16, 0.18, 0.14, tx + bx, y0 + 2.31, gateZ + bz);
      }
    }

    // Banner pole atop each gate tower
    col.addCyl('gold', 0.02, 0.028, 0.68, 6, tx + sx * 0.42, y0 + 2.65, gateZ);
    bannerTargets.push({ x: tx + sx * 0.42, y: y0 + 2.98, z: gateZ, h: 0.22 });
  }

  // Central Passage Lintel, Carved Torana Arch & Makara Scroll Ends
  const passY = y0 + 1.56;
  col.addBox('ivoryMarble', gateW * 0.56, 0.34, towerD * 0.82, 0, passY + 0.17, gateZ);
  col.addBox('deepMaroon', gateW * 0.52, 0.22, towerD * 0.68, 0, passY + 0.45, gateZ);
  col.addBox('gold', gateW * 0.56, 0.06, towerD * 0.72, 0, passY + 0.36, gateZ);
  // Central arched torana beam + upturned makara end-volutes
  col.addBox('sandstone', 2.46, 0.18, 0.26, 0, passY + 0.72, gateZ + towerD * 0.44);
  for (const sx of [-1, 1]) {
    col.addStambhaPillar(sx * 1.05, y0, gateZ + towerD * 0.44, 1.85, 0.07, 'ivoryMarble', 'gold');
    // Makara snout & gilded tail curl
    col.addBox('gold', 0.34, 0.24, 0.28, sx * 1.32, passY + 0.78, gateZ + towerD * 0.44);
    col.addSphere('gold', 0.1, 6, 5, sx * 1.48, passY + 0.88, gateZ + towerD * 0.44);
  }

  // Twin Free-Standing Lion-Capital Stambha Pillars (1.4x gate height) in front of Simhadvara
  const pillarH = Number((baseGateH * 1.4).toFixed(2)); // ~3.71 units
  const pillarZ = gateZ + 1.05;
  for (const sx of [-1, 1]) {
    const px = sx * 2.15;
    // Tall monolithic polished sandstone stambha shaft + stepped base + bell capital + abacus
    col.addBox('ivoryMarble', 0.52, 0.24, 0.52, px, y0 + 0.12, pillarZ);
    col.addCyl('ivoryMarble', 0.14, 0.19, pillarH - 0.84, 12, px, y0 + 0.24 + (pillarH - 0.84) * 0.5, pillarZ);
    col.addCyl('gold', 0.17, 0.15, 0.08, 12, px, y0 + pillarH - 0.56, pillarZ);
    col.addCyl('sandstone', 0.28, 0.16, 0.26, 12, px, y0 + pillarH - 0.42, pillarZ);
    col.addBox('gold', 0.54, 0.1, 0.54, px, y0 + pillarH - 0.24, pillarZ);

    // Abstract low-poly sculpted Golden-Trimmed Sitting Lion atop pillar capital (no human figures)
    const lionY = y0 + pillarH - 0.19;
    col.addBox('ivoryMarble', 0.24, 0.24, 0.34, px, lionY + 0.12, pillarZ);
    col.addBox('gold', 0.27, 0.18, 0.2, px, lionY + 0.25, pillarZ + 0.08); // Lion mane trim
    col.addBox('ivoryMarble', 0.16, 0.14, 0.16, px, lionY + 0.28, pillarZ + 0.2); // Lion muzzle facing outward
  }

  return { lionPillarHeight: pillarH, archCenterY: passY };
}
