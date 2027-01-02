# MY LIFE OS — Stage 2.0 Pre-Gate Baseline Verification Report

**Project ID:** `MLO-CELG-STAGE-02-PHASE-2.0`  
**Mode:** Strictly Read-Only Verification (`0` source edits, `0` dependency changes)  
**Authoritative Spec:** `docs/CINEMATIC_EXECUTIVE_LIQUID_GLASS_SPEC.md` (`MLO-CELG-SPEC-01`)  
**Stage Baselines:** `docs/MLO-CELG-STAGE-01-COMPLETION-REPORT.md`, `docs/MLO-GLOBAL-WALLPAPER-01-COMPLETION-REPORT.md`, `docs/MLO-CELG-STAGE-02-AUDIT-REPORT.md`  
**Status Legend:** `PASS` · `FAIL` · `UNVERIFIED` · `NOT APPLICABLE`

---

## 1. Executive Verdict

Stage 1's global Light/Dark wallpapers (`platinum-light-mobile.jpg` & `obsidian-dark-mobile.jpg`), L1–L3 glass materials, 7-viewport responsiveness (`320–1440px`), 320px Arabic RTL (`Arab akademiyasi` & `Qurʼon`), and all four regression checks (`tsc`, `80/80` tests, `design-debt-scanner`, `vite build`) **`PASS`** with zero console errors, zero page errors, zero horizontal overflow, and strong measured contrast (`6.21:1` to `16.98:1`) on all text inside `L1`/`L2`/`L3` glass surfaces, buttons, navigation, dialogs, and `:focus-visible` outlines.

However, live pixel sampling and screenshot inspection uncovered **1 High-visibility contrast defect (`FAIL`)** on muted/secondary text rendered directly on bare `L0` canvas without glass backing (where bright/dark metallic wallpaper curves cross text at `1.06:1–1.41:1` locally), plus **important performance & device warnings**: desktop `4× CPU` theme switching triggers `961.64ms` style recalculation (`~3.7 FPS`), cold boot incurs `11` long tasks (`max 388.34ms`), and physical Android Mali/Adreno GPU behavior remains **`UNVERIFIED`**.

---

## 2. Environment and Available Tooling

| Component | Version / Status | Verification Notes |
|---|---|---|
| **Runtime & Shell** | `Node v22.24.0`, local Express dev server (`http://127.0.0.1:3000`, `HTTP 200 OK`) | Live running app verified |
| **Browser Binary** | `HeadlessChrome/155.0.8059.12` (`/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell`) | Driven via native Node 22 WebSocket CDP `1.3` with `--use-gl=angle --use-angle=swiftshader --enable-webgl` |
| **GPU Rasterizer** | Software ANGLE SwiftShader (desktop container) | **NOT** equivalent to physical Android Adreno/Mali GPU |
| **Node Test / Build Tools** | `TypeScript` (`npx tsc --noEmit`), `tsx`, `Vite 8.4.6`, `esbuild` | Verified without modifying dependencies |
| **Missing / Unavailable** | `playwright` / `puppeteer` npm packages, physical Android phone, OS Battery Saver API | Pixel sampling executed directly on CDP `Page.captureScreenshot({ fromSurface: true })` PNG buffers via pure-Node `zlib` PNG decoder |

---

## 3. Files Inspected & Source Integrity Proof

- **Authoritative & Design Docs:** `docs/CINEMATIC_EXECUTIVE_LIQUID_GLASS_SPEC.md`, `docs/MLO-CELG-STAGE-01-COMPLETION-REPORT.md`, `docs/MLO-GLOBAL-WALLPAPER-01-COMPLETION-REPORT.md`, `docs/MLO-CELG-STAGE-02-AUDIT-REPORT.md`.
- **Source Files Inspected (Read-Only):** `src/index.css`, `src/App.tsx`, `src/lib/navigation.ts`, `src/components/glass/index.tsx`, `src/components/arabic/*`, `src/components/media/QuranPlayerView.tsx`.
- **Workspace Immutability Checksum:** Collective SHA-256 across all files in `src/`, `public/assets/wallpapers/`, `index.html`, `package.json`, and `.stage1-backup/` before and after verification remained identical (`3a26ff1a7a5d60a7e7b287c1d437bfe707b5f3f448120a696a9800ec2c09b470`). Zero source files or dependencies were modified.

