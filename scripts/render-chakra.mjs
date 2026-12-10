import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const QA_CHAKRA = path.join(ROOT, 'qa', 'chakra');
const PUBLIC_DIR = path.join(ROOT, 'public');

fs.mkdirSync(QA_CHAKRA, { recursive: true });
fs.mkdirSync(PUBLIC_DIR, { recursive: true });

const requirePw = createRequire('/Users/narayanjha/.npm/_npx/e41f203b7505f1fb/package.json');
const { chromium } = requirePw('playwright');
const requireLocal = createRequire(import.meta.url);
const ts = requireLocal('typescript');

function loadTsModule(relPath) {
  const src = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
  const transpiled = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const mod = { exports: {} };
  const fn = new Function('exports', 'require', 'module', transpiled.outputText);
  fn(mod.exports, requireLocal, mod);
  return mod.exports;
}

const { buildChakra } = loadTsModule('src/loader/buildChakra.ts');
const { renderDwarkaWordmarkSvg } = loadTsModule('src/loader/wordmark.ts');

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {}
    await sleep(150);
  }
  throw new Error('Preview server timed out');
}

async function main() {
  const port = 4184;
  const baseUrl = `http://127.0.0.1:${port}`;
  const server = spawn('npx', ['vite', 'preview', '--port', String(port), '--host', '127.0.0.1', '--strictPort'], {
    cwd: ROOT,
    stdio: 'ignore',
  });

  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-webgl', '--ignore-gpu-blocklist'],
  });

  try {
    await waitForServer(baseUrl);

    // 1. Isolated SVG renders (1200px, 640px for gate audit, 256px, 150px, 32px, 180px favicon PNGs + wordmark & OG preview)
    const svg1200 = buildChakra({ CHAKRA_STYLE: 'v2', N: 12, size: 1200, detail: 3, includeRing: false, includeTrail: false });
    const svg640 = buildChakra({ CHAKRA_STYLE: 'v2', N: 12, size: 640, detail: 3, includeRing: false, includeTrail: false });
    const svg256 = buildChakra({ CHAKRA_STYLE: 'v2', N: 12, size: 256, detail: 2, includeRing: true, includeTrail: false });
    const svg150 = buildChakra({ CHAKRA_STYLE: 'v2', N: 12, size: 150, detail: 2, includeRing: true, includeTrail: false });
    const svg32 = buildChakra({ CHAKRA_STYLE: 'v2', N: 8, size: 32, detail: 1, includeRing: false, includeTrail: false });
    const svg180 = buildChakra({ CHAKRA_STYLE: 'v2', N: 8, size: 180, detail: 1, includeRing: false, includeTrail: false });
    const wordmark200Svg = renderDwarkaWordmarkSvg();

    const renderIso = async (htmlContent, width, height, outPath) => {
      const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      await page.setContent(htmlContent);
      await page.screenshot({ path: outPath });
      await ctx.close();
    };

    const wrapSvg = (markup, w, h) =>
      `<!doctype html><html><body style="margin:0;background:#000000;display:grid;place-items:center;width:${w}px;height:${h}px">${markup}</body></html>`;

    await renderIso(wrapSvg(svg1200, 1200, 1200), 1200, 1200, path.join(QA_CHAKRA, 'chakra-v2-1200.png'));
    await renderIso(wrapSvg(svg256, 256, 256), 256, 256, path.join(QA_CHAKRA, 'chakra-v2-256.png'));
    await renderIso(wrapSvg(svg150, 150, 150), 150, 150, path.join(QA_CHAKRA, 'chakra-v2-150.png'));
    await renderIso(wrapSvg(svg32, 32, 32), 32, 32, path.join(QA_CHAKRA, 'chakra-v2-32.png'));
    await renderIso(wrapSvg(svg32, 32, 32), 32, 32, path.join(PUBLIC_DIR, 'favicon-32.png'));
    await renderIso(wrapSvg(svg180, 180, 180), 180, 180, path.join(PUBLIC_DIR, 'favicon-180.png'));
    await renderIso(
      wrapSvg(`<div style="width:200px">${wordmark200Svg}</div>`, 240, 100),
      240,
      100,
      path.join(QA_CHAKRA, 'wordmark-200.png')
    );

    // Check served OG SVG render visually
    const ogCtx = await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
    const ogPage = await ogCtx.newPage();
    await ogPage.goto(`${baseUrl}/og-dwarka.svg`, { waitUntil: 'load' });
    await ogPage.screenshot({ path: path.join(QA_CHAKRA, 'og-dwarka.png') });
    await ogCtx.close();

    // 2. Measure Part 4 Objective Gates (640x640 Chakra v2 + 30deg outer-wheel-only rotation + Wordmark Ink Aspect)
    const ctxGate = await browser.newContext({ viewport: { width: 800, height: 800 }, deviceScaleFactor: 1 });
    const pgGate = await ctxGate.newPage();
    const rotDeg = 360 / 12; // 30 degrees for 12-fold outer wheel symmetry
    const svgOuterRot = svg640.replace(
      '<g id="dwarka-chakra-spin">',
      `<g id="dwarka-chakra-spin" transform="rotate(${rotDeg.toFixed(3)})">`
    );

    const gateStats = await pgGate.evaluate(
      async ({ sNormal, sRot, wmSvg }) => {
        const renderToData = async (svgStr, w, h) => {
          const img = new Image();
          img.src =
            'data:image/svg+xml;charset=utf-8,' +
            encodeURIComponent(svgStr.replace('<svg ', '<svg style="background:#000000" '));
          await new Promise((res, rej) => {
            img.onload = res;
            img.onerror = rej;
          });
          const c = document.createElement('canvas');
          c.width = w;
          c.height = h;
          const ctx = c.getContext('2d');
          ctx.fillStyle = '#000000';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          return ctx.getImageData(0, 0, w, h).data;
        };

        const d0 = await renderToData(sNormal, 640, 640);
        const dRot = await renderToData(sRot, 640, 640);
        const R_px = (420 / 1000) * 640; // 268.8 px
        const cx = 320;
        const cy = 320;

        let maxGoldR = 0;
        let maxToothTipR = 0;
        let rotChecked = 0;
        let rotDiffPixels = 0;
        let paletteOutliers = 0;
        const bladeLums = [];

        const lum = (r, g, b) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

        for (let y = 0; y < 640; y++) {
          for (let x = 0; x < 640; x++) {
            const idx = (y * 640 + x) * 4;
            const r = d0[idx];
            const g = d0[idx + 1];
            const b = d0[idx + 2];
            const dx = x - cx;
            const dy = y - cy;
            const rad = Math.hypot(dx, dy);

            if (b > g + 10 || b > r + 10 || (g > r + 14 && g > 40)) {
              paletteOutliers++;
            }

            const isGold = r >= 135 && g >= 85 && b <= r * 0.55 && r - b >= 60;
            if (isGold && rad < R_px * 1.06 && rad > maxGoldR) {
              maxGoldR = rad;
            }
            // Teeth ring outer boundary sampled strictly in non-blade angular windows (around r <= 0.90R)
            if (isGold && rad >= 0.835 * R_px && rad <= 0.895 * R_px && rad > maxToothTipR) {
              maxToothTipR = rad;
            }

            // Hub excluded (r > 0.27R) & seam wedge (-78..+10 up to 0.36R) excluded
            const angDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
            const inHub = rad <= 0.27 * R_px;
            const inSeam = rad <= 0.37 * R_px && angDeg >= -80 && angDeg <= 14;
            if (!inHub && !inSeam && rad <= R_px * 1.03) {
              rotChecked++;
              const dr = Math.abs(r - dRot[idx]);
              const dg = Math.abs(g - dRot[idx + 1]);
              const db = Math.abs(b - dRot[idx + 2]);
              if (dr + dg + db > 45) rotDiffPixels++;
            }

            const l = lum(r, g, b);
            // Sample dark blade interiors around 0.86R..0.96R
            if (rad > 0.86 * R_px && rad < 0.96 * R_px && !isGold && l <= 0.08 && l > 0.005) {
              bladeLums.push(l);
            }
          }
        }

        // Measure angular teeth periodicity at r = 0.82R (4320 angular samples)
        const angSamples = 4320;
        const prof = new Float32Array(angSamples);
        for (let k = 0; k < angSamples; k++) {
          const a = (k / angSamples) * Math.PI * 2;
          const sx = Math.round(cx + Math.cos(a) * 0.82 * R_px);
          const sy = Math.round(cy + Math.sin(a) * 0.82 * R_px);
          const idx = (sy * 640 + sx) * 4;
          prof[k] = lum(d0[idx], d0[idx + 1], d0[idx + 2]);
        }
        // Compute DFT magnitude around harmonics 96..120 to confirm 108 teeth periodic harmonic
        let bestK = 0;
        let bestMag = 0;
        let mag108 = 0;
        for (let h = 90; h <= 125; h++) {
          let re = 0;
          let im = 0;
          for (let n = 0; n < angSamples; n++) {
            const ph = (2 * Math.PI * h * n) / angSamples;
            re += prof[n] * Math.cos(ph);
            im -= prof[n] * Math.sin(ph);
          }
          const mag = Math.hypot(re, im);
          if (h === 108) mag108 = mag;
          if (mag > bestMag) {
            bestMag = mag;
            bestK = h;
          }
        }
        // Count local ridge peaks along r = 0.82R
        let ridgePeaks = 0;
        const minGap = Math.floor(angSamples / 160);
        let lastPeak = -minGap;
        for (let n = 1; n < angSamples - 1; n++) {
          if (prof[n] > 0.12 && prof[n] >= prof[n - 1] && prof[n] >= prof[n + 1] && n - lastPeak >= minGap) {
            ridgePeaks++;
            lastPeak = n;
          }
        }

        // Measure Wordmark Ink Aspect Ratio
        const wmData = await renderToData(wmSvg.replace('<svg ', '<svg width="700" height="200" '), 700, 200);
        let minX = 700,
          maxX = -1,
          minY = 200,
          maxY = -1;
        for (let y = 0; y < 200; y++) {
          for (let x = 0; x < 700; x++) {
            const idx = (y * 700 + x) * 4;
            if (wmData[idx] > 20 || wmData[idx + 1] > 20 || wmData[idx + 2] > 20) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }
        const wmAspect = (maxX - minX + 1) / Math.max(1, maxY - minY + 1);

        const cIdx = (cy * 640 + cx) * 4;
        const centerMax = Math.max(d0[cIdx], d0[cIdx + 1], d0[cIdx + 2]);
        const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

        return {
          R_px: Number(R_px.toFixed(1)),
          farthestGoldRadiusNorm: Number((maxGoldR / R_px).toFixed(3)),
          rimTeethTipRadiusNorm: Number((maxToothTipR / R_px).toFixed(3)),
          angularTeethDftPeak: bestK,
          angularTeeth108Ratio: Number((mag108 / Math.max(0.001, bestMag)).toFixed(3)),
          angularTeethRidgePeaks: ridgePeaks,
          outerWheelRot30DiffPct: Number(((rotDiffPixels / Math.max(1, rotChecked)) * 100).toFixed(2)),
          bladeInteriorLumPct: Number((avg(bladeLums) * 100).toFixed(2)),
          centerPixelMax255: centerMax,
          paletteOutliers,
          wordmarkInkAspect: Number(wmAspect.toFixed(3)),
        };
      },
      { sNormal: svg640, sRot: svgOuterRot, wmSvg: wordmark200Svg }
    );
    await ctxGate.close();

    // 3. Loader screenshots at 0%, 50%, 100% for Desktop, Portrait Phone, Landscape Phone
    const profiles = [
      { key: 'desktop', width: 1440, height: 900, dpr: 2, mobile: false },
      { key: 'portrait', width: 390, height: 844, dpr: 3, mobile: true },
      { key: 'landscape', width: 844, height: 390, dpr: 3, mobile: true },
    ];
    for (const prof of profiles) {
      const ctx = await browser.newContext({
        viewport: { width: prof.width, height: prof.height },
        deviceScaleFactor: prof.dpr,
        isMobile: prof.mobile,
        hasTouch: prof.mobile,
      });
      const page = await ctx.newPage();
      for (const p of [0, 0.5, 1]) {
        await page.goto(`${baseUrl}/?seed=1&loader=hold:${p}`, { waitUntil: 'domcontentloaded' });
        await sleep(850); // allow wordmark CSS draw animation to finish cleanly
        await page.screenshot({ path: path.join(QA_CHAKRA, `loader-${prof.key}-${Math.round(p * 100)}.png`) });
      }
      await ctx.close();
    }

    // 4. WAAPI Compositor Spin Check + Mobile 4x CPU Throttle FPS
    const mobCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
    });
    const mobPage = await mobCtx.newPage();
    const spinSpeeds = [];
    for (const p of [0, 0.25, 0.5, 0.75, 1]) {
      await mobPage.goto(`${baseUrl}/?seed=1&loader=hold:${p}`, { waitUntil: 'domcontentloaded' });
      await sleep(300);
      const st0 = await mobPage.evaluate(() => ({
        angle: window.__dwarkaLoader.getAngle(),
        state: window.__dwarkaLoader.getState(),
      }));
      await sleep(700);
      const st1 = await mobPage.evaluate(() => ({
        angle: window.__dwarkaLoader.getAngle(),
        state: window.__dwarkaLoader.getState(),
      }));
      spinSpeeds.push({
        p,
        wheelDeltaDeg: Number((st1.angle - st0.angle).toFixed(2)),
        hubDeltaDeg: Number((st1.state.hubAngleDeg - st0.state.hubAngleDeg).toFixed(2)),
        omega: Number(st1.state.omegaDegPerSec.toFixed(1)),
        hubOmega: Number((st1.state.hubOmegaDegPerSec ?? 0).toFixed(1)),
        detailLevel: st1.state.detailLevel,
        compositor: st1.state.compositor,
      });
    }

    await mobPage.goto(`${baseUrl}/?seed=1&loader=hold:1`, { waitUntil: 'domcontentloaded' });
    await sleep(350);
    const cdp = await mobCtx.newCDPSession(mobPage);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const mobile4xSpinFps = await mobPage.evaluate(
      () =>
        new Promise((res) => {
          const times = [];
          function step(t) {
            times.push(t);
            if (times.length >= 60) {
              const dt = (times[times.length - 1] - times[0]) / 1000;
              res(Number(((times.length - 1) / Math.max(0.001, dt)).toFixed(1)));
              return;
            }
            requestAnimationFrame(step);
          }
          requestAnimationFrame(step);
        })
    );
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await mobCtx.close();

    const summary = { gateStats, spinSpeeds, mobile4xSpinFps };
    fs.writeFileSync(path.join(QA_CHAKRA, 'gates.json'), JSON.stringify(summary, null, 2));
    console.log(JSON.stringify(summary, null, 2));
  } finally {
    await browser.close();
    server.kill('SIGTERM');
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
