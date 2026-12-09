# Dwarka — Design & Architecture

> **Artistic Interpretation Notice:** This project is an artistic interpretation inspired by the legends of Dwarka, the sea-city of Lord Krishna. No physical structures survive from that era, and this procedural city makes no claim to archaeological accuracy.

## 1. Five-Zone Master Plan (`src/dwarka/plan.ts`)

Every refresh generates a deterministic, seeded layout (`generate(seed, repos, sizeClass)`) across five concentric and coastal zones:

1. **Zone 1 — Central Royal Palace Citadel (Center, constant footprint)**
   - Located within `±10% R` of the island center (`PRECINCT_HALF_SIZE = 6.8` world units, never shrinks with size factor `k`).
   - Elevated stepped terraced citadel (`acropolisElevation = 0.46`) framed by perimeter colonnaded *prakara* cloisters, four *torana* axis gateways, four open-pillared royal garden *baradari* pavilions, and **Lord Krishna's Grand Royal Palace** (`royal-palace`) — a multi-courtyard royal residential & audience complex with gardens, turquoise reflecting pools, pillared verandas, *jharokhas*, a horizontal *Chandni* terrace roof pavilion, and zero temple towers or *shikharas*.
   - A circular limestone forecourt square (`chakra-plaza`) sits directly in front of the main palace stairs along the harbour avenue.

2. **Zone 2 — Assembly & Household Quarter (`0.28–0.40 R` from center)**
   - **Sudharma Sabha** (open `5×7` pillared royal assembly hall) and the **Household Palace Wing** (`palace-wing`) face each other across a broad cardinal avenue connected to the central citadel.
   - Populated with subtle ambient ancient life (elephants and two-wheeled chariots).

3. **Zone 3 — Residential Quarters (`4` to `9` wards)**
   - Ward count scales as `round(4 + 5 · (k − 0.7) / 0.65)` (`4` on S up to `9` on XL).
   - Ward grids vary orientation by `±12°` per seed.
   - Courtyard residences (Types A, B, C) cluster around a central circular stone **Well**, with occasional **Lotus Ponds**, a **Goshala** cattle yard, **Tulsi planters**, **Sacred Groves** (Kadamba, Peepal, Banyan, Banana), the **Sacred Tank (Kunda)**, and the **Gurukula** scholars' courtyard.

4. **Zone 4 — Harbour (Chosen Coast, varied per seed)**
   - Oriented toward a seed-chosen cardinal coast, touching the shoreline: solid stone **Quay** (scaled with `k`), curved **Breakwater**, **Harbour Beacon (Deepastambha)** at the breakwater tip, **Main Sea Gate (Dvara)** on the wall line, **Granary** with ramps, **Market Hall (Haat)** on the harbour-to-precinct avenue, stepped **Ghats** descending to the sea, and ancient wooden sailing ships (`3–9` moored at the quay, `2–5` sailing slow looping coastal routes).

5. **Zone 5 — Fortified Walls**
   - Closed rampart polygon (`12–24` vertices) inset from the simplified organic coastline with double-line thickness, battlement notches, cylindrical **Bastions** at vertices and every `12–16` units, and `4` primary *dvara* gates (`+2` secondary gates when `k > 1.1`).
   - Preserves the 3–4 stepped concentric island sea-wall foundation contours.

---

## 2. Materials, Lighting & Sea (`src/scene/cityBuilder.ts`, `src/dwarka/sea.ts`)

Every archetype combines procedural PBR stone/timber/tile textures (`src/scene/textures.ts`) and carved architectural geometry with soft `PCFSoftShadowMap` shadows, ACES Filmic tone mapping (`1.04` day / `1.12` night exposure), and subtle ground contact shadows (`createContactShadowTexture`):

