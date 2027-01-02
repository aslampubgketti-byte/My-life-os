> **Governance Notice (Stage 0 — `MLO-DS-STAGE-00`):** Visual identity and migration sequencing rules in this document are **superseded** by [`docs/CINEMATIC_EXECUTIVE_LIQUID_GLASS_SPEC.md`](./CINEMATIC_EXECUTIVE_LIQUID_GLASS_SPEC.md) (`MLO-CELG-SPEC-01`). This file is preserved intact as **historical blueprint provenance**.

# MY LIFE OS — Design System Implementation Blueprint

**Document ID:** `MLO-DS-BLUEPRINT-01` (**Revision 2.1 — Final Audit-Verified Implementation Plan**)  
**Phase:** Strategic Planning & Design Systems Architecture (**Document-Only Refinement — No Implementation**)  
**Authoritative Visual Identity:** **MODERN EXECUTIVE LUXURY** (`Professional Authority × Modern Technology × Quiet Luxury`)  
**Target Standard:** **WCAG 2.2 Level AA** *(with `SC 2.4.13` tracked only as an optional AAA target)* · Light & Dark First-Class Themes · Android-First Responsive (`320px–1440px`)  
**Governing Principle:** *"Less visual noise. More clarity. More control. Quiet luxury."*  
**Scope Guarantee (Planning/Refinement Stage Only):** Zero application source files (`src/**`), CSS/tokens, components, `index.html`, `package.json`, `package-lock.json`, `public/**`, `tests/**`, Firebase configs, backend files, database schemas, dependencies, prototypes, or other documentation files were modified during this refinement. Only this document (`docs/DESIGN_SYSTEM_IMPLEMENTATION_BLUEPRINT.md`) was updated. *(Note: This planning-stage freeze does not prohibit explicitly approved future Phase 7 asset changes such as the `CR-11` PWA icon refresh.)*

> **Provenance & Evidence Legend (Used Consistently Throughout)**
> - **`[VERIFIED EXISTING]`** — Directly observed in repository files (`src/**`, `index.html`, `package.json`, `capacitor.config.json`, `android-integration/`, `public/`, `tests/`, `docs/`), static scans, or computed mathematically via relative luminance formula.
> - **`[DOCUMENTED DECISION]`** — Established by the user brief, *MY LIFE OS Design North Star*, `docs/MODERN_EXECUTIVE_LUXURY_DESIGN_SPEC.md` (`MEL-SPEC-01`), `docs/DESIGN_GAP_ASSESSMENT.md`, or the formal Revision 2 decision resolutions.
> - **`[PROPOSED STANDARD]`** — Implementation-ready architectural specification authored by this Blueprint to close gaps, govern execution, and resolve conflicts.
> - **`REQUIRES VERIFICATION`** — Runtime fact, metric, or future test outcome that cannot be confirmed from static repository inspection alone and must be verified before claiming compliance.

---

## 1. Executive Design Strategy

### 1.1 Strategic Mandate & Scope
`[DOCUMENTED DECISION]` MY LIFE OS is a **personal-first Life Operating System**—not a generic SaaS dashboard, task manager, or public marketing product—spanning **32 navigable modules**, the responsive **`more` Hub**, global shell chrome, persistent audio playback surfaces, and specialized workspaces (`Ilm`, `English`, `Arabic`, `Reading`, `Media/Quran`, `Fitness`, `Nutrition`, `AI Coach`, `Finance`, `Account`).

`[VERIFIED EXISTING]` The codebase runs on **React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + Express (`server.ts`) + Firebase Auth + Cloud Firestore + PWA (`vite-plugin-pwa`)**, currently scoring **`49 / 100`** against Modern Executive Luxury in `docs/DESIGN_GAP_ASSESSMENT.md`. Its underlying engineering foundations are strong:
- Dual-theme `--lg-*` CSS custom property architecture (`src/index.css`) with `@custom-variant dark (&:where(.dark, .dark *));`.
- Shared accessible modal infrastructure (`useDialogA11y` in `src/components/glass/index.tsx`), `GlassLanguageContext`, GPU-composited motion (`usePresence`, `useSlidingIndicator`), and `prefers-reduced-motion` / `prefers-reduced-transparency` rules.
- Arabic RTL (`Amiri` + `.rtl-arabic` + `unicode-bidi: isolate`) and `.tabular-nums` data formatting.
- Zero horizontal document overflow (`scrollWidth === innerWidth`) across all 8 tested viewports (`320–1440px`).

`[PROPOSED STANDARD]` The redesign strategy is a **token-first, primitive-second, vertical-slice migration** that preserves 100% of existing business logic, Firestore schemas, Firebase Auth, sync engine (`src/lib/syncEngine.ts`), offline media coordinator, Express API routes, and PWA architecture. It eliminates **four systemic gaps**:
1. **Brand & Contrast Retirement:** Replace the Mint-Graphite + Emerald Green system (`#080B0A` / `#F4F7F5` / `#10B981` / `#059669`, Light CTA `3.77:1` fail, Dark muted `4.18:1` fail) with **Graphite `#171A20`**, **Soft White `#F3F4F6`**, **Platinum `#D9DEE7`**, **Silver `#AAB4C3`**, and **Deep Blue `#263D60`** (`9.94:1` AAA CTA contrast).
2. **UI System Unification:** Consolidate three competing UI generations (`--lg-*` bespoke views, `AccountView` `Glass*` primitives, and 28 legacy raw-element/Tailwind views) onto one contract while respecting specialized interactions (`QuranPlayerView`, `EbookReaderModal`, `MuscleAnatomyDiagram`, canvas/media sliders).
3. **Material & Form Discipline:** Remove blanket `backdrop-filter: blur(12px)` from Layer 1 content cards (up to 28 simultaneous blurred cards on `More` Hub), enforce `color-scheme: dark/light` for native pickers, raise all text to the **`11px` floor**, and replace bouncy spring easing (`1.32` overshoot) with crisp damped settling.
4. **Shell & Responsive Hardening:** Resolve `QuickCapture` FAB collisions (`320–768px`), clipped tab/filter strips, `768px` tablet dock awkwardness, sub-`40/44px` touch targets, and multi-CTA competition.

### 1.2 Non-Negotiable Visual Identity Pillars
`[DOCUMENTED DECISION]`
- **Professional Authority:** Decisive typographic hierarchy, crisp `1px` architectural hairlines, restrained radii, zero visual gimmicks, zero playful neon/gaming aesthetics.
- **Modern Technology:** Precision `tabular-nums`, GPU-composited transitions (`transform`/`opacity` only, `≤240ms`), selective translucent chrome where depth serves hierarchy, zero decorative pulsing dots.
- **Quiet Luxury:** 60–30–10 color restraint (**~60%** neutral canvas, **~30%** architectural surfaces & hairline structure, **~10%** Deep Blue focal interactions), cool monochrome neutrality, balanced whitespace without empty bloat, and equal craft in both Light and Dark Mode.

---

## 2. Authoritative Design Decisions

| # | Decision Area | Authoritative Standard | Status & Provenance |
|---|---|---|---|
| **D-01** | **Foundation Color Palette** | Graphite `#171A20`, Silver `#AAB4C3`, Soft White `#F3F4F6`, Platinum `#D9DEE7`, Deep Blue `#263D60`. Electric Blue (oversaturated bright blue outside the muted `#263D60` brand ramp `H 213°–217°, S ≤ 46%`) is prohibited — never judged by HSL range alone (§13.4). Emerald Green is retired as brand accent, hero glow, active nav, focus ring, CTA, and decorative color. | `[DOCUMENTED DECISION]` |
| **D-02** | **Functional Success Hue** | Desaturated sage permitted **only** for real functional success states: Light `#266A52`, Dark `#6EA88F` (e.g., completed status, positive financial delta, free time budget). Never for brand CTAs, active nav, hero glows, or focus rings. Preserve meaningful semantic and user-data colors even when green. | `[DOCUMENTED DECISION]` |
| **D-03** | **Surface Hierarchy Model** | Single authoritative **4-tier model (`L0–L3`)** mapped explicitly to the North Star's 3 conceptual material categories (`Solid Content`, `Subtle Card`, `Chrome / Overlay`). Details in §3 & §6. | `[PROPOSED STANDARD]` |
| **D-04** | **Accessibility Standard** | **WCAG 2.2 Level AA** is the sole baseline target across all new/migrated specs (superseding WCAG 2.1 references in `MEL-SPEC-01`). Includes AA criteria **`SC 2.4.11` Focus Not Obscured (Minimum)**, **`SC 2.5.7` Dragging Movements**, and **`SC 2.5.8` Target Size (Minimum)** (kept distinct from the stricter `44×44px` mobile / `40×40px` desktop house rule; §11). **`SC 2.4.13` Focus Appearance** is **Level AAA** — tracked optionally, never as an AA failure. | `[DOCUMENTED DECISION]` + `[PROPOSED STANDARD]` |
| **D-05** | **Primary UI Typeface** | **Keep `Inter` as the default font for initial implementation phases (Phases 1–2 and Phase 3+ unless switched after evaluation).** `Plus Jakarta Sans` is not currently loaded in `index.html` and may only be considered after a controlled 6-point comparison (§5.1) — testable temporarily via Google Fonts CDN without adding an npm dependency; **`Manrope` rejected**. | `[DOCUMENTED DECISION]` |
| **D-06** | **Arabic & Monospace Fonts** | Retain **`Amiri`** (`dir="rtl"`, `unicode-bidi: isolate`, `line-height: 1.95–2.05`) for Arabic/Quranic script and **`IBM Plex Mono`** strictly for code/technical timestamps/tabular ledger alignment. | `[VERIFIED EXISTING]` + `[DOCUMENTED DECISION]` |
| **D-07** | **Localization & Direction** | Uzbek (`lang="uz"`, Latin script) is the primary UI locale; English (`en`) is full secondary locale; Arabic (`ar`) is embedded RTL learning/Quranic content only (app chrome remains LTR). | `[VERIFIED EXISTING]` + `[PROPOSED STANDARD]` |
| **D-08** | **Theme Architecture** | Independent semantic token maps for `:root` (Light) and `html.dark` (Dark) sharing one `--lg-*` prefix. Zero CSS `invert()` filters. Explicit `color-scheme: light` / `color-scheme: dark`. | `[DOCUMENTED DECISION]` + `[PROPOSED STANDARD]` |
| **D-09** | **Motion Language** | Replace `--lg-ease-spring: cubic-bezier(0.34, 1.32, 0.64, 1)` on professional controls with crisp damped easing `cubic-bezier(0.2, 0.9, 0.25, 1)`. Animate `transform` & `opacity` only. Synchronize theme switches (no staggered sidebar/canvas transition lag). | `[PROPOSED STANDARD]` |
| **D-10** | **Dark Mode Primary CTA Rim** | Because `#263D60` on `#171A20` has only **`1.59:1`** surface contrast (`1.42:1` on `#1F242C`), Dark Mode primary buttons **must** render a sculpted steel border (current candidate token: `1px solid rgba(126, 155, 194, 0.50)` + subtle top highlight). **Important (`1.4.11` math):** composited at `0.50` alpha over `#171A20` = `#4A5A71` (**`2.48:1`**) and over `#1F242C` = `#4E6077` (**`2.42:1`**) — border existence alone does **not** prove `3.0:1` conformance; see §4.3 & §11 for `border-box` / alpha verification. | `[VERIFIED EXISTING]` (math) + `[DOCUMENTED DECISION]` |
| **D-11** | **Minimum Text & Target Floors** | Hard text floor **`11px` (`0.6875rem`)** everywhere (including bottom dock, chart ticks, badges). Project touch targets: **`≥44×44px`** mobile / **`≥40×40px`** compact desktop secondary icon controls (exceeds WCAG 2.2 `2.5.8` `24×24px` legal minimum). | `[DOCUMENTED DECISION]` + `[PROPOSED STANDARD]` |
| **D-12** | **Single Label Contract** | Sidebar label (`src/lib/i18n.ts`), breadcrumb (`GlassBackBar`), `More` Hub card title, and page `<h1>` (`GlassPageHeader`) must match identically within each locale unless explicitly abbreviated for mobile bottom dock (`5` tabs). | `[PROPOSED STANDARD]` |
| **D-13** | **Tablet Navigation (`768–1023px`)** | Adopt a **`72px` vertical Icon Rail** for `768–1023px` (resolving `CR-08`), subject to live verification of content width, readability, accessibility, landscape behavior, and global header interaction. Document a justified alternative (e.g., widened `max-w-xl` bottom dock) only if the rail makes dense content unusably narrow. | `[DOCUMENTED DECISION]` |
| **D-14** | **Context-Aware Quick Capture FAB** | Use a **context-aware FAB** (resolving `CR-09`): never render a floating primary creation button when the screen already exposes an equivalent primary creation CTA; preserve Quick Capture functionality; keep one dominant creation action per screen; zero overlap with bottom nav, mini-player, expanded player, keyboard, or safe-area insets. | `[DOCUMENTED DECISION]` |
| **D-15** | **Learning Architecture** | **`LearningView` becomes the overview and launcher hub** for `Ilm Academy`, `English Academy`, and `Arabic Academy` (resolving `CR-10`). Preserve all existing `NavSection` IDs, deep links, learning progress, and module-specific functionality. Never merge or delete working academy modules. | `[DOCUMENTED DECISION]` |
| **D-16** | **Secondary Chart Series Palette** | Use restrained muted **Slate-Teal** (`#3A646D` L / `#6D939B` D) and **Warm Bronze** (`#7E5D28` L / `#C4A36C` D) as secondary chart-series hues alongside Deep Blue and neutral slate tones (§4.4). Never use as primary brand colors; never rely on color alone; preserve semantic warning/danger/success meanings. | `[DOCUMENTED DECISION]` |
| **D-17** | **PWA Icon Refresh** | Include PWA icon asset refresh in **Phase 7** (resolving `CR-11`), using approved Graphite (`#171A20`) and Deep Blue (`#263D60`) identity **only after final identity verification**. Preserve manifest compatibility, icon sizes, maskable support, and install behavior. | `[DOCUMENTED DECISION]` |

---

## 3. Conflict Resolution Register

Every inconsistency discovered across the *Design North Star*, `MEL-SPEC-01`, `docs/visual-prototype/README.md`, `docs/DESIGN_GAP_ASSESSMENT.md`, and live code is resolved explicitly below:

| Conflict ID | Conflicting Sources & Details | Resolution (Authoritative Rule) | Status |
|---|---|---|---|
| **CR-01** | **Surface Hierarchy Naming:** *Design North Star* references 3 conceptual surface categories; `MEL-SPEC-01` §7 defines **4 tiers (`L0–L3`)**. | Adopt **`L0–L3` as the canonical architecture** with explicit mapping: **`L0`** = App Canvas (base plane); **`L1`** = **`Solid Content`** (crisp opaque/solid-tinted cards, forms, ledgers — zero blur) & **`Subtle Card`** (recessed non-blurred nested sections/tracks separated by hairline/subtle fill, max 1 bordered elevation); **`L2` & `L3`** = **`Chrome / Overlay`** (`L2` persistent translucent chrome: sidebar, header, bottom dock, mini-player; `L3` elevated overlays: sheets, dialogs, menus, tooltips, expanded player). | **Resolved** `[PROPOSED STANDARD]` |
| **CR-02** | **WCAG 2.1 vs. WCAG 2.2:** `MEL-SPEC-01` §12 cites **WCAG 2.1** (`11`, `430`, `447`, `474`, `565`), whereas `DESIGN_GAP_ASSESSMENT.md` §9 and the current brief mandate **WCAG 2.2 AA**. | **WCAG 2.2 AA** supersedes all WCAG 2.1 references. Luminance/contrast math is unchanged from 2.1. Newly enforced **AA** criteria: **`SC 2.4.11` Focus Not Obscured (Minimum)**, **`SC 2.5.7` Dragging Movements**, and **`SC 2.5.8` Target Size (Minimum)** (`24×24px` legal min; house rule `40px`/`44px`). **`SC 2.4.13` Focus Appearance** is **Level AAA** — optional enhanced target only, never an AA gate. | **Resolved** `[PROPOSED STANDARD]` |
| **CR-03** | **Derived Dark Token Contrast Gaps in `MEL-SPEC-01`:** Mathematical audit for this Blueprint verified edge-case AA/1.4.11 failures in `MEL-SPEC-01`: (a) `#8490A1` on Dark elevated sheet `#262C36` = **`4.34:1`** (`<4.5:1`); (b) `#646F80` Dark input border on `#262C36` = **`2.76:1`** (`<3.0:1`); (c) `#6B7587` Light subtle text on `#F3F4F6` = **`4.22:1`** (`<4.5:1`); and `#5E687A` Light muted on `#E2E6EE` = **`4.49:1`** (borderline). | Upgrade 4 derived tokens (all hue-locked `216°–218°`, `S ≤ 15%`): Dark `--lg-text-muted`/`--lg-text-subtle` `#8490A1` → **`#8A96A8`** (`4.69:1` on `#262C36`, `5.20:1` on `#1F242C`, `5.82:1` on `#171A20`); Dark `--lg-input-border` `#646F80` → **`#6D788A`** (`3.14:1` on `#262C36`, `3.49:1` on `#1F242C`); Light `--lg-text-subtle` `#6B7587` → **`#636D7E`** (`5.22:1` on `#FFFFFF`, `4.75:1` on `#F3F4F6`); Light `--lg-text-muted` `#5E687A` → **`#596375`** (`6.06:1` on `#FFFFFF`, `5.50:1` on `#F3F4F6`, `5.12:1` on `#E9ECF1`, `4.84:1` on `#E2E6EE`). | **Resolved** `[PROPOSED STANDARD]` |
| **CR-04** | **Typography Conflict:** Production `index.html` loads **`Inter`**; `docs/visual-prototype/README.md` uses **`Plus Jakarta Sans`**; `MEL-SPEC-01` §5 suggests evaluating `Plus Jakarta Sans` **or `Manrope`**. | **Keep `Inter` as default for initial implementation phases (do NOT switch fonts in Phase 1 or Phase 2).** Reject `Manrope`. `Plus Jakarta Sans` may only be considered after a controlled comparison validating Uzbek Latin glyph rendering (`oʻ`, `gʻ`, `ʼ`), font weights, `tabular-nums`, mobile readability, offline font fallback, and Light/Dark appearance. | **Resolved** `[DOCUMENTED DECISION]` *(future A/B evaluation optional)* |
| **CR-05** | **Audit Baseline Metric Discrepancy:** `MEL-SPEC-01` §14 lists `963` emerald/green-hex occurrences across 86 files and `3,815` legacy Tailwind utilities (`149` `src/` files); `DESIGN_GAP_ASSESSMENT.md` §10 lists `149` emerald hex + `867` emerald/green/teal Tailwind classes (`= 1,016` combined) and `4,806` legacy color Tailwind utilities (`150` files incl. `index.html`). | Adopt **`DESIGN_GAP_ASSESSMENT.md` §10** as the canonical baseline (it separates HEX literals from Tailwind classes and includes `index.html`), governed by the single read-only Color Migration Scanner specification (§13.4) built at Phase 1 start so deltas stay reproducible across phases. *(See §13.1 for the Phase 6C media `87` vs `28` vs live-scan reconciliation.)* | **Resolved** `[DOCUMENTED DECISION]` |
| **CR-06** | **Radius Token Drift:** `src/index.css` uses `--lg-radius-card: 20px`, `--lg-radius-control: 14px`, `--lg-radius-sheet: 28px`; `MEL-SPEC-01` §6.2 tightens to `16–18px` cards, `12px` controls, `20px` dialogs/sheets (`24px` mobile top). | Adopt `MEL-SPEC-01` architectural radii (`16px` standard card / `18px` hero-adjacent card, `12px` control, `20px` dialog/sheet with `24px` mobile sheet top, `22px` floating nav dock) with strict nested radius math ($r_{\text{inner}} = r_{\text{outer}} - \text{pad}$). | **Resolved** `[PROPOSED STANDARD]` |
| **CR-07** | **Eyebrow Case:** `src/index.css:667-674` enforces `.os-eyebrow` `uppercase` at `11px`; `MEL-SPEC-01` §5.1 recommends sentence case at `12px`. | Adopt **sentence-case `.os-eyebrow`** at `0.75rem (12px)`, `font-weight: 500`, `letter-spacing: 0.015em`, no decorative icon prefix. | **Resolved** `[PROPOSED STANDARD]` |
| **CR-08** | **Tablet `768px` Navigation Behavior:** `src/App.tsx:677,757,1004` switches between mobile dock and desktop sidebar at **`lg (1024px)`**; `MEL-SPEC-01` §11 keeps phone dock at `768–1023px`; `DESIGN_GAP_ASSESSMENT.md` `F-10` flags `max-w-md` phone dock stranded on `768px` tablet. | **Use a `72px` vertical Icon Rail for `768–1023px`**, verified in Phase 3 against **usable content width** (`696px` raw after rail → **`648px`** usable after `sm:px-6` = `48px` padding in `src/App.tsx:811`), readability, navigation accessibility (`aria-label` + tooltips + keyboard focus), landscape tablet behavior (`1024×768`), and header interaction. If testing proves content is unusably narrow on specific views, document a justified alternative (e.g., widened `max-w-xl` bottom dock) rather than enforcing blindly. | **Resolved** `[DOCUMENTED DECISION]` *(width verification required in Phase 3)* |
| **CR-09** | **Quick Capture FAB vs. Header CTAs:** `QuickCaptureFAB` (`src/App.tsx:990-992`) visually collides with Dashboard `+ Vazifa`, Planner filter chips, and `768px` metrics; prototype omits floating FAB on Dashboard/Planner. | **Use a context-aware FAB:** hide the floating creation button whenever the current screen already has an equivalent primary creation CTA; preserve Quick Capture functionality via existing header/shell entry points; guarantee zero overlap with bottom nav, mini-player, expanded player, virtual keyboard, or safe-area insets; maintain one clearly dominant primary creation action per screen. | **Resolved** `[DOCUMENTED DECISION]` |
| **CR-10** | **Duplicated Academy Entry Points:** `LearningView` embeds `EnglishAcademy` / `ArabicAcademy` inside 4 stacked tab bars (`06_learning_1440.png`) while #7 `Ilm`, #8 `English`, and #9 `Arabic` also exist as top-level sidebar items (`src/lib/navigation.ts:71-76`). | **`LearningView` becomes the overview and launcher hub** for `Ilm Academy`, `English Academy`, and `Arabic Academy`. Preserve all existing `NavSection` IDs (`learning`, `ilmAcademy`, `englishAcademy`, `arabicAcademy`), deep links, learning progress, and module-specific functionality. Do **not** merge or delete working academy modules. | **Resolved** `[DOCUMENTED DECISION]` |
| **CR-11** | **PWA Icons & Brand Assets:** `public/icon.svg` *(verified `#064E3B`, `#080B0A`, `#10B981`, `#34D399`)*, `pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png`, and `apple-touch-icon.png` are legacy emerald/green assets (`MEL-SPEC-01` §15 Phase 6 notes updating them). | **Include PWA icon refresh in Phase 7** using the approved Graphite (`#171A20`) and Deep Blue (`#263D60`) visual identity, gated on final visual identity verification. Preserve PWA manifest compatibility, icon sizes, maskable support, and install behavior. *(Planning-stage `public/**` freeze does not prohibit this approved future Phase 7 asset change.)* | **Resolved** `[DOCUMENTED DECISION]` |
| **CR-12** | **Baseline Score Arithmetic Discrepancy:** In `docs/DESIGN_GAP_ASSESSMENT.md` §12, all 34 rows (Global Shell, More Hub, 32 modules) sum cleanly (`0` mismatched rows) and their unweighted column means are `6.71 + 9.24 + 9.32 + 7.03 + 9.06 + 7.06 + 5.35` = **`53.76 / 100`** (`53.19` for the 32 modules alone), while the summary row reports **`49 / 100`** citing an unpublished weighted adjustment (printed column means `6.6, 9.4, 9.4, 7.0, 9.0, 7.0, 5.4` sum to `53.8`). | **Preserve `49 / 100` as the official historical baseline** — do not invent a new baseline or claim the historical weighting formula has been recovered. Require all future re-audits to publish **both** the exact **Unweighted Mean `/100`** (directly comparable to `53.76`) and the **Reproducible Weighted Score `/100`** (§16.5). | **Resolved** `[VERIFIED EXISTING]` + `[PROPOSED STANDARD]` |
| **CR-13** | **Script Naming & Feature-Flag Assumptions:** Prior draft referenced `npm run lint` loosely alongside ESLint and suggested "feature-flag" rollback in Phase 3. Verified `package.json:12` defines `"lint": "tsc --noEmit"` (TypeScript check only — no JS/TS ESLint script configured; `@firebase/eslint-plugin-security-rules` in `eslint.config.mjs` is solely for Firestore rules), and static search across `src/` finds **zero** runtime feature-flag system. Also `package.json` defines no `npm test` script (`tests/*.test.ts` use `node:test`). | Describe `npm run lint` strictly as **TypeScript typecheck validation (`tsc --noEmit`)**, not ESLint. Remove unverified "feature-flag" rollback wording in favor of clean **git branch / isolated PR revert**. Note `tests/` execution uses Node's built-in test runner (`node:test` via `tsx --test` — verify exact invocation before CI wiring; `Node.js v22.24.0` verified in workspace). | **Resolved** `[VERIFIED EXISTING]` |