---

## 4. Wallpaper Verification Matrix

Verified live in Chromium across all 7 widths × both Light (`platinum-light-mobile.jpg`) and Dark (`obsidian-dark-mobile.jpg`) modes (`14 / 14` checks **`PASS`**):

| Viewport | Light Mode Wallpaper & State | Dark Mode Wallpaper & State | Horizontal Overflow (`scrollWidth > innerWidth`) | `.lg-canvas::before` Geometry & Animation | Status |
|---|---|---|---|---|---|
| `320×693` | `platinum-light-mobile.jpg` (`756×1344`, `dark: false`) | `obsidian-dark-mobile.jpg` (`756×1344`, `dark: true`) | `false` (`320 / 320`) | `position: fixed; zIndex: -1; pointerEvents: none; backgroundAttachment: scroll; backgroundSize: cover; animationName: none` | **`PASS`** |
| `360×800` | `platinum-light-mobile.jpg` (`dark: false`) | `obsidian-dark-mobile.jpg` (`dark: true`) | `false` (`360 / 360`) | Identical (`fixed`, `scroll`, `cover`, `animation: none`) | **`PASS`** |
| `393×852` | `platinum-light-mobile.jpg` (`dark: false`) | `obsidian-dark-mobile.jpg` (`dark: true`) | `false` (`393 / 393`) | Identical | **`PASS`** |
| `430×932` | `platinum-light-mobile.jpg` (`dark: false`) | `obsidian-dark-mobile.jpg` (`dark: true`) | `false` (`430 / 430`) | Identical | **`PASS`** |
| `768×1024` | `platinum-light-mobile.jpg` (`dark: false`) | `obsidian-dark-mobile.jpg` (`dark: true`) | `false` (`762 / 768`) | Identical | **`PASS`** |
| `1024×768` | `platinum-light-mobile.jpg` (`dark: false`) | `obsidian-dark-mobile.jpg` (`dark: true`) | `false` (`1018 / 1024`) | Identical | **`PASS`** |
| `1440×900` | `platinum-light-mobile.jpg` (`dark: false`) | `obsidian-dark-mobile.jpg` (`dark: true`) | `false` (`1434 / 1440`) | Identical | **`PASS`** |

- **Direct Asset Probe (`wallpaperAssetProbe`):** Both `/assets/wallpapers/platinum-light-mobile.jpg` and `/assets/wallpapers/obsidian-dark-mobile.jpg` loaded HTTP 200 with `naturalWidth: 756`, `naturalHeight: 1344`, `0` failed local network requests, `0` console errors, `0` page errors.
- **Note on Landscape Aspect Framing:** Because only `756×1344` portrait JPEGs are currently supplied (`MLO-GLOBAL-WALLPAPER-01`), `1024×768` and `1440×900` use proportional `background-size: cover` cropping (`vp-1440-light.png`, `vp-1440-dark.png`) with zero stretching or distortion.

---

## 5. Glass Material Verification

