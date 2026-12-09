import * as THREE from 'three';
import type { ResolvedTheme } from '../types/github';
import { DWARKA_CONFIG } from './config';
import type { DwarkaHarbourSpec } from './types';
import type { TrackFn } from './archetypes/shared';

export interface DwarkaSeaRefs {
  rippleRings: Array<{ line: THREE.LineLoop; mat: THREE.LineBasicMaterial; phase: number }>;
  waveCrests: THREE.LineSegments;
  waveCrestsMat: THREE.LineBasicMaterial;
  oceanMat: THREE.ShaderMaterial;
  coastSdfTex: THREE.DataTexture;
}

/**
 * Computes a 220x220 RGBA coastline lookup texture encoding:
 * - R: normalized seaward distance from shoreline (smooth bathymetry gradient)
 * - G: bay & harbour shelter factor (calmer water in concave coves & inside harbour breakwater)
 * - B: exposed headland factor (crisper surf foam around rocky capes)
 */
function createCoastDistanceTexture(
  coastline: Array<[number, number]>,
  harbour: DwarkaHarbourSpec | null,
  centerX: number,
  centerZ: number,
  span: number
): THREE.DataTexture {
  const size = 220;
  const data = new Uint8Array(size * size * 4);
  const n = coastline.length;
  const maxFadeDist = Math.max(26, span * 0.25);

  // Precompute local coastal convexity per vertex (>0 projecting rocky cape, <0 concave cove)
  const vertexHeadland = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const prev = coastline[(i - 2 + n) % n];
    const curr = coastline[i];
    const next = coastline[(i + 2) % n];
    const mx = (prev[0] + next[0]) * 0.5;
    const mz = (prev[1] + next[1]) * 0.5;
    const vx = curr[0] - mx;
    const vz = curr[1] - mz;
    const radialDot = vx * (curr[0] - centerX) + vz * (curr[1] - centerZ);
    const len = Math.max(0.01, Math.hypot(curr[0] - centerX, curr[1] - centerZ));
    // Normalize local convexity into [0, 1] (0 = recessed sandy cove, 1 = projecting headland)
    const conv = radialDot / (len * 1.4);
    vertexHeadland[i] = Math.max(0, Math.min(1, 0.45 + conv * 1.6));
  }

  for (let py = 0; py < size; py++) {
    const wz = centerZ + ((py + 0.5) / size - 0.5) * span;
    for (let px = 0; px < size; px++) {
      const wx = centerX + ((px + 0.5) / size - 0.5) * span;
      let inside = false;
      let minDistSq = Infinity;
      let bestIdx = 0;

      for (let i = 0, j = n - 1; i < n; j = i++) {
        const xi = coastline[i][0];
        const zi = coastline[i][1];
        const xj = coastline[j][0];
        const zj = coastline[j][1];
        const intersect = zi > wz !== zj > wz && wx < ((xj - xi) * (wz - zi)) / (zj - zi + 1e-9) + xi;
        if (intersect) inside = !inside;

        const dx = xj - xi;
        const dz = zj - zi;
        const lenSq = dx * dx + dz * dz;
        const t = lenSq > 1e-9 ? Math.max(0, Math.min(1, ((wx - xi) * dx + (wz - zi) * dz) / lenSq)) : 0;
        const cx = xi + t * dx;
        const cz = zi + t * dz;
        const dSq = (wx - cx) * (wx - cx) + (wz - cz) * (wz - cz);
        if (dSq < minDistSq) {
          minDistSq = dSq;
          bestIdx = i;
        }
      }

      const dist = Math.sqrt(minDistSq);
      const signed = inside ? 0 : dist;
      const norm = Math.max(0, Math.min(1, signed / maxFadeDist));

      const headlandVal = vertexHeadland[bestIdx];
      let shelter = Math.max(0, Math.min(1, (1 - headlandVal) * 0.92));
      if (harbour) {
        const dQuay = Math.hypot(wx - harbour.quayCenter[0], wz - harbour.quayCenter[1]);
        const dGate = Math.hypot(wx - harbour.gatePos[0], wz - harbour.gatePos[1]);
        const minH = Math.min(dQuay, dGate);
        if (minH < 13.5) {
          shelter = Math.max(shelter, (1 - minH / 13.5) * 0.95);
        }
      }

      const idx = (py * size + px) * 4;
      data[idx] = Math.round(norm * 255);
      data[idx + 1] = Math.round(shelter * 255);
      data[idx + 2] = Math.round(headlandVal * 255);
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds the layered Arabian Sea surrounding Dwarka:
 * - Translucent turquoise shallows revealing sandy seabed & coastal rocks/ghats
 * - Smooth transition through teal & cerulean into rich deep navy offshore ocean
 * - Multi-wave surface normals, Fresnel sky reflections, natural roughness variation & sun/moon glints
 * - Calmer water inside sheltered bays & harbour breakwater, crisp wavelets along headlands
 */
export function buildDwarkaSea(
  scene: THREE.Scene,
  coastline: Array<[number, number]>,
  bounds: { width: number; depth: number; centerX: number; centerZ: number },
  waterY: number,
  theme: ResolvedTheme,
  track: TrackFn,
  harbour: DwarkaHarbourSpec | null = null
): DwarkaSeaRefs {
  const isDark = theme === 'dark';
  const oceanRadius = Math.max(480, Math.hypot(bounds.width, bounds.depth) * 4.4);
  const sdfSpan = Math.max(bounds.width, bounds.depth) * 2.65;
  const coastSdfTex = track(
    createCoastDistanceTexture(coastline, harbour, bounds.centerX, bounds.centerZ, sdfSpan)
  );

  const oceanMat = track(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uDark: { value: isDark ? 1.0 : 0.0 },
        uCoastTex: { value: coastSdfTex },
        uCenter: { value: new THREE.Vector2(bounds.centerX, bounds.centerZ) },
        uSpan: { value: sdfSpan },
        uOceanRadius: { value: oceanRadius },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uDark;
        uniform sampler2D uCoastTex;
        uniform vec2 uCenter;
        uniform float uSpan;
        uniform float uOceanRadius;
        varying vec3 vWorldPos;

        void main() {
          vec2 uv = (vWorldPos.xz - uCenter) / uSpan + 0.5;
          float radialOut = length(vWorldPos.xz - uCenter) / (uSpan * 0.5);
          bool inTex = (uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0);
          vec3 coastSample = inTex ? texture2D(uCoastTex, uv).rgb : vec3(1.0, 0.0, 0.25);

          float coastDist = max(coastSample.r, smoothstep(0.75, 1.05, radialOut));
          float shelterMask = coastSample.g * (1.0 - smoothstep(0.18, 0.48, coastDist));
          float headlandMask = coastSample.b * (1.0 - smoothstep(0.05, 0.28, coastDist));

          // Layered organic multi-directional wave field (calmer inside sheltered bays & harbour, no horizontal banding)
          vec2 p = vWorldPos.xz;
          float waveAmp = mix(0.115, 0.032, shelterMask);

          float ph1 = p.x * 0.14 + p.y * 0.19 + uTime * 0.62;
          float ph2 = p.x * 0.27 - p.y * 0.21 + uTime * 0.52;
          float ph3 = -p.x * 0.19 + p.y * 0.29 - uTime * 0.78;
          float ph4 = p.x * 0.43 + p.y * 0.37 + uTime * 0.96;

          float dhdx = cos(ph1) * 0.14 * 0.40 + cos(ph2) * 0.27 * 0.30 + sin(ph3) * 0.19 * 0.18 + cos(ph4) * 0.43 * 0.12;
          float dhdz = cos(ph1) * 0.19 * 0.40 - cos(ph2) * 0.21 * 0.30 - sin(ph3) * 0.29 * 0.18 + cos(ph4) * 0.37 * 0.12;
          vec3 N = normalize(vec3(-dhdx * waveAmp * 3.1, 1.0, -dhdz * waveAmp * 3.1));

          float swell = sin(ph1) * 0.42 + sin(ph2) * 0.30 + cos(ph3) * 0.18 + sin(ph4) * 0.10;

          // Patchy natural wind-roughness modulation across sea surface
          float windPatch = 0.5 + 0.5 * (sin(p.x * 0.032 + p.y * 0.028 + uTime * 0.07) * cos(p.x * 0.024 - p.y * 0.036));
          float shininess = mix(48.0, 140.0, clamp(windPatch * 0.65 + shelterMask * 0.45, 0.0, 1.0));

          // Rich layered bathymetry: transparent pale turquoise -> teal -> cerulean -> deep navy
          vec3 dayFoam = vec3(0.95, 0.98, 0.97);
          vec3 dayShallow = vec3(0.40, 0.89, 0.84);
          vec3 dayLagoon = vec3(0.14, 0.71, 0.74);
          vec3 dayMid = vec3(0.06, 0.42, 0.61);
          vec3 dayDeep = vec3(0.028, 0.17, 0.36);

          vec3 nightFoam = vec3(0.56, 0.77, 0.86);
          vec3 nightShallow = vec3(0.09, 0.44, 0.54);
          vec3 nightLagoon = vec3(0.048, 0.25, 0.41);
          vec3 nightMid = vec3(0.028, 0.13, 0.29);
          vec3 nightDeep = vec3(0.016, 0.07, 0.18);

          vec3 shallowCol = mix(dayShallow, nightShallow, uDark);
          vec3 lagoonCol = mix(dayLagoon, nightLagoon, uDark);
          vec3 midCol = mix(dayMid, nightMid, uDark);
          vec3 deepCol = mix(dayDeep, nightDeep, uDark);
          vec3 foamCol = mix(dayFoam, nightFoam, uDark);

          float d = clamp(coastDist + swell * 0.010 * (1.0 - shelterMask * 0.6), 0.0, 1.0);
          vec3 waterCol = mix(shallowCol, lagoonCol, smoothstep(0.0, 0.22, d));
          waterCol = mix(waterCol, midCol, smoothstep(0.20, 0.56, d));
          waterCol = mix(waterCol, deepCol, smoothstep(0.50, 0.94, d));

          // Fresnel sky reflection + delicate sun/moon water glints (no harsh banding)
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 L = normalize(mix(vec3(0.58, 0.72, 0.38), vec3(-0.42, 0.66, 0.48), uDark));
          vec3 H = normalize(L + V);

          float fresnel = 0.04 + 0.96 * pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 4.5);
          vec3 skyRefl = mix(vec3(0.54, 0.78, 0.88), vec3(0.06, 0.15, 0.29), uDark);
          waterCol = mix(waterCol, skyRefl, clamp(fresnel * mix(0.28, 0.24, uDark), 0.0, 0.30));

          float spec = pow(max(dot(N, H), 0.0), shininess) * mix(0.55, 0.28, shelterMask);
          vec3 specCol = mix(vec3(1.0, 0.96, 0.86), vec3(0.60, 0.76, 0.95), uDark);
          waterCol += specCol * spec * mix(0.14, 0.11, uDark);

          // Soft coastal wavelets & headland surf foam
          float waveletFreq = mix(72.0, 56.0, headlandMask);
          float shoreWave = 0.5 + 0.5 * sin(coastDist * waveletFreq - uTime * (1.28 + headlandMask * 0.35));
          float shoreEdge = 1.0 - smoothstep(0.0, mix(0.052, 0.088, headlandMask), coastDist);
          float foamIntensity = shoreEdge * (0.34 + 0.66 * shoreWave) * mix(0.62, 0.32, shelterMask * 0.65);
          waterCol = mix(waterCol, foamCol, clamp(foamIntensity, 0.0, 0.68));

          // Translucent turquoise shallows near island edge -> opaque deeper sea offshore
          float waterAlpha = clamp(0.46 + smoothstep(0.0, 0.22, d) * 0.53 + foamIntensity * 0.35, 0.46, 0.99);

          // Gentle distant horizon atmosphere
          float horizonFade = smoothstep(uOceanRadius * 0.55, uOceanRadius * 0.98, length(vWorldPos.xz));
          vec3 skyHorizon = mix(vec3(0.18, 0.45, 0.62), vec3(0.025, 0.08, 0.17), uDark);
          waterCol = mix(waterCol, skyHorizon, horizonFade * 0.72);
          waterAlpha = mix(waterAlpha, 1.0, horizonFade);

          gl_FragColor = vec4(waterCol, waterAlpha);
        }
      `,
    })
  );

  const oceanGeo = track(new THREE.CircleGeometry(oceanRadius, 72));
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.y = waterY;
  oceanMesh.renderOrder = 2;
  scene.add(oceanMesh);

  // Delicate outer shoreline foam contours (softened so shader waves take the lead)
  const curve = new THREE.CatmullRomCurve3(
    coastline.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    true
  );
  const sampled = curve.getPoints(160).slice(0, -1);

  const rippleRings: DwarkaSeaRefs['rippleRings'] = [];
  const ringCount = DWARKA_CONFIG.SEA_AND_SHIPS.rippleRingCount;
  const baseGeo = track(
    new THREE.BufferGeometry().setFromPoints(
      sampled.map((p) => new THREE.Vector3(p.x, waterY + 0.04, p.z))
    )
  );

  const rippleHex = isDark ? 0x7cb8ca : 0xf4faf8;
  for (let i = 0; i < ringCount; i++) {
    const phase = i / ringCount;
    const mat = track(
      new THREE.LineBasicMaterial({
        color: rippleHex,
        transparent: true,
        opacity: (isDark ? 0.12 : 0.22) * (1 - phase),
      })
    );
    const line = new THREE.LineLoop(baseGeo, mat);
    const s = 1.05 + phase * 0.15;
    line.scale.set(s, 1, s);
    line.renderOrder = 3;
    scene.add(line);
    rippleRings.push({ line, mat, phase });
  }

  // Faint scattered sunlit seafoam glints in outer lagoon
  const crestVerts: number[] = [];
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2 + 0.18;
    const rx = bounds.width * (0.65 + (i % 4) * 0.08);
    const rz = bounds.depth * (0.66 + (i % 3) * 0.09);
    const cx = bounds.centerX + Math.cos(a) * rx;
    const cz = bounds.centerZ + Math.sin(a) * rz;
    crestVerts.push(
      cx - 1.0,
      waterY + 0.038,
      cz,
      cx,
      waterY + 0.038,
      cz - 0.16,
      cx,
      waterY + 0.038,
      cz - 0.16,
      cx + 1.0,
      waterY + 0.038,
      cz
    );
  }
  const crestGeo = track(new THREE.BufferGeometry());
  crestGeo.setAttribute('position', new THREE.Float32BufferAttribute(crestVerts, 3));
  const waveCrestsMat = track(
    new THREE.LineBasicMaterial({
      color: rippleHex,
      transparent: true,
      opacity: isDark ? 0.1 : 0.18,
    })
  );
  const waveCrests = new THREE.LineSegments(crestGeo, waveCrestsMat);
  waveCrests.renderOrder = 3;
  scene.add(waveCrests);

  return {
    rippleRings,
    waveCrests,
    waveCrestsMat,
    oceanMat,
    coastSdfTex,
  };
}

export function updateDwarkaSea(
  refs: DwarkaSeaRefs,
  simTime: number,
  paused: boolean,
  isDark = false
): void {
  refs.oceanMat.uniforms.uDark.value = isDark ? 1.0 : 0.0;
  if (paused) return;
  refs.oceanMat.uniforms.uTime.value = simTime;

  const baseMaxOpacity = isDark ? 0.12 : 0.22;
  for (const r of refs.rippleRings) {
    const prog = (r.phase + simTime * 0.032) % 1;
    const s = 1.05 + prog * 0.15;
    r.line.scale.set(s, 1, s);
    r.mat.opacity = baseMaxOpacity * (1 - prog);
  }
}