---

## 4. Complete Semantic Color Token Architecture

### 4.1 Approved Foundation Palette (`[DOCUMENTED DECISION]`)

| Foundation Role | Token Name | HEX | HSL (Verified) | Strict Mandate |
|---|---|---|---|---|
| Primary Dark | **Graphite** | `#171A20` | `220°, 16%, 11%` | Dark Mode canvas & Light Mode primary ink |
| Secondary Neutral | **Silver** | `#AAB4C3` | `216°, 17%, 72%` | Dark Mode secondary ink, icons, precision metallic cues |
| Primary Light | **Soft White** | `#F3F4F6` | `220°, 14%, 96%` | Light Mode canvas & Dark Mode primary ink / CTA label |
| Light Structural Detail | **Platinum** | `#D9DEE7` | `219°, 23%, 88%` | Light Mode hairlines, dividers, structural borders |
| Primary Brand Accent | **Deep Blue** | `#263D60` | `216°, 43%, 26%` | Primary CTAs, active controls, links, focus (Light), active tracks |

### 4.2 Derived Accent Ramp (`H = 213°–217°`, `S = 31%–46%` — Zero Electric Blue)

| Purpose | HEX | HSL (Verified) | Derivation from `#263D60` |
|---|---|---|---|
| Pressed (Light) | `#16253B` | `216°, 46%, 16%` | Deepened `-10%` L |
| Hover (Light) / Pressed (Dark) | `#1E314D` | `216°, 44%, 21%` | Deepened `-5%` L |
| **Base (Approved)** | **`#263D60`** | **`216°, 43%, 26%`** | Foundation anchor |
| Hover (Dark) / Secondary Accent | `#314D77` | `216°, 42%, 33%` | Lifted `+7%` L |
| Soft Active Wash (Light) | `#E5EAF2` | `217°, 33%, 92%` | Tinted surface behind active nav/chips |
| Soft Active Wash (Dark) | `#222E40` | `216°, 31%, 19%` | Opaque active nav surface on Graphite |
| Steel Focus / CTA Rim (Dark) | `#7E9BC2` | `214°, 36%, 63%` | Dark focus ring & titanium CTA rim |
| Steel Accent Text / Icons (Dark) | `#93ADCF` | `214°, 38%, 69%` | Accessible inline links, active icons, ring strokes |
| Steel Active Nav Label (Dark) | `#D5E0EE` | `214°, 42%, 88%` | High-legibility active nav label on `#222E40` (`10.26:1`) |

### 4.3 Semantic Color System & Contrast-Verified Usage (`--lg-*` Contract)

*Every token below is mathematically verified using the WCAG 2.2 relative luminance formula.*

| Token Category | CSS Custom Property | Light (`:root`) | Light Contrast Check | Dark (`html.dark`) | Dark Contrast Check | Purpose |
|---|---|---|---|---|---|---|
| **Canvas (L0)** | `--lg-bg` | `#F3F4F6` | Base | `#171A20` | Base | Primary page background |
| **Secondary Plane** | `--lg-bg-secondary` | `#E9ECF1` | Structural | `#1C2027` | Structural | Sidebar / segmented active fill |
| **Recess Well** | `--lg-bg-recess` *(new)* | `#E2E6EE` | Structural | `#12151A` | Structural | Recessed input/chart track |
| **Card (L1)** | `--lg-surface-base` | `#FFFFFF` | Base | `#1F242C` | `1.12:1` vs canvas + `1px` border | Solid Content primary card |
| **Elevated (L3)** | `--lg-surface-elevated-base` | `#FFFFFF` | Base + shadow | `#262C36` | `1.24:1` vs canvas + shadow | Sheets, dialogs, menus, tooltips |
| **Fallback Solid** | `--lg-surface-solid` | `rgba(255,255,255,0.98)` | No-blur fallback | `rgba(31,36,44,0.97)` | No-blur fallback | Reduced-transparency surfaces |
| **Subtle Fill** | `--lg-surface-subtle` | `rgba(23,26,32,0.04)` | Non-text wash | `rgba(170,180,195,0.06)` | Non-text wash | Subtle Card / segmented track |
| **Hover Fill** | `--lg-surface-hover` | `rgba(23,26,32,0.075)` | Non-text hover | `rgba(170,180,195,0.11)` | Non-text hover | Ghost / secondary control hover |
| **Text — Primary** | `--lg-text` | `#171A20` | `17.43:1` card / `15.84:1` canvas | `#F3F4F6` | `14.17:1` card / `15.84:1` canvas | Headings, body, KPIs |
| **Text — Secondary** | `--lg-text-secondary` | `#495262` | `7.88:1` card / `7.16:1` canvas | `#AAB4C3` | `7.44:1` card / `8.32:1` canvas | Descriptions, nav items, meta |
| **Text — Muted** | `--lg-text-muted` | `#596375` *(refined)* | `6.06:1` card / `5.50:1` canvas / `4.84:1` recess | `#8A96A8` *(refined)* | `5.20:1` card / `4.69:1` elevated | Labels, timestamps, eyebrows |
| **Text — Subtle** | `--lg-text-subtle` | `#636D7E` *(refined)* | `5.22:1` card / `4.75:1` canvas | `#8A96A8` *(refined)* | `5.20:1` card / `4.69:1` elevated | Placeholders & axis hints |
| **Disabled Text** | `--lg-state-disabled` | `#8E97A6` | `2.95:1` (WCAG exempt) | `#5E6570` | `2.65:1` (WCAG exempt) | Disabled/unavailable controls |
| **Accent Fill** | `--lg-accent` | `#263D60` | Base CTA | `#263D60` | Requires rim on `#171A20` | Primary buttons, active bars |
| **Accent Hover** | `--lg-accent-hover` | `#1E314D` | `11.91:1` w/ `#F3F4F6` | `#314D77` | `7.76:1` w/ `#F3F4F6` | Primary button hover |
| **Accent Pressed** | `--lg-accent-pressed` | `#16253B` | `14.01:1` w/ `#F3F4F6` | `#1E314D` | `11.91:1` w/ `#F3F4F6` | Primary button active |
| **Accent Text** | `--lg-accent-text` | `#263D60` | `10.94:1` card / `9.06:1` wash | `#93ADCF` | `6.77:1` card / `5.95:1` wash | Inline links, active nav/icons |
| **Accent Contrast** | `--lg-accent-contrast` | `#F3F4F6` | `9.94:1` on `#263D60` | `#F3F4F6` | `9.94:1` on `#263D60` | Text/icons on Deep Blue fill |
| **Accent Nav Label** | `--lg-accent-nav-text` *(new)* | `#263D60` | `9.06:1` on `#E5EAF2` | `#D5E0EE` | `10.26:1` on `#222E40` | Crisp active nav item text |
| **Accent Border** | `--lg-accent-border` | `rgba(38,61,96,0.24)` | Active outline *(decorative unless `≥3:1`)* | `rgba(126,155,194,0.50)` | **Composited:** `2.48:1` on `#171A20`, `2.42:1` on `#1F242C` *(see note below)* | Active nav & Dark CTA rim |
| **Hairline Border** | `--lg-border` | `#D9DEE7` | `1.35:1` decorative | `rgba(170,180,195,0.12)` | Decorative structural rule | Cards, dividers, chrome edge |
| **Strong Border** | `--lg-border-strong` | `#BFC7D5` | Hover/elevated | `rgba(170,180,195,0.22)` | Hover/elevated | Interactive card hover & L3 |
| **Input Border (UI)** | `--lg-input-border` *(new)* | `#757F90` *(refined)* | `4.04:1` card / `3.67:1` canvas | `#6D788A` *(refined)* | `3.49:1` card / `3.14:1` elev | Inputs/selects (WCAG 1.4.11) |
| **Focus Ring** | `--lg-state-focus` | `#263D60` | `9.94:1` canvas / `10.94:1` card | `#7E9BC2` | `6.10:1` canvas / `5.46:1` card | Visible `2px` focus-visible |
| **Status: Success** | `--lg-success` / `-soft` | `#266A52` / `#E6F0EC` | `6.43:1` card / `5.52:1` soft | `#6EA88F` / `#1F302C` | `5.69:1` card / `5.05:1` soft | Completed, positive delta, free |
| **Status: Warning** | `--lg-warning` / `-soft` | `#8F5B12` / `#F6EEE0` | `5.72:1` card / `4.96:1` soft | `#D9B166` / `#302A1E` | `7.74:1` card / `7.07:1` soft | Overload, near-limit, offline |
| **Status: Danger** | `--lg-danger` / `-soft` | `#A63038` / `#F6E7E8` | `6.77:1` card / `5.65:1` soft | `#D9777B` / `#322126` | `5.10:1` card / `4.98:1` soft | Critical task, error, delete |
| **Danger Fill** | `--lg-danger-fill` *(new)* | `#A63038` (hover `#8E272E`) | `6.15:1` / `7.69:1` w/ `#F3F4F6` | `#9E3239` (hover `#872A30`) | `6.43:1` / `7.94:1` w/ `#F3F4F6` | Destructive confirm button |
| **Status: Info** | `--lg-info` / `-soft` | `#263D60` / `#E5EAF2` | `10.94:1` card / `9.06:1` soft | `#93ADCF` / `#222E40` | `6.77:1` card / `5.95:1` soft | Neutral/informational callout |

> **Contrast Verification Scope & Dark Deep Blue CTA Border Analysis (`[VERIFIED EXISTING]` math):**
> Contrast verification during Phases 1–7 must cover **four layers**, never static opaque token pairs alone:
> 1. **Token-to-token combinations** (baseline table above).
> 2. **Actual rendered component/background combinations** (computed via Chromium `getComputedStyle` / screenshot sampling across `L0` canvas, `L1` card, `L1s` recess, `L2` chrome, and `L3` sheet).
> 3. **Alpha-composited glass surfaces & image overlays** (worst-case light/dark content behind translucent `L2`/`L3` glass and hero scrims).
> 4. **Interactive states** (`default`, `hover`, `active/pressed`, `focus-visible`, `selected`, and `disabled` — noting disabled controls are WCAG-exempt).
>
> **Dark Deep Blue CTA Rim Finding (`rgba(126,155,194,0.50)`):**
> - Do **not** assume WCAG `1.4.11` (`≥3.0:1`) compliance simply because a border exists.
> - Over **`#171A20`** canvas (`padding-box`): composites to `#4A5A71` = **`2.48:1`** vs `#171A20` (**FAIL `3.0:1`**), `1.56:1` vs `#263D60`.
> - Over **`#1F242C`** card (`padding-box`): composites to `#4E6077` = **`2.42:1`** vs `#1F242C` (**FAIL `3.0:1`**), `1.70:1` vs `#263D60`.
> - Over **`#263D60`** CTA fill (CSS default `background-clip: border-box`): composites to `#526C91` = **`3.25:1`** vs `#171A20` (PASS), **`2.90:1`** vs `#1F242C` (**FAIL `3.0:1`**), `2.04:1` vs `#263D60`.
> - **Verified minimum alphas (`#7E9BC2`) to achieve `≥3.0:1` non-text boundary contrast:** under `border-box` over `#263D60`: **`≥0.45`** vs `#171A20` (`3.02:1`), **`≥0.53`** vs `#1F242C` (`3.03:1`), **`≥0.80`** vs `#263D60` (`3.01:1`); under `padding-box`: **`≥0.60`** vs `#171A20` (`3.02:1`), **`≥0.63`** vs `#1F242C` (`3.03:1`). Solid `#7E9BC2` (`1.00`) gives `6.10:1` vs `#171A20`, `5.46:1` vs `#1F242C`, and `3.83:1` vs `#263D60`.
> - **Action rule (`REQUIRES VERIFICATION` in Phase 1/2 Chromium check):** Retain `rgba(126,155,194,0.50)` only as the initial candidate decorative rim; verify the rendered `border-box` pixels in Dark Mode against `#171A20`, `#1F242C`, and `#262C36`. If a `≥3.0:1` CTA boundary is required to identify the button edge against Dark surfaces, raise alpha to **`≥0.65–0.70`** (or explicit `border-clip` rule) — without changing the `#263D60` brand fill or `#7E9BC2` hue.

### 4.4 Chart & Data Visualization Palette (`[PROPOSED STANDARD]`)
Max **5** restrained series hues — never neon rainbows, always paired with direct labels, patterns, or tooltips so color is never the sole encoding (WCAG 1.4.1):

| Series Role | Light HEX | Contrast vs `#FFFFFF` | Dark HEX | Contrast vs `#1F242C` | Usage |
|---|---|---|---|---|---|
| **Series 1 — Primary** | `#263D60` | `10.94:1` | `#93ADCF` | `6.77:1` | Selected day, primary metric trend |
| **Series 2 — Secondary** | `#4B6587` | `5.98:1` | `#7E9BC2` | `5.46:1` | Secondary comparison series |
| **Series 3 — Slate-Teal** | `#3A646D` | `6.51:1` | `#6D939B` | `4.67:1` | Tertiary category (e.g., Hydration/Time) |
| **Series 4 — Warm Bronze** | `#7E5D28` | `6.03:1` | `#C4A36C` | `6.54:1` | Quaternary category (e.g., Spend/Load) |
| **Series 5 — Muted Slate** | `#566173` | `6.26:1` | `#8B95A7` | `5.16:1` | Baseline / unselected / historical avg |
| **Gridlines & Zero Axis** | `#D9DEE7` | Decorative | `rgba(170,180,195,0.14)` | Decorative | Horizontal dashed/hairline grid |
| **Semantic Delta Series** | `#266A52` (+) / `#A63038` (−) | `6.43:1` / `6.77:1` | `#6EA88F` (+) / `#D9777B` (−) | `5.69:1` / `5.10:1` | Finance net cashflow / budget delta |

> **Formalized Chart Palette Decision (`D-16` — Resolved `[DOCUMENTED DECISION]`):** Restrained muted **Slate-Teal** (`#3A646D` Light / `#6D939B` Dark) and **Warm Bronze** (`#7E5D28` Light / `#C4A36C` Dark) are approved as secondary chart-series hues alongside Deep Blue and neutral slate tones. Mandatory rules:
> 1. Never use Slate-Teal or Warm Bronze as primary brand colors, CTAs, active navigation indicators, or decorative hero glows.
> 2. Never rely on color alone to distinguish series — always pair with direct data labels, distinct markers, line dash styles, or SVG patterns (WCAG `1.4.1`).
> 3. Maintain `≥3.0:1` non-text graphical contrast against the active chart background (`≥4.5:1` for text labels) in both Light and Dark themes.
> 4. Preserve semantic warning (`#8F5B12`/`#D9B166`), danger (`#A63038`/`#D9777B`), and success (`#266A52`/`#6EA88F`) meanings exclusively for true status/delta series.

---

## 5. Typography System

### 5.1 Primary UI Typeface Comparison (`[VERIFIED EXISTING]` + `[DOCUMENTED DECISION]`)

| Typeface | Current Status | Strengths for MY LIFE OS | Risks / Trade-Offs | Formal Decision |
|---|---|---|---|---|
| **`Inter`** | Loaded in `index.html:23` (`400–700`) | Proven Uzbek Latin glyph rendering (`oʻ`, `gʻ`, `ʼ`), built-in `tabular-nums`, zero new network payload, crisp at `11–14px` | Very ubiquitous default UI voice; slightly narrower personality in `28–40px` executive titles | **Default for Phases 1–2 and initial implementation phases** |
| **`Plus Jakarta Sans`** | **Not loaded** in `index.html`; used in `docs/visual-prototype/` (`README.md:106`) | Strong executive warmth & geometric poise on `h1` & Dashboard hero; refined balance against Graphite/Deep Blue | Requires live visual test on Uzbek modifiers (`ʻ`, `ʼ`) + Android WebView fallback weight rendering + adds Google Font request (`CacheFirst` via Workbox) | **Candidate only after controlled Phase 2+ comparison** *(testable via temporary Google Fonts CDN link without adding any npm dependency; do NOT switch during Phase 1 or Phase 2)* |
| **`Manrope`** | Mentioned in `MEL-SPEC-01` §5 only; unused anywhere | Clean technical geometry | Slightly quirky numerals at dense ledger sizes (`11–13px`), weaker differentiation over `Inter` vs. `Plus Jakarta Sans` | **Rejected** |

**Controlled Comparison Gate for Any Future `Plus Jakarta Sans` Evaluation (`CR-04`):**
A font switch may only be proposed *after* Phase 2 exits and **only** if a side-by-side comparison explicitly validates all 6 criteria: (1) Uzbek Latin glyph rendering (`oʻ`, `gʻ`, `ʼ`, `ʻ` spacing & kerning), (2) Font weight parity (`400`, `500`, `600`, `700`), (3) `tabular-nums` alignment in Finance/Time ledgers, (4) Readability at `11–14px` mobile sizes (`320px–390px`), (5) Offline font fallback metrics in PWA standalone/offline mode (noting `vite.config.ts:59-85` caches Google Fonts via `CacheFirst`), and (6) Equal craft in both Light and Dark themes. *(No `@fontsource/*` package is installed in `package.json`; evaluation requires no new npm dependency.)*

**Multilingual & Specialized Font Pairing (Locked):**
- **Monospace / Ledgers:** `IBM Plex Mono` (`400;500;600`) — strictly for code snippets, technical IDs, and aligned financial/time timestamps where tabular sans is insufficient. Always apply `font-variant-numeric: tabular-nums` to KPIs, durations, dates, percentages, streaks, and currency values.
- **Arabic / Quranic Script:** `Amiri` (`400;700`, fallback `"Noto Naskh Arabic", serif`) — preserve `.font-arabic` (`line-height: 1.95`), `.rtl-arabic` (`direction: rtl; unicode-bidi: isolate; line-height: 2.05; text-align: right; font-feature-settings: "kern" 1, "liga" 1, "calt" 1;`), and `.arabic-inline` (`line-height: 1.7`).

### 5.2 Type Scale & Hierarchy Rules (`[PROPOSED STANDARD]`)
Restrict active prose weights to **`400` (Regular)**, **`500` (Medium)**, and **`600` (SemiBold)**; reserve **`700` (Bold)** sparingly for brand wordmark or primary Hero KPI anchors.

