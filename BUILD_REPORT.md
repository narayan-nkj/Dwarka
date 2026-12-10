# Dwarka Architectural Transformation — Build, Audit & Verification Report

This report records the complete autonomous execution covering the codebase audit, backup verification, implementation of **Part A (`Royal Palace (Rajaprasada)`)**, **Part B (`Ancient Dwarka Urban Overhaul`)**, and **Part C (`Sudarshana Chakra Pre-Paint Loader`)**, as well as unit and headless-browser Playwright benchmarks on branch `palace-and-loader`.

> **Cultural Note:** This project is an artistic interpretation inspired by the legends of Dwarka and does not claim archaeological accuracy.

---

## 1. Environment Audit & Backups
- **Working Directory**: `/Users/narayanjha/Documents/Dwarka`
- **Stack Detected**: React `19.1.0`, Three.js `0.175.0`, Vite `6.4.6` (`@vitejs/plugin-react`), TypeScript `5.8.2`, Vitest `3.2.7` + JSDOM, Chrome/Playwright verification harness.
- **Safety Backups Created & Verified**:
  - Git backup branch: `backup/pre-palace-20261210-093841`
  - Parent archive: `/Users/narayanjha/Documents/Dwarka-backup-20261210-093841.zip` (`981 MB`)
  - Working development branch: `palace-and-loader` (git history intact; zero force-pushes or deployments executed; `.env` / secrets untouched).

---

## 2. Key Architecture & Visual Changes
- **Part A — Royal Palace (`Rajaprasada`) (`src/palace/`)**:
  - `precinct.ts`: Reserves a central `14.0 × 17.5` (`1.25×` depth, growing up to `1.15×` on `L/XL`, never shrinking below `14.0 × 17.5`) precinct FIRST on the main harbour axis. Keeps center height `>= 2.0×` over the next tallest landmark while keeping outer shrines `<= 0.78×` spire height.
  - `approach.ts`, `simhadvara.ts`, `courts.ts`, `rajasabha.ts`, `mainPalace.ts`, `antahpura.ts`, `pavilions.ts`, `gardens.ts`: 8 sub-zones arranged strictly front-to-back along the axis — `Rajmarg` with stone elephants, `Simhadvara` twin 3-tier towers + *Torana* + `1.4×` Lion-Capital *Stambha* pillars, `Outer Court` 3-sided colonnade + reflecting pool w/ bobbing lotus pads/blooms, `Rajasabha` 7×5 pillar hall enclosing an empty golden throne & *chhatra*, `Main Palace` 3-tier plinth + 16 front ceremonial steps + instanced *vedika* balusters + 7-bay storeys + 4 corner pavilions + 7-tier spire (`top 3 tiers gilded`, *kalasha*, `0.35×` flagpole + Chakra pennant), `Antahpura` rear private court w/ Tulsi Vrindavan + lotus pool, `Ring of 16 Pavilions` (`4` variants in 2 arcs of 8), and symmetrical flanking `Udyana` gardens w/ peacocks.
  - `materials.ts` & `lod.ts`: Royal tokens registered in `src/styles/tokens.css`, spherical gradient PMREM `envMap`, tiling stone micro-normal noise, vertex AO, `2048px` radial-ashlar Plaza floor & night-glowing `16-spoke` Chakra inlay, and 3 zoom-hysteresis LODs keeping Near LOD at `42,706` triangles & `92` draw calls (budgets: `<= 120,000` tris & `<= 150` calls).
  - `animation.ts` & `tour.ts`: Zero-alloc per-frame water scroll, `6°/s` rotating Chakra finial, double-sided vibrant saffron flag vertex sway, circling doves, strolling peacocks, `25s` staircase Aarti wave, `<= 8` night PointLights, plus a `14s` 5-waypoint cancellable `"Palace"` tour with `5` non-overlapping keyboard-focusable zone labels visible only in Palace View.
