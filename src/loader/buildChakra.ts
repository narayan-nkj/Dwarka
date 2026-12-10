export type ChakraDetailLevel = 'full' | 'emblem' | 'favicon';
export type ChakraStyleVersion = 'v1' | 'v2';
export type ChakraTeethLean = 'forward' | 'back';

export interface BuildChakraConfig {
  /** Artwork style: 'v2' (saw-tooth rim + flame tongues + lotus hub) or 'v1' legacy rollback. Default 'v2'. */
  CHAKRA_STYLE?: ChakraStyleVersion;
  /** Alias for CHAKRA_STYLE. */
  style?: ChakraStyleVersion;
  /** Teeth slant direction relative to clockwise spin ('forward' | 'back'). Default 'forward'. */
  TEETH_LEAN?: ChakraTeethLean;
  /** Counter-rotation multiplier for the lotus hub relative to outer wheel (default -0.4, 0 disables). */
  HUB_COUNTER_ROTATION?: number;
  /** Number of spiral arms / blades (12 in v2, 11 in v1, 8 in detail=1 favicon). */
  N?: number;
  /** Alias for `N` preserved for backwards compatibility. */
  arms?: number;
  /** Viewport SVG box render size attribute (default 640). */
  size?: number;
  /** Detail level: 3 = desktop loader, 2 = mobile/emblem/flag/plaza/OG, 1 = favicon. */
  detail?: 1 | 2 | 3;
  /** Legacy alias for `detail` preserved for backwards compatibility. */
  detailLevel?: ChakraDetailLevel;
  /** Flip artwork horizontally together with spin direction (default false). */
  MIRROR?: boolean;
  /** Progress ring tick count (default 108). */
  ringTicks?: number;
  /** Whether to include static 108-tick outer ring (default true on detail >= 2). */
  includeRing?: boolean;
  /** Whether to include spin-trail <use> layers (default true on detail 3). */
  includeTrail?: boolean;
  /** Geometry tuning overrides used by visual self-review iterations. */
  tuning?: {
    S?: number;
    A?: number;
    wMid?: number;
    wEnd?: number;
    bladeL?: number;
    bladeH?: number;
    petalScale?: number;
    rimInnerR?: number;
    rimTipR?: number;
    toothLeanFrac?: number;
    tongueScale?: number;
    outerPetalLen?: number;
    innerPetalLen?: number;
  };
}

export const CHAKRA_COLORS = {
  bg: '#000000',
  gold: '#E3A21A',
  lightGold: '#F6C657',
  deepGold: '#9A6A0C',
  cream: '#F5E6B8',
  glow: '#FFF4D6',
  blade: '#0A0703',
  amberDark: '#3A2508',
  petalLitInner: '#3A2508',
  petalLitOuter: '#120B03',
  ember: '#4A2E0A',
  emberCenter: '#1A1004',
  coreInner: '#FFF9E6',
  coreMid: '#FFE6A0',
} as const;

export const CHAKRA_VIEWBOX_R = 420;

const f1 = (n: number): string => (Math.round(n * 10) / 10).toFixed(1);

type Pt = [number, number];

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

/**
 * Shared spiral twirl angle (rad) at radius `r`:
 * twist(r) = -S * clamp((r/R - 0.05) / 0.78, 0, 1)^0.7
 */
function twistAngle(r: number, R: number, S: number): number {
  const norm = clamp01((r / R - 0.05) / 0.78);
  return -S * Math.pow(norm, 0.7);
}

/** Rotates 2D point around origin by `base + twist(|p|)`. */
function twirlPoint(p: Pt, baseAng: number, R: number, S: number): Pt {
  const rad = Math.hypot(p[0], p[1]);
  const a = baseAng + twistAngle(rad, R, S);
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [p[0] * c - p[1] * s, p[0] * s + p[1] * c];
}

/** Converts an open sequence of 2D points into smooth SVG cubic Beziers (Catmull-Rom). */
function catmullRomToCubicSegments(pts: Pt[]): string {
  if (pts.length < 2) return '';
  const n = pts.length;
  const getPt = (i: number): Pt => {
    if (i < 0) return [2 * pts[0][0] - pts[1][0], 2 * pts[0][1] - pts[1][1]];
    if (i >= n) return [2 * pts[n - 1][0] - pts[n - 2][0], 2 * pts[n - 1][1] - pts[n - 2][1]];
    return pts[i];
  };
  let out = '';
  for (let i = 0; i < n - 1; i++) {
    const p0 = getPt(i - 1);
    const p1 = getPt(i);
    const p2 = getPt(i + 1);
    const p3 = getPt(i + 2);
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    out += ` C ${f1(c1x)} ${f1(c1y)}, ${f1(c2x)} ${f1(c2y)}, ${f1(p2[0])} ${f1(p2[1])}`;
  }
  return out;
}

/** Evaluates a cubic Bezier segment at parameter t in [0, 1]. */
function evalCubic(p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: number): Pt {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return [
    uuu * p0[0] + 3 * uu * t * p1[0] + 3 * u * tt * p2[0] + ttt * p3[0],
    uuu * p0[1] + 3 * uu * t * p1[1] + 3 * u * tt * p2[1] + ttt * p3[1],
  ];
}

/** Ribbon width profile anchored to w(0)=0.014R, w(0.30)=0.052R, w(1)=0.026R. */
function ribbonWidthAt(t: number, R: number, wMid: number, wEnd: number, isFavicon: boolean): number {
  const scale = isFavicon ? 1.55 : 1.0;
  const w0 = 0.014 * R * scale;
  const wm = wMid * R * scale;
  const w1 = wEnd * R * scale;
  if (t <= 0.3) {
    return w0 + ((wm - w0) * t) / 0.3;
  }
  return wm + ((w1 - wm) * (t - 0.3)) / 0.7;
}

function spinePointAt(t: number, R: number, S: number, A: number): Pt {
  const r = R * (0.05 + 0.78 * t);
  const theta = twistAngle(r, R, S) + A * Math.sin(2 * Math.PI * 1.25 * t) * (0.35 + 0.65 * t);
  return [Math.cos(theta) * r, Math.sin(theta) * r];
}

function spineTangentAt(t: number, R: number, S: number, A: number): Pt {
  const dt = 0.004;
  const pPrev = spinePointAt(Math.max(0, t - dt), R, S, A);
  const pNext = spinePointAt(Math.min(1, t + dt), R, S, A);
  const dx = pNext[0] - pPrev[0];
  const dy = pNext[1] - pPrev[1];
  const len = Math.max(0.001, Math.hypot(dx, dy));
  return [dx / len, dy / len];
}

function resolveDetailLevel(config: BuildChakraConfig): 1 | 2 | 3 {
  if (config.detail === 1 || config.detail === 2 || config.detail === 3) return config.detail;
  if (config.detailLevel === 'favicon') return 1;
  if (config.detailLevel === 'emblem') return 2;
  return 3;
}