| Role | Size | Weight | Line Height | Tracking | Case & Rules |
|---|---|---|---|---|---|
| Command Hero Title (`h1`) | `clamp(1.75rem, 3.2vw, 2.35rem)` (`28–37.6px`) | `600` | `1.10` | `-0.03em` | Sentence case, `text-wrap: balance` |
| Page Title (`GlassPageHeader` `h1`) | `1.45rem` → `1.65rem` (`sm+`) (`23.2–26.4px`) | `600` | `1.18` | `-0.025em` | Sentence case; **single `<h1>` per view** |
| Section Heading (`h2`) | `1rem` (`16px`) | `600` | `1.35` | `-0.015em` | Natural sentence/title case |
| Card / Tier Heading (`h3`) | `0.875rem` (`14px`) | `600` | `1.35` | `-0.01em` | Clean, zero decorative prefix dot |
| Primary KPI Numeral | `1.5rem–1.75rem` (`24–28px`) | `600` | `1.05` | `-0.025em` | `tabular-nums`, neutral ink |
| List / Task Row Title | `0.9375rem` (`15px`) | `500` | `1.38` | `0` | Optimal scanning density |
| Body Prose | `0.875rem–0.9375rem` (`14–15px`) | `400` | `1.55` | `0` | Max measure `65ch` (`Dark: +0.005em`) |
| Eyebrow / Kicker | `0.75rem` (`12px`) | `500` | `1.30` | `+0.015em` | **Sentence case** (replaces all-caps `.os-eyebrow`) |
| Metadata / Caption | `0.75rem` (`12px`) | `400–500` | `1.40` | `0` | Unboxed, separated by `·` |
| **Hard Minimum Floor** | **`0.6875rem` (`11px`)** | `500` | `1.20` | `+0.01em` | **Zero text `< 11px` anywhere** (eliminates `58` audit hits) |

### 5.3 Localization & Text Expansion Rules (Uzbek-First)
- `[VERIFIED EXISTING]` `<html lang="uz">` (`index.html:2`) with dynamic toggle `document.documentElement.lang = state.settings.language` (`src/App.tsx:301`).
- `[PROPOSED STANDARD]` **Expansion Budget:** Uzbek Latin strings are routinely **15–35% longer** than English equivalents (e.g., `"Haftalik koʻrib chiqish"` vs. `"Review"`, `"Raqamli farovonlik"` vs. `"Wellbeing"`, `"Jismoniy rivojlanish"` vs. `"Fitness"`). Therefore:
  1. Never lock chip/tab/button widths (`min-w` allowed, fixed `w-` banned for localized text).
  2. Mobile bottom dock (`5` tabs) uses single concise words (`Asosiy`, `Vazifalar`, `Odatlar`, `Ilm`, `Koʻproq`) at `11px` with `truncate`.
  3. Always use proper typographic Uzbek modifier apostrophes (`ʻ` U+02BB in `oʻ`/`gʻ`, `ʼ` U+02BC in `taʼlim`/`maʼlumot`), never ASCII backticks or inconsistent straight quotes inside UI copy.
  4. Arabic blocks inside LTR pages must carry `dir="rtl"` and `lang="ar"` with `unicode-bidi: isolate` so trailing punctuation and parentheses never reorder.

---

## 6. Surface and Elevation System

### 6.1 Unified Mapping: North Star 3 Categories ↔ Canonical `L0–L3` Model

| Canonical Tier | North Star Category | Component Examples | Material Treatment | Backdrop Blur | Border & Elevation |
|---|---|---|---|---|---|
| **`L0` — Canvas** | *(Base Plane)* | `body` / `.lg-canvas` | Solid Graphite `#171A20` / Soft White `#F3F4F6` + ultra-subtle static ambient vignette (`≤0.14` alpha Deep Blue/Silver) | **None** | None |
| **`L1` — Primary** | **`Solid Content`** | KPI Ledgers, Task Lists, Planner Budget, Priority Tiers, Primary Data Cards, Forms | **Crisp solid-tinted surface** (`#1F242C` Dark / `#FFFFFF` Light) + subtle top inner highlight (`4%` white Dark) | **None** *(strips blur from `.glass-card`)* | `1px solid var(--lg-border)`; Light: `0 1px 2px rgba(23,26,32,0.04), 0 8px 24px -16px rgba(23,26,32,0.08)`; Dark: `inset 0 1px 0 rgba(243,244,246,0.06), 0 12px 28px -20px rgba(0,0,0,0.65)` |
| **`L1s` — Nested** | **`Subtle Card`** | Segmented tracks, stat wells inside a card, filter strips, inner empty panels | Quiet solid tint (`--lg-surface-subtle` or `--lg-bg-recess`); **no nested blur, no heavy shadow** | **None** | `1px solid var(--lg-border)` optional (prefer whitespace or `divide-x`/`divide-y` inside `L1`) |
| **`L2` — Chrome** | **`Chrome / Overlay`** | Desktop Sidebar, Mobile Floating Header, Floating Bottom Nav Dock, Persistent Mini-Player | Translucent frosted glass: Light `rgba(243,244,246,0.82)` (scrolled `rgba(255,255,255,0.94)`), Dark `rgba(23,26,32,0.80)` (scrolled `0.92`) | **`blur(20px) saturate(125%)`** | `1px solid var(--lg-border)` + soft float shadow |
| **`L3` — Overlay** | **`Chrome / Overlay`** | Bottom Sheets, Dialogs, `GlobalSearchModal`, Menus, Tooltips, Expanded Player, Toasts | Elevated glass: Light `rgba(255,255,255,0.94)` / `#FFFFFF`, Dark `rgba(38,44,54,0.90)` over `--lg-scrim` (`blur(5px)`) | **`blur(24px) saturate(120%)`** | `1px solid var(--lg-border-strong)` + deep modal shadow |

### 6.2 Material Governance Rules
1. **No Universal Glass:** `backdrop-filter` is **prohibited** on `L1` content cards (eliminates the verified `12–28` simultaneous blurred cards per view on Dashboard, `More` Hub, `Learning`, and `Media`).
2. **No Stacked Blur:** Never place a blurred element inside an already-blurred `L2`/`L3` container (preserve existing `.glass-elevated .glass-card { backdrop-filter: none }` safety rule in `src/index.css:525-529`).
3. **Reduced Transparency & Fallbacks:** Preserve `@supports not (backdrop-filter: blur(1px))` and `@media (prefers-reduced-transparency: reduce)` solid fallbacks using `--lg-surface-solid`.
4. **Maximum Elevation Nesting:** Max **1 level** of bordered card elevation per view; organize inner groups with hairline `divide-x`/`divide-y` and spacing rather than cards inside cards.
5. **No Decorative Glows or Thick Stripes:** Remove green `blur-3xl` hero orbs (`src/components/visuals/index.tsx:273`), `.fitness-hero-ambient` / `.arabic-hero-ambient` / `.ilm-hero-ambient` / `.ai-hero-ambient` emerald glows, and thick `border-l-4` left stripes.

---

## 7. Spacing, Radius, and Layout Standards

- **Spatial Grid:** Strict `4px` (`0.25rem`) base unit.
- **Page Vertical Stack (`.os-page`):** `20px` (`gap-5`) mobile → `24px` (`gap-6`) desktop.
- **Card Padding:** `16px` (`p-4`) compact mobile → `20px` (`p-5`) desktop. Container padding must never be smaller than the gap between its children.
- **Section Grid Gaps:** `16px` (`gap-4`) mobile/tablet → `20px` (`gap-5`) desktop.
- **Content Max Widths:** `max-w-6xl` (`1152px`) Dashboard Bento; `max-w-5xl` (`1024px`) Planner & standard operational workspaces; `max-w-lg` (`512px`) sheets/auth; `max-w-sm` (`384px`) confirmation dialogs.
- **Chrome Geometry Tokens (Preserve Existing Single Source of Truth):** Retain `--os-safe-top`, `--os-header-offset`, `--os-safe-bottom`, `--os-nav-height`, `--os-mini-player-height`, `--os-dock-bottom`, `--os-desktop-dock-bottom` (`src/index.css:139-159`).

### Architectural Radius Scale (`[PROPOSED STANDARD]`)
| Element | Current Value | Target Value | Nested Math Rule |
|---|---|---|---|
| Hero Container | `24–28px` | `22px` (`sm:24px`) | Outer hero frame |
| Floating Nav Dock (`L2`) | `26px` | `22px` | Inner active pill `16px` (`22 - 6 = 16`) |
| Elevated Sheet / Dialog (`L3`) | `24–28px` | `20px` (mobile sheet top `24px`) | Distinct from `L1` card |
| Standard Card / Ledger (`L1`) | `20px` (`--lg-radius-card`) | `16px` (hero-adjacent `18px`) | Tighter executive poise |
| Control / Button / Input | `14px` (`--lg-radius-control`) | `12px` | Crisp interactive precision |
| Segmented Control / Tab Track | `16px` | `14px` | Inner active tab `10px` (`14 - 4 = 10`) |
| Checkbox / Small Icon Button | `8px` | `8px` | Balanced tactile square |
| Non-Interactive Status Metadata | Heavy `rounded-full` pills (`106` hits) | **Unboxed text + `·` delimiter** or `6px` quiet tag only when interactive/critical | Zero pill soup |

---

## 8. Component Architecture

*Inventory verified against `src/components/glass/index.tsx` (1,354L), `src/components/ui.tsx` (168L), and `src/components/visuals/index.tsx` (485L). Do NOT blindly replace specialized native controls (e.g., audio seek bars, EPUB canvas, SVG muscle map).*

| Component | Purpose | Variants & Sizes | Light / Dark Appearance | Interaction States | Accessibility (WCAG 2.2 AA) | Responsive Behavior | Reuse / Modify / Replace |
|---|---|---|---|---|---|---|---|
| **Button** | Primary/secondary actions | `primary`, `secondary`, `ghost`, `danger`; `sm (38/40)`, `md (44)`, `lg (48)` | **Primary:** `#263D60` + `#F3F4F6` (`9.94:1`); Dark adds steel rim (candidate `1px rgba(126,155,194,0.50)` — see §4.3 `1.4.11` alpha verification). **Secondary:** `#FFFFFF`/`#D9DEE7` (L), `rgba(170,180,195,0.08)` (D) | Hover darken/lift, active `scale(0.98)` (damped ease), loading spinner, disabled `0.45` | `type="button"` default, `2px` `--lg-state-focus` outline (`2px` offset — see §11 for full focus conformance), `aria-busy` on loading | `min-h-[44px]` mobile, never wrap mid-word | **Modify `GlassButton`** (add Dark rim & verify alpha, remove glow, raise `sm` hit box to `40px` or keep `44px` on touch); retire `primaryBtnCls`/`secondaryBtnCls` |
| **IconButton** | Single-icon chrome/row action | `ghost`, `secondary`, `primary`; `sm (40×40)`, `md (44×44)` | Matches Button tokens; icon `--lg-text-secondary` default, `--lg-accent-text` active | Hover subtle wash, active `scale(0.96)`, focus ring | Mandatory `label` → `aria-label` + `title`; interactive hit area ≥`40×40px` desktop, `44×44px` mobile *(visible glyph may remain `16–20px`)* | Prevent clipping inside compact headers | **Modify `GlassIconButton`** (`size="sm"` currently `36×36` → upgrade hit area to `40×40` / `44px` touch wrapper) |
| **Input** | Single-line text, number, date, time, textarea | `default`, `error`; `md (44px)` | **Light:** `#FFFFFF`, border `#757F90` (`4.04:1`). **Dark:** `#12151A`/recessed, border `#6D788A` (`3.49:1`); `color-scheme` explicit | Focus `#263D60`/`#7E9BC2` border + subtle ring, error `--lg-danger`, disabled `0.45` | Explicit `<label htmlFor>`, `aria-invalid`, `aria-describedby` for error text | Full width, `font-size ≥14px` (mobile `16px` option to prevent iOS zoom) | **Modify `GlassInput`** (use `--lg-input-border`, add textarea & hint support, fix native date/time `color-scheme`) |
| **SearchInput** | Live filtering & global search | `default`, `inline`; `md (44px)` | Recessed glass-input + leading `Search` icon + clear button | Typing shows clear `X` button (`≥40×40px` tap area!) | `type="search"`, `aria-label`, Escape clears or closes modal | Full width inside headers/modals | **Modify `GlassSearchBar`** (upgrade `28×28` clear button hit box to `40×40` transparent hitbox) |
| **Dropdown** | Styled single-option menu/picker | `menu` (action list) / `listbox` (custom option picker) | `L3` `--lg-surface-elevated` (`blur(24px)`), strong border | Arrow-key roving focus, Enter select, Escape close | `aria-haspopup`, `aria-expanded`, keyboard trap/restore | Flip/clamp inside viewport edges on `320px` | **Reuse `GlassMenu`** (actions); **Build `GlassListbox` or extend `GlassDropdown`** where native `<select>` breaks dark styling |
| **Select** | Lightweight native option selection | `md (44px)` | Same as `Input` + explicit dark `<option>` bg (`#1F242C` Dark / `#FFFFFF` Light) + `ChevronDown` | Focus ring, disabled `0.45` | Explicit `<label htmlFor>` (missing on current `GlassDropdown`!) | Native OS picker on Android/iOS touch | **Modify `GlassDropdown`** (wire `id`/`htmlFor` + `--lg-input-border` + `color-scheme`) |
| **Checkbox** | Boolean selection / task toggle | `sm` (compact row) / `md` (default) | Checked `#263D60` + `#F3F4F6` check; unchecked `--lg-input-border` | Hover border lift, damped pop-in check (`no` `1.32` overshoot) | `role="checkbox"`, `aria-checked`, **`44×44px` invisible hit target** around `22×22px` visual box | Clean alignment with multi-line labels | **Modify `GlassCheckbox`** (expand hit box to `44×44px`, remove glow) |
| **Radio** | Mutually exclusive choice (2–5 options) | `default`, `card` (selectable option row) | Same `--lg-input-border` / Deep Blue inner dot (`#263D60` L / `#93ADCF` D) | Roving arrow keys, hover wash, focus ring | `role="radiogroup"` + `role="radio"`, `aria-checked`, `44px` min row height | Vertical stack below `sm`, inline `sm+` | **Create `GlassRadioGroup`** (currently missing from `src/components/glass/`) |
| **Switch** | Immediate on/off settings toggle | `default` (`label` + optional `description` row) | Active `#263D60` (Dark w/ `#7E9BC2` rim) + `#F3F4F6` thumb; inactive `--lg-bg-recess` + `--lg-input-border` | Smooth `180ms` damped slide, focus ring | `role="switch"`, `aria-checked`, **row `min-h-[44px]`** (replaces raw `h-5` switches in `SafeMode`/`Reminders`) | Full-width tappable row | **Modify `GlassSwitch`** (remove glow, add `min-h-[44px]`, damped thumb motion) |
| **Card** | `L1` architectural container | `solid` (`default`), `subtle` (`L1s`), `elevated` (`L3`), `interactive` | Solid `#1F242C` (D) / `#FFFFFF` (L); **zero blur on `solid`/`subtle`** | Interactive hover border `--lg-border-strong`, active `scale(0.992)` | Semantic HTML (`article`/`section`/`button`), keyboard focus if clickable | `p-4` mobile → `p-5` desktop | **Modify `GlassCard` & `Card` wrapper** (strip L1 `backdrop-filter`; retire `blur` prop misuse) |
| **Dialog** | Confirmations, alerts, critical gates | `standard`, `destructive`; `max-w-sm` | `L3` `--lg-surface-elevated` over `--lg-scrim` | `180ms` damped scale-in / `140ms` out | `role="alertdialog"`, `aria-modal`, `useDialogA11y` focus trap/restore, Escape close | `mx-4`, stacks buttons vertically on `320px` if long | **Reuse `GlassDialog`** & `ConfirmDialog` (fix `danger` button tokens) |
| **Sheet** | Forms, editors, quick-capture, filters | `bottom` (mobile) / centered modal (`sm+`) | `L3` `--lg-surface-elevated`, `24px` top radius mobile / `20px` desktop | Slide-up `220ms` / down `160ms`; scroll-locked body | `role="dialog"`, `useDialogA11y`, `pb-safe`, sticky footer CTAs | `max-h-[90dvh]` scroll inner body | **Reuse `GlassBottomSheet`** & `Sheet` (fix close button `size="sm"` → `40px+`) |
| **Toast** | Non-blocking transient feedback | `accent` (info), `success`, `warning`, `danger`, `neutral` | `L3` `--lg-surface-elevated`, semantic icon + hairline border | Slide/fade `200ms`; auto-dismiss `4–6s` | `role="status"` (`aria-live="polite"`); errors `role="alert"` | Positioned clear of header/dock/safe areas | **Modify `GlassToast`** (remove hardcoded `red-500` & colored dot; add semantic icons & `success`/`warning` tones) |
| **Alert** | Persistent inline banners (offline, sync, errors) | `info`, `success`, `warning`, `danger` | Soft semantic wash (`--lg-*-soft`) + `1px` border + explicit icon + text | Optional dismiss (`40px`) or action link | `role="status"` / `role="alert"`, never hue-only | Wraps cleanly at `320px` | **Create `GlassAlert`** (replaces ad-hoc `amber-500/40` offline banner in `App.tsx:1032` and inline module banners) |
| **Tooltip** | Short supplemental hint on icon/desktop hover | `top` (default), `bottom` | `L3` solid-dark / elevated surface, `11px–12px` | `fade-in 120ms` on hover/focus; Escape hides | `role="tooltip"` + **`aria-describedby`** link (missing today!) | Never require tooltip for essential info on touch | **Modify `GlassTooltip`** (wire `useId` + `aria-describedby` + Escape dismissal + viewport clamp) |
| **Tabs** | View/workspace switching (max 5 primary) | `enclosed` (`L1s` track) / `underline` (clean secondary) | Track `--lg-surface-subtle`; active pill `#FFFFFF` (L) / `#222E40` + `#D5E0EE` (D) | Sliding GPU indicator (`200ms`), arrow-key navigation | `role="tablist"`, `role="tab"`, `aria-selected`, **`min-h-[40px]`/`44px` mobile** | Edge gradient scroll mask on overflow; **collapse `>5` tabs** | **Modify `GlassTabBar`** (add edge-fade overflow cue, keyboard Left/Right arrows, Deep Blue active cue) |
| **SegmentedControl** | Binary/ternary mode toggle (e.g., `Priority \| Timeline`) | `sm`, `md` | Identical to compact `GlassTabBar` enclosed track (`14px` outer / `10px` inner) | Crisp sliding indicator, `active:scale-[0.98]` | `role="radiogroup"` or `tablist`, `aria-pressed`/`aria-selected` | Equal-width grid inside mobile cards | **Create `GlassSegmentedControl`** (or variant of `GlassTabBar` to eliminate `EnglishAcademy`/`CoachView` white-pill mismatches) |
| **Navigation** | Desktop sidebar, Tablet `72px` rail, Mobile 5-tab dock | `sidebar`, `rail` (`768–1023px`, `CR-08`), `bottomDock` | `L2` `--lg-surface-chrome` + `blur(20px)`; active wash `--lg-accent-soft` + `--lg-accent-nav-text` | `150ms` hover, instant active border, damped indicator | `nav[aria-label]`, `aria-current="page"`, **`11px` dock floor**, `44px` min nav rows (`38px` → `40/44px`), tooltip/label on rail | Desktop `≥1024` (`w-64`), Tablet `768–1023` (`72px` rail, verified for readability), Mobile `≤767` (5-tab dock) | **Modify `GlassNavigationBar` & `App.tsx` sidebar/rail** (`text-[10px]` → `11px`, `--lg-accent` → `--lg-accent-nav-text`/`-text`) |
| **PageHeader** | Canonical top title for non-hero views | `default`, `withBack` | Eyebrow (`12px` sentence case), `<h1>` (`.os-page-title`), subtitle (`12–13px`), max 1 primary CTA | Clean responsive flex wrap | Single `<h1>`, logical heading hierarchy | Stacks CTA below title on `<640px` | **Reuse & refine `GlassPageHeader`** (sentence-case eyebrow, `600` weight, consistent `h1` across all 32 views) |
| **SectionHeader** | Sub-section heading inside pages | `default` + optional numeric `count` & quiet action | `<h2>` `16px` `600`, `tabular-nums` count muted | None / inline action link | Logical `<h2>`/`<h3>` nesting | `truncate` title + `shrink-0` action | **Reuse `GlassSectionHeader`** |
| **EmptyState** | Calm zero-data view | `compact` (inline card), `full` (page) | Optional monochrome-navy `EmptyStateIllustration`, clear title + 1-line guidance + optional 1 action | Subtle `emptyRise` (`220ms`) | Readable contrast, `<h1>`/`<h2>` clear | Centered `max-w-sm`, generous padding | **Modify `EmptyState` (`ui.tsx`) & `EmptyStateIllustration`** (recolor emerald `#10B981` → Deep Blue/Silver) |
| **LoadingState** | Blocking/inline async progress | `inline`, `centered`, `overlay` | Spinner track `--lg-surface-hover`, arc `--lg-accent-text` (`#93ADCF` D / `#263D60` L) | `glassSpin` (disabled under reduced motion) | `role="status"`, descriptive text label | Centered without layout jump | **Reuse `GlassLoadingIndicator`** (use `--lg-accent-text` arc for Dark contrast) |
| **Skeleton** | Structural loading placeholder | `line`, `card`, `circle` | Neutral shimmer (`--lg-surface-subtle` ↔ `--lg-surface-hover`) | `1.35s` shimmer (static under reduced motion) | `aria-hidden="true"` inside `aria-busy="true"` region | Matches real card geometry (no CLS) | **Reuse `GlassSkeleton`** |
| **ErrorState** | Recoverable failure / permission error | `inline`, `full` | Soft crimson `--lg-danger-soft`, `AlertCircle` icon, plain-language cause + Retry CTA | Retry button focus/loading | `role="alert"`, never expose stack traces | Full width inside failed widget | **Create `GlassErrorState`** (reusable across AI Coach, Quran audio, Sync/Account, Readers) |
| **DataVisualization** | Progress bars, rings, sparklines, heatmaps | `bar`, `ring`, `lineChart`, `heatmap` | Chart tokens (§4.4); SVG tracks `--lg-surface-hover`; **`11px` axis floor** | Tooltips/focus readout on hover/tap | `role="progressbar"` / `role="img"` + `aria-label` + text/table fallback for color-blindness | Responsive `viewBox` / scroll container, never clip ticks | **Modify `GlassProgressRing`/`Bar`** (fix hardcoded `--color-os-accent-secondary-dark` line 943) + define shared chart tokens |