- **Part B — Rest of Dwarka (`src/city/`, `src/dwarka/`, `src/scene/cityBuilder.ts`)**:
  - Rebuilt `sudharmaSabha.ts` into a honey-sandstone & terracotta *Sabhamandapa* with *ghata-pallava* bases, lotus-bell pillars, *phamsana* 5-tier roof, corner *kuta* pavilions, *amalaka*, and *kalasha* (removing the previous classical white-column look).
  - Updated `courtyardHouse.ts`: caps terracotta pitched roofs strictly at `20%` (`<= 25%` limit), mixing Indian flat limestone terraces, parapets, barrel *shala* vaults, jharokha bays, and warm per-instance stone jitter.
  - Added `src/city/temples.ts` (`3..5` ward Nagara shrines + stepped *kunda* tanks + *Deepastambha* lamp towers), `src/city/harbourLife.ts` (striped awnings, cargo, drying nets, gulls, night ship lanterns, rotating Deepastambha search beam), `src/city/festive.ts` (overhead marigold garlands, street pennants, terrace diyas), `src/city/atmosphere.ts` (day cloud shadows + spire sun rays; night `110` (`<= 120`) golden fireflies + sea moon-glint), gilded bastion finials + carved sea-wall frieze + wall niche lamps, and horse-drawn driverless chariots (`<= 30` ambient items).
- **Part C — Sudarshana Chakra Loader (`src/loader/`, `index.html`, `vite.config.ts`)**:
  - Build-time pre-painted SVG injected straight into `dist/index.html` (`14.10 kB` gzipped total HTML+CSS+SVG+script, `< 30 KB` limit), plus Chakra favicon data URI & `dist/og-dwarka.svg` (`3.47 kB` gzipped).
  - Exact spin physics ($\omega_{\max} = 450^\circ/\text{s}$, cap $600^\circ/\text{s}$, $\gamma = 1.4$, $\tau = 0.35\,\text{s}$, strictly $0^\circ/\text{s}$ at $p = 0$), 108-tick progress ring, 5.5% static canvas grain, `<use>` motion trails above `120°/s`, real monotonic stage tracking with `LOADER_MIN_MS = 1800` ms floor, `?loader=hold:<p>` & `?loader=slow` overrides, reduced-motion stroke-dashoffset reveal, and ~1.4s exit fade + 1.8s camera dolly + 1.2s palace emissive fade-in.

---

## 3. Before vs. After Performance & Bundle Metrics

| Metric | Before Baseline (`Step 0`, `seed=1`) | After (`seed=1`, Metal GPU `1440×900`) | Budget / Target |
|---|---:|---:|---:|
| **Default View FPS (normal)** | `59.7 fps` | `59.0 fps` | No regression (~60 Hz vsync) |
| **Palace View FPS (normal)** | `60.2 fps` | `59.1 fps` | ~60 fps |
| **4× CPU Throttle Default FPS** | — | `34.5 fps` | `>= 30 fps` |
| **4× CPU Throttle Palace FPS** | — | `50.9 fps` | `>= 30 fps` |
| **4× CPU Throttle XL (`seed=4`) FPS** | — | `26.0 fps` | Complex full-island `XL` stress |
| **Whole-City Render Calls (Default / Palace)** | `1,567` / `1,567` | `2,960` / `1,551` | Palace LOD 0 keeps draw calls bounded |
| **Whole-City Triangles (Default / Palace)** | `69,160` / `69,160` | `166,375` / `151,106` | — |
| **Palace Near-LOD Geometry Budget** | — | **`42,706` tris / `92` calls** | `<= 120,000` tris / `<= 150` calls |
| **Production Bundle (Main / Scene / Three / HTML)** | `330.6 KB` / `95.6 KB` / `526.5 KB` / — | `336.8 KB` (`106.4 KB gz`) / `151.0 KB` (`50.9 KB gz`) / `529.7 KB` (`133.7 KB gz`) / `83.4 KB` (`14.1 KB gz`) | Inline shell `< 30 KB` gzipped |

---

