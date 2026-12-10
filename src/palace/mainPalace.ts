import * as THREE from 'three';
import type { PalaceGeometryCollector } from './bucket';

export interface MainPalaceTargets {
  plinthCornerTopY: number;
  spireTopY: number;
  flagOrigin: [number, number, number];
  chakraFinialPos: [number, number, number];
  haloPos: [number, number, number];
  jewelInlays: Array<{ x: number; y: number; z: number; accentIdx: number }>;
  doveCenter: [number, number, number];
}

/**
 * Zone A2.5 — Inner Court & Main Palace Block of Krishna (Rajaprasada):
 * - 3-tier plinth with 16 main ceremonial steps, 4-side stairs, vedika railings (instanced balusters) & corner lamp pillars
 * - Ground floor: 7-bay pillared arcade per facade
 * - First floor: 7 balcony bays with brackets & vedika railings
 * - Second floor: recessed jali lattice loggia
 * - Four 2-storey corner pyramidal-roof pavilions with gold finials
 * - Central 7-tier tapering tower (~8% narrower per tier): lower 4 roofs deep maroon + gold ridges,
 *   top 3 tiers fully gilded, gavaksha motifs every face, corner turrets (lower 3), balconies (lower 4),
 *   octagonal gilded crown pavilion, kalasha, tall flagpole (~0.35x tower height) & chakra emblem finial
 */