/** Shared canonical ribbon + center-line geometry builder. */
function buildCanonicalRibbon(R: number, S: number, A: number, wMid: number, wEnd: number, isFavicon: boolean) {
  const rawSamples = 64;
  const keepStep = 3;
  const leftEdgePts: Pt[] = [];
  const rightEdgePts: Pt[] = [];
  const spineCenterPts: Pt[] = [];

  for (let s = 0; s <= rawSamples; s++) {
    const t = s / rawSamples;
    if (s % keepStep !== 0 && s !== rawSamples) continue;
    const sp = spinePointAt(t, R, S, A);
    const tang = spineTangentAt(t, R, S, A);
    const nx = -tang[1];
    const ny = tang[0];
    const hw = ribbonWidthAt(t, R, wMid, wEnd, isFavicon) * 0.5;
    leftEdgePts.push([sp[0] + nx * hw, sp[1] + ny * hw]);
    rightEdgePts.push([sp[0] - nx * hw, sp[1] - ny * hw]);
    if (t >= 0.115) {
      spineCenterPts.push(sp);
    }
  }
  const revRight = [...rightEdgePts].reverse();
  const ribbonD =
    `M ${f1(leftEdgePts[0][0])} ${f1(leftEdgePts[0][1])}` +
    catmullRomToCubicSegments(leftEdgePts) +
    ` L ${f1(revRight[0][0])} ${f1(revRight[0][1])}` +
    catmullRomToCubicSegments(revRight) +
    ' Z';

  const centerLineD =
    spineCenterPts.length >= 2
      ? `M ${f1(spineCenterPts[0][0])} ${f1(spineCenterPts[0][1])}` +
        catmullRomToCubicSegments(spineCenterPts)
      : '';

  return { ribbonD, centerLineD };
}

/** Shared canonical blade <g id="dwarka-blade"> at spine endpoint t=1. */
function buildBladePrimitive(
  R: number,
  S: number,
  A: number,
  bladeL: number,
  bladeH: number,
  bladeStrokeW: number,
  detail: 1 | 2 | 3
): string {
  const endPt = spinePointAt(1, R, S, A);
  const endTg = spineTangentAt(1, R, S, A);
  const endDeg = (Math.atan2(endTg[1], endTg[0]) * 180) / Math.PI;
  const L = bladeL;
  const h = bladeH;
  const bladePathD = [
    `M 0 0`,
    `C ${f1(0.12 * L)} ${f1(1.0 * h)}, ${f1(0.45 * L)} ${f1(1.15 * h)}, ${f1(0.78 * L)} ${f1(0.45 * h)}`,
    `C ${f1(0.9 * L)} ${f1(0.18 * h)}, ${f1(1.0 * L)} ${f1(-0.05 * h)}, ${f1(1.14 * L)} ${f1(-0.55 * h)}`,
    `C ${f1(1.0 * L)} ${f1(-0.35 * h)}, ${f1(0.92 * L)} ${f1(-0.5 * h)}, ${f1(0.82 * L)} ${f1(-0.78 * h)}`,
    `C ${f1(0.55 * L)} ${f1(-1.25 * h)}, ${f1(0.14 * L)} ${f1(-1.1 * h)}, 0 0 Z`,
  ].join(' ');
  const bladeHighlightD = `M ${f1(0.15 * L)} ${f1(-0.04 * h)} Q ${f1(0.45 * L)} ${f1(0.06 * h)} ${f1(0.7 * L)} ${f1(-0.14 * h)}`;
  const bladeFoldD = `M ${f1(0.04 * L)} ${f1(0.32 * h)} Q ${f1(0.16 * L)} 0 ${f1(0.04 * L)} ${f1(-0.32 * h)}`;

  return [
    `<g id="dwarka-blade" transform="translate(${f1(endPt[0])} ${f1(endPt[1])}) rotate(${f1(endDeg)})">`,
    `<path d="${bladePathD}" fill="${CHAKRA_COLORS.blade}" />`,
    detail >= 2 ? `<path d="${bladePathD}" fill="url(#dwarka-blade-grad)" />` : '',
    `<path d="${bladePathD}" fill="none" stroke="${CHAKRA_COLORS.gold}" stroke-width="${f1(bladeStrokeW)}" stroke-linejoin="round" />`,
    detail >= 2
      ? `<path d="${bladeHighlightD}" fill="none" stroke="${CHAKRA_COLORS.lightGold}" stroke-width="${f1(0.0055 * R)}" stroke-opacity="0.72" stroke-linecap="round" />` +
        `<path d="${bladeFoldD}" fill="none" stroke="${CHAKRA_COLORS.gold}" stroke-width="${f1(0.005 * R)}" stroke-opacity="0.78" stroke-linecap="round" />`
      : '',
    `</g>`,
  ].join('');
}

/**
 * Pure, deterministic parametric Sudarshana Chakra SVG builder (v2 saw-tooth disc with lotus hub,
 * flame tongues, and 12 curled blade horns; v1 preserved via CHAKRA_STYLE='v1').
 */
export function buildChakra(config: BuildChakraConfig = {}): string {
  const style: ChakraStyleVersion = config.CHAKRA_STYLE ?? config.style ?? 'v2';
  if (style === 'v1') {
    return buildChakraV1(config);
  }
  return buildChakraV2Parts(config).unifiedSvg;
}

/**
 * Splits Chakra v2 into 3 stacked GPU-compositable SVG layers (static ring, clockwise outer wheel,
 * counter-rotating lotus hub) so tick opacity updates never repaint the spinning vector layers.
 */
export function buildChakraLoaderMarkup(config: BuildChakraConfig = {}): string {
  const style: ChakraStyleVersion = config.CHAKRA_STYLE ?? config.style ?? 'v2';
  if (style === 'v1') {
    return buildChakraV1(config);
  }
  const parts = buildChakraV2Parts(config);
  return `${parts.ringSvg}${parts.wheelSvg}${parts.hubSvg}`;
}

