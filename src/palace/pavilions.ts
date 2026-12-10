import * as THREE from 'three';
import type { PalaceGeometryCollector } from './bucket';

/**
 * Zone A2.7 — Ring of 16 Gem-Roofed Palace Pavilions:
 * - Two flanking arcs of 8 pavilions each (16 total) surrounding the central compound
 * - 4 distinct ancient Indian pavilion variants (4 of each):
 *   0: Octagonal Pillared Chhatri with gilded cupola
 *   1: Tiered Phamsana pyramidal roof pavilion
 *   2: Shala barrel-vaulted roof pavilion
 *   3: Two-tier Open Baradari pavilion
 * - Each pavilion carries a gilded finial & tiny fluttering saffron pennant
 */
export function appendRingOfSixteenPavilions(
  col: PalaceGeometryCollector,
  y0: number,
  radiusX: number,
  radiusZ: number,
  jewelInlays: Array<{ x: number; y: number; z: number; accentIdx: number }>,
  bannerTargets: Array<{ x: number; y: number; z: number; h: number }>
): void {
  // Two graceful flanking arcs of 8 pavilions (East & West arcs around main compound)
  const positions: Array<{ x: number; z: number; yaw: number; variant: 0 | 1 | 2 | 3 }> = [];
  for (let side = 0; side < 2; side++) {
    const startAng = side === 0 ? -Math.PI * 0.37 : Math.PI * 0.63;
    const endAng = side === 0 ? Math.PI * 0.37 : Math.PI * 1.37;
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      const a = startAng + t * (endAng - startAng);
      const px = Math.cos(a) * radiusX;
      const pz = Math.sin(a) * radiusZ;
      const variant = ((i + side) % 4) as 0 | 1 | 2 | 3;
      positions.push({ x: px, z: pz, yaw: -a + Math.PI * 0.5, variant });
    }
  }

  positions.forEach((p, idx) => {
    col.addBox('ivoryMarble', 1.05, 0.16, 1.05, p.x, y0 + 0.08, p.z, p.yaw);
    const pBase = y0 + 0.16;
    const colH = 0.72;
    for (const sx of [-0.34, 0.34]) {
      for (const sz of [-0.34, 0.34]) {
        const c = Math.cos(p.yaw);
        const s = Math.sin(p.yaw);
        const cx = p.x + sx * c + sz * s;
        const cz = p.z - sx * s + sz * c;
        col.addStambhaPillar(cx, pBase, cz, colH, 0.032, 'ivoryMarble', 'sandstone');
      }
    }
    const rY = pBase + colH;
    col.addBox('ivoryMarble', 1.06, 0.08, 1.06, p.x, rY + 0.04, p.z, p.yaw);

    let topY = rY + 0.08;
    if (p.variant === 0) {
      // Variant 0: Octagonal Chhatri Cupola
      col.addCyl('deepMaroon', 0.22, 0.42, 0.34, 8, p.x, topY + 0.17, p.z);
      col.addCyl('gold', 0.44, 0.46, 0.06, 8, p.x, topY + 0.03, p.z);
      topY += 0.36;
    } else if (p.variant === 1) {
      // Variant 1: 2-tier Phamsana Pyramidal Pavilion
      col.addBox('sandstone', 0.86, 0.18, 0.86, p.x, topY + 0.09, p.z, p.yaw);
      const pyr = new THREE.ConeGeometry(0.56, 0.34, 4);
      pyr.rotateY(Math.PI / 4 + p.yaw);
      col.addGeo('deepMaroon', pyr, p.x, topY + 0.35, p.z);
      topY += 0.52;
    } else if (p.variant === 2) {
      // Variant 2: Shala Barrel-Vaulted Pavilion
      const shala = new THREE.CylinderGeometry(0.32, 0.36, 0.88, 8, 1, false, 0, Math.PI);
      shala.rotateZ(Math.PI * 0.5);
      shala.rotateY(p.yaw);
      col.addGeo('deepMaroon', shala, p.x, topY + 0.08, p.z);
      col.addBox('gold', 0.9, 0.07, 0.12, p.x, topY + 0.42, p.z, p.yaw);
      topY += 0.46;
    } else {
      // Variant 3: Two-tier Open Baradari Lantern Pavilion
      col.addBox('honeyStone', 0.64, 0.3, 0.64, p.x, topY + 0.15, p.z, p.yaw);
      col.addBox('saffron', 0.74, 0.14, 0.74, p.x, topY + 0.36, p.z, p.yaw);
      topY += 0.44;
    }

    // Jewel gem roof inlay dot (accent hue) + Gilded finial + Tiny saffron pennant
    jewelInlays.push({ x: p.x, y: rY + 0.18, z: p.z, accentIdx: idx % 5 });
    col.addSphere('gold', 0.075, 6, 5, p.x, topY + 0.07, p.z);
    col.addCyl('gold', 0.014, 0.018, 0.34, 5, p.x, topY + 0.25, p.z);
    bannerTargets.push({ x: p.x + 0.015, y: topY + 0.41, z: p.z, h: 0.12 });
  });
}