### 8.1 Shared Component Governance, Ownership & API Contracts (`[PROPOSED STANDARD]`)

To prevent duplicate abstractions or premature deletion of working layers during Phase 2+, every UI primitive follows these ownership rules:

| Governance Area | Authoritative Rule |
|---|---|
| **Canonical Locations** | **`src/components/glass/index.tsx`** owns core design-system primitives (`Glass*`, `GlassLanguageContext`, `useDialogA11y`). **`src/components/visuals/index.tsx`** owns media/editorial visual primitives (`SmartImage`, `GlassVisualHero`, `GoalCategoryVisual`, `EmptyStateIllustration`, `IslamicPatternOverlay`). **`src/components/ui.tsx`** is strictly a **compatibility bridge** re-exporting/wrapping legacy callers (`Sheet`, `ConfirmDialog`, `ProgressRing`, `Card`, `EmptyState`, plus legacy `inputCls`/`primaryBtnCls`/`secondaryBtnCls`). Never create a parallel `src/components/ds/` or `src/ui/` folder that forks `Glass*`. |
| **Variant Ownership** | Visual variants (`variant`, `tone`, `size`) are defined **exclusively** inside the canonical primitive module. Feature views may supply **layout positioning classes** (`mt-4`, `w-full`, `col-span-2`) via `className`, never ad-hoc color/radius/shadow overrides that duplicate or contradict a primitive variant. |
| **Reuse vs. Extend vs. Specialize** | **(1) Reuse** when an existing `Glass*` primitive satisfies `≥90%` of behavior and interaction needs. **(2) Extend** with a documented prop/variant when **≥2 module families** need the same capability (e.g., adding `textarea` support to `GlassInput`). **(3) Specialize** inside the module folder only when domain interaction mechanics are genuinely unique (see preserved list below) — consume `--lg-*` tokens without forcing a generic wrapper. |
| **Compatibility Bridge (`ui.tsx`)** | **Must remain intact through Phase 6G.** It shields the `301` `<Card>` usages and legacy modal/ring callers from breaking prop changes. `ui.tsx` delegates visual rendering to updated `Glass*` primitives / `.glass-card` CSS rather than keeping independent hardcoded styles. |
| **Deprecation Criteria** | Mark legacy helpers (`inputCls`, `primaryBtnCls`, `secondaryBtnCls`) with `@deprecated` JSDoc + exact `Glass*` replacement in **Phase 2**. Emit no runtime console warnings in production. |
| **Removal Criteria** | A deprecated export, compatibility wrapper, or CSS class may be deleted **only when all 3 gates hold**: (a) repo-wide search (including dynamic class strings/templates) returns **`0` references**, (b) `npm run lint` (`tsc --noEmit`), `npm run build`, and relevant `tests/*.test.ts` pass, and (c) deletion occurs in an isolated cleanup PR (Phase 7). |
| **API Consistency** | Standardize prop naming across new/modified primitives: `variant` (`primary\|secondary\|ghost\|danger`), `tone` (`accent\|neutral\|success\|warning\|danger\|info`), `size` (`sm\|md\|lg`), `disabled`, `loading`, `error`, `label` / `ariaLabel`, `className`. Default buttons to `type="button"`. |
| **Accessibility Responsibilities** | **Primitive owns:** focus-visible styling, keyboard handlers (`Enter`/`Space`/`Escape`/arrow roving), `role`/`aria-*` wiring (`aria-invalid`, `aria-describedby`, `aria-busy`, `aria-checked`, `aria-modal`), focus trap/restore (`useDialogA11y`), target hit-box floors. **Consumer view owns:** human-readable labels/copy (localized UZ/EN), heading levels (`h1`–`h3`), contextual `aria-label` descriptions, logical tab placement. |
| **Theme Responsibilities** | **Primitive owns:** consuming semantic `--lg-*` CSS custom properties exclusively (never raw hex literals or unmapped Tailwind palette colors), `color-scheme` compatibility, Dark Mode primary CTA steel rim, reduced-motion / reduced-transparency behavior. **Consumer view owns:** zero theme-branching hacks (`isDark ? 'bg-slate-900' : 'bg-white'`) unless rendering canvas/SVG libraries requiring resolved values. |

> **Preserved Specialized Interaction Components (Adopt Tokens & A11y — Do NOT Replace With Generic Controls):**
> - `QuranPlayerView` (`src/components/media/QuranPlayerView.tsx`) — synchronized audio scrubber & ayah highlighting
> - `EbookReaderModal` (`src/components/books/EbookReaderModal.tsx`) — EPUB/PDF viewport & `pdfjs-dist` canvas
> - `MuscleAnatomyDiagram` (`src/components/visuals/MuscleAnatomyDiagram.tsx`) — interactive SVG body map
> - `SafeModeView` (`src/components/SafeModeView.tsx`) — PIN / blocking gate
> - `VoiceInputButton` (`src/components/VoiceInputButton.tsx`) — Web Speech API state machine
> - `ArabicAlphabet` (`src/components/arabic/ArabicAlphabet.tsx`) — RTL calligraphy tiles
>
> All six adopt semantic `--lg-*` tokens, typography floors (`≥11px`), WCAG 2.2 AA contrast, focus visibility, and target-size rules while preserving 100% of their bespoke interaction behavior.

---

## 9. Light and Dark Theme Specifications

`[PROPOSED STANDARD]` Both themes are authored independently—**never inverted**:

| Visual Dimension | Light Mode (`:root` — *Architectural Stationery*) | Dark Mode (`html.dark` — *Brushed Anodized Graphite*) |
|---|---|---|
| **Browser Form Scheme** | `color-scheme: light;` *(fixes native controls)* | `color-scheme: dark;` *(fixes invisible black date/time/month icons)* |
| **PWA `theme-color`** | `#F3F4F6` (`index.html` + `src/App.tsx:290`) | `#171A20` (`index.html` + `src/App.tsx:290`) |
| **Canvas / Ambient** | `#F3F4F6` + faint navy/platinum radial wash (`≤0.07` alpha) | `#171A20` + restrained navy/silver ambient (`≤0.14` alpha) |
| **Card Separation (`L1`)** | `#FFFFFF` solid + `#D9DEE7` hairline + whisper shadow (`0 8px 24px -16px`) | `#1F242C` solid + `rgba(170,180,195,0.12)` hairline + `inset 0 1px 0` sheen |
| **Primary CTA (`#263D60`)** | Flat-sculpted Deep Blue + `#F3F4F6` ink (`9.94:1`), hover `#1E314D` | Deep Blue + steel rim (candidate **`1px rgba(126,155,194,0.50)`** — verify `border-box`/alpha ≥`3.0:1` vs `#1F242C`, §4.3) + top sheen + `#F3F4F6`, hover `#314D77` |
| **Active Navigation** | `#E5EAF2` wash + `#263D60` text & icon (`9.06:1`) | `#222E40` wash + `#D5E0EE` text (`10.26:1`) + `#93ADCF` icon (`5.95:1`) |
| **Inputs & Native `<select>`** | `#FFFFFF`, border `#757F90` (`4.04:1`) | `#12151A` recess, border `#6D788A` (`3.49:1`); `<option>` bg `#1F242C` |
| **Optical Typography** | Standard tracking (`0`) | Add `+0.005em` tracking on `12–14px` body copy to reduce dark halation |
| **Charts & Heatmaps** | `#263D60` / `#4B6587` / `#D9DEE7` gridlines | `#93ADCF` / `#7E9BC2` / `rgba(170,180,195,0.14)` gridlines |
| **Hero Scrims (`GlassVisualHero`)** | Cool Graphite/Deep Blue scrim (`from-[#12151A]/88 via-[#171A20]/62 to-[#263D60]/26`) — neutralizes heavy green box feel | Matching Graphite/Deep Blue scrim with subtle `white/20` top hairline |
| **Theme Switch Synchronization** | Instant or unified `120ms` color switch on `canvas`, `.glass-chrome`, and `.glass-card` (eliminates verified `220ms` sidebar-lag split!) | Same synchronized switch timing |
| **Scrollbar Thumb** | `rgba(73,82,98,0.28)` → hover `rgba(38,61,96,0.48)` | `rgba(170,180,195,0.26)` → hover `rgba(147,173,207,0.48)` |

---

## 10. Responsive Architecture (`320px` – `1440px`)

| Viewport | Class | Navigation Shell | Content Grid & Max Width | Controls, Chips & Targets |
|---|---|---|---|---|
| **`320px`** (`×640`) | Ultra-Narrow | Sticky `52px` floating `L2` header + compact 5-tab bottom dock (`11px`, `gap-0.5`) | 1-col stack; `p-3.5` cards; Dashboard 2×2 compact metrics; action buttons stack below task titles | Horizontal chip strips with edge fade mask; `44×44px` primary targets; concise UZ labels (`Boʻsh`) |
| **`360px`** (`×800`) | Standard Android Small | Same mobile chrome + `pb-safe` | 1-col stack; `p-4` cards; 7-col unified week bar (`min-h-[48px]`) | Zero horizontal doc overflow; `≥44px` taps |
| **`390px`** (`×844`) | Primary Mobile Baseline | Same mobile chrome; mini-player docks cleanly above nav (`--os-dock-bottom`) | 1-col Bento / 2×2 metrics; 3-col compact Planner budget | **Context-aware FAB (`CR-09`):** hidden on screens with header CTA; zero dock/player/IME/safe-area overlap |
| **`430px`** (`×932`) | Large Mobile | Same mobile chrome | 2-col module portals; spacious 1-col workspace | Single-line `h1` where possible; context-aware FAB rules apply |
| **`768px`** (`×1024`) | **Tablet Portrait** | **`72px` vertical Icon Rail (`CR-08`)** — *verify `648px` usable content width (`768 - 72 = 696px` raw minus `sm:px-6` = `48px` padding in `src/App.tsx:811`)* | 2-col (`gap-4` → `316px/col`) / 4-col compact metrics (`150px/col`); `max-w-3xl`–`4xl` fluid | If rail makes specific tables/grids unusably narrow, document a justified fallback (e.g., widened `max-w-xl` bottom dock). Eliminate FAB collision on `Haftalik marom` |
| **`1024px`** (`×768`) | Small Desktop / Landscape Tablet | Fixed `w-64` (`256px`) translucent `L2` sidebar (`768px` raw → **`704px` usable** after `lg:px-8` = `64px` padding; *hypothetical `72px` rail would yield `952px` raw / `904px` usable at `sm:px-6` or `888px` at `lg:px-8`*) | 4-col metrics (`gap-4` → `164px/col`); 2-col Bento (`gap-5` → `342px/col`); Planner `max-w-5xl` | Ensure all Planner filter chips fit or wrap cleanly (fixes verified `Shaxsiy` clip at `1024px`!); verify tablet landscape mode |
| **`1280px`** (`×800`) | Standard Laptop | Fixed `w-64` sidebar (`1024px` raw / `960px` usable) | Full 8/4 Bento split; `max-w-5xl`–`6xl` | Desktop `40×40px` icon controls min (hit area); no clipped modal chips |
| **`1440px`** (`×900`) | Wide Desktop | Fixed `w-64` sidebar (`1184px` raw / `1120px` usable) | `max-w-6xl` Dashboard Bento; `max-w-5xl` Planner | All mega-module top tab bars fit cleanly with `≤5` primary groups (fixes `ArabicAcademy`, `Learning`, `GlobalSearchModal` clipping) |

> **Verified Shell Padding Breakdown (`src/App.tsx:677,810-811`):** `<main>` applies `px-4 sm:px-6 lg:px-8` (`32px` total `<640px`, `48px` total `640–1023px`, `64px` total `≥1024px`). Always evaluate **internal grid/table widths** against **usable content width** (`viewport - navChrome - horizontalPadding`), never raw viewport width minus rail alone.

**Safe-Area & Overflow Hygiene:**
- Keep `viewport-fit=cover` (`index.html:5`) and `--os-safe-top` / `--os-safe-bottom` clearance on headers, bottom dock, mini-player, expanded player, sheets, context-aware FAB, and scrolled `<main>` padding so focused items clear floating bars.
- Every scrollable tab/chip strip must apply a subtle CSS right-edge `mask-image` fade cue (and optional chevron/wrap on desktop) so users immediately perceive horizontal scrollability.

---

## 11. Accessibility Requirements (**WCAG 2.2 Level AA**)

> **Compliance Integrity Rule:** Passing an automated contrast script **never** constitutes WCAG 2.2 AA compliance by itself. Full compliance requires combining automated probes, manual keyboard/screen-reader inspection, real Uzbek/English/Arabic content testing, and real-device mobile verification (§16.3).

| Requirement | WCAG 2.2 Criterion | Precise Technical Acceptance Standard & Exemptions |
|---|---|---|
| **Text Contrast** | `1.4.3 Contrast (Min)` | Evaluate **actual rendered foreground over effective background** (including translucent `L2`/`L3` glass composited over worst-case Light/Dark content behind it). Normal text (`<18pt` / `<14pt` bold) **`≥4.5:1`**; large text (`≥18pt` or `≥14pt` bold) **`≥3.0:1`**. **Exemption:** truly inactive/disabled UI components (`disabled` attribute / `aria-disabled="true"`) are exempt from `1.4.3`, though still kept visually legible (`--lg-state-disabled`). |
| **Non-Text UI Contrast** | `1.4.11 Non-text Contrast` | Evaluate **interactive UI boundaries and graphical objects** separately from text: input/select borders (`--lg-input-border`: `4.04:1` L / `3.49:1` D), switches, checkboxes, active indicator bars, focus rings, and chart lines/markers **`≥3.0:1`** against adjacent color. Decorative `L1` hairline dividers (`--lg-border`) are exempt where card separation is not required to identify a control boundary. Disabled controls are exempt. |
| **Hue-Independent Signaling** | `1.4.1 Use of Color` | Every status, priority (`Critical`/`Important`/`Normal`/`Optional`), active nav, and chart series pairs color with explicit text, icon, line style, marker, pattern, or `aria-current`/`aria-pressed`. |
| **Focus Visibility** | `2.4.7 Focus Visible` (**AA**) · `2.4.13 Focus Appearance` (**AAA**, optional) | Solid `2px solid var(--lg-state-focus)` with `2px` offset (`9.94:1` L / `6.10:1` D vs card) on keyboard `:focus-visible`. Never `outline: none` without an equal/stronger replacement. **Important:** A `2px` ring alone does **not** prove conformance with `2.4.7`, `2.4.11`, or `2.4.13`. **`SC 2.4.13` is Level AAA** (optional enhanced target, not an AA gate): it additionally requires minimum indicator area (≥`2px` perimeter) and ≥`3:1` contrast change between focused and unfocused states against adjacent colors. |
| **Focus Not Obscured** | **`2.4.11 Focus Not Obscured (Min)`** (**AA**, new in 2.2) | **`scroll-margin` alone does NOT prove compliance.** Use `scroll-margin-top`/`scroll-margin-bottom` based on chrome tokens as baseline hygiene, **AND** verify via live keyboard `Tab` / `Shift+Tab` traversal (mobile `390px`, tablet `768px`, desktop `1440px`, with mini-player open and sheets scrolled) that the focused control's visible indicator is **never completely hidden** behind sticky header, bottom dock, `72px` rail, mini-player, expanded player, FAB, toast, or virtual keyboard. |
| **Dragging Movements** | **`2.5.7 Dragging Movements`** (**AA**, new in 2.2) | Any functionality operated via dragging (e.g., audio/video seek scrubbers in `QuranPlayerView`/`VideoPlayerView`/`MusicPlayerView`, sliders, draggable sheets, or re-orderable lists if present) must provide a **single-pointer non-dragging alternative** (tap-to-seek, step buttons, explicit move/close controls, or numeric input) unless dragging is essential. |
| **Minimum Target Size** | **`2.5.8 Target Size (Min)`** (**AA**, distinct from House Rule) | **Distinguish visible dimensions from interactive hit area, and report two separate thresholds:** (1) **WCAG 2.2 AA Legal Minimum (`SC 2.5.8`):** `≥24×24px` CSS pixel interactive hit box (or sufficient non-overlapping `24px`-diameter spacing exception; inline prose links & UA controls exempt). (2) **MY LIFE OS Project House Rule:** **`≥44×44px`** interactive hit area on mobile primary controls, checkboxes, and switch rows; **`≥40×40px`** on compact desktop secondary icon buttons. Visible glyphs (e.g., `18–22px` icons or checkbox squares) may stay smaller when wrapped in a transparent padded hit target. Do not report a `32px` mobile icon as a WCAG `2.5.8` legal fail — report it as a **house-rule fail**. |
| **Keyboard Operation** | `2.1.1 Keyboard`, `2.1.2 No Trap` | Complete `Tab`/`Shift+Tab` reachability for all interactive controls, arrow-key roving focus in `Tabs`/`SegmentedControl`/`Radio`/`Dropdown`, `Enter`/`Space` activation, `Escape` closes topmost overlay via `useDialogA11y` and restores trigger focus. Zero keyboard traps inside readers/players/modals. |
| **Reflow & Zoom** | `1.4.10 Reflow`, `1.4.4 Resize Text` | Zero horizontal document scrolling or clipped controls at **`320px` CSS width** (`1.4.10`) and **`200%` browser text zoom** (`1.4.4`) on both Light and Dark themes (2D data tables/maps may scroll within their own container). |
| **Reduced Motion & Transparency** | `2.3.3` + OS Prefs | Honor `@media (prefers-reduced-motion: reduce)` (`animation: none`, `transition-duration: 0.01ms`) and `@media (prefers-reduced-transparency: reduce)` (`--lg-surface-solid`, `backdrop-filter: none`). Verify no essential state cue disappears when animation is disabled. |
| **Semantic HTML & Accessible Names** | `1.3.1`, `4.1.2 Name, Role, Value` | Single `<h1>` per view, logical `<h2>`/`<h3>` nesting, landmarks (`<header>`, `<nav aria-label>`, `<main>`), explicit `<label htmlFor>` on all inputs/selects, `aria-label` on icon-only buttons, accurate `role` + state (`aria-checked`, `aria-selected`, `aria-expanded`, `aria-invalid`, `aria-busy`). |
| **RTL & Language Metadata** | `3.1.1`, `3.1.2` + Live Copy | Root `lang="uz"|"en"`; Arabic text segments carry `lang="ar" dir="rtl"` + `.rtl-arabic` / `.arabic-inline` with `unicode-bidi: isolate`. **Must test actual Uzbek (`oʻ`, `gʻ`, `ʼ`), English, AND Arabic content** — including mixed LTR/RTL punctuation, parentheses, and numbers inside `Ilm`, `Arabic`, and `QuranPlayerView`. |
| **4-State Completeness** | UX Reliability | Every async/data widget must handle **Loading** (`GlassSkeleton`/`GlassLoadingIndicator`), **Empty** (`EmptyState`), **Error** (`GlassErrorState` + retry), and **Populated** (including long Uzbek text & large numbers). |

---

## 12. Module Family Design Principles (All 32 Modules)

Shared tokens & `Glass*` primitives unify the OS **without forcing every module into identical cookie-cutter cards**:

*The table below explicitly separates the **32 canonical `NavSection` route IDs** (verified in `src/lib/navigation.ts`) from **related/embedded views and supporting component modules** (not separate sidebar routes).*

