import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DWARKA_CONFIG } from '../dwarka/config';
import { buildChakra } from '../loader/buildChakra';

export interface PalacePBRMaterials {
  gold: THREE.MeshStandardMaterial;
  ivoryMarble: THREE.MeshStandardMaterial;
  sandstone: THREE.MeshStandardMaterial;
  honeyStone: THREE.MeshStandardMaterial;
  deepMaroon: THREE.MeshStandardMaterial;
  saffron: THREE.MeshStandardMaterial;
  flagSaffron: THREE.MeshStandardMaterial;
  timber: THREE.MeshStandardMaterial;
  jaliPanel: THREE.MeshStandardMaterial;
  emissiveWindow: THREE.MeshStandardMaterial;
  lampGlow: THREE.MeshBasicMaterial;
  plazaFloor: THREE.MeshStandardMaterial;
  chakraInlay: THREE.MeshStandardMaterial;
  flagChakra: THREE.MeshStandardMaterial;
  foliageDark: THREE.MeshLambertMaterial;
  foliageLight: THREE.MeshLambertMaterial;
  lotusPink: THREE.MeshLambertMaterial;
  waterShaderMat: THREE.ShaderMaterial;
  edgeMat: THREE.LineBasicMaterial;
  goldEdgeMat: THREE.LineBasicMaterial;
  jewelAccents: THREE.MeshStandardMaterial[];
  haloMat: THREE.SpriteMaterial;
  coneLightMat: THREE.MeshBasicMaterial;
  envMap: THREE.Texture | null;
  dispose: () => void;
}

/**
 * Generates a small procedural spherical PMREM environment map from a twilight/golden gradient
 * scene so metallic gold and polished marble catch authentic warm sky reflections.
 */
