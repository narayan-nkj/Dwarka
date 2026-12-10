import type { PalaceGeometryCollector } from './bucket';

/**
 * Zone A2.8 — Symmetrical Flanking Gardens (Udyana):
 * - East & West royal groves with Kadamba & Peepal trees
 * - Lotus ponds in both gardens
 * - Instanced saffron, white & pink flower beds
 * - 4 to 6 strolling peacock anchor positions returned for Palace animation
 */
export function appendFlankingUdyanaGardens(
  col: PalaceGeometryCollector,
  y0: number,
  offsetX: number
): { peacockCenters: Array<[number, number, number]> } {
  const peacockCenters: Array<[number, number, number]> = [];
  const paletteCycle: Array<'saffron' | 'white' | 'pink'> = ['saffron', 'white', 'pink'];

  for (const sx of [-1, 1]) {
    const gx = sx * offsetX;
    for (const gz of [-2.2, 2.2]) {
      // Verdant garden turf bed + ivory limestone edging (pocket clear of Pavilions & Main Palace)
      col.addBox('ivoryMarble', 1.45, 0.07, 1.65, gx, y0 + 0.035, gz);
      col.addBox('foliageLight', 1.28, 0.05, 1.48, gx, y0 + 0.06, gz);

      // Lotus Pond on front grove, Peepal + Kadamba trees on rear grove
      if (gz > 0) {
        col.addBox('ivoryMarble', 0.85, 0.12, 0.72, gx, y0 + 0.1, gz);
        col.lotusPadInstances.push({ x: gx - 0.16, y: y0 + 0.165, z: gz - 0.1, sx: 0.65, sz: 0.65 });
        col.lotusPadInstances.push({ x: gx + 0.16, y: y0 + 0.165, z: gz + 0.1, sx: 0.72, sz: 0.72 });
        col.addCone('lotusPink', 0.06, 0.05, 6, gx + 0.16, y0 + 0.19, gz + 0.1);
      } else {
        // Multi-lobe Kadamba & Peepal sacred grove
        col.addCyl('timber', 0.05, 0.075, 0.52, 6, gx - sx * 0.25, y0 + 0.32, gz - 0.25);
        col.addSphere('foliageDark', 0.32, 8, 6, gx - sx * 0.25, y0 + 0.68, gz - 0.25, 0.85);
        col.addSphere('foliageLight', 0.24, 7, 5, gx - sx * 0.14, y0 + 0.74, gz - 0.14, 0.82);

        col.addCyl('timber', 0.044, 0.068, 0.45, 6, gx + sx * 0.28, y0 + 0.28, gz + 0.28);
        col.addSphere('foliageLight', 0.28, 7, 5, gx + sx * 0.28, y0 + 0.58, gz + 0.28, 0.88);
      }

      // Instanced flower beds (saffron, white, pink)
      for (let f = 0; f < 10; f++) {
        const fx = (((f * 41 + Math.abs(gz) * 19) % 100) / 100 - 0.5) * 1.15;
        const fz = (((f * 67 + (sx > 0 ? 13 : 29)) % 100) / 100 - 0.5) * 1.3;
        if (Math.abs(fx) < 0.6 && Math.abs(fz) < 0.5) continue;
        col.flowerInstances.push({
          x: gx + fx,
          y: y0 + 0.12,
          z: gz + fz,
          sx: 0.8 + (f % 3) * 0.2,
          palette: paletteCycle[f % 3],
        });
      }

      peacockCenters.push([gx + sx * 0.55, y0 + 0.09, gz - 0.65]);
    }
  }
  // 5th peacock strolling in upper East grove
  peacockCenters.push([offsetX * 0.92, y0 + 0.09, 0.15]);

  return { peacockCenters };
}