| # | Module Family | Canonical `NavSection` IDs (Count = 32) | Related / Embedded Views & Key Files | Dedicated Identity & Layout Character | Key Module-Specific Rules & Debt Hotspots |
|---|---|---|---|---|---|
| **1** | **Dashboard** | `dashboard` (1) | `DashboardView.tsx` | **Executive Command Center:** Atmospheric `GlassVisualHero` (`variant="command"`, neutral Graphite/Deep Blue scrim) → Unified 7-day strip → 4-col Metric Ledger (`L1` hairline-divided) → 12-col Bento checklist + Weekly Momentum → 3-col Module Portals | Progress ring stroke `#93ADCF` on Dark hero; zero green orbs; replace 1 raw `<img>` with `SmartImage`; max 1 primary CTA; context-aware FAB hidden (`CR-09`). |
| **2** | **Planner** | `tasks` (1) | `PlannerView.tsx` | **Precision Scheduling Workspace:** **No hero photo** — clean `GlassPageHeader` → 7-day strip → 3-col Daily Time Budget (`Scheduled`/`Available`/`Free`) → `By Priority \| Timeline` segmented toggle → Priority tier cards | Critical = muted crimson `#A63038`/`#D9777B` + `AlertCircle`; Important = Deep Blue/Steel; Optional = muted secondary; migrate New Task sheet away from raw `<select>`/`<checkbox>`; context-aware FAB hidden (`CR-09`). |
| **3** | **Habits, Focus & Review** | `habits`, `focus`, `review` (3) | `HabitsView.tsx`, `FocusView.tsx`, `ReviewView.tsx` | **Personal Execution & Discipline:** Calm ritual layout; tabular streak ledgers; single-column distraction-free Pomodoro ring in `Focus`; structured retrospective comparison grid in `Review` | Replace emerald Focus ring with Deep Blue/Steel (`#263D60`/`#93ADCF`); ensure populated habit check buttons hit `44×44px`; prevent chip clipping at `390px`. |
| **4** | **Learning & Academies** | `learning`, `ilmAcademy`, `englishAcademy`, `arabicAcademy` (4) | `LearningView.tsx`, `IslamicSection.tsx`, `ilm/*` (14 files), `english/*` (7 files), `arabic/*` (13 files) | **Educational Clarity:** Calm study workspace with clear progress tracks, readable line lengths (`≤65ch`), generous Arabic RTL breathing room (`Amiri`, `2.05` lh) | **`LearningView` becomes overview & launcher hub** for `Ilm`, `English`, and `Arabic` (`CR-10`), preserving all IDs/deep links/progress; collapse `9–10`-tab bars (`Ilm`, `Arabic`) into `4–5` primary groups + sub-nav; fix `14` live `10px` labels and `178+152+96` emerald TW hits. |
| **5** | **Quran & Worship** | `qaza` (1) *(plus Quran/Islamic views under `media` & `learning`)* | `QazaTrackerView.tsx`; related views: `IslamicSection.tsx`, `QuranPlayerView.tsx`, `QuranDownloadsPanel.tsx`, `QuranProgressPanel.tsx` | **Respectful, Calm, Distraction-Free:** Whisper-quiet Graphite/Soft White planes; generous `Amiri` ayah typography; subtle geometric texture only at `≤0.08` opacity; zero loud gamified badges | **`QazaTrackerView`:** convert 5× repeated primary green `+1` row buttons to sculpted secondary buttons (keep max 1 primary CTA). **`QuranPlayerView` (Phase 6C):** keep custom audio/transcript sync, migrate `1` emerald hex (`#064E3B`) + `86` emerald/green/teal TW hits (part of `164` prefixed / `166` total media TW hits — see §13.1 reconciliation) & `34px` buttons. |
| **6** | **Reading & Media** | `reading`, `media` (2) | `ReadingTrackerView.tsx`, `books/*` (8 files), `MediaCenterView.tsx`, `media/*` (5 module files: `VideoPlayerView`, `MusicPlayerView`, `Quran*`; shell players `GlobalMiniPlayer` & `ExpandedPlayerModal` in Phase 3) | **Content Discovery & Immersive Reading/Listening:** Editorial library shelves with clean cover aspect ratios; distraction-free reading canvas; dark theater-like media controls with subtle `L2`/`L3` frosted players | Remove green hero casts; standardize `28px` `Kutubxona` `h1` to `.os-page-title` or hero scale; migrate `53` raw inputs/selects in `books/*`, `10px` subtitles, and `GlobalMiniPlayer` `28×28px` close button. |
| **7** | **Fitness, Nutrition & Wellbeing** | `fitness`, `nutrition`, `wellbeing`, `safeMode` (4) | `FitnessView.tsx`, `fitness/*` (11 files), `NutritionView.tsx`, `DigitalWellbeingView.tsx`, `SafeModeView.tsx`, `MuscleAnatomyDiagram.tsx` | **Performance-Oriented Practicality:** Crisp athletic precision (no glowing gym neon); clear active workout timers, clean rest intervals, monochrome-blue `MuscleAnatomyDiagram` with semantic fatigue/recovery tints | Collapse `10`-tab `Fitness` pill strip; unify competing sibling active tabs in `NutritionView:35-48`; upgrade `20px` switches (`SafeModeView`) & `26px` buttons (`FitnessNutrition`) to `44px`; preserve honest tracking copy in `Wellbeing`. |
| **8** | **Finance, Goals & Time Audit** | `finance`, `timeAudit`, `goals`, `projects`, `skills`, `antiProcrastination` (6) | `FinanceView.tsx`, `TimeAuditView.tsx`, `GoalsView.tsx`, `ProjectManagerView.tsx`, `SkillTreeView.tsx`, `AntiProcrastinationView.tsx` | **Analytical Clarity & Trustworthy Data:** Accounting-grade `tabular-nums`, crisp hairline ledgers, restrained functional sage/crimson strictly for income vs. expense / budget free vs. over | Fix sidebar vs `<h1>` drift on `Finance`; fix `390px` clipped `Ish (0.0s)` tab; fix dark `<input type="month">` icon; upgrade `20–26px` checklist buttons (`AntiProcrastination`, `Projects`, `Goals`, `Skills`) and `text-emerald-100` contrast bugs. |
| **9** | **AI Coach** | `coach` (1) | `CoachView.tsx`, `ai/*` (5 files), `SafeRichText.tsx`, `GeminiStatusBadge.tsx` | **Focused Conversational Workspace:** Calm split-pane / mobile-sheet dialogue, crisp typographic Markdown responses (`≤65ch`), restrained proposal cards (`ToolProposalCard`), clean streaming cursor (Deep Blue, no neon pulse) | Remove duplicate `+ Yangi suhbat` green CTAs and conflicting white/gradient/solid active tab styles; raise `18px` `h1` to `.os-page-title`; replace `332` legacy TW & `63` emerald TW hits. |
| **10** | **Brain, Journal, Decisions, Archive, Timeline, Stats & Reminders** | `brain`, `journal`, `decisions`, `archive`, `timeline`, `stats`, `reminders` (7) | `SecondBrainView.tsx`, `JournalView.tsx`, `DecisionJournalView.tsx`, `PersonalArchiveView.tsx`, `LifeTimelineView.tsx`, `StatsView.tsx`, `RemindersView.tsx` | **Knowledge Management & Memory:** Editorial archival feel; generous note whitespace; clean vertical timeline rails; crisp empty-state analytics (`Stats` replaces bare `—` placeholder) | Fix `6` live `10px` labels (`Timeline`) & `2` chart axis labels (`Stats`); replace raw `<img>` in `Archive`/`Timeline` with `SmartImage`; upgrade `Reminders` `20px` switches and `24–36px` raw inputs/icon buttons. |
| **11** | **Account & Settings** | `account`, `settings` (2) | `AccountView.tsx`, `SettingsView.tsx`; related security gate: `AppLockGate.tsx` | **Clear, Trustworthy System Management:** Structured grouped preference rows (`L1` hairline-divided), transparent sync/privacy states, calm confirmation dialogs — **preserve `AccountView`'s high `Glass*` primitive adoption (33 `GlassButton`, 24 `GlassInput`/`Dropdown`)** | Standardize `AccountView` `20px` `h1` to `.os-page-title`; swap remaining `7` emerald TW hits & emerald Google CTA framing to Deep Blue/neutral; migrate `SettingsView` `11` raw inputs & `47` legacy TW classes. |

---

## 13. Migration Strategy (Zero-Breakage Approach)

### 13.1 Verified Audit Baseline (`docs/DESIGN_GAP_ASSESSMENT.md` §10 — 150 Files / 79,248 Lines)
*Treat these as **measurement baselines**, NEVER as blind find-and-replace targets:*
- **`149`** hardcoded emerald/green HEX literals (`src/index.css` 31, `MediaCenter` + `media/*` **28** — *see reconciliation below*, `visuals/index.tsx` 22, `libraryUtils.ts` 19, `DashboardView` 6).
- **`867`** emerald/green/teal Tailwind utility occurrences (`ilm/*` 178, `media/*` 164, `arabic/*` 152, `fitness/*` 108, `english/*` 96, `books/*` 68, `CoachView`+`ai/*` 63).
- **`4,806`** legacy non-token color utilities (`slate-*`, `gray-*`, `red-*`, etc.).
- **`1,016`** raw `<button>` vs. **`42`** `<GlassButton>`/`<GlassIconButton>`.
- **`521`** raw `<input>`/`<select>` vs. **`24`** `<GlassInput>`/`<GlassDropdown>`.
- **`301`** legacy `<Card>` vs. **`85`** `<GlassCard>`.
- **`58`** micro-text `<11px` hits (`text-[9px]`/`text-[10px]`).
- **`6`** raw `<img>` tags & **`4`** candidate unused CSS classes (`.glass-panel`, `.ilm-hero-ambient`, `.mb-safe`, `.pt-safe`) — static grep found zero references outside `src/index.css`; **re-verify dynamic class strings, HTML, and templates immediately before deleting in Phase 1** (do not assume dead without pre-deletion verification).

> **Phase 6C Media HEX Count Reconciliation (`[VERIFIED EXISTING]` read-only scan vs. historical docs):**
> Prior blueprint text erroneously wrote "`87` emerald hexes / `164` TW hits" for Phase 6C, double-counting Tailwind classes as HEX. Verified file scope = `src/components/MediaCenterView.tsx` + 7 files in `src/components/media/` (`ExpandedPlayerModal.tsx`, `GlobalMiniPlayer.tsx`, `MusicPlayerView.tsx`, `QuranDownloadsPanel.tsx`, `QuranPlayerView.tsx`, `QuranProgressPanel.tsx`, `VideoPlayerView.tsx`):
> - **Where `87` came from (`MEL-SPEC-01` §14, line 521):** `MEL-SPEC-01` mislabeled a *combined* `TW + HEX` count as "emerald/green-hex occurrences": in `QuranPlayerView.tsx`, **86** `emerald/green/teal` Tailwind tokens (`84` prefixed + `2` unprefixed) + **1** emerald HEX (`#064E3B`) = **`87`**. (Same pattern confirmed in `MusicPlayerView.tsx`: `23` TW + `4` hex = `27`; `QuranDownloadsPanel.tsx`: `29` TW + `0` hex = `29`.) Thus `87` is **a subset overlapping the `164` media TW count**, NOT 87 separate HEX literals.
> - **Live repository raw literal count across those 8 files** *(counts raw regex occurrences, NOT AST-separated declarations vs. usages)*:
>   - **All 6-digit `#HEX` literals (neutral + emerald + bg):** **`82`** (`MediaCenterView`: 12, `ExpandedPlayerModal`: 16, `MusicPlayerView`: 8, `QuranDownloadsPanel`: 12, `QuranPlayerView`: 31, `QuranProgressPanel`: 3, `GlobalMiniPlayer`: 0, `VideoPlayerView`: 0).
>   - **Strict emerald/green HEX (`#10B981`: 4, `#34D399`: 9, `#064E3B`: 4):** **`17`** (`MediaCenterView`: 6, `ExpandedPlayerModal`: 6, `MusicPlayerView`: 4, `QuranPlayerView`: 1).
>   - **Strict emerald + mint-dark legacy backgrounds (`#080B0A`: 10, `#0A1712`: 1, `#0C1511`: 1, `#101613`: 2, `#151D19`: 1):** **`32`** (`17 + 15`).
> - **Historical `DESIGN_GAP_ASSESSMENT.md` §10 count of `28` (`REQUIRES VERIFICATION`):** The original script's exact hex allowlist was not archived in the repo; closest verified subset (`#10B981 + #34D399 + #064E3B + #080B0A`) equals `27`, not `28`. Therefore, treat **`17` strict emerald HEX / `32` emerald+mint-bg HEX / `82` total HEX / `164` prefixed (`166` total) emerald-green-teal TW** as the verified live reference, and mark the historical **`28`** boundary **`REQUIRES VERIFICATION`** until the Phase 1 scanner (§13.4) establishes the single reproducible baseline.
> - **Declarations vs. usages:** Static regex counts above do not distinguish object/CSS declarations from JSX/inline usages; the Phase 1 scanner (§13.4) must report syntax kinds separately.

### 13.2 Categorization Rules (Before Editing Any File)
Every color/component occurrence in future execution must be triaged into one of **four buckets**:
1. **Brand Accent (Migrate → Deep Blue / Steel):** Primary CTAs, active tabs/nav, focus rings, selected calendar days, progress rings/bars, brand hero scrims, icon tiles.
2. **Functional Semantic Status (Migrate → Desaturated Status Tokens):** Completed checks, positive finance deltas, free time budget (`--lg-success` muted sage), overload/offline (`--lg-warning` muted brass), critical/delete/errors (`--lg-danger` muted crimson). **Never turn an error red into Deep Blue or a completed check into gray.**
3. **Neutral Structural (Migrate → Graphite / Soft White / Silver / Platinum Tokens):** Backgrounds, text, hairlines, hover states, borders, disabled states (`slate-*`, `gray-*`, `zinc-*`, hardcoded `#080B0A`/`#F4F7F5`).
4. **Domain / User-Data Colors (Preserve):** Book cover colors, user-selected category badges (only ensure WCAG AA contrast), photographic imagery, and semantic muscle-map heatmap gradients (shift emerald glow to Deep Blue / Slate-Teal / Brass / Crimson scale where appropriate).

### 13.3 Shared-Dependency & Anti-Drift Controls
- **Single Check-In Read-Only Scanner (§13.4):** At the start of Phase 1, introduce a read-only audit script (outside the app bundle, zero new npm dependencies) so every PR reports a reproducible burn-down diff.
- **Keep `ui.tsx` Compatibility Bridge Alive Through Phase 6G:** Because `301` `<Card>` usages import from `src/components/ui.tsx`, updating `.glass-card` and `ui.tsx` wrappers delivers instant architectural alignment across all 32 modules without breaking props or business logic.
- **Retire `inputCls` / `primaryBtnCls` / `secondaryBtnCls` Only After Zero Usages:** Deprecate via `@deprecated` JSDoc in Phase 2; migrate module-by-module; delete in Phase 7 only once repo search (including dynamic patterns) returns `0`.
- **No Mixed PRs:** Never combine token/CSS changes with Firestore sync logic, AI tool schemas, or Quran audio routing changes.
- **Containment Rule:** Migrate one complete module family per branch/PR so temporary dual-theme inconsistency never spreads half-finished inside a single screen.

### 13.4 Read-Only Color Migration Scanner Specification (`[PROPOSED STANDARD]`)
*Document-only specification — do **not** implement or add dependencies during this task.*

1. **Strict Read-Only Guarantee:** Never modifies, formats, or auto-replaces any source file. Uses **Node.js built-ins only** (`fs`, `path`, `crypto`) if authored in Phase 1 — **zero new npm dependencies**.
2. **Portable Recursive File Discovery & Verified Scope (No Brace-Pattern Assumption):**
   - Verified workspace runtime: **`Node.js v22.24.0`** (`npm 10.9.9`). Although `fs.globSync` exists in Node `v22.24.0`, the scanner specification **must NOT assume `fs` expands brace patterns** across Node versions. Use an explicit recursive directory walk via **`fs.readdirSync(dir, { withFileTypes: true })`** + explicit extension allowlist (`['.ts', '.tsx', '.css']`) and explicit single-file entry `index.html`.
   - **Included paths & extensions (`[VERIFIED EXISTING]` = `150` files):** `src/` (`.tsx`: `106`, `.ts`: `42`, `.css`: `1` = `149` code files; `6` `.jpg` binary assets excluded) + root `index.html` (`1`).
   - **Excluded paths:** `node_modules/`, `dist/`, `dev-dist/` *(generated by `vite-plugin-pwa` `devOptions.enabled: true`)*, `docs/`, `tests/`, `.git/`, `.github/`, `.aistudio/`, `android-integration/`, and binary files (`.jpg`, `.png`, `.webp`, `.pdf`, `.woff*`).
   - **Static Asset Check (Separate Sub-Report — Never Mixed Into `src/` Totals):** Inspect `public/icon.svg` (text SVG; verified emerald today) separately for legacy HEX literals, and flag raster PWA icons (`public/pwa-192x192.png`, `public/pwa-512x512.png`, `public/pwa-maskable-512x512.png`, `public/apple-touch-icon.png`) as **manual visual inspection items** for Phase 7 (`CR-11`). Do not silently scan unrelated PDFs or screenshots under `public/assets/aistudio/`.
   - **Deterministic Rule Hashing:** Sort discovered file paths lexicographically (POSIX `/` separators) before scanning; emit a **SHA-256 hash** of the canonicalized rule/allowlist JSON configuration + scanner version + sorted file manifest so identical inputs always produce identical output digests.
3. **Four Primary Classification Buckets + Separate Unknown/Review Queue:** Every matched color/token occurrence is assigned to one of the **4 primary buckets** or routed to the separate **manual review queue**:
   - **Primary 1 — `BRAND_EMERALD_VIOLATION`** — Legacy brand emerald/green literals & utilities (`#10B981`, `#059669`, `#047857`, `#064E3B`, `#34D399`, `emerald-*`, `green-*`, `teal-*`) *outside* approved allowlists and semantic-success contexts.
   - **Primary 2 — `SEMANTIC_SUCCESS_ALLOWED`** — Exact approved muted sage tokens (`#266A52`, `#E6F0EC`, `#6EA88F`, `#1F302C`, `--lg-success`, `--lg-success-soft`) or explicit semantic-status allowlist entries. **Never flagged as a brand violation.**
   - **Primary 3 — `NEUTRAL_STRUCTURAL`** — Approved neutral tokens (`#171A20`, `#AAB4C3`, `#F3F4F6`, `#D9DEE7`, `--lg-bg*`, `--lg-surface*`, `--lg-text*`, `--lg-border*`) plus legacy unmigrated neutrals (`slate-*`, `gray-*`, `zinc-*`, `#080B0A`, `#F4F7F5`) reported under neutral migration debt.
   - **Primary 4 — `DOMAIN_USER_DATA_ALLOWED`** — Allowlisted paths/fields marked as user-selectable category colors, book cover metadata (`src/lib/libraryUtils.ts` cover swatches after triage), photography/SVG artwork, and muscle-map heatmap scales. **Never auto-flagged as brand violations.**
   - **Separate Review Queue — `UNKNOWN_OR_SUSPICIOUS`** — Unrecognized HEX/RGB/HSL literals, ambiguous `blue-*`/`sky-*`/`cyan-*`/`indigo-*` utilities, computed color expressions, or dynamic template-string classes that **require manual human triage** before migration.
4. **Electric Blue Detection Rule (Not HSL-Only):** Do **not** rely on a broad `H≈210°–230°, S>50%` regex alone. Instead: (a) allowlist the exact approved Deep Blue & Slate-Teal ramps (`#263D60`, `#16253B`, `#1E314D`, `#314D77`, `#E5EAF2`, `#222E40`, `#7E9BC2`, `#93ADCF`, `#D5E0EE`, `#4B6587`, `#3A646D`, `#6D939B`), (b) flag Tailwind bright-blue families (`blue-400..600`, `sky-400..600`, `cyan-400..600`, `indigo-400..600`) separately with context snippets, and (c) route computed high-chroma blue literals to `UNKNOWN_OR_SUSPICIOUS` for human verification (distinguishing links/brand chrome from domain/media colors).
5. **Syntax-Kind Separation (Declarations vs. Usages):** Report each syntax kind in **separate sub-totals** — never merge them together: (a) CSS custom property **declarations** (`--lg-*: ...`), (b) CSS custom property **references** (`var(--lg-*)`), (c) **Tailwind utility classes** (`bg-*`, `text-*`, `border-*`, `ring-*`, `from-*`/`via-*`/`to-*`), (d) **raw HEX/RGB/HSL literals** (JS/TS/CSS/SVG), and (e) **inline `style={{...}}` object properties**.
6. **Legacy Component & Class Detection:** Track exact counts + locations for `inputCls`, `primaryBtnCls`, `secondaryBtnCls`, raw `<button>`/`<input>`/`<select>`, legacy `<Card>`, micro-text (`text-[9px]`, `text-[10px]`, `font-size < 11px`), raw `<img>`, and candidate unused CSS classes (`.glass-panel`, `.ilm-hero-ambient`, `.mb-safe`, `.pt-safe`).
7. **Known False-Positive & False-Negative Limitations (Mandatory Disclosure in Every Report):**
   - **Dynamic Tailwind classes:** Concatenated or runtime template strings (e.g., `` `bg-${tone}-500` ``, conditional maps, external JSON configs) cannot be resolved statically — hits must route to `UNKNOWN_OR_SUSPICIOUS` or be caught via Phase Chromium DOM probes.
   - **False positives:** Comments, documentation strings, test fixtures, or semantic success tokens containing `emerald-*`/`green-*` text outside allowlists; hex colors inside URL query params or SVG `<defs>`.
   - **False negatives:** Inline SVG `fill`/`stroke` computed at runtime, CSS variables imported dynamically, Tailwind arbitrary values using `oklch(...)` / `color-mix(...)`, or rasterized colors inside PNG/JPG icons (covered separately via manual review).
   - **Manual review requirement:** Scanner output `0` is **necessary but NOT sufficient** for phase exit — every hit in `UNKNOWN_OR_SUSPICIOUS` requires human sign-off, and final theme conformance requires live Light + Dark Chromium review (§16.2).
8. **Required Output Report Schema (per hit):** `{ file, line, column, syntaxKind, rawMatch, bucket, confidence: "high"|"review", allowlistRuleId?, lineSnippet }`, plus rule-set SHA-256 hash, Node version, summary totals by bucket + syntax kind, and delta vs. baseline.
9. **No Blind Regex Replacement:** Automated bulk find-and-replace across modules is **explicitly prohibited** — the scanner only measures and classifies; migrations are reviewed per module family.

---

## 14. Dependency-Aware Implementation Roadmap (7 Phases)

*No unverified line diffs are invented below; only verified repository files and architectural areas are listed. The overall roadmap remains **seven phases**, with Phase 6 subdivided into **6A–6G** for safe, reversible execution.*