- **Daylight Mode (`1.04` exposure):** Golden-hour directional sunlight (`#ffe2ad`) + cool coastal bounce fill (`#8fd6e0`) + sky/ground hemisphere fill (`1.05`), highlighting warm golden sandstone (`wallPlain`), honey ashlar (`honeyStone`), cream limestone plinths (`parapet` / `ivoryStone`), aged timber (`timber`), muted terracotta roofs (`roof` / `roofTileMat`), and metallic gold finials (`gold`).
- **Moonlit Night Mode (`1.12` exposure):** Independently tuned lighting over a deep midnight-navy sky/sea (`#061224` background, midnight bathymetry with moonlight turquoise shallows), moonlit directional/rim light, plus warm golden uplights (`PointLight` sources positioned cleanly outside the Royal Palace and Council Quarter) and amber interior illumination (`warmWindowMat`) so every carved facade remains legible at night.
- **Layered Ocean & Shoreline (`src/dwarka/sea.ts`, `src/scene/cityBuilder.ts`):** Custom GLSL `ShaderMaterial` sampling a `220×220` RGBA coastline bathymetry/shelter/headland texture so translucent light turquoise shallows blend smoothly over a submerged sandy shelf through teal and cerulean into deep navy offshore, with directional wave normals, Fresnel sky reflections, natural roughness variation, calm sheltered bays & harbor water, rocky coastal boulders, cove timber jetties, and deeply grounded ghats & harbour pilings.

## 3. Archetype Registry & Proportions (`src/dwarka/config.ts`, `src/dwarka/archetypes/`)

All structures seat directly on `getElevationAt(plan, x, z)` (either the elevated Citadel terrace or the city ground) and avoid glass curtain walls or modern rooflines:

| Archetype ID | Role / Description | Typical Footprint (`W × D`) | Height / Storeys |
| --- | --- | --- | --- |
| `royal-palace` | Central multi-courtyard royal residence & audience complex: 3-tier terrace with guardian elephants, *Mukha-Dvara* portal with *Naqqarkhana* loggia, twin garden courts & turquoise pools, open pillared verandas, *jharokhas*, 3-tier horizontal audience hall & *Chandni* pavilion | `7.8–8.65 × 6.9–7.65` (precinct `13.6 × 13.6`) | `1.55–2.35×` next tallest landmark (~6.8–7.7 u), 3 storeys |
| `sudharma-sabha` | Stepped molded plinth with stairs, open `5×7` carved column grid, warm central glow, 4-tier *phamsana* roof & corner kiosks | `3.5–3.8 × 2.8–3.1` | `2.8–3.4 u`, 4 tiers |
| `deepastambha` | 3-stage tapering square stone beacon tower with carved plinth, arched lamp chamber & flickering diya flame | `1.5 × 1.5` | `3.8–4.6 u`, 3 stages |
| `dvara-gate` | Twin battered bastion towers with crenellations, carved parapet, teak gates, sconce lanterns, arched lintel & tower pennants; Sea Gate carries `"NARAYAN-NKJ"` & `"द्वारका"` plaques | `2.4–3.4 × 1.5–1.8` | `1.9–3.2 u`, 2 storeys |
| `torana` | Paired carved pillars with makara-style corbel brackets and voluted *torana* arch (precinct gateways) | `1.9 × 0.3` | `1.8 u` |
| `kunda` | Modhera-inspired 4-tier descending geometric stepwell with open-pillared royal central pavilion | `3.6 × 3.6` | `1.45–1.85 u` |
| `haat-market` | Colonnaded hall (`6` bays) + fabric stalls (indigo/saffron/terracotta/linen awnings), pottery counters, grain sacks & cart | `3.8 × 2.2` | `1.65–2.1 u` |
| `gurukula` | Enclosed cloister wing courtyard + octagonal pillared central *yajnashala* & adjacent Banyan tree | `3.5 × 3.1` | `1.75–2.2 u`, 2 storeys |
| `granary` | Low stone warehouse with loading ramps on quay | `3.0 × 1.7` | `1.25 u` |
| `courtyard-house-a` / `b` / `c` | 4 residential typologies in varied urban ward clusters (lane rows, L-squares, staggered blocks): Artisan Workshops, 2-storey Clay-Tile homes, Courtyard Merchant Homes, Noble *Havelis* | `1.46–1.8 × 1.34–1.62` | `0.65–1.52 u`, 1–3 storeys |
| `palace-wing` | Stepped colonnaded household courtyard wing with dual roof *chhatris* | `3.6–3.95 × 2.9–3.2` | `2.8–3.35 u`, 2 storeys |
| `hilltop-shrine` | Open-pillared octagonal garden *mandapa* pavilion on stepped terrace | `2.6 × 2.2` | `1.85–2.35 u`, 2 tiers |
| `watchtower-bastion` | Battered octagonal crenellated watchtower with pennant | `2.6 × 2.2` | `1.85–2.35 u`, 2 storeys |
| `secondary-kunda` | Stepped royal *Pushkarini* bathing pool with open-pillared pavilion | `2.6 × 2.2` | `1.85–2.35 u`, 1 tier |
| `rest-house` | *Dharmashala* colonnaded travellers' rest court with central fountain basin | `2.6 × 2.2` | `1.85–2.35 u`, 2 storeys |