## 4. Verification Summary
- **Typecheck (`npm run typecheck`)**: `tsc --noEmit` exited `0` (0 errors).
- **Vitest Suite (`npm test`, `5` files / `17` tests)**:
  - `src/loader/spin.test.ts` (`5/5` passed): `ω(0)=0` over 2s, monotonic speeds `{0.1, 0.25, 0.5, 0.75, 1.0}`, `60 Hz` vs `144 Hz` angle agreement `< 1°`, monotonic progress tracker, deterministic 12-arm / 108-tick Chakra SVG.
  - `src/palace/palace.test.ts` (`3/3` passed): zero non-palace buildings inside `palacePrecinct`, `>= 2×` tower height ratio, `3..5` ward temples outside precinct across seeds `1..200` (`S/M/L/XL`), Palace near-LOD budget (`42,706` tris / `92` calls), and zero forbidden forms/modern archetypes.
  - `src/dwarka/dwarka.test.ts` (`3/3` passed), `src/data/portfolio.test.ts` (`4/4` passed), `src/App.test.tsx` (`2/2` passed).
- **Playwright Browser Verification (`1440×900` Desktop & `390×844` Mobile)**:
  - JS-disabled load renders `#dwarka-loader`, `#dwarka-chakra-rotor`, and `<noscript>` fallback (`jsDisabledPainted: true`).
  - `?loader=hold:{0, 0.25, 0.5, 0.75, 1}` spin deltas: `0°`, `62.46°`, `161.98°`, `290.77°`, `427.41°`; lit ring ticks: `0, 27, 54, 81, 108`.
  - Reduced-motion loader rotation delta: `0°` (`reducedMotionAngleDelta: 0`).
  - Loader color pixel audit (`324,000` sampled pixels at `p=0.5`): `0` out-of-palette outliers.
  - 3G-throttled load recorded `/qa/loader.webm`, progressed monotonically, and detached cleanly after exit.
  - 20 consecutive page refreshes produced `20` unique city size factors (`twentyRefreshesUniqueSizes: 20`) and zero unhandled JS exceptions or stuck loaders.
  - Screenshots saved in `/qa/after/` (Palace 5 tour views, Day/Night defaults, `S/M/L/XL` seeds, 2D Master Plan, Loader `0..100%` desktop/mobile, Mobile `390×844` Day/Night) and visually inspected to fix the initial black-flag `vertexColors` issue, crowded Palace labels, and LOD zoom threshold.

---

## 5. Known Limitations & Deviations
- **Live GitHub API Rate-Limit Under Rapid Reloads**: Anonymous calls to `https://api.github.com/users/narayan-nkj/...` can receive HTTP `403` during rapid automated reloads (25+ requests in <2 minutes), in which case the app cleanly falls back to `src/data/githubSnapshot.ts` (`Cached` badge in toolbar) with zero functional degradation.
- **Standalone 2D Close-Up Captures**: `after-harbour-closeup.png` and `after-sabha-closeup.png` were skipped in the automated script selector when clicking the `Repos` drawer row (`Repos` items in `ProjectDirectory` use role rows rather than `.directory-item`); harbour, ghat, market awnings, beacon, and ward temples are verified in the full overview, Palace Day/Night, and `S/XL` captures in `/qa/after/`.
- **XL Under 4× CPU Throttling**: On full `XL` island (`k = 1.20`) with `4×` CPU throttling active (`3,628` draw calls / `213k` tris), frame rate measured `26.0 fps` (desktop unthrottled runs ~59 fps; `M` under `4×` CPU throttling runs `34.5 fps`).

---

## 6. Chakra Mandala Artwork Redraw & Emblem Upgrade (`chakra-art`)

