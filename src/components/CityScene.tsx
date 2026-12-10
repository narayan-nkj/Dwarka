import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { updateCityAtmosphere } from '../city/atmosphere';
import { updateFestiveDressing } from '../city/festive';
import { updateHarbourLife } from '../city/harbourLife';
import { updateDwarkaAmbientLife } from '../dwarka/ambient';
import { triggerDivineFocusPulse, updateDwarkaDivineLayer } from '../dwarka/divine';
import { getElevationAt } from '../dwarka/plan';
import { updateDwarkaSea } from '../dwarka/sea';
import { updateDwarkaShips } from '../dwarka/ships';
import { triggerLoaderExit } from '../loader/exit';
import { loaderProgress } from '../loader/progress';
import { updatePalaceAnimation } from '../palace/animation';
import { createProceduralEnvMap } from '../palace/materials';
import { createPalaceTourController, PALACE_LABEL_ANCHORS } from '../palace/tour';
import { buildIsometricCity, getPalette, type AnimatedRefs } from '../scene/cityBuilder';
import { usePortfolio } from '../state/PortfolioContext';
import { CityFallbackSvg } from './CityFallbackSvg';

const DEFAULT_AZIMUTH = Math.PI / 4; // True 45deg isometric azimuth
const DEFAULT_POLAR = Math.atan2(1, Math.SQRT2); // ~35.264deg true isometric elevation
const CAM_SPHERE_RADIUS = 200;
const BASE_FRUSTUM_HALF = 12.0;

interface IslandAutoFit {
  target: THREE.Vector3;
  zoom: number;
  minZoom: number;
  maxZoom: number;
}

/**
 * Computes orthographic camera target & zoom so the entire Dwarka island, quay,
 * coastal cove shoreline, and central Royal Palace stay framed cleanly across mobile, tablet & desktop.
 */
function computeIslandAutoFit(
  perimeter: Array<[number, number]>,
  width: number,
  height: number,
  slabScale = 1.0,
  palaceHeight = 8.2
): IslandAutoFit {
  const aspect = Math.max(0.4, width / Math.max(1, height));
  const frustumHalf = aspect < 1 ? BASE_FRUSTUM_HALF / Math.max(0.32, aspect) : BASE_FRUSTUM_HALF;

  const horiz = Math.cos(DEFAULT_POLAR);
  const vert = Math.sin(DEFAULT_POLAR);
  const fwd = new THREE.Vector3(
    -Math.cos(DEFAULT_AZIMUTH) * horiz,
    -vert,
    -Math.sin(DEFAULT_AZIMUTH) * horiz
  ).normalize();
  const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(right, fwd).normalize();

  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;

  const samplePoint = new THREE.Vector3();
  for (const [px, pz] of perimeter) {
    const bx = px * 1.12;
    const bz = pz * 1.12;
    for (const py of [-2.35 * slabScale, 2.2]) {
      samplePoint.set(bx, py, bz);
      const u = samplePoint.dot(right);
      const v = samplePoint.dot(up);
      if (u < minU) minU = u;
      if (u > maxU) maxU = u;
      if (v < minV) minV = v;
      if (v > maxV) maxV = v;
    }
  }

  // Account for central Royal Palace crown & roof pavilion clearance
  const towerSample = new THREE.Vector3(0, Math.max(8.0, palaceHeight + 1.5), 0);
  const topV = towerSample.dot(up);
  if (topV > maxV) maxV = topV;

  const spanU = Math.max(12, maxU - minU);
  const spanV = Math.max(12, maxV - minV);
  const midU = (minU + maxU) * 0.5;
  const midV = (minV + maxV) * 0.5;

  const sGround = Math.abs(fwd.y) > 1e-5 ? -(up.y * midV) / fwd.y : 0;
  const target = new THREE.Vector3()
    .addScaledVector(right, midU)
    .addScaledVector(up, midV)
    .addScaledVector(fwd, sGround);

  const visibleWorldW = 2 * frustumHalf * aspect;
  const visibleWorldH = 2 * frustumHalf;
  const widthFill = aspect < 0.85 ? 0.91 : 0.88;
  const heightFill = aspect < 0.85 ? 0.78 : 0.84;
  const zoomForWidth = (visibleWorldW * widthFill) / spanU;
  const zoomForHeight = (visibleWorldH * heightFill) / spanV;
  const fitZoom = THREE.MathUtils.clamp(Math.min(zoomForWidth, zoomForHeight), 0.14, 1.4);

  return {
    target,
    zoom: fitZoom,
    minZoom: fitZoom * 0.65,
    maxZoom: fitZoom * 11.5,
  };
}