---

## 3. Removed Modern Elements

All modern structures and assets were completely removed from the generator, textures, 3D scene builder, 2D SVG plan, and tests, enforced at build time by `dwarkaBlocklistGuardPlugin` in `vite.config.ts` and `assertNoForbiddenArchetypes()` in `src/dwarka/archetypes/index.ts`:

- Skyscrapers, curtain-wall office towers, ribbed cylindrical towers, data centers, sawtooth warehouses
- Suburban gabled/hipped houses, townhouses, apartment slabs, modern awnings
- Wind turbines, solar-panel farms, water treatment plants/tanks, silos, barns
- Rocket launchpad, domed observatory, modern lighthouse, modern concrete pier
- Owner blimp, hot-air balloon, propeller scout plane, elevated monorail & train
- Cruise liners, cargo container ships, modern ferries, cars, buses, vans, traffic signals
- Dashed road lines, crosswalks, modern roundabout markings, basketball courts, baseball fields, stadiums, parking lots, playgrounds, helipads
- Cone/pine evergreen trees (replaced by Kadamba, Peepal, Banyan, Coconut Palms, Banana clumps)

---

## 4. Configuration Knobs (`src/dwarka/config.ts`)

| Config Section | Key | Default | Description |
| --- | --- | --- | --- |
| `DWARKA_CONFIG` | `BASE_RADIUS_R` | `46` | Base island radius `R` before size factor `k` |
| `DWARKA_CONFIG` | `SIZE_CLASSES` | S `22%` (`0.78–0.90`), M `43%` (`0.90–1.05`), L `25%` (`1.05–1.18`), XL `10%` (`1.18–1.28`) | Smoothly bounded weighted size classes & `k` ranges |
| `DWARKA_CONFIG` | `ACROPOLIS_ELEVATION` | `0.46` | Elevated limestone terrace height for Royal Citadel & Plaza |
| `DWARKA_CONFIG.DIVINE_LAYER` | `enabled` | `true` | Master toggle for warm twinkling courtyard & avenue *diya* lamps |
| `DWARKA_CONFIG.DIVINE_LAYER` | `haloRings` / `rayCount` | `0` / `0` | Disabled around central Royal Palace roof (distinct from temple spires) |
| `DWARKA_CONFIG.DIVINE_LAYER` | `aartiIntervalSec` / `aartiSweepSec` | `20.0` / `4.0` | Periodic plinth lamp wave |
| `DWARKA_CONFIG.AMBIENT_LIFE` | `enabled` / `maxItems` | `true` / `24` | Toggles chariots, cows, elephants, and peacocks (zero humans) |
| `DWARKA_CONFIG.SEA_AND_SHIPS` | `rippleRingCount` / `rippleMaxOpacity` | `4` / `0.18` | Coastline outward ripple contours |
