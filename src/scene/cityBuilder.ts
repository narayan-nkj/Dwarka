import * as THREE from 'three';
import { buildDwarkaAmbientLife, type AmbientAgent } from '../dwarka/ambient';
import { buildLandmarkOrMonument } from '../dwarka/archetypes';
import { buildCoastalGhats, buildDwarkaProps } from '../dwarka/archetypes/civicVariants';
import { buildInstancedCourtyardHouses } from '../dwarka/archetypes/courtyardHouse';
import { buildDvaraGate } from '../dwarka/archetypes/dvaraGate';
import {
  addEdgeMesh,
  addLineLoopSegments,
  createJaliTexture,
  createStonePillarTexture,
  type DwarkaMaterials,
  type FlagRef,
  type HoverMaterialRole,
} from '../dwarka/archetypes/shared';
import { buildToranaGateway } from '../dwarka/archetypes/torana';
import { buildDwarkaDivineLayer, type DwarkaDivineRefs } from '../dwarka/divine';
import { buildDwarkaNature } from '../dwarka/nature';
import { buildDwarkaSea, type DwarkaSeaRefs } from '../dwarka/sea';
import { buildDwarkaShips, type DwarkaShipAgent } from '../dwarka/ships';
import { getElevationAt } from '../dwarka/plan';
import type { DwarkaBuildingSpec } from '../dwarka/types';
import type { CityBuilding, CityModel, ResolvedTheme } from '../types/github';
import {
  createContactShadowTexture,
  createIslandShadowTexture,
  createPinSpriteTexture,
  createRoofTileTexture,
  createSandstoneAshlarTexture,
  createSandstoneBumpTexture,
  createShikharaCarvingTexture,
  createStonePavingTexture,
  createTempleFloorTexture,
} from './textures';

export type { HoverMaterialRole };

export interface AnimatedRefs {
  waterY: number;
  seaRefs: DwarkaSeaRefs;
  shipAgents: DwarkaShipAgent[];
  divineRefs: DwarkaDivineRefs;
  ambientAgents: AmbientAgent[];
  treeFoliageGroup: THREE.Group;
  buildingGroups: Map<
    string,
    {
      building: CityBuilding;
      group: THREE.Group;
      hitMesh: THREE.Mesh;
      ringMesh: THREE.Mesh;
      pinSprite: THREE.Sprite | null;
      hoverMaterials: HoverMaterialRole[];
      colorMix: number;
      basePinY: number;
      anchorY: number;
    }
  >;
  islandMesh: THREE.Mesh;
  islandUnderMat1: THREE.MeshLambertMaterial;
  islandUnderMat2: THREE.MeshLambertMaterial;
  beachMat: THREE.MeshLambertMaterial;
  acroMat: THREE.MeshLambertMaterial;
  shadowMesh: THREE.Mesh;
  shadowMat: THREE.MeshBasicMaterial;
  shadowTexLight: THREE.CanvasTexture;
  shadowTexDark: THREE.CanvasTexture;
  outerRingLine: THREE.LineLoop;
  roadMat: THREE.MeshLambertMaterial;
  plainMat: THREE.MeshStandardMaterial;
  honeyStoneMat: THREE.MeshStandardMaterial;
  ivoryStoneMat: THREE.MeshStandardMaterial;
  recessStoneMat: THREE.MeshStandardMaterial;
  shikharaMat: THREE.MeshStandardMaterial;
  courtyardFloorMat: THREE.MeshStandardMaterial;
  sanctumGlowMat: THREE.MeshBasicMaterial;
  warmWindowMat: THREE.MeshStandardMaterial;
  templeLight: THREE.PointLight;
  palaceLight: THREE.PointLight;
  roofMat: THREE.MeshStandardMaterial;
  parapetMat: THREE.MeshStandardMaterial;
  timberMat: THREE.MeshStandardMaterial;
  goldMat: THREE.MeshStandardMaterial;
  clothMat: THREE.MeshLambertMaterial;
  saffronMat: THREE.MeshLambertMaterial;
  contactShadowMat: THREE.MeshBasicMaterial;
  treeCanopyMat: THREE.MeshLambertMaterial;
  treeAltMat: THREE.MeshLambertMaterial;
  treeTrunkMat: THREE.MeshLambertMaterial;
  shoreEdgeMat: THREE.LineBasicMaterial;
  edgeMat: THREE.LineBasicMaterial;
  avenueLineMat: THREE.LineBasicMaterial;
  accentLightMat: THREE.MeshBasicMaterial;
  pillarTexMat: THREE.MeshStandardMaterial;
  jaliTexMat: THREE.MeshStandardMaterial;
  roofTileMat: THREE.MeshStandardMaterial;
  textures: {
    pillarLight: THREE.CanvasTexture;
    pillarDark: THREE.CanvasTexture;
    jaliLight: THREE.CanvasTexture;
    jaliDark: THREE.CanvasTexture;
    roofTileLight: THREE.CanvasTexture;
    roofTileDark: THREE.CanvasTexture;
    roadLight: THREE.CanvasTexture;
    roadDark: THREE.CanvasTexture;
    shikharaLight: THREE.CanvasTexture;
    shikharaDark: THREE.CanvasTexture;
    sandstoneLight: THREE.CanvasTexture;
    sandstoneDark: THREE.CanvasTexture;
    ivoryLight: THREE.CanvasTexture;
    ivoryDark: THREE.CanvasTexture;
    floorLight: THREE.CanvasTexture;
    floorDark: THREE.CanvasTexture;
  };
  disposables: Array<{ dispose: () => void }>;
}

export interface CityPalette {
  bg: number;
  island: number;
  islandStratum1: number;
  islandStratum2: number;
  beach: number;
  acropolis: number;
  blockTop: number;
  road: number;
  roadStripe: number;
  park: number;
  wallPlain: number;
  honeyStone: number;
  ivoryStone: number;
  recessStone: number;
  parapet: number;
  timber: number;
  roof: number;
  gold: number;
  cloth: number;
  saffron: number;
  reserved: number;
  treeCanopy: number;
  treeAlt: number;
  treeBush: number;
  treeTrunk: number;
  ink: number;
  shoreHighlight: number;
  lampGlow: number;
}