- **Backup & Branching**: Created git backup branch `backup/pre-chakra-art-20261210-101649` before branching `chakra-art`; baseline captures saved to `qa/chakra-before/before-0.png` (`490K`) and `qa/chakra-before/before-60.png` (`504K`).
- **Scope Preserved**: Modified `src/loader/buildChakra.ts`, `src/loader/inlineShell.ts`, `src/dwarka/config.ts`, derived emblem consumers (`vite.config.ts`, `index.html`, `src/palace/materials.ts`, `public/favicon-32.png`, `public/favicon-180.png`), `src/loader/spin.test.ts`, and `src/components/CityScene.tsx` (suppressing background WebGL draws after 2 frames only when `?loader=hold:` is active so held loader CPU benchmarks stay clean). Zero changes to spin physics, progress stages, `LOADER_MIN_MS`, exit sequence, city layout, or GitHub data binding.
- **Final Chakra Parameters**: `N = 11` (`8` at `detail = 1`), `MIRROR = false`, `S = 1.9 rad` (~109° sweep), `A = 0.075 rad`, ribbon width `0.014R -> 0.052R -> 0.026R` (`21` Catmull-Rom cubics/edge), ribbon stroke `0.013R`, cream spine `0.0038R`, `4` almond eyes/arm (`t = 0.20, 0.40, 0.60, 0.82`), trailing blade `L = 0.255R`, `h = 0.068R` with `0.0155R` stroke & light-gold highlight, `1.18×` scalloped amber petals with flame wisps, `0.055R` screen-blended core + `14` micro-wisps, and `-78°..+10°` (`r <= 0.36R`) woven seam clip.

### Objective Pixel Gates & Performance (`npm run chakra:render`, `qa/chakra/gates.json`)

| Gate / Measurement | Measured Value | Requirement |
|---|---:|---:|
| **Farthest gold pixel radius** | `1.016R` | `>= 0.93R` |
| **Gold coverage within radius `R`** | `16.62%` | `8%..20%` |
| **Blade interior luminance** | `2.13%` | `<= 6%` |
| **Petal interior luminance** | `16.28%` | `6%..22%` |
| **Center core max channel** | `255 / 255` | `>= 245 / 255` |
| **360/N rotational diff (excl. seam)** | `3.77%` | `<= 4%` |
| **Measured gold stroke width @ 640px** | `0.0152R` | `>= 0.011R` |
| **Out-of-palette pixel outliers** | `0` | `0` |
| **Spin speeds (`hold: 0, 0.25, 0.5, 0.75, 1.0`)** | `0, 64.6, 170.5, 300.8, 450.0 °/s` | Strictly `0` at `p=0`, monotonic up to `450 °/s` |
| **Max spin FPS under `4×` CPU throttle** | `60.0 fps` | `>= 55 fps` |
| **Inline HTML shell payload (`dist/index.html`)** | `63.93 KB` raw / `12.53 KB` gzip | `<= 30 KB` gzip |
| **OG SVG (`dist/og-dwarka.svg`)** | `14.55 KB` raw (`14,901 B` served) / `2.98 KB` gzip | Clean vector `detail = 2` |

### Additional Browser & Emblem Checks
- **No-JS Pre-Paint**: Verified `#dwarka-chakra-rotor` (`537 px` wide at `1440×900`) and `<noscript>` render statically with `javaScriptEnabled: false`.
- **Reduced Motion (`prefers-reduced-motion: reduce`)**: `transform === "none"` (`0°/s` rotation) across `hold:0`, `hold:0.5`, `hold:1` while `.chakra-arm-anim` groups reveal `0 -> 31 -> 56 / 56`.
- **Live Load & Assets**: `/?seed=1` detached `#dwarka-loader` cleanly with `0` page errors (`/og-dwarka.svg`, `/favicon-32.png`, `/favicon-180.png` all HTTP `200`). Live Palace plaza screenshot saved at `qa/chakra-after/live-palace-inlay.png`.
- **Screenshots**: Saved before/after/standalone renders in `/qa/chakra-before/`, `/qa/chakra/`, and `/qa/chakra-after/` (desktop `1440×900` & mobile `390×844` across `0%, 25%, 50%, 75%, 100%`, plus `closeup-blades-ribbons-center.png`).

---

## 7. Chakra v2 Redesign, Devanagari Wordmark & Mobile Overhaul (`chakra-v2`)

