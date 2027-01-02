# MY LIFE OS — Cinematic Executive Liquid Glass
## Authoritative Design & Motion Governance Specification

**Document ID:** `MLO-CELG-SPEC-01`  
**Stage Established:** `MLO-DS-STAGE-00` (Stage 0 — Technical Foundation & Governance)  
**Status:** **AUTHORITATIVE TARGET DIRECTION — VISUAL & MOTION IMPLEMENTATION NOT YET STARTED**  
**Supersedes:** Visual identity sections of `docs/MODERN_EXECUTIVE_LUXURY_DESIGN_SPEC.md` (`MEL-SPEC-01`) and `docs/DESIGN_SYSTEM_IMPLEMENTATION_BLUEPRINT.md` (`MLO-DS-BLUEPRINT-01` Rev 2.1). Historical audits, inventories, and verification data in those documents remain preserved for provenance.

> **Status & Evidence Legend**
> - **[AUTHORITATIVE]** — Binding design or technical requirement approved for Stage 1+ implementation.
> - **[HISTORICAL EVIDENCE]** — Verified fact or measurement recorded in earlier audits (`MLO-COMPLETE-DESIGN-MOTION-GAP-AUDIT-01`, `docs/DESIGN_GAP_ASSESSMENT.md`).
> - **[PROPOSED — NOT IMPLEMENTED]** — Planned architecture, token, or component design for Stage 1+. **Does not exist in production code today.**
> - **[UNVERIFIED]** — Requires headless Chromium or physical Android device verification.

---

## 1. Authoritative Vision — Four Equal Pillars `[AUTHORITATIVE]`

MY LIFE OS is a personal productivity and life-management operating system across **32 canonical modules** (`src/lib/navigation.ts`). Its target identity is **CINEMATIC EXECUTIVE LIQUID GLASS**:

1. **Advanced Liquid Glass**
   - Genuine optical depth across four distinct material levels (`L0` atmospheric canvas, `L1` high-legibility satin/pearl content, `L2` selective optical glass panels/controls, `L3` floating overlays/navigation/sheets/dialogs).
   - Controlled translucency, background color interaction, crisp specular rim highlights, soft inner light/shadow, layered separation, and bounded blur.
   - **Rule:** `backdrop-filter: blur()` alone does NOT constitute Liquid Glass. Dense lists, forms, and long-form reading surfaces (`EbookReaderModal`, `JournalView`, `MarkdownMessage`) belong on `L1`, not heavy blurred glass.
2. **Cinematic Luxury Color & Atmosphere**
   - Rich, harmonious, governed multicolor ecosystem — NOT restricted to 5–6 colors.
   - Approved candidate families: **Sapphire, Royal Indigo, Deep Violet, Orchid, Lavender, Amethyst, Champagne, Copper, Rose, Coral, Muted Teal, Muted Cyan, Graphite, Slate, Steel, Silver, Platinum, Pearl, Warm Neutrals.**
   - **Hard Brand Restrictions:**
     - **Electric Blue must NOT dominate primary brand identity.**
     - **Emerald must NOT dominate primary brand identity.**
   - **Preservation Exceptions:** Legitimate semantic success indicators, Quran/Islamic serene hues, Nutrition/botanical cues, chart series, book-cover palettes (`BookCover`, `libraryUtils`), and anatomical diagrams (`MuscleAnatomyDiagram`) remain valid when scoped to their proper role.
3. **Executive Professional Interface**
   - Strong, precise, modern, technologically advanced, calm, structured, and readable.
   - Every major module carries its own tasteful domain personality within one unified design language (e.g., Executive Command Center `dashboard`, Performance & Energy `fitness`, Modern Learning Studio `englishAcademy`, Serene Spiritual Space `media`/Quran & `qaza`, Luxury Ledger `finance`, Editorial Reading Lounge `reading`, Precision Productivity `tasks`, Futuristic Intelligence `coach`).
4. **Advanced Cinematic Motion**
   - Motion is a **primary design pillar**, not decoration.
   - Planned four-tier governed motion system: **Micro** (press/toggle/icon feedback), **Component** (cards, switches, sliders, progress), **Spatial** (navigation indicator, tab morph, Mini↔Expanded player), and **Cinematic** (non-blocking opening reveal, major view transitions).
   - Ambient motion is governed separately and MUST pause when the document is hidden (`visibilitychange`).
   - All motion MUST respect `prefers-reduced-motion` and compositor-friendly properties (`transform`, `opacity`, `clip-path`).

---

## 2. Independent Light & Dark Calibration `[AUTHORITATIVE]`

- Light Mode and Dark Mode are **independently engineered visual experiences**, never inverted copies of one another.
- Both must independently satisfy **WCAG 2.2 Level AA** contrast (`≥4.5:1` normal text, `≥3.0:1` large text and essential UI components/states) over actual composited translucent surfaces and brightest/darkest wallpaper zones.
- Minimum typography floor: **`11px`** for secondary metadata/badges and **`12px`** for navigation labels.
- Native controls must respect `color-scheme: light` / `color-scheme: dark`.
- Pre-hydration theme initialization (`index.html`, implemented in Stage 0) reuses existing authoritative `localStorage` state slots without introducing a second persistence system.

---

## 3. Android-First & Performance Requirements `[AUTHORITATIVE]`

- Primary target: modern portrait Android phones (narrow `320px–430px` viewports) plus tablet/desktop (`768px–1440px`).
- Portrait-native atmospheric wallpapers are required in Stage 1+ to eliminate the `~75%` horizontal crop caused by `16:9` landscape wallpapers.
- Eliminate `background-attachment: fixed` on mobile canvas planes in Stage 1+ (use GPU-friendly fixed pseudo-layer).
- Service Worker precache must contain **at most one intended entry per bundled asset** (Stage 0 removed the duplicate `copy-unbundled-src-assets` output).
- Avoid unbounded nested `backdrop-filter` blur stacks and `transition-all` layout animations.
- Touch targets should meet `≥44×44px` for primary interactive controls where layout permits.