| Phase | Scope | Depends On | Key Deliverables | Likely Files / Areas Involved (Verified) | Primary Risks | Rollback Strategy |
|---|---|---|---|---|---|---|
| **Phase 1 — Design Foundation & Semantic Tokens** | Swap `:root` & `html.dark` tokens to Modern Executive Luxury, add `color-scheme`, remove `L1` `.glass-card` blur, fix `.os-eyebrow`, swap `--lg-ease-spring` → damped ease, sync theme-switch timing, update `theme-color`, **re-verify & prune 4 candidate dead CSS classes**, author read-only scanner (§13.4) | None *(independent of `CR-04`, `CR-08`–`CR-11`)* | Complete semantic token stylesheet, verified contrast script pass, read-only baseline burn-down scanner | `src/index.css`, `index.html`, `src/App.tsx` (`theme-color` line 290 only) | Temporary visual clash with legacy hardcoded `emerald-*` modules until Phases 5–6; Dark `#263D60` buttons looking flat if rim misses | Revert single CSS/`index.html` PR cleanly; zero data/API coupling |
| **Phase 2 — Shared Component System** | Upgrade existing `Glass*` primitives + add missing `GlassRadioGroup`, `GlassAlert`, `GlassErrorState`, `GlassSegmentedControl`; enforce §8.1 governance; fix `GlassProgressRing`, `GlassNavigationBar` (`11px`), `GlassToast`, `GlassTooltip`, `GlassInput`/`Dropdown` borders & labels, `GlassVisualHero` / `EmptyStateIllustration` / `SmartImage` scrims, `GlassIconButton`/`Checkbox`/`Switch` hit boxes; `@deprecated` JSDoc on `ui.tsx` cls helpers | Phase 1 | Complete component contract (§8–§8.1) with `0` emerald tokens & `0` `<11px` inside shared libs | `src/components/glass/index.tsx`, `src/components/ui.tsx`, `src/components/visuals/index.tsx` | Breaking implicit height/spacing on callers expecting `36px` icon buttons or `24px` checkboxes | Revert component PR; `ui.tsx` bridge isolates consumer contracts |
| **Phase 3 — Global Shell & Navigation** | Align sidebar active ink (`--lg-accent-nav-text`), single label contract (`i18n.ts`), `40/44px` nav rows, `scroll-margin` baseline + real `Tab` check for `2.4.11`, `GlobalSearchModal` chip overflow, `GlobalMiniPlayer` `28px` close button, **context-aware `QuickCapture` FAB (`CR-09`)**, **`72px` tablet Icon Rail at `768–1023px` (`CR-08`)** | Phase 2 + `CR-08` & `CR-09` finalized *(done)* | Conflict-free shell across all 8 viewports (`320–1440px`) + `GlobalSearchModal` + `GlobalMiniPlayer` + `ExpandedPlayerModal` | `src/App.tsx`, `src/lib/i18n.ts`, `src/lib/navigation.ts`, `src/components/GlobalSearchModal.tsx`, `src/components/QuickCapture.tsx`, `src/components/media/GlobalMiniPlayer.tsx`, `src/components/media/ExpandedPlayerModal.tsx` | Accidental nav regression, narrow `768px` content width, or broken mobile safe-area inset / mini-player bottom offset | Clean git revert of isolated shell PR (no runtime feature flags exist in current architecture); test online + offline banner states |
| **Phase 4 — Dashboard & Planner Reference Migration** | Full parity against approved visual identity & `docs/visual-prototype/`; neutralize hero photo scrim, swap `DashboardView` raw `<img>` & 6 hexes, migrate `PlannerView` New Task sheet from raw `<select>`/`<checkbox>`/`inputCls` to `Glass*` controls, fix `1024px` `Shaxsiy` clip | Phase 3 | Reference-grade Executive Command Center & Precision Scheduling Workspace (Light + Dark, populated + empty states) | `src/components/DashboardView.tsx`, `src/components/PlannerView.tsx` | Regressing quick task creation, voice parsing (`src/lib/voiceParser.ts`), or daily budget math | Revert isolated screen PRs; keep `tests/sync.test.ts` green |
| **Phase 5 — Core & Growth Modules** | Migrate `12` modules (`habits`, `focus`, `review`, `goals`, `projects`, `skills`, `finance`, `timeAudit`, `antiProcrastination`, `qaza`, `safeMode`, `wellbeing`): replace legacy forms/buttons/switches, fix single-CTA discipline (`Qaza`), `text-emerald-100` bugs, `Finance` `390px` tab clip & month icon | Phase 4 | `0` brand-emerald & `0` `<11px` violations across all 12 core/growth modules; `≥44px` touch checks/switches | `HabitsView.tsx`, `FocusView.tsx`, `ReviewView.tsx`, `GoalsView.tsx`, `ProjectManagerView.tsx`, `SkillTreeView.tsx`, `FinanceView.tsx`, `TimeAuditView.tsx`, `AntiProcrastinationView.tsx`, `QazaTrackerView.tsx`, `SafeModeView.tsx`, `DigitalWellbeingView.tsx` | Accidentally altering `safeModeEngine.ts` trigger rules or Qaza/Finance calculations | Migrate in 3 sub-batches (Discipline, Growth/Finance, Worship/Wellbeing) for trivial git revert |
| **Phase 6 — Mega Modules & Secondary Workspaces (Subphases 6A–6G)** | Execute 7 isolated module-family PRs covering all remaining **18 `NavSection` modules** and related views (`LearningView` hub `CR-10`, Reading, Media/Quran, Fitness/Nutrition, AI Coach, Mind/Memory, Account/Settings) — full spec in **§14.2** | Phase 5 *(6A also depends on `CR-10`, resolved)* | Unified visual language & IA across all **32 modules** (`0` brand-emerald, `0` `<11px`, `0` competing CTAs) | See exact per-subphase inventory in **§14.2** (never touch `quranClient.ts`, `aiClient.ts`, `syncEngine.ts`, `authService.ts`) | Highest regression surface (`~50k` lines): Quran audio sync, EPUB/PDF canvas, SSE AI streaming, Account migration sheet | Roll out strictly **one subphase / module family per PR**; revert individual PR cleanly |
| **Phase 7 — Final Verification, Asset Polish & Hygiene** | **PWA icon refresh (`CR-11`, Graphite + Deep Blue)** after final identity sign-off, delete deprecated `inputCls`/`primaryBtnCls`/`secondaryBtnCls` only after zero usages, full-app reproducible re-score (§16.5), Android-first real-device sweep (§16.3), visual/perf/a11y sign-off. **No final-user production release until Phase 7 exit gates pass.** | Phase 6A–6G + final visual identity sign-off | Reproducible **`≥90/100`** compliance (zero units `<80/100`); clean burn-down report; refreshed PWA assets + verified SW update lifecycle | `public/icon.svg`, `public/pwa-*.png`, `public/apple-touch-icon.png` *(approved Phase 7 asset updates)*, `vite.config.ts` *(verify SW revisioning only if needed)*, `src/components/ui.tsx` *(only if 0 refs)* | Missed rare modal/error/offline states or stale service worker cache | Standard git revert of asset/cleanup PR; preserve manifest compatibility & cache revisioning |

> **Release Gate Rule:** Intermediate Phases 1–6 may run in preview/staging branches only. **The redesign must NOT be released to final users until all Phase 7 acceptance gates (§15 & §16.5) are formally satisfied and signed off.**

### 14.1 Phase Prerequisites, Entry Gates & Exit Gates (Start-Gate Independence)
*Decisions are gated ONLY on the phase that actually consumes them — future decisions **never** block Phase 1.*

| Phase | Required Decisions / Prerequisites (Entry Gate) | Explicitly **NOT** Blocking Start | Exit Gate (Summary) |
|---|---|---|---|
| **Phase 1** | Approved foundation palette (`D-01`/`D-02`), `L0–L3` (`CR-01`), WCAG 2.2 AA (`CR-02`), derived contrast upgrades (`CR-03`), radius/eyebrow (`CR-06`/`CR-07`), `Inter` retained (`CR-04`) | `Plus Jakarta Sans` A/B check, `CR-08` rail verification, `CR-09` FAB rules, `CR-10` Learning hub, `CR-11` PWA icon refresh | Tokens live, `L1` blur = `none`, contrast script green, scanner ready, `tsc --noEmit` + `npm run build` + `sync.test.ts` green |
| **Phase 2** | Phase 1 Exit Gate passed; §8.1 component governance accepted | `CR-08`–`CR-11`, future font evaluation | All 25 shared components conform to §8–§8.1; `0` emerald / `<11px` inside shared libs; `@deprecated` JSDoc applied |
| **Phase 3** | Phase 2 Exit Gate passed; **`CR-08` (`72px` rail) & `CR-09` (context-aware FAB) resolved** *(done)* | `CR-10` Learning hub, `CR-11` PWA icons, `Plus Jakarta Sans` evaluation | All 8 viewports clean; `72px` rail readability verified (or fallback documented); `0` FAB overlaps; `2.4.11` live Tab pass |
| **Phase 4** | Phase 3 Exit Gate passed; seeded populated + empty fixtures ready | `CR-10`, `CR-11` | Dashboard & Planner pass Light/Dark empty + populated review at 5+ viewports; native dark pickers visible |
| **Phase 5** | Phase 4 Exit Gate passed; `§13.4` scanner baseline snapshot recorded | `CR-10`, `CR-11` | `12` core/growth modules at `0` brand-emerald & `0` `<11px`; `Qaza` ≤1 primary CTA; `≥44px` switches |
| **Phase 6A** | Phase 5 Exit Gate passed; **`CR-10` (`LearningView` overview hub) resolved** *(done)* | `CR-11` PWA icons | See §14.2 Phase 6A acceptance criteria |
| **Phase 6B–6G** | Phase 5 Exit Gate passed (*6B–6G may proceed sequentially one module-family PR at a time; 6A recommended first so `IslamicSection` & Academy nav patterns settle before 6C Quran*) | `CR-11` PWA icons | See §14.2 per-subphase acceptance criteria |
| **Phase 7** | **Phases 6A–6G all exited; final visual identity verified & approved before `CR-11` icon asset regeneration** | Optional `Plus Jakarta Sans` switch (may remain `Inter`) | Weighted & Unweighted score **`≥90/100`**, min module **`≥80/100`**, Android-first matrix complete, PWA manifest/install verified |

### 14.2 Phase 6 Subphase Breakdown (6A–6G — Full 18-Module Coverage, One Module Family per PR)

*Every remaining module from `src/lib/navigation.ts` is assigned cleanly below (`4 + 1 + 1 + 2 + 1 + 7 + 2 = 18`, plus `2` Phase 4 + `12` Phase 5 = **`32/32` modules covered, zero omitted**).*

#### Phase 6A — Learning and Academies
1. **Scope:** Convert `LearningView` into overview & launcher hub (`CR-10`); redesign `Ilm`, `English`, and `Arabic` academies + `IslamicSection` onto shared tokens & collapsed `4–5` primary tab groups.
2. **Relevant Modules & Views:** `NavSection`: `learning`, `ilmAcademy`, `englishAcademy`, `arabicAcademy` | Files: `LearningView.tsx` (`1,160L`), `IslamicSection.tsx` (`531L`), `src/components/ilm/*` (`14` files), `src/components/english/*` (`7` files), `src/components/arabic/*` (`13` files) *(including specialized `ArabicAlphabet` RTL tiles)*.
3. **Main Visual Objectives:** Eliminate 4-layer stacked tab bars in `LearningView`; collapse `9–10` tabs in `Ilm`/`Arabic` to `≤5` primary groups + clean sub-nav; calm `≤65ch` study prose; crisp `Amiri` RTL typography (`2.05` lh); eliminate `178+152+96` emerald TW hits & `14` live `10px` labels.
4. **Known Regression Risks:** Broken deep links between `LearningView` and academies; corrupted RTL punctuation/vowel rendering in `ArabicAlphabet`; lost SRS/exam/course progress UI state; overflowing UZ/EN labels inside collapsed tab groups.
5. **Existing Functionality Untouched:** All `NavSection` IDs, deep links, learning progress persistence, `IlmSRS`/`IlmExamCenter`/`IlmCoursePlayer` logic, Web Speech/listening/speaking state machines, `IlmAITeacher`/`ArabicAITeacher` prompt/API wiring.
6. **Implementation Boundaries:** Presentation/IA-launcher PRs only (split PRs cleanly: `6A-1 Learning+Islamic`, `6A-2 Ilm`, `6A-3 English`, `6A-4 Arabic` if diff size warrants). Never delete/merge academy modules. Never alter curriculum datasets or Firestore sync payloads.
7. **Required Screenshots & Viewports:** Light + Dark at **`320, 390, 768, 1024, 1440px`** for `LearningView` hub, `Ilm` (dashboard + course player + SRS), `English` (academy + speaking/vocab), `Arabic` (alphabet RTL + grammar + writing), empty + populated states.
8. **Acceptance Criteria:** `0` brand-emerald & `0` `<11px` across all 36 files; `LearningView` exposes clear launcher cards with ≤1 stacked tab bar; `0` clipped desktop tabs at `1440px`; `Arabic` RTL segments carry `lang="ar" dir="rtl"`; all academy deep links verified.
9. **Regression Tests:** `npm run lint` (`tsc --noEmit`), `npm run build`, `tests/sync.test.ts` (`node:test`), manual deep-link + progress-persistence smoke test across all 4 `NavSection` IDs + `ArabicAlphabet` interaction check.
10. **Rollback Strategy:** Independent git revert per sub-PR (`6A-1`..`6A-4`); zero schema/storage changes mean rollback loses zero user progress.

#### Phase 6B — Reading and Books
1. **Scope:** Unify library shelf, book detail/import sheets, notes/stats panels, and `EbookReaderModal` chrome (preserving reader viewport mechanics).
2. **Relevant Modules & Views:** `NavSection`: `reading` | Files: `ReadingTrackerView.tsx` (`1,558L`), `src/components/books/*` (`8` files incl. `EbookReaderModal`, `AudioPlayerDock`, `BookCover`, `BookDetailSheet`, `BookImportSheet`, `BooksNotesPanel`, `BooksStatsPanel`, `LibraryAIModal`), `src/lib/libraryUtils.ts` *(preserve user/book domain cover swatches)*.
3. **Main Visual Objectives:** Editorial library grid with consistent cover aspect ratios; neutralize green hero casts; align `28px` `Kutubxona` `h1` to `.os-page-title` or hero scale; migrate `53` raw inputs/selects & `68` emerald TW hits + `10px` subtitles; crisp distraction-free reading canvas.
4. **Known Regression Risks:** Breaking `pdfjs-dist` canvas rendering, EPUB pagination (`jszip`), text selection/highlight offsets, scroll position persistence, or book cover readability.
5. **Existing Functionality Untouched:** Book import parsing, `pdfjs-dist` & EPUB rendering engine, bookmark/highlight/reading-progress storage, `AudioPlayerDock` playback state, `LibraryAIModal` API logic.
6. **Implementation Boundaries:** Single module-family PR (`reading`). Domain book cover colors are **preserved** (only ensure AA contrast on overlaid text). Do not rewrite reader layout engine or alter `libraryUtils.ts` data schemas.
7. **Required Screenshots & Viewports:** Light + Dark at **`320, 390, 768, 1024, 1440px`** for `ReadingTrackerView` (empty + populated shelf), `BookDetailSheet`, `BookImportSheet`, and `EbookReaderModal` (PDF/EPUB reading state + toolbar controls).
8. **Acceptance Criteria:** `0` brand-emerald & `0` `<11px` outside allowlisted book covers; reader modal controls meet target sizes & `Escape`/focus trap (`useDialogA11y`); `53` raw inputs/selects migrated to `Glass*` where non-specialized.
9. **Regression Tests:** `npm run lint` (`tsc --noEmit`), `npm run build`, manual PDF & EPUB open/page-turn/bookmark/note/theme-toggle smoke test, `BookImportSheet` file picker test.
10. **Rollback Strategy:** Single PR git revert; local/Firestore reading records untouched.

#### Phase 6C — Media and Quran
1. **Scope:** Migrate `MediaCenterView`, `QuranPlayerView`, `QuranDownloadsPanel`, `QuranProgressPanel`, `VideoPlayerView`, `MusicPlayerView`; re-verify shell players (`GlobalMiniPlayer`, `ExpandedPlayerModal` migrated in Phase 3) end-to-end.
2. **Relevant Modules & Views:** `NavSection`: `media` | Files: `MediaCenterView.tsx` (`660L`), `src/components/media/*` (`5` module files; cross-verify `GlobalMiniPlayer.tsx` & `ExpandedPlayerModal.tsx`).
3. **Main Visual Objectives:** Respectful, distraction-free Quranic surface with generous `Amiri` ayah typography & subtle `≤0.08` geometric texture; dark theater-grade video/music chrome; eliminate **`17` strict emerald HEX** (`32` incl. mint-dark bgs; *see §13.1 reconciliation of historical `87`/`28` counts*) & **`164` prefixed / `166` total emerald-green-teal TW hits**; upgrade `34px` buttons to `40/44px` hit-area floors; add single-pointer non-drag seek alternatives (`SC 2.5.7`).
4. **Known Regression Risks:** Breaking synchronized ayah audio highlighting, scrubber seek math, offline media download queues, background playback continuity, or `ExpandedPlayerModal` ↔ `GlobalMiniPlayer` transitions.
5. **Existing Functionality Untouched:** `src/lib/quranClient.ts`, audio proxy routes, offline media coordinator, `verifyMp3Blob` / fallback URL candidates, transcript timing sync, media playback state store.
6. **Implementation Boundaries:** Single module-family PR (`media`). `QuranPlayerView` keeps its bespoke synchronized scrubber & ayah mechanics (token + target-size migration only). Zero changes to `server.ts` media/Quran endpoints.
7. **Required Screenshots & Viewports:** Light + Dark at **`320, 390, 768, 1024, 1440px`** for `MediaCenterView`, `QuranPlayerView` (active playback + ayah highlight + transcript), `QuranDownloadsPanel`, `VideoPlayerView`, `MusicPlayerView`, plus active `GlobalMiniPlayer` & `ExpandedPlayerModal` overlap checks.
8. **Acceptance Criteria:** `0` brand-emerald & `0` `<11px` across `media/*` & `MediaCenterView`; Quran audio controls `≥44px` mobile / `≥40px` desktop; active ayah highlight uses accessible Deep Blue/Steel tint (`≥4.5:1` text); zero overlap between mini-player, bottom dock, and FAB.
9. **Regression Tests:** `npm run lint` (`tsc --noEmit`), `npm run build`, **`tests/quran.test.ts` (`node:test`)**, manual Quran play/pause/seek/offline-download/ayah-sync & video/music playback verification.
10. **Rollback Strategy:** Single PR git revert; media downloads and playback history remain untouched.

#### Phase 6D — Fitness and Nutrition
1. **Scope:** Unify `FitnessView` (`11` workspace files) and `NutritionView`, plus token-align `MuscleAnatomyDiagram` heatmap palette. *(Note: `wellbeing` and `safeMode` are already migrated in Phase 5.)*
2. **Relevant Modules & Views:** `NavSection`: `fitness`, `nutrition` | Files: `FitnessView.tsx` (`193L`), `src/components/fitness/*` (`11` files), `NutritionView.tsx` (`64L`), `src/components/visuals/MuscleAnatomyDiagram.tsx`.
3. **Main Visual Objectives:** Crisp athletic precision without neon gym glow; collapse `10`-tab `Fitness` pill strip to `≤5` primary groups; unify competing sibling active tabs in `NutritionView:35-48`; migrate `108` emerald TW hits & `26px` buttons (`FitnessNutrition`); monochrome Deep Blue / Slate-Teal / Brass / Crimson semantic recovery scale on `MuscleAnatomyDiagram`.
4. **Known Regression Risks:** Breaking active workout timer/rest intervals, SVG muscle region click/hover selection, macro/calorie/hydration math, or chart contrast.
5. **Existing Functionality Untouched:** Workout session logger, timer logic, hydration/calorie calculations, exercise library data, `FitnessCoach` API wiring, SVG muscle map hit regions.
6. **Implementation Boundaries:** Single module-family PR (`fitness+nutrition`). `MuscleAnatomyDiagram` retains bespoke SVG geometry & interactive handlers; only color/focus/label tokens change.
7. **Required Screenshots & Viewports:** Light + Dark at **`320, 390, 768, 1024, 1440px`** for `FitnessOverview` (with `MuscleAnatomyDiagram`), `FitnessWorkoutMode` (active timer), `FitnessLibrary`, `FitnessProgress` (charts), `FitnessHydration`, `NutritionView` (empty + populated).
8. **Acceptance Criteria:** `0` brand-emerald & `0` `<11px` across fitness/nutrition files; `≤5` primary desktop tabs with zero `1440px` clipping; `MuscleAnatomyDiagram` passes non-color-alone legend + contrast; `≥44px` mobile workout buttons.
9. **Regression Tests:** `npm run lint` (`tsc --noEmit`), `npm run build`, `tests/sync.test.ts` (`node:test`), manual workout start/pause/log, muscle-region tap/keyboard selection, and nutrition entry smoke test.
10. **Rollback Strategy:** Single PR git revert; workout/nutrition logs untouched.

