# Sudarshana Chakra Pre-Paint Loader (`src/loader/`)

Parametric tattoo-flash mandala SVG splash rendered on pure `#000000` before any application bundle executes.

---

## 1. Visual Anatomy & Parametric Geometry (`src/loader/buildChakra.ts`)
- **Canvas, ViewBox & Palette**: `#000000` viewport backdrop with a non-rotating `128×128` static monochrome film-grain overlay (`5.5%` opacity). Coordinate system: `viewBox="-500 -500 1000 1000"`, `R = 420` (`CHAKRA_VIEWBOX_R = 420`), rounded to 1 decimal place, `stroke-linejoin="round"`, `stroke-linecap="round"`, `shape-rendering="geometricPrecision"`.
  - Color tokens (`src/dwarka/config.ts`): Primary Gold `#E3A21A`, Light Gold `#F6C657`, Deep Gold `#9A6A0C`, Cream `#F5E6B8`, Center Glow `#FFF4D6`, Blade Near-Black `#0A0703`, Petal Lit Interior `#3A2508 -> #120B03`, Ember `#4A2E0A`.
- **Stage Layout (`src/loader/inlineShell.ts`)**:
  - Square mandala box: `--csize: min(clamp(300px, 66vmin, 680px), max(180px, calc(100dvh - 190px)))`, shifted `-2vmin` vertically so percentage + `"द्वारका · DWARKA"` caption (`3.5vmin` below visual rim) stay comfortably inside both desktop (`1440×900`) and short mobile (`390×844`) viewports.
  - Pure CSS center rotation on `#dwarka-chakra-rotor`: `transform-origin: 0px 0px; will-change: transform;` (omitting `transform-box: view-box` so Chrome rotates centered at SVG `(0, 0)` without drifting off the 108-tick ring).
- **Mandala Parameters (`detail = 3` Full Loader Default)**:
  - **Arms (`N = 11`, allowed `9..13`, `MIRROR = false`)**:
    - Shared twirl: $\text{twist}(r) = -S \cdot \text{clamp}\!\left(\frac{r/R - 0.05}{0.78}, 0, 1\right)^{0.7}$ with sweep $S = 1.9\text{ rad}$ ($\approx 109^\circ$) and S-curve wobble $A = 0.075\text{ rad}$.
    - **Catmull-Rom Ribbon Stems**: $64$ sampled spine points simplified into $21$ cubic Bézier segments per edge; thickness profile $w(0) = 0.014R \to w(0.30) = 0.052R \to w(1.0) = 0.026R$; fill `#0A0703`, gold outline `0.013R` (`#E3A21A`), cream spine line `0.0038R` at `0.85` opacity (`t = 0.12..1.0`).
    - **Almond Eye Knots**: `4` knots per arm at `t = 0.20, 0.40, 0.60` (`0.085R`) and `t = 0.82` (`0.7×`), cream fill (`0.9` opacity), gold stroke `0.008R`, centered near-black pupil (`0.22e × 0.16e`).
    - **Trailing Leaf Blades**: Length $L = 0.255R$, half-width $h = 0.068R$, trailing counter-clockwise (`-y` curled tip) relative to clockwise spin; near-black fill `#0A0703` with `#9A6A0C` (`0.18` alpha -> `0`) base tint gradient, bold `#E3A21A` stroke (`0.0155R`), light-gold inner highlight (`#F6C657`, `0.005R`), and base fold notch; blade tips reach `~1.016R`.
  - **Scalloped Amber Petals**: `11` interstitial petals scaled `1.18×` along the shared twirl, `3` scalloped lobes, warm radial ember gradient `#3A2508` (`0.95` alpha) to `#120B03`, gold stroke `0.008R` (`0.85` opacity), plus `2` internal twirled flame wisps per petal (`0.0045R`, `0.7` opacity).
  - **Woven Cyclic Overlap & Center Burst**: Re-draws arm `0`'s inner section (`r <= 0.36R`) clipped to `-78°..+10°` over arm `N-1` so the spiral weave has zero visible seam. Center features a `0.055R` screen-blended white-cream radial core (`#FFF9E6 -> #FFE6A0 -> transparent` by `0.22R`), `14` spiral micro-wisps (`r = 0.04R..0.14R`), and `3` thin concentric spiral rings.
- **108-Tick Progress Ring (`PROGRESS_RING = true`)**: Static outer ring at radius `1.12R` (`470.4` SVG units, inside the `[-500, 500]` viewBox), tick width `0.006R`, transitioning `0.12 -> 0.90` opacity over `120ms` as progress passes `(k+1)/108`.
- **Detail Levels (`buildChakra({ detail })`)**:
  - `detail: 3`: Full loader inline SVG (`<defs>` + `<use transform="rotate(...)">`).
  - `detail: 2`: Emblem grade (`og-dwarka.svg` `N=11`, Palace Plaza Floor & Night Inlay `512×512`, Palace Chakra Flag Texture) — omits wisps, ember gradients, grain, and ticks; plain cream almond eyes and outline-only petals.
  - `detail: 1`: Favicon grade (`N=8`, `S=1.35`, `public/favicon-32.png`, `public/favicon-180.png`, inline SVG favicon) — widened bold ribbon + heavy gold blade outlines (`>= 1.5px` stroke at `32px`), solid cream core dot; no eyes, petals, or wisps.