---

## 4. Functional Preservation Contract `[AUTHORITATIVE]`

Visual and motion stages MUST preserve:
- React 19 + Vite 8 + Tailwind CSS v4 + Express (`server.ts`) architecture.
- Firebase Authentication, Cloud Firestore schemas/rules, account-scoped persistence, and cross-tab sync (`tests/sync.test.ts`).
- Gemini AI integration, Express `/api/*` routes, `CoachView`, AI teachers, streaming responses, and voice assistant.
- Quran offline downloads, audio playback, reading progress, `GlobalMiniPlayer`, `ExpandedPlayerModal` (`tests/quran.test.ts`).
- All 32 canonical modules, `Fitness`/`MuscleAnatomyDiagram`, `Nutrition`, `Finance`, `Qaza`, PDF/ePub reader, Arabic RTL + `Amiri` typography, PWA install, and offline mode.
- Public APIs of `src/components/ui.tsx` and `src/components/glass/index.tsx` during incremental consolidation.

---

## 5. Historical Audit Evidence vs. Current State `[HISTORICAL EVIDENCE]`

- **`docs/DESIGN_GAP_ASSESSMENT.md` (Historical Baseline):** Evaluated the *earlier* Mint-Graphite/Emerald app against *Modern Executive Luxury*, scoring **`49 / 100`** (with live Chromium captures under `docs/design-gap-evidence/`).
- **`MLO-LG-VISUAL-AUDIT-01` (Prior Audit):** Evaluated the subsequent Electric Blue iOS-26-inspired Liquid Glass layer and issued a qualitative **`REJECT`** verdict (Electric Blue dominance, dead `#lg-liquid-refract`, worst-case mathematical contrast failures, duplicated wallpaper precache, `background-attachment: fixed`).
- **`MLO-COMPLETE-DESIGN-MOTION-GAP-AUDIT-01` (Latest Read-Only Audit):** Cataloged all 32 canonical modules, shared component usage (`AccountView` holds 81 `Glass*` vs `ui.tsx` `658` `Card`), 34 apparently unused CSS tokens, 11 unused `Glass*` exports, 56–58 `<11px` hits, 32 `transition-all` occurrences, and 3 stray PDFs in `public/` (`693K`).
- **Stage 0 (`MLO-DS-STAGE-00`):** Established technical hygiene only — Service Worker deduplication, safe pre-hydration theme script, recalibrated `scripts/design-debt-scanner.mjs` (`v2.0.0-stage0`), this governance spec, dead-token classification, and public PDF inventory. **Zero visual redesigns or new Stage 1 color tokens have been implemented yet.**

---

## 6. Governance & Scanner Policy

- `scripts/design-debt-scanner.mjs` (`v2.0.0-stage0`) classifies findings across **9 governance buckets + `NEUTRAL_STRUCTURAL`**:
  `LEGACY_BRAND` (emerald + Electric Blue), `SEMANTIC_SUCCESS`, `SEMANTIC_WARNING`, `SEMANTIC_DANGER`, `MODULE_IDENTITY`, `DOMAIN_SPECIFIC`, `CHART_COLOR`, `DECORATIVE`, `NEUTRAL_STRUCTURAL`, `UNKNOWN_OR_SUSPICIOUS`.
- Mandatory invariant: `reconciliation.unreconciledDelta === 0` and deterministic SHA-256 output across repeated runs.
- Scanner output is a **governance signal, not a WCAG or visual sign-off.**

---

## 7. Proposed Future Architecture (NOT YET IMPLEMENTED) `[PROPOSED — NOT IMPLEMENTED]`

- **Stage 1:** Multi-family color tokens, module accent registry, L0/L1/L2/L3 optical surfaces, portrait-native WebP wallpapers, removal of `background-attachment: fixed`, keep/remove decision for `#lg-liquid-refract`, browser contrast verification.
- **Stage 2:** Four-tier motion tokens, `visibilitychange` ambient pause, elimination of `32` `transition-all`, spatial active nav/tab indicator, non-blocking opening stagger.
- **Stage 3:** Upgrade `src/components/ui.tsx` internals to consume Stage 1 tokens, resolve 4 Blue-on-Emerald clashes, lift `<11px` floor, wire `--lg-chart-1..5`, prune/wire 11 unused `Glass*` exports.
- **Stage 4:** Flagship identity upgrades (`dashboard`, `finance`, `stats`, `settings`, `tasks`, `focus`).
- **Stage 5:** Isolated module migrations (`media`, `coach`, `reading`, `fitness`, `ilmAcademy`, `englishAcademy`, `arabicAcademy`).
- **Stage 6:** Remaining secondary modules, approved brand icon suite refresh, full Android Chrome PWA + desktop QA.

---

## 8. Unverified Assumptions Requiring Runtime Testing `[UNVERIFIED]`

- Actual composited pixel contrast across Light & Dark wallpapers at `320–1440px`.
- Real Android Chrome GPU FPS, scroll smoothness, and thermal behavior under `backdrop-filter`.
- Cold-load theme paint timing when Firebase Auth uses IndexedDB persistence (`firebaseLocalStorageDb`).
- RTL Arabic (`Amiri`) diacritic rendering at narrow portrait widths.
- Perceived quality of motion, sheet physics, focus traversal, and screen-reader announcements.
- Visual review of binary PNG PWA icons (`pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png`, `apple-touch-icon.png`).
