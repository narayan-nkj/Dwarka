import * as THREE from 'three';
import type { DwarkaHarbourSpec, DwarkaShipSpec } from '../dwarka/types';
import type { DwarkaMaterials, TrackFn } from '../dwarka/archetypes/shared';

export interface HarbourLifeHandles {
  lighthouseBeam: THREE.Mesh | null;
  seagulls: Array<{ group: THREE.Group; cx: number; cy: number; cz: number; radius: number; phase: number }>;
  shipLanterns: THREE.InstancedMesh | null;
}

/**
 * Adds lively ancient coastal port detail (Part B5):
 * - Striped quay market awnings shading spice & pottery vendors (zero modern signage)
 * - Stacked clay amphora pots, cloth bales & grain sacks along the stone quay
 * - Drying fishing nets stretched across wooden coastal frames
 * - Painted chakra/lotus insignia banners on ships + warm night ship lanterns
 * - Circling white seagulls over the harbour breakwater
 * - Rotating warm lighthouse night beam from the coastal Deepastambha
 */
export function buildHarbourLife(
  scene: THREE.Scene,
  harbour: DwarkaHarbourSpec,
  ships: DwarkaShipSpec[],
  waterY: number,
  mats: DwarkaMaterials,
  track: TrackFn
): HarbourLifeHandles {
  const ux = Math.cos(harbour.quayAngle);
  const uz = Math.sin(harbour.quayAngle);
  const vx = -uz;
  const vz = ux;

  const awningSaffron = track(new THREE.MeshLambertMaterial({ color: 0xd97336 }));
  const awningCream = track(new THREE.MeshLambertMaterial({ color: 0xf4ebd9 }));
  const netMat = track(new THREE.MeshBasicMaterial({ color: 0xbfa980, wireframe: true, transparent: true, opacity: 0.7 }));

  // 1. Striped Quay Market Awnings & Cargo Stacks
  const stallCount = Math.min(5, Math.max(2, Math.floor(harbour.quayLength / 2.6)));
  for (let i = 0; i < stallCount; i++) {
    const along = ((i + 0.5) / stallCount - 0.5) * (harbour.quayLength * 0.74);
    const sx = harbour.quayCenter[0] + ux * along - vx * (harbour.quayWidth * 0.22);
    const sz = harbour.quayCenter[1] + uz * along - vz * (harbour.quayWidth * 0.22);
    const g = new THREE.Group();
    g.position.set(sx, 0.08, sz);
    g.rotation.y = -harbour.quayAngle;

    // 4 timber posts
    for (const px of [-0.45, 0.45]) {
      for (const pz of [-0.32, 0.32]) {
        const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.028, 0.55, 5)), mats.timber);
        post.position.set(px, 0.275, pz);
        g.add(post);
      }
    }
    // Striped canvas canopy (alternating cream & saffron strips)
    for (let st = -1; st <= 1; st++) {
      const strip = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.34, 0.04, 0.72)),
        (st + i) % 2 === 0 ? awningSaffron : awningCream
      );
      strip.position.set(st * 0.34, 0.56, 0);
      strip.rotation.x = 0.14;
      g.add(strip);
    }
    // Stacked pots & burlap sacks beneath awning
    const pot1 = new THREE.Mesh(track(new THREE.SphereGeometry(0.09, 6, 5)), mats.roof);
    pot1.position.set(-0.2, 0.09, 0);
    g.add(pot1);
    const sack = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.16, 0.2)), mats.honeyStone);
    sack.position.set(0.18, 0.08, 0.05);
    g.add(sack);

    scene.add(g);
  }

  // 2. Drying Fishing Nets along Breakwater Shore
  const netCount = 3;
  for (let n = 0; n < netCount; n++) {
    const along = ((n + 0.5) / netCount - 0.5) * (harbour.quayLength * 0.58);
    const nx = harbour.quayCenter[0] + ux * along + vx * (harbour.quayWidth * 0.36);
    const nz = harbour.quayCenter[1] + uz * along + vz * (harbour.quayWidth * 0.36);
    const g = new THREE.Group();
    g.position.set(nx, 0.08, nz);
    g.rotation.y = -harbour.quayAngle;
    for (const px of [-0.42, 0.42]) {
      const p = new THREE.Mesh(track(new THREE.CylinderGeometry(0.02, 0.025, 0.48, 5)), mats.timber);
      p.position.set(px, 0.24, 0);
      g.add(p);
    }
    const net = new THREE.Mesh(track(new THREE.PlaneGeometry(0.84, 0.36, 4, 2)), netMat);
    net.position.set(0, 0.28, 0);
    g.add(net);
    scene.add(g);
  }

  // 3. Ship Warm Night Lanterns (one subtle lantern point at each ship stern/mast)
  let shipLanterns: THREE.InstancedMesh | null = null;
  if (ships.length > 0) {
    const lGeo = track(new THREE.SphereGeometry(0.06, 6, 5));
    const lMat = track(new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.9 }));
    shipLanterns = new THREE.InstancedMesh(lGeo, lMat, ships.length);
    const dum = new THREE.Object3D();
    ships.forEach((sh, i) => {
      dum.position.set(sh.x, waterY + (sh.kind === 'merchant-vessel' ? 0.62 : 0.36), sh.z);
      dum.updateMatrix();
      shipLanterns!.setMatrixAt(i, dum.matrix);
    });
    scene.add(shipLanterns);
  }

  // 4. Lighthouse (Deepastambha) Soft Night Search Beam Cone
  const bx = harbour.beaconPos[0];
  const bz = harbour.beaconPos[1];
  const beamGeo = track(new THREE.ConeGeometry(1.15, 7.2, 12, 1, true));
  beamGeo.translate(0, 3.6, 0);
  beamGeo.rotateX(Math.PI * 0.46);
  const beamMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffe49e,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const lighthouseBeam = new THREE.Mesh(beamGeo, beamMat);
  lighthouseBeam.position.set(bx, 4.35, bz);
  scene.add(lighthouseBeam);

  // 5. Harbor Seagulls Soaring above Quay & Breakwater
  const seagulls: HarbourLifeHandles['seagulls'] = [];
  const birdMat = track(new THREE.MeshLambertMaterial({ color: 0xf7f5ef }));
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group();
    const wMesh = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.014, 0.06)), birdMat);
    const bMesh = new THREE.Mesh(track(new THREE.ConeGeometry(0.03, 0.14, 4)), birdMat);
    bMesh.rotation.x = Math.PI * 0.5;
    g.add(wMesh, bMesh);
    scene.add(g);
    seagulls.push({
      group: g,
      cx: harbour.quayCenter[0] + (i % 2 === 0 ? 1.5 : -1.5),
      cy: 2.8 + (i % 3) * 0.65,
      cz: harbour.quayCenter[1] + (i - 2) * 1.4,
      radius: 2.8 + (i % 3) * 0.9,
      phase: i * 1.05,
    });
  }

  return { lighthouseBeam, seagulls, shipLanterns };
}

export function updateHarbourLife(
  h: HarbourLifeHandles,
  elapsedSec: number,
  isNight: boolean,
  isPaused: boolean,
  reducedMotion: boolean
): void {
  if (h.shipLanterns) {
    h.shipLanterns.visible = isNight;
  }
  if (h.lighthouseBeam) {
    h.lighthouseBeam.visible = isNight;
    const mat = h.lighthouseBeam.material as THREE.MeshBasicMaterial;
    mat.opacity = isNight ? 0.11 : 0.0;
    if (!isPaused && !reducedMotion) {
      h.lighthouseBeam.rotation.y = elapsedSec * 0.45;
    }
  }
  if (!isPaused && !reducedMotion) {
    for (let i = 0; i < h.seagulls.length; i++) {
      const s = h.seagulls[i];
      const ang = elapsedSec * 0.55 + s.phase;
      s.group.position.set(
        s.cx + Math.cos(ang) * s.radius,
        s.cy + Math.sin(ang * 2.1) * 0.24,
        s.cz + Math.sin(ang) * s.radius
      );
      s.group.rotation.y = -ang;
      s.group.rotation.z = Math.sin(elapsedSec * 7.5 + i) * 0.14;
    }
  }
}
