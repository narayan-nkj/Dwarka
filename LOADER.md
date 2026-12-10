# Sudarshana Chakra v2 Pre-Paint Loader (`src/loader/`)

Parametric tattoo-flash saw-toothed mandala SVG splash rendered on pure `#000000` with an original hand-drawn Devanagari-style `"dwarka"` wordmark before any application bundle executes.

---

## 1. Visual Anatomy & Parametric Geometry (`src/loader/buildChakra.ts`)
- **Config & Rollback (`src/dwarka/config.ts`)**: `CHAKRA_STYLE = 'v2'` (legacy pinwheel preserved at `'v1'`), `TEETH_LEAN = 'forward' | 'back'`, `HUB_COUNTER_ROTATION = -0.4`, `N = 12` (`8` at `detail = 1`).
- **Canvas, ViewBox & Palette**: `#000000` viewport backdrop with a non-rotating `128×128` static monochrome film-grain tile (`5%` opacity). Coordinate system: `viewBox="-500 -500 1000 1000"`, `R = 420` (`CHAKRA_VIEWBOX_R = 420`), 1-decimal coordinate precision, `stroke-linejoin="round"`, `stroke-linecap="round"`, `shape-rendering="geometricPrecision"`. No SVG filters or `mix-blend-mode`.
  - Color tokens: Primary Gold `#E3A21A`, Light Gold `#F6C657`, Deep Gold `#9A6A0C`, Cream `#F5E6B8`, Glow `#FFF4D6`, Blade Near-Black `#0A0703`, Amber Dark `#3A2508`, Ember `#4A2E0A`, Ember Center `#1A1004`.
- **v2 Layer Stack (back to front)**:
  1. **Ember Glow & Disc**: Outer static ember glow (`r = 0.70R`, `35%` alpha) + inner disc (`r = 0.74R`) radial `#1A1004 -> #0A0703`. Large muddy v1 amber petals removed cleanly.
  2. **Serrated Rim (`#dwarka-layer-rim`)**: Single closed path of `108` forward-leaning saw teeth (`9` per arm) from `0.74R` to `0.875R`, filled `#3A2508`, gold stroke `0.006R`, inner gold circle `0.74R` (`0.012R` stroke), and `36` cream jewel dots (`0.011R`) tucked into valley recesses (`detail = 3`).
  3. **12 Flame Tongues (`#dwarka-layer-tongues`)**: Positioned between long arms (`φ_i + 15°`, spanning `0.20R..0.68R`), twirled via shared `twistAngle(r)`, filled `#0A0703`, gold stroke `0.011R`, light-gold inner highlight (`0.0042R`), and one midpoint almond eye knot.
  4. **12 Long Arms (`#dwarka-layer-arms`)**: Catmull-Rom ribbon stems (`0.05R..0.83R`, `w(0)=0.014R -> w(0.30)=0.052R -> w(1.0)=0.026R`, gold stroke `0.013R`, cream spine `0.0038R`), `3` larger eye knots (`0.105R` at `t = 0.28, 0.52, 0.76`), `-78°..+10°` (`r <= 0.36R`) woven seam patch, and heavy curled blades (`L = 0.27R`, `h = 0.068R`, stroke `0.0155R`) passing over the rim out to `~1.03R`.
  5. **Lotus Hub (`#dwarka-chakra-hub`, counter-rotating sibling group)**: `8` outer pointed petals (`0.26R`, `#0A0703`, gold outline `0.011R`, cream center vein), `8` offset inner petals (`0.17R`, `25%` gold fill, `0.009R` outline), `16` cream dots at `0.09R`, and bright cream radial core (`0.055R`) with `12` curling micro-wisps. Turns opposite to wheel at `-0.4×` wheel speed (`HUB_COUNTER_ROTATION = -0.4`).
  6. **108-Tick Progress Ring (`#dwarka-chakra-ring`)**: Static non-rotating ring at `1.10R` (`462..468.7`), `0.006R` width, `0.10 -> 0.85` opacity.
- **Detail Levels (`buildChakra({ detail })`)**:
  - `detail: 3` (Desktop loader): Full jewel dots, pupil ellipses, hub dots, and micro-wisps.
  - `detail: 2` (Mobile low-tier / Flag / Plaza Inlay / `/og-dwarka.svg` `1200×630` card with `"dwarka"` wordmark): Omits micro-wisps, jewel dots, hub dots, and eye pupils (`[data-detail="2"]` DOM/CSS prune).
  - `detail: 1` (Favicon `SVG`, `/public/favicon-32.png`, `/public/favicon-180.png`): `24` saw teeth (`0.72R..0.90R`, `#0A0703` fill, `0.028R` bright gold stroke), `8` arms (`0.034R/0.036R` bold strokes), `0.145R` cream core dot; no tongues, eyes, or hub petals.

---