function buildChakraV2Parts(config: BuildChakraConfig): {
  ringSvg: string;
  wheelSvg: string;
  hubSvg: string;
  unifiedSvg: string;
} {
  const detail = resolveDetailLevel(config);
  const N = detail === 1 ? 8 : 12; // Exact 12-fold symmetry on loader/emblem (8 on 32px favicon)
  const teethCount = detail === 1 ? 24 : 108;
  const size = Math.max(16, Math.round(config.size ?? 640));
  const mirrored = Boolean(config.MIRROR);
  const teethLean: ChakraTeethLean = config.TEETH_LEAN ?? 'forward';
  const ringTicks = Math.max(12, Math.round(config.ringTicks ?? 108));
  const includeRing = config.includeRing ?? detail >= 2;
  const includeTrail = config.includeTrail ?? detail === 3;

  const tCfg = config.tuning ?? {};
  const R = CHAKRA_VIEWBOX_R; // 420 units in [-500..500]
  const S = tCfg.S ?? (detail === 1 ? 1.3 : 1.88);
  const A = tCfg.A ?? 0.072;
  const wMid = tCfg.wMid ?? (detail === 1 ? 0.08 : 0.052);
  const wEnd = tCfg.wEnd ?? (detail === 1 ? 0.042 : 0.026);
  const bladeL = (tCfg.bladeL ?? (detail === 1 ? 0.31 : 0.27)) * R;
  const bladeH = (tCfg.bladeH ?? (detail === 1 ? 0.088 : 0.068)) * R;
  const rimInnerR = (tCfg.rimInnerR ?? (detail === 1 ? 0.72 : 0.74)) * R;
  const rimTipR = (tCfg.rimTipR ?? (detail === 1 ? 0.9 : 0.875)) * R;
  const toothLeanFrac = tCfg.toothLeanFrac ?? 0.85;
  const tongueScale = tCfg.tongueScale ?? 1.0;
  const outerPetalLen = (tCfg.outerPetalLen ?? 0.26) * R;
  const innerPetalLen = (tCfg.innerPetalLen ?? 0.17) * R;

  // =========================================================================
  // 1. SERRATED RIM (108 asymmetric saw teeth as ONE closed path + 36 valley jewels + 0.74R gold ring)
  // =========================================================================
  const dTheta = (Math.PI * 2) / teethCount;
  const rimSegs: string[] = [];
  for (let k = 0; k < teethCount; k++) {
    const a0 = k * dTheta;
    const a1 = (k + 1) * dTheta;
    const leanPos = teethLean === 'forward' ? toothLeanFrac : 1 - toothLeanFrac;
    const aTip = a0 + leanPos * dTheta;
    const aMid = teethLean === 'forward' ? a0 + 0.42 * dTheta : a0 + 0.58 * dTheta;
    const rCtrl = rimInnerR + (rimTipR - rimInnerR) * 0.34;
    const x0 = Math.cos(a0) * rimInnerR;
    const y0 = Math.sin(a0) * rimInnerR;
    const xc = Math.cos(aMid) * rCtrl;
    const yc = Math.sin(aMid) * rCtrl;
    const xt = Math.cos(aTip) * rimTipR;
    const yt = Math.sin(aTip) * rimTipR;
    const x1 = Math.cos(a1) * rimInnerR;
    const y1 = Math.sin(a1) * rimInnerR;
    if (k === 0) {
      rimSegs.push(`M ${f1(x0)} ${f1(y0)}`);
    }
    if (teethLean === 'forward') {
      rimSegs.push(`Q ${f1(xc)} ${f1(yc)}, ${f1(xt)} ${f1(yt)} L ${f1(x1)} ${f1(y1)}`);
    } else {
      rimSegs.push(`L ${f1(xt)} ${f1(yt)} Q ${f1(xc)} ${f1(yc)}, ${f1(x1)} ${f1(y1)}`);
    }
  }
  const serratedRimD = rimSegs.join(' ') + ' Z';
  const rimStrokeW = detail === 1 ? 0.028 * R : 0.006 * R;

  // 36 cream jewel dots at r = 0.80R positioned in the valley recess just below teeth in z-order (detail 3 only)
  const jewelDots: string[] = [];
  if (detail === 3) {
    const jewelCount = 36;
    const rJewel = 0.785 * R;
    const jewelRad = 0.011 * R;
    for (let j = 0; j < jewelCount; j++) {
      const kIdx = j * 3;
      const offsetFrac = teethLean === 'forward' ? 0.12 : 0.88;
      const a = (kIdx + offsetFrac) * dTheta;
      jewelDots.push(
        `<circle class="chakra-detail-3" cx="${f1(Math.cos(a) * rJewel)}" cy="${f1(Math.sin(a) * rJewel)}" r="${f1(jewelRad)}" fill="${CHAKRA_COLORS.cream}" stroke="${CHAKRA_COLORS.gold}" stroke-width="${f1(0.003 * R)}" />`
      );
    }
  }

  // =========================================================================
  // 2. CANONICAL RIBBON + 3 LARGER EYE KNOTS + HEAVY TRAILING BLADE
  // =========================================================================
  const { ribbonD, centerLineD } = buildCanonicalRibbon(R, S, A, wMid, wEnd, detail === 1);
  const armStrokeW = detail === 1 ? 0.034 * R : 0.013 * R;
  const bladeStrokeW = detail === 1 ? 0.036 * R : 0.0155 * R;
  const creamLineW = 0.0038 * R;

  // 3 larger eye knots along long arm stem (0.105R vs v1's 0.085R)
  const eyeLen = 0.105 * R;
  const eyeHalfH = 0.54 * eyeLen;
  const eyeOutlineW = 0.0085 * R;
  const eyeAlmondD = `M ${f1(-0.5 * eyeLen)} 0 Q 0 ${f1(-eyeHalfH)} ${f1(0.5 * eyeLen)} 0 Q 0 ${f1(eyeHalfH)} ${f1(-0.5 * eyeLen)} 0 Z`;

  const eyeDef =
    detail === 1
      ? ''
      : detail === 2
        ? `<g id="dwarka-eye"><path d="${eyeAlmondD}" fill="${CHAKRA_COLORS.cream}" fill-opacity="0.9" stroke="${CHAKRA_COLORS.gold}" stroke-width="${f1(eyeOutlineW)}" stroke-linejoin="round" /></g>`
        : `<g id="dwarka-eye"><path d="${eyeAlmondD}" fill="${CHAKRA_COLORS.cream}" fill-opacity="0.92" stroke="${CHAKRA_COLORS.gold}" stroke-width="${f1(eyeOutlineW)}" stroke-linejoin="round" /><ellipse class="chakra-detail-3" cx="0" cy="0" rx="${f1(0.11 * eyeLen)}" ry="${f1(0.08 * eyeLen)}" fill="${CHAKRA_COLORS.blade}" /></g>`;

  const eyePlacements: Array<{ t: number; sc: number }> = [
    { t: 0.28, sc: 1.0 },
    { t: 0.52, sc: 0.96 },
    { t: 0.76, sc: 0.84 },
  ];
  const eyeUsesMarkup =
    detail === 1
      ? ''
      : eyePlacements
          .map(({ t, sc }) => {
            const p = spinePointAt(t, R, S, A);
            const tg = spineTangentAt(t, R, S, A);
            const deg = (Math.atan2(tg[1], tg[0]) * 180) / Math.PI;
            return `<use href="#dwarka-eye" transform="translate(${f1(p[0])} ${f1(p[1])}) rotate(${f1(deg)}) scale(${sc})" />`;
          })
          .join('');

  const bladeDef = buildBladePrimitive(R, S, A, bladeL, bladeH, bladeStrokeW, detail);

  // =========================================================================
  // 3. 12 FLAME TONGUES BETWEEN LONG ARMS (#dwarka-tongue)
  // =========================================================================
  const tongueCubics: Array<[Pt, Pt, Pt, Pt]> = [
    [[0.2, 0], [0.26, -0.05], [0.34, -0.06], [0.42, -0.045]],
    [[0.42, -0.045], [0.52, -0.025], [0.6, -0.035], [0.68, -0.075]],
    [[0.68, -0.075], [0.665, -0.04], [0.64, -0.01], [0.6, 0.01]],
    [[0.6, 0.01], [0.52, 0.045], [0.4, 0.055], [0.3, 0.04]],
    [[0.3, 0.04], [0.25, 0.03], [0.21, 0.015], [0.2, 0]],
  ];
  const baseTongueAng = Math.PI / N;
  const twirledTonguePts: Pt[] = [];
  for (let c = 0; c < tongueCubics.length; c++) {
    const [q0, q1, q2, q3] = tongueCubics[c];
    const steps = 4;
    for (let st = 0; st < steps; st++) {
      const pt = evalCubic(q0, q1, q2, q3, st / steps);
      twirledTonguePts.push(twirlPoint([pt[0] * R * tongueScale, pt[1] * R * tongueScale], baseTongueAng, R, S));
    }
  }
  twirledTonguePts.push(twirledTonguePts[0]);
  const tongueD =
    `M ${f1(twirledTonguePts[0][0])} ${f1(twirledTonguePts[0][1])}` +
    catmullRomToCubicSegments(twirledTonguePts) +
    ' Z';

  const tongueHiPts: Pt[] = [];
  for (let i = 0; i <= 5; i++) {
    const u = i / 5;
    const rx = (0.28 + u * 0.28) * R * tongueScale;
    const ry = (-0.008 - u * 0.012) * R * tongueScale;
    tongueHiPts.push(twirlPoint([rx, ry], baseTongueAng, R, S));
  }
  const tongueHiD = `M ${f1(tongueHiPts[0][0])} ${f1(tongueHiPts[0][1])}${catmullRomToCubicSegments(tongueHiPts)}`;

  const tMidA = twirlPoint([0.44 * R * tongueScale, -0.004 * R * tongueScale], baseTongueAng, R, S);
  const tMidB = twirlPoint([0.46 * R * tongueScale, -0.005 * R * tongueScale], baseTongueAng, R, S);
  const tongueEyeDeg = (Math.atan2(tMidB[1] - tMidA[1], tMidB[0] - tMidA[0]) * 180) / Math.PI;

  const tongueDef =
    detail === 1
      ? ''
      : [
          `<g id="dwarka-tongue">`,
          `<path d="${tongueD}" fill="${CHAKRA_COLORS.blade}" stroke="${CHAKRA_COLORS.gold}" stroke-width="${f1(0.011 * R)}" stroke-linejoin="round" />`,
          `<path d="${tongueHiD}" fill="none" stroke="${CHAKRA_COLORS.lightGold}" stroke-width="${f1(0.0042 * R)}" stroke-opacity="0.72" stroke-linecap="round" />`,
          `<use href="#dwarka-eye" transform="translate(${f1(tMidA[0])} ${f1(tMidA[1])}) rotate(${f1(tongueEyeDeg)}) scale(0.56)" />`,
          `</g>`,
        ].join('');

  // =========================================================================
  // 4. LOTUS HUB PRIMITIVES (8 outer pointed petals + 8 offset inner petals + 16 dots + cream core)
  // =========================================================================
  const makeHubPetalD = (len: number, halfW: number): string =>
    `M 0 0 C ${f1(len * 0.28)} ${f1(-halfW)}, ${f1(len * 0.68)} ${f1(-halfW * 0.86)}, ${f1(len)} 0 C ${f1(len * 0.68)} ${f1(halfW * 0.86)}, ${f1(len * 0.28)} ${f1(halfW)}, 0 0 Z`;

  const outerHubPetalD = makeHubPetalD(outerPetalLen, outerPetalLen * 0.28);
  const innerHubPetalD = makeHubPetalD(innerPetalLen, innerPetalLen * 0.32);

  const hubPetalDefs =
    detail === 1
      ? ''
      : [
          `<g id="dwarka-hub-outer-petal">`,
          `<path d="${outerHubPetalD}" fill="${CHAKRA_COLORS.blade}" stroke="${CHAKRA_COLORS.gold}" stroke-width="${f1(0.011 * R)}" stroke-linejoin="round" />`,
          `<line x1="${f1(0.055 * R)}" y1="0" x2="${f1(outerPetalLen * 0.86)}" y2="0" stroke="${CHAKRA_COLORS.cream}" stroke-width="${f1(0.0036 * R)}" stroke-opacity="0.86" stroke-linecap="round" />`,
          `</g>`,
          `<g id="dwarka-hub-inner-petal">`,
          `<path d="${innerHubPetalD}" fill="${CHAKRA_COLORS.gold}" fill-opacity="0.25" stroke="${CHAKRA_COLORS.gold}" stroke-width="${f1(0.009 * R)}" stroke-linejoin="round" />`,
          `</g>`,
        ].join('');

  const hubOuterUses =
    detail === 1
      ? ''
      : Array.from({ length: 8 }, (_, k) => `<use href="#dwarka-hub-outer-petal" transform="rotate(${k * 45})" />`).join('');
  const hubInnerUses =
    detail === 1
      ? ''
      : Array.from({ length: 8 }, (_, k) => `<use href="#dwarka-hub-inner-petal" transform="rotate(${k * 45 + 22.5})" />`).join('');

  const hubDotsMarkup =
    detail === 3
      ? Array.from({ length: 16 }, (_, k) => {
          const a = (k / 16) * Math.PI * 2;
          const rDot = 0.09 * R;
          return `<circle class="chakra-detail-3" cx="${f1(Math.cos(a) * rDot)}" cy="${f1(Math.sin(a) * rDot)}" r="${f1(0.007 * R)}" fill="${CHAKRA_COLORS.cream}" />`;
        }).join('')
      : '';

  const hubWisps: string[] = [];
  if (detail === 3) {
    for (let w = 0; w < 12; w++) {
      const a0 = (w / 12) * Math.PI * 2;
      const wPts: Pt[] = [];
      for (let s = 0; s <= 4; s++) {
        const u = s / 4;
        const rr = (0.024 + u * 0.056) * R;
        const aa = a0 - (u * 120 * Math.PI) / 180;
        wPts.push([Math.cos(aa) * rr, Math.sin(aa) * rr]);
      }
      hubWisps.push(
        `<path class="chakra-detail-3" d="M ${f1(wPts[0][0])} ${f1(wPts[0][1])}${catmullRomToCubicSegments(wPts)}" fill="none" stroke="${CHAKRA_COLORS.gold}" stroke-width="${f1(0.0036 * R)}" stroke-opacity="0.88" stroke-linecap="round" />`
      );
    }
  }

  const hubCore =
    detail === 1
      ? `<circle cx="0" cy="0" r="${f1(0.145 * R)}" fill="${CHAKRA_COLORS.cream}" stroke="${CHAKRA_COLORS.gold}" stroke-width="${f1(0.032 * R)}" />`
      : `<circle cx="0" cy="0" r="${f1(0.125 * R)}" fill="url(#dwarka-core-grad)" />${hubWisps.join('')}<circle cx="0" cy="0" r="${f1(0.055 * R)}" fill="${CHAKRA_COLORS.coreInner}" stroke="${CHAKRA_COLORS.lightGold}" stroke-width="${f1(0.004 * R)}" stroke-opacity="0.85" />`;

  const hubGroup =
    detail === 1
      ? hubCore
      : `<g id="dwarka-chakra-hub" data-hub="1">${hubOuterUses}${hubInnerUses}${hubDotsMarkup}${hubCore}</g>`;

  // =========================================================================
  // 5. CYCLIC OVERLAP PATCH CLIPPING WEDGE FOR 12 ARMS
  // =========================================================================
  const clipR = 0.36 * R;
  const clipA0 = (-78 * Math.PI) / 180;
  const clipA1 = (10 * Math.PI) / 180;
  const seamClipD = `M 0 0 L ${f1(Math.cos(clipA0) * clipR)} ${f1(Math.sin(clipA0) * clipR)} A ${f1(clipR)} ${f1(clipR)} 0 0 1 ${f1(Math.cos(clipA1) * clipR)} ${f1(Math.sin(clipA1) * clipR)} Z`;

  // =========================================================================
  // 6. <DEFS> GRADIENTS & CANONICAL SYMBOLS
  // =========================================================================
  const defs = [
    `<defs>`,
    `<radialGradient id="dwarka-outer-glow" cx="50%" cy="50%" r="50%">`,
    `<stop offset="0%" stop-color="${CHAKRA_COLORS.ember}" stop-opacity="0.35" />`,
    `<stop offset="58%" stop-color="${CHAKRA_COLORS.ember}" stop-opacity="0.16" />`,
    `<stop offset="100%" stop-color="${CHAKRA_COLORS.ember}" stop-opacity="0" />`,
    `</radialGradient>`,
    `<radialGradient id="dwarka-ember-body-grad" cx="50%" cy="50%" r="50%">`,
    `<stop offset="0%" stop-color="${CHAKRA_COLORS.emberCenter}" stop-opacity="1" />`,
    `<stop offset="100%" stop-color="${CHAKRA_COLORS.blade}" stop-opacity="1" />`,
    `</radialGradient>`,
    `<linearGradient id="dwarka-blade-grad" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${f1(0.5 * bladeL)}" y2="0">`,
    `<stop offset="0%" stop-color="${CHAKRA_COLORS.deepGold}" stop-opacity="0.22" />`,
    `<stop offset="100%" stop-color="${CHAKRA_COLORS.blade}" stop-opacity="0" />`,
    `</linearGradient>`,
    `<radialGradient id="dwarka-core-grad" cx="50%" cy="50%" r="50%">`,
    `<stop offset="0%" stop-color="${CHAKRA_COLORS.coreInner}" stop-opacity="1" />`,
    `<stop offset="42%" stop-color="${CHAKRA_COLORS.coreMid}" stop-opacity="0.78" />`,
    `<stop offset="100%" stop-color="${CHAKRA_COLORS.coreMid}" stop-opacity="0" />`,
    `</radialGradient>`,
    `<path id="dwarka-stem-fill" d="${ribbonD}" fill="${CHAKRA_COLORS.blade}" />`,
    `<g id="dwarka-stem-stroke">`,
    `<path d="${ribbonD}" fill="none" stroke="${CHAKRA_COLORS.gold}" stroke-width="${f1(armStrokeW)}" stroke-linejoin="round" />`,
    detail >= 2 && centerLineD
      ? `<path d="${centerLineD}" fill="none" stroke="${CHAKRA_COLORS.cream}" stroke-width="${f1(creamLineW)}" stroke-opacity="0.86" stroke-linecap="round" />`
      : '',
    `</g>`,
    eyeDef,
    detail >= 2 ? `<g id="dwarka-stem-eyes">${eyeUsesMarkup}</g>` : '',
    tongueDef,
    bladeDef,
    hubPetalDefs,
    `<clipPath id="dwarka-seam-clip"><path d="${seamClipD}" /></clipPath>`,
    `</defs>`,
  ].join('');

  // =========================================================================
  // 7. ASSEMBLE LAYERS BACK-TO-FRONT
  // =========================================================================
  const anglesDeg = Array.from({ length: N }, (_, i) => Number(((i * 360) / N).toFixed(1)));

  const emberBodyLayer =
    detail === 1
      ? ''
      : `<circle id="dwarka-ember-body" cx="0" cy="0" r="${f1(rimInnerR)}" fill="url(#dwarka-ember-body-grad)" />`;

  const rimLayer = [
    `<g id="dwarka-layer-rim">`,
    jewelDots.join(''),
    `<path d="${serratedRimD}" fill="${detail === 1 ? CHAKRA_COLORS.blade : CHAKRA_COLORS.amberDark}" stroke="${CHAKRA_COLORS.gold}" stroke-width="${f1(rimStrokeW)}" stroke-linejoin="round" />`,
    detail >= 2
      ? `<circle cx="0" cy="0" r="${f1(rimInnerR)}" fill="none" stroke="${CHAKRA_COLORS.gold}" stroke-width="${f1(0.012 * R)}" />`
      : '',
    `</g>`,
  ].join('');

  const tonguesLayer =
    detail === 1
      ? ''
      : `<g id="dwarka-layer-tongues">${anglesDeg
          .map(
            (deg, i) =>
              `<g class="chakra-arm-anim" data-arm-idx="${i}"><use href="#dwarka-tongue" transform="rotate(${deg})" /></g>`
          )
          .join('')}</g>`;

  const ribbonFillsLayer = `<g id="dwarka-layer-ribbon-fills">${anglesDeg
    .map(
      (deg, i) =>
        `<g class="chakra-arm-anim" data-arm-idx="${i}"><use href="#dwarka-stem-fill" transform="rotate(${deg})" /></g>`
    )
    .join('')}</g>`;

  const ribbonStrokesLayer = `<g id="dwarka-layer-ribbon-strokes">${anglesDeg
    .map(
      (deg, i) =>
        `<g class="chakra-arm-anim" data-arm-idx="${i}"><use href="#dwarka-stem-stroke" transform="rotate(${deg})" /></g>`
    )
    .join('')}</g>`;

  const eyesLayer =
    detail === 1
      ? ''
      : `<g id="dwarka-layer-eyes">${anglesDeg
          .map(
            (deg, i) =>
              `<g class="chakra-arm-anim" data-arm-idx="${i}"><use href="#dwarka-stem-eyes" transform="rotate(${deg})" /></g>`
          )
          .join('')}</g>`;

  const seamPatchLayer = `<g id="dwarka-layer-seam" clip-path="url(#dwarka-seam-clip)"><g class="chakra-arm-anim" data-arm-idx="0"><use href="#dwarka-stem-fill" transform="rotate(0)" /><use href="#dwarka-stem-stroke" transform="rotate(0)" />${
    detail >= 2 ? `<use href="#dwarka-stem-eyes" transform="rotate(0)" />` : ''
  }</g></g>`;

  const bladesLayer = `<g id="dwarka-layer-blades">${anglesDeg
    .map(
      (deg, i) =>
        `<g class="chakra-arm-anim" data-arm-idx="${i}"><use href="#dwarka-blade" transform="rotate(${deg})" /></g>`
    )
    .join('')}</g>`;

  const outerWheelGroup = [
    `<g id="dwarka-chakra-rotor"${mirrored ? ' transform="scale(-1,1)"' : ''}>`,
    emberBodyLayer,
    rimLayer,
    tonguesLayer,
    ribbonFillsLayer,
    ribbonStrokesLayer,
    eyesLayer,
    seamPatchLayer,
    bladesLayer,
    `</g>`,
  ].join('');

  const bgGlow =
    detail >= 2
      ? `<circle id="dwarka-chakra-glow" cx="0" cy="0" r="${f1(0.7 * R)}" fill="url(#dwarka-outer-glow)" />`
      : '';

  const ticksMarkup: string[] = [];
  if (includeRing) {
    const r0 = 1.1 * R;
    const r1 = 1.116 * R;
    const tickW = 0.006 * R;
    for (let k = 0; k < ringTicks; k++) {
      const a = -Math.PI / 2 + (k / ringTicks) * Math.PI * 2;
      ticksMarkup.push(
        `<line class="chakra-tick" data-tick="${k}" x1="${f1(Math.cos(a) * r0)}" y1="${f1(Math.sin(a) * r0)}" x2="${f1(Math.cos(a) * r1)}" y2="${f1(Math.sin(a) * r1)}" stroke="${CHAKRA_COLORS.gold}" stroke-width="${f1(k % 9 === 0 ? tickW * 1.35 : tickW)}" stroke-linecap="round" stroke-opacity="0.10" />`
      );
    }
  }
  const ring = includeRing ? `<g id="dwarka-chakra-ring">${ticksMarkup.join('')}</g>` : '';

  const trails = includeTrail
    ? `<g id="dwarka-chakra-trails" style="display:none"><use id="dwarka-chakra-trail-2" href="#dwarka-chakra-rotor" opacity="0.10" /><use id="dwarka-chakra-trail-1" href="#dwarka-chakra-rotor" opacity="0.22" /></g>`
    : '';

  // Unified SVG for standalone asset exports (OG, favicons, Plaza/Flag textures, pixel gates)
  const unifiedSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-500 -500 1000 1000" width="${size}" height="${size}" shape-rendering="geometricPrecision" stroke-linejoin="round" stroke-linecap="round" data-style="v2" data-arms="${N}" data-detail="${detail}" aria-hidden="true">${defs}${bgGlow}${ring}${trails}<g id="dwarka-chakra-spin">${outerWheelGroup}</g>${hubGroup}</svg>`;

  // Composited split SVGs for loader runtime:
  // 1) Static ring + radial glow (tick updates repaint ONLY this tiny SVG, zero invalidation on wheel/hub)
  const glowDefOnly = `<defs><radialGradient id="dwarka-outer-glow-s" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="${CHAKRA_COLORS.ember}" stop-opacity="0.35" /><stop offset="58%" stop-color="${CHAKRA_COLORS.ember}" stop-opacity="0.16" /><stop offset="100%" stop-color="${CHAKRA_COLORS.ember}" stop-opacity="0" /></radialGradient></defs>`;
  const bgGlowSplit =
    detail >= 2
      ? `<circle id="dwarka-chakra-glow" cx="0" cy="0" r="${f1(0.7 * R)}" fill="url(#dwarka-outer-glow-s)" />`
      : '';
  const ringSvg = `<svg id="dwarka-ring-svg" class="dwarka-layer-svg" xmlns="http://www.w3.org/2000/svg" viewBox="-500 -500 1000 1000" width="${size}" height="${size}" shape-rendering="geometricPrecision" stroke-linecap="round" aria-hidden="true">${glowDefOnly}${bgGlowSplit}${ring}</svg>`;

  // 2) Wheel SVG (top-level composited <svg> so WAAPI rotates a cached GPU texture smoothly at 60/120 Hz)
  const wheelDefsSplit = [
    `<defs>`,
    `<radialGradient id="dwarka-ember-body-grad" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="${CHAKRA_COLORS.emberCenter}" stop-opacity="1" /><stop offset="100%" stop-color="${CHAKRA_COLORS.blade}" stop-opacity="1" /></radialGradient>`,
    `<linearGradient id="dwarka-blade-grad" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${f1(0.5 * bladeL)}" y2="0"><stop offset="0%" stop-color="${CHAKRA_COLORS.deepGold}" stop-opacity="0.22" /><stop offset="100%" stop-color="${CHAKRA_COLORS.blade}" stop-opacity="0" /></linearGradient>`,
    `<path id="dwarka-stem-fill" d="${ribbonD}" fill="${CHAKRA_COLORS.blade}" />`,
    `<g id="dwarka-stem-stroke"><path d="${ribbonD}" fill="none" stroke="${CHAKRA_COLORS.gold}" stroke-width="${f1(armStrokeW)}" stroke-linejoin="round" />${
      detail >= 2 && centerLineD
        ? `<path d="${centerLineD}" fill="none" stroke="${CHAKRA_COLORS.cream}" stroke-width="${f1(creamLineW)}" stroke-opacity="0.86" stroke-linecap="round" />`
        : ''
    }</g>`,
    eyeDef,
    detail >= 2 ? `<g id="dwarka-stem-eyes">${eyeUsesMarkup}</g>` : '',
    tongueDef,
    bladeDef,
    `<clipPath id="dwarka-seam-clip"><path d="${seamClipD}" /></clipPath>`,
    `</defs>`,
  ].join('');
  const internalTrail = includeTrail
    ? `<g id="dwarka-chakra-trails" class="dwarka-spin-trail"><use id="dwarka-chakra-trail-2" href="#dwarka-chakra-rotor" transform="rotate(-5.2)" opacity="0.09" /><use id="dwarka-chakra-trail-1" href="#dwarka-chakra-rotor" transform="rotate(-2.4)" opacity="0.18" /></g>`
    : '';
  const wheelSvg = `<svg id="dwarka-wheel-svg" class="dwarka-layer-svg dwarka-gpu-spin" xmlns="http://www.w3.org/2000/svg" viewBox="-500 -500 1000 1000" width="${size}" height="${size}" shape-rendering="geometricPrecision" stroke-linejoin="round" stroke-linecap="round" data-style="v2" data-arms="${N}" data-detail="${detail}" aria-hidden="true">${wheelDefsSplit}<g id="dwarka-chakra-spin">${internalTrail}${outerWheelGroup}</g></svg>`;

  // 3) Independent Lotus Hub SVG (counter-rotates smoothly on its own GPU compositor layer)
  const hubDefsSplit = [
    `<defs>`,
    `<radialGradient id="dwarka-core-grad-s" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="${CHAKRA_COLORS.coreInner}" stop-opacity="1" /><stop offset="42%" stop-color="${CHAKRA_COLORS.coreMid}" stop-opacity="0.78" /><stop offset="100%" stop-color="${CHAKRA_COLORS.coreMid}" stop-opacity="0" /></radialGradient>`,
    hubPetalDefs,
    `</defs>`,
  ].join('');
  const hubGroupSplit = hubGroup.replace('#dwarka-core-grad', '#dwarka-core-grad-s');
  const hubSvg =
    detail === 1
      ? ''
      : `<svg id="dwarka-hub-svg" class="dwarka-layer-svg dwarka-gpu-spin" xmlns="http://www.w3.org/2000/svg" viewBox="-500 -500 1000 1000" width="${size}" height="${size}" shape-rendering="geometricPrecision" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${hubDefsSplit}${hubGroupSplit}</svg>`;

  return { ringSvg, wheelSvg, hubSvg, unifiedSvg };
}