#### Phase 6E — AI Coach and AI Workspaces
1. **Scope:** Migrate `CoachView`, `ai/*` components, `SafeRichText`, and `GeminiStatusBadge`; audit visual consistency of cross-module AI sheets (`LibraryAIModal`, `IlmAITeacher`, `ArabicAITeacher` already migrated in 6A–6B).
2. **Relevant Modules & Views:** `NavSection`: `coach` | Files: `CoachView.tsx` (`1,887L`), `src/components/ai/*` (`5` files: `ChatHistoryPanel`, `MarkdownMessage`, `MemoryManager`, `ToolProposalCard`, `useVoiceAssistant.ts` *UI-only if any*), `SafeRichText.tsx` (`195L`), `GeminiStatusBadge.tsx` (`77L`).
3. **Main Visual Objectives:** Calm executive conversational layout; crisp `≤65ch` Markdown prose; remove duplicate `+ Yangi suhbat` green CTAs & conflicting active tab styles; raise `18px` `h1` to `.os-page-title`; eliminate `332` legacy TW & `63` emerald TW hits; restrained Deep Blue streaming cursor (no neon pulse).
4. **Known Regression Risks:** Breaking SSE streaming auto-scroll, `ToolProposalCard` approve/reject wiring, `SafeRichText` XSS sanitization, voice assistant mic state machine, or mobile IME/composer layout.
5. **Existing Functionality Untouched:** `src/lib/aiClient.ts`, `src/lib/aiTools.ts`, SSE backend routes, `SafeRichText` sanitization rules, `MemoryManager` persistence, `useVoiceAssistant.ts` recognition logic.
6. **Implementation Boundaries:** Single module-family PR (`coach`). Never alter prompt logic, tool schemas, auth headers, or HTML sanitization logic.
7. **Required Screenshots & Viewports:** Light + Dark at **`320, 390, 768, 1024, 1440px`** for `CoachView` (empty prompt state + active multi-turn conversation + `ToolProposalCard` + `ChatHistoryPanel` + `MemoryManager` + error state + mobile keyboard-open simulation).
8. **Acceptance Criteria:** `0` brand-emerald & `0` `<11px` across `CoachView` & `ai/*`; `≤1` primary creation CTA; Markdown code/tables/lists legible in both themes; composer clears virtual keyboard & safe-area cleanly.
9. **Regression Tests:** `npm run lint` (`tsc --noEmit`), `npm run build`, `tests/ai-auth.emulator.test.ts` *(if emulator available; otherwise note skipped)*, manual message send/stream/cancel, `ToolProposalCard` confirm/reject, XSS safe-text check.
10. **Rollback Strategy:** Single PR git revert; chat history & AI memories untouched.

#### Phase 6F — Brain, Journal, Decisions, Archive, Timeline, Stats and Reminders
1. **Scope:** Migrate the 7 knowledge, memory, analytics, and reminder modules onto unified `L1` editorial cards, chart palette (`D-16`), `SmartImage`, and `44px` switch/control floors.
2. **Relevant Modules & Views:** `NavSection`: `brain`, `journal`, `decisions`, `archive`, `timeline`, `stats`, `reminders` | Files: `SecondBrainView.tsx` (`606L`), `JournalView.tsx` (`240L`), `DecisionJournalView.tsx` (`314L`), `PersonalArchiveView.tsx` (`353L`), `LifeTimelineView.tsx` (`344L`), `StatsView.tsx` (`346L`), `RemindersView.tsx` (`729L`).
3. **Main Visual Objectives:** Editorial calm whitespace & vertical timeline rails; replace bare `—` placeholder in `StatsView` with calm `EmptyState`; apply `D-16` chart palette (Slate-Teal/Warm Bronze + labels/markers); fix `6` live `10px` labels (`Timeline`) & `2` chart axis labels (`Stats`); replace raw `<img>` (`Archive`/`Timeline`) with `SmartImage`; upgrade `Reminders` `20px` switches & `24–36px` controls to `44px`.
4. **Known Regression Risks:** Breaking note search/tag filtering, image preview modals in `Archive`/`Timeline`, chart tooltip/zero-state division bugs, or reminder scheduling/notification trigger logic.
5. **Existing Functionality Untouched:** Search indexing, journal/decision CRUD, archive uploads/blob handling, stats aggregation math, browser notification/reminder scheduling engine.
6. **Implementation Boundaries:** One cohesive PR batch (or 2 clean PRs: `6F-1 Knowledge/Memory` + `6F-2 Stats/Reminders`). Zero changes to data models or storage adapters.
7. **Required Screenshots & Viewports:** Light + Dark at **`320, 390, 768, 1024, 1440px`** for all 7 modules in **both empty and populated states** (incl. `Stats` multi-series charts & `Timeline` media items).
8. **Acceptance Criteria:** `0` brand-emerald & `0` `<11px` across all 7 files; `0` raw `<img>` tags; `Reminders` switch rows measure `≥44px`; `Stats` charts never rely on color alone.
9. **Regression Tests:** `npm run lint` (`tsc --noEmit`), `npm run build`, `tests/sync.test.ts` (`node:test`), manual note/journal/decision/reminder CRUD + `Archive` image load check.
10. **Rollback Strategy:** Isolated PR git revert; stored notes/archives/reminders untouched.

#### Phase 6G — Account and Settings
1. **Scope:** Final polish on `AccountView` (preserving its high `Glass*` adoption), migrate remaining legacy controls in `SettingsView`, and token-align `AppLockGate`.
2. **Relevant Modules & Views:** `NavSection`: `account`, `settings` | Files: `AccountView.tsx` (`1,795L`), `SettingsView.tsx` (`498L`), `AppLockGate.tsx` (`86L`).
3. **Main Visual Objectives:** Authoritative grouped preference rows (`L1` hairline-divided); standardize `AccountView` `20px` `h1` to `.os-page-title`; remove remaining `7` emerald TW hits & emerald Google CTA framing; migrate `SettingsView` `11` raw inputs & `47` legacy TW classes; crisp `AppLockGate` Graphite/Deep Blue keypad & PIN screen.
4. **Known Regression Risks:** Accidentally breaking Google Sign-In/Sign-Out, Cloud Sync conflict sheet, account migration flow, language/theme toggles, or `AppLockGate` PIN unlock flow.
5. **Existing Functionality Untouched:** `src/lib/authService.ts`, `src/lib/syncEngine.ts`, Firestore security rules, export/import backup JSON handlers, `AppLockGate` PIN hashing/storage logic.
6. **Implementation Boundaries:** Single module-family PR (`account+settings`). Test signed-in states against staging/emulator or mocked read-only UI state — **never mutate production user data**.
7. **Required Screenshots & Viewports:** Light + Dark at **`320, 390, 768, 1024, 1440px`** for `AccountView` (signed-out + signed-in sync states + dialogs), `SettingsView` (theme/lang/data/security rows), and `AppLockGate` (locked + error states).
8. **Acceptance Criteria:** `0` brand-emerald & `0` `<11px` across all 3 files; `SettingsView` inputs use `Glass*` controls with explicit labels; theme toggle switches synchronized with zero sidebar/canvas lag; `AppLockGate` buttons `≥44×44px`.
9. **Regression Tests:** `npm run lint` (`tsc --noEmit`), `npm run build`, `tests/sync.test.ts` (`node:test`), `tests/firestore.rules.test.ts` *(verify only if emulator available)*, manual theme/language switch + export/backup dialog + `AppLockGate` unlock smoke check.
10. **Rollback Strategy:** Single PR git revert; Auth, Firestore, and Settings persistence completely untouched.

---

## 15. Phase-by-Phase Acceptance Criteria

Every phase exits **only** when all measurable gates pass:

- **Phase 1 Exit:** `0` brand-emerald hex/tokens in `src/index.css` & `index.html`; `color-scheme: light/dark` confirmed via `getComputedStyle`; `L1` `.glass-card` reports `backdropFilter: "none"` in Chromium; 4 candidate unused CSS classes (`.glass-panel`, `.ilm-hero-ambient`, `.mb-safe`, `.pt-safe`) re-verified for zero dynamic/template refs before pruning; read-only scanner (§13.4) committed with baseline snapshot; automated contrast check passes every token pair in §4.3 (`≥4.5:1` text, `≥3.0:1` UI); `npm run lint` (**TypeScript `tsc --noEmit`**) & `npm run build` green; `tests/sync.test.ts` (`node:test`) green.
- **Phase 2 Exit:** All 25 shared components conform to §8–§8.1; `GlassNavigationBar` computes `fontSize >= 11px`; `GlassProgressRing` `tone="onDark"` renders `#93ADCF`; `GlassToast` uses `--lg-danger`/`--lg-success`/`--lg-warning` (no `red-500`); `GlassTooltip` binds `aria-describedby`; `GlassIconButton`/`GlassCheckbox`/`GlassSwitch` pass house-rule target bounds (`≥40px` desktop / `≥44px` mobile); `0` emerald literals in `src/components/glass/` & `src/components/visuals/`; `@deprecated` JSDoc added on `ui.tsx` legacy class helpers.
- **Phase 3 Exit:** `0` console/page errors across `320, 360, 390, 430, 768, 1024, 1280, 1440px`; `72px` tablet Icon Rail verified at `768–1023px` for content width, readability, a11y, landscape mode, and header alignment (or justified fallback documented); `0` context-aware FAB overlaps with CTAs, bottom nav, mini-player, expanded player, keyboard, or safe areas (`CR-09`); `GlobalSearchModal` shows zero clipped chips at `1440px`; Dark sidebar active text computes `#D5E0EE` (`10.26:1`); **live keyboard Tab traversal** confirms `2.4.11 Focus Not Obscured`; theme toggle shows no mid-frame sidebar/canvas color split.
- **Phase 4 Exit:** Dashboard & Planner pass side-by-side Light + Dark visual review at `320, 390, 768, 1024, 1440px` in **both empty and populated states**; Planner New Task sheet uses `GlassInput`/`GlassDropdown`/`GlassCheckbox` with visible native date/time icons in Dark Mode; `0` clipped chips at `1024px`.
- **Phase 5 Exit:** Read-only scanner shows `0` brand-emerald & `0` `<11px` violations across all 12 targeted modules; `QazaTrackerView` has `≤1` primary Deep Blue CTA; `SafeModeView` & `RemindersView` switches measure `≥44px` tall rows; `FinanceView` `390px` tabs remain cleanly accessible; populated states verified in Chromium.
- **Phase 6A–6G Exit:** Each subphase exits individually per §14.2. Combined Phase 6 exit requires: scanner reports **`0` `BRAND_EMERALD_VIOLATION` hits** (excluding verified `SEMANTIC_SUCCESS_ALLOWED` & `DOMAIN_USER_DATA_ALLOWED`), **`0` unapproved bright/Electric Blue brand hits** (§13.4), **`0` text `<11px`**, **`0` unmigrated `text-emerald-100`**, `LearningView` acts as clean launcher hub (`CR-10`), `Arabic`/`Fitness`/`Ilm` top tabs show zero desktop clipping at `1440px`, and `QuranPlayerView` / `EbookReaderModal` / `CoachView` interactive states pass live review.
- **Phase 7 Exit (Final-User Release Gate):** Reproducible re-audit (§16.5) passes **Weighted ≥ `90 / 100` AND Unweighted ≥ `90 / 100`** with **no scoring unit (Shell, More Hub, or any of the 32 modules) below `80 / 100`** and **`0` `NOT ASSESSED` dimensions**; PWA icon refresh (`CR-11`) matches Graphite/Deep Blue identity and preserves manifest/sizes/maskable/install behavior + **verified SW update lifecycle, cache revisioning, standalone launch, and stale-asset prevention**; deprecated `ui.tsx` helpers removed only after confirmed `0` refs; `tsc --noEmit`, `npm run build`, `tests/sync.test.ts`, `tests/quran.test.ts` green; Android-first real-device verification matrix (§16.3) completed and signed off. **Do not release to final users before this gate passes.**

---

## 16. Verification Strategy

*Verification strictly distinguishes **Automated Checks**, **Manual Visual Review**, and **Real-Device Verification**. No new npm packages are added by this Blueprint; any proposed external tool requiring installation is explicitly marked **`REQUIRES SEPARATE APPROVAL`**.*

### 16.1 Automated Checks (Verified Existing Scripts & Tests)
- **TypeScript Validation (NOT ESLint):** `npm run lint` runs **`tsc --noEmit`** (`package.json:12`). No JS/TS ESLint config is present (`@firebase/eslint-plugin-security-rules` in `devDependencies` applies only to Firestore rules). Run at every phase gate.
- **Production Build:** `npm run build` (`vite build && esbuild server.ts --bundle --platform=node --format=esm --packages=external --outfile=dist/server.mjs`, `package.json:8`) — verifies Vite Tailwind v4 CSS compilation and Express bundle.
- **Unit & Domain Regression Tests (Node built-in `node:test` — note NO `npm test` script exists in `package.json`):**
  - `tests/sync.test.ts` (cloud sync engine, conflict resolution, offline queue) — invoke via `npx tsx --test tests/sync.test.ts` *(verify runner flag before CI wiring)*.
  - `tests/quran.test.ts` (Quran audio/proxy/client integrity) — invoke via `npx tsx --test tests/quran.test.ts`.
  - `tests/firestore.rules.test.ts`, `tests/emulator.integration.test.ts`, `tests/ai-auth.emulator.test.ts` *(run only when Firebase emulator is available or backend/rules are touched — design phases must not modify them)*.
- **Read-Only Design-Debt Scanner (§13.4):** Proposed Node built-in script added in Phase 1 (zero new dependencies). Tracks 4 color buckets + `UNKNOWN_OR_SUSPICIOUS`, syntax kinds, legacy component classes, and token contrast math.
- **Optional External Tools (`NOT INSTALLED — REQUIRES SEPARATE APPROVAL`):** `playwright` / `@axe-core/playwright` / `lighthouse` / pixel-diff libraries (`pixelmatch`, `resemblejs`) are **not** in `package.json`. Do not install without explicit approval.

### 16.2 Desktop & Headless Browser Verification (Manual Visual Review + DOM Probes)
- **Viewport Matrix:** Light + Dark Mode across **`320×640`, `360×800`, `390×844`, `430×932`, `768×1024`, `1024×768`, `1280×800`, `1440×900`**.
- **Required States:** Both **empty AND seeded populated datasets**, active `GlobalMiniPlayer` & `ExpandedPlayerModal`, `QuranPlayerView` playback + transcript, `EbookReaderModal` EPUB/PDF canvas, `AccountView` signed-in profile/sync sheets (staging/emulator only — never production mutations), `CoachView` active stream, native date/time pickers in Dark Mode, `prefers-reduced-motion: reduce`, `prefers-reduced-transparency: reduce`, **real Uzbek / English / Arabic copy**, and live keyboard `Tab` traversal checking `2.4.11 Focus Not Obscured`.
- **DOM Assertions:** `consoleErrors === 0`, `pageErrors === 0`, `scrollWidth <= innerWidth`, `L1` card `backdropFilter === 'none'`, zero broken `<img>`, zero `fontSize < 11px`, computed actual-fg/bg AA contrast probes on CTAs/nav/muted labels/inputs (respecting disabled exemptions).

### 16.3 Android-First Real-Device Verification Matrix
*Separate every runtime environment explicitly — **never claim Android-native or Capacitor compatibility unless that runtime is actually installed and tested** (`package.json` does **not** currently install `@capacitor/*` packages, even though `capacitor.config.json` and `android-integration/` exist in the repo).*

| Environment | Status | Required Checks |
|---|---|---|
| **A. Desktop Browser** (Chrome/Edge/Firefox latest) | Primary dev check | `1024–1440px` layouts, hover/focus-visible states, keyboard Tab/`Escape` stack, `200%` zoom, scrollbars, mouse wheel & trackpad scrolling, Light/Dark persistence |
| **B. Android Chrome** (physical device, `360–430px`) | **Mandatory Phase 3, 4, 6C, 7** | Safe-area insets (`env(safe-area-inset-top/bottom)`), **virtual keyboard (IME) resizing** (Planner sheet, Coach composer, Quick Capture), bottom navigation, context-aware FAB clearance, mini-player & expanded-player gestures, native `<input type="date|time|month">` & `<select>` dark/light appearance, momentum scrolling & touch targets (`44px`), landscape rotation, `prefers-reduced-motion`, theme persistence across reload |
| **C. PWA Standalone Mode** (installed from Android Chrome) | **Mandatory Phase 3 & Phase 7** | *(Verified config: `vite-plugin-pwa ^2.0.0`, `registerType: 'autoUpdate'`, Workbox `globPatterns` precache, `CacheFirst` for Google Fonts, `NetworkOnly` for `/api/`, `devOptions.enabled: true` in `vite.config.ts:13-92`.)* Check standalone display chrome & status bar `theme-color` (`#F3F4F6` / `#171A20`), icon/maskable appearance (`CR-11`), splash screen, install prompt, **service-worker update lifecycle (`autoUpdate` activation without broken mid-session state)**, **cache revisioning & stale asset prevention** (confirm old emerald CSS/icons/Google Fonts do not persist across deployments — `REQUIRES VERIFICATION` in real installed build), offline app-shell boot & offline banner appearance, and theme persistence across cold restarts |
| **D. Native / WebView / Capacitor** (`capacitor.config.json` / `android-integration/`) | **`REQUIRES VERIFICATION` (only if native build active)** | Do **not** claim compatibility without running a real Android Studio/Capacitor WebView build. When active, verify WebView safe-area insets, hardware back button vs. `useDialogA11y` stack, keyboard resize mode, native picker rendering, and offline storage persistence |

### 16.4 Visual Regression & Performance Governance
- **Before / After Capture Protocol:** Freeze a baseline screenshot set (Phase 0/reference from `docs/design-gap-evidence/` where matched, supplemented with fresh populated captures) using **identical viewport dimensions, DPI (`deviceScaleFactor: 2` or fixed `1`), locale (`uz`), scroll position, and deterministic seeded state**.
- **Required Coverage Per PR:** Modified module(s) in **Light + Dark**, **Empty + Populated**, at representative mobile (`390×844`), tablet (`768×1024`), and desktop (`1440×900`) viewports, plus `320×640` whenever labels/targets/navigation change.
- **Shared-Component & Cross-Module CSS Regression Checks:** Any PR touching `src/index.css`, `src/components/glass/*`, `src/components/ui.tsx`, or `src/components/visuals/*` must re-capture **canary screens** from different generations: `Dashboard` (hero+Bento), `Planner` (forms+sheet), `Account` (high `Glass*` usage), `Finance` (tabular ledger), and `Arabic` (RTL + tabs).
- **Screenshot Comparison Procedure:** Automated pixel-diff comparison (*optional external tool — `REQUIRES SEPARATE APPROVAL`*) flags layout/color deltas; **manual human visual review** inspects quiet-luxury balance, typography optical alignment, scrim weight, border crispness, and unintended cross-module bleed.
- **Android Performance & Stability Governance:**
  - **Glass Blur Budget:** Enforce `0` blurred `L1` cards; verify smooth `60fps`-feel scrolling on mid-tier Android Chrome with only `L2`/`L3` translucent chrome blurred (check frame drops in DevTools Performance trace).
  - **Animation Performance:** Transitions limited to `transform` and `opacity` (`≤240ms`, damped ease); zero continuous decorative infinite animations outside active loading spinners / streaming cursors.
  - **Layout Shift (CLS) & Overflow:** Match `GlassSkeleton` dimensions to real cards; reserve `SmartImage` aspect ratios; assert zero horizontal overflow (`scrollWidth <= innerWidth`) and monitor CLS/LCP/INP during manual Chrome DevTools/Android profiling (target CLS `<0.1`).

### 16.5 Reproducible Audit Scoring Methodology (`0–100`)

**Baseline Compatibility & Honest Limitation (`CR-12`):**
- Official historical baseline remains **`49 / 100`** (`docs/DESIGN_GAP_ASSESSMENT.md` §12).
- **Verified Limitation:** Re-summing all 34 rows of `docs/DESIGN_GAP_ASSESSMENT.md` §12 yields an **unweighted mean of `53.76 / 100`** (`53.19 / 100` for the 32 modules alone; printed category means `6.6, 9.4, 9.4, 7.0, 9.0, 7.0, 5.4` sum to `53.8`), because the original audit applied an **undocumented** downward weighting for global identity, AA contrast failures, and mega-module debt. **That historical formula cannot be reconstructed exactly from §12 alone.** Therefore, all future re-audits **must report BOTH metrics side-by-side**: (1) **Unweighted Mean `/100`** (directly comparable to `53.76`) and (2) **Reproducible Weighted Product Score `/100`** defined below.

#### Category Weights (10 Dimensions — Total = `100` Points per Module)
*Grouped explicitly to preserve comparability with the 7 original audit columns:*

| Original Audit Column (Max) | Refined Scoring Dimension | Weight | Key Evidence Required |
|---|---|---:|---|
| Visual Identity (`20`) | **1. Color & Contrast** *(palette discipline, AA text/UI contrast, zero brand emerald/electric blue)* | **12** | Scanner output + computed fg/bg ratio table (`L0–L3`) |
| Visual Identity (`20`) | **2. Visual Consistency & Restraint** *(material L0–L3 discipline, no blur soup/glows/pill soup)* | **8** | Screenshots (L+D) + `L1` `backdropFilter: none` probe |
| Typography & Hierarchy (`15`) | **3. Typography** *(Inter scale, `≥11px` floor, weights, `tabular-nums`, UZ/AR rendering)* | **8** | Computed font probe + UZ/EN/AR screenshots |
| Layout & Spacing (`15`) | **4. Visual Hierarchy** *(single `<h1>`, max 1 primary CTA, clear scan order, whitespace)* | **12** | Annotated desktop + mobile screenshots (empty + populated) |
| Component Consistency (`15`) | **5. Component Consistency** *(`Glass*` adoption, unified borders/radii/states, zero raw mismatched controls)* | **12** | Scanner class counts + interactive state captures |
| Interaction & Usability (`15`) | **6. Interaction Quality** *(hover/active/loading/empty/error states, damped motion, FAB/tab clarity)* | **8** | Interactive test log + 4-state screenshots |
| Interaction & Usability (`15`) | **7. Module-Specific UX Quality** *(workflow clarity, IA depth, preserved specialized interactions)* | **8** | Module workflow smoke-test checklist |
| Responsive Quality (`10`) | **8. Responsive Behavior** *(clean `320–1440px`, `72px` rail, zero overflow/clipping, safe-area)* | **10** | 5+ viewport screenshots + Android check |
| Accessibility (`10`) | **9. Accessibility (WCAG 2.2 AA)** *(focus visible, `2.4.11` live Tab, target bounds, names, RTL)* | **12** | Keyboard traversal log + target-size audit + markup check |
| Cross-Cutting *(new explicit parity)* | **10. Light / Dark Parity** *(independent craft, `color-scheme` native pickers, CTA rim, synced switch)* | **10** | Side-by-side Light + Dark screenshots + native picker capture |
| **TOTAL** | | **`100`** | |

