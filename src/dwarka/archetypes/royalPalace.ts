import * as THREE from 'three';
import type { DwarkaBuildingSpec } from '../types';
import {
  addCarvedColumn,
  addContactShadow,
  addEdgeMesh,
  createLandmarkMaterialSet,
  createPennantFlag,
  type ArchetypeBuildResult,
  type DwarkaMaterials,
  type FlagRef,
  type TrackFn,
} from './shared';

/**
 * Builds Lord Krishna's Grand Royal Palace Complex (Zone 1 Center Focal Point):
 * - Designed strictly as a grand ancient royal residence & household complex (NO shikhara, NO temple sanctum)
 * - Stepped 3-tier limestone-and-sandstone terrace plinth with sweeping ceremonial steps & guardian elephants
 * - Monumental front entrance portal (Mukha-Dvara) with upper music gallery (Naqqarkhana)
 * - Connected outer colonnaded verandas, twin landscaped royal garden courts with turquoise lotus pools,
 *   private residential wings (Antahpura), bridges, and overhanging jharokha balconies
 * - Central multi-tiered Royal Audience & Living Mansion crowned with open Chandni terrace, corner chhatris,
 *   curved horizontal pavilion roofs, restrained gold crest finials, and royal saffron pennants
 */
export function buildRoyalPalace(
  bldg: DwarkaBuildingSpec,
  baseMats: DwarkaMaterials,
  track: TrackFn
): ArchetypeBuildResult {
  const group = new THREE.Group();
  const m = createLandmarkMaterialSet(bldg, baseMats, track);
  const edgeMat = baseMats.edgeMat;
  const ud = { buildingId: bldg.id };
  const flags: FlagRef[] = [];

  const w = Math.max(bldg.width, 7.6);
  const d = Math.max(bldg.depth, 6.8);
  const h = Math.max(bldg.height, 6.2);

  addContactShadow(group, 0, 0.015, 0, w + 1.8, d + 1.8, baseMats.contactShadowMat, track);

  // 1. Stepped 3-Tier Palace Terrace Plinth (Jagati dais)
  addEdgeMesh(group, new THREE.BoxGeometry(w + 0.86, 0.2, d + 0.86), 0, 0.1, 0, m.ivoryMat, edgeMat, track, 26, ud);
  addEdgeMesh(group, new THREE.BoxGeometry(w + 0.44, 0.2, d + 0.44), 0, 0.3, 0, m.honeyMat, edgeMat, track, 26, ud);
  addEdgeMesh(group, new THREE.BoxGeometry(w + 0.08, 0.14, d + 0.08), 0, 0.47, 0, m.wallMat, edgeMat, track, 26, ud);
  const y0 = 0.54;

  // Paved Forecourt & Ceremonial Steps (+Z Harbour Boulevard side)
  addEdgeMesh(group, new THREE.BoxGeometry(w - 0.3, 0.03, d - 0.3), 0, y0 + 0.015, 0, baseMats.courtyardFloorMat, edgeMat, track, 45, ud, true);
  for (let st = 0; st < 4; st++) {
    addEdgeMesh(
      group,
      new THREE.BoxGeometry(2.1 - st * 0.1, 0.13, 0.28),
      0,
      0.065 + st * 0.13,
      d * 0.5 + 0.68 - st * 0.22,
      m.ivoryMat,
      edgeMat,
      track,
      28,
      ud
    );
  }
  // Entrance balustrades & sculpted royal stone elephants flanking the ceremonial stairs
  for (const sx of [-1, 1]) {
    const bx = sx * 1.18;
    const bz = d * 0.5 + 0.46;
    addEdgeMesh(group, new THREE.BoxGeometry(0.28, 0.46, 1.15), bx, 0.23, bz - 0.1, m.ivoryMat, m.accentEdgeMat, track, 28, ud);
    addEdgeMesh(group, new THREE.BoxGeometry(0.46, 0.22, 0.58), bx * 1.28, 0.55, bz - 0.18, m.ivoryMat, edgeMat, track, 28, ud);
    addEdgeMesh(group, new THREE.BoxGeometry(0.24, 0.22, 0.38), bx * 1.28, 0.77, bz - 0.18, baseMats.recessStone, edgeMat, track, 30, ud);
    addEdgeMesh(group, new THREE.BoxGeometry(0.14, 0.14, 0.14), bx * 1.28, 0.88, bz - 0.01, baseMats.recessStone, edgeMat, track, 32, ud);
    // Decorative gold lotus urn atop stair piers
    addEdgeMesh(group, new THREE.SphereGeometry(0.08, 8, 6), bx, 0.52, bz + 0.42, baseMats.gold, m.accentEdgeMat, track, 45, ud, true);
  }

  // 2. Twin Landscaped Royal Garden Courtyards + Turquoise Reflecting Pools (East & West courts)
  const lawnMat = track(new THREE.MeshLambertMaterial({ color: 0x4b7941 }));
  const blossomMat = track(new THREE.MeshLambertMaterial({ color: 0xd97d48 }));
  const poolMat = track(new THREE.MeshLambertMaterial({ color: 0x26b5b0 }));
  for (const sx of [-1, 1]) {
    const cx = sx * w * 0.25;
    const cz = d * 0.06;
    addEdgeMesh(group, new THREE.BoxGeometry(w * 0.26, 0.045, d * 0.48), cx, y0 + 0.032, cz, lawnMat, edgeMat, track, 45, ud, true);
    // Raised ivory rim & turquoise water lotus pool
    addEdgeMesh(group, new THREE.CylinderGeometry(0.48, 0.52, 0.1, 16), cx, y0 + 0.08, cz, m.ivoryMat, m.accentEdgeMat, track, 36, ud, true);
    addEdgeMesh(group, new THREE.CylinderGeometry(0.39, 0.39, 0.05, 16), cx, y0 + 0.115, cz, poolMat, edgeMat, track, 45, ud, true);
    addEdgeMesh(group, new THREE.CylinderGeometry(0.06, 0.09, 0.18, 8), cx, y0 + 0.18, cz, m.ivoryMat, edgeMat, track, 40, ud, true);
    // Ornamental garden flower beds & clipped shrubs
    for (const fz of [-d * 0.16, d * 0.2]) {
      addEdgeMesh(group, new THREE.IcosahedronGeometry(0.18, 0), cx - sx * 0.46, y0 + 0.18, cz + fz, lawnMat, edgeMat, track, 45, ud, true);
      addEdgeMesh(group, new THREE.IcosahedronGeometry(0.11, 0), cx + sx * 0.4, y0 + 0.14, cz + fz * 0.85, blossomMat, edgeMat, track, 45, ud, true);
    }
  }

  // 3. Connected Household Wing Buildings (East & West 2-Storey Wings + Open Colonnaded Verandas)
  const wingH = h * 0.46;
  const wingThick = 0.72;
  const wingLen = d * 0.82;

  for (const sx of [-1, 1]) {
    const wx = sx * (w * 0.43);
    // Solid upper/outer wing masonry gallery using warm coursed sandstone (no oversized black painted arches)
    addEdgeMesh(group, new THREE.BoxGeometry(wingThick, wingH, wingLen), wx, y0 + wingH * 0.5, 0, m.wallMat, edgeMat, track, 26, ud);
    // Ivory stringcourse cornice + flat terraced parapet wall
    addEdgeMesh(group, new THREE.BoxGeometry(wingThick + 0.16, 0.1, wingLen + 0.14), wx, y0 + wingH + 0.05, 0, m.ivoryMat, m.accentEdgeMat, track, 26, ud);
    addEdgeMesh(group, new THREE.BoxGeometry(wingThick + 0.06, 0.14, wingLen + 0.04), wx, y0 + wingH + 0.16, 0, m.wallMat, edgeMat, track, 26, ud);

    // Individual recessed warm arched windows along outer street facade
    for (let wi = 0; wi < 5; wi++) {
      const wz = -wingLen * 0.36 + (wi / 4) * (wingLen * 0.72);
      addEdgeMesh(
        group,
        new THREE.BoxGeometry(0.05, wingH * 0.24, 0.28),
        wx + sx * (wingThick * 0.5 + 0.01),
        y0 + wingH * 0.34,
        wz,
        baseMats.warmWindowMat,
        edgeMat,
        track,
        45,
        ud,
        true
      );
    }

    // Inner courtyard ground-floor pillared veranda (open shaded dalan looking onto garden pool)
    const verX = wx - sx * (wingThick * 0.5 + 0.32);
    addEdgeMesh(group, new THREE.BoxGeometry(0.68, 0.1, wingLen * 0.82), verX, y0 + wingH * 0.48, 0, m.ivoryMat, edgeMat, track, 28, ud);
    addEdgeMesh(group, new THREE.BoxGeometry(0.74, 0.08, wingLen * 0.84), verX, y0 + wingH * 0.55, 0, m.roofMat, edgeMat, track, 28, ud);
    for (let ci = 0; ci < 5; ci++) {
      const cz = -wingLen * 0.34 + (ci / 4) * (wingLen * 0.68);
      addCarvedColumn(group, verX - sx * 0.22, y0, cz, wingH * 0.46, 0.046, baseMats.timber, m.ivoryMat, edgeMat, track, ud);
    }

    // Cantilevered upper wooden & limestone Jharokha balconies overlooking the city street & garden
    for (const jz of [-wingLen * 0.22, wingLen * 0.22]) {
      const jy = y0 + wingH * 0.72;
      const outX = wx + sx * (wingThick * 0.5 + 0.16);
      addEdgeMesh(group, new THREE.BoxGeometry(0.32, wingH * 0.34, 0.74), outX, jy, jz, m.jaliMat, edgeMat, track, 26, ud);
      addEdgeMesh(group, new THREE.BoxGeometry(0.05, wingH * 0.16, 0.36), outX + sx * 0.17, jy, jz, baseMats.warmWindowMat, edgeMat, track, 45, ud, true);
      addEdgeMesh(group, new THREE.BoxGeometry(0.42, 0.09, 0.84), outX + sx * 0.02, jy + wingH * 0.2, jz, m.roofMat, edgeMat, track, 26, ud);
      addEdgeMesh(group, new THREE.BoxGeometry(0.24, 0.09, 0.62), outX - sx * 0.04, jy - wingH * 0.2, jz, baseMats.timber, edgeMat, track, 28, ud);
    }
  }

  // Front Colonnade Screens & Covered Walkways framing the Ceremonial Entrance Portal (+Z)
  for (const sx of [-1, 1]) {
    addEdgeMesh(group, new THREE.BoxGeometry(w * 0.3, wingH * 0.92, 0.54), sx * (w * 0.27), y0 + wingH * 0.46, d * 0.43, m.wallMat, edgeMat, track, 26, ud);
    addEdgeMesh(group, new THREE.BoxGeometry(w * 0.32, 0.1, 0.66), sx * (w * 0.27), y0 + wingH * 0.94, d * 0.43, m.ivoryMat, edgeMat, track, 26, ud);
    for (const wxPos of [sx * w * 0.2, sx * w * 0.34]) {
      addEdgeMesh(group, new THREE.BoxGeometry(0.28, wingH * 0.22, 0.05), wxPos, y0 + wingH * 0.34, d * 0.43 + 0.28, baseMats.warmWindowMat, edgeMat, track, 45, ud, true);
    }
    // Jharokha balcony on front royal wing
    const jy = y0 + wingH * 0.68;
    const jz = d * 0.43 + 0.34;
    addEdgeMesh(group, new THREE.BoxGeometry(0.68, wingH * 0.32, 0.28), sx * w * 0.27, jy, jz, m.jaliMat, edgeMat, track, 26, ud);
    addEdgeMesh(group, new THREE.BoxGeometry(0.3, wingH * 0.14, 0.05), sx * w * 0.27, jy, jz + 0.15, baseMats.warmWindowMat, edgeMat, track, 45, ud, true);
    addEdgeMesh(group, new THREE.BoxGeometry(0.8, 0.09, 0.38), sx * w * 0.27, jy + wingH * 0.19, jz + 0.02, m.roofMat, edgeMat, track, 26, ud);
  }

  // Monumental Front Portal Gatehouse (Mukha-Dvara + Upper Naqqarkhana Music Pavilion)
  const portalH = wingH * 1.15;
  addEdgeMesh(group, new THREE.BoxGeometry(1.75, portalH, 0.84), 0, y0 + portalH * 0.5, d * 0.44, m.honeyMat, edgeMat, track, 26, ud);
  addEdgeMesh(group, new THREE.BoxGeometry(0.88, portalH * 0.66, 0.9), 0, y0 + portalH * 0.33, d * 0.44, baseMats.recessStone, edgeMat, track, 28, ud);
  // Carved teak royal entrance doors
  addEdgeMesh(group, new THREE.BoxGeometry(0.76, portalH * 0.58, 0.16), 0, y0 + portalH * 0.29, d * 0.44 + 0.34, baseMats.timber, edgeMat, track, 28, ud);
  // Upper open colonnaded Naqqarkhana royal music veranda over portal
  const naqY = y0 + portalH;
  addEdgeMesh(group, new THREE.BoxGeometry(1.94, 0.12, 0.98), 0, naqY + 0.06, d * 0.44, m.ivoryMat, m.accentEdgeMat, track, 26, ud);
  for (const px of [-0.72, -0.24, 0.24, 0.72]) {
    addCarvedColumn(group, px, naqY + 0.12, d * 0.44 + 0.32, 0.62, 0.042, m.ivoryMat, m.honeyMat, edgeMat, track, ud);
    addCarvedColumn(group, px, naqY + 0.12, d * 0.44 - 0.32, 0.62, 0.042, m.ivoryMat, m.honeyMat, edgeMat, track, ud);
  }
  addEdgeMesh(group, new THREE.BoxGeometry(1.88, 0.14, 0.94), 0, naqY + 0.81, d * 0.44, m.roofMat, m.accentEdgeMat, track, 26, ud);
  addEdgeMesh(group, new THREE.BoxGeometry(1.24, 0.22, 0.56), 0, naqY + 0.99, d * 0.44, m.roofMat, edgeMat, track, 26, ud);
  for (const sx of [-0.7, 0.7]) {
    addEdgeMesh(group, new THREE.CylinderGeometry(0.018, 0.022, 0.48, 6), sx, naqY + 1.12, d * 0.44, baseMats.gold, edgeMat, track, 45, ud, true);
    flags.push(createPennantFlag(group, sx, naqY + 1.35, d * 0.44, 0.56, 0.19, baseMats.saffron, m.accentEdgeMat, track, sx * 1.4));
  }

  // Rear Open Garden Terrace, Steps & Colonnaded Portico (-Z) so the Palace reads warmly & richly from every camera angle!
  for (const sx of [-1, 1]) {
    addEdgeMesh(group, new THREE.BoxGeometry(w * 0.28, wingH * 0.88, 0.54), sx * (w * 0.29), y0 + wingH * 0.44, -d * 0.4, m.wallMat, edgeMat, track, 26, ud);
    addEdgeMesh(group, new THREE.BoxGeometry(w * 0.3, 0.1, 0.64), sx * (w * 0.29), y0 + wingH * 0.9, -d * 0.4, m.ivoryMat, edgeMat, track, 26, ud);
    for (const wxPos of [sx * w * 0.22, sx * w * 0.36]) {
      addEdgeMesh(group, new THREE.BoxGeometry(0.28, wingH * 0.22, 0.05), wxPos, y0 + wingH * 0.36, -d * 0.4 - 0.28, baseMats.warmWindowMat, edgeMat, track, 45, ud, true);
    }
    const rjy = y0 + wingH * 0.66;
    const rjz = -d * 0.4 - 0.34;
    addEdgeMesh(group, new THREE.BoxGeometry(0.64, wingH * 0.28, 0.26), sx * w * 0.29, rjy, rjz, m.jaliMat, edgeMat, track, 26, ud);
    addEdgeMesh(group, new THREE.BoxGeometry(0.28, wingH * 0.14, 0.05), sx * w * 0.29, rjy, rjz - 0.14, baseMats.warmWindowMat, edgeMat, track, 45, ud, true);
    addEdgeMesh(group, new THREE.BoxGeometry(0.76, 0.09, 0.34), sx * w * 0.29, rjy + wingH * 0.18, rjz - 0.02, m.roofMat, edgeMat, track, 26, ud);
  }
  // Open rear pillared garden loggia looking straight into inner courtyards & Durbar Hall
  for (let rci = 0; rci < 4; rci++) {
    const rcx = -0.9 + (rci / 3) * 1.8;
    addCarvedColumn(group, rcx, y0, -d * 0.4, wingH * 0.72, 0.048, m.ivoryMat, m.honeyMat, edgeMat, track, ud);
  }
  addEdgeMesh(group, new THREE.BoxGeometry(2.2, 0.12, 0.64), 0, y0 + wingH * 0.72 + 0.06, -d * 0.4, m.ivoryMat, m.accentEdgeMat, track, 26, ud);
  addEdgeMesh(group, new THREE.BoxGeometry(2.3, 0.1, 0.72), 0, y0 + wingH * 0.72 + 0.15, -d * 0.4, m.roofMat, edgeMat, track, 26, ud);
  for (let st = 0; st < 4; st++) {
    addEdgeMesh(group, new THREE.BoxGeometry(1.75 - st * 0.08, 0.13, 0.26), 0, 0.065 + st * 0.13, -d * 0.5 - 0.64 + st * 0.22, m.ivoryMat, edgeMat, track, 28, ud);
  }

  // 4. Grand Central Sovereign Residential & Audience Mansion (Rajaprasada — horizontal multi-tiered palace)
  // Carefully avoids any conical spire or temple tower; uses open loggias, terraced stories & curved pavilion roof
  const hallW = w * 0.54;
  const hallD = d * 0.44;
  const hallZ = -d * 0.14;

  // Raised marble audience floor plinth inside courtyard
  addEdgeMesh(group, new THREE.BoxGeometry(hallW + 0.65, 0.24, hallD + 0.65), 0, y0 + 0.12, hallZ, m.ivoryMat, m.accentEdgeMat, track, 26, ud);
  const hallY = y0 + 0.24;

  // Level 1: Open Pillared Audience Veranda & Shaded Royal Reception Hall (6 carved pillars across front)
  const lvl1H = h * 0.28;
  addEdgeMesh(group, new THREE.BoxGeometry(hallW * 0.78, lvl1H, hallD * 0.74), 0, hallY + lvl1H * 0.5, hallZ - 0.14, m.honeyMat, edgeMat, track, 26, ud);
  for (let i = 0; i < 6; i++) {
    const px = -hallW * 0.46 + (i / 5) * (hallW * 0.92);
    addCarvedColumn(group, px, hallY, hallZ + hallD * 0.46, lvl1H, 0.056, m.ivoryMat, m.honeyMat, edgeMat, track, ud);
  }
  // Recessed warm audience chamber portals beneath veranda
  for (const ax of [-hallW * 0.22, 0, hallW * 0.22]) {
    addEdgeMesh(group, new THREE.BoxGeometry(0.36, lvl1H * 0.52, 0.06), ax, hallY + lvl1H * 0.34, hallZ - 0.14 + hallD * 0.37, baseMats.warmWindowMat, edgeMat, track, 45, ud, true);
  }
  addEdgeMesh(group, new THREE.BoxGeometry(hallW + 0.54, 0.14, hallD + 0.52), 0, hallY + lvl1H + 0.07, hallZ, m.ivoryMat, m.accentEdgeMat, track, 26, ud);
  addEdgeMesh(group, new THREE.BoxGeometry(hallW + 0.68, 0.09, hallD + 0.66), 0, hallY + lvl1H + 0.16, hallZ, m.roofMat, edgeMat, track, 26, ud);

  // Level 2: Royal Household Living Apartments + Wrap-around Jali Galleries & Balconies
  const lvl2Y = hallY + lvl1H + 0.2;
  const lvl2H = h * 0.26;
  const lvl2W = hallW * 0.84;
  const lvl2D = hallD * 0.84;
  addEdgeMesh(group, new THREE.BoxGeometry(lvl2W, lvl2H, lvl2D), 0, lvl2Y + lvl2H * 0.5, hallZ, m.jaliMat, edgeMat, track, 26, ud);
  // Subtle warm residential apartment windows spaced along all four palace faces
  for (const wx of [-lvl2W * 0.28, 0, lvl2W * 0.28]) {
    addEdgeMesh(group, new THREE.BoxGeometry(0.28, lvl2H * 0.32, lvl2D + 0.04), wx, lvl2Y + lvl2H * 0.46, hallZ, baseMats.warmWindowMat, edgeMat, track, 45, ud, true);
  }
  for (const wz of [-lvl2D * 0.24, lvl2D * 0.24]) {
    addEdgeMesh(group, new THREE.BoxGeometry(lvl2W + 0.04, lvl2H * 0.32, 0.28), 0, lvl2Y + lvl2H * 0.46, hallZ + wz, baseMats.warmWindowMat, edgeMat, track, 45, ud, true);
  }
  // Overhanging upper terrace balcony rim & chhajja cornice
  addEdgeMesh(group, new THREE.BoxGeometry(lvl2W + 0.44, 0.13, lvl2D + 0.44), 0, lvl2Y + lvl2H + 0.065, hallZ, m.ivoryMat, m.accentEdgeMat, track, 26, ud);
  addEdgeMesh(group, new THREE.BoxGeometry(lvl2W + 0.28, 0.15, lvl2D + 0.28), 0, lvl2Y + lvl2H + 0.2, hallZ, m.wallMat, edgeMat, track, 26, ud);

  // Level 3: Open Chandni Moon-Viewing Terrace + Broad Curved Meghadambara Royal Pavilion Roof
  const lvl3Y = lvl2Y + lvl2H + 0.27;
  const pavW = lvl2W * 0.66;
  const pavD = lvl2D * 0.66;
  const pavH = h * 0.17;
  // Open 4x3 colonnaded breeze pavilion centered on upper roof terrace
  for (let ix = 0; ix < 4; ix++) {
    for (let iz = 0; iz < 3; iz++) {
      if (ix > 0 && ix < 3 && iz === 1) continue;
      const cx = -pavW * 0.44 + (ix / 3) * (pavW * 0.88);
      const cz = hallZ - pavD * 0.44 + (iz / 2) * (pavD * 0.88);
      addCarvedColumn(group, cx, lvl3Y, cz, pavH, 0.045, m.ivoryMat, m.honeyMat, edgeMat, track, ud);
    }
  }
  // Warm subtle glow inside open rooftop pavilion core
  addEdgeMesh(group, new THREE.BoxGeometry(pavW * 0.56, pavH * 0.78, pavD * 0.52), 0, lvl3Y + pavH * 0.4, hallZ, m.honeyMat, edgeMat, track, 26, ud);

  // Wide overhanging horizontal stepped & pitched terracotta palace canopy (broad horizontal crown, NO spire!)
  const roofBaseY = lvl3Y + pavH;
  addEdgeMesh(group, new THREE.BoxGeometry(pavW + 0.48, 0.1, pavD + 0.48), 0, roofBaseY + 0.05, hallZ, m.ivoryMat, m.accentEdgeMat, track, 26, ud);
  addEdgeMesh(group, new THREE.BoxGeometry(pavW + 0.22, 0.18, pavD + 0.22), 0, roofBaseY + 0.19, hallZ, m.roofMat, m.accentEdgeMat, track, 26, ud);
  // Broad horizontal curved-ridge terracotta crown pavilion
  addEdgeMesh(group, new THREE.BoxGeometry(pavW * 0.78, 0.22, pavD * 0.74), 0, roofBaseY + 0.39, hallZ, m.roofMat, m.accentEdgeMat, track, 26, ud);
  addEdgeMesh(group, new THREE.BoxGeometry(pavW * 0.58, 0.14, pavD * 0.32), 0, roofBaseY + 0.56, hallZ, m.honeyMat, m.accentEdgeMat, track, 26, ud);

  // Restrained gold lotus finials & royal pennant crest across palace ridge (distinct horizontal royal ridge!)
  const ridgeTopY = roofBaseY + 0.63;
  for (const fx of [-pavW * 0.22, 0, pavW * 0.22]) {
    addEdgeMesh(group, new THREE.SphereGeometry(fx === 0 ? 0.14 : 0.09, 10, 8), fx, ridgeTopY + (fx === 0 ? 0.11 : 0.07), hallZ, baseMats.gold, m.accentEdgeMat, track, 45, ud, true);
  }
  const poleTopH = 0.72;
  addEdgeMesh(group, new THREE.CylinderGeometry(0.022, 0.028, poleTopH, 8), 0, ridgeTopY + 0.18 + poleTopH * 0.5, hallZ, baseMats.gold, m.accentEdgeMat, track, 45, ud, true);
  const spireTipLocalY = ridgeTopY + 0.18 + poleTopH;
  flags.push(createPennantFlag(group, 0.02, spireTipLocalY, hallZ, 0.96, 0.32, baseMats.saffron, m.accentEdgeMat, track, 1.1));

  // Four Ornate Corner Octagonal Chhatri Kiosks on Level 2 Terrace Corners (broad low royal canopies)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const kx = sx * (lvl2W * 0.45);
      const kz = hallZ + sz * (lvl2D * 0.45);
      const chH = 0.54;
      for (const ox of [-0.18, 0.18]) {
        for (const oz of [-0.18, 0.18]) {
          addCarvedColumn(group, kx + ox, lvl3Y, kz + oz, chH, 0.032, baseMats.timber, m.ivoryMat, edgeMat, track, ud);
        }
      }
      addEdgeMesh(group, new THREE.BoxGeometry(0.56, 0.08, 0.56), kx, lvl3Y + chH + 0.04, kz, m.ivoryMat, edgeMat, track, 28, ud);
      addEdgeMesh(group, new THREE.CylinderGeometry(0.21, 0.29, 0.18, 8), kx, lvl3Y + chH + 0.17, kz, m.roofMat, m.accentEdgeMat, track, 36, ud, true);
      addEdgeMesh(group, new THREE.SphereGeometry(0.055, 8, 6), kx, lvl3Y + chH + 0.3, kz, baseMats.gold, edgeMat, track, 45, ud, true);
    }
  }

  // Four Outer Wing Corner Roof Pavilions (Baradaris atop East & West Wing Corners)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const px = sx * (w * 0.43);
      const pz = sz * (d * 0.41);
      const basePavY = y0 + wingH + 0.22;
      const pavColH = 0.52;
      for (const cx of [-0.2, 0.2]) {
        for (const cz of [-0.2, 0.2]) {
          addCarvedColumn(group, px + cx, basePavY, pz + cz, pavColH, 0.034, baseMats.timber, m.ivoryMat, edgeMat, track, ud);
        }
      }
      addEdgeMesh(group, new THREE.BoxGeometry(0.62, 0.08, 0.62), px, basePavY + pavColH + 0.04, pz, m.ivoryMat, edgeMat, track, 28, ud);
      addEdgeMesh(group, new THREE.CylinderGeometry(0.22, 0.31, 0.18, 8), px, basePavY + pavColH + 0.17, pz, m.roofMat, m.accentEdgeMat, track, 36, ud, true);
      addEdgeMesh(group, new THREE.SphereGeometry(0.055, 8, 6), px, basePavY + pavColH + 0.3, pz, baseMats.gold, edgeMat, track, 45, ud, true);
    }
  }

  return {
    group,
    anchorY: spireTipLocalY + 0.35,
    spireTipLocalY,
    flags,
    hoverMaterials: m.hoverMaterials,
  };
}