function normalizeWheelAxis(delta: number, deltaMode: number): number {
  let val = delta;
  if (deltaMode === 1) val *= 28;
  else if (deltaMode === 2) val *= 320;
  return THREE.MathUtils.clamp(val, -110, 110);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export const CityScene: React.FC = () => {
  const {
    viewMode,
    resolvedTheme,
    cityModel,
    activeBuildingId,
    selectedBuildingId,
    districtFilter,
    motionPaused,
    prefersReducedMotion,
    recenterNonce,
    cameraPreset,
    presetNonce,
    zoomStepFactor,
    zoomStepNonce,
    lowPowerMode,
    webglUnavailable,
    setWebglUnavailable,
    setActiveBuildingId,
    selectBuilding,
    updateSelectedAnchor,
    focusRequestId,
    focusRequestNonce,
  } = usePortfolio();

  const containerRef = useRef<HTMLDivElement>(null);
  const [inPalaceView, setInPalaceView] = useState(false);
  const palaceLabelElsRef = useRef<Record<string, HTMLButtonElement | null>>({});
  const tourCtrlRef = useRef(createPalaceTourController());
  const dollyRef = useRef<{ active: boolean; elapsed: number; baseZoom: number }>({
    active: false,
    elapsed: 0,
    baseZoom: 1,
  });
  const stateRef = useRef({
    viewMode,
    cameraPreset,
    resolvedTheme,
    activeBuildingId,
    selectedBuildingId,
    districtFilter,
    motionPaused,
    prefersReducedMotion,
    inPalaceView,
  });
  stateRef.current = {
    viewMode,
    cameraPreset,
    resolvedTheme,
    activeBuildingId,
    selectedBuildingId,
    districtFilter,
    motionPaused,
    prefersReducedMotion,
    inPalaceView,
  };

  const maxTempleH = Math.max(
    10.5,
    ...cityModel.buildings.map((b) => b.buildingHeight)
  );
  const initialFit = computeIslandAutoFit(
    cityModel.islandPerimeter,
    1440,
    900,
    cityModel.islandSlabScale,
    maxTempleH
  );

  const cameraCtrlRef = useRef<{
    target: THREE.Vector3;
    desiredTarget: THREE.Vector3;
    fitTarget: THREE.Vector3;
    zoom: number;
    desiredZoom: number;
    fitZoom: number;
    minZoom: number;
    maxZoom: number;
    azimuth: number;
    desiredAzimuth: number;
    polar: number;
    desiredPolar: number;
    velocity: THREE.Vector2;
    zoomVelocity: number;
    lastZoomAnchor: { x: number; y: number };
    camera: THREE.OrthographicCamera | null;
    renderer: THREE.WebGLRenderer | null;
    refs: AnimatedRefs | null;
    hemiLight: THREE.HemisphereLight | null;
    dirLight: THREE.DirectionalLight | null;
    rimLight: THREE.DirectionalLight | null;
  }>({
    target: initialFit.target.clone(),
    desiredTarget: initialFit.target.clone(),
    fitTarget: initialFit.target.clone(),
    zoom: initialFit.zoom,
    desiredZoom: initialFit.zoom,
    fitZoom: initialFit.zoom,
    minZoom: initialFit.minZoom,
    maxZoom: initialFit.maxZoom,
    azimuth: DEFAULT_AZIMUTH,
    desiredAzimuth: DEFAULT_AZIMUTH,
    polar: DEFAULT_POLAR,
    desiredPolar: DEFAULT_POLAR,
    velocity: new THREE.Vector2(0, 0),
    zoomVelocity: 0,
    lastZoomAnchor: { x: 0, y: 0 },
    camera: null,
    renderer: null,
    refs: null,
    hemiLight: null,
    dirLight: null,
    rimLight: null,
  });

  const lastPresetNonceRef = useRef(0);

  useEffect(() => {
    if (recenterNonce === 0) return;
    tourCtrlRef.current.cancel();
    setInPalaceView(false);
    const ctrl = cameraCtrlRef.current;
    ctrl.desiredTarget.copy(ctrl.fitTarget);
    ctrl.desiredZoom = ctrl.fitZoom;
    ctrl.desiredAzimuth = DEFAULT_AZIMUTH;
    ctrl.desiredPolar = DEFAULT_POLAR;
    ctrl.velocity.set(0, 0);
    if (stateRef.current.prefersReducedMotion) {
      ctrl.target.copy(ctrl.fitTarget);
      ctrl.zoom = ctrl.fitZoom;
      ctrl.azimuth = DEFAULT_AZIMUTH;
      ctrl.polar = DEFAULT_POLAR;
    }
  }, [recenterNonce]);

  useEffect(() => {
    if (presetNonce === 0 || presetNonce === lastPresetNonceRef.current) return;
    lastPresetNonceRef.current = presetNonce;
    const ctrl = cameraCtrlRef.current;
    ctrl.velocity.set(0, 0);
    if (cameraPreset === 'island') {
      tourCtrlRef.current.cancel();
      setInPalaceView(false);
      ctrl.desiredTarget.copy(ctrl.fitTarget);
      ctrl.desiredZoom = ctrl.fitZoom;
      ctrl.desiredAzimuth = DEFAULT_AZIMUTH;
      ctrl.desiredPolar = DEFAULT_POLAR;
    } else if (cameraPreset === 'district') {
      tourCtrlRef.current.cancel();
      setInPalaceView(false);
      ctrl.desiredTarget.set(0, 0.5, 0);
      ctrl.desiredZoom = THREE.MathUtils.clamp(ctrl.fitZoom * 2.25, ctrl.minZoom, ctrl.maxZoom);
      ctrl.desiredAzimuth = DEFAULT_AZIMUTH;
      ctrl.desiredPolar = DEFAULT_POLAR;
    } else if (cameraPreset === 'palace') {
      setInPalaceView(true);
      const [pcx, pcz] = cityModel.dwarkaPlan.precinct.center;
      const jumpToFinalPalace = () => {
        ctrl.desiredTarget.set(pcx, 4.8, pcz - 0.6);
        ctrl.desiredZoom = THREE.MathUtils.clamp(ctrl.fitZoom * 2.45, ctrl.minZoom, ctrl.maxZoom);
        ctrl.desiredAzimuth = Math.PI * 0.28;
        ctrl.desiredPolar = 0.48;
      };
      tourCtrlRef.current.start(stateRef.current.prefersReducedMotion, jumpToFinalPalace);
    } else {
      tourCtrlRef.current.cancel();
      setInPalaceView(false);
      ctrl.desiredTarget.set(0, 1.0, 0);
      ctrl.desiredZoom = THREE.MathUtils.clamp(ctrl.fitZoom * 4.4, ctrl.minZoom, ctrl.maxZoom);
      ctrl.desiredAzimuth = DEFAULT_AZIMUTH;
      ctrl.desiredPolar = DEFAULT_POLAR;
    }
    if (stateRef.current.prefersReducedMotion) {
      ctrl.target.copy(ctrl.desiredTarget);
      ctrl.zoom = ctrl.desiredZoom;
      ctrl.azimuth = ctrl.desiredAzimuth;
      ctrl.polar = ctrl.desiredPolar;
    }
  }, [cameraPreset, presetNonce, cityModel.dwarkaPlan]);

  useEffect(() => {
    if (zoomStepNonce === 0) return;
    const ctrl = cameraCtrlRef.current;
    ctrl.desiredZoom = THREE.MathUtils.clamp(
      ctrl.desiredZoom * zoomStepFactor,
      ctrl.minZoom,
      ctrl.maxZoom
    );
    if (stateRef.current.prefersReducedMotion) {
      ctrl.zoom = ctrl.desiredZoom;
    }
  }, [zoomStepFactor, zoomStepNonce]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === 'INPUT' ||
        stateRef.current.viewMode === 'profile'
      ) {
        return;
      }
      const ctrl = cameraCtrlRef.current;
      if (e.key === 'r' || e.key === 'R') {
        tourCtrlRef.current.cancel();
        setInPalaceView(false);
        ctrl.desiredTarget.copy(ctrl.fitTarget);
        ctrl.desiredZoom = ctrl.fitZoom;
        ctrl.desiredAzimuth = DEFAULT_AZIMUTH;
        ctrl.desiredPolar = DEFAULT_POLAR;
        ctrl.velocity.set(0, 0);
      } else if (e.key === '=' || e.key === '+') {
        tourCtrlRef.current.cancel();
        ctrl.desiredZoom = THREE.MathUtils.clamp(ctrl.desiredZoom * 1.25, ctrl.minZoom, ctrl.maxZoom);
      } else if (e.key === '-' || e.key === '_') {
        tourCtrlRef.current.cancel();
        ctrl.desiredZoom = THREE.MathUtils.clamp(ctrl.desiredZoom * 0.8, ctrl.minZoom, ctrl.maxZoom);
      } else if (e.key === '1') {
        tourCtrlRef.current.cancel();
        setInPalaceView(false);
        ctrl.desiredTarget.copy(ctrl.fitTarget);
        ctrl.desiredZoom = ctrl.fitZoom;
      } else if (e.key === '2') {
        tourCtrlRef.current.cancel();
        setInPalaceView(false);
        ctrl.desiredTarget.set(0, 0.5, 0);
        ctrl.desiredZoom = THREE.MathUtils.clamp(ctrl.fitZoom * 2.25, ctrl.minZoom, ctrl.maxZoom);
      } else if (e.key === '3') {
        tourCtrlRef.current.cancel();
        setInPalaceView(false);
        ctrl.desiredTarget.set(0, 1.0, 0);
        ctrl.desiredZoom = THREE.MathUtils.clamp(ctrl.fitZoom * 4.4, ctrl.minZoom, ctrl.maxZoom);
      } else if (e.key === '4' || e.key === 'p' || e.key === 'P' || e.key === 't' || e.key === 'T') {
        setInPalaceView(true);
        const [pcx, pcz] = cityModel.dwarkaPlan.precinct.center;
        const jumpPalace = () => {
          ctrl.desiredTarget.set(pcx, 4.8, pcz - 0.6);
          ctrl.desiredZoom = THREE.MathUtils.clamp(ctrl.fitZoom * 2.45, ctrl.minZoom, ctrl.maxZoom);
          ctrl.desiredAzimuth = Math.PI * 0.28;
          ctrl.desiredPolar = 0.48;
        };
        tourCtrlRef.current.start(stateRef.current.prefersReducedMotion, jumpPalace);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cityModel.dwarkaPlan]);

  useEffect(() => {
    if (focusRequestNonce === 0 || !focusRequestId) return;
    const bldg = cityModel.buildings.find((b) => b.buildingId === focusRequestId);
    if (!bldg) return;
    const ctrl = cameraCtrlRef.current;
    ctrl.desiredTarget.set(
      bldg.position[0],
      Math.min(2.2, bldg.buildingHeight * 0.35),
      bldg.position[2]
    );
    ctrl.desiredZoom = THREE.MathUtils.clamp(
      Math.max(ctrl.desiredZoom, ctrl.fitZoom * 4.2),
      ctrl.minZoom,
      ctrl.maxZoom
    );
    if (ctrl.refs) {
      triggerDivineFocusPulse(
        ctrl.refs.divineRefs,
        bldg.position[0],
        bldg.position[2],
        performance.now() / 1000
      );
    }
    if (stateRef.current.prefersReducedMotion) {
      ctrl.target.copy(ctrl.desiredTarget);
      ctrl.zoom = ctrl.desiredZoom;
    }
  }, [cityModel, focusRequestId, focusRequestNonce]);

  useEffect(() => {
    const ctrl = cameraCtrlRef.current;
    const refs = ctrl.refs;
    const renderer = ctrl.renderer;
    if (!refs || !renderer) return;

    const palette = getPalette(resolvedTheme);
    const isDark = resolvedTheme === 'dark';

    renderer.setClearColor(palette.bg, 1);
    (refs.islandMesh.material as THREE.MeshLambertMaterial).color.setHex(palette.island);
    refs.islandUnderMat1.color.setHex(palette.islandStratum1);
    refs.islandUnderMat2.color.setHex(isDark ? 0x386670 : palette.beach);
    refs.beachMat.color.setHex(palette.beach);
    refs.acroMat.color.setHex(palette.acropolis);
    refs.seaRefs.oceanMat.uniforms.uDark.value = isDark ? 1.0 : 0.0;
    refs.seaRefs.waveCrestsMat.color.setHex(palette.shoreHighlight);
    for (const rr of refs.seaRefs.rippleRings) {
      rr.mat.color.setHex(palette.shoreHighlight);
    }
    refs.shadowMat.map = isDark ? refs.shadowTexDark : refs.shadowTexLight;
    refs.shadowMat.needsUpdate = true;
    (refs.outerRingLine.material as THREE.LineBasicMaterial).color.setHex(palette.shoreHighlight);
    (refs.outerRingLine.material as THREE.LineBasicMaterial).opacity = isDark ? 0.24 : 0.36;

    refs.roadMat.map = isDark ? refs.textures.roadDark : refs.textures.roadLight;
    refs.roadMat.needsUpdate = true;
    refs.plainMat.map = isDark ? refs.textures.sandstoneDark : refs.textures.sandstoneLight;
    refs.plainMat.needsUpdate = true;
    refs.ivoryStoneMat.map = isDark ? refs.textures.ivoryDark : refs.textures.ivoryLight;
    refs.ivoryStoneMat.needsUpdate = true;
    refs.shikharaMat.map = isDark ? refs.textures.shikharaDark : refs.textures.shikharaLight;
    refs.shikharaMat.needsUpdate = true;
    refs.courtyardFloorMat.map = isDark ? refs.textures.floorDark : refs.textures.floorLight;
    refs.courtyardFloorMat.needsUpdate = true;
    refs.honeyStoneMat.color.setHex(palette.honeyStone);
    refs.recessStoneMat.color.setHex(palette.recessStone);
    refs.parapetMat.color.setHex(palette.parapet);
    refs.timberMat.color.setHex(palette.timber);
    refs.roofMat.color.setHex(palette.roof);
    refs.goldMat.color.setHex(palette.gold);
    refs.goldMat.emissiveIntensity = isDark ? 0.42 : 0.08;
    refs.warmWindowMat.color.setHex(isDark ? 0xffba5c : 0x3b2819);
    refs.warmWindowMat.emissiveIntensity = isDark ? 0.92 : 0.06;
    refs.templeLight.intensity = isDark ? 92 : 0;
    refs.palaceLight.intensity = isDark ? 56 : 0;
    refs.clothMat.color.setHex(palette.cloth);
    refs.saffronMat.color.setHex(palette.saffron);
    refs.contactShadowMat.opacity = isDark ? 0.45 : 0.72;
    refs.treeCanopyMat.color.setHex(palette.treeCanopy);
    refs.treeAltMat.color.setHex(palette.treeAlt);
    refs.treeTrunkMat.color.setHex(palette.treeTrunk);
    refs.shoreEdgeMat.color.setHex(palette.shoreHighlight);
    refs.shoreEdgeMat.opacity = isDark ? 0.34 : 0.45;
    refs.edgeMat.color.setHex(palette.ink);
    refs.edgeMat.opacity = isDark ? 0.24 : 0.2;
    refs.avenueLineMat.color.setHex(palette.roadStripe);
    refs.avenueLineMat.opacity = isDark ? 0.38 : 0.44;
    refs.accentLightMat.color.setHex(palette.lampGlow);

    refs.pillarTexMat.map = isDark ? refs.textures.pillarDark : refs.textures.pillarLight;
    refs.pillarTexMat.needsUpdate = true;
    refs.jaliTexMat.map = isDark ? refs.textures.jaliDark : refs.textures.jaliLight;
    refs.jaliTexMat.needsUpdate = true;
    refs.roofTileMat.map = isDark ? refs.textures.roofTileDark : refs.textures.roofTileLight;
    refs.roofTileMat.needsUpdate = true;

    refs.buildingGroups.forEach((bm) => {
      bm.hoverMaterials.forEach((hm) => {
        if (hm.texRole === 'pillar') {
          hm.mat.map = isDark ? refs.textures.pillarDark : refs.textures.pillarLight;
          hm.mat.needsUpdate = true;
        } else if (hm.texRole === 'jali') {
          hm.mat.map = isDark ? refs.textures.jaliDark : refs.textures.jaliLight;
          hm.mat.needsUpdate = true;
        } else if (hm.texRole === 'roofTile') {
          hm.mat.map = isDark ? refs.textures.roofTileDark : refs.textures.roofTileLight;
          hm.mat.needsUpdate = true;
        } else if (hm.texRole === 'shikhara') {
          hm.mat.map = isDark ? refs.textures.shikharaDark : refs.textures.shikharaLight;
          hm.mat.needsUpdate = true;
        }
      });
    });

    const divineHex = isDark ? 0xffe6a3 : 0xfff5d4;
    for (const hr of refs.divineRefs.haloRings) {
      hr.mat.color.setHex(divineHex);
    }
    refs.divineRefs.raysMat.color.setHex(divineHex);
    refs.divineRefs.focusRingMat.color.setHex(divineHex);
    if (refs.divineRefs.lampInst) {
      (refs.divineRefs.lampInst.material as THREE.MeshBasicMaterial).color.setHex(
        isDark ? 0xffcb74 : 0xffe4a0
      );
    }

    if (refs.wallNicheLamps) {
      refs.wallNicheLamps.visible = isDark;
    }
    updateFestiveDressing(refs.festive, isDark);
    if (refs.palaceMats) {
      const nextEnv = createProceduralEnvMap(renderer, isDark);
      const oldEnv = refs.palaceMats.envMap;
      if (nextEnv) {
        refs.palaceMats.envMap = nextEnv;
        refs.palaceMats.gold.envMap = nextEnv;
        refs.palaceMats.ivoryMarble.envMap = nextEnv;
        refs.palaceMats.deepMaroon.envMap = nextEnv;
        refs.palaceMats.gold.needsUpdate = true;
        refs.palaceMats.ivoryMarble.needsUpdate = true;
        refs.palaceMats.deepMaroon.needsUpdate = true;
        if (oldEnv) oldEnv.dispose();
      }
    }

    if (ctrl.hemiLight && ctrl.dirLight) {
      ctrl.hemiLight.color.setHex(isDark ? 0x5c88c4 : 0xfff3d6);
      ctrl.hemiLight.groundColor.setHex(isDark ? 0x56412b : 0x7a6850);
      ctrl.hemiLight.intensity = isDark ? 1.48 : 1.05;
      ctrl.dirLight.color.setHex(isDark ? 0xc2d8fa : 0xffe2ad);
      ctrl.dirLight.intensity = isDark ? 1.24 : 1.88;
      if (ctrl.rimLight) {
        ctrl.rimLight.color.setHex(isDark ? 0x4b7bb0 : 0x8fd6e0);
        ctrl.rimLight.intensity = isDark ? 0.56 : 0.44;
      }
      renderer.toneMappingExposure = isDark ? 1.12 : 1.04;
    }
    if (!renderer.shadowMap.autoUpdate) {
      renderer.shadowMap.needsUpdate = true;
    }
  }, [resolvedTheme, cityModel]);

  useEffect(() => {
    if (lowPowerMode || webglUnavailable) return;
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const isMobileTouch =
      (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches) ||
      Math.min(container.clientWidth, container.clientHeight) < 768;
    const dpr = Math.min(window.devicePixelRatio || 1, isMobileTouch ? 1.25 : 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const isInitialDark = stateRef.current.resolvedTheme === 'dark';
    renderer.toneMappingExposure = isInitialDark ? 1.12 : 1.04;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = isMobileTouch ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    if (isMobileTouch) {
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = true;
    }
    renderer.domElement.className = 'scene-canvas';
    renderer.domElement.setAttribute('aria-hidden', 'true');
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const initialPalette = getPalette(stateRef.current.resolvedTheme);
    renderer.setClearColor(initialPalette.bg, 1);

    const aspect = Math.max(0.4, container.clientWidth / Math.max(1, container.clientHeight));
    const frustumHalf = aspect < 1 ? BASE_FRUSTUM_HALF / Math.max(0.32, aspect) : BASE_FRUSTUM_HALF;
    const camera = new THREE.OrthographicCamera(
      -frustumHalf * aspect,
      frustumHalf * aspect,
      frustumHalf,
      -frustumHalf,
      -260,
      700
    );

    const templeH = Math.max(8.0, ...cityModel.buildings.map((b) => b.buildingHeight));
    const mountFit = computeIslandAutoFit(
      cityModel.islandPerimeter,
      container.clientWidth,
      container.clientHeight,
      cityModel.islandSlabScale,
      templeH
    );
    const ctrl = cameraCtrlRef.current;
    ctrl.fitTarget.copy(mountFit.target);
    ctrl.fitZoom = mountFit.zoom;
    ctrl.minZoom = mountFit.minZoom;
    ctrl.maxZoom = mountFit.maxZoom;
    ctrl.target.copy(mountFit.target);
    ctrl.desiredTarget.copy(mountFit.target);
    ctrl.zoom = mountFit.zoom;
    ctrl.desiredZoom = mountFit.zoom;

    const placeCamera = (target: THREE.Vector3, azimuth: number, polar: number) => {
      const horiz = Math.cos(polar) * CAM_SPHERE_RADIUS;
      const vert = Math.sin(polar) * CAM_SPHERE_RADIUS;
      camera.position.set(
        target.x + Math.cos(azimuth) * horiz,
        Math.max(2.5, target.y + vert),
        target.z + Math.sin(azimuth) * horiz
      );
      camera.lookAt(target);
    };
    placeCamera(ctrl.target, ctrl.azimuth, ctrl.polar);

    const hemi = new THREE.HemisphereLight(
      isInitialDark ? 0x5c88c4 : 0xfff3d6,
      isInitialDark ? 0x56412b : 0x7a6850,
      isInitialDark ? 1.48 : 1.05
    );
    scene.add(hemi);
    const dir = new THREE.DirectionalLight(
      isInitialDark ? 0xc2d8fa : 0xffe2ad,
      isInitialDark ? 1.24 : 1.88
    );
    dir.position.set(56, 62, 42);
    dir.castShadow = true;
    const shadowRes = isMobileTouch ? 768 : 2048;
    dir.shadow.mapSize.set(shadowRes, shadowRes);
    const bounds = cityModel.islandBounds;
    const shadowSpanX = Math.max(48, bounds.width * 0.64);
    const shadowSpanZ = Math.max(38, bounds.depth * 0.72);
    dir.shadow.camera.near = 4;
    dir.shadow.camera.far = Math.max(210, shadowSpanX * 3.0);
    dir.shadow.camera.left = -shadowSpanX;
    dir.shadow.camera.right = shadowSpanX;
    dir.shadow.camera.top = shadowSpanZ;
    dir.shadow.camera.bottom = -shadowSpanZ;
    dir.shadow.bias = -0.0005;
    scene.add(dir);

    const rim = new THREE.DirectionalLight(
      isInitialDark ? 0x355c82 : 0x8fd6e0,
      isInitialDark ? 0.42 : 0.44
    );
    rim.position.set(-48, 34, -44);
    scene.add(rim);

    const refs = buildIsometricCity(scene, cityModel, stateRef.current.resolvedTheme, renderer);
    loaderProgress.setStage('assets', 1);
    loaderProgress.setStage('generation', 1);
    renderer.compile(scene, camera);
    loaderProgress.setStage('gpuCompile', 1);

    ctrl.camera = camera;
    ctrl.renderer = renderer;
    ctrl.refs = refs;
    ctrl.hemiLight = hemi;
    ctrl.dirLight = dir;
    ctrl.rimLight = rim;

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const hitMeshes: THREE.Object3D[] = [];
    refs.buildingGroups.forEach((bm) => {
      hitMeshes.push(bm.hitMesh);
      if (bm.pinSprite) hitMeshes.push(bm.pinSprite);
    });

    let currentAspect = aspect;
    let currentFrustumHalf = frustumHalf;
    const initialRect = renderer.domElement.getBoundingClientRect();
    const cachedRect = {
      left: initialRect.left,
      top: initialRect.top,
      width: Math.max(1, initialRect.width || container.clientWidth),
      height: Math.max(1, initialRect.height || container.clientHeight),
    };

    const scratchProj = new THREE.Vector3();
    const projectWorldToScreen = (worldPos: THREE.Vector3) => {
      scratchProj.copy(worldPos).project(camera);
      return {
        x: cachedRect.left + ((scratchProj.x + 1) / 2) * cachedRect.width,
        y: cachedRect.top + ((-scratchProj.y + 1) / 2) * cachedRect.height,
      };
    };

    const pickBuildingAt = (clientX: number, clientY: number): string | null => {
      pointerNdc.x = ((clientX - cachedRect.left) / cachedRect.width) * 2 - 1;
      pointerNdc.y = -((clientY - cachedRect.top) / cachedRect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(hitMeshes, false);
      if (hits.length === 0) return null;
      return (hits[0].object.userData?.buildingId as string) ?? null;
    };

    const camRight = new THREE.Vector3();
    const camGroundForward = new THREE.Vector3();
    const camForwardVec = new THREE.Vector3();
    const camRightVec = new THREE.Vector3();
    const camUpVec = new THREE.Vector3();
    const yAxis = new THREE.Vector3(0, 1, 0);
    const updateBasis = () => {
      camera.getWorldDirection(camForwardVec);
      camRightVec.crossVectors(camForwardVec, yAxis).normalize();
      camUpVec.crossVectors(camRightVec, camForwardVec).normalize();
      camGroundForward.copy(camForwardVec);
      camGroundForward.y = 0;
      camGroundForward.normalize();
      camRight.copy(camRightVec);
    };
    updateBasis();

    const activePointers = new Map<number, { x: number; y: number }>();
    let dragStart = { x: 0, y: 0 };
    let lastPan = { x: 0, y: 0 };
    let movedDistance = 0;
    let lastPinchDist = 0;
    let lastPinchMid = { x: 0, y: 0 };
    let lastTouchTs = performance.now();

    const maxPanX = Math.max(36, bounds.width * 0.56);
    const maxPanZ = Math.max(26, bounds.depth * 0.62);
    const clampTarget = (v: THREE.Vector3) => {
      v.x = THREE.MathUtils.clamp(v.x, -maxPanX, maxPanX);
      v.y = THREE.MathUtils.clamp(v.y, -2.0, 4.5);
      v.z = THREE.MathUtils.clamp(v.z, -maxPanZ, maxPanZ);
    };

    const panByPixels = (dx: number, dy: number) => {
      updateBasis();
      const frustumH = (currentFrustumHalf * 2) / ctrl.desiredZoom;
      const worldPerPx = frustumH / cachedRect.height;
      ctrl.desiredTarget.addScaledVector(camRight, -dx * worldPerPx);
      ctrl.desiredTarget.addScaledVector(camGroundForward, dy * worldPerPx * 1.35);
      clampTarget(ctrl.desiredTarget);
    };

    const zoomOriginScratch = new THREE.Vector3();
    const zoomAnchorHit = new THREE.Vector3();
    const zoomDeltaVec = new THREE.Vector3();

    const applyZoomAtClientPoint = (nextZoomRaw: number, clientX: number, clientY: number) => {
      const oldZoom = ctrl.desiredZoom;
      const nextZoom = THREE.MathUtils.clamp(nextZoomRaw, ctrl.minZoom, ctrl.maxZoom);
      if (Math.abs(nextZoom - oldZoom) < 1e-5) return;

      // Exact zero-allocation orthographic ground anchor (avoids raycaster & layout reflow per pointermove)
      if (Math.abs(camForwardVec.y) > 1e-4) {
        updateBasis();
        const ndcX = ((clientX - cachedRect.left) / cachedRect.width) * 2 - 1;
        const ndcY = -((clientY - cachedRect.top) / cachedRect.height) * 2 + 1;
        const halfH = currentFrustumHalf / Math.max(0.05, oldZoom);
        const halfW = halfH * currentAspect;
        zoomOriginScratch
          .copy(camera.position)
          .addScaledVector(camRightVec, ndcX * halfW)
          .addScaledVector(camUpVec, ndcY * halfH);
        const t = (0.5 - zoomOriginScratch.y) / camForwardVec.y;
        zoomAnchorHit.copy(zoomOriginScratch).addScaledVector(camForwardVec, t);
        const zoomRatio = 1 - oldZoom / nextZoom;
        zoomDeltaVec.copy(zoomAnchorHit).sub(ctrl.desiredTarget);
        ctrl.desiredTarget.addScaledVector(zoomDeltaVec, zoomRatio);
        clampTarget(ctrl.desiredTarget);
      }
      ctrl.desiredZoom = nextZoom;
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();
    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1 && e.button !== 2) return;
      tourCtrlRef.current.cancel();
      const freshRect = renderer.domElement.getBoundingClientRect();
      if (freshRect.width > 0 && freshRect.height > 0) {
        cachedRect.left = freshRect.left;
        cachedRect.top = freshRect.top;
        cachedRect.width = freshRect.width;
        cachedRect.height = freshRect.height;
      }
      try {
        renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // Synthetic events without active browser pointer id
      }
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      lastTouchTs = performance.now();
      ctrl.zoomVelocity = 0;
      if (activePointers.size === 1) {
        dragStart = { x: e.clientX, y: e.clientY };
        lastPan = { x: e.clientX, y: e.clientY };
        movedDistance = 0;
        ctrl.velocity.set(0, 0);
        renderer.domElement.classList.add('is-dragging');
      } else if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        lastPinchDist = Math.max(8, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
        lastPinchMid = { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 };
        ctrl.velocity.set(0, 0);
      }
    };

    const anchorScratch = new THREE.Vector3();
    const onPointerMove = (e: PointerEvent) => {
      if (activePointers.has(e.pointerId)) {
        const coalesced = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : null;
        const latest = coalesced && coalesced.length > 0 ? coalesced[coalesced.length - 1] : e;
        activePointers.set(e.pointerId, { x: latest.clientX, y: latest.clientY });
        const nowTs = performance.now();
        const dtMove = Math.max(0.004, Math.min(0.05, (nowTs - lastTouchTs) / 1000));
        lastTouchTs = nowTs;
        const frameScale = 0.016 / dtMove;

        if (activePointers.size === 1) {
          const dx = latest.clientX - lastPan.x;
          const dy = latest.clientY - lastPan.y;
          movedDistance = Math.max(
            movedDistance,
            Math.hypot(latest.clientX - dragStart.x, latest.clientY - dragStart.y)
          );
          lastPan = { x: latest.clientX, y: latest.clientY };
          panByPixels(dx, dy);
          if (!stateRef.current.prefersReducedMotion) {
            const vx = THREE.MathUtils.clamp(dx * frameScale * 0.34, -28, 28);
            const vy = THREE.MathUtils.clamp(dy * frameScale * 0.34, -28, 28);
            ctrl.velocity.set(
              THREE.MathUtils.lerp(ctrl.velocity.x, vx, 0.55),
              THREE.MathUtils.lerp(ctrl.velocity.y, vy, 0.55)
            );
          }
        } else if (activePointers.size === 2) {
          const pts = Array.from(activePointers.values());
          const dist = Math.max(8, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
          const midX = (pts[0].x + pts[1].x) * 0.5;
          const midY = (pts[0].y + pts[1].y) * 0.5;
          const midDx = midX - lastPinchMid.x;
          const midDy = midY - lastPinchMid.y;
          if (Math.abs(midDx) > 0.05 || Math.abs(midDy) > 0.05) {
            panByPixels(midDx, midDy);
          }
          if (lastPinchDist > 4) {
            const scale = THREE.MathUtils.clamp(dist / lastPinchDist, 0.72, 1.38);
            applyZoomAtClientPoint(ctrl.desiredZoom * scale, midX, midY);
            if (!stateRef.current.prefersReducedMotion) {
              const logRate = THREE.MathUtils.clamp(Math.log(scale) / dtMove, -2.4, 2.4);
              ctrl.zoomVelocity = THREE.MathUtils.lerp(ctrl.zoomVelocity, logRate, 0.5);
              ctrl.lastZoomAnchor = { x: midX, y: midY };
            }
          }
          lastPinchDist = dist;
          lastPinchMid = { x: midX, y: midY };
          movedDistance = 999;
        }
        return;
      }

      if (e.pointerType === 'mouse') {
        const hitId = pickBuildingAt(e.clientX, e.clientY);
        renderer.domElement.classList.toggle('is-hovering-landmark', Boolean(hitId));
        if (hitId) {
          if (hitId !== stateRef.current.activeBuildingId) {
            setActiveBuildingId(hitId, false);
          }
          if (!stateRef.current.selectedBuildingId) {
            const bm = refs.buildingGroups.get(hitId);
            if (bm) {
              anchorScratch.copy(bm.group.position).add(new THREE.Vector3(0, bm.anchorY + 0.55, 0));
              updateSelectedAnchor(projectWorldToScreen(anchorScratch));
            }
          }
        } else if (stateRef.current.activeBuildingId) {
          setActiveBuildingId(null, false);
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const wasLeftClick = activePointers.size === 1 && e.button === 0;
      activePointers.delete(e.pointerId);
      lastPinchDist = 0;
      if (activePointers.size === 1) {
        // Smooth handoff when lifting one finger from a 2-finger pinch (prevents screen jump)
        const rem = activePointers.values().next().value;
        if (rem) {
          lastPan = { x: rem.x, y: rem.y };
        }
        movedDistance = 999;
      }
      if (activePointers.size === 0) {
        renderer.domElement.classList.remove('is-dragging');
      }

      if (wasLeftClick && movedDistance < 6) {
        const hitId = pickBuildingAt(e.clientX, e.clientY);
        if (hitId) {
          const bm = refs.buildingGroups.get(hitId);
          if (bm?.building.isOccupied && bm.building.repo?.htmlUrl) {
            window.open(bm.building.repo.htmlUrl, '_blank', 'noopener,noreferrer');
          }
          if (bm) {
            anchorScratch.copy(bm.group.position).add(new THREE.Vector3(0, bm.anchorY + 0.55, 0));
            selectBuilding(hitId, projectWorldToScreen(anchorScratch));
          } else {
            selectBuilding(hitId, { x: e.clientX, y: e.clientY });
          }
        } else if (stateRef.current.selectedBuildingId) {
          selectBuilding(null);
        }
      }
    };

    let isWebKitGestureActive = false;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      tourCtrlRef.current.cancel();
      if (isWebKitGestureActive) return;
      const dy = normalizeWheelAxis(e.deltaY, e.deltaMode);
      if (dy === 0) return;
      const sens = e.ctrlKey ? 0.0088 : 0.0024;
      applyZoomAtClientPoint(ctrl.desiredZoom * Math.exp(-dy * sens), e.clientX, e.clientY);
    };

    type WebKitGestureEvent = Event & { scale?: number; clientX?: number; clientY?: number };
    let gestureBaseZoom = ctrl.desiredZoom;
    const onGestureStart = (e: Event) => {
      e.preventDefault();
      isWebKitGestureActive = true;
      gestureBaseZoom = ctrl.desiredZoom;
    };
    const onGestureChange = (e: Event) => {
      e.preventDefault();
      const ge = e as WebKitGestureEvent;
      const scale = ge.scale ?? 1;
      applyZoomAtClientPoint(
        gestureBaseZoom * Math.pow(scale, 1.06),
        ge.clientX ?? cachedRect.left + cachedRect.width * 0.5,
        ge.clientY ?? cachedRect.top + cachedRect.height * 0.5
      );
    };
    const onGestureEnd = (e: Event) => {
      e.preventDefault();
      isWebKitGestureActive = false;
    };

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      const a = w / h;
      const fh = a < 1 ? BASE_FRUSTUM_HALF / Math.max(0.32, a) : BASE_FRUSTUM_HALF;
      currentAspect = a;
      currentFrustumHalf = fh;
      camera.left = -fh * a;
      camera.right = fh * a;
      camera.top = fh;
      camera.bottom = -fh;
      camera.updateProjectionMatrix();
      const mobileNow =
        (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches) ||
        Math.min(w, h) < 768;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobileNow ? 1.25 : 2));
      renderer.setSize(w, h);
      const freshRect = renderer.domElement.getBoundingClientRect();
      cachedRect.left = freshRect.left;
      cachedRect.top = freshRect.top;
      cachedRect.width = Math.max(1, freshRect.width || w);
      cachedRect.height = Math.max(1, freshRect.height || h);

      const resizedFit = computeIslandAutoFit(
        cityModel.islandPerimeter,
        w,
        h,
        cityModel.islandSlabScale,
        templeH
      );
      const prevFitZoom = Math.max(0.05, ctrl.fitZoom);
      const ratio = ctrl.desiredZoom / prevFitZoom;
      ctrl.fitTarget.copy(resizedFit.target);
      ctrl.fitZoom = resizedFit.zoom;
      ctrl.minZoom = resizedFit.minZoom;
      ctrl.maxZoom = resizedFit.maxZoom;
      ctrl.desiredZoom = THREE.MathUtils.clamp(
        resizedFit.zoom * ratio,
        ctrl.minZoom,
        ctrl.maxZoom
      );
      if (stateRef.current.prefersReducedMotion) {
        ctrl.zoom = ctrl.desiredZoom;
      }
    };

    let tabHidden = typeof document !== 'undefined' ? document.hidden : false;
    const onVisibilityChange = () => {
      tabHidden = document.hidden;
      if (!tabHidden) prevTs = performance.now();
    };

    const dom = renderer.domElement;
    dom.addEventListener('contextmenu', onContextMenu);
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });
    dom.addEventListener('gesturestart', onGestureStart, { passive: false });
    dom.addEventListener('gesturechange', onGestureChange, { passive: false });
    dom.addEventListener('gestureend', onGestureEnd, { passive: false });
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibilityChange);

    let rafId = 0;
    let simTime = 0;
    let focusDimMix = 0;
    let shadowTimer = 0;
    let ambientStrideAccum = 0;
    let renderedFrames = 0;
    let exitTriggered = false;
    let prevTs = performance.now();
    let lastFocusApplied = true;
    let lastThemeAppliedDark: boolean | null = null;

    const scratchAccent = new THREE.Color();
    const scratchMonoWhite = new THREE.Color(0xffffff);
    const scratchMonoBase = new THREE.Color();
    const scratchTarget = new THREE.Color();
    const scratchEmissive = new THREE.Color();
    const scratchBlack = new THREE.Color(0x000000);
    const scratchMuted = new THREE.Color();
    const frameAnchor = new THREE.Vector3();
    const tourTarget = new THREE.Vector3();
    const tourCamOffset = new THREE.Vector3();
    const palaceCenterVec = new THREE.Vector3(...refs.palacePosition);
    const labelWorldVec = new THREE.Vector3();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (tabHidden) return;

      const dt = Math.min(0.05, (now - prevTs) / 1000);
      prevTs = now;

      const {
        motionPaused: paused,
        prefersReducedMotion: reduced,
        activeBuildingId: hoveredId,
        selectedBuildingId: pinnedId,
        districtFilter: distFilter,
        viewMode: mode,
        cameraPreset: preset,
        inPalaceView: palaceOverlayVisible,
      } = stateRef.current;

      if (mode === 'profile') return;
      if (renderedFrames >= 2 && window.__dwarkaLoader?.isHeld?.()) return;

      const tourSample = tourCtrlRef.current.sample(
        dt,
        palaceCenterVec,
        refs.palaceRotationY,
        tourTarget,
        tourCamOffset
      );
      if (tourSample) {
        ctrl.target.copy(tourTarget);
        ctrl.desiredTarget.copy(tourTarget);
        ctrl.zoom = THREE.MathUtils.clamp(ctrl.fitZoom * tourSample.zoom, ctrl.minZoom, ctrl.maxZoom);
        ctrl.desiredZoom = ctrl.zoom;
        ctrl.desiredAzimuth = Math.atan2(tourCamOffset.z, tourCamOffset.x);
        const horLen = Math.max(0.1, Math.hypot(tourCamOffset.x, tourCamOffset.z));
        ctrl.desiredPolar = Math.atan2(tourCamOffset.y, horLen);
        ctrl.azimuth = ctrl.desiredAzimuth;
        ctrl.polar = ctrl.desiredPolar;
      } else {
        if (!reduced && activePointers.size === 0) {
          if (ctrl.velocity.lengthSq() > 0.0001) {
            panByPixels(ctrl.velocity.x * (dt / 0.016), ctrl.velocity.y * (dt / 0.016));
            ctrl.velocity.multiplyScalar(Math.exp(-7.2 * dt));
          }
          if (Math.abs(ctrl.zoomVelocity) > 0.003) {
            const zFactor = Math.exp(ctrl.zoomVelocity * dt);
            applyZoomAtClientPoint(ctrl.desiredZoom * zFactor, ctrl.lastZoomAnchor.x, ctrl.lastZoomAnchor.y);
            ctrl.zoomVelocity *= Math.exp(-8.5 * dt);
          } else {
            ctrl.zoomVelocity = 0;
          }
        }

        // Tighter tracking during active touch pinch/pan so zoom feels immediate & butter-smooth,
        // relaxing to liquid-smooth damping on release.
        const dampRate = activePointers.size > 0 ? 26.0 : 10.8;
        const dampAlpha = reduced ? 1 : 1 - Math.exp(-dampRate * dt);
        ctrl.target.lerp(ctrl.desiredTarget, dampAlpha);
        if (dollyRef.current.active && !reduced) {
          dollyRef.current.elapsed += dt;
          const u = Math.min(1, dollyRef.current.elapsed / 1.8);
          const easeOut = 1 - Math.pow(1 - u, 3);
          ctrl.zoom = THREE.MathUtils.lerp(dollyRef.current.baseZoom * 1.136, ctrl.desiredZoom, easeOut);
          if (u >= 1) dollyRef.current.active = false;
        } else {
          ctrl.zoom = THREE.MathUtils.lerp(ctrl.zoom, ctrl.desiredZoom, dampAlpha);
        }
        ctrl.azimuth = THREE.MathUtils.lerp(ctrl.azimuth, ctrl.desiredAzimuth, dampAlpha);
        ctrl.polar = THREE.MathUtils.lerp(ctrl.polar, ctrl.desiredPolar, dampAlpha);
      }

      placeCamera(ctrl.target, ctrl.azimuth, ctrl.polar);
      if (Math.abs(camera.zoom - ctrl.zoom) > 1e-5) {
        camera.zoom = ctrl.zoom;
        camera.updateProjectionMatrix();
      }

      const relZoomNow = ctrl.zoom / Math.max(0.05, ctrl.fitZoom);
      // Switch Palace LOD cleanly by relative zoom with hysteresis (Always near LOD in Palace mode)
      const activeLod = refs.palaceLOD
        ? refs.palaceLOD.selectLodForZoom(relZoomNow, palaceOverlayVisible || preset === 'palace')
        : 0;

      const relZoom = ctrl.zoom / Math.max(0.05, ctrl.fitZoom);
      const anchorId = pinnedId ?? hoveredId;
      if (anchorId) {
        const bm = refs.buildingGroups.get(anchorId);
        if (bm) {
          frameAnchor.set(bm.group.position.x, bm.group.position.y + bm.anchorY + 0.55, bm.group.position.z);
          updateSelectedAnchor(projectWorldToScreen(frameAnchor));
        }
      }

      const basePinScale = THREE.MathUtils.clamp(0.76 / Math.pow(Math.max(0.4, relZoom), 0.28), 0.36, 0.92);
      const activePalette = getPalette(stateRef.current.resolvedTheme);
      const isThemeDark = stateRef.current.resolvedTheme === 'dark';
      const hasActiveFocus = Boolean(pinnedId || hoveredId);
      focusDimMix = reduced
        ? hasActiveFocus
          ? 1
          : 0
        : THREE.MathUtils.lerp(focusDimMix, hasActiveFocus ? 1 : 0, Math.min(1, dt * 8));

      const cityDimFactor = 1 - focusDimMix * (isThemeDark ? 0.16 : 0.12);
      const needsFocusOrThemeSync =
        hasActiveFocus ||
        focusDimMix > 0.002 ||
        lastFocusApplied ||
        lastThemeAppliedDark !== isThemeDark;

      if (needsFocusOrThemeSync) {
        lastFocusApplied = hasActiveFocus || focusDimMix > 0.002;
        lastThemeAppliedDark = isThemeDark;
        refs.roadMat.color.setScalar(cityDimFactor);
        refs.plainMat.color.setScalar(cityDimFactor);
        refs.ivoryStoneMat.color.setScalar(cityDimFactor);
        refs.shikharaMat.color.setScalar(cityDimFactor);
        refs.courtyardFloorMat.color.setScalar(cityDimFactor);
        refs.pillarTexMat.color.setScalar(cityDimFactor);
        refs.jaliTexMat.color.setScalar(cityDimFactor);
        refs.roofTileMat.color.setScalar(cityDimFactor);
        refs.honeyStoneMat.color.setHex(activePalette.honeyStone).multiplyScalar(cityDimFactor);
        refs.recessStoneMat.color.setHex(activePalette.recessStone).multiplyScalar(cityDimFactor);
        refs.parapetMat.color.setHex(activePalette.parapet).multiplyScalar(cityDimFactor);
        refs.timberMat.color.setHex(activePalette.timber).multiplyScalar(cityDimFactor);
        refs.roofMat.color.setHex(activePalette.roof).multiplyScalar(cityDimFactor);
      }

      const skipPinAnim = isMobileTouch && activePointers.size > 0;
      refs.buildingGroups.forEach((bm, id) => {
        const isActive = id === pinnedId || id === hoveredId;
        const matchesFilter = distFilter === 'all' || bm.building.district === distFilter;

        if (isActive || Math.abs(bm.group.scale.x - 1.0) > 0.001 || bm.colorMix > 0.002 || needsFocusOrThemeSync) {
          const baseY = bm.building.position[1];
          const targetLift = isActive && bm.building.isOccupied ? baseY + 0.09 : baseY;
          const targetScale = isActive ? 1.024 : 1.0;
          bm.group.position.y = THREE.MathUtils.lerp(bm.group.position.y, targetLift, 0.18);
          const s = THREE.MathUtils.lerp(bm.group.scale.x, targetScale, 0.18);
          bm.group.scale.set(s, s, s);

          const siblingMute = isActive ? 0 : focusDimMix;
          if (bm.building.isOccupied) {
            const targetMix = isActive ? 1 : 0;
            bm.colorMix = reduced
              ? targetMix
              : THREE.MathUtils.lerp(bm.colorMix, targetMix, Math.min(1, dt * 11));
            scratchAccent.set(bm.building.projectMarker.accent);

            for (const hm of bm.hoverMaterials) {
              const hasTexMap = Boolean(hm.mat.map);
              if (hm.kind === 'wall') {
                if (hasTexMap) {
                  scratchMonoBase.copy(scratchMonoWhite);
                  scratchTarget.copy(scratchMonoWhite).lerp(scratchAccent, isThemeDark ? 0.54 : 0.56);
                } else {
                  scratchMonoBase.setHex(activePalette.honeyStone);
                  scratchTarget.copy(scratchMonoBase).lerp(scratchAccent, isThemeDark ? 0.68 : 0.74);
                }
                hm.mat.color.copy(scratchMonoBase).lerp(scratchTarget, bm.colorMix);
                if (siblingMute > 0.01) hm.mat.color.multiplyScalar(1 - siblingMute * 0.18);
                scratchEmissive.copy(scratchAccent).multiplyScalar(isThemeDark ? 0.24 : 0.14);
                hm.mat.emissive.copy(scratchBlack).lerp(scratchEmissive, bm.colorMix);
              } else if (hm.kind === 'trim') {
                scratchMonoBase.copy(hasTexMap ? scratchMonoWhite : scratchMonoBase.setHex(activePalette.parapet));
                scratchTarget.copy(scratchMonoWhite).lerp(scratchAccent, 0.78);
                hm.mat.color.copy(scratchMonoBase).lerp(scratchTarget, bm.colorMix);
                if (siblingMute > 0.01) hm.mat.color.multiplyScalar(1 - siblingMute * 0.18);
                scratchEmissive.copy(scratchAccent).multiplyScalar(isThemeDark ? 0.2 : 0.16);
                hm.mat.emissive.copy(scratchBlack).lerp(scratchEmissive, bm.colorMix);
              } else if (hm.kind === 'roof') {
                scratchMonoBase.setHex(activePalette.roof);
                scratchTarget.copy(scratchAccent).multiplyScalar(0.86);
                hm.mat.color.copy(scratchMonoBase).lerp(scratchTarget, bm.colorMix);
                if (siblingMute > 0.01) hm.mat.color.multiplyScalar(1 - siblingMute * 0.18);
                scratchEmissive.copy(scratchAccent).multiplyScalar(isThemeDark ? 0.18 : 0.14);
                hm.mat.emissive.copy(scratchBlack).lerp(scratchEmissive, bm.colorMix);
              } else {
                scratchMuted.setHex(isThemeDark ? 0x262626 : 0x9ca3af);
                hm.mat.color.copy(scratchAccent).lerp(scratchMuted, siblingMute * 0.45);
                scratchEmissive.copy(scratchAccent).multiplyScalar(isThemeDark ? 0.34 : 0.26);
                hm.mat.emissive.copy(scratchBlack).lerp(scratchEmissive, bm.colorMix);
              }
            }
          }

          const ringMat = bm.ringMesh.material as THREE.MeshBasicMaterial;
          ringMat.opacity = isActive
            ? 0.92
            : bm.building.isOccupied
              ? distFilter !== 'all' && !matchesFilter
                ? 0.12
                : 0.38
              : 0.0;
        }

        if (bm.pinSprite && !skipPinAnim) {
          const siblingMute = isActive ? 0 : focusDimMix;
          const targetPinScale = isActive
            ? basePinScale * 1.32
            : matchesFilter
              ? basePinScale * (1 - siblingMute * 0.12)
              : basePinScale * 0.72;
          bm.pinSprite.scale.x = THREE.MathUtils.lerp(bm.pinSprite.scale.x, targetPinScale, 0.18);
          bm.pinSprite.scale.y = THREE.MathUtils.lerp(bm.pinSprite.scale.y, targetPinScale, 0.18);
          if (!paused && !reduced) {
            bm.pinSprite.position.y =
              bm.basePinY +
              (isActive ? 0.14 : 0) +
              Math.sin(simTime * 2.2 + bm.building.position[0] * 0.4) * 0.07;
          }
          bm.pinSprite.material.opacity = isActive ? 1.0 : THREE.MathUtils.lerp(0.96, 0.46, siblingMute);
        }
      });

      if (!paused && !reduced) {
        simTime += dt;
        refs.treeFoliageGroup.rotation.z = Math.sin(simTime * 1.15) * 0.004;
        refs.treeFoliageGroup.rotation.x = Math.cos(simTime * 0.9) * 0.003;
      }

      updateDwarkaSea(refs.seaRefs, simTime, paused || reduced, isThemeDark);

      // On mobile during active pinch/pan or fast frames, stride ambient micro-ticks cleanly
      // so touch camera updates + WebGL render stay locked at peak 60 fps.
      ambientStrideAccum += dt;
      const runAmbientNow = !isMobileTouch || (activePointers.size === 0 && (renderedFrames & 1) === 0);
      if (runAmbientNow) {
        const effDt = ambientStrideAccum > 0 ? ambientStrideAccum : dt;
        ambientStrideAccum = 0;
        updateDwarkaShips(refs.shipAgents, effDt, simTime, refs.waterY, paused || reduced);
        updateDwarkaDivineLayer(refs.divineRefs, simTime, now / 1000, paused, reduced);
        updateDwarkaAmbientLife(
          refs.ambientAgents,
          simTime,
          paused,
          reduced,
          (ax, az) => getElevationAt(cityModel.dwarkaPlan, ax, az)
        );
        if (refs.palaceLOD) {
          updatePalaceAnimation(refs.palaceLOD.animCtx, simTime, effDt, paused, reduced, isThemeDark);
        }
        updateHarbourLife(refs.harbourLife, simTime, isThemeDark, paused, reduced);
        updateFestiveDressing(refs.festive, isThemeDark);
        updateCityAtmosphere(
          refs.atmosphere,
          simTime,
          cityModel.dwarkaPlan.bounds.width,
          isThemeDark,
          paused,
          reduced
        );
      }

      if (!renderer.shadowMap.autoUpdate && activePointers.size === 0) {
        shadowTimer += dt;
        if (shadowTimer >= 0.28) {
          shadowTimer = 0;
          renderer.shadowMap.needsUpdate = true;
        }
      }

      // Update projected keyboard-focusable Palace zone labels when in Palace View
      if (palaceOverlayVisible) {
        for (const anchor of PALACE_LABEL_ANCHORS) {
          const el = palaceLabelElsRef.current[anchor.id];
          if (!el) continue;
          labelWorldVec.set(anchor.localPos[0], anchor.localPos[1], anchor.localPos[2]);
          labelWorldVec.applyAxisAngle(THREE.Object3D.DEFAULT_UP, refs.palaceRotationY);
          labelWorldVec.add(palaceCenterVec);
          labelWorldVec.project(camera);
          const sx = ((labelWorldVec.x + 1) * 0.5) * container.clientWidth;
          const sy = ((-labelWorldVec.y + 1) * 0.5) * container.clientHeight;
          el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
        }
      }

      renderer.render(scene, camera);

      renderedFrames++;
      if (!exitTriggered && renderedFrames >= 2) {
        exitTriggered = true;
        loaderProgress.markFirstFrameRendered(() => {
          if (refs.palaceLOD) refs.palaceLOD.animCtx.emissiveFade = 0;
          if (!reduced) {
            dollyRef.current = { active: true, elapsed: 0, baseZoom: ctrl.desiredZoom };
          }
          triggerLoaderExit();
        });
      }
      if (renderedFrames % 10 === 2) {
        (window as unknown as Record<string, unknown>).__dwarkaDebug = {
          calls: renderer.info.render.calls,
          triangles: renderer.info.render.triangles,
          palaceBudget: refs.palaceLOD?.budget ?? null,
          lod: activeLod,
          sizeClass: cityModel.dwarkaPlan.sizeClass,
          sizeFactorK: cityModel.dwarkaPlan.sizeFactorK,
          seed: cityModel.dwarkaPlan.seed,
        };
      }
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      dom.removeEventListener('contextmenu', onContextMenu);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      dom.removeEventListener('gesturestart', onGestureStart);
      dom.removeEventListener('gesturechange', onGestureChange);
      dom.removeEventListener('gestureend', onGestureEnd);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);

      for (const d of refs.disposables) {
        d.dispose();
      }
      renderer.dispose();
      if (dom.parentElement === container) {
        container.removeChild(dom);
      }
      ctrl.refs = null;
      ctrl.renderer = null;
      ctrl.camera = null;
    };
  }, [
    cityModel,
    lowPowerMode,
    webglUnavailable,
    setActiveBuildingId,
    selectBuilding,
    setWebglUnavailable,
    updateSelectedAnchor,
  ]);

  if (webglUnavailable) {
    return <CityFallbackSvg reason="webgl" />;
  }
  if (lowPowerMode) {
    return <CityFallbackSvg reason="low-power" />;
  }

  return (
    <div
      ref={containerRef}
      className="scene-stage"
      aria-label="Interactive Dwarka 3D sacred sea-city map"
    >
      {inPalaceView && viewMode !== 'profile' && (
        <div
          className="palace-labels-layer"
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            zIndex: 12,
            overflow: 'hidden',
          }}
        >
          {PALACE_LABEL_ANCHORS.map((anchor) => (
            <button
              key={anchor.id}
              ref={(el) => {
                palaceLabelElsRef.current[anchor.id] = el;
              }}
              type="button"
              onClick={() => {
                tourCtrlRef.current.cancel();
                const ctrl = cameraCtrlRef.current;
                const refs = ctrl.refs;
                const rot = refs?.palaceRotationY ?? 0;
                const pos = refs?.palacePosition ?? [0, 0, 0];
                const v = new THREE.Vector3(anchor.localPos[0], anchor.localPos[1] * 0.45, anchor.localPos[2]);
                v.applyAxisAngle(THREE.Object3D.DEFAULT_UP, rot);
                ctrl.desiredTarget.set(pos[0] + v.x, pos[1] + v.y, pos[2] + v.z);
                ctrl.desiredZoom = THREE.MathUtils.clamp(ctrl.fitZoom * 3.8, ctrl.minZoom, ctrl.maxZoom);
              }}
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                pointerEvents: 'auto',
                padding: '4px 9px',
                borderRadius: '999px',
                border: '1px solid var(--royal-warm-gold, #e3a21a)',
                background: 'rgba(11, 13, 18, 0.78)',
                color: 'var(--royal-ivory-marble, #f5ecdc)',
                fontSize: '11px',
                fontWeight: 500,
                letterSpacing: '0.04em',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                boxShadow: '0 2px 10px rgba(0,0,0,0.4)',
              }}
              aria-label={`${anchor.label} wing of Royal Palace`}
            >
              {anchor.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

// Keep smoothstep exported or used cleanly if needed
void smoothstep;