#### Module Weights & Complete 32-Module Name-to-Tier Mapping (Product Weighted Score)
*All 34 scored units (`Shell` + `More Hub` + all `32` `NavSection` IDs verified in `src/lib/navigation.ts`) sum strictly to **`1.00`**:*

| Tier / Unit | Exact `NavSection` IDs / Scope | Unit Count | Weight per Unit | Tier Subtotal |
|---|---|---:|---:|---:|
| **Global Shell & Navigation** | `App.tsx`, sidebar/`72px` rail, dock, header, `GlobalSearchModal`, `GlobalMiniPlayer`, `ExpandedPlayerModal`, `QuickCapture` FAB | 1 | `0.100` | **`0.10`** |
| **More Hub** | `App.tsx` `more` hub view (`NAV_GROUPS` grid) | 1 | `0.020` | **`0.02`** |
| **Tier 1 — Daily Core** | `dashboard`, `tasks`, `habits`, `focus`, `review` | 5 | `0.040` | **`0.20`** |
| **Tier 2 — Mega & High-Frequency** | `learning`, `ilmAcademy`, `englishAcademy`, `arabicAcademy`, `reading`, `media`, `fitness`, `nutrition`, `finance`, `coach`, `account` | 11 | `0.040` | **`0.44`** |
| **Tier 3 — Secondary Modules** | `qaza`, `safeMode`, `wellbeing`, `goals`, `projects`, `skills`, `timeAudit`, `antiProcrastination`, `brain`, `journal`, `decisions`, `archive`, `timeline`, `stats`, `reminders`, `settings` | 16 | `0.015` | **`0.24`** |
| **TOTAL** | **`Shell (1) + More Hub (1) + 32 Modules`** | **34** | — | **`1.00`** |

#### Reproducible `0 / 25 / 50 / 75 / 100` Evidence Rubric (All 10 Dimensions)
*For each dimension $d \in \{1..10\}$, select the exact multiplier $m_{i,d} \in \{0, 0.25, 0.50, 0.75, 1.00\}$ supported by archived evidence. Dimension points = $\text{weight}_d \times m_{i,d}$.*

| # | Dimension (Weight) | `0` (Critical Fail) | `25` (Major Gaps) | `50` (Partial) | `75` (Minor Issues) | `100` (Full Verified) |
|---|---|---|---|---|---|---|
| 1 | **Color & Contrast (`12`)** | Systemic brand emerald / Electric Blue or primary-CTA AA fail (`<4.5:1`) | Multiple AA text/UI contrast fails or unmigrated brand hues | Core palette migrated; isolated contrast or bright-blue gaps | `0` AA fails; only non-critical cosmetic/secondary tint polish left | `0` `BRAND_EMERALD_VIOLATION`, `0` unapproved bright blue, verified AA across all 4 layers (§4.3) |
| 2 | **Visual Consistency & Restraint (`8`)** | Widespread `L1` blur soup, neon glows, heavy pill soup | Several blurred `L1` cards or competing visual generations | `L1` blur removed; minor leftover borders/glows/pills | Clean `L0–L3` discipline; 1–2 minor polish tweaks | Zero `L1` blur, max 1 bordered elevation, quiet luxury parity confirmed in L+D screenshots |
| 3 | **Typography (`8`)** | Widespread `<11px` text, broken Arabic RTL, or wrong font | Multiple `<11px` hits or broken hierarchy/weights | Floor mostly met; minor tracking/case/`tabular-nums` drift | Single minor caption/spacing tweak; clean UZ/EN/AR rendering | `Inter` scale, `0` `<11px`, sentence-case eyebrows, `tabular-nums`, verified UZ (`oʻ`/`gʻ`/`ʼ`) & `Amiri` RTL |
| 4 | **Visual Hierarchy (`12`)** | Missing/multiple `<h1>`, 3+ competing primary CTAs, cluttered scan order | Weak title scale or 2+ competing primary CTAs | Single `<h1>` present; crowding or unclear section order | Clear scan path; minor spacing/alignment refinement | Single `<h1>`, `≤1` primary CTA, calm whitespace verified empty + populated |
| 5 | **Component Consistency (`12`)** | Predominantly raw unstyled controls conflicting with system | `<50%` migrated to `Glass*` / mismatched sibling control styles | Major flows use `Glass*`; isolated legacy controls/styles remain | Near-complete `Glass*` adoption; 1–2 minor state/radius mismatches | Unified `Glass*` contract (§8–§8.1), cohesive tokens/radii/states (or justified specialized control) |
| 6 | **Interaction Quality (`8`)** | Broken state feedback, missing error/empty states, jerky motion | Several missing loading/empty/error states or overlapping FAB | Core states work; minor motion/feedback inconsistency | All 4 states present; slight easing or transition polish left | Complete Loading/Empty/Error/Populated, damped `≤240ms` motion, zero FAB/control collisions |
| 7 | **Module-Specific UX (`8`)** | Core workflow broken or specialized interaction degraded | Major IA friction (e.g., 4 stacked tab bars) or clipped workflows | Functional core with remaining IA crowding or discoverability issues | Smooth workflows; minor microcopy/label polish | Verified intact domain behavior, clear IA (`CR-10`), single label contract (`D-12`) |
| 8 | **Responsive Behavior (`10`)** | Horizontal overflow or unusable layout at `320–1440px` | Clipped essential tabs/controls at multiple widths or broken `768px` layout | Zero doc overflow; minor chip/tab clipping or narrow table | All 8 viewports usable; minor spacing polish on 1 breakpoint | Clean `320–1440px` (incl. `768px` rail & `1024px` landscape), edge masks, safe-area clearance |
| 9 | **Accessibility — WCAG 2.2 AA (`12`)** | Trap, missing labels, obscured focus (`2.4.11`), or drag-only blocker (`2.5.7`) | Multiple WCAG 2.2 AA fails (or unfixed keyboard/ARIA gaps) | Legal AA met with remaining house-rule target-size fails (`<40/44px`) | Legal AA verified + minor label/tooltip polish | Full AA verified (`1.4.3`, `1.4.11`, `2.4.7`, `2.4.11`, `2.5.7`, `2.5.8`), live Tab + RTL + house-rule targets |
| 10 | **Light / Dark Parity (`10`)** | Broken dark theme, invisible native pickers, inverted colors, or no CTA rim | One theme clearly inferior (contrast/surface/lag split) | Both usable; minor scrim, border, or switch-sync discrepancy | Strong parity; 1 minor optical tweak on chart/scrim | Equal craft in L+D, `color-scheme` pickers verified, synced switch, verified hero scrims |

#### Formulas, Critical-Gate Cap & Missing-Evidence Policy
- **Unit Raw Score (`R_i`):** $R_i = \sum_{d=1}^{10} \text{weight}_d \times m_{i,d} \in [0, 100]$.
- **Critical-Gate Rule (Applies Equally to `Global Shell`, `More Hub`, and All `32` Modules):**
  - Trigger conditions: (a) unfixed WCAG `1.4.3` normal-text fail on primary interactive controls, (b) `BRAND_EMERALD_VIOLATION > 0`, (c) broken core workflow/regression, or (d) any critical `2.4.11` / `2.5.7` AA blocker.
  - **Capped Unit Score (`M_i`):** $M_i = \min(R_i, 79)$ whenever any trigger condition holds; otherwise $M_i = R_i$. *(Prevents any unit failing a critical gate from clearing the `80 / 100` unit floor — applies to **Global Shell** and **More Hub** identically to regular modules.)*
- **Unweighted Mean (Post-Cap, All 34 Units):**
  $$\text{Unweighted Mean} = \frac{1}{34} \sum_{i=1}^{34} M_i$$
  *(Report alongside pre-cap mean when useful for transparency; comparable directly to historical **`53.76 / 100`** reconstruction.)*
- **Weighted Product Score (Post-Cap, All 34 Units):**
  $$\text{Weighted Product Score} = \sum_{i=1}^{34} w_i \cdot M_i \quad \left(\sum_{i=1}^{34} w_i = 1.00\right)$$
- **Missing Dimension vs. Entirely Unassessed Scoring Unit:**
  - **Single Missing Dimension (`NOT ASSESSED`):** Score that dimension **`0` points** (`m_{i,d} = 0`), keep the unit in the `/34` denominator, flag the unit as **`INCOMPLETE`**, and **block Phase 7 exit** until evidence is attached. Never assume passing or carry forward a stale score.
  - **Entirely Unassessed Scoring Unit (all 10 dimensions `NOT ASSESSED`):** Score **`M_i = 0`**, keep the unit inside the **`/34` denominator and `1.00` weight sum** (never silently drop an unassessed unit to inflate averages!), mark the unit **`UNASSESSED`**, and **block Phase 7 exit**.
- **Final Target (Phase 7 Exit & Release Gate):** **Weighted Product Score ≥ `90 / 100`**, **Unweighted Mean ≥ `90 / 100`**, **every single one of the 34 units ≥ `80 / 100`**, **`0` critical-gate caps triggered**, and **`0` `NOT ASSESSED` dimensions**.

---

## 17. Risk Register

| Risk ID | Risk Description | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| **R-01** | **Intermediate Dual-Identity Clash:** Updating `src/index.css` in Phase 1 turns shell Deep Blue while unmigrated mega-modules remain bright Emerald during Phases 2–5. | High | Medium | Keep Phases 1–4 tightly sequenced in preview/staging branches; **do not release to final users until Phase 7 acceptance gates pass**. |
| **R-02** | **Accidental Regression in Mega-Modules (`~50k` lines):** Refactoring markup in `QuranPlayerView` (1,913L), `Ilm*`, `Arabic*`, `Fitness*`, `EbookReaderModal` (1,080L), or `AccountView` (1,795L) breaks state handlers, audio sync, or Firestore persistence. | Medium | High | Split Phase 6 into **6A–6G** with one module family per PR; keep hooks/services untouched; run `tsc --noEmit`, `npm run build`, `sync.test.ts` / `quran.test.ts`, and manual smoke checks per subphase. |
| **R-03** | **Dark Mode `#263D60` CTA Blends Into `#171A20` / `#1F242C`:** Surface contrast is only `1.59:1` (`1.42:1` on card), and `rgba(126,155,194,0.50)` composites to `2.48:1` / `2.42:1` (`padding-box`) or `2.90:1` vs `#1F242C` (`border-box`). | High *(if unverified)* | High | Mandate sculpted steel border + top highlight in `html.dark`; verify rendered `border-box` contrast in Chromium (§4.3). Raise border alpha to **`≥0.65–0.70`** (or solid `#7E9BC2` on focus/active) if `1.4.11` boundary contrast on Dark cards fails. |
| **R-04** | **Uzbek Text Wrapping / Overflow on Larger Targets (`44px`) & `11px` Floor:** Raising `10px` → `11px` and `36px` → `40–44px` triggers wrapping/clipping at `320px`. | High | Medium | Test `320px` Uzbek (`lang="uz"`) explicitly at every phase gate; allow concise mobile tab labels and fluid wrapping rather than fixed widths; use transparent hit-area padding where visible icons stay compact. |
| **R-05** | **Color-Only Semantics Lost During Bulk Tailwind Removal:** Blindly replacing `emerald-*` / `green-*` / `red-*` strips meaningful positive financial deltas, completed indicators, or error alerts. | Medium | High | Use read-only scanner (§13.4) + 4-bucket triage (§13.2); **never** run blind global regex swaps on functional status or domain-color files. |
| **R-06** | **Native `<select>` & Date Picker Inconsistency Across Android WebView / iOS / Desktop:** Even with `color-scheme: dark`, some older Android WebViews ignore `<option>` styling. | Medium | Low–Medium | Set `color-scheme` + solid `<option>` backgrounds first; verify on physical Android Chrome (§16.3); evaluate custom `GlassListbox` only where native pickers fail testing. |
| **R-07** | **PWA Service Worker Serving Stale CSS / Icons:** Installed PWAs using `vite-plugin-pwa` `autoUpdate` / Workbox precache & `CacheFirst` fonts may retain old emerald assets across deploys. | Medium | Medium | Verify `vite-plugin-pwa` manifest, cache revisioning, and `autoUpdate` activation lifecycle in Phase 7 on real installed Android standalone PWA (§16.3); check `public/icon.svg` + PNG replacements clear old caches cleanly. |
| **R-08** | **Scope Creep Into Backend / AI / Schema Changes:** Redesigning UI tempts refactoring Firestore structures, Express routes, or Gemini prompt logic. | Medium | High | Enforce Out-of-Scope boundary (§18) strictly in every PR review. |
| **R-09** | **Tablet `72px` Icon Rail Narrows `768px` Portrait Content:** `696px` raw minus `sm:px-6` (`48px`) leaves **`648px` usable content width** (`150px` per col in 4-col grid), which could cramp dense ledgers or tables. | Medium | Medium | Explicitly test `768×1024` portrait (`648px` usable) and `1024×768` landscape (`704px` usable w/ `w-64`) in Phase 3 (§10); collapse dense internal grids cleanly or document a justified alternative (`max-w-xl` bottom dock) if unusably narrow. |
| **R-10** | **Non-Comparable Audit Re-Scoring:** Comparing a new unweighted score directly against historical `49 / 100` creates misleading `+4–5` point artificial gains. | Medium | Medium | Publish both Unweighted Mean (vs. `53.76`) and Reproducible Weighted Score (§16.5), include all 34 units in `/34`, and never drop unassessed units or claim the historical weighting formula was recovered. |
| **R-11** | **Unverified Capacitor / Native Runtime Assumptions:** `capacitor.config.json` & `android-integration/` exist, yet `@capacitor/*` is absent from `package.json`. Assuming native testing happened creates false confidence. | Low–Medium | Medium | Track Desktop, Android Chrome, PWA standalone, and Native/WebView separately (§16.3); mark Native/WebView `REQUIRES VERIFICATION` unless built and tested on a real native runtime. |
| **R-12** | **Scanner False Positives & False Negatives:** Static regex scans can misclassify comments/semantic tokens (false positives) or miss dynamic Tailwind template strings, `oklch()`/`color-mix()`, runtime inline SVG fills, and raster PNG icons (false negatives). | High | Medium | Separate syntax kinds & route ambiguous matches to `UNKNOWN_OR_SUSPICIOUS` (§13.4); require manual human review of every flagged hit; inspect `public/pwa-*.png` manually; pair scanner exit checks with live Light + Dark Chromium DOM probes (§16.2). |
| **R-13** | **Shared Component API Regressions Affecting Dependent Modules:** Upgrading `GlassButton`, `GlassIconButton`, `GlassInput`, `GlassCheckbox`, `GlassSwitch`, or `ui.tsx` bridge props/heights/hit-boxes in Phase 2 can silently shift layouts, break callbacks, or clip headers across dozens of downstream views (`301` `<Card>` usages alone). | Medium | High | Preserve backwards-compatible prop signatures inside `ui.tsx` through Phase 6G (§8.1); capture canary screens (`Dashboard`, `Planner`, `Account`, `Finance`, `Arabic`) on every shared-primitive PR (§16.4); run `npm run lint` (`tsc --noEmit`), `npm run build`, and unit tests before merging; keep Phase 2 PRs revertible. |

---

## 18. Explicit Out-of-Scope List

The following are **explicitly excluded** from this Blueprint and from the upcoming Design System implementation unless separately approved:
1. **No Modifications During Planning / Refinement:** Zero edits to `src/**`, `index.html`, `package.json`, `package-lock.json`, `public/**`, `tests/**`, `server.ts`, `firebase*`, `firestore.rules`, visual prototypes, or existing design/audit docs during planning/refinement turns. *(Does **not** prohibit explicitly approved future Phase 7 asset changes such as the `CR-11` Graphite/Deep Blue PWA icon refresh.)*
2. **Backend & API Logic:** No changes to Express endpoints (`server.ts`, `server/*`), Gemini AI client/tools (`src/lib/aiClient.ts`, `src/lib/aiTools.ts`), or Quran audio proxy logic (`src/lib/quranClient.ts`).
3. **Database, Auth & Sync:** No changes to Cloud Firestore schema, security rules (`firestore.rules`), indexes (`firestore.indexes.json`), `firebase-applet-config.json`, `src/lib/authService.ts`, or `src/lib/syncEngine.ts`.
4. **Business Logic & Feature Additions:** No new product features, AI chatbots, gamification systems, analytics telemetry, or removal of existing working capabilities.
5. **Dependencies & Frameworks:** No new UI component libraries (e.g., no shadcn/ui, MUI, Chakra, or Radix migration), no Tailwind v4 downgrade, no CSS-in-JS introduction, no font package additions beyond existing Google Fonts link, and no new test/scanner/diff packages installed without separate explicit approval.
6. **Desktop/Native Build Changes:** No Capacitor plugin installations or `android-integration/` native code changes (only CSS safe-area compatibility verification when native runtime is active).
7. **Content Translation Rewrites:** No full rewrite of Uzbek/English curriculum datasets inside `Ilm`, `English`, `Arabic`, or `Reading` (only fixing obvious label drift and apostrophe consistency across shell navigation).
8. **Deleting Historical Audit/Prototype Evidence:** Existing `docs/MODERN_EXECUTIVE_LUXURY_DESIGN_SPEC.md`, `docs/DESIGN_GAP_ASSESSMENT.md`, `docs/design-gap-evidence/**`, and `docs/visual-prototype/**` remain untouched historical records.

---

## Formalized Design Decisions Record & Remaining Verification Items

### Formally Resolved Decisions (Revision 2.1 — No Longer Open Blockers)
1. **`CR-04` — Primary Typography:** **Resolved.** Keep **`Inter`** for Phases 1–2 and initial implementation phases (`Manrope` rejected). `Plus Jakarta Sans` is not loaded in `index.html` and is eligible only after a controlled 6-point comparison (§5.1, testable via CDN without adding an npm dependency).
2. **`CR-08` — Tablet (`768–1023px`) Navigation Shell:** **Resolved.** Adopt a **`72px` vertical Icon Rail**, subject to live Phase 3 verification of **usable content width** (`648px` at `768×1024` after `sm:px-6` padding), readability, accessibility, landscape behavior (`1024×768`), and header interaction (document justified fallback only if unusably narrow).
3. **`CR-09` — Quick Capture FAB Placement:** **Resolved.** Adopt a **context-aware FAB** — hidden on screens already exposing an equivalent primary creation CTA; Quick Capture preserved; zero overlap with bottom nav, mini-player, expanded player, keyboard, or safe areas; one dominant creation CTA per screen.
4. **`CR-10` — Learning Architecture:** **Resolved.** **`LearningView` becomes the overview and launcher hub** for `Ilm Academy`, `English Academy`, and `Arabic Academy`, preserving all existing `NavSection` IDs, deep links, learning progress, and module functionality (no merging/deletion).
5. **`CR-11` — PWA Icon Assets:** **Resolved.** Include Graphite (`#171A20`) + Deep Blue (`#263D60`) PWA icon refresh in **Phase 7**, only after final identity verification, preserving manifest compatibility, icon sizes, maskable support, and install/update behavior. *(Planning-stage `public/**` freeze does not block this approved Phase 7 update.)*
6. **§4.4 — Chart Secondary Series Palette:** **Resolved.** Approve restrained muted **Slate-Teal** (`#3A646D`/`#6D939B`) & **Warm Bronze** (`#7E5D28`/`#C4A36C`) alongside Deep Blue and neutral slate tones; never primary brand colors; never color-alone encoding; preserve semantic warning/danger/success meanings.

### Remaining Items Requiring Future Runtime Verification or Separate Approval (Non-Blocking for Phase 1)
- **Dark Mode Deep Blue CTA Border (`§4.3` — `REQUIRES VERIFICATION` in Phase 1/2 Chromium):** Verify rendered `border-box` contrast of `rgba(126,155,194,0.50)` against `#171A20` and `#1F242C`; adjust alpha to `≥0.65–0.70` if `1.4.11` boundary contrast is required.
- **Historical `DESIGN_GAP_ASSESSMENT.md` §10 Media Count `28` (`§13.1` — `REQUIRES VERIFICATION`):** Original script's exact hex allowlist was not archived; live scan confirms `17` strict emerald HEX, `32` emerald+mint-bg HEX, and `82` total HEX across `MediaCenterView.tsx` + `src/components/media/*`.
- **Live `768px` Rail Usable Content-Width Check (`Phase 3`):** Confirm `648px` usable width (`696px` raw minus `48px` padding) keeps dense views readable on tablet portrait & landscape; document fallback only if warranted.
- **Controlled `Plus Jakarta Sans` A/B Evaluation (`Post-Phase 2`, optional):** Only if owner chooses to evaluate moving off `Inter` using the 6-point gate (§5.1).
- **Real-Device Android & PWA Standalone Update/Cache Verification (`Phases 3, 4, 6C, 7`):** Required before final-user release (§16.3), including `autoUpdate` SW activation, cache revisioning, and stale emerald asset prevention.
- **Capacitor / Native WebView Runtime (`REQUIRES VERIFICATION`):** `@capacitor/*` packages are not installed in `package.json`; confirm only if a native Android build is later configured and tested.
- **Optional External Test / Diff Dependencies (`REQUIRES SEPARATE APPROVAL`):** `playwright`, `@axe-core/playwright`, `lighthouse`, and pixel-diff packages are not installed in `package.json`.
- **Historical `49/100` Weighting Formula (`DOCUMENTED LIMITATION`):** Original `DESIGN_GAP_ASSESSMENT.md` §12 weighting rule is unpublished and not recovered; mitigated by dual reporting in §16.5 (`Unweighted Mean` vs. `53.76` + `Reproducible Weighted Score`).
- **Pre-Deletion Verification of 4 Candidate Unused CSS Classes (`Phase 1`):** Re-verify dynamic class strings/templates/HTML before removing `.glass-panel`, `.ilm-hero-ambient`, `.mb-safe`, `.pt-safe`.
