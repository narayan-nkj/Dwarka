import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const QA_CHAKRA = path.join(ROOT, 'qa', 'chakra');
const QA_CHAKRA_AFTER = path.join(ROOT, 'qa', 'chakra-after');
const PUBLIC_DIR = path.join(ROOT, 'public');

fs.mkdirSync(QA_CHAKRA, { recursive: true });
fs.mkdirSync(QA_CHAKRA_AFTER, { recursive: true });
fs.mkdirSync(PUBLIC_DIR, { recursive: true });

const requirePw = createRequire('/Users/narayanjha/.npm/_npx/e41f203b7505f1fb/package.json');
const { chromium } = requirePw('playwright');
const requireLocal = createRequire(import.meta.url);
const ts = requireLocal('typescript');

function loadBuildChakraFromTs() {
  const src = fs.readFileSync(path.join(ROOT, 'src/loader/buildChakra.ts'), 'utf8');
  const transpiled = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const mod = { exports: {} };
  const fn = new Function('exports', 'require', 'module', transpiled.outputText);
  fn(mod.exports, requireLocal, mod);
  return mod.exports.buildChakra;
}

const buildChakra = loadBuildChakraFromTs();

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
    await sleep(200);
  }
  throw new Error('Preview server timed out');
}

async function main() {
  const port = 4181;
  const baseUrl = `http://127.0.0.1:${port}`;
  const server = spawn('npx', ['vite', 'preview', '--port', String(port), '--host', '127.0.0.1'], {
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

    // 1. Isolated SVG renders (1200px, 640px for gate audit, 128px emblem, 32px & 180px favicon PNGs)
    const svg1200 = buildChakra({ N: 11, size: 1200, detail: 3, includeRing: false, includeTrail: false });
    const svg640 = buildChakra({ N: 11, size: 640, detail: 3, includeRing: false, includeTrail: false });
    const svg128 = buildChakra({ N: 11, size: 128, detail: 2, includeRing: false, includeTrail: false });
    const svg32 = buildChakra({ N: 8, size: 32, detail: 1, includeRing: false, includeTrail: false });
    const svg180 = buildChakra({ N: 8, size: 180, detail: 1, includeRing: false, includeTrail: false });

    const renderIso = async (svgMarkup, pxSize, outPath) => {
      const ctx = await browser.newContext({ viewport: { width: pxSize, height: pxSize }, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      await page.setContent(`<!doctype html><html><body style="margin:0;background:#000000;display:grid;place-items:center;width:${pxSize}px;height:${pxSize}px">${svgMarkup}</body></html>`);
      await page.screenshot({ path: outPath });
      await ctx.close();
    };

    await renderIso(svg1200, 1200, path.join(QA_CHAKRA, 'chakra-1200.png'));
    await renderIso(svg128, 128, path.join(QA_CHAKRA, 'chakra-128.png'));
    await renderIso(svg32, 32, path.join(QA_CHAKRA, 'chakra-32.png'));
    await renderIso(svg32, 32, path.join(PUBLIC_DIR, 'favicon-32.png'));
    await renderIso(svg180, 180, path.join(PUBLIC_DIR, 'favicon-180.png'));

    // 2. Measure ALL 6 Objective Pixel Gates on 640x640 render (+ 360/N rotated check)
    const ctxGate = await browser.newContext({ viewport: { width: 640, height: 640 }, deviceScaleFactor: 1 });
    const pgGate = await ctxGate.newPage();
    const rotDeg = 360 / 11;
    const svg640Rot = svg640.replace('<g id="dwarka-chakra-rotor"', `<g id="dwarka-chakra-rotor-wrap" transform="rotate(${rotDeg.toFixed(3)})"><g id="dwarka-chakra-rotor"`).replace('</svg>', '</g></svg>');
    // Cleaner: wrap rotor inside another g via string manipulation on dwarka-chakra-spin
    const wrapRot = svg640.replace('<g id="dwarka-chakra-spin">', `<g id="dwarka-chakra-spin" transform="rotate(${rotDeg.toFixed(3)})">`);

    const gateStats = await pgGate.evaluate(async ({ sNormal, sRot }) => {
      const renderToData = async (svgStr) => {
        const img = new Image();
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
          svgStr.replace('<svg ', '<svg style="background:#000000" ')
        );
        await new Promise((res, rej) => { img.onload = res; img.onerror = rej; });
        const c = document.createElement('canvas');
        c.width = 640;
        c.height = 640;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, 640, 640);
        ctx.drawImage(img, 0, 0, 640, 640);
        return ctx.getImageData(0, 0, 640, 640).data;
      };

      const d0 = await renderToData(sNormal);
      const dRot = await renderToData(sRot);
      const R_px = (420 / 1000) * 640; // 268.8 px
      const cx = 320;
      const cy = 320;

      let maxGoldR = 0;
      let totalInR = 0;
      let goldInR = 0;
      let paletteOutliers = 0;
      let rotDiffPixels = 0;
      let seamExcluded = 0;
      let rotChecked = 0;

      // Also track per-angle gold thickness on radial scan near r = 0.65R..0.85R & luminance samples
      const bladeLums = [];
      const petalLums = [];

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

          // Allowed hues: black/warm dark amber/gold/cream -> B <= G <= R + tolerance (never blue/cyan/magenta)
          if (b > g + 10 || b > r + 10 || (g > r + 14 && g > 40)) {
            paletteOutliers++;
          }

          // Classify gold-hue stroke pixels (clear warm yellow/gold, distinct from dark amber petal fill & bright cream core)
          const isGold = r >= 135 && g >= 85 && b <= r * 0.52 && (r - b) >= 65;
          if (isGold && rad < R_px * 1.05 && rad > maxGoldR) {
            maxGoldR = rad;
          }
          if (rad <= R_px) {
            totalInR++;
            if (isGold) goldInR++;
          }

          // Rotational symmetry diff excluding seam wedge (angles -68° to +12° inside r <= 0.62R)
          const angDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
          const inSeam = rad <= 0.65 * R_px && angDeg >= -72 && angDeg <= 16;
          if (rad <= R_px * 0.99 && rad >= 0.08 * R_px) {
            if (inSeam) {
              seamExcluded++;
            } else {
              rotChecked++;
              const dr = Math.abs(r - dRot[idx]);
              const dg = Math.abs(g - dRot[idx + 1]);
              const db = Math.abs(b - dRot[idx + 2]);
              if (dr + dg + db > 45) rotDiffPixels++;
            }
          }

          // Categorize interior low-luminance pixels for blade vs petal luminance checks
          const l = lum(r, g, b);
          if (rad > 0.25 * R_px && rad < 0.60 * R_px && !isGold && l > 0.04 && l < 0.26 && r > b * 1.4) {
            petalLums.push(l);
          }
          if (rad > 0.72 * R_px && rad < 0.94 * R_px && !isGold && l <= 0.08 && r >= b) {
            // Very dark regions near blade belt
            bladeLums.push(l);
          }
        }
      }

      // Measure gold outline stroke run-length across an arc through r = 0.50R & r = 0.88R
      const runWidths = [];
      for (const sampleR of [0.45 * R_px, 0.58 * R_px, 0.87 * R_px]) {
        let run = 0;
        const steps = 720;
        for (let k = 0; k < steps; k++) {
          const a = (k / steps) * Math.PI * 2;
          const sx = Math.round(cx + Math.cos(a) * sampleR);
          const sy = Math.round(cy + Math.sin(a) * sampleR);
          const i = (sy * 640 + sx) * 4;
          const isG = d0[i] >= 135 && d0[i + 1] >= 85 && d0[i + 2] <= d0[i] * 0.52;
          if (isG) run++;
          else if (run > 0) {
            const arcPx = (run / steps) * 2 * Math.PI * sampleR;
            if (arcPx >= 2.0 && arcPx <= 14.0) runWidths.push(arcPx);
            run = 0;
          }
        }
      }
      runWidths.sort((a, b) => a - b);
      const medianStrokePx = runWidths.length ? runWidths[Math.floor(runWidths.length * 0.5)] : 0;

      const cIdx = (cy * 640 + cx) * 4;
      const centerMax = Math.max(d0[cIdx], d0[cIdx + 1], d0[cIdx + 2]);
      const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

      return {
        R_px: Number(R_px.toFixed(1)),
        farthestGoldRadiusNorm: Number((maxGoldR / R_px).toFixed(3)),
        goldCoveragePct: Number(((goldInR / totalInR) * 100).toFixed(2)),
        bladeInteriorLumPct: Number((avg(bladeLums) * 100).toFixed(2)),
        petalInteriorLumPct: Number((avg(petalLums) * 100).toFixed(2)),
        centerPixelMax255: centerMax,
        rotationDiffPct: Number(((rotDiffPixels / Math.max(1, rotChecked)) * 100).toFixed(2)),
        measuredStrokeNormR: Number((medianStrokePx / R_px).toFixed(4)),
        paletteOutliers,
      };
    }, { sNormal: svg640, sRot: wrapRot });
    await ctxGate.close();

    // 3. Real Loader Screenshots (?loader=hold:p at desktop 1440x900 & mobile 390x844 + closeups + 4x CPU throttle spin FPS)
    const desktopCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    const dPage = await desktopCtx.newPage();
    const spinSpeeds = [];
    for (const p of [0, 0.25, 0.5, 0.75, 1]) {
      await dPage.goto(`${baseUrl}/?seed=1&loader=hold:${p}`, { waitUntil: 'domcontentloaded' });
      await sleep(300);
      const a0 = await dPage.evaluate(() => window.__dwarkaLoader.getState().angleDeg);
      await sleep(700);
      const st1 = await dPage.evaluate(() => window.__dwarkaLoader.getState());
      spinSpeeds.push({ p, deltaDeg700ms: Number((st1.angleDeg - a0).toFixed(2)), omega: Number(st1.omegaDegPerSec.toFixed(1)) });
      await dPage.screenshot({ path: path.join(QA_CHAKRA_AFTER, `desktop-${Math.round(p * 100)}.png`) });
      if (p === 0 || p === 0.5 || p === 1) {
        await dPage.screenshot({ path: path.join(QA_CHAKRA, `loader-${Math.round(p * 100)}.png`) });
      }
      if (p === 0.5) {
        const box = await dPage.locator('#dwarka-chakra-wrap').boundingBox();
        if (box) {
          await dPage.screenshot({
            path: path.join(QA_CHAKRA_AFTER, 'closeup-blades-ribbons-center.png'),
            clip: { x: box.x + box.width * 0.15, y: box.y + box.height * 0.1, width: box.width * 0.75, height: box.height * 0.75 },
          });
        }
      }
    }

    // Performance check at p=1 under 4x CPU throttling (target >= 55 fps)
    await dPage.goto(`${baseUrl}/?seed=1&loader=hold:1`, { waitUntil: 'domcontentloaded' });
    await sleep(400);
    const cdp = await desktopCtx.newCDPSession(dPage);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const throttledSpinFps = await dPage.evaluate(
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
    await desktopCtx.close();

    // Mobile 390x844 loader screenshots
    const mobCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    const mPage = await mobCtx.newPage();
    for (const p of [0, 0.25, 0.5, 0.75, 1]) {
      await mPage.goto(`${baseUrl}/?seed=1&loader=hold:${p}`, { waitUntil: 'domcontentloaded' });
      await sleep(300);
      await mPage.screenshot({ path: path.join(QA_CHAKRA_AFTER, `mobile-${Math.round(p * 100)}.png`) });
    }
    await mobCtx.close();

    const summary = { gateStats, spinSpeeds, throttled4xSpinFps: throttledSpinFps };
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