| Layer / Rule | Expected Behavior | Live Computed Runtime Value (`393×852`) | Status |
|---|---|---|---|
| **L0 Canvas Separation** | `.lg-canvas::before` isolated behind UI (`z-index: -1`), independent of animated cards | `position: fixed; zIndex: -1; pointerEvents: none; animationName: none` | **`PASS`** |
| **L1 Satin Glass** | Controlled ~`8px` blur (`saturate 125%`) | `blur(8px) saturate(1.25)` | **`PASS`** |
| **L2 Optical Glass Cards** | `18px` blur + `160%` saturation + dual hairline rim | `blur(18px) saturate(1.6)` (verified visually across `vp-393-*.png` & `vp-1440-*.png`) | **`PASS`** |
| **L3 Chrome / Dialogs** | Navigation chrome `24px` blur; Search Dialog blurred overlay | Chrome: `blur(24px) saturate(1.7)`; `GlobalSearchModal`: `blur(8px) saturate(1.2)` (inherits subtle panel class inside L3 backdrop) | **`PASS`** |
| **Nested Anti-Stacking Rule** | `.glass-card .glass-card` / `.glass-elevated .glass-card` forces `backdrop-filter: none` | CSS rule present in `src/index.css`; Dashboard initial DOM had no nested card DOM (`no-nested-dom-found`) | **`UNVERIFIED`** *(live DOM instance not triggered)* |

---

## 6. Live Composited Contrast Results (`393×852`, Real PNG Pixel Sampling)

**Methodology:** Captured GPU-composited PNG frames (`deviceScaleFactor: 1`, `fromSurface: true`), isolated glyph boxes via `Range.getClientRects()`, and compared core stroke pixels (`3rd` percentile Light / `97th` Dark; plus conservative `8th`/`92nd` percentile) against adjacent surface background pixels behind the element.

### 6.1 Light Mode (`platinum-light-mobile.jpg`)

| UI Element / Surface | Sample Text | Font Size | Measured FG / BG RGB | Core Contrast | Conservative (p08) | WCAG Target | Status |
|---|---|---|---|---|---|---|---|
| Header Title (`.glass-chrome`) | `MY LIFE OS` | `16px` | `rgb(18,24,38)` / `rgb(249,250,252)` | **`16.98:1`** | `16.98:1` | `>=4.5:1` | **`PASS`** |
| Secondary Text (Day Ribbon `L2`) | `Du` | `11px` | `rgb(42,52,71)` / `rgb(237,238,240)` | **`10.76:1`** | `8.99:1` | `>=4.5:1` | **`PASS`** |
| Primary CTA (`.glass-btn-primary`) | `Vazifa qoʻshish` | `14px` | `rgb(247,249,252)` / `rgb(30,81,141)` | **`7.61:1`** | `7.42:1` | `>=4.5:1` | **`PASS`** |
| AI Droplet (`.lg-droplet`) | `AI` | `12px` | `rgb(22,63,115)` / `rgb(244,246,252)` | **`9.75:1`** | `9.10:1` | `>=4.5:1` | **`PASS`** |
| Glass Card (L2 KPI Value) | `0` | `24px` | `rgb(18,24,38)` / `rgb(247,248,251)` | **`16.70:1`** | `16.70:1` | `>=3.0:1` | **`PASS`** |
| Bottom Nav Active (`Asosiy`) | `Asosiy` | `11px` | `rgb(22,63,115)` / `rgb(246,247,252)` | **`9.85:1`** | `8.14:1` | `>=4.5:1` | **`PASS`** |
| Bottom Nav Inactive (`Vazifalar`) | `Vazifalar` | `11px` | `rgb(47,57,75)` / `rgb(246,249,253)` | **`11.00:1`** | `8.31:1` | `>=4.5:1` | **`PASS`** |
| Focus Indicator (`:focus-visible`) | `2px solid` ring (`Gemini AI`) | UI | `rgb(29,78,137)` / `rgb(239,241,247)` | **`7.43:1`** | — | `>=3.0:1` | **`PASS`** |
| Dialog (`L3 GlobalSearchModal`) | `Otjimaniya (Push-ups)` | `14px` | `rgb(15,23,43)` / `rgb(163,166,174)` | **`7.32:1`** | `6.20:1` | `>=4.5:1` | **`PASS`** |
| **Bare L0 Module Breadcrumb** *(no card)* | `Taʼlim va bilim` | `12px` | `rgb(51,61,79)` / worst crease `rgb(74,83,99)` | `8.35:1` *(med)* / **`1.41:1`** *(ridge)* | — | `>=4.5:1` | **`FAIL`** |
| **Bare L0 Module Subtitle** *(no card)* | `CEFR A1–C2 · Modern Standard Arabic` | `12px` | `rgb(59,71,93)` / worst crease `rgb(63,75,97)` | `5.17:1` *(med)* / **`1.06:1`** *(ridge)* | — | `>=4.5:1` | **`FAIL`** |