export function createProceduralEnvMap(
  renderer: THREE.WebGLRenderer,
  isDark: boolean
): THREE.Texture | null {
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envScene = new THREE.Scene();

    const skyGeo = new THREE.SphereGeometry(20, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        uDark: { value: isDark ? 1.0 : 0.0 },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uDark;
        varying vec3 vDir;
        void main() {
          float h = vDir.y * 0.5 + 0.5;
          vec3 dayZenith = vec3(0.45, 0.72, 0.92);
          vec3 dayHorizon = vec3(1.0, 0.86, 0.62);
          vec3 dayGround = vec3(0.42, 0.31, 0.20);
          vec3 nightZenith = vec3(0.05, 0.11, 0.25);
          vec3 nightHorizon = vec3(0.75, 0.50, 0.22);
          vec3 nightGround = vec3(0.14, 0.09, 0.06);

          vec3 zen = mix(dayZenith, nightZenith, uDark);
          vec3 hor = mix(dayHorizon, nightHorizon, uDark);
          vec3 grd = mix(dayGround, nightGround, uDark);

          vec3 col = h > 0.5
            ? mix(hor, zen, pow((h - 0.5) * 2.0, 0.85))
            : mix(grd, hor, pow(h * 2.0, 1.1));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    envScene.add(new THREE.Mesh(skyGeo, skyMat));
    const rt = pmrem.fromScene(envScene, 0.04);
    skyGeo.dispose();
    skyMat.dispose();
    pmrem.dispose();
    return rt.texture;
  } catch {
    return null;
  }
}

/**
 * Generates a tileable subtle stone micro-normal noise map for PBR surface variation.
 */
function createMicroNoiseNormalMap(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(size, size);
    let seed = 13379;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < img.data.length; i += 4) {
      const nx = 128 + (rand() - 0.5) * 34;
      const ny = 128 + (rand() - 0.5) * 34;
      img.data[i] = Math.round(nx);
      img.data[i + 1] = Math.round(ny);
      img.data[i + 2] = 242;
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

/**
 * Generates a 2048px concentric Royal Plaza paving texture + normal map with
 * radial masonry seams and a 16-spoke Sudarshana Chakra inlay (glows softly at night).
 */
export function createRoyalPlazaTextures(isDark: boolean): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  inlayEmissiveMap: THREE.CanvasTexture;
} {
  const size = 2048;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) {
    const fallbackTex = new THREE.CanvasTexture(c);
    return { map: fallbackTex, normalMap: fallbackTex, inlayEmissiveMap: fallbackTex };
  }

  const cx = size * 0.5;
  const cy = size * 0.5;
  ctx.fillStyle = isDark ? '#786752' : '#ebe0ca';
  ctx.fillRect(0, 0, size, size);

  // Concentric paved ashlar rings
  const rings = 14;
  for (let r = rings; r >= 1; r--) {
    const rad = (r / rings) * (size * 0.48);
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fillStyle =
      r % 2 === 0
        ? isDark
          ? 'rgba(138, 118, 92, 0.35)'
          : 'rgba(245, 236, 220, 0.55)'
        : isDark
          ? 'rgba(104, 88, 69, 0.35)'
          : 'rgba(218, 198, 165, 0.45)';
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = isDark ? 'rgba(42, 32, 22, 0.55)' : 'rgba(130, 102, 70, 0.36)';
    ctx.stroke();

    const segs = 16 + r * 4;
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      const rIn = ((r - 1) / rings) * (size * 0.48);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
      ctx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  // Sudarshana Chakra Floor Inlay derived directly from buildChakra (detail 2 emblem)
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.anisotropy = 4;

  // Normal map encoding concentric steps
  const nc = document.createElement('canvas');
  nc.width = size;
  nc.height = size;
  const nctx = nc.getContext('2d')!;
  nctx.fillStyle = 'rgb(128,128,255)';
  nctx.fillRect(0, 0, size, size);
  nctx.strokeStyle = 'rgb(104,142,240)';
  nctx.lineWidth = 4;
  for (let r = 1; r <= rings; r++) {
    nctx.beginPath();
    nctx.arc(cx, cy, (r / rings) * (size * 0.48), 0, Math.PI * 2);
    nctx.stroke();
  }
  const normalMap = new THREE.CanvasTexture(nc);
  normalMap.generateMipmaps = true;
  normalMap.minFilter = THREE.LinearMipmapLinearFilter;

  // Emissive glow mask strictly for the Chakra inlay at night
  const ec = document.createElement('canvas');
  ec.width = 512;
  ec.height = 512;
  const ectx = ec.getContext('2d');
  if (ectx) {
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, 512, 512);
  }
  const inlayEmissiveMap = new THREE.CanvasTexture(ec);
  inlayEmissiveMap.colorSpace = THREE.SRGBColorSpace;

  const chakraInlaySvg = buildChakra({ CHAKRA_STYLE: 'v2', N: 12, size: 512, detail: 2, includeRing: false, includeTrail: false });
  if (typeof Image !== 'undefined') {
    const inlayImg = new Image();
    inlayImg.onload = () => {
      ctx.drawImage(inlayImg, cx - size * 0.42, cy - size * 0.42, size * 0.84, size * 0.84);
      map.needsUpdate = true;
      if (ectx) {
        ectx.drawImage(inlayImg, 36, 36, 440, 440);
        inlayEmissiveMap.needsUpdate = true;
      }
    };
    inlayImg.src = `data:image/svg+xml,${encodeURIComponent(chakraInlaySvg)}`;
  }

  return { map, normalMap, inlayEmissiveMap };
}

/**
 * Generates a saffron royal flag texture stamped with the parametric Sudarshana Chakra emblem.
 */
function createPalaceFlagTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (!ctx) return tex;
  ctx.fillStyle = '#d97336';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#E3A21A';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 122);

  const emblemSvg = buildChakra({ CHAKRA_STYLE: 'v2', N: 12, size: 96, detail: 2, includeRing: false, includeTrail: false });
  const img = new Image();
  img.onload = () => {
    ctx.drawImage(img, 54, 16, 96, 96);
    tex.needsUpdate = true;
  };
  img.src = `data:image/svg+xml,${encodeURIComponent(emblemSvg)}`;
  return tex;
}

function createSpireHaloTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, 'rgba(255, 244, 214, 0.92)');
    g.addColorStop(0.32, 'rgba(227, 162, 26, 0.45)');
    g.addColorStop(1, 'rgba(227, 162, 26, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Applies subtle baked ambient-occlusion vertex shading (darker at base, warmer/brighter at upper crown)
 * so merged static palace geometry gains grounded depth without extra draw calls.
 */
export function bakeBoxAO(geo: THREE.BufferGeometry, minAo = 0.78): THREE.BufferGeometry {
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const pos = geo.attributes.position;
  if (!bb || !pos) return geo;
  const spanY = Math.max(0.001, bb.max.y - bb.min.y);
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const t = Math.max(0, Math.min(1, (pos.getY(i) - bb.min.y) / spanY));
    const v = minAo + (1 - minAo) * Math.pow(t, 0.65);
    colors[i * 3] = v;
    colors[i * 3 + 1] = v;
    colors[i * 3 + 2] = v;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

/**
 * Merges an array of positioned geometries into one single indexed/non-indexed BufferGeometry
 * so static palace parts render in minimal draw calls (budget <= 150 draw calls).
 */
export function mergeStaticGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  if (geos.length === 0) return null;
  const normalized = geos.map((g) => {
    const c = g.index ? g.toNonIndexed() : g.clone();
    if (!c.attributes.uv) {
      const count = c.attributes.position.count;
      c.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
    }
    if (!c.attributes.color) {
      bakeBoxAO(c, 0.84);
    }
    return c;
  });
  const merged = mergeGeometries(normalized, false);
  normalized.forEach((g) => g.dispose());
  return merged;
}

export function createPalaceMaterials(
  renderer: THREE.WebGLRenderer | null,
  isDark: boolean,
  accentHexes: string[]
): PalacePBRMaterials {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const envMap = renderer ? createProceduralEnvMap(renderer, isDark) : null;
  if (envMap) disposables.push(envMap);

  const microNormal = track(createMicroNoiseNormalMap());
  const plaza = createRoyalPlazaTextures(isDark);
  track(plaza.map);
  track(plaza.normalMap);
  track(plaza.inlayEmissiveMap);

  const flagTex = track(createPalaceFlagTexture());
  const haloTex = track(createSpireHaloTexture());

  const tokens = DWARKA_CONFIG.PALACE.royalTokens;

  const gold = track(
    new THREE.MeshStandardMaterial({
      color: tokens.warmGold,
      metalness: 0.9,
      roughness: 0.28,
      envMap,
      envMapIntensity: isDark ? 1.1 : 1.35,
      normalMap: microNormal,
      normalScale: new THREE.Vector2(0.18, 0.18),
      emissive: new THREE.Color(0x523408),
      emissiveIntensity: isDark ? 0.45 : 0.08,
      vertexColors: true,
    })
  );

  const ivoryMarble = track(
    new THREE.MeshStandardMaterial({
      color: isDark ? 0xd8cdb8 : tokens.ivoryMarble,
      metalness: 0.05,
      roughness: 0.35,
      envMap,
      envMapIntensity: 0.42,
      normalMap: microNormal,
      normalScale: new THREE.Vector2(0.14, 0.14),
      vertexColors: true,
    })
  );

  const sandstone = track(
    new THREE.MeshStandardMaterial({
      color: isDark ? 0xbd9462 : tokens.sandstone,
      metalness: 0.03,
      roughness: 0.85,
      normalMap: microNormal,
      normalScale: new THREE.Vector2(0.32, 0.32),
      vertexColors: true,
    })
  );

  const honeyStone = track(
    new THREE.MeshStandardMaterial({
      color: isDark ? 0xa57946 : 0xcfa062,
      metalness: 0.03,
      roughness: 0.82,
      normalMap: microNormal,
      normalScale: new THREE.Vector2(0.28, 0.28),
      vertexColors: true,
    })
  );

  const deepMaroon = track(
    new THREE.MeshStandardMaterial({
      color: isDark ? 0x611e1e : tokens.deepMaroon,
      metalness: 0.06,
      roughness: 0.6,
      normalMap: microNormal,
      normalScale: new THREE.Vector2(0.22, 0.22),
      vertexColors: true,
    })
  );

  const saffron = track(
    new THREE.MeshStandardMaterial({
      color: tokens.saffron,
      metalness: 0.04,
      roughness: 0.7,
      vertexColors: true,
    })
  );

  const flagSaffron = track(
    new THREE.MeshStandardMaterial({
      color: 0xe87b35,
      emissive: new THREE.Color(0x522106),
      emissiveIntensity: 0.35,
      metalness: 0.04,
      roughness: 0.58,
      side: THREE.DoubleSide,
    })
  );

  const timber = track(
    new THREE.MeshStandardMaterial({
      color: isDark ? 0x5c3c24 : 0x764e32,
      metalness: 0.04,
      roughness: 0.86,
      vertexColors: true,
    })
  );

  const jaliPanel = track(
    new THREE.MeshStandardMaterial({
      color: isDark ? 0x8e724e : 0xcbb18c,
      metalness: 0.05,
      roughness: 0.72,
      vertexColors: true,
    })
  );

  const emissiveWindow = track(
    new THREE.MeshStandardMaterial({
      color: isDark ? 0xffc66e : 0x3b2818,
      emissive: new THREE.Color(0xff9d2e),
      emissiveIntensity: isDark ? 1.15 : 0.06,
      roughness: 0.5,
    })
  );

  const lampGlow = track(
    new THREE.MeshBasicMaterial({
      color: 0xffe49e,
    })
  );

  const plazaFloor = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: plaza.map,
      normalMap: plaza.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.55,
      metalness: 0.08,
      emissive: new THREE.Color(0xffb838),
      emissiveMap: plaza.inlayEmissiveMap,
      emissiveIntensity: isDark ? 0.85 : 0.04,
    })
  );

  const chakraInlay = track(
    new THREE.MeshStandardMaterial({
      color: tokens.warmGold,
      metalness: 0.9,
      roughness: 0.28,
      emissive: new THREE.Color(0xe3a21a),
      emissiveIntensity: isDark ? 0.75 : 0.1,
    })
  );

  const flagChakra = track(
    new THREE.MeshStandardMaterial({
      map: flagTex,
      roughness: 0.65,
      side: THREE.DoubleSide,
    })
  );

  const foliageDark = track(new THREE.MeshLambertMaterial({ color: isDark ? 0x385730 : 0x486d3d }));
  const foliageLight = track(new THREE.MeshLambertMaterial({ color: isDark ? 0x4c6e3d : 0x62894a }));
  const lotusPink = track(new THREE.MeshLambertMaterial({ color: 0xe67ca0 }));

  const waterShaderMat = track(
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uDark: { value: isDark ? 1.0 : 0.0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uDark;
        varying vec2 vUv;
        void main() {
          float w1 = sin(vUv.x * 26.0 + uTime * 1.4) * cos(vUv.y * 22.0 - uTime * 1.1);
          float w2 = sin((vUv.x + vUv.y) * 34.0 - uTime * 1.7);
          float ripple = 0.5 + 0.5 * (w1 * 0.6 + w2 * 0.4);
          vec3 dayCol = mix(vec3(0.11, 0.56, 0.58), vec3(0.28, 0.78, 0.76), ripple);
          vec3 nightCol = mix(vec3(0.05, 0.24, 0.34), vec3(0.12, 0.40, 0.50), ripple);
          vec3 col = mix(dayCol, nightCol, uDark);
          col += smoothstep(0.78, 0.98, ripple) * mix(0.14, 0.08, uDark);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );

  const edgeMat = track(
    new THREE.LineBasicMaterial({
      color: isDark ? 0x261b12 : 0x4b3826,
      transparent: true,
      opacity: isDark ? 0.22 : 0.18,
    })
  );

  const goldEdgeMat = track(
    new THREE.LineBasicMaterial({
      color: 0xe3a21a,
      transparent: true,
      opacity: 0.78,
    })
  );

  const defaultAccents = ['#2563EB', '#10B981', '#8B5CF6', '#F43F5E', '#06B6D4'];
  const paletteAccents = accentHexes.length > 0 ? accentHexes.slice(0, 6) : defaultAccents;
  const jewelAccents = paletteAccents.map((hex) =>
    track(
      new THREE.MeshStandardMaterial({
        color: hex,
        emissive: new THREE.Color(hex),
        emissiveIntensity: isDark ? 0.55 : 0.2,
        metalness: 0.3,
        roughness: 0.25,
      })
    )
  );

  const haloMat = track(
    new THREE.SpriteMaterial({
      map: haloTex,
      transparent: true,
      opacity: isDark ? 0.65 : 0.15,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );

  const coneLightMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffd27a,
      transparent: true,
      opacity: isDark ? 0.16 : 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  return {
    gold,
    ivoryMarble,
    sandstone,
    honeyStone,
    deepMaroon,
    saffron,
    flagSaffron,
    timber,
    jaliPanel,
    emissiveWindow,
    lampGlow,
    plazaFloor,
    chakraInlay,
    flagChakra,
    foliageDark,
    foliageLight,
    lotusPink,
    waterShaderMat,
    edgeMat,
    goldEdgeMat,
    jewelAccents,
    haloMat,
    coneLightMat,
    envMap,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