/**
 * Legacy v1 pinwheel artwork preserved cleanly for rollback via CHAKRA_STYLE = 'v1'.
 */
function buildChakraV1(config: BuildChakraConfig): string {
  const detail = resolveDetailLevel(config);
  const rawArms = config.N ?? config.arms ?? 11;
  const N = detail === 1 ? 8 : Math.max(9, Math.min(13, Math.round(rawArms)));
  const size = Math.max(16, Math.round(config.size ?? 640));
  const mirrored = Boolean(config.MIRROR);
  const ringTicks = Math.max(12, Math.round(config.ringTicks ?? 108));
  const includeRing = config.includeRing ?? detail === 3;
  const includeTrail = config.includeTrail ?? detail === 3;

  const tCfg = config.tuning ?? {};
  const R = CHAKRA_VIEWBOX_R;
  const S = tCfg.S ?? (detail === 1 ? 1.35 : 1.9);
  const A = tCfg.A ?? 0.075;
  const wMid = tCfg.wMid ?? (detail === 1 ? 0.08 : 0.052);
  const wEnd = tCfg.wEnd ?? (detail === 1 ? 0.042 : 0.026);
  const bladeL = (tCfg.bladeL ?? (detail === 1 ? 0.31 : 0.255)) * R;
  const bladeH = (tCfg.bladeH ?? (detail === 1 ? 0.088 : 0.068)) * R;
  const petalScale = tCfg.petalScale ?? 1.18;

  const { ribbonD, centerLineD } = buildCanonicalRibbon(R, S, A, wMid, wEnd, detail === 1);
  const armStrokeW = detail === 1 ? 0.026 * R : 0.013 * R;
  const bladeStrokeW = detail === 1 ? 0.026 * R : 0.0155 * R;
  const creamLineW = 0.0038 * R;

  const eyeLen = 0.085 * R;
  const eyeHalfH = 0.55 * eyeLen;
  const eyeOutlineW = 0.008 * R;
  const eyeAlmondD = `M ${f1(-0.5 * eyeLen)} 0 Q 0 ${f1(-eyeHalfH)} ${f1(0.5 * eyeLen)} 0 Q 0 ${f1(eyeHalfH)} ${f1(-0.5 * eyeLen)} 0 Z`;

  const eyeDef =
    detail === 1
      ? ''
      : detail === 2
        ? `<g id="dwarka-eye"><path d="${eyeAlmondD}" fill="${CHAKRA_COLORS.cream}" fill-opacity="0.9" stroke="${CHAKRA_COLORS.gold}" stroke-width="${f1(eyeOutlineW)}" stroke-linejoin="round" /></g>`
        : `<g id="dwarka-eye"><path d="${eyeAlmondD}" fill="${CHAKRA_COLORS.cream}" fill-opacity="0.9" stroke="${CHAKRA_COLORS.gold}" stroke-width="${f1(eyeOutlineW)}" stroke-linejoin="round" /><ellipse cx="0" cy="0" rx="${f1(0.11 * eyeLen)}" ry="${f1(0.08 * eyeLen)}" fill="${CHAKRA_COLORS.blade}" /></g>`;

  const eyePlacements: Array<{ t: number; sc: number }> = [
    { t: 0.2, sc: 1.0 },
    { t: 0.4, sc: 1.0 },
    { t: 0.6, sc: 1.0 },
    { t: 0.82, sc: 0.7 },
  ];
  const eyeUsesMarkup =
    detail === 1
      ? ''
      : eyePlacements
          .map(({ t, sc }) => {
            const p = spinePointAt(t, R, S, A);
            const tg = spineTangentAt(t, R, S, A);
            const deg = (Math.atan2(tg[1], tg[0]) * 180) / Math.PI;
            return `<use href="#dwarka-eye" transform="translate(${f1(p[0])} ${f1(p[1])}) rotate(${f1(deg)}) scale(${sc})" />`;
          })
          .join('');

  const bladeDef = buildBladePrimitive(R, S, A, bladeL, bladeH, bladeStrokeW, detail);

  const petalCubics: Array<[Pt, Pt, Pt, Pt]> = [
    [[0.12, 0], [0.16, -0.14], [0.3, -0.22], [0.42, -0.19]],
    [[0.42, -0.19], [0.48, -0.17], [0.5, -0.21], [0.55, -0.18]],
    [[0.55, -0.18], [0.62, -0.14], [0.68, -0.06], [0.66, 0.0]],
    [[0.66, 0.0], [0.68, 0.07], [0.62, 0.15], [0.55, 0.17]],
    [[0.55, 0.17], [0.5, 0.2], [0.48, 0.16], [0.42, 0.18]],
    [[0.42, 0.18], [0.3, 0.22], [0.16, 0.14], [0.12, 0]],
  ];
  const basePetalGap = Math.PI / N;
  const twirledPetalPts: Pt[] = [];
  for (let c = 0; c < petalCubics.length; c++) {
    const [q0, q1, q2, q3] = petalCubics[c];
    for (let st = 0; st < 4; st++) {
      const pt = evalCubic(q0, q1, q2, q3, st / 4);
      twirledPetalPts.push(twirlPoint([pt[0] * R * petalScale, pt[1] * R * petalScale], basePetalGap, R, S));
    }
  }
  twirledPetalPts.push(twirledPetalPts[0]);
  const petalD =
    `M ${f1(twirledPetalPts[0][0])} ${f1(twirledPetalPts[0][1])}` +
    catmullRomToCubicSegments(twirledPetalPts) +
    ' Z';

  const makePetalWisp = (ySign: number): string => {
    const rawWisp: Pt[] = [];
    for (let i = 0; i <= 6; i++) {
      const u = i / 6;
      const rx = (0.24 + u * 0.28) * R * petalScale;
      const ry = (ySign * 0.055 + Math.sin(u * Math.PI * 1.5) * 0.025 * ySign) * R * petalScale;
      rawWisp.push(twirlPoint([rx, ry], basePetalGap, R, S));
    }
    return `<path d="M ${f1(rawWisp[0][0])} ${f1(rawWisp[0][1])}${catmullRomToCubicSegments(rawWisp)}" fill="none" stroke="${CHAKRA_COLORS.gold}" stroke-width="${f1(0.0045 * R)}" stroke-opacity="0.7" stroke-linecap="round" />`;
  };

  const petalDef =
    detail === 1
      ? ''
      : detail === 2
        ? `<g id="dwarka-petal"><path d="${petalD}" fill="none" stroke="${CHAKRA_COLORS.gold}" stroke-width="${f1(0.008 * R)}" stroke-opacity="0.85" stroke-linejoin="round" /></g>`
        : `<g id="dwarka-petal"><path d="${petalD}" fill="url(#dwarka-petal-grad)" stroke="${CHAKRA_COLORS.gold}" stroke-width="${f1(0.008 * R)}" stroke-opacity="0.85" stroke-linejoin="round" />${makePetalWisp(-1)}${makePetalWisp(1)}</g>`;

  const clipR = 0.36 * R;
  const clipA0 = (-78 * Math.PI) / 180;
  const clipA1 = (10 * Math.PI) / 180;
  const seamClipD = `M 0 0 L ${f1(Math.cos(clipA0) * clipR)} ${f1(Math.sin(clipA0) * clipR)} A ${f1(clipR)} ${f1(clipR)} 0 0 1 ${f1(Math.cos(clipA1) * clipR)} ${f1(Math.sin(clipA1) * clipR)} Z`;

  const microWisps: string[] = [];
  if (detail === 3) {
    for (let w = 0; w < 14; w++) {
      const a0 = (w / 14) * Math.PI * 2;
      const wPts: Pt[] = [];
      for (let s = 0; s <= 5; s++) {
        const u = s / 5;
        const r = (0.04 + u * 0.1) * R;
        const a = a0 - (u * 140 * Math.PI) / 180;
        wPts.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
      microWisps.push(
        `<path d="M ${f1(wPts[0][0])} ${f1(wPts[0][1])}${catmullRomToCubicSegments(wPts)}" fill="none" stroke="${CHAKRA_COLORS.gold}" stroke-width="${f1(0.004 * R)}" stroke-opacity="0.86" stroke-linecap="round" />`
      );
    }
  }

  const centerLayer =
    detail === 1
      ? `<circle cx="0" cy="0" r="${f1(0.11 * R)}" fill="${CHAKRA_COLORS.cream}" stroke="${CHAKRA_COLORS.gold}" stroke-width="${f1(0.014 * R)}" />`
      : detail === 2
        ? `<circle cx="0" cy="0" r="${f1(0.065 * R)}" fill="${CHAKRA_COLORS.cream}" stroke="${CHAKRA_COLORS.gold}" stroke-width="${f1(0.01 * R)}" />`
        : `<circle cx="0" cy="0" r="${f1(0.22 * R)}" fill="url(#dwarka-core-grad)" />${microWisps.join('')}<circle cx="0" cy="0" r="${f1(0.055 * R)}" fill="${CHAKRA_COLORS.coreInner}" />`;

  const defs = [
    `<defs>`,
    `<radialGradient id="dwarka-outer-glow" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="${CHAKRA_COLORS.gold}" stop-opacity="0.10" /><stop offset="100%" stop-color="${CHAKRA_COLORS.gold}" stop-opacity="0" /></radialGradient>`,
    `<radialGradient id="dwarka-petal-grad" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="${f1(0.75 * R)}"><stop offset="16%" stop-color="${CHAKRA_COLORS.petalLitInner}" stop-opacity="0.96" /><stop offset="100%" stop-color="#221405" stop-opacity="0.92" /></radialGradient>`,
    `<linearGradient id="dwarka-blade-grad" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${f1(0.5 * bladeL)}" y2="0"><stop offset="0%" stop-color="${CHAKRA_COLORS.deepGold}" stop-opacity="0.22" /><stop offset="100%" stop-color="${CHAKRA_COLORS.blade}" stop-opacity="0" /></linearGradient>`,
    `<radialGradient id="dwarka-core-grad" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="${CHAKRA_COLORS.coreInner}" stop-opacity="1" /><stop offset="100%" stop-color="${CHAKRA_COLORS.coreMid}" stop-opacity="0" /></radialGradient>`,
    `<path id="dwarka-stem-fill" d="${ribbonD}" fill="${CHAKRA_COLORS.blade}" />`,
    `<g id="dwarka-stem-stroke"><path d="${ribbonD}" fill="none" stroke="${CHAKRA_COLORS.gold}" stroke-width="${f1(armStrokeW)}" stroke-linejoin="round" />${
      detail >= 2 && centerLineD
        ? `<path d="${centerLineD}" fill="none" stroke="${CHAKRA_COLORS.cream}" stroke-width="${f1(creamLineW)}" stroke-opacity="0.85" stroke-linecap="round" />`
        : ''
    }</g>`,
    eyeDef,
    detail >= 2 ? `<g id="dwarka-stem-eyes">${eyeUsesMarkup}</g>` : '',
    petalDef,
    bladeDef,
    `<clipPath id="dwarka-seam-clip"><path d="${seamClipD}" /></clipPath>`,
    `</defs>`,
  ].join('');

  const anglesDeg = Array.from({ length: N }, (_, i) => Number(((i * 360) / N).toFixed(1)));
  const petalsLayer =
    detail === 1
      ? ''
      : `<g id="dwarka-layer-petals">${anglesDeg
          .map((deg, i) => `<g class="chakra-arm-anim" data-arm-idx="${i}"><use href="#dwarka-petal" transform="rotate(${deg})" /></g>`)
          .join('')}</g>`;
  const ribbonFillsLayer = `<g id="dwarka-layer-ribbon-fills">${anglesDeg
    .map((deg, i) => `<g class="chakra-arm-anim" data-arm-idx="${i}"><use href="#dwarka-stem-fill" transform="rotate(${deg})" /></g>`)
    .join('')}</g>`;
  const ribbonStrokesLayer = `<g id="dwarka-layer-ribbon-strokes">${anglesDeg
    .map((deg, i) => `<g class="chakra-arm-anim" data-arm-idx="${i}"><use href="#dwarka-stem-stroke" transform="rotate(${deg})" /></g>`)
    .join('')}</g>`;
  const eyesLayer =
    detail === 1
      ? ''
      : `<g id="dwarka-layer-eyes">${anglesDeg
          .map((deg, i) => `<g class="chakra-arm-anim" data-arm-idx="${i}"><use href="#dwarka-stem-eyes" transform="rotate(${deg})" /></g>`)
          .join('')}</g>`;
  const seamPatchLayer = `<g id="dwarka-layer-seam" clip-path="url(#dwarka-seam-clip)"><g class="chakra-arm-anim" data-arm-idx="0"><use href="#dwarka-stem-fill" transform="rotate(0)" /><use href="#dwarka-stem-stroke" transform="rotate(0)" />${
    detail >= 2 ? `<use href="#dwarka-stem-eyes" transform="rotate(0)" />` : ''
  }</g></g>`;
  const bladesLayer = `<g id="dwarka-layer-blades">${anglesDeg
    .map((deg, i) => `<g class="chakra-arm-anim" data-arm-idx="${i}"><use href="#dwarka-blade" transform="rotate(${deg})" /></g>`)
    .join('')}</g>`;

  const rotorGroup = `<g id="dwarka-chakra-rotor"${mirrored ? ' transform="scale(-1,1)"' : ''}>${petalsLayer}${ribbonFillsLayer}${ribbonStrokesLayer}${eyesLayer}${seamPatchLayer}${bladesLayer}${centerLayer}</g>`;
  const bgGlow = detail === 3 ? `<circle id="dwarka-chakra-glow" cx="0" cy="0" r="${f1(1.4 * R)}" fill="url(#dwarka-outer-glow)" />` : '';

  const ticksMarkup: string[] = [];
  if (includeRing) {
    const r0 = 1.12 * R;
    const r1 = 1.148 * R;
    const tickW = 0.006 * R;
    for (let k = 0; k < ringTicks; k++) {
      const a = -Math.PI / 2 + (k / ringTicks) * Math.PI * 2;
      ticksMarkup.push(
        `<line class="chakra-tick" data-tick="${k}" x1="${f1(Math.cos(a) * r0)}" y1="${f1(Math.sin(a) * r0)}" x2="${f1(Math.cos(a) * r1)}" y2="${f1(Math.sin(a) * r1)}" stroke="${CHAKRA_COLORS.gold}" stroke-width="${f1(k % 9 === 0 ? tickW * 1.35 : tickW)}" stroke-linecap="round" stroke-opacity="0.12" />`
      );
    }
  }
  const ring = includeRing ? `<g id="dwarka-chakra-ring">${ticksMarkup.join('')}</g>` : '';
  const trails = includeTrail
    ? `<g id="dwarka-chakra-trails" style="display:none"><use id="dwarka-chakra-trail-2" href="#dwarka-chakra-rotor" opacity="0.10" /><use id="dwarka-chakra-trail-1" href="#dwarka-chakra-rotor" opacity="0.22" /></g>`
    : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-500 -500 1000 1000" width="${size}" height="${size}" shape-rendering="geometricPrecision" stroke-linejoin="round" stroke-linecap="round" data-style="v1" data-arms="${N}" data-detail="${detail}" aria-hidden="true">${defs}${bgGlow}${ring}${trails}<g id="dwarka-chakra-spin">${rotorGroup}</g></svg>`;
}