### 6.2 Dark Mode (`obsidian-dark-mobile.jpg`)

| UI Element / Surface | Sample Text | Font Size | Measured FG / BG RGB | Core Contrast | Conservative (p92) | WCAG Target | Status |
|---|---|---|---|---|---|---|---|
| Header Title (`.glass-chrome`) | `MY LIFE OS` | `16px` | `rgb(245,247,252)` / `rgb(42,48,58)` | **`12.38:1`** | `12.38:1` | `>=4.5:1` | **`PASS`** |
| Secondary Text (Day Ribbon `L2`) | `Du` | `11px` | `rgb(220,227,242)` / `rgb(37,44,58)` | **`10.88:1`** | `9.51:1` | `>=4.5:1` | **`PASS`** |
| Primary CTA (`.glass-btn-primary`) | `Vazifa qoʻshish` | `14px` | `rgb(247,249,252)` / `rgb(43,94,159)` | **`6.21:1`** | `6.10:1` | `>=4.5:1` | **`PASS`** |
| AI Droplet (`.lg-droplet`) | `AI` | `12px` | `rgb(201,224,252)` / `rgb(27,39,55)` | **`11.17:1`** | `11.17:1` | `>=4.5:1` | **`PASS`** |
| Glass Card (L2 KPI Value) | `0` | `24px` | `rgb(245,247,252)` / `rgb(44,51,64)` | **`11.84:1`** | `11.84:1` | `>=3.0:1` | **`PASS`** |
| Bottom Nav Active (`Asosiy`) | `Asosiy` | `11px` | `rgb(201,224,252)` / `rgb(50,63,83)` | **`7.89:1`** | `7.10:1` | `>=4.5:1` | **`PASS`** |
| Bottom Nav Inactive (`Vazifalar`) | `Vazifalar` | `11px` | `rgb(215,223,237)` / `rgb(25,35,50)` | **`11.80:1`** | `10.19:1` | `>=4.5:1` | **`PASS`** |
| Focus Indicator (`:focus-visible`) | `2px solid` ring (`Gemini AI`) | UI | `rgb(155,195,245)` / `rgb(15,21,32)` | **`10.03:1`** | — | `>=3.0:1` | **`PASS`** |
| Dialog (`L3 GlobalSearchModal`) | `Otjimaniya (Push-ups)` | `14px` | `rgb(241,245,249)` / `rgb(20,25,34)` | **`16.08:1`** | `14.71:1` | `>=4.5:1` | **`PASS`** |
| **Bare L0 Module Breadcrumb** *(no card)* | `Taʼlim va bilim` | `12px` | `rgb(198,205,218)` / worst highlight `rgb(180,187,200)` | `12.05:1` *(med)* / **`1.21:1`** *(ridge)* | — | `>=4.5:1` | **`FAIL`** |
| **Bare L0 Module Subtitle** *(no card)* | `CEFR A1–C2 · Modern Standard Arabic` | `12px` | `rgb(185,196,219)` / worst highlight `rgb(178,190,213)` | `9.67:1` *(med)* / **`1.07:1`** *(ridge)* | — | `>=4.5:1` | **`FAIL`** |

- **Unverified Sub-Cases:** QuickCapture `+` FAB opens a floating speed-dial action stack (`sheet-quickcapture-real-light.png`) rather than a direct `role="dialog"` bottom sheet (`UNVERIFIED` pixel contrast on inner `GlassBottomSheet` capture form + pure standalone `L1` modal sheet).