---

## 2. Art Tuning Log
- **Iteration 1 (Initial Redraw Baseline)**: Implemented Catmull-Rom ribbon stems (`21` cubics/side), `0.013R` strokes, `0.058R` blades, `1.0×` petals, `-68°` seam clip up to `0.50R`, and attribute-based SVG rotation (`setAttribute('transform', ...)`). Self-review revealed `34.7 fps` under `4×` CPU throttling (CPU SVG transform re-rasterization), a subtle mid-eye nick on the cyclic seam wedge, slim blades relative to thick stems, and modest amber contrast between inner petals.
- **Iteration 2 (Bold Blades, Larger Petals, Seam Fix & CSS Compositor Spin)**: Widened blades (`h = 0.068R, bladeStrokeW = 0.0155R, L = 0.255R`), enlarged petals (`petalScale = 1.18`), trimmed seam clip radius to `0.36R` (`-78°..+10°`) to clear eye knots cleanly, widened micro-wisps (`0.04R..0.14R`), and moved spin animation onto GPU CSS `transform: rotate(...)` (`will-change: transform`). Spin hit `60.0 fps` under `4×` CPU throttling, but Playwright inspection caught off-center rotation on desktop/mobile caused by `transform-box: view-box; transform-origin: 50% 50%` on a negative-origin `viewBox`.
- **Iteration 3 (Centered GPU Rotation & Final Gate Lock)**: Removed `transform-box: view-box` so `transform-origin: 0px 0px` rotates directly around SVG `(0, 0)`. Verified concentric dead-center alignment inside the 108-tick ring on desktop (`1440×900` @2x) and mobile (`390×844` @2x), counter-clockwise motion ghost trails at `50%`/`100%`, crisp `32px` favicon readability, zero palette outliers, and `60.0 fps` under `4×` CPU throttling (`qa/chakra/gates.json`).

---

## 3. Spin Physics & Reduced Motion (`src/loader/spin.ts`)
- **Spin Law**:
  $$\omega_{\text{target}}(p) = \begin{cases} 0 & p \le 0.0005 \\ \min(\omega_{\text{cap}}, \omega_{\max} \cdot p^{\gamma}) & p > 0.0005 \end{cases}$$
  with $\omega_{\max} = 450^\circ/\text{s}$, $\omega_{\text{cap}} = 600^\circ/\text{s}$, $\gamma = 1.4$, and first-order lag $\tau = 0.35\,\text{s}$ (reversed sign cleanly when `MIRROR: true`).
- **Frame-Rate Independence**: Exact piecewise integral over $\Delta t \le 50\,\text{ms}$ so `60 Hz` and `144 Hz` runs agree within `< 1°`.
- **Motion Trail (`SPIN_TRAIL = true`)**: Above $120^\circ/\text{s}$, two `<use href="#dwarka-chakra-rotor">` trailing ghosts lag by $-\omega \cdot 0.012\,\text{s}$ (`0.22` peak opacity) and $-\omega \cdot 0.024\,\text{s}$ (`0.10` peak opacity).
- **Visibility & Reduced Motion**: Pauses rAF on `document.hidden`; under `prefers-reduced-motion: reduce`, rotor spin stays `0°/s` while individual `.chakra-arm-anim` sub-groups fade and scale (`opacity 0 -> 1`, `scale(0.92) -> scale(1)`, `300ms`) in step with loading progress.

---

## 4. Real Monotonic Progress, Exit & Preview Flags (`progress.ts`, `inlineShell.ts`, `exit.ts`)
- **Weighted Stages (`0 -> 1`)**: `shell` (`0.00 -> 0.05`) -> `bundle` (`0.05 -> 0.20`) -> `github` (`0.20 -> 0.30`) -> `assets` (`0.30 -> 0.60`) -> `generation` (`0.60 -> 0.85`) -> `gpuCompile` (`0.85 -> 0.98`) -> `firstFrame` (`0.98 -> 1.00`, strictly after `>= 2` rendered frames).
- **Minimum Display Floor & Exit**: `LOADER_MIN_MS = 1800`; exit eases over `~1.4s` into a `1.8s` `12%` camera dolly and `1.2s` palace emissive reveal.
- **Preview & QA**: `?loader=hold:0`, `?loader=hold:0.5`, `?loader=hold:1`, `?loader=slow`, and `npm run chakra:render` (writes `/qa/chakra/`, `/qa/chakra-after/`, and `/public/favicon-{32,180}.png`).