export function getPalette(theme: ResolvedTheme): CityPalette {
  if (theme === 'dark') {
    return {
      bg: 0x061224,
      island: 0x86755d,
      islandStratum1: 0x70604b,
      islandStratum2: 0x554839,
      beach: 0xa4926c,
      acropolis: 0xa69478,
      blockTop: 0x86755d,
      road: 0x6f6252,
      roadStripe: 0xc2af90,
      park: 0x45603a,
      wallPlain: 0xc9a36f,
      honeyStone: 0xbe9058,
      ivoryStone: 0xdccfb7,
      recessStone: 0x705130,
      parapet: 0xc9bba3,
      timber: 0x68452c,
      roof: 0xa85a44,
      gold: 0xe3b654,
      cloth: 0xd4c9b2,
      saffron: 0xe27936,
      reserved: 0x8b785f,
      treeCanopy: 0x3b5c34,
      treeAlt: 0x4f7242,
      treeBush: 0x597d4a,
      treeTrunk: 0x5e412b,
      ink: 0x2a1f14,
      shoreHighlight: 0x88c2d2,
      lampGlow: 0xffd778,
    };
  }
  return {
    bg: 0xc2d8e4,
    island: 0xdccfb4,
    islandStratum1: 0xc8b99c,
    islandStratum2: 0xaa9a7c,
    beach: 0xe9d8b3,
    acropolis: 0xeee4cf,
    blockTop: 0xe3d6bd,
    road: 0xcfc1a6,
    roadStripe: 0xa69478,
    park: 0x6b8953,
    wallPlain: 0xdfb984,
    honeyStone: 0xcfa062,
    ivoryStone: 0xf4ecda,
    recessStone: 0x8d6338,
    parapet: 0xefe6d4,
    timber: 0x795136,
    roof: 0xb8664b,
    gold: 0xd9aa4c,
    cloth: 0xf1e8d6,
    saffron: 0xd97336,
    reserved: 0xd8cab0,
    treeCanopy: 0x4e7040,
    treeAlt: 0x64884d,
    treeBush: 0x74975a,
    treeTrunk: 0x6d4a31,
    ink: 0x4b3826,
    shoreHighlight: 0xf4faf8,
    lampGlow: 0xffe49e,
  };
}