---

## 7. RTL 320px Verification Results (`320×693`)

Tested live on `Arab akademiyasi` (Dashboard, Alifbo Light/Dark, Oʻqish, Mashqlar) and `Media markazi → Qurʼon` (`1. Al-Faatiha`, Light/Dark):

| Check | Result (`320×693`) | Evidence | Status |
|---|---|---|---|
| Horizontal Overflow (`scrollWidth <= 320`) | `320 / 320` (`overflow: false`) across all 7 tested Arabic/Quran views | `phase20-results.json`, `phase20-extra.json` | **`PASS`** |
| RTL Direction (`dir="rtl"` & CSS `direction`) | `0` mismatches across up to `15` visible RTL elements per screen | `rtl-320-arabic-reading.png`, `rtl-320-quran-real-*.png` | **`PASS`** |
| Arabic Typography (`Amiri`) & Diacritics | `Amiri, "Noto Naskh Arabic", serif` rendered cleanly; harakat/tashkil legible without vertical collision | `rtl-320-arabic-reading.png`, `rtl-320-quran-real-light.png` | **`PASS`** |
| Glyph Clipping / Truncation | `clippedCount: 0` across all 7 RTL screens | Automated DOM `scrollWidth` vs `clientWidth` + viewport bounds | **`PASS`** |
| Bottom Dock Clearance | `main` has `paddingBottom: 107.6px` clearing bottom dock bar | `phase20-results.json` *(note: fixed `QuickCapture` `+` FAB overlaps bottom-right scroll edge mid-scroll)* | **`PASS`** |
| RTL-Specific Keyboard Focus Ring & Mid-Stream Mixed Bidirectional Input | Dashboard header focus verified; RTL Arabic sub-button Tab traversal & live Arabic RTL typing not separately captured | — | **`UNVERIFIED`** |

---

## 8. Chromium Performance Baseline (`393×852`)

Measured in `HeadlessChrome/155.0.8059.12` (ANGLE SwiftShader CPU rasterizer). **Disclaimer:** Desktop Chromium + `4× CPU` throttling is a **software baseline only**, NOT equivalent to physical Android Mali/Adreno GPU timing.

| Scenario | CPU Throttle | Avg Frame (`ms`) / FPS | Max Frame (`ms`) | Frames `>16.7ms` / Total | Layout Count Delta / Duration | RecalcStyle Count / Duration | Long Tasks (`>=50ms`) | CLS |
|---|---|---|---|---|---|---|---|---|
| **Cold Boot** (Light) | `1×` | `DCL 1971ms`, `FCP 2236ms` | — | — | `9` (`54.47ms`) | `12` (`34.58ms`) | `11` (`max 388.34ms`) | — |
| **Dashboard Scroll Sweep** | `4×` | **`24.81ms` (~40.3 FPS)** | `133.3ms` | `11 / 45` (`9` >33.3ms) | **`0` (`0ms`)** | `17` (`9.55ms`) | `4` (`max 167.44ms`) | **`0`** |
| **4-Route Navigation Cycle** | `4×` | `44.56ms` (~22.4 FPS) | `600.0ms` | `30 / 95` (`21` >33.3ms) | `14` (`90.33ms`) | `73` (`216.14ms`) | `23` (`max 551.97ms`) | **`0`** |
| **Theme Switch (`Dark ↔ Light`)** | `1×` | `36.52ms` (~27.4 FPS) | `166.6ms` | `25 / 47` | `2` | `27` | *(Script `171.59ms`)* | — |
| **Theme Switch (`Dark ↔ Light`)** | `4×` | **`271.20ms` (~3.7 FPS)** | `666.6ms` | `11 / 11` | `2` (`0.65ms`) | **`9` (`961.64ms`!)** | `23` (`max 499.19ms`) | **`0`** |
| **Search Dialog + QuickCapture FAB** | `4×` | `283.33ms` (~3.5 FPS) | `566.6ms` | `4 / 4` | `7` (`39.41ms`) | `12` (`35.95ms`) | `19` (`max 305.89ms`) | **`0`** |

