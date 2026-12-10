# Palace Architecture & Design Spec — Royal Palace (`Rajaprasada`)

An artistic interpretation inspired by the legends of Dwarka in ancient Indian classical vocabulary (not claiming archaeological certainty).

---

## 1. Precinct Reservation & Scale
- **Module**: `src/palace/precinct.ts` (`reservePalacePrecinct`, `isInsidePalacePrecinct`)
- **Placement**: Reserved FIRST in `generate()` (`src/dwarka/plan.ts`) at city center facing the Harbour boulevard axis (`forwardX, forwardZ`).
- **Footprint**: Minimum width `14.0`, minimum depth `17.5` (`1.25×` width; `~245 sq units`, expanding up to `1.15×` on `L`/`XL` islands, never shrinking below `14.0 × 17.5` on `S` islands).
- **Clearance**: All non-palace landmarks, ward buildings, secondary Ward Nagara Temples, and trees strictly exclude the reserved precinct rectangle (`validateDwarkaPlan` + `palace.test.ts`).
- **Crown Ratio**: Central tower reaches at least `13.8–16.3` units tall, keeping `>= 2.0×` height over the next tallest landmark in the city while keeping any secondary shrine `<= 0.78×` palace spire height.

---

## 2. Front-to-Back Architectural Zones (`src/palace/`)
1. **Rajmarg Processional Approach (`approach.ts`)**: `3.2`-unit paved ivory/sandstone processional approach (`2×` standard road width), Kadamba double rows, carved Stambha lamp pillars every `~1.1×` width, banner poles every `~3×` widths, and sculpted stone guardian elephants (zero human riders).
2. **Simhadvara — Lion Gate (`simhadvara.ts`)**: Twin 3-tier gatehouse towers with glowing arched niches, battlemented parapets, gilded finials, carved *Torana* beam with *makara* volute curls, and twin free-standing monolithic Lion-Capital Stambha Pillars (`~1.4×` gate height).
3. **Outer Court & Reflecting Pool (`courts.ts`)**: Three-sided pillared cloisters (`2 rows × 9` carved pillars per side) with gilded roof trim framing a stepped rectangular reflecting pool (`~40%` court span) populated with `12` instanced bobbing lotus pads and `4` open pink lotus blossoms.
4. **Rajasabha — Open Royal Court Hall (`rajasabha.ts`)**: Raised stepped dais holding an open `7 × 5` grid of carved *Stambha* pillars (`ghata-pallava` base, lotus-bell capital, gold collar), 3-tier *phamsana* pyramidal roof with *gavaksha* arched motifs & corner finials, enclosing an elevated **empty golden throne** under a fringed *chhatra* parasol canopy flanked by *diya* oil-lamp rows.
5. **Inner Plaza & Main Palace Block (`mainPalace.ts` + `lod.ts`)**:
   - **Royal Plaza (A4)**: `2048px` procedural radial-masonry marble texture + step normal map + night-emissive `16-spoke` Sudarshana Chakra floor inlay right before the stairs.
   - **3-Tier Plinth**: `16` main front ceremonial steps with stair *aarti* lamps, auxiliary 3-side staircases, instanced *vedika* balusters, and corner lamp pillars.
   - **3 Palatial Storeys**: Ground 7-bay pillared arcade; First floor 7 carved cantilevered *jharokha* balcony bays with low-emissive jewel accents; Second floor recessed *jali* lattice loggia + lotus frieze bands.
   - **7-Tier Tapering Tower**: `4` corner 2-storey pyramidal pavilions framing a 7-tier spire tapering `8%` per tier (`4` lower deep-maroon & sandstone tiers with cantilevered balconies & lower corner turrets; top `3` tiers fully gilded), crowned by an octagonal golden pavilion, large sculpted *kalasha*, `~0.35×` tall gold flagpole with Chakra pennant, and a rotating (`6°/s`) Sudarshana Chakra crest.
6. **Antahpura (`antahpura.ts`)**: Rear private terraced courtyard containing a central tiered *Vrindavan Tulsi* planter, lotus pond, `4` Kadamba trees, and `4` corner garden *chhatri* pavilions.
7. **Ring of 16 Gem-Roofed Pavilions (`pavilions.ts`)**: Two symmetric arcs of `8` (`16` total) framing the compound across `4` distinct architectural variants: (0) Octagonal Chhatri Cupola, (1) Tiered Phamsana Pyramid, (2) Shala Barrel Vault, (3) Two-Tier Open Baradari — each with gilded finial and fluttering pennant.
8. **Flanking Udyana Gardens (`gardens.ts`)**: Symmetrical East & West groves featuring multi-lobe Kadamba/Peepal trees, lotus pools, instanced saffron/white/pink flower beds, and `5` gently strolling peacocks.

---

## 3. Materials, Lighting, Tour & LOD Budgets (`materials.ts`, `animation.ts`, `tour.ts`, `lod.ts`)
- **Royal Palette Tokens** (`src/styles/tokens.css` & `DWARKA_CONFIG.PALACE.royalTokens`): Ivory Marble `#F5ECDC` (`roughness: 0.35`), Sandstone `#DFB984` (`roughness: 0.85`), Deep Maroon `#782626` (`roughness: 0.60`), Saffron `#D97336`, Warm Gold `#E3A21A` (`metalness: 0.90, roughness: 0.28`), plus procedural spherical gradient PMREM `envMap` regenerated per Day/Night switch and micro-normal stone noise + vertex baked AO.
- **Lighting & Night Aarti**: Day mode casts soft key/rim directional illumination; Night mode activates `6` (`<= 8`) localized warm PointLights (`coneLightMat` gate wash, spire halo sprite, and `~25s` staircase Aarti wave sweeping lamps over `4s`).
- **3-LOD System (`lod.ts`)**: Distance-switched `near` (LOD 0), `mid` (LOD 1), and `far` (LOD 2) hierarchies with zoom hysteresis (always `LOD 0` in Palace View); merged static geometry per material bucket keeps Near LOD well under the `<= 120,000` triangle and `<= 150` draw-call limits.
- **"Palace" Tour (`tour.ts`)**: Pressing `"Palace"` (or `4` / `P`) starts a `14.0s` 5-waypoint fly-through (`Rajmarg -> Simhadvara -> Outer Court/Rajasabha -> Facade/Chakra Plaza -> Spire Crown`), immediately cancelled by any pointer, wheel, or keyboard input (snaps straight to final Palace view under `prefers-reduced-motion`). While in Palace View, `5` keyboard-focusable labels (`Simhadvara`, `Outer Court`, `Rajasabha`, `Antahpura`, `Royal Palace`) project cleanly over their architectural wings.
