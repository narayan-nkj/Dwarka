export type ChakraDetailLevel = 'full' | 'emblem' | 'favicon';

export interface BuildChakraConfig {
  /** Number of spiral arms / blades (9 to 13 on full/emblem, default 11). */
  N?: number;
  /** Alias for `N` preserved for backwards compatibility. */
  arms?: number;
  /** Viewport SVG box render size attribute (default 640). */
  size?: number;
  /** Detail level: 3 = loader, 2 = flag/plaza/OG emblem, 1 = favicon. */
  detail?: 1 | 2 | 3;
  /** Legacy alias for `detail` preserved for backwards compatibility. */
  detailLevel?: ChakraDetailLevel;
  /** Flip artwork horizontally together with spin direction (default false). */
  MIRROR?: boolean;
  /** Progress ring tick count (default 108). */
  ringTicks?: number;
  /** Whether to include static 108-tick outer ring (default true on detail 3). */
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
  petalLitInner: '#3A2508',
  petalLitOuter: '#120B03',
  ember: '#4A2E0A',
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

/** Ribbon half-width w(t)/2 profile anchored to w(0)=0.014R, w(0.30)=0.052R, w(1)=0.026R. */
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

/**
 * Pure, deterministic parametric Sudarshana Chakra SVG mandala builder.
 * Generates bold tattoo-flash vector geometry in viewBox "-500 -500 1000 1000" (R = 420)
 * using reusable <defs> arm, petal & eye primitives repeated with <use transform="rotate(...)">.
 */
export function buildChakra(config: BuildChakraConfig = {}): string {
  const detail = resolveDetailLevel(config);
  const rawArms = config.N ?? config.arms ?? 11;
  const N = detail === 1 ? 8 : Math.max(9, Math.min(13, Math.round(rawArms)));
  const size = Math.max(16, Math.round(config.size ?? 640));
  const mirrored = Boolean(config.MIRROR);
  const ringTicks = Math.max(12, Math.round(config.ringTicks ?? 108));
  const includeRing = config.includeRing ?? detail === 3;
  const includeTrail = config.includeTrail ?? detail === 3;

  const tCfg = config.tuning ?? {};
  const R = CHAKRA_VIEWBOX_R; // 420 units in [-500..500]
  const S = tCfg.S ?? (detail === 1 ? 1.35 : 1.9);
  const A = tCfg.A ?? 0.075;
  const wMid = tCfg.wMid ?? (detail === 1 ? 0.08 : 0.052);
  const wEnd = tCfg.wEnd ?? (detail === 1 ? 0.042 : 0.026);
  const bladeL = (tCfg.bladeL ?? (detail === 1 ? 0.31 : 0.255)) * R;
  const bladeH = (tCfg.bladeH ?? (detail === 1 ? 0.088 : 0.068)) * R;
  const petalScale = tCfg.petalScale ?? 1.18;

  // =========================================================================
  // 1. CANONICAL RIBBON SPINE (64 samples -> simplified <= 22 Catmull-Rom cubics per side)
  // =========================================================================
  const rawSamples = 64;
  const keepStep = 3; // 22 points -> 21 cubic Beziers per side (<= 24 segments limit)
  const leftEdgePts: Pt[] = [];
  const rightEdgePts: Pt[] = [];
  const spineCenterPts: Pt[] = [];

  for (let s = 0; s <= rawSamples; s++) {
    const t = s / rawSamples;
    if (s % keepStep !== 0 && s !== rawSamples) continue;
    const sp = spinePointAt(t, R, S, A);
    const tang = spineTangentAt(t, R, S, A);
    const nx = -tang[1]; // +90 deg clockwise normal
    const ny = tang[0];
    const hw = ribbonWidthAt(t, R, wMid, wEnd, detail === 1) * 0.5;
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

  const armStrokeW = detail === 1 ? 0.026 * R : 0.013 * R; // bold >= 0.013R outline (~1.5px at 32px)
  const bladeStrokeW = detail === 1 ? 0.026 * R : 0.0155 * R;
  const creamLineW = 0.0038 * R;

  // =========================================================================
  // 2. CANONICAL EYE KNOT (#dwarka-eye) + 4 POSITIONS ON CANONICAL ARM
  // =========================================================================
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

  // =========================================================================
  // 3. CANONICAL HEAVY TRAILING BLADE (#dwarka-blade) AT t = 1
  // =========================================================================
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

  const bladeDef = [
    `<g id="dwarka-blade" transform="translate(${f1(endPt[0])} ${f1(endPt[1])}) rotate(${f1(endDeg)})">`,
    `<path d="${bladePathD}" fill="${CHAKRA_COLORS.blade}" />`,
    detail >= 2 ? `<path d="${bladePathD}" fill="url(#dwarka-blade-grad)" />` : '',
    `<path d="${bladePathD}" fill="none" stroke="${CHAKRA_COLORS.gold}" stroke-width="${f1(bladeStrokeW)}" stroke-linejoin="round" />`,
    detail >= 2
      ? `<path d="${bladeHighlightD}" fill="none" stroke="${CHAKRA_COLORS.lightGold}" stroke-width="${f1(0.0055 * R)}" stroke-opacity="0.68" stroke-linecap="round" />` +
        `<path d="${bladeFoldD}" fill="none" stroke="${CHAKRA_COLORS.gold}" stroke-width="${f1(0.005 * R)}" stroke-opacity="0.78" stroke-linecap="round" />`
      : '',
    `</g>`,
  ].join('');

  // =========================================================================
  // 4. CANONICAL SCALLOPED SPIRAL PETAL (#dwarka-petal) WITH EMBER + 2 WISPS
  // =========================================================================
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
    const subSteps = 4; // 6 * 4 = 24 smooth anchor points around scalloped contour
    for (let st = 0; st < subSteps; st++) {
      const pt = evalCubic(q0, q1, q2, q3, st / subSteps);
      const scaled: Pt = [pt[0] * R * petalScale, pt[1] * R * petalScale];
      twirledPetalPts.push(twirlPoint(scaled, basePetalGap, R, S));
    }
  }
  // Close smooth cubic contour back to start
  twirledPetalPts.push(twirledPetalPts[0]);
  const petalD =
    `M ${f1(twirledPetalPts[0][0])} ${f1(twirledPetalPts[0][1])}` +
    catmullRomToCubicSegments(twirledPetalPts) +
    ' Z';

  // Two twirled S-curve flame wisps inside each petal (detail 3 only)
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

  // =========================================================================
  // 5. CYCLIC OVERLAP PATCH CLIPPING WEDGE (Inner arm 0 weaving cleanly over N-1)
  // =========================================================================
  // Covers arm 0's inner root crossing sector (-78° to +10° out to 0.36R) cleanly without bisecting any eye knot
  const clipR = 0.36 * R;
  const clipA0 = (-78 * Math.PI) / 180;
  const clipA1 = (10 * Math.PI) / 180;
  const seamClipD = `M 0 0 L ${f1(Math.cos(clipA0) * clipR)} ${f1(Math.sin(clipA0) * clipR)} A ${f1(clipR)} ${f1(clipR)} 0 0 1 ${f1(Math.cos(clipA1) * clipR)} ${f1(Math.sin(clipA1) * clipR)} Z`;

  // =========================================================================
  // 6. CENTER BURST, 14 MICRO-WISPS & 3 THIN SPIRAL LINES
  // =========================================================================
  const microWisps: string[] = [];
  if (detail === 3) {
    for (let w = 0; w < 14; w++) {
      const a0 = (w / 14) * Math.PI * 2;
      const wPts: Pt[] = [];
      for (let s = 0; s <= 5; s++) {
        const u = s / 5;
        const r = (0.04 + u * 0.10) * R;
        const a = a0 - (u * 140 * Math.PI) / 180; // trails spiral direction
        wPts.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
      microWisps.push(
        `<path d="M ${f1(wPts[0][0])} ${f1(wPts[0][1])}${catmullRomToCubicSegments(wPts)}" fill="none" stroke="${CHAKRA_COLORS.gold}" stroke-width="${f1(0.004 * R)}" stroke-opacity="0.86" stroke-linecap="round" />`
      );
    }
    for (let ringIdx = 0; ringIdx < 3; ringIdx++) {
      const r0 = (0.032 + ringIdx * 0.022) * R;
      const spPts: Pt[] = [];
      for (let s = 0; s <= 12; s++) {
        const u = s / 12;
        const a = ringIdx * 2.1 + u * Math.PI * 1.45;
        const rr = r0 * (1 + u * 0.35);
        spPts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
      }
      microWisps.push(
        `<path d="M ${f1(spPts[0][0])} ${f1(spPts[0][1])}${catmullRomToCubicSegments(spPts)}" fill="none" stroke="${CHAKRA_COLORS.cream}" stroke-width="${f1(0.0025 * R)}" stroke-opacity="0.52" stroke-linecap="round" />`
      );
    }
  }

  const centerLayer =
    detail === 1
      ? `<circle cx="0" cy="0" r="${f1(0.11 * R)}" fill="${CHAKRA_COLORS.cream}" stroke="${CHAKRA_COLORS.gold}" stroke-width="${f1(0.014 * R)}" />`
      : detail === 2
        ? `<circle cx="0" cy="0" r="${f1(0.065 * R)}" fill="${CHAKRA_COLORS.cream}" stroke="${CHAKRA_COLORS.gold}" stroke-width="${f1(0.01 * R)}" />`
        : `<g style="mix-blend-mode:screen"><circle cx="0" cy="0" r="${f1(0.22 * R)}" fill="url(#dwarka-core-grad)" />${microWisps.join('')}<circle cx="0" cy="0" r="${f1(0.055 * R)}" fill="${CHAKRA_COLORS.coreInner}" /></g>`;

  // =========================================================================
  // 7. GRADIENTS + <DEFS> CANONICAL PRIMITIVES
  // =========================================================================
  const defs = [
    `<defs>`,
    `<radialGradient id="dwarka-outer-glow" cx="50%" cy="50%" r="50%">`,
    `<stop offset="0%" stop-color="${CHAKRA_COLORS.gold}" stop-opacity="0.10" />`,
    `<stop offset="55%" stop-color="${CHAKRA_COLORS.deepGold}" stop-opacity="0.04" />`,
    `<stop offset="100%" stop-color="${CHAKRA_COLORS.gold}" stop-opacity="0" />`,
    `</radialGradient>`,
    `<radialGradient id="dwarka-petal-grad" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="${f1(0.75 * R)}">`,
    `<stop offset="16%" stop-color="${CHAKRA_COLORS.petalLitInner}" stop-opacity="0.96" />`,
    `<stop offset="56%" stop-color="${CHAKRA_COLORS.ember}" stop-opacity="0.78" />`,
    `<stop offset="100%" stop-color="#221405" stop-opacity="0.92" />`,
    `</radialGradient>`,
    `<linearGradient id="dwarka-blade-grad" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${f1(0.5 * L)}" y2="0">`,
    `<stop offset="0%" stop-color="${CHAKRA_COLORS.deepGold}" stop-opacity="0.22" />`,
    `<stop offset="100%" stop-color="${CHAKRA_COLORS.blade}" stop-opacity="0" />`,
    `</linearGradient>`,
    `<radialGradient id="dwarka-core-grad" cx="50%" cy="50%" r="50%">`,
    `<stop offset="0%" stop-color="${CHAKRA_COLORS.coreInner}" stop-opacity="1" />`,
    `<stop offset="28%" stop-color="${CHAKRA_COLORS.coreMid}" stop-opacity="0.88" />`,
    `<stop offset="100%" stop-color="${CHAKRA_COLORS.coreMid}" stop-opacity="0" />`,
    `</radialGradient>`,
    `<path id="dwarka-stem-fill" d="${ribbonD}" fill="${CHAKRA_COLORS.blade}" />`,
    `<g id="dwarka-stem-stroke">`,
    `<path d="${ribbonD}" fill="none" stroke="${CHAKRA_COLORS.gold}" stroke-width="${f1(armStrokeW)}" stroke-linejoin="round" />`,
    detail >= 2 && centerLineD
      ? `<path d="${centerLineD}" fill="none" stroke="${CHAKRA_COLORS.cream}" stroke-width="${f1(creamLineW)}" stroke-opacity="0.85" stroke-linecap="round" />`
      : '',
    `</g>`,
    eyeDef,
    detail >= 2 ? `<g id="dwarka-stem-eyes">${eyeUsesMarkup}</g>` : '',
    petalDef,
    bladeDef,
    `<clipPath id="dwarka-seam-clip"><path d="${seamClipD}" /></clipPath>`,
    `</defs>`,
  ].join('');

  // =========================================================================
  // 8. ASSEMBLE LAYERED MANDALA ROTOR (<use transform="rotate(...)"> REUSE)
  // =========================================================================
  const anglesDeg = Array.from({ length: N }, (_, i) => Number(((i * 360) / N).toFixed(1)));

  const petalsLayer =
    detail === 1
      ? ''
      : `<g id="dwarka-layer-petals">${anglesDeg
          .map(
            (deg, i) =>
              `<g class="chakra-arm-anim" data-arm-idx="${i}"><use href="#dwarka-petal" transform="rotate(${deg})" /></g>`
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

  const rotorGroup = [
    `<g id="dwarka-chakra-rotor"${mirrored ? ' transform="scale(-1,1)"' : ''}>`,
    petalsLayer,
    ribbonFillsLayer,
    ribbonStrokesLayer,
    eyesLayer,
    seamPatchLayer,
    bladesLayer,
    centerLayer,
    `</g>`,
  ].join('');

  // =========================================================================
  // 9. NON-ROTATING GLOW, STATIC 108-TICK RING & TRAIL COPIES
  // =========================================================================
  const bgGlow =
    detail === 3
      ? `<circle id="dwarka-chakra-glow" cx="0" cy="0" r="${f1(1.4 * R)}" fill="url(#dwarka-outer-glow)" />`
      : '';

  const ticksMarkup: string[] = [];
  if (includeRing) {
    const r0 = 1.12 * R; // 470.4 inside [-500..500]
    const r1 = 1.148 * R; // 482.2 cleanly inside 500
    const tickW = 0.006 * R; // 2.5 units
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

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-500 -500 1000 1000" width="${size}" height="${size}" shape-rendering="geometricPrecision" data-arms="${N}" data-detail="${detail}" aria-hidden="true">${defs}${bgGlow}${ring}${trails}<g id="dwarka-chakra-spin">${rotorGroup}</g></svg>`;
}