**Key Baseline Findings:**
1. **Zero Scroll Layout Thrashing:** `LayoutCountDelta: 0` during scrolling proves Stage 1's `.lg-canvas::before` fix avoids scroll reflows cleanly.
2. **Theme-Switch Style Recalc Bottleneck:** Toggling `html.dark` causes `961.64ms` of CSS recalculation under `4× CPU` (even at `1×`, `25/47` frames exceed `16.7ms`), directly validating Stage 2 Phase 2.4's need to streamline synchronized theme choreography rather than cascading heavy `transition-all` / `box-shadow` transitions simultaneously.
3. **Cold Boot & Route Unmount JS Cost:** `11` boot long tasks (`up to 388ms`) and `23` route-switch long tasks (`up to 552ms`) stem from synchronous `3.5 MB` JS evaluation and full-tree `<main key={section}>` remounting.

---

## 9. Regression Test Results (`4 / 4 PASS`)

| Check | Exact Command | Outcome | Key Output |
|---|---|---|---|
| TypeScript Check | `npx tsc --noEmit` | **`PASS`** (`Exit 0`) | Zero errors |
| Unit & Integration Tests | `npx tsx --test tests/sync.test.ts tests/quran.test.ts` | **`PASS`** (`Exit 0`) | `80/80` pass (`1827.87ms`) |
| Design Debt Scanner | `node scripts/design-debt-scanner.mjs` | **`PASS`** (`Exit 0`) | `v2.0.0-stage0`, `150` files, `unreconciledDelta: 0`, SHA-256 `ea48ee24...` |
| Production Build + SW | `npm run build` | **`PASS`** (`Exit 0`) | `2.43s`, `27` precache entries (`9,987.05 KiB`), JS `3,516.43 kB`, CSS `199.40 kB` |

---

## 10. Defects and Severity

| ID | Severity | Area & Location | Reproducible Issue | Observed Impact |
|---|---|---|---|---|
| **DEF-2.0-01** | **High** *(WCAG 2.2 AA Contrast)* | Module subtitles / breadcrumbs directly over bare `L0` canvas (`src/components/glass/index.tsx` `GlassBackBar`, `ArabicAcademyView.tsx`, `ArabicAlphabet.tsx`, `MediaCenterView.tsx`) | Render Light (`393×852`) or Dark (`320×693`) on `Arab akademiyasi` (`Alifbo`) or `Media markazi`; inspect `Taʼlim va bilim`, `CEFR A1–C2...`, or `"Qurilmada arabcha TTS ovozi topilmadi"` | Text has no `L1`/`L2` glass backing and crosses Platinum dark shadow creases (`1.06:1–1.41:1`) or Obsidian silver highlights (`1.07:1–1.21:1`), making portions visually illegible (`rtl-320-arabic-alphabet-dark.png`, `l0-subtext-light.png`). |
| **DEF-2.0-02** | **Medium** *(Performance)* | Global theme toggle (`src/App.tsx:281–298`, `src/index.css`) | Toggle Light ↔ Dark on `393×852` under `4× CPU` | `961.64ms` `UpdateLayoutTree` + `23` long tasks (`max 499ms`), dropping to `3.7 FPS` (`avg 271.2ms`) under CPU throttle (`25/47` frames `>16.7ms` even at `1×`). |
| **DEF-2.0-03** | **Low–Medium** *(Performance)* | Route unmount & `3.5 MB` main bundle (`src/App.tsx:809`) | Switch tabs under `4× CPU` | Full subtree unmount/remount yields `551.97ms` max long task & `1669.9ms` script execution across 4 routes. |
| **DEF-2.0-04** | **Low** *(Visual Overlap Note)* | Fixed `QuickCapture` `+` button (`src/components/QuickCapture.tsx:191`) | View scrollable module lists at `320–393px` | Fixed FAB overlaps bottom-right corner of scrolling cards mid-scroll (expected fixed FAB placement; bottom padding `107.6px` clears final resting item). |