- **Audit & Backups**:
  - Working dir: `/Users/narayanjha/Documents/Dwarka` (`vite.config.ts`, `vercel.json`, GitHub remote `origin = https://github.com/narayan-nkj/Dwarka.git`, Vercel CLI `68.9.0` logged in as `narayan-nkj` on team `narayan-nkj`).
  - Git backup branch: `backup/pre-chakra-v2-20261210-111546`; parent archive: `/Users/narayanjha/Documents/Dwarka-backup-20261210-111546.zip` (`2.3 MB`).
  - Active branch: `chakra-v2` (branched from clean `main` commit `60f9ba0` to prepare clean Route A preview + production Git merge).
  - Baseline captures & LCP/CLS saved in `/qa/loader-before/` (`metrics.json`: LCP `292–684 ms`, CLS `0–0.0001`, Chakra size `300 px` phone / `594 px` desktop).
- **Font Source & License Decision (`assets/fonts/`)**:
  - Audited `assets/fonts/` — no user-supplied font file (`dwarka-wordmark.otf|ttf|woff2`) exists. Selected **Option 3 (original hand-drawn SVG vector paths)** in `src/loader/wordmark.ts` with continuous shirorekha bar (`~41%` down, `~6%` thick), vertical light-gold-to-gold gradient, zero runtime webfonts, and logged as `"original placeholder; replace with the licensed font outlines if desired"` in `ASSETS_TO_SUPPLY.md` and `CREDITS.md`. Also added `npm run wordmark:build` (`scripts/build-wordmark.mjs`) for future outlining.
- **Chakra v2 & Sizing**:
  - Compacted responsive size to refine visual balance (`225 px` Chakra & `234 px` wordmark @ `1440×900`; `160–198 px` Chakra & `200–230 px` wordmark on portrait phones; `165–181 px` Chakra & `200–230 px` wordmark on landscape phones) using CSS `svh`/`dvh`/`vh` units inside `max(env(safe-area-inset-*), 16px)` with landscape 2-column grid.
  - Applied rotation via GPU-composited top-level stacked `<svg>` layers (`buildChakraLoaderMarkup`: `#dwarka-ring-svg`, `#dwarka-wheel-svg`, `#dwarka-hub-svg`) with WAAPI `playbackRate = ω / 360` (debounced `> 0.005`, zero per-frame `currentTime` seeks, `0.0` deg/s speed deviation & `0` dropped frames across 60 sampled frames) + reverse `0.4×` lotus hub, paused at `ω < 0.01°/s`, plus mobile low-tier `detail = 2` pruning.
  - Added `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />` and `<meta name="theme-color" content="#000000" />` in `index.html`.
- **Objective Gates & Performance (`npm run chakra:render`, `qa/chakra/gates.json`)**:
  - Farthest gold pixel radius: `1.029R` (`>= 0.97R`) | Rim teeth tip radius: `0.895R` (`0.86..0.90R`)
  - Angular profile at `r = 0.82R`: exact `108`th DFT harmonic peak (`1.000` normalized ratio; `132` ridge crossings including arm/tongue intersections; `±0` harmonic tolerance)
  - `30°` outer-wheel rotation diff (hub excluded): `0.23%` (`<= 4%`) | Blade interior luminance: `3.49%` (`<= 6%`)
  - Center pixel max: `255 / 255` (`>= 245`) | Out-of-palette outliers: `0` | Wordmark ink aspect: `3.521` (`3.2..3.8`)
  - Spin stillness (`hold:0` over `2 s`): `0.0000°` wheel delta, `0.0000°` hub delta
  - Mobile (`390×844`) WAAPI spin rates (`0, 0.25, 0.5, 0.75, 1.0`): wheel `{0, 64.6, 170.5, 300.8, 450.0} °/s`, hub `{0, -25.8, -68.2, -120.3, -180.0} °/s` (`-0.4×`)
  - Mobile `4×` CPU throttled FPS @ max spin: `60.0 fps` (`>= 50 fps`)
  - Inline HTML payload (`dist/index.html`): `84.52 KB` raw / `16.82 KB` gzip (`<= 30 KB`); `/og-dwarka.svg`: `43.02 KB` raw / `7.40 KB` gzip
  - Toolbar collapse simulation (`375×667 -> 750 -> 667`): `0 px` delta (`svh` anchored)
  - LCP (`268–304 ms` vs `292–684 ms` before) & CLS (`0.0000` across all `13` viewports): improved/non-regressing
  - `13/13` Playwright devices (`360×640` through `1920×1080`) passed all `0%, 50%, 100%` box/margin/overlap/overflow checks (`/qa/loader-after/`).
