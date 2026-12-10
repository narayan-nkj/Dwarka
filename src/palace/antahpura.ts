import type { PalaceGeometryCollector } from './bucket';

/**
 * Zone A2.6 — Antahpura (Rear Private Palace Quarters):
 * - Quiet rear courtyard behind Main Palace block flanked by 2-storey terraced residences with balconies
 * - Central tiered Vrindavan Tulsi planter with green tulsi plant
 * - 4 Kadamba trees, stepped lotus pond, and 4 corner garden pavilions
 */
export function appendAntahpuraQuarters(
  col: PalaceGeometryCollector,
  y0: number,
  antZCenter: number,
  width: number,
  depth: number
): void {
  // Garden court lawn & limestone terrace walkways
  col.addBox('ivoryMarble', width * 0.94, 0.06, depth * 0.94, 0, y0 + 0.03, antZCenter);
  col.addBox('foliageLight', width * 0.56, 0.04, depth * 0.56, 0, y0 + 0.055, antZCenter);

  // Surrounding 2-storey terraced residences with overhanging balconies (East, West, Rear wings)
  const wingH = 1.65;
  for (const sx of [-1, 1]) {
    const wx = sx * (width * 0.42);
    col.addBox('sandstone', 0.82, wingH, depth * 0.86, wx, y0 + wingH * 0.5, antZCenter);
    col.addBox('ivoryMarble', 0.92, 0.1, depth * 0.9, wx, y0 + wingH + 0.05, antZCenter);
    col.addBox('ivoryMarble', 0.22, 0.18, depth * 0.66, wx - sx * 0.46, y0 + wingH * 0.54, antZCenter);
    col.addBox('deepMaroon', 0.28, 0.08, depth * 0.68, wx - sx * 0.46, y0 + wingH * 0.72, antZCenter);
    for (let wi = -1; wi <= 1; wi++) {
      col.addBox('emissiveWindow', 0.06, 0.34, 0.24, wx - sx * 0.42, y0 + wingH * 0.38, antZCenter + wi * 0.65);
      col.addBox('emissiveWindow', 0.06, 0.32, 0.24, wx - sx * 0.42, y0 + wingH * 0.78, antZCenter + wi * 0.65);
    }
  }
  const rearZ = antZCenter - depth * 0.4;
  col.addBox('sandstone', width * 0.88, wingH, 0.82, 0, y0 + wingH * 0.5, rearZ);
  col.addBox('ivoryMarble', width * 0.92, 0.1, 0.92, 0, y0 + wingH + 0.05, rearZ);
  for (let wi = -2; wi <= 2; wi++) {
    col.addBox('emissiveWindow', 0.26, 0.32, 0.06, wi * 1.15, y0 + wingH * 0.42, rearZ + 0.42);
  }

  // Central Tiered Vrindavan Tulsi Planter with small sacred tulsi shrub
  const tulsiZ = antZCenter + 0.32;
  col.addBox('ivoryMarble', 0.66, 0.16, 0.66, 0, y0 + 0.14, tulsiZ);
  col.addBox('sandstone', 0.46, 0.24, 0.46, 0, y0 + 0.34, tulsiZ);
  col.addBox('deepMaroon', 0.34, 0.22, 0.34, 0, y0 + 0.57, tulsiZ);
  col.addBox('gold', 0.38, 0.05, 0.38, 0, y0 + 0.7, tulsiZ);
  col.addSphere('foliageLight', 0.22, 7, 5, 0, y0 + 0.84, tulsiZ, 0.95);
  col.addSphere('foliageDark', 0.16, 6, 5, 0.08, y0 + 0.92, tulsiZ - 0.04, 0.9);

  // Rear Lotus Pond inside Antahpura Court
  const pondZ = antZCenter - 0.58;
  col.addBox('ivoryMarble', 1.38, 0.12, 0.94, 0, y0 + 0.1, pondZ);
  col.lotusPadInstances.push({ x: -0.28, y: y0 + 0.165, z: pondZ - 0.1, sx: 0.75, sz: 0.75 });
  col.lotusPadInstances.push({ x: 0.26, y: y0 + 0.165, z: pondZ + 0.12, sx: 0.8, sz: 0.8 });
  col.addCone('lotusPink', 0.075, 0.06, 6, 0.26, y0 + 0.19, pondZ + 0.12);

  // 4 Kadamba trees + 4 Small Corner Garden Pavilions
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const kx = sx * (width * 0.22);
      const kz = antZCenter + sz * (depth * 0.22);
      col.addCyl('timber', 0.04, 0.065, 0.44, 6, kx, y0 + 0.28, kz);
      col.addSphere('foliageDark', 0.26, 7, 5, kx, y0 + 0.58, kz);
      col.addSphere('foliageLight', 0.16, 6, 4, kx + sx * 0.08, y0 + 0.66, kz);

      // Corner garden pavilion atop wing corner / inner terrace
      const px = sx * (width * 0.36);
      const pz = antZCenter + sz * (depth * 0.36);
      const py = y0 + wingH + 0.1;
      for (const ox of [-0.22, 0.22]) {
        for (const oz of [-0.22, 0.22]) {
          col.addStambhaPillar(px + ox, py, pz + oz, 0.52, 0.028, 'ivoryMarble', 'gold');
        }
      }
      col.addBox('deepMaroon', 0.6, 0.18, 0.6, px, py + 0.61, pz);
      col.addSphere('gold', 0.06, 6, 5, px, py + 0.74, pz);
    }
  }
}