---

## 11. Unverified Items and Exact Reasons

| Item | Status | Exact Reason |
|---|---|---|
| **Physical Android GPU FPS (60/120 Hz) & Thermal Stability** | **`UNVERIFIED`** | Container provides software ANGLE SwiftShader in desktop `chrome-headless-shell` only; no physical Adreno/Mali Android device connected. |
| **Inner `GlassBottomSheet` & Nested Card Anti-Stacking Live Pixels** | **`UNVERIFIED`** | `QuickCapture` `+` opened floating action menu (`sheet-quickcapture-real-light.png`), and initial Dashboard DOM had zero nested `.glass-card .glass-card` elements rendered. |
| **Auth-Gated Views (`AccountView`), Active `GlobalMiniPlayer`/`ExpandedPlayerModal`, EPUB Reader** | **`UNVERIFIED`** | Testing executed cleanly in guest mode; signed-in Firestore sync views and active audio playback states were outside unauthenticated DOM paths. |
| **RTL Arabic Input Typing & Direct `:focus-visible` inside `Arab akademiyasi`** | **`UNVERIFIED`** | Verified RTL static/list/Alifbo/Quran layout at `320px` and `:focus-visible` on header controls, but did not type live Arabic text or Tab through every RTL sub-button. |

---

## 12. Evidence Inventory (`docs/visual-evidence/stage2-phase-2.0/`)

All artifacts generated exclusively during this read-only run (`29` files total):
- **Structured Output JSON:** `phase20-results.json`, `phase20-extra.json` (viewport metrics, PNG pixel RGB & WCAG contrast outputs, RTL DOM checks, CDP trace summaries, `4×` & `1×` frame timings).
- **7-Viewport Light/Dark Captures:** `vp-{320,393,768,1440}-{light,dark}.png`.
- **Contrast, Bare-L0 & Overlay Captures:** `contrast-dashboard-{light,dark}.png`, `l0-subtext-{light,dark}.png`, `modal-search-{light,dark}.png`, `sheet-quickcapture-{light,dark}.png`, `sheet-quickcapture-real-{light,dark}.png`.
- **320px RTL Arabic & Quran Captures:** `rtl-320-arabic-dashboard.png`, `rtl-320-arabic-alphabet-{dark,light}.png`, `rtl-320-arabic-reading.png`, `rtl-320-arabic-exercises.png`, `rtl-320-quran-{light,dark}.png`, `rtl-320-quran-real-{light,dark}.png`.

---

## 13. Phase 2.1 Readiness Assessment

Phase 2.1 of `docs/MLO-CELG-STAGE-02-AUDIT-REPORT.md` introduces strictly **foundational, backward-compatible CSS motion tokens (`--celg-motion-*`), reactive reduced-motion/visibility hooks (`src/lib/motion.ts`), and `@media (prefers-reduced-motion: reduce)` fixes** (plus `.stage2-backup/`). None of those Phase 2.1 additions worsen `DEF-2.0-01` or alter Stage 1 color/material contracts. However:
1. **`DEF-2.0-01` (bare `L0` text contrast over metallic wallpaper ridges)** MUST be logged for resolution (e.g., adding a subtle `L1` header glass pill/backdrop on `GlassBackBar` and module intro banners / alert strips during Stage 3 or an authorized pre-Phase-2.4 contrast patch).
2. **`DEF-2.0-02` (`961ms` theme-toggle CSS recalc)** MUST be factored directly into Phase 2.4's synchronized Light↔Dark choreography design so Stage 2 reduces rather than increases theme-switch frame cost.

---

**PASS WITH WARNINGS — PHASE 2.1 READY WITH EXPLICIT LIMITATIONS**