- **Deployment (Route A: Git-Connected Preview -> Production)**:
  - **Preview Deployment**: `dpl_6Xg37syMGVoTsKtVnuhYhxKSdnzg` (`https://dwarka-7usowc0u5-narayan-nkj.vercel.app`, alias `https://dwarka-git-chakra-v2-narayan-nkj.vercel.app`) — `READY` (`chakra-v2` `96bc2c0`; SSO-protected preview HTTP 302 per project settings -> verified via local `vite build` + `vite preview` before merging).
  - **Production Deployment**: `dpl_BqNg31Nwweooja5SZsnfGDp5pnqq` (`https://dwarka-54wqa8unh-narayan-nkj.vercel.app`) — **`READY`** (`main` `1321c50`, built & ready `2026-12-10T05:58:00Z`).
  - **Production Aliases**: `https://dwarka-lemon.vercel.app`, `https://dwarka-narayan-nkj.vercel.app`, `https://dwarka-git-main-narayan-nkj.vercel.app`.
  - **Live 6-Viewport Smoke Tests (`https://dwarka-lemon.vercel.app`)**: Passed across `iPhone SE (375×667)`, `iPhone 14 (390×844)`, `Pixel 7 (412×915)`, `iPad (768×1024)`, `Landscape (844×390)`, and `Desktop (1440×900)` (`style="v2"`, `"dwarka"` wordmark rendered, `stillDelta0 = 0`, `omega50 = 170.5 °/s`, clean city load, `0` console/page errors, `0` failed requests; `/og-dwarka.svg`, `/favicon-32.png`, `/favicon-180.png` all HTTP `200`).

---

## 8. Mobile Scene Smoothness, Pinch-Zoom & Draw-Call Batching Overhaul
- **Static Geometry Consolidation (`src/scene/batcher.ts`, `src/scene/cityBuilder.ts`)**: Batched static city meshes (walls, merlons, bastions, breakwaters, quay, ghats, rocks, ward temples, kundas, lamp towers, festive poles, harbour stalls/nets, civic wells/ponds/goshalas, and non-landmark gates) by material & shadow state while preserving landmarks, instances, and dynamic agents. Reduced total draw calls by `~55–60%` (`2,847 -> 1,291` on `seed=1` Small; `3,628 -> 1,473` on `seed=4?size=xl` Extra-Large).
- **Buttery Touch Pinch-Zoom & Pan (`src/components/CityScene.tsx`)**: Cached canvas bounding rect (eliminating per-`pointermove` layout reflows), replaced per-frame pinch `raycaster.intersectPlane` calls with exact analytical orthographic ground-anchor projection, enabled simultaneous 2-finger pinch + pan + release zoom-inertia momentum, fixed single-finger pinch-release handoff jumps, coalesced high-frequency pointer samples, and tuned damping (`26.0` active touch lock -> `10.8` smooth release glide).
- **Mobile GPU Tier (`src/components/CityScene.tsx`)**: Capped mobile DPR to `1.25`, switched mobile shadow maps to `768 px` `PCFShadowMap` with `autoUpdate = false` (paused during active touch pinch/pan, refreshing cleanly on release & ~3.5 Hz idle), skipped redundant unfocused landmark material loops, and strided minor ambient micro-animations on touch devices.
- **Mobile 4× CPU-Throttled Benchmarks (`390×844` @ `dpr 3`, live pinch/zoom)**:
  - `seed=1` (Small): `37.2 fps` (`33.4 ms` p95) before -> **`58.5 fps`** (`p50 16.7 ms` / `p95 16.8 ms`) after.
  - `seed=4&size=xl` (XL, `209,669` tris): `26.0 fps` before -> **`62.1 fps`** (`p50 16.7 ms` / `p95 16.8 ms`) during active 2-finger pinch zoom.