## 2. `"dwarka"` Wordmark & Responsive Mobile Layout (`src/loader/wordmark.ts`, `inlineShell.ts`)
- **Wordmark Geometry**: Original hand-drawn calligraphic lowercase Latin vector paths (`viewBox="0 0 352 100"`, ink aspect **`3.521:1`** within `3.2..3.8`) featuring continuous shirorekha headline bar (`41%` down from ink top, `6%` thick), hooked wedge ascenders (`d`, `k`), pointed `w` valleys, tilted almond bowls (`d`, `a`, `a`), angled chisel feet, vertical light-gold (`#F6C657`) to gold (`#E3A21A`) gradient, CSS-only draw-bar (`800ms`) & fade-in (`600ms`) disabled cleanly under reduced motion, and `role="img" aria-label="Dwarka"`.
- **CSS-Only Viewport & Safe-Area Layout**:
  - `#dwarka-loader`: `position: fixed; inset: 0; height: 100vh; height: 100dvh; overscroll-behavior: none; touch-action: none; contain: layout paint style;`
  - `#dwarka-chakra-stage`: `height: 100vh; height: 100svh;` inside `max(env(safe-area-inset-*), 16px)` padding (`0 px` shift under browser URL bar collapse).
  - Desktop (`default`): Chakra `clamp(165px, 25vmin, 240px)`, Wordmark `clamp(200px, 26vmin, 290px)`, `%` `clamp(16px, 2.2vmin, 22px)`.
  - Portrait phone (`max-width: 600px`): Chakra `max(150px, min(46vw, 24svh))`, Wordmark `max(200px, min(54vw, 230px))`.
  - Landscape phone (`max-height: 500px and orientation: landscape`): Two-column centered grid with Chakra left `max(150px, min(44svh, 28vw))` and Wordmark `max(200px, min(30vw, 230px))` + `%` stacked vertically on the right.

---

## 3. Art Tuning Log (v2 Iterations)
- **v2 Iteration 1**: Built `12`-arm v2 saw-tooth rim (`0.74R..0.88R`), `12` flame tongues, `3` enlarged eye knots (`0.105R`), `8+8` counter-rotating lotus hub, and `3.521:1` `"dwarka"` wordmark. Visual inspection of `1200 px`, `32 px`, and `loader-portrait-50.png` identified three concrete flaws: (a) the `0.88R` ember-body disc rim traced faintly behind the saw-tooth tips instead of crisp black valleys, (b) `<use href="#dwarka-eye">` kept showing black pupils in mobile low-tier despite CSS scoping, and (c) `32 px` favicon rim strokes appeared slightly murky against dark brown fills while `k`/`a` spacing was slightly tight.
- **v2 Iteration 2 (Final)**: Shrunk ember-body disc to `0.74R` with `rimTipR = 0.875R` and `toothLeanFrac = 0.85` so saw-tooth serrations bite cleanly into pure `#000`; pruned `.chakra-detail-3` nodes directly in light DOM `<defs>` on low-tier devices; boosted `detail = 1` favicon strokes (`0.028R..0.036R` over pure black); refined `"dwarka"` `w` nib angles, `r` shoulder curve, and `k -> a` kerning. Re-verified `108` harmonic peak (`1.000`), `0.23%` `30°` wheel diff, `60.0 fps` under `4×` CPU throttle, and `13/13` passing viewports.

---

## 4. Compositor-Driven Spin Physics & Lifecycle (`src/loader/spin.ts`, `inlineShell.ts`)
- **Unchanged Spin Law**: $\omega_{\text{target}}(p) = \omega_{\max} \cdot p^{1.4}$ ($\omega_{\max} = 450^\circ/\text{s}$, cap $600^\circ/\text{s}$, $\tau = 0.35\,\text{s}$, $p \le 0.0005 \implies 0^\circ/\text{s}$).
- **Web Animations API Application (`buildChakraLoaderMarkup`)**: Splits the Chakra runtime into 3 stacked top-level `<svg>` layers (`#dwarka-ring-svg`, `#dwarka-wheel-svg`, `#dwarka-hub-svg`) so tick `stroke-opacity` updates never repaint the spinning vector layers. `#dwarka-wheel-svg` (`normal`) and `#dwarka-hub-svg` (`reverse`, rate $\times 0.4$) run on GPU compositor layers around exact `center center` driven by debounced `animation.playbackRate = ω / 360` (paused below $0.01^\circ/\text{s}$, zero per-frame `currentTime` seeks; CSS-faded lockstep rotational trail `.dwarka-spin-trail` above $160^\circ/\text{s}$; rAF style fallback when WAAPI is absent; `will-change: transform` active only while spinning).
- **Low-Tier Mobile Optimization**: Coarse-pointer devices with `deviceMemory <= 4 || hardwareConcurrency <= 4 || width <= 430` automatically drop to `detailLevel = 2` (`SPIN_TRAIL` disabled, counter-rotating hub retained, `128 px` grain tile at `5%`).