export function appendMainPalaceBlock(
  col: PalaceGeometryCollector,
  y0: number,
  palaceZCenter: number,
  targetTotalHeight: number
): MainPalaceTargets {
  const pw = 5.8;
  const pd = 4.2;
  const jewelInlays: MainPalaceTargets['jewelInlays'] = [];

  // 1. 3-Tier Plinth + 16 Ceremonial Front Steps (+Z) + 4-side stairs
  const tierH = 0.26;
  for (let t = 0; t < 3; t++) {
    const pad = (2 - t) * 0.42;
    col.addBox(
      t === 0 ? 'ivoryMarble' : t === 1 ? 'sandstone' : 'ivoryMarble',
      pw + pad * 2,
      tierH,
      pd + pad * 2,
      0,
      y0 + t * tierH + tierH * 0.5,
      palaceZCenter
    );
  }
  const baseTopY = y0 + 3 * tierH; // +0.78 above y0

  // Front ceremonial 16-step grand staircase (+Z) descending across plinth edge
  const frontSteps = 16;
  const stepRise = (baseTopY - y0) / frontSteps;
  const stepRun = 1.28 / frontSteps;
  for (let s = 0; s < frontSteps; s++) {
    col.addBox(
      'ivoryMarble',
      1.95 - s * 0.015,
      stepRise * (s + 1),
      stepRun + 0.03,
      0,
      y0 + stepRise * (s + 1) * 0.5,
      palaceZCenter + pd * 0.5 + 1.15 - s * stepRun
    );
    if (s % 2 === 0) {
      for (const sx of [-1.06, 1.06]) {
        col.aartiLamps.push({
          x: sx,
          y: y0 + stepRise * (s + 1) + 0.08,
          z: palaceZCenter + pd * 0.5 + 1.15 - s * stepRun,
          order: s,
        });
        col.addCyl('gold', 0.03, 0.04, 0.06, 6, sx, y0 + stepRise * (s + 1) + 0.03, palaceZCenter + pd * 0.5 + 1.15 - s * stepRun);
        col.addSphere('lampGlow', 0.036, 5, 4, sx, y0 + stepRise * (s + 1) + 0.075, palaceZCenter + pd * 0.5 + 1.15 - s * stepRun);
      }
    }
  }
  // Auxiliary stairs on East, West, Rear sides
  for (const [dx, dz, len] of [[0, -1, 1.35], [-1, 0, 1.25], [1, 0, 1.25]] as const) {
    for (let s = 0; s < 6; s++) {
      const sy = (baseTopY - y0) * ((s + 1) / 6);
      const dist = (dz !== 0 ? pd : pw) * 0.5 + 0.72 - s * 0.11;
      col.addBox(
        'ivoryMarble',
        dz !== 0 ? len : 0.18,
        sy,
        dz !== 0 ? 0.18 : len,
        dx * dist,
        y0 + sy * 0.5,
        palaceZCenter + dz * dist
      );
    }
  }

  // Vedika balustrade railing with instanced balusters + corner lamp pillars on plinth perimeter
  for (const sz of [-1, 1]) {
    for (let bx = -pw * 0.48; bx <= pw * 0.48; bx += 0.32) {
      if (Math.abs(bx) < 1.05) continue; // Keep stairways clear
      col.balusterInstances.push({ x: bx, y: baseTopY + 0.12, z: palaceZCenter + sz * (pd * 0.5 + 0.14) });
    }
    // Top rail bars flanking central stair
    for (const sideX of [-1, 1]) {
      const rw = pw * 0.5 - 1.05;
      col.addBox('ivoryMarble', rw, 0.055, 0.09, sideX * (1.05 + rw * 0.5), baseTopY + 0.25, palaceZCenter + sz * (pd * 0.5 + 0.14));
    }
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const lx = sx * (pw * 0.5 + 0.25);
      const lz = palaceZCenter + sz * (pd * 0.5 + 0.25);
      col.addBox('sandstone', 0.22, 0.48, 0.22, lx, baseTopY + 0.24, lz);
      col.addSphere('lampGlow', 0.06, 6, 5, lx, baseTopY + 0.54, lz);
      col.aartiLamps.push({ x: lx, y: baseTopY + 0.54, z: lz, order: 20 + (sx > 0 ? 1 : 0) + (sz > 0 ? 2 : 0) });
    }
  }

  // 2. Three Palatial Body Storeys (Ground 7-bay Arcade, First 7-bay Balcony Tier, Second Jali Loggia)
  const f1H = 1.48;
  const f2H = 1.38;
  const f3H = 1.18;

  // Inner masonry core for ground floor arcade + lotus frieze + glowing recessed doorways/niches
  const gfW = pw * 0.86;
  const gfD = pd * 0.84;
  col.addBox('sandstone', gfW * 0.86, f1H, gfD * 0.84, 0, baseTopY + f1H * 0.5, palaceZCenter);
  // Lotus frieze & kapota cornice band + warm doorway toranas & 7-bay ground pillars
  for (const sz of [-1, 1]) {
    const zLine = palaceZCenter + sz * (gfD * 0.48);
    for (let b = 0; b < 7; b++) {
      const bx = -gfW * 0.44 + (b / 6) * (gfW * 0.88);
      col.addStambhaPillar(bx, baseTopY, zLine, f1H, 0.052, 'ivoryMarble', 'sandstone');
      if (b % 2 === 1) {
        col.addBox('emissiveWindow', 0.26, f1H * 0.52, 0.05, bx, baseTopY + f1H * 0.4, palaceZCenter + sz * (gfD * 0.42));
      }
    }
    // Central doorway torana lintel + jewel accent dot
    col.addBox('gold', 0.92, 0.1, 0.14, 0, baseTopY + f1H * 0.72, palaceZCenter + sz * (gfD * 0.44));
    jewelInlays.push({ x: 0, y: baseTopY + f1H * 0.82, z: palaceZCenter + sz * (gfD * 0.47), accentIdx: 0 });
  }
  for (const sx of [-1, 1]) {
    const xLine = sx * (gfW * 0.48);
    for (let b = 0; b < 7; b++) {
      const bz = palaceZCenter - gfD * 0.42 + (b / 6) * (gfD * 0.84);
      col.addStambhaPillar(xLine, baseTopY, bz, f1H, 0.05, 'ivoryMarble', 'sandstone');
    }
  }

  // First Floor Cornice + 7 Cantilevered Balcony Bays with Carved Brackets & Railings
  const y1 = baseTopY + f1H;
  col.addBox('ivoryMarble', gfW + 0.34, 0.14, gfD + 0.34, 0, y1 + 0.07, palaceZCenter);
  col.addBox('gold', gfW + 0.4, 0.05, gfD + 0.4, 0, y1 + 0.15, palaceZCenter);
  const f1CoreY = y1 + 0.17;
  col.addBox('honeyStone', gfW * 0.9, f2H, gfD * 0.88, 0, f1CoreY + f2H * 0.5, palaceZCenter);

  for (const sz of [-1, 1]) {
    for (let b = 0; b < 7; b++) {
      const bx = -gfW * 0.41 + (b / 6) * (gfW * 0.82);
      const bz = palaceZCenter + sz * (gfD * 0.45 + 0.14);
      col.addBox('sandstone', 0.42, 0.08, 0.24, bx, f1CoreY + 0.1, bz); // Brackets
      col.addBox('ivoryMarble', 0.46, 0.22, 0.26, bx, f1CoreY + 0.25, bz); // Balcony railing box
      col.addBox('emissiveWindow', 0.24, f2H * 0.44, 0.06, bx, f1CoreY + f2H * 0.54, palaceZCenter + sz * (gfD * 0.44));
      col.addBox('deepMaroon', 0.52, 0.12, 0.3, bx, f1CoreY + f2H * 0.84, bz); // Balcony chhajja eave
      if (b === 3) jewelInlays.push({ x: bx, y: f1CoreY + f2H * 0.92, z: bz + sz * 0.08, accentIdx: 1 });
    }
  }
  for (const sx of [-1, 1]) {
    for (let b = 0; b < 7; b++) {
      const bz = palaceZCenter - gfD * 0.39 + (b / 6) * (gfD * 0.78);
      const bx = sx * (gfW * 0.46 + 0.14);
      col.addBox('ivoryMarble', 0.26, 0.22, 0.44, bx, f1CoreY + 0.25, bz);
      col.addBox('emissiveWindow', 0.06, f2H * 0.44, 0.22, sx * (gfW * 0.45), f1CoreY + f2H * 0.54, bz);
      col.addBox('deepMaroon', 0.3, 0.12, 0.5, bx, f1CoreY + f2H * 0.84, bz);
    }
  }

  // Second Floor Recessed Jali Lattice Loggia + Lotus Frieze Band
  const y2 = f1CoreY + f2H;
  col.addBox('ivoryMarble', gfW * 0.98, 0.14, gfD * 0.96, 0, y2 + 0.07, palaceZCenter);
  const f2CoreY = y2 + 0.14;
  col.addBox('sandstone', gfW * 0.78, f3H, gfD * 0.76, 0, f2CoreY + f3H * 0.5, palaceZCenter);
  col.addBox('gold', gfW * 0.82, 0.07, gfD * 0.8, 0, f2CoreY + f3H - 0.06, palaceZCenter);

  for (const sz of [-1, 1]) {
    for (let j = -2; j <= 2; j++) {
      const jx = j * (gfW * 0.15);
      col.addBox('gold', 0.42, f3H * 0.68, 0.06, jx, f2CoreY + f3H * 0.46, palaceZCenter + sz * (gfD * 0.39));
      col.addBox('jaliPanel', 0.34, f3H * 0.58, 0.07, jx, f2CoreY + f3H * 0.46, palaceZCenter + sz * (gfD * 0.392));
    }
  }

  // 3. Four 2-Storey Corner Pyramidal Pavilions framing the Main Block Roof
  const roofDeckY = f2CoreY + f3H;
  col.addBox('ivoryMarble', gfW * 0.88, 0.14, gfD * 0.86, 0, roofDeckY + 0.07, palaceZCenter);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const kx = sx * (gfW * 0.38);
      const kz = palaceZCenter + sz * (gfD * 0.36);
      col.addBox('sandstone', 0.92, 0.56, 0.92, kx, roofDeckY + 0.42, kz);
      col.addBox('ivoryMarble', 1.02, 0.08, 1.02, kx, roofDeckY + 0.74, kz);
      col.addBox('deepMaroon', 0.82, 0.36, 0.82, kx, roofDeckY + 0.96, kz);
      const pyr = new THREE.ConeGeometry(0.62, 0.46, 4);
      pyr.rotateY(Math.PI / 4);
      col.addGeo('deepMaroon', pyr, kx, roofDeckY + 1.36, kz);
      col.addSphere('gold', 0.09, 8, 6, kx, roofDeckY + 1.63, kz);
      jewelInlays.push({ x: kx, y: roofDeckY + 0.96, z: kz + sz * 0.43, accentIdx: 2 });
    }
  }

  // 4. Monumental 7-Tier Central Tapering Tower (~8% narrower per tier)
  // Top 3 tiers fully gilded, lower 4 maroon + gold ridges, gavaksha arches, corner turrets, balconies, octagonal pavilion, kalasha & flagpole
  const towerStartY = roofDeckY + 0.14;
  const desiredTowerSpan = Math.max(8.2, targetTotalHeight - towerStartY);
  const spireH = desiredTowerSpan * 0.66;
  const tiers = 7;
  const bandH = spireH / tiers;
  let tw0 = gfW * 0.52;
  let td0 = gfD * 0.50;

  let tCurY = towerStartY;
  for (let t = 0; t < tiers; t++) {
    const scale = Math.pow(0.92, t); // ~8% narrower per tier
    const tw = tw0 * scale;
    const td = td0 * scale;
    const isTopGilded = t >= 4;
    const bodyKey = isTopGilded ? 'gold' : 'sandstone';
    const roofKey = isTopGilded ? 'gold' : 'deepMaroon';

    col.addBox(bodyKey, tw, bandH * 0.66, td, 0, tCurY + bandH * 0.33, palaceZCenter);
    // Roof skirt & gold ridge cornice
    col.addBox(roofKey, tw + 0.22, bandH * 0.24, td + 0.22, 0, tCurY + bandH * 0.78, palaceZCenter);
    col.addBox('gold', tw + 0.26, bandH * 0.1, td + 0.26, 0, tCurY + bandH * 0.93, palaceZCenter);

    // Gavaksha arched window motif on every face + low-emissive jewel inlay
    for (const sz of [-1, 1]) {
      col.addBox('emissiveWindow', tw * 0.22, bandH * 0.42, 0.07, 0, tCurY + bandH * 0.36, palaceZCenter + sz * (td * 0.5 + 0.02));
      col.addBox('gold', tw * 0.28, bandH * 0.1, 0.09, 0, tCurY + bandH * 0.62, palaceZCenter + sz * (td * 0.5 + 0.02));
      jewelInlays.push({ x: 0, y: tCurY + bandH * 0.8, z: palaceZCenter + sz * (td * 0.5 + 0.13), accentIdx: t % 5 });
    }
    for (const sx of [-1, 1]) {
      col.addBox('emissiveWindow', 0.07, bandH * 0.42, td * 0.22, sx * (tw * 0.5 + 0.02), tCurY + bandH * 0.36, palaceZCenter);
      col.addBox('gold', 0.09, bandH * 0.1, td * 0.28, sx * (tw * 0.5 + 0.02), tCurY + bandH * 0.62, palaceZCenter);
    }

    // Lower 4 tiers carry projecting carved balconies
    if (t < 4) {
      for (const sz of [-1, 1]) {
        col.addBox('ivoryMarble', tw * 0.44, 0.14, 0.18, 0, tCurY + 0.14, palaceZCenter + sz * (td * 0.5 + 0.09));
      }
      for (const sx of [-1, 1]) {
        col.addBox('ivoryMarble', 0.18, 0.14, td * 0.44, sx * (tw * 0.5 + 0.09), tCurY + 0.14, palaceZCenter);
      }
    }

    // Lower 3 tiers carry corner mini-turrets
    if (t < 3) {
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const ux = sx * (tw * 0.5 + 0.04);
          const uz = palaceZCenter + sz * (td * 0.5 + 0.04);
          col.addCyl(isTopGilded ? 'gold' : 'ivoryMarble', 0.11, 0.14, bandH * 0.72, 6, ux, tCurY + bandH * 0.38, uz);
          col.addCone('gold', 0.15, 0.22, 6, ux, tCurY + bandH * 0.84, uz);
        }
      }
    }

    tCurY += bandH;
  }

  // Octagonal Gold-Roofed Crown Pavilion + Large Kalasha + Slim Flagpole (~0.35x tower height)
  const octRad = tw0 * 0.34;
  col.addCyl('ivoryMarble', octRad * 1.15, octRad * 1.25, 0.18, 8, 0, tCurY + 0.09, palaceZCenter);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    col.addStambhaPillar(
      Math.cos(a) * octRad * 0.85,
      tCurY + 0.18,
      palaceZCenter + Math.sin(a) * octRad * 0.85,
      0.72,
      0.036,
      'gold',
      'ivoryMarble'
    );
  }
  const crownBaseY = tCurY + 0.9;
  col.addCyl('gold', octRad * 0.92, octRad * 1.28, 0.32, 8, 0, crownBaseY + 0.16, palaceZCenter);
  col.addCone('gold', octRad * 0.92, 0.62, 8, 0, crownBaseY + 0.63, palaceZCenter);
  // Prominent Kalasha urn + neck
  const kalY = crownBaseY + 0.96;
  col.addSphere('gold', 0.22, 10, 8, 0, kalY + 0.16, palaceZCenter, 0.95);
  col.addSphere('gold', 0.14, 8, 6, 0, kalY + 0.4, palaceZCenter);

  // Slim Gold Flagpole (~0.35x tower height)
  const poleH = Math.max(2.6, desiredTowerSpan * 0.35);
  const poleBaseY = kalY + 0.48;
  col.addCyl('gold', 0.024, 0.042, poleH, 8, 0, poleBaseY + poleH * 0.5, palaceZCenter);
  const spireTopY = poleBaseY + poleH;

  return {
    plinthCornerTopY: baseTopY,
    spireTopY,
    flagOrigin: [0.02, spireTopY - 0.12, palaceZCenter],
    chakraFinialPos: [0, spireTopY + 0.18, palaceZCenter],
    haloPos: [0, spireTopY + 0.25, palaceZCenter],
    jewelInlays,
    doveCenter: [0, crownBaseY + 0.8, palaceZCenter],
  };
}