export function buildIsometricCity(
  scene: THREE.Scene,
  cityModel: CityModel,
  initialTheme: ResolvedTheme
): AnimatedRefs {
  const palette = getPalette(initialTheme);
  const isDark = initialTheme === 'dark';
  const plan = cityModel.dwarkaPlan;
  const elevAt = (x: number, z: number) => getElevationAt(plan, x, z);
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const textures = {
    pillarLight: track(createStonePillarTexture(false)),
    pillarDark: track(createStonePillarTexture(true)),
    jaliLight: track(createJaliTexture(false)),
    jaliDark: track(createJaliTexture(true)),
    roofTileLight: track(createRoofTileTexture(false)),
    roofTileDark: track(createRoofTileTexture(true)),
    roadLight: track(createStonePavingTexture(false)),
    roadDark: track(createStonePavingTexture(true)),
    shikharaLight: track(createShikharaCarvingTexture(false)),
    shikharaDark: track(createShikharaCarvingTexture(true)),
    sandstoneLight: track(createSandstoneAshlarTexture(false, false)),
    sandstoneDark: track(createSandstoneAshlarTexture(true, false)),
    ivoryLight: track(createSandstoneAshlarTexture(false, true)),
    ivoryDark: track(createSandstoneAshlarTexture(true, true)),
    floorLight: track(createTempleFloorTexture(false)),
    floorDark: track(createTempleFloorTexture(true)),
  };
  const bumpTex = track(createSandstoneBumpTexture());

  const roadMat = track(
    new THREE.MeshLambertMaterial({
      color: 0xffffff,
      map: isDark ? textures.roadDark : textures.roadLight,
    })
  );
  const plainMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: isDark ? textures.sandstoneDark : textures.sandstoneLight,
      bumpMap: bumpTex,
      bumpScale: 0.045,
      roughness: 0.84,
      metalness: 0.04,
    })
  );
  const honeyStoneMat = track(
    new THREE.MeshStandardMaterial({
      color: palette.honeyStone,
      bumpMap: bumpTex,
      bumpScale: 0.055,
      roughness: 0.8,
      metalness: 0.05,
    })
  );
  const ivoryStoneMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: isDark ? textures.ivoryDark : textures.ivoryLight,
      bumpMap: bumpTex,
      bumpScale: 0.03,
      roughness: 0.72,
      metalness: 0.04,
    })
  );
  const recessStoneMat = track(
    new THREE.MeshStandardMaterial({
      color: palette.recessStone,
      bumpMap: bumpTex,
      bumpScale: 0.06,
      roughness: 0.9,
      metalness: 0.04,
    })
  );
  const shikharaMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: isDark ? textures.shikharaDark : textures.shikharaLight,
      bumpMap: bumpTex,
      bumpScale: 0.07,
      roughness: 0.78,
      metalness: 0.06,
    })
  );
  const courtyardFloorMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: isDark ? textures.floorDark : textures.floorLight,
      bumpMap: bumpTex,
      bumpScale: 0.025,
      roughness: 0.76,
      metalness: 0.04,
    })
  );
  const parapetMat = track(
    new THREE.MeshStandardMaterial({
      color: palette.parapet,
      roughness: 0.76,
      metalness: 0.03,
    })
  );
  const timberMat = track(
    new THREE.MeshStandardMaterial({
      color: palette.timber,
      roughness: 0.88,
      metalness: 0.04,
    })
  );
  const roofMat = track(
    new THREE.MeshStandardMaterial({
      color: palette.roof,
      roughness: 0.82,
      metalness: 0.05,
    })
  );
  const goldMat = track(
    new THREE.MeshStandardMaterial({
      color: palette.gold,
      metalness: 0.65,
      roughness: 0.28,
      emissive: 0x452d08,
      emissiveIntensity: isDark ? 0.35 : 0.08,
    })
  );
  const clothMat = track(new THREE.MeshLambertMaterial({ color: palette.cloth }));
  const saffronMat = track(new THREE.MeshLambertMaterial({ color: palette.saffron }));
  const sanctumGlowMat = track(new THREE.MeshBasicMaterial({ color: 0xffcf6a }));
  const warmWindowMat = track(
    new THREE.MeshStandardMaterial({
      color: isDark ? 0xffba5c : 0x3b2819,
      emissive: 0xffa638,
      emissiveIntensity: isDark ? 0.92 : 0.06,
      roughness: 0.6,
    })
  );
  const acroMat = track(new THREE.MeshLambertMaterial({ color: palette.acropolis }));
  const treeCanopyMat = track(new THREE.MeshLambertMaterial({ color: palette.treeCanopy }));
  const treeAltMat = track(new THREE.MeshLambertMaterial({ color: palette.treeAlt }));
  const treeTrunkMat = track(new THREE.MeshLambertMaterial({ color: palette.treeTrunk }));
  const accentLightMat = track(new THREE.MeshBasicMaterial({ color: palette.lampGlow }));

  const contactShadowTex = track(createContactShadowTexture());
  const contactShadowMat = track(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: isDark ? 0.45 : 0.72,
      depthWrite: false,
    })
  );

  const shoreEdgeMat = track(
    new THREE.LineBasicMaterial({
      color: palette.shoreHighlight,
      transparent: true,
      opacity: isDark ? 0.34 : 0.45,
    })
  );
  const edgeMat = track(
    new THREE.LineBasicMaterial({
      color: palette.ink,
      transparent: true,
      opacity: isDark ? 0.24 : 0.2,
    })
  );
  const avenueLineMat = track(
    new THREE.LineBasicMaterial({
      color: palette.roadStripe,
      transparent: true,
      opacity: isDark ? 0.38 : 0.44,
    })
  );

  const pillarTexMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: isDark ? textures.pillarDark : textures.pillarLight,
      bumpMap: bumpTex,
      bumpScale: 0.04,
      roughness: 0.82,
      metalness: 0.04,
    })
  );
  const jaliTexMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: isDark ? textures.jaliDark : textures.jaliLight,
      bumpMap: bumpTex,
      bumpScale: 0.04,
      roughness: 0.82,
      metalness: 0.04,
    })
  );
  const roofTileMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: isDark ? textures.roofTileDark : textures.roofTileLight,
      roughness: 0.82,
      metalness: 0.05,
    })
  );

  const dwarkaMats: DwarkaMaterials = {
    wallPlain: plainMat,
    honeyStone: honeyStoneMat,
    ivoryStone: ivoryStoneMat,
    recessStone: recessStoneMat,
    shikharaMat,
    courtyardFloorMat,
    parapet: parapetMat,
    timber: timberMat,
    roof: roofMat,
    gold: goldMat,
    cloth: clothMat,
    saffron: saffronMat,
    sanctumGlow: sanctumGlowMat,
    warmWindowMat,
    pillarTexMat,
    jaliTexMat,
    roofTileMat,
    edgeMat,
    accentLightMat,
    contactShadowMat,
    textures,
  };

  // Night architectural illumination point lights positioned outside the Palace facades so every wall glows warmly
  const templeLight = new THREE.PointLight(0xffbe59, isDark ? 92 : 0, 62, 1.12);
  templeLight.position.set(plan.precinct.center[0] - 5.2, plan.acropolisElevation + 5.8, plan.precinct.center[1] + 5.4);
  scene.add(templeLight);

  const royalLandmark = plan.buildings.find((b) => b.archetype === 'sudharma-sabha' || b.archetype === 'palace-wing');
  const palaceLight = new THREE.PointLight(0xffb14a, isDark ? 56 : 0, 48, 1.18);
  palaceLight.position.set(royalLandmark?.x ?? plan.precinct.center[0] + 6.5, 5.2, royalLandmark?.z ?? plan.precinct.center[1] - 5.5);
  scene.add(palaceLight);

  // 1. Stepped Organic Island Slab & Sea-Wall Foundation Contour Layers (preserving exact 3-4 contour rings)
  const curve = new THREE.CatmullRomCurve3(
    plan.coastline.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    true
  );
  const sampled3D = curve.getPoints(200).slice(0, -1);
  const shapePts = sampled3D.map((p) => new THREE.Vector2(p.x, -p.z));
  if (THREE.ShapeUtils.isClockWise(shapePts)) shapePts.reverse();
  const islandShape = new THREE.Shape(shapePts);

  const orientIslandSlab = (depth: number, bevelSize = 0.06, bevelThickness = 0.04) => {
    const geo = track(
      new THREE.ExtrudeGeometry(islandShape, {
        depth,
        bevelEnabled: true,
        bevelThickness,
        bevelSize,
        bevelSegments: 2,
      })
    );
    geo.translate(0, 0, -(depth + bevelThickness));
    geo.rotateX(-Math.PI / 2);
    return geo;
  };

  const bounds = plan.bounds;
  const slabScale = plan.sizeFactorK;
  const waterY = Number((-2.15 * slabScale).toFixed(3));

  const islandGeo = orientIslandSlab(0.68 * slabScale, 0.08, 0.06 * slabScale);
  const islandMat = track(new THREE.MeshLambertMaterial({ color: palette.island }));
  const islandMesh = new THREE.Mesh(islandGeo, islandMat);
  islandMesh.receiveShadow = true;
  islandMesh.add(new THREE.LineSegments(track(new THREE.EdgesGeometry(islandGeo, 26)), edgeMat));
  scene.add(islandMesh);

  const islandUnderMat1 = track(new THREE.MeshLambertMaterial({ color: palette.islandStratum1 }));
  const stratum1Geo = orientIslandSlab(0.84 * slabScale, 0.18, 0.09 * slabScale);
  stratum1Geo.scale(1.028, 1, 1.028);
  stratum1Geo.translate(0, -0.68 * slabScale, 0);
  const stratum1 = new THREE.Mesh(stratum1Geo, islandUnderMat1);
  stratum1.castShadow = true;
  stratum1.receiveShadow = true;
  stratum1.add(new THREE.LineSegments(track(new THREE.EdgesGeometry(stratum1Geo, 28)), edgeMat));
  scene.add(stratum1);

  const beachMat = track(new THREE.MeshLambertMaterial({ color: palette.beach }));
  const beachGeo = orientIslandSlab(0.62 * slabScale, 0.44, 0.16 * slabScale);
  beachGeo.scale(1.072, 1, 1.072);
  beachGeo.translate(0, -1.52 * slabScale, 0);
  const beachMesh = new THREE.Mesh(beachGeo, beachMat);
  beachMesh.castShadow = true;
  beachMesh.receiveShadow = true;
  beachMesh.add(new THREE.LineSegments(track(new THREE.EdgesGeometry(beachGeo, 30)), shoreEdgeMat));
  scene.add(beachMesh);

  // Submerged coastal sand shelf skirt seated strictly beneath waterY under translucent shallow turquoise water
  const islandUnderMat2 = track(new THREE.MeshLambertMaterial({ color: isDark ? 0x386670 : palette.beach }));
  const stratum2Geo = orientIslandSlab(0.55 * slabScale, 1.3, 0.25 * slabScale);
  stratum2Geo.scale(1.13, 1, 1.13);
  stratum2Geo.translate(0, waterY - 0.26, 0);
  const stratum2 = new THREE.Mesh(stratum2Geo, islandUnderMat2);
  stratum2.receiveShadow = true;
  scene.add(stratum2);

  // Raised Sacred Acropolis Terrace Plateau (stepped limestone dais in center)
  if (plan.acropolisPolygon.length >= 3) {
    const acroPts = plan.acropolisPolygon.map(([x, z]) => new THREE.Vector2(x, -z));
    if (THREE.ShapeUtils.isClockWise(acroPts)) acroPts.reverse();
    const acroShape = new THREE.Shape(acroPts);
    const acroGeo = track(
      new THREE.ExtrudeGeometry(acroShape, {
        depth: plan.acropolisElevation,
        bevelEnabled: true,
        bevelThickness: 0.05,
        bevelSize: 0.08,
        bevelSegments: 2,
      })
    );
    acroGeo.rotateX(-Math.PI / 2);
    const acroMesh = new THREE.Mesh(acroGeo, acroMat);
    acroMesh.castShadow = true;
    acroMesh.receiveShadow = true;
    acroMesh.add(new THREE.LineSegments(track(new THREE.EdgesGeometry(acroGeo, 26)), edgeMat));
    scene.add(acroMesh);
  }

  // Soft shoreline reef shadow
  const shadowTexLight = track(createIslandShadowTexture(false));
  const shadowTexDark = track(createIslandShadowTexture(true));
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: isDark ? shadowTexDark : shadowTexLight,
      transparent: true,
      depthWrite: false,
    })
  );
  const shadowGeo = track(new THREE.PlaneGeometry(bounds.width * 1.44, bounds.depth * 1.48));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.set(bounds.centerX + 2.0, waterY + 0.005, bounds.centerZ + 0.5);
  scene.add(shadowMesh);

  const outerPts = sampled3D.map((p) => new THREE.Vector3(p.x * 1.064, waterY + 0.055, p.z * 1.064));
  const outerRingLine = new THREE.LineLoop(
    track(new THREE.BufferGeometry().setFromPoints(outerPts)),
    track(
      new THREE.LineBasicMaterial({
        color: palette.shoreHighlight,
        transparent: true,
        opacity: isDark ? 0.24 : 0.36,
      })
    )
  );
  scene.add(outerRingLine);

  // 2. Layered Turquoise-to-Navy Ocean & Coastal Shoreline Interaction
  const seaRefs = buildDwarkaSea(scene, plan.coastline, bounds, waterY, initialTheme, track, plan.harbour);

  // Rocky Coastal Headlands & Sheltered Cove Timber Jetties seated cleanly into waterY
  const coastN = plan.coastline.length;
  const rockGeo = track(new THREE.DodecahedronGeometry(0.45, 0));
  const rockMat = track(
    new THREE.MeshStandardMaterial({
      color: isDark ? 0x5c5347 : 0x8f8372,
      roughness: 0.92,
      metalness: 0.04,
    })
  );
  const rockEdge = track(new THREE.EdgesGeometry(rockGeo, 26));
  let coveJettyCount = 0;

  for (let ci = 0; ci < coastN; ci += 2) {
    const prev = plan.coastline[(ci - 2 + coastN) % coastN];
    const curr = plan.coastline[ci];
    const next = plan.coastline[(ci + 2) % coastN];
    const distQuay = Math.hypot(curr[0] - plan.harbour.quayCenter[0], curr[1] - plan.harbour.quayCenter[1]);
    if (distQuay < plan.harbour.quayWidth + 3.2) continue;

    const nearGhat = plan.harbour.ghats.some((g) => Math.hypot(g.x - curr[0], g.z - curr[1]) < 2.6);
    if (nearGhat) continue;

    const mx = (prev[0] + next[0]) * 0.5;
    const mz = (prev[1] + next[1]) * 0.5;
    const radialLen = Math.max(0.01, Math.hypot(curr[0], curr[1]));
    const convexity = ((curr[0] - mx) * curr[0] + (curr[1] - mz) * curr[1]) / radialLen;

    if (convexity > 0.35) {
      // Rocky projecting headland boulder cluster partially submerged at shoreline
      const outX = curr[0] / radialLen;
      const outZ = curr[1] / radialLen;
      const clusterN = 2 + (ci % 3);
      for (let r = 0; r < clusterN; r++) {
        const angOff = (r - 1) * 0.45;
        const rx = curr[0] * 1.07 + outX * (0.4 + r * 0.36) - outZ * angOff * 0.9;
        const rz = curr[1] * 1.07 + outZ * (0.4 + r * 0.36) + outX * angOff * 0.9;
        const boulder = new THREE.Mesh(rockGeo, rockMat);
        const s = 0.72 + ((ci + r * 3) % 5) * 0.22;
        boulder.position.set(rx, waterY - 0.08 + s * 0.14, rz);
        boulder.scale.set(s * 1.25, s * 0.65, s * 1.05);
        boulder.rotation.set(r * 0.4, (ci * 0.7 + r) % Math.PI, r * 0.3);
        boulder.castShadow = true;
        boulder.receiveShadow = true;
        boulder.add(new THREE.LineSegments(rockEdge, edgeMat));
        scene.add(boulder);
      }
    } else if (convexity < -0.22 && coveJettyCount < 2 && ci % 6 === 0) {
      // Small weathered timber cove pier extending cleanly into calm sheltered sandy bay
      coveJettyCount++;
      const outX = curr[0] / radialLen;
      const outZ = curr[1] / radialLen;
      const yaw = Math.atan2(outX, outZ);
      const jettyLen = 2.6;
      const jx = curr[0] * 1.04 + outX * (jettyLen * 0.42);
      const jz = curr[1] * 1.04 + outZ * (jettyLen * 0.42);
      const deckY = waterY + 0.32;
      const deck = addEdgeMesh(
        scene,
        new THREE.BoxGeometry(0.85, 0.09, jettyLen),
        jx,
        deckY,
        jz,
        timberMat,
        edgeMat,
        track,
        28
      );
      deck.rotation.y = yaw;
      for (const along of [-0.85, 0.1, 1.05]) {
        for (const side of [-0.34, 0.34]) {
          const px = jx + Math.sin(yaw) * along + Math.cos(yaw) * side;
          const pz = jz + Math.cos(yaw) * along - Math.sin(yaw) * side;
          addEdgeMesh(scene, new THREE.CylinderGeometry(0.05, 0.06, 0.95, 6), px, waterY - 0.1, pz, timberMat, edgeMat, track, 40, undefined, true);
        }
      }
    }
  }

  // 3. Roads: Curved Stone-Paved Boulevards with Stone Curb Borders (zero modern dashes)
  const avenueEdgeVerts: number[] = [];
  for (const av of plan.avenues) {
    const pts = av.curvePoints && av.curvePoints.length >= 2 ? av.curvePoints : [av.start, av.end];
    for (let si = 0; si < pts.length - 1; si++) {
      const a = pts[si];
      const b = pts[si + 1];
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const len = Math.hypot(dx, dz);
      if (len < 0.05) continue;
      const mx = (a[0] + b[0]) * 0.5;
      const mz = (a[1] + b[1]) * 0.5;
      const roadY = elevAt(mx, mz) + 0.022;
      const plane = track(new THREE.PlaneGeometry(len + 0.14, av.width));
      plane.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(plane, roadMat);
      mesh.position.set(mx, roadY, mz);
      mesh.rotation.y = -Math.atan2(dz, dx);
      mesh.receiveShadow = true;
      scene.add(mesh);

      const nx = (-dz / len) * (av.width * 0.5);
      const nz = (dx / len) * (av.width * 0.5);
      for (const side of [-1, 1]) {
        avenueEdgeVerts.push(
          a[0] + nx * side,
          roadY + 0.008,
          a[1] + nz * side,
          b[0] + nx * side,
          roadY + 0.008,
          b[1] + nz * side
        );
      }
    }
  }
  addLineLoopSegments(scene, avenueEdgeVerts, avenueLineMat, track);

  // 4. Zone 1: Main Temple Precinct on Raised Sacred Acropolis Terrace
  const [pcx, pcz] = plan.precinct.center;
  const acroY = elevAt(pcx, pcz);
  const hp = plan.precinct.halfSize;
  const prakaraPts: number[] = [];
  const pillarGeo = track(new THREE.BoxGeometry(0.14, 0.64, 0.14));
  const prakaraPillarMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  for (let side = 0; side < 4; side++) {
    const isZ = side < 2;
    const sign = side % 2 === 0 ? 1 : -1;
    const fixed = (isZ ? pcz : pcx) + sign * hp;
    const startC = isZ ? pcx - hp : pcz - hp;
    const endC = isZ ? pcx + hp : pcz + hp;
    const midC = (startC + endC) * 0.5;
    const gap = 1.3;
    const halfSeg = (endC - startC) * 0.5 - gap;

    // Carved Prakara boundary wall plinth + overhead stone cloister beam along both gateway flanks
    for (const flank of [-1, 1]) {
      const segCenter = midC + flank * (gap + halfSeg * 0.5);
      addEdgeMesh(
        scene,
        new THREE.BoxGeometry(isZ ? halfSeg : 0.24, 0.28, isZ ? 0.24 : halfSeg),
        isZ ? segCenter : fixed,
        acroY + 0.14,
        isZ ? fixed : segCenter,
        honeyStoneMat,
        edgeMat,
        track,
        28
      );
      addEdgeMesh(
        scene,
        new THREE.BoxGeometry(isZ ? halfSeg : 0.34, 0.12, isZ ? 0.34 : halfSeg),
        isZ ? segCenter : fixed,
        acroY + 0.72,
        isZ ? fixed : segCenter,
        ivoryStoneMat,
        edgeMat,
        track,
        28
      );
    }

    const steps = 10;
    for (let i = 0; i <= steps; i++) {
      const coord = startC + (i / steps) * (endC - startC);
      if (Math.abs(coord - midC) < gap) continue;
      dummy.position.set(isZ ? coord : fixed, acroY + 0.44, isZ ? fixed : coord);
      dummy.scale.set(1, 1, 1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      prakaraPillarMatrices.push(dummy.matrix.clone());
    }
  }
  if (prakaraPillarMatrices.length > 0) {
    const pInst = new THREE.InstancedMesh(pillarGeo, parapetMat, prakaraPillarMatrices.length);
    pInst.castShadow = true;
    pInst.receiveShadow = true;
    prakaraPillarMatrices.forEach((mat4, idx) => pInst.setMatrixAt(idx, mat4));
    scene.add(pInst);
  }
  void prakaraPts;

  for (const tor of plan.precinct.toranas) {
    scene.add(buildToranaGateway(tor.x, tor.z, tor.rotationY, dwarkaMats, track, elevAt(tor.x, tor.z)));
  }

  // Four Open-Pillared Royal Garden Baradari Pavilions & Lawns framing Krishna's Central Palace
  for (const cs of plan.precinct.cornerShrines) {
    const cy = elevAt(cs.x, cs.z);
    addEdgeMesh(scene, new THREE.BoxGeometry(cs.size + 0.2, 0.06, cs.size + 0.2), cs.x, cy + 0.03, cs.z, treeAltMat, edgeMat, track, 45, undefined, true);
    addEdgeMesh(scene, new THREE.BoxGeometry(cs.size * 0.92, 0.14, cs.size * 0.92), cs.x, cy + 0.09, cs.z, ivoryStoneMat, edgeMat, track, 26);
    const colH = cs.height * 0.46;
    for (const sx of [-0.3, 0.3]) {
      for (const sz of [-0.3, 0.3]) {
        addEdgeMesh(scene, new THREE.CylinderGeometry(0.038, 0.044, colH, 6), cs.x + sx, cy + 0.16 + colH * 0.5, cs.z + sz, timberMat, edgeMat, track, 40, undefined, true);
      }
    }
    const roofBaseY = cy + 0.16 + colH;
    addEdgeMesh(scene, new THREE.BoxGeometry(cs.size * 0.98, 0.08, cs.size * 0.98), cs.x, roofBaseY + 0.04, cs.z, ivoryStoneMat, edgeMat, track, 26);
    addEdgeMesh(scene, new THREE.BoxGeometry(cs.size * 0.78, 0.16, cs.size * 0.78), cs.x, roofBaseY + 0.16, cs.z, roofMat, edgeMat, track, 26);
    addEdgeMesh(scene, new THREE.SphereGeometry(0.065, 8, 6), cs.x, roofBaseY + 0.28, cs.z, goldMat, edgeMat, track, 45, undefined, true);
  }

  // Carved Garden Tulsi Vrindavan Planter along South-East Courtyard Garden Path
  addEdgeMesh(scene, new THREE.CylinderGeometry(0.32, 0.38, 0.28, 8), pcx + hp * 0.72, acroY + 0.14, pcz + hp * 0.42, ivoryStoneMat, edgeMat, track, 28);
  addEdgeMesh(scene, new THREE.BoxGeometry(0.26, 0.26, 0.26), pcx + hp * 0.72, acroY + 0.4, pcz + hp * 0.42, roofMat, edgeMat, track, 28);
  addEdgeMesh(scene, new THREE.IcosahedronGeometry(0.18, 0), pcx + hp * 0.72, acroY + 0.62, pcz + hp * 0.42, treeCanopyMat, edgeMat, track, 45, undefined, true);

  // Circular Chakra Plaza (16 gold-inlaid petal spokes) in front of main stairs
  const [plx, plz] = plan.precinct.plazaPos;
  const plazaY = elevAt(plx, plz);
  const pr = plan.precinct.plazaRadius;
  const plazaDisc = new THREE.Mesh(track(new THREE.CylinderGeometry(pr, pr, 0.05, 32)), parapetMat);
  plazaDisc.position.set(plx, plazaY + 0.028, plz);
  plazaDisc.receiveShadow = true;
  plazaDisc.add(new THREE.LineSegments(track(new THREE.EdgesGeometry(plazaDisc.geometry, 26)), edgeMat));
  scene.add(plazaDisc);

  const chakraPts: number[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const aL = a - 0.08;
    const aR = a + 0.08;
    const rIn = pr * 0.24;
    const rOut = pr * 0.88;
    const rTip = pr * 0.98;
    const cy = plazaY + 0.058;
    chakraPts.push(
      plx + Math.cos(a) * rIn, cy, plz + Math.sin(a) * rIn,
      plx + Math.cos(a) * rOut, cy, plz + Math.sin(a) * rOut,
      plx + Math.cos(aL) * rOut, cy, plz + Math.sin(aL) * rOut,
      plx + Math.cos(a) * rTip, cy, plz + Math.sin(a) * rTip,
      plx + Math.cos(a) * rTip, cy, plz + Math.sin(a) * rTip,
      plx + Math.cos(aR) * rOut, cy, plz + Math.sin(aR) * rOut
    );
  }
  const goldLineMat = track(new THREE.LineBasicMaterial({ color: palette.gold, transparent: true, opacity: 0.72 }));
  addLineLoopSegments(scene, chakraPts, goldLineMat, track);

  // Broad ceremonial stone steps connecting Chakra Plaza forward to Main Sea Gate avenue
  const plazaDx = plan.harbour.gatePos[0] - plx;
  const plazaDz = plan.harbour.gatePos[1] - plz;
  const plazaDirLen = Math.max(0.01, Math.hypot(plazaDx, plazaDz));
  const fdx = plazaDx / plazaDirLen;
  const fdz = plazaDz / plazaDirLen;
  const stepRot = -Math.atan2(fdz, fdx);
  for (let st = 0; st < 3; st++) {
    const dist = pr + 0.45 + st * 0.26;
    const stepMesh = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.14, 1.9)), parapetMat);
    stepMesh.position.set(plx + fdx * dist, Math.max(0.07, acroY - st * 0.13), plz + fdz * dist);
    stepMesh.rotation.y = stepRot;
    stepMesh.castShadow = true;
    stepMesh.receiveShadow = true;
    scene.add(stepMesh);
  }

  // 5. Zone 4: Working Harbour Quay (stone deck + aged timber pilings + cargo rooted below waterY), Breakwater & Stepped Ghats
  const hb = plan.harbour;
  const quayH = Math.max(2.2, -waterY + 0.68);
  const quayGeo = track(new THREE.BoxGeometry(hb.quayLength, quayH, hb.quayWidth));
  const quayMesh = new THREE.Mesh(quayGeo, parapetMat);
  quayMesh.position.set(hb.quayCenter[0], 0.08 - quayH * 0.5, hb.quayCenter[1]);
  quayMesh.rotation.y = -hb.quayAngle;
  quayMesh.castShadow = true;
  quayMesh.receiveShadow = true;
  quayMesh.add(new THREE.LineSegments(track(new THREE.EdgesGeometry(quayGeo, 26)), edgeMat));
  scene.add(quayMesh);

  // Timber dock bollards & cargo clusters along the quay deck
  const ux = Math.cos(hb.quayAngle);
  const uz = Math.sin(hb.quayAngle);
  const vx = -uz;
  const vz = ux;
  const pileCount = Math.max(4, Math.floor(hb.quayLength / 1.8));
  for (let p = 0; p < pileCount; p++) {
    const along = ((p + 0.5) / pileCount - 0.5) * (hb.quayLength * 0.88);
    for (const side of [-1, 1]) {
      const px = hb.quayCenter[0] + ux * along + vx * side * (hb.quayWidth * 0.44);
      const pz = hb.quayCenter[1] + uz * along + vz * side * (hb.quayWidth * 0.44);
      addEdgeMesh(scene, new THREE.CylinderGeometry(0.07, 0.08, 0.42, 6), px, 0.24, pz, timberMat, edgeMat, track, 40, undefined, true);
    }
    if (p % 2 === 1) {
      const cx = hb.quayCenter[0] + ux * along + vx * (hb.quayWidth * 0.16);
      const cz = hb.quayCenter[1] + uz * along + vz * (hb.quayWidth * 0.16);
      addEdgeMesh(scene, new THREE.BoxGeometry(0.28, 0.22, 0.26), cx, 0.19, cz, timberMat, edgeMat, track, 28);
      addEdgeMesh(scene, new THREE.BoxGeometry(0.2, 0.16, 0.2), cx + 0.22, 0.16, cz + 0.12, roofMat, edgeMat, track, 28);
    }
  }

  // Wooden pier extending cleanly from stone quay into harbour anchorage on timber pilings rooted below waterY
  const pierLen = Math.max(3.6, hb.quayLength * 0.34);
  const pierSideX = hb.quayCenter[0] + ux * (hb.quayLength * 0.18) - vx * (hb.quayWidth * 0.5 + pierLen * 0.5);
  const pierSideZ = hb.quayCenter[1] + uz * (hb.quayLength * 0.18) - vz * (hb.quayWidth * 0.5 + pierLen * 0.5);
  const pierDeck = addEdgeMesh(
    scene,
    new THREE.BoxGeometry(1.15, 0.12, pierLen),
    pierSideX,
    0.02,
    pierSideZ,
    timberMat,
    edgeMat,
    track,
    28
  );
  pierDeck.rotation.y = -hb.quayAngle;
  const pilingH = Math.max(1.8, -waterY + 0.65);
  for (let pk = 0; pk < 3; pk++) {
    const f = ((pk + 0.5) / 3 - 0.5) * pierLen * 0.85;
    for (const ps of [-0.45, 0.45]) {
      const ppx = pierSideX - vx * f + ux * ps;
      const ppz = pierSideZ - vz * f + uz * ps;
      addEdgeMesh(scene, new THREE.CylinderGeometry(0.06, 0.08, pilingH, 6), ppx, -pilingH * 0.5 + 0.05, ppz, timberMat, edgeMat, track, 40, undefined, true);
    }
  }

  for (let i = 0; i < hb.breakwaterPoints.length - 1; i++) {
    const a = hb.breakwaterPoints[i];
    const b = hb.breakwaterPoints[i + 1];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const bwH = Math.max(1.85, -waterY + 0.48);
    const bwGeo = track(new THREE.BoxGeometry(len + 0.5, bwH, 1.35));
    const bwMesh = new THREE.Mesh(bwGeo, plainMat);
    bwMesh.position.set((a[0] + b[0]) * 0.5, 0.12 - bwH * 0.5, (a[1] + b[1]) * 0.5);
    bwMesh.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    bwMesh.castShadow = true;
    bwMesh.receiveShadow = true;
    bwMesh.add(new THREE.LineSegments(track(new THREE.EdgesGeometry(bwGeo, 26)), edgeMat));
    scene.add(bwMesh);
  }
  buildCoastalGhats(scene, hb.ghats, waterY, dwarkaMats, track);

  // 6. Zone 5: Massive Battered Sandstone Fortifications, Walkways & Pillared Bastion Chhatris
  const wallH = 1.24;
  const wallThick = 0.52;
  const wp = plan.wallPolygon;
  for (let i = 0; i < wp.length; i++) {
    const a = wp[i];
    const b = wp[(i + 1) % wp.length];
    const mx = (a[0] + b[0]) * 0.5;
    const mz = (a[1] + b[1]) * 0.5;
    if (plan.gates.some((g) => Math.hypot(mx - g.x, mz - g.z) < 2.2)) continue;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const rot = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    // Stepped battered masonry foundation course + main sandstone curtain wall
    const baseWall = addEdgeMesh(scene, new THREE.BoxGeometry(len, 0.32, wallThick + 0.24), mx, 0.16, mz, honeyStoneMat, edgeMat, track, 26);
    baseWall.rotation.y = rot;

    const wGeo = track(new THREE.BoxGeometry(len, wallH, wallThick));
    const wMesh = new THREE.Mesh(wGeo, plainMat);
    wMesh.position.set(mx, 0.24 + wallH * 0.5, mz);
    wMesh.rotation.y = rot;
    wMesh.castShadow = true;
    wMesh.receiveShadow = true;
    wMesh.add(new THREE.LineSegments(track(new THREE.EdgesGeometry(wGeo, 26)), edgeMat));
    scene.add(wMesh);

    const topWallY = 0.24 + wallH;
    const copingMesh = addEdgeMesh(
      scene,
      new THREE.BoxGeometry(len, 0.12, wallThick + 0.12),
      mx,
      topWallY + 0.06,
      mz,
      ivoryStoneMat,
      edgeMat,
      track,
      28
    );
    copingMesh.rotation.y = rot;
    const notchCount = Math.max(2, Math.floor(len / 1.35));
    for (let n = 0; n < notchCount; n++) {
      const t = (n + 0.5) / notchCount - 0.5;
      const nx = mx + Math.cos(-rot) * (t * len);
      const nz = mz + Math.sin(-rot) * (t * len);
      const notch = addEdgeMesh(scene, new THREE.BoxGeometry(0.46, 0.26, wallThick + 0.08), nx, topWallY + 0.2, nz, parapetMat, edgeMat, track, 28);
      notch.rotation.y = rot;
    }
  }
  for (let bi = 0; bi < plan.bastions.length; bi++) {
    const bast = plan.bastions[bi];
    const by = bast.y ?? 0;
    const bh = bast.height + 0.32;
    addEdgeMesh(scene, new THREE.CylinderGeometry(bast.radius * 1.18, bast.radius * 1.28, 0.32, 8), bast.x, by + 0.16, bast.z, ivoryStoneMat, edgeMat, track, 30);
    addEdgeMesh(scene, new THREE.CylinderGeometry(bast.radius, bast.radius * 1.14, bh, 8), bast.x, by + 0.28 + bh * 0.5, bast.z, honeyStoneMat, edgeMat, track, 30);
    addEdgeMesh(scene, new THREE.CylinderGeometry(bast.radius * 1.1, bast.radius * 1.06, 0.16, 8), bast.x, by + 0.28 + bh + 0.08, bast.z, ivoryStoneMat, edgeMat, track, 28);
    // Pillared guard chhatri pavilion on every alternate corner bastion
    if (bi % 2 === 0) {
      const capY = by + 0.28 + bh + 0.16;
      const dome = new THREE.ConeGeometry(bast.radius * 0.72, 0.36, 8);
      addEdgeMesh(scene, dome, bast.x, capY + 0.34, bast.z, roofMat, edgeMat, track, 36, undefined, true);
      addEdgeMesh(scene, new THREE.CylinderGeometry(0.03, 0.035, 0.28, 5), bast.x + bast.radius * 0.42, capY + 0.14, bast.z, timberMat, edgeMat, track, 40, undefined, true);
      addEdgeMesh(scene, new THREE.CylinderGeometry(0.03, 0.035, 0.28, 5), bast.x - bast.radius * 0.42, capY + 0.14, bast.z, timberMat, edgeMat, track, 40, undefined, true);
      addEdgeMesh(scene, new THREE.SphereGeometry(0.055, 6, 5), bast.x, capY + 0.54, bast.z, goldMat, edgeMat, track, 45, undefined, true);
    }
  }

  // Non-repo Dvara gates on remaining cardinal/secondary axes
  const flags: FlagRef[] = [];
  for (const g of plan.gates) {
    const hasLandmarkGate = plan.buildings.some(
      (b) => b.archetype === 'dvara-gate' && Math.hypot(b.x - g.x, b.z - g.z) < 1.5
    );
    if (hasLandmarkGate) continue;
    const dummyGateSpec: DwarkaBuildingSpec = {
      id: g.id,
      archetype: 'dvara-gate',
      variant: g.variant,
      zone: 5,
      x: g.x,
      y: g.y ?? 0,
      z: g.z,
      rotationY: g.rotationY,
      width: g.isSecondary ? 2.4 : 2.9,
      depth: 1.5,
      height: g.isSecondary ? 1.9 : 2.3,
      storeys: 2,
      isLandmark: false,
      landmarkRank: null,
      landmarkRole: 'Dvara Gate',
      repoId: null,
      repoName: null,
      accent: null,
      connectedNodeId: `node-${g.id}`,
    };
    const res = buildDvaraGate(dummyGateSpec, dwarkaMats, track, cityModel.owner.login, isDark, g.isSeaGate);
    res.group.position.set(g.x, g.y ?? 0, g.z);
    res.group.rotation.y = g.rotationY;
    scene.add(res.group);
    flags.push(...res.flags);
  }

  // 7. Landmarks, Monuments & Instanced Courtyard Houses
  const buildingGroups: AnimatedRefs['buildingGroups'] = new Map();
  const courtyardHouses: DwarkaBuildingSpec[] = [];
  let beaconFlame: THREE.Mesh | null = null;
  let spireTipWorld: [number, number, number] = [pcx, 12.0 + acroY, pcz];

  const buildingSpecMap = new Map<string, DwarkaBuildingSpec>();
  plan.buildings.forEach((b) => buildingSpecMap.set(b.id, b));

  for (const cb of cityModel.buildings) {
    const spec = buildingSpecMap.get(cb.buildingId);
    if (!spec) continue;

    if (
      !cb.isOccupied &&
      (spec.archetype === 'courtyard-house-a' ||
        spec.archetype === 'courtyard-house-b' ||
        spec.archetype === 'courtyard-house-c')
    ) {
      courtyardHouses.push(spec);
      if (cb.isReservedSlot) {
        const grp = new THREE.Group();
        grp.position.set(spec.x, spec.y, spec.z);
        grp.rotation.y = spec.rotationY;
        const ringGeo = track(new THREE.RingGeometry(spec.width * 0.56, spec.width * 0.66, 4));
        ringGeo.rotateX(-Math.PI / 2);
        ringGeo.rotateY(Math.PI / 4);
        const ringMat = track(
          new THREE.MeshBasicMaterial({
            color: palette.gold,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0,
          })
        );
        const ringMesh = new THREE.Mesh(ringGeo, ringMat);
        ringMesh.position.y = 0.04;
        grp.add(ringMesh);
        const hitMesh = new THREE.Mesh(
          track(new THREE.BoxGeometry(spec.width * 1.05, spec.height + 0.4, spec.depth * 1.05)),
          track(new THREE.MeshBasicMaterial({ visible: false }))
        );
        hitMesh.position.y = (spec.height + 0.4) * 0.5;
        hitMesh.userData = { buildingId: cb.buildingId };
        grp.add(hitMesh);
        scene.add(grp);
        buildingGroups.set(cb.buildingId, {
          building: cb,
          group: grp,
          hitMesh,
          ringMesh,
          pinSprite: null,
          hoverMaterials: [],
          colorMix: 0,
          basePinY: spec.height + 0.7,
          anchorY: spec.height + 0.45,
        });
      }
      continue;
    }

    const res = buildLandmarkOrMonument(spec, dwarkaMats, track, {
      ownerLabel: cityModel.owner.login,
      isDark,
    });
    res.group.position.set(spec.x, spec.y, spec.z);
    res.group.rotation.y = spec.rotationY;
    scene.add(res.group);
    flags.push(...res.flags);
    if (res.flameMesh) beaconFlame = res.flameMesh;
    if (spec.archetype === 'royal-palace' && res.spireTipLocalY) {
      spireTipWorld = [spec.x, res.spireTipLocalY + spec.y, spec.z];
    }

    const ringR = Math.max(spec.width, spec.depth) * 0.6;
    const ringGeo = track(new THREE.RingGeometry(ringR, ringR + 0.14, 32));
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = track(
      new THREE.MeshBasicMaterial({
        color: cb.isOccupied ? cb.projectMarker.accent : palette.gold,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: cb.isOccupied ? 0.36 : 0.0,
      })
    );
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.y = 0.03;
    res.group.add(ringMesh);

    let pinSprite: THREE.Sprite | null = null;
    const basePinY = res.anchorY + 0.42;
    if (cb.isOccupied) {
      const pinTex = track(
        createPinSpriteTexture(cb.projectMarker.techIcon, cb.projectMarker.accent, false)
      );
      const pinMat = track(
        new THREE.SpriteMaterial({
          map: pinTex,
          transparent: true,
          opacity: 0.96,
          depthTest: false,
        })
      );
      pinSprite = new THREE.Sprite(pinMat);
      pinSprite.position.set(0, basePinY, 0);
      pinSprite.scale.set(0.58, 0.58, 1);
      pinSprite.renderOrder = 15;
      pinSprite.userData = { buildingId: cb.buildingId };
      res.group.add(pinSprite);
    }

    const hitH = Math.max(1.4, res.anchorY + 0.85);
    const hitMesh = new THREE.Mesh(
      track(new THREE.BoxGeometry(Math.max(1.4, spec.width * 1.08), hitH, Math.max(1.4, spec.depth * 1.08))),
      track(new THREE.MeshBasicMaterial({ visible: false }))
    );
    hitMesh.position.y = hitH * 0.5;
    hitMesh.userData = { buildingId: cb.buildingId };
    res.group.add(hitMesh);

    buildingGroups.set(cb.buildingId, {
      building: cb,
      group: res.group,
      hitMesh,
      ringMesh,
      pinSprite,
      hoverMaterials: res.hoverMaterials,
      colorMix: 0,
      basePinY,
      anchorY: res.anchorY,
    });
  }

  buildInstancedCourtyardHouses(scene, courtyardHouses, dwarkaMats, track);
  buildDwarkaProps(scene, plan.props, dwarkaMats, track);

  // Soft garden turf beds under sacred groves & lotus plazas so greenery grounds naturally
  if (plan.trees.length > 0) {
    const turfGeo = track(new THREE.CircleGeometry(1.15, 16));
    turfGeo.rotateX(-Math.PI / 2);
    const turfMat = track(
      new THREE.MeshLambertMaterial({
        color: palette.park,
        transparent: true,
        opacity: 0.72,
      })
    );
    const groveGreens = plan.trees.filter((t) => t.kind !== 'coconut-palm');
    if (groveGreens.length > 0) {
      const turfInst = new THREE.InstancedMesh(turfGeo, turfMat, groveGreens.length);
      turfInst.receiveShadow = true;
      const tDummy = new THREE.Object3D();
      groveGreens.forEach((tr, idx) => {
        tDummy.position.set(tr.x, (tr.y ?? 0) + 0.008, tr.z);
        tDummy.scale.setScalar(tr.scale * (tr.kind === 'banyan' ? 1.45 : 0.92));
        tDummy.rotation.set(0, 0, 0);
        tDummy.updateMatrix();
        turfInst.setMatrixAt(idx, tDummy.matrix);
      });
      scene.add(turfInst);
    }
  }

  // 8. Sacred Groves & Trees
  const treeFoliageGroup = buildDwarkaNature(
    scene,
    plan.trees,
    {
      canopyMat: treeCanopyMat,
      altMat: treeAltMat,
      trunkMat: treeTrunkMat,
      edgeMat,
      contactShadowMat,
    },
    track
  );

  // 9. Ancient Sailing & Moored Ships
  const shipAgents = buildDwarkaShips(scene, plan.ships, waterY, dwarkaMats, track);
  for (const sa of shipAgents) flags.push(...sa.flags);

  // 10. Divine Layer (halo, rays, twinkling/aarti lamps, fluttering flags, flickering flame)
  const divineRefs = buildDwarkaDivineLayer(
    scene,
    spireTipWorld,
    plan.lampPositions,
    flags,
    beaconFlame,
    isDark,
    track
  );

  // 11. Ambient Ancient Life (chariots, cows, elephants, peacocks seated on terrain)
  const { agents: ambientAgents } = buildDwarkaAmbientLife(
    scene,
    plan.ambientItems,
    dwarkaMats,
    track,
    elevAt
  );

  return {
    waterY,
    seaRefs,
    shipAgents,
    divineRefs,
    ambientAgents,
    treeFoliageGroup,
    buildingGroups,
    islandMesh,
    islandUnderMat1,
    islandUnderMat2,
    beachMat,
    acroMat,
    shadowMesh,
    shadowMat,
    shadowTexLight,
    shadowTexDark,
    outerRingLine,
    roadMat,
    plainMat,
    honeyStoneMat,
    ivoryStoneMat,
    recessStoneMat,
    shikharaMat,
    courtyardFloorMat,
    sanctumGlowMat,
    warmWindowMat,
    templeLight,
    palaceLight,
    roofMat,
    parapetMat,
    timberMat,
    goldMat,
    clothMat,
    saffronMat,
    contactShadowMat,
    treeCanopyMat,
    treeAltMat,
    treeTrunkMat,
    shoreEdgeMat,
    edgeMat,
    avenueLineMat,
    accentLightMat,
    pillarTexMat,
    jaliTexMat,
    roofTileMat,
    textures,
    disposables,
  };
}
