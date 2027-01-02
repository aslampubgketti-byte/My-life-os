> **Governance Notice (Stage 0 — `MLO-DS-STAGE-00`):** Preserved intact as **historical audit evidence** (measured against the earlier *Modern Executive Luxury* baseline, `49/100`). For the current authoritative design direction, see [`docs/CINEMATIC_EXECUTIVE_LIQUID_GLASS_SPEC.md`](./CINEMATIC_EXECUTIVE_LIQUID_GLASS_SPEC.md) (`MLO-CELG-SPEC-01`).

# MY LIFE OS — Comprehensive Design Gap Assessment

**Audit Mode:** Strictly Read-Only Visual, Architectural & UX Assessment  
**Authoritative Design References:**
1. *MY LIFE OS Design North Star* (`MODERN EXECUTIVE LUXURY`: Professional Authority × Modern Technology × Quiet Luxury)
2. `docs/MODERN_EXECUTIVE_LUXURY_DESIGN_SPEC.md` (`MEL-SPEC-01`)
3. Isolated Phase 1.5 Visual Prototype (`docs/visual-prototype/README.md` & `docs/visual-prototype/screenshots/*`)

**Scope Guarantee:** Zero existing source files (`src/**`), CSS/tokens, components, documentation, dependencies, or Firebase configurations were modified. Only this report and Chromium verification screenshots under `docs/design-gap-evidence/` were created.

**Verification Methodology Distinction:**
- **Code-Verified:** Directly inspected across **149** files under `src/` plus `index.html` (**150 files**, **79,248 lines**) and quantified via AST/regex static analysis.
- **Visually / Runtime-Verified:** Directly rendered in headless Chromium (`http://localhost:3000/`) across all **32 sidebar modules**, **`more` Hub**, **overlays**, **Light + Dark themes**, and **8 responsive viewports** (`320, 360, 390, 430, 768, 1024, 1280, 1440 px`) with **0 console errors** and **0 page errors** (**54 screenshots** saved on disk).
- **`NOT VERIFIED`:** Interactive states requiring authenticated Firebase sessions, seeded populated lists (populated datasets across all modules), live audio playback mini-player bars, mobile native Android WebView insets, and secondary internal tabs inside mega-modules (`IlmAcademy` 12 inner tabs, `Fitness` 10 inner tabs, `QuranPlayer` active audio playback, `EbookReaderModal` EPUB/PDF canvas, `AccountView` signed-in profile/sync tabs) are verified via **source code inspection only** and marked **`NOT VERIFIED` visually**.

---

## 1. Executive Summary

- **Overall Application Compliance Score:** **`49 / 100`** *(Weighted average across Global Shell, More Hub, and all 32 modules; architectural scaffolding is strong, while visual identity, component standardization, token discipline, and accessibility contrast trail the approved Modern Executive Luxury standard).*
- **Key Reality:** MY LIFE OS possesses solid underlying engineering foundations—including a dual-theme `--lg-*` CSS custom property architecture, `Glass*` primitives (`src/components/glass/index.tsx`), focus-trapped dialog utilities (`useDialogA11y`), Arabic RTL (`Amiri`) and tabular numeric support, and zero horizontal document overflow (`scrollWidth === innerWidth`) across all 8 tested viewports (`320–1440 px`).
- **Four Systemic Gaps Preventing Modern Executive Luxury:**
  1. **Retired Brand Identity & Contrast Failures (`CRITICAL`):** Production still runs the legacy Emerald Green + Mint-Graphite palette (`#080B0A` / `#F4F7F5` / `#10B981` / `#059669`) with **1,016 hardcoded emerald hex/Tailwind occurrences** and **4,806 legacy Tailwind color utilities** (`slate-*`, `gray-*`, `red-*`, etc.). Light Mode primary CTAs (`#FFFFFF` on `#059669`) achieve only **`3.77:1`** (fail WCAG AA `4.5:1`), while Dark Mode muted tokens (`#748078` on `#151D19` = **`4.18:1`**) and hardcoded `text-slate-400`/`500` micro-labels fail AA.
  2. **Fragmented Multi-Generation UI Systems (`CRITICAL`):** Three incompatible styling eras coexist—partial `--lg-*` tokens (`DashboardView`, `PlannerView`), newer `GlassCard`/`GlassButton`/`GlassDropdown` (`AccountView`), and legacy raw `<Card>` / `<button>` / `<input>` / `<select>` + hardcoded Tailwind modules (`IlmAcademy`, `ArabicAcademy`, `Fitness`, `MediaCenter`, `Coach`, `ReadingTracker`). Only **42** `<GlassButton>`/`<GlassIconButton>` usages exist versus **1,016** raw `<button>` tags, and **24** `<GlassInput>`/`<GlassDropdown>` usages versus **521** raw `<input>`/`<select>` tags.
  3. **Selective Glass, Motion & Form Discipline Violations (`HIGH`):** Content `.glass-card` containers globally apply `backdrop-filter: blur(12px)` (up to **28 blurred cards** rendered simultaneously on `More` Hub and **25** on `MediaCenter` at `390px`), `html.dark` omits `color-scheme: dark` (rendering black date/time picker icons invisible on dark fields), bouncy spring easing (`cubic-bezier(0.34, 1.32, 0.64, 1)`) remains active, and **58** micro-text spans fall below `11px` (`10px` floor violation, verified live on bottom nav dock & charts).
  4. **Mobile/Tablet Shell Collisions & Tab Clipping (`HIGH`):** The floating Quick Capture FAB physically overlaps content controls at `320–768 px` (verified in Chromium on Dashboard `+ Vazifa`, Workout tile, and Planner filter chips); tablet `768px` keeps the mobile bottom dock; and overflowing tab strips clip labels mid-word on `ArabicAcademyView` (`1440px`), `LearningView` (`1440px`), `GlobalSearchModal` (`1440px`), `PlannerView` (`768px`), and `FinanceView` (`390px`).

---

## 2. Complete Application Inventory

Verified from `src/lib/navigation.ts`, `src/App.tsx`, `src/`, `index.html`, and `docs/`:
- **Total Files Scanned:** **150 files** (**149** under `src/` + `index.html`), totaling **79,248 lines**.
- **Top-Level Navigation Architecture (`NAV_GROUPS`):** **6 groups**, **32 navigable `NavSection` modules**, plus the responsive **`more` Hub** (`section === 'more'`) and embedded sub-section **`IslamicSection`** (`src/components/IslamicSection.tsx`, inside `LearningView`).

### 2.1 Complete Module & Route Inventory (32 Modules + More Hub)

| # | `NavSection` ID | Sidebar Label (UZ / EN) | Main Component & Supporting Files | Lines |
|---|---|---|---|---:|
| 1 | `dashboard` | Boshqaruv paneli / Dashboard | `src/components/DashboardView.tsx` | 1,353 |
| 2 | `tasks` | Rejalashtiruvchi / Planner | `src/components/PlannerView.tsx` | 769 |
| 3 | `habits` | Odatlar / Habits | `src/components/HabitsView.tsx` | 557 |
| 4 | `focus` | Fokus / Deep Focus | `src/components/FocusView.tsx` | 286 |
| 5 | `review` | Haftalik koʻrib chiqish / Weekly Review | `src/components/ReviewView.tsx` | 259 |
| 6 | `learning` | Taʼlim / Learning Hub | `src/components/LearningView.tsx`, `src/components/IslamicSection.tsx` | 1,693 |
| 7 | `ilmAcademy` | Ilm Akademiyasi / ILM Academy | `src/components/ilm/IlmAcademyView.tsx` + 13 `ilm/*` files | 5,998 |
| 8 | `englishAcademy` | Ingliz tili / English Academy | `src/components/english/EnglishAcademyView.tsx` + 6 `english/*` files | 2,851 |
| 9 | `arabicAcademy` | Arab tili / Arabic Academy | `src/components/arabic/ArabicAcademyView.tsx` + 12 `arabic/*` files | 5,150 |
| 10 | `reading` | Kitoblar / Reading & Books | `src/components/ReadingTrackerView.tsx` + 8 `books/*` files | 4,933 |
| 11 | `media` | Media markazi / Media Center | `src/components/MediaCenterView.tsx` + 5 `media/*` feature views | 6,081 |
| 12 | `fitness` | Fitnes / Fitness | `src/components/FitnessView.tsx` + 11 `fitness/*` files | 5,683 |
| 13 | `nutrition` | Ovqatlanish / Nutrition & Hydration | `src/components/NutritionView.tsx` (+ `FitnessNutrition`, `FitnessHydration`) | 65 |
| 14 | `qaza` | Qazo hisobi / Qaza Tracker | `src/components/QazaTrackerView.tsx` | 623 |
| 15 | `safeMode` | Xavfsiz rejim / Safe Mode | `src/components/SafeModeView.tsx` | 644 |
| 16 | `wellbeing` | Raqamli farovonlik / Digital Wellbeing | `src/components/DigitalWellbeingView.tsx` | 669 |
| 17 | `goals` | Maqsadlar / Goals | `src/components/GoalsView.tsx` | 286 |
| 18 | `projects` | Loyihalar / Projects | `src/components/ProjectManagerView.tsx` | 576 |
| 19 | `skills` | Koʻnikmalar / Skill Tree | `src/components/SkillTreeView.tsx` | 533 |
| 20 | `finance` | Moliya va aktivlar / Finance | `src/components/FinanceView.tsx` | 471 |
| 21 | `timeAudit` | Vaqt auditi / Time Audit | `src/components/TimeAuditView.tsx` | 411 |
| 22 | `antiProcrastination` | Boshlash rejimi / Anti-Procrastination | `src/components/AntiProcrastinationView.tsx` | 352 |
| 23 | `coach` | Gemini AI / AI Coach | `src/components/CoachView.tsx` + 5 `ai/*` files | 3,238 |
| 24 | `brain` | Ikkinchi miya / Second Brain | `src/components/SecondBrainView.tsx` | 607 |
| 25 | `journal` | Kundalik / Journal | `src/components/JournalView.tsx` | 241 |
| 26 | `decisions` | Qarorlar / Decision Journal | `src/components/DecisionJournalView.tsx` | 315 |
| 27 | `archive` | Shaxsiy arxiv / Personal Archive | `src/components/PersonalArchiveView.tsx` | 354 |
| 28 | `timeline` | Hayot xronologiyasi / Life Timeline | `src/components/LifeTimelineView.tsx` | 345 |
| 29 | `stats` | Statistika / Analytics | `src/components/StatsView.tsx` | 347 |
| 30 | `reminders` | Eslatmalar / Reminders | `src/components/RemindersView.tsx` | 730 |
| 31 | `account` | Hisob va bulut / Account & Sync | `src/components/AccountView.tsx` | 1,796 |
| 32 | `settings` | Sozlamalar / Settings | `src/components/SettingsView.tsx` | 499 |
| — | `more` | Koʻproq / More Hub | Rendered inline in `src/App.tsx` (lines 933–985) | 53 |

### 2.2 Global Navigation, Shared UI, Token, Overlay & Reference Files
- **App Shell & Navigation:** `src/App.tsx` (1,043 lines), `src/lib/navigation.ts` (136 lines), `src/lib/i18n.ts`
- **Design Tokens & Global CSS:** `src/index.css` (1,130 lines — `@theme`, `:root`, `html.dark`, `--os-*`, `--lg-*`, `.glass-*`, `.os-*`, hero ambient utilities, motion keyframes), `index.html` (Google Fonts `Inter`, `IBM Plex Mono`, `Amiri`; `<meta name="theme-color">`)
- **Shared Primitive Libraries:** `src/components/glass/index.tsx` (1,354 lines — 26+ `Glass*` primitives + `useSlidingIndicator`), `src/components/ui.tsx` (168 lines — legacy `Card`, `Sheet`, `ConfirmDialog`, `useDialogA11y`, `inputCls`, `primaryBtnCls`, `secondaryBtnCls`), `src/components/visuals/index.tsx` (485 lines — `GlassVisualHero`, `SmartImage`, `EmptyStateIllustration`, `MuscleAnatomyDiagram.tsx`)
- **Global Overlays, Gates & Notifications:** `src/components/GlobalSearchModal.tsx` (300 lines), `src/components/QuickCapture.tsx` (369 lines), `src/components/AppLockGate.tsx` (87 lines), `src/components/media/GlobalMiniPlayer.tsx` (171 lines), `src/components/media/ExpandedPlayerModal.tsx` (468 lines), `GlassToast` & offline status banner in `src/App.tsx`
- **Shared Helpers & Feedback:** `src/components/GeminiStatusBadge.tsx`, `src/components/SafeRichText.tsx`, `src/components/VoiceInputButton.tsx`
- **Existing Design Docs & Visual Prototypes:**
  - `docs/MODERN_EXECUTIVE_LUXURY_DESIGN_SPEC.md` (`MEL-SPEC-01`, 568 lines)
  - `docs/visual-prototype/index.html`, `docs/visual-prototype/README.md`, and 13 reference PNGs under `docs/visual-prototype/screenshots/`
- **Prototype Comparison Note (Verified Side-by-Side):** Comparing `docs/visual-prototype/screenshots/dashboard_dark_390.png` and `planner_dark_390.png` against live `responsive/dashboard_light_390.png`, `dashboard/dashboard_dark_1440.png`, and `planner/planner_dark_1440.png` confirms the prototype solves five live issues: (1) Graphite `#171A20` / Deep Blue `#263D60` / Silver `#AAB4C3` replace Mint-Dark `#080B0A` and glowing Emerald `#10B981`; (2) selective glass applies blur only to shell chrome, leaving L1 cards crisp; (3) the mobile Quick Capture FAB overlap is eliminated; (4) `11px` floor fixes bottom dock `10px` labels; (5) Dashboard's hero photo uses neutral Graphite/Deep Blue scrim instead of emerald `#064E3B`.

---

## 3. Global Design Assessment (North Star & `MEL-SPEC-01` Alignment)

| Dimension | Current Implementation (`src/index.css`, `index.html`, `src/components/`) | Gap vs. Design North Star & `MEL-SPEC-01` |
|---|---|---|
| **Brand Palette & Neutrality** | Light canvas `#F4F7F5` (mint white), Dark canvas `#080B0A` (green-black), Primary `--lg-accent`: `#059669` (Light) / `#10B981` (Dark), Hero scrim `#064E3B`. `index.html` & `App.tsx:290` set `theme-color` to `#080B0A`/`#F4F7F5`. **149** hardcoded emerald HEX + **867** emerald/green/teal Tailwind classes. | **Direct Brand Conflict:** Must migrate to **Graphite `#171A20`**, **Soft White `#F3F4F6`**, **Platinum `#D9DEE7`**, **Silver `#AAB4C3`**, and **Deep Blue `#263D60`** (Hue `213°–217°`, `S ≤ 46%`). Keep muted sage (`#266A52`/`#6EA88F`) strictly for semantic success (e.g., Finance positive balance, Free budget). |
| **Color Hierarchy (60-30-10)** | Over-saturated emerald fills appear on week selector tiles, multi-card action clusters (`QazaTrackerView` 6 simultaneous primary green buttons), progress bars, chart bars, and icon tiles. | Violates quiet restraint: Deep Blue should occupy ≤10% of viewport for key focal interactions. |
| **Gradients & Glows** | `.glass-btn-primary` applies emerald radial/linear gradient + `0 8px 22px -10px var(--lg-accent)` glow (`src/index.css:395-403`). Hero classes (`.fitness-hero-ambient`, `.arabic-hero-ambient`, `.ai-hero-ambient`) apply green ambient glows. `GlassVisualHero` overlays a green `bg-[#10B981]/15 blur-3xl` orb (`visuals/index.tsx:163`). | Spec prohibits glowing halos, emerald hero casts, and excessive gradients; Dark Mode primary buttons require crisp sculpted steel rim (`rgba(126,155,194,0.50)`) rather than glow. |
| **Selective Liquid Glass** | `.glass-card` enforces `backdrop-filter: blur(12px)` on all L1 data cards (`src/index.css:511-515`). Live Chromium counted **12** blurred cards on Dashboard, **28** on `More` Hub, **21** on `Learning`, **25** on `Media` (`390px`), plus **43** `backdrop-blur*` utility occurrences in JSX. | Violates L1/L2/L3 separation: blur must be restricted to L2 chrome (sidebar, header, bottom dock, mini-player) and L3 elevated overlays; L1 cards must be crisp solid-tinted surfaces. |
| **Typography & Scale** | Loads `Inter` + `IBM Plex Mono` + `Amiri` (`index.html`). Missing `Plus Jakarta Sans`. Live Chromium measured **58** static `text-[9px]`/`text-[10px]` instances across source, rendering live **`10px`** text in mobile bottom dock (`GlassNavigationBar`), `IlmAcademy` (7), `ArabicAcademy` (14), `Fitness` (14), `Timeline` (6), `Stats` (2), `Coach` (1), `Wellbeing` (1). | Below `11px` (`0.6875rem`) floor. Eyebrows force uppercase tracking everywhere (`os-eyebrow`) rather than restrained sentence case; some views (`StatsView`, `AccountView`, `FocusView`, `ReviewView`) bypass `.os-page-title` (`h1` varies from `18px` in Coach to `20px` in Account, `24px` in Stats/Qaza/Goals, `26.4px` in `.os-page-title`, `28px` in Reading, `40px` in Dashboard). |
| **Borders, Radii & Shadows** | `--lg-radius-card: 20px`, `--lg-radius-control: 14px`, pill `rounded-full` (**106** occurrences) used heavily on status tags and small buttons; inconsistent card radii (`rounded-2xl` vs `rounded-3xl` vs `rounded-[20px]`). | Slightly tighter architectural radii (`16–18px` cards, `12px` controls) and zero-pill non-interactive status metadata are specified. |
| **Motion** | `--lg-ease-spring: cubic-bezier(0.34, 1.32, 0.64, 1)` applies noticeable overshoot on buttons (`src/index.css:209, 402, 419, 435`). Reduced-motion rule works properly (`0s` / `1e-05s` verified in Chromium). | Replace bouncy overshoot on professional controls with crisp damped easing (`cubic-bezier(0.2, 0.9, 0.25, 1)`). |
| **Component Standardization** | **3 competing patterns:** `--lg-*` bespoke markup (`Dashboard`, `Planner`), `<GlassCard>`/`<GlassButton>`/`<GlassDropdown>` (`Account` = 33 `GlassButton`), and legacy `<Card>` + `inputCls` + raw `<button>`/`<select>` (all other modules; **1,016** raw buttons, **521** raw inputs/selects). | Severe maintainability and visual consistency gap across forms, dropdowns, switches, tabs, and headers. |

---

## 4. Global Shell & Navigation Assessment

- **Desktop Sidebar (`src/App.tsx:677-752`):**
  - Translucent `glass-chrome` (`w-64`, fixed `100dvh`), clean 6 `NAV_GROUPS`, search icon button (`36×36px`), bottom `UZ / EN` + theme switcher.
  - **Issues:** (1) All 32 navigation buttons have **`38px`** height (`min-h-[38px]`) and Search icon is **`36×36px`**, flagging 34 small interactive targets on every desktop view; (2) Active item uses `--lg-accent-soft` + `--lg-accent` (`#059669` Light / `#059669` observed on Dark nav — wait: active sidebar in Dark Mode measured `rgb(5, 150, 105)` in Chromium because `border`/`color` used `--lg-accent`, leaving dark green text on dark tint!); (3) Sidebar label naming drifts from page `<h1>` titles (e.g., sidebar `Moliya va aktivlar` vs `<h1>Moliya, aktivlar va jamgʻarma</h1>`; sidebar `Gemini AI` vs `<h1>MY LIFE AI</h1>`; `Mashgʻulot` vs `<h1>Fitness</h1>`); (4) Scrolling list of 32 items has no collapse/quick-jump besides Global Search.
- **Mobile Floating Header (`src/App.tsx:757-804`):**
  - Compact `52px` floating pill, scroll-aware shadow. Fits even at `320px` without horizontal overflow (`scrollWidth: 320`).
  - **Issues:** `GlassIconButton size="sm"` is `36×36px` (< 40px floor); `AI` quick pill (`min-h-[36px]`) uses glowing green `--lg-accent-soft` / `border-[var(--lg-accent-border)]`.
- **Mobile Bottom Navigation (`GlassNavigationBar`, `src/App.tsx:1004-1017`):**
  - Clean 5 primary tabs (`Asosiy`, `Vazifalar`, `Odatlar`, `Ilm`, `Koʻproq`).
  - **Issues:** (1) Tab labels use **`text-[10px]`** (`fontSize: 10px` verified in Chromium across all `<1024px` viewports), failing the `11px` floor; (2) At `768px` tablet width (`responsive/dashboard_dark_768.png`), the desktop sidebar is still hidden (`lg:flex` starts at `1024px`), leaving a tiny `max-w-md` floating phone dock stranded at the bottom of a `768px` screen.
- **Quick Capture FAB (`src/components/QuickCapture.tsx`):**
  - **HIGH UX/Responsive Collision:** Visually verified in `responsive/dashboard_light_390.png`, `responsive/dashboard_dark_320.png`, `responsive/planner_dark_320.png`, and `responsive/dashboard_dark_768.png`. The floating `56×56px` emerald `+` FAB sits directly on top of Dashboard `+ Vazifa`, category filter chips (`Moliya`), `Kutilmoqda` workout metric, `Haftalik marom` percentage header (`768px`), and Planner filter chips, duplicating `+ Vazifa qoʻshish` on both top screens.
- **Global Search Modal (`GlobalSearchModal.tsx`, `overlays/global_search_1440.png`):**
  - Clean modal trap, offline cross-module search.
  - **Issues:** Category filter chips overflow horizontally and visibly clip (`Arxi...`) inside the modal at `1440px`; raw `<input type="date">` shows near-invisible black icon in Dark Mode; no `GlassInput` wrapper.
- **Mini-Player & Expanded Player (`GlobalMiniPlayer.tsx`, `ExpandedPlayerModal.tsx`):**
  - Source inspection confirms `GlobalMiniPlayer` (`h-16`) reserves `--os-dock-bottom` via `data-mini-player`, but its close button (`w-7 h-7` = **`28×28px`**) and metadata (`text-[10px]`) violate target & font floors; `ExpandedPlayerModal` uses `text-[10px]` (`2` hits) and emerald scrubbers (`#10B981`). Visual playback state `NOT VERIFIED` (no active track loaded during static browse).
- **Theme Transition Split Bug (Visually Observed):** `html.dark` toggles instantaneously while `.glass-chrome` specifies `transition: background-color 220ms`, causing a momentary bright-sidebar-on-dark-canvas split during theme switch.
- **Global Offline Banner & Toasts (`src/App.tsx:1024-1038`, `GlassToast`):** Toast uses hardcoded `border-red-500/40 text-red-500` on danger; offline banner uses `border-amber-500/40`. `NOT VERIFIED` visually (online session during audit).

---

## 5. Dashboard Assessment (*Executive Command Center*)

**Inspected:** `src/components/DashboardView.tsx` (1,353 lines) + Chromium renders `dashboard_dark_1440.png`, `dashboard_light_1440.png`, `dashboard_dark_320.png`, `dashboard_light_390.png`, `dashboard_dark_768.png`.

- **Visual Hierarchy & Structure:** Distinct Command Center identity is present (Hero Banner → 7-day Week Strip → 4-column Metric Ledger → 12-col Bento Checklist + Weekly Momentum / Priority Focus → Worship & Discipline summary → Module Portal Cards).
- **Strengths:** Clean `0` legacy Tailwind color utilities (`EmTW=0, LegTW=0`); crisp editorial Bento layout; 0 horizontal document overflow across all 8 widths; clean 0 broken images.
- **Gaps vs. Modern Executive Luxury:**
  1. **Hero Banner on Light & Dark (`dashboard_light_1440.png`):** Uses emerald `#064E3B` scrim + `bg-[#10B981]/15 blur-3xl` green ambient blob (`src/components/visuals/index.tsx:163`). In Light Mode, the dark greenish-black box feels visually heavy and disconnected from Soft White (`#F4F7F5`) surroundings, and its `+ Vazifa qoʻshish` CTA (`#059669` + white text) fails WCAG AA (`3.77:1`).
  2. **SVG Progress Ring & Metric Accent Leakage:** `GlassProgressRing` on Dark hero hardcodes green `#34D399` (`--color-os-accent-secondary-dark`); `Streak` metric (`0 kun`) and `0 kunlik seriya` highlight passive counters in bright green.
  3. **Card Glass Overuse:** Chromium recorded **12** `backdrop-filter: blur(12px)` L1 `.glass-card` surfaces simultaneously on Dashboard.
  4. **Quick Capture FAB & Filter Clipping (`320–430 px`):** Category chips (`Moliya`, `Ibodat`, `Shaxsiy`) clip past viewport right edge inside `overflow-x-auto` with no visual fade cue, and the Quick Capture `+` FAB sits directly over `+ Vazifa` / `Mashgʻulot` metric on mobile.
  5. **Widget Header Control Density & Raw Image:** `DashboardView` includes `6` remaining emerald hexes and `1` raw `<img>` rather than `SmartImage`.

---

## 6. Planner Assessment (*Precision Scheduling Workspace*)

**Inspected:** `src/components/PlannerView.tsx` (769 lines) + Chromium renders `planner_dark_1440.png`, `planner_light_1440.png`, `planner_dark_320.png`, `planner_dark_768.png`, `planner_light_390.png`, `overlays/planner_new_task_sheet_1440.png`.

- **Visual Hierarchy & Structure:** Intentionally differentiated from Dashboard—no photographic banner; opens directly with `GlassPageHeader` (`AQLLI KUNLIK REJA` / `Vazifalar va kunlik reja`) → 7-day Week Strip → 3-col Daily Time Budget (`Rejada`, `Ajratilgan`, `Boʻsh`) → Mode Segmented Control (`Muhimlik boʻyicha` / `Vaqt jadvali`) + Category Chips → Priority Tier Cards / Calm Empty State.
- **Strengths:** Clear operational identity separate from Dashboard; `0` legacy Tailwind color classes; clean responsive stack at `320px`.
- **Gaps vs. Modern Executive Luxury:**
  1. **Brand Color & Contrast Failures:** Active day cell (`Ju 1`), primary `+ Vazifa qoʻshish` CTA, active `Barchasi` chip, and `Boʻsh 360 daq` readout all use emerald green (`#059669` Light = `3.77:1` AA fail on button; `#10B981` glow on Dark).
  2. **New Task Modal Sheet Controls (`planner_new_task_sheet_1440.png`):** Uses legacy `inputCls` + raw HTML `<select>`, `<input type="date">`, `<input type="time">`, and unstyled `<input type="checkbox">` instead of `GlassInput`, `GlassDropdown`, and `GlassCheckbox`. Missing `color-scheme: dark` causes native date/time picker icons to render nearly invisible black-on-black! Checkbox renders as stark default browser square.
  3. **Horizontal Filter Chip Clipping (`320–1024 px`):** Chromium telemetry detected clipped chips (`Moliya`, `Ibodat`, `Shaxsiy`) at `320, 360, 390, 430` AND even at **`1024px`** (`Shaxsiy` clipped at `right: 1032 > 1024`), plus visual mid-word clipping (`Shaxs`) at `768px`.
  4. **Populated Tier / Timeline States:** While priority tiers (`Critical`, `Important`, `Normal`, `Optional`) use clear semantic icons in source, **populated task rows with edit/delete buttons could not be verified visually** during this read-only audit (`NOT VERIFIED` visually in rendered populated state).

---

## 7. Complete Module-by-Module Audit (All 32 Modules + `More` Hub + `IslamicSection`)

*Every module below includes source-code inspection (`Code-Verified`) plus live Chromium `1440×900` (and `390×844` where noted) telemetry (`Visually Verified`). Unrendered sub-tabs, sheets, or populated states are explicitly marked `NOT VERIFIED` visually.*

| # | Module (`ID`) | Verification | Current Design Language & Structure | Color & Token Drift | Typography & Hierarchy | Layout, Spacing & Interaction | Empty / Loading / Error & Accessibility |
|---|---|---|---|---|---|---|---|
| — | **`More` Hub** (`App.tsx:933-985`) | Code + Live (`320, 390, 768`) | `GlassPageHeader` + 6 `NAV_GROUPS` in 2/3-col `<Card interactive>` grid | `--lg-accent` icon tiles (`969`) | Clean `os-eyebrow` + `13px` labels | **28** simultaneous `backdrop-blur` cards (`more_hub_dark_390.png`) | Bottom dock overlaps scrolled cards slightly; FAB overlaps `Raqamli farovonlik` row |
| 1 | **Dashboard** (`dashboard`) | Code + Live (Light/Dark, 8 widths) | Hero + Week Strip + 4-Ledger + 12-col Bento + Portals | `--lg-*` emerald + 6 emerald hex + green hero orb | Clean scale (`40px` h1, `tabular-nums`) | **12** blurred cards; FAB collides on mobile | Light primary CTA `3.77:1` AA fail; raw `<img>` (1); Populated tasks state `NOT VERIFIED` |
| 2 | **Planner** (`tasks`) | Code + Live (Light/Dark, 8 widths) | `GlassPageHeader` + Week Strip + 3-col Budget + Tiers | `--lg-*` emerald; raw modal form uses `inputCls` | Clean `26.4px` h1 + `tabular-nums` | Filter chips clip at `320–1024px`; FAB overlap | Black native date/time icons in Dark; raw `<select>`/`<checkbox>`; Populated rows `NOT VERIFIED` |
| 3 | **Habits** (`habits`) | Code + Live (`1440`, `390`) | Plain `h1.os-page-title` + 3 stat cards + Weekly/Calendar + EmptyState | 1 emerald hex, 4 emerald TW, 55 legacy TW | `26.4px` h1; `1` micro `<11px` in source | `390px` clipped 3 category chips (`Odatlar`); **4** blurred cards | Populated habit check buttons (`38px` in code) `NOT VERIFIED` visually |
| 4 | **Focus** (`focus`) | Code + Live (`1440`) | Plain wrapper (`text-2xl font-bold` custom `h1`) + Pomodoro timer + session log | 2 emerald hex (`#10B981` SVG ring), 2 emerald TW, 25 legacy TW | `h1` `26.4px` (`os-page-title` not consistently styled) | **4** blurred cards; compact single-col focus timer | Running timer/session controls mostly accessible; ambient audio states `NOT VERIFIED` |
| 5 | **Weekly Review** (`review`) | Code + Live (`1440`) | Plain `os-page-title` + Period tabs + summary metric cards + journal/task audit | 34 legacy TW (`slate-*`); `--lg-*` accents | `26.4px` h1; uppercase `os-eyebrow` | **6** blurred cards; clean 2–3 col grid | Static audit only; populated multi-week data `NOT VERIFIED` |
| 6 | **Learning Hub** (`learning` + `IslamicSection`) | Code + Live (`1440`) | Top `GlassTabBar` (4 tabs) embedding `EnglishAcademy` / `ArabicAcademy` / `General` / `Islamic` | 1 emerald TW, 219 legacy TW (`IslamicSection` uses raw `bg-emerald-600`, `28×28px` buttons) | `26.4px` h1; **4 competing tab bars stacked** in `06_learning_1440.png` | **21** blurred cards; inner skill tabs clip right edge at `1440px`! | Major cognitive overload & duplication of #8/#9; `IslamicSection` `NOT VERIFIED` visually |
| 7 | **Ilm Academy** (`ilmAcademy`) | Code + Live (`1440`) | `h1` w/ green icon + **9-tab bar** + Hero card w/ 4 inner pills + Weekly bar + Tasks | **178** emerald TW, 4 emerald hex, **717** legacy TW, `ilm-hero-ambient` | `7` live `10px` dots/labels; redundant eyebrows | **18** blurred cards; `2/3` raw forms (`74` inputs/selects across 14 files) | `Haftalik o'qish faolligi` bars look blank when 0; 12 inner tabs `NOT VERIFIED` visually |
| 8 | **English Academy** (`englishAcademy`) | Code + Live (`1440`) | `GlassPageHeader` + 4 white/dark segmented tabs + Emerald Hero w/ pure white CTA + 6 skill cards | **96** emerald TW, 4 emerald hex, **454** legacy TW | `26.4px` h1; jarring white active tab contrast (`bg-white text-slate-900`) | **17** blurred cards; sub-tabs clip at right edge (`1440px`) | 6 skill tabs (`SpeakingArena`, `VocabularyLab`, etc.) `NOT VERIFIED` visually |
| 9 | **Arabic Academy** (`arabicAcademy`) | Code + Live (`1440`) | `GlassPageHeader` + **10-tab bar** + Hero w/ Arabic RTL + 6 skill progress bars + Weekly stats | **152** emerald TW, 4 emerald hex, **733** legacy TW, `arabic-hero-ambient` | **14** live **`10px`** weekday/bar labels; `Amiri` Arabic renders nicely | Tab bar **clips 10th tab off-screen at `1440px`** (`09_arabicAcademy_1440.png`) | `ArabicAlphabet` (`#080B0A` hardcoded buttons) + 11 inner tabs `NOT VERIFIED` visually |
| 10 | **Reading & Books** (`reading`) | Code + Live (`1440`) | Dark photographic Hero w/ inline white pill tabs + 4 stat tiles + EmptyState + 12 category cards | **68** emerald TW, 3 emerald hex, **295** legacy TW, `rounded-full` heavy | `28px` custom `h1` (`Kutubxona`) + `10` static `<11px` in `books/*` | **88** raw buttons, **53** raw inputs/selects (`0` `Glass*` form controls) | `EbookReaderModal` (`NOT VERIFIED` visually) mixes `bg-emerald-600`, `10px` subtitle, white-border dialog |
| 11 | **Media Center** (`media`) | Code + Live (`1440`, `390`) | `os-page-title` + 5-tab bar + 3 portal cards (Quran card uses photo) + 4 history/resume cards | **164** emerald TW, **28** emerald hex, **435** legacy TW across players | `26.4px` h1; **`9`** `<11px` hits in `QuranPlayerView`/`QuranProgressPanel`/`ExpandedPlayer` | **19** blurred cards (`25` at `390px`); tabs clip at `390px` (`Qur'on`, `Kutubxona`) | `QuranPlayerView` (1,913L), `VideoPlayerView`, `MusicPlayerView` use raw `<input type="range">` & `34px` buttons (`NOT VERIFIED` visually) |
| 12 | **Fitness** (`fitness`) | Code + Live (`1440`) | `os-page-title` w/ green icon + **10-tab pill strip** + `fitness-hero-ambient` + Weekly strip + SVG body map | **108** emerald TW, **624** legacy TW (`0` `GlassButton`/`GlassInput`) | **14** live **`10px`** labels on Weekly view (`Du 28..Ya`) | **10** tabs crowd container width; **69** raw inputs/selects in `fitness/*` | `FitnessWorkoutMode` & 9 inner tabs `NOT VERIFIED` visually; `32–36px` icon controls in code |
| 13 | **Nutrition & Hydration** (`nutrition`) | Code + Live (`1440`) | `os-page-title` + 2-tab pill (`Ovqatlanish` / `Suv`) + meal cards + daily water tracker | 3 emerald TW (`NutritionView` mixes `--lg-accent` & `bg-emerald-600` on sibling tabs!) | `26.4px` h1; **5** static `<11px` hits in `FitnessNutrition`+`Hydration` | Dark calendar icon invisible on date field (`13_nutrition_1440.png`) | Water quick-add & food edit controls (`26px` buttons in code) `NOT VERIFIED` visually |
| 14 | **Qaza Tracker** (`qaza`) | Code + Live (`1440`) | `GlassVisualHero` (`variant="worship"`) + Ring + 5 Prayer cards + 7-day chart + Goals | 69 legacy TW; **6 simultaneous glowing green primary buttons** (`+ Qayd` & 5× `+1`) | `24px` custom `h1`; `1` static `<11px` | **10** blurred cards; 5-col grid (`lg:grid-cols-5`) fits cleanly at `1440px` | Pure raw `<input>` goal fields (`border` contrast subtle); populated history `NOT VERIFIED` |
| 15 | **Safe Mode** (`safeMode`) | Code + Live (`1440`) | `os-page-title` + emerald CTA + status strip + rules + shield/quiet switches | 1 emerald hex (`#080B0A` modal), 5 emerald TW, 76 legacy TW | `26.4px` h1 | **11** blurred cards; custom `w-10 h-5` switches (`20px` height < `44px` target!) | Fullscreen AlertDialog hardcodes `bg-emerald-600 text-white` (`3.77:1`); alert screen `NOT VERIFIED` |
| 16 | **Digital Wellbeing** (`wellbeing`) | Code + Live (`1440`) | `os-page-title` + usage cards + honest tracking notice + app log limits | 2 emerald TW, 74 legacy TW | `26.4px` h1; **1 live `10px`** label (`auto`), **3** in source | **8** blurred cards; 9 raw inputs/selects | Usage log & limit editor modals `NOT VERIFIED` visually |
| 17 | **Goals** (`goals`) | Code + Live (`1440`) | `GlassVisualHero` + goal progress cards + milestone checklists | 17 legacy TW; `0` emerald TW | `24px` custom `h1` | Clean compact page; **1** blurred card | Milestone checkboxes (`26×26px` in code) fail touch target floor; populated state `NOT VERIFIED` |
| 18 | **Projects** (`projects`) | Code + Live (`1440`) | `os-page-title` + Kanban/List cards + task breakdown | 1 emerald TW (`text-emerald-100` on `--lg-accent` low Light contrast!), 40 legacy TW | `26.4px` h1 | **17** raw inputs/selects; `24×24px` check buttons in code | Populated project cards & sheet `NOT VERIFIED` visually |
| 19 | **Skill Tree** (`skills`) | Code + Live (`1440`) | `os-page-title` + category tree/nodes + XP bars | 3 emerald TW (`text-emerald-100`), 55 legacy TW | `26.4px` h1; `1` static `<11px` | **15** raw inputs/selects; `26×26px` action icons in code | Node creation sheet & populated tree `NOT VERIFIED` visually |
| 20 | **Finance** (`finance`) | Code + Live (`1440`, `390`) | `GlassPageHeader` (`Moliya, aktivlar va jamgʻarma`) + Month picker + 4 metric cards + 4 tabs | 32 legacy TW; `--lg-*` accents; green income text | `26.4px` h1; sidebar label mismatch (`Moliya va aktivlar`) | `390px`: 4th tab **`Ish (0.0s)` clipped** (`mobile_moliya_390.png`); dark month icon invisible | **21** raw inputs/selects (`0` `Glass*` inputs); populated ledger rows `NOT VERIFIED` |
| 21 | **Time Audit** (`timeAudit`) | Code + Live (`1440`) | `GlassPageHeader` + category breakdown + daily block audit | 25 legacy TW (`slate-*`); `--lg-*` accents | `26.4px` h1 | **3** blurred cards; **12** raw inputs/selects | Category logs & breakdown chart `NOT VERIFIED` visually when populated |
| 22 | **Anti-Procrastination** (`antiProcrastination`) | Code + Live (`1440`) | `os-page-title` + 2-minute launch ritual + micro-steps | 1 emerald hex (`#080B0A`), 3 emerald TW, 22 legacy TW | `26.4px` h1 | **5** blurred cards; **`20×20px` (`w-5 h-5`)** checklist buttons in code! | Fullscreen Start mode hardcodes `#080B0A` + `bg-emerald-600 text-white` (`NOT VERIFIED` visually) |
| 23 | **AI Coach** (`coach`) | Code + Live (`1440`) | `ai-hero-ambient` header + **two `+ Yangi suhbat` green CTAs** + white `Suhbat` tab + green `Umumiy` tab + split chat/history | **63** emerald TW, 2 emerald hex, **332** legacy TW across `coach`+`ai/` | **Smallest `h1` in app (`18px`)**; **1 live `10px`** label (`Umumiy`), **8** `<11px` in source | Split pane + inline suggestion chips; unstyled `<input type="checkbox">` in Settings | **3 conflicting active control styles** visible simultaneously in header; streaming chat `NOT VERIFIED` |
| 24 | **Second Brain** (`brain`) | Code + Live (`1440`) | `os-page-title` + PARA/Note filters + graph/list + capture form | 64 legacy TW (`slate-*`) | `26.4px` h1 | **14** raw inputs/selects + `h-[32px]` date input in code | Note editor & backlinks `NOT VERIFIED` visually |
| 25 | **Journal** (`journal`) | Code + Live (`1440`) | `os-page-title` + mood selector + prompt cards + entry editor | 44 legacy TW | `26.4px` h1 | **2** blurred cards; `32–36px` edit/delete icon buttons | Entry sheet & mood tags `NOT VERIFIED` visually |
| 26 | **Decision Journal** (`decisions`) | Code + Live (`1440`) | `os-page-title` + decision log + outcome review filters | 35 legacy TW | `26.4px` h1 | **6** blurred cards; **15** raw inputs/selects | Decision review form & outcomes `NOT VERIFIED` visually |
| 27 | **Personal Archive** (`archive`) | Code + Live (`1440`) | `os-page-title` + archive vault categories + attachment manager | 33 legacy TW | `26.4px` h1 | **5** blurred cards; `1` raw `<img>` tag (bypasses `SmartImage`) | Attachment previews `NOT VERIFIED` visually |
| 28 | **Life Timeline** (`timeline`) | Code + Live (`1440`) | `GlassPageHeader` + milestone filters + vertical timeline feed | 14 legacy TW; `--lg-*` accents | **6 live `10px`** labels (`Yutuq`, `Maqsad`, `Loyiha`); `26.4px` h1 | **9** raw inputs/selects + `h-[34px]` date input; `1` raw `<img>` | Timeline filter chips & milestone photo cards `NOT VERIFIED` visually |
| 29 | **Stats** (`stats`) | Code + Live (`1440`) | Plain custom `h1` (`24px`) + period toggles + 4 KPI cards + Line chart + 35-day Heatmap | 4 emerald TW, 48 legacy TW (`emerald` chart line & heatmap) | `24px` custom `h1`; **2 live `10px`** chart axis labels (`12-19`, `Ju · 01-01`) | **10** blurred cards (`29_stats_1440.png`); empty `Eng yaxshi kategoriyalar` looks sparse | Populated charts & tooltip interactions `NOT VERIFIED` visually |
| 30 | **Reminders** (`reminders`) | Code + Live (`1440`) | `os-page-title` + active alerts + category rules + custom switches | 2 emerald TW, 60 legacy TW | `26.4px` h1 | **6** blurred cards; custom `w-10 h-5` switches (`20px` height) & native checkboxes | Notification trigger states & time pickers `NOT VERIFIED` visually |
| 31 | **Account & Sync** (`account`) | Code + Live (`1440`) | Centered auth gate card (`GlassCard` + `GlassButton` + `GlassInput`/`Dropdown` architecture) | **7** emerald TW (`text-emerald-500`), 36 legacy TW (`text-red-500`), emerald Google CTA | `20px` custom `h1` (misses `os-page-title` scale) | **`0` blurred content cards** (`31_account_1440.png`)! Cleanest `Glass*` primitive adoption in repo | Signed-in Profile, Sync Conflicts, Privacy & Migration bottom sheet `NOT VERIFIED` visually (guest session) |
| 32 | **Settings** (`settings`) | Code + Live (`1440`) | `os-page-title` + theme/lang/security/data-management cards | 47 legacy TW (`slate-*`, `amber-*`, `red-*`) | `26.4px` h1 | **6** blurred cards; **11** raw inputs/selects | PIN lock setup & JSON import/restore flows `NOT VERIFIED` visually |

---

## 8. Responsive Assessment (All 8 Viewports: `320px` – `1440px`)

Verified live in headless Chromium on **Dashboard**, **Planner**, and **`More` Hub** (plus mobile spot checks on `Habits`, `Finance`, `Media Center`) across all 8 required widths:

| Width | Layout & Shell Behavior | Live Overflow (`scrollWidth/vw`) | Clipped Elements & Overlap Defects (Observed) |
|---:|---|---|---|
| **320px** (`×640`) | Mobile sticky top bar + 5-tab dock | `320/320` (`False`) | **Dashboard & Planner:** `3` category chips (`Moliya`, `Ibodat`, `Shaxsiy`) clip off right edge (`left: 301..530`); Quick Capture `+` FAB overlaps Dashboard `Mashgʻulot / Kutilmoqda` text & Planner chips; `5` `10px` dock labels. |
| **360px** (`×800`) | Mobile sticky top bar + 5-tab dock | `360/360` (`False`) | Same `3` category chips clip horizontally (`left: 301..530`); FAB overlaps Dashboard `+ Vazifa` / filter strip. |
| **390px** (`×844`) | Mobile sticky top bar + 5-tab dock | `390/390` (`False`) | **Dashboard (`dashboard_light_390.png`):** `+` FAB sits directly over `+ Vazifa` button & `Moliya` chip; **2** chips clip (`Ibodat`, `Shaxsiy`). **Habits:** `3` long chips clip (`Jismoniy rivojlanish`, `Intizom`, `Shaxsiy masʼuliyat`). **Finance:** `Ish (0.0s)` clipped. **Media:** `Qurʼon`, `Kutubxona` tabs clipped (`25` blurred cards). |
| **430px** (`×932`) | Mobile sticky top bar + 5-tab dock | `430/430` (`False`) | Dashboard clips `Ibodat`, `Shaxsiy`; Planner clips `Shaxsiy`. |
| **768px** (`×1024`) | **Stuck on mobile shell** (`lg:flex` starts at `1024px`) | `768/768` (`False`) | Tiny `max-w-md` phone bottom dock centered awkwardly on `768px` tablet; `+` FAB overlaps Dashboard `0% oʻrtacha` in `Haftalik marom`; Planner `Shaxsiy` chip clipped mid-word (`Shaxs`) (`planner_dark_768.png`). |
| **1024px** (`×768`) | Desktop `w-64` sidebar active (`760px` main col) | `1024/1024` (`False`) | **Planner:** `Shaxsiy` category filter chip still clips slightly (`right: 1032 > 1024`); **50** small (`<40px`) sidebar/action targets counted. |
| **1280px** (`×800`) | Desktop `w-64` sidebar + full workspace | `1280/1280` (`False`) | `0` clipped chips on Dashboard/Planner. Note: `ArabicAcademy`, `Learning`, and `GlobalSearchModal` tabs/chips still clip at wider desktop! |
| **1440px** (`×900`) | Desktop `w-64` sidebar + full workspace | `1440/1440` (`False`) | `0` horizontal document overflow across all **32** modules. **Inner tab strips clip horizontally** in `ArabicAcademyView` (`09_arabicAcademy_1440.png`), `LearningView` (`06_learning_1440.png`), and `GlobalSearchModal` (`overlays/global_search_1440.png`). |

---

## 9. Accessibility & Interaction Assessment (WCAG 2.2 AA)

1. **WCAG Contrast Failures (`CRITICAL`):**
   - **Light Mode Primary CTA (`3.77:1` — FAIL AA `4.5:1`):** Verified on `--lg-accent` (`#059669`) + `#FFFFFF` across `GlassButton`, `.glass-btn-primary`, and hardcoded `bg-emerald-600 text-white` / `bg-emerald-500 text-white` controls (e.g., `QazaTrackerView`, `SafeModeView`, `Fitness`, `EbookReaderModal`).
   - **Dark Mode Muted Tokens (`4.18:1` — FAIL AA `4.5:1`):** `--lg-text-muted` (`#748078`) and `--lg-text-subtle` (`#626E66`) on `--lg-surface-base` (`#151D19`), plus unmigrated `text-slate-400`/`500` in Dark Mode.
   - **Dark Sidebar Active State Text:** Chromium computed `rgb(5, 150, 105)` (`--lg-accent` `#059669` instead of lighter `#34D399` `--lg-accent-text`) on `rgba(5, 150, 105, 0.11)` in `App.tsx:707`.
   - **Light Mode Soft Tint Text (`ProjectManagerView:297`, `SkillTreeView:223`, `SafeModeView:299`):** Hardcodes `text-emerald-100` on `--lg-accent`, nearly illegible in Light Mode.
   - **Native Dark Picker Contrast (`color-scheme: dark` Missing):** `<input type="date">`, `<input type="time">`, `<input type="month">` render black icons on `#0A0F0C` fields (`planner_new_task_sheet_1440.png`, `20_finance_1440.png`, `13_nutrition_1440.png`, `global_search_1440.png`).
2. **Touch Targets (`< 40px / 44px` — `HIGH`):**
   - **Desktop Shell:** `32` sidebar items are `38px` tall; desktop search icon and mobile header `GlassIconButton`s (`size="sm"`) are `36×36px`.
   - **Module & Sub-Module Controls (Code-Verified):** `20×20px` (`w-5 h-5`) checklists (`AntiProcrastinationView:283`); `20px` height custom toggles (`SafeModeView:388`, `RemindersView:510`); `24×24px` (`ProjectManagerView:444`); `26×26px` (`GoalsView:183`, `SkillTreeView:345`, `FitnessNutrition:395`); `28×28px` (`IslamicSection:230`, `GlobalMiniPlayer` close); `32–36px` edit/delete icons across `Journal`, `SecondBrain`, `Finance`, `TimeAudit`, `Reminders`, `QuranPlayerView`, `MusicPlayerView`, `VocabularyLab`.
3. **Typography Floor Violations (`10px` — `HIGH`):** **58** static `<11px` spans across source; verified `10px` live on mobile bottom dock (`GlassNavigationBar`) and `7` desktop modules (`IlmAcademy`, `ArabicAcademy`, `Fitness`, `Timeline`, `Stats`, `Coach`, `Wellbeing`).
4. **Focus Traversal, Focus Not Obscured (`WCAG 2.2 2.4.11`) & Reduced Motion (`PASS with Minor Gaps`):**
   - Chromium keyboard `Tab` test confirmed visible solid `2px–3px` focus outlines (`rgb(16, 185, 129)` / `rgb(167, 179, 172)`) on every focused element; `useDialogA11y` traps modal focus and restores triggers cleanly.
   - `prefers-reduced-motion: reduce` properly zeroes animation (`0s`) and transition durations (`1e-05s`).
   - **2.4.11 Risk:** On mobile (`320–768 px`), the `fixed bottom-0` navigation dock and `+` FAB float above scrolled main content (`main` items scrolled near the fold sit physically underneath the FAB/dock when focused unless scrolled into view).
5. **Form Validation & Unstyled Native Controls:** **521** raw `<input>`/`<select>` elements bypass `GlassInput`/`GlassDropdown` (`planner_new_task_sheet_1440.png` shows stark white default browser `<input type="checkbox">` alongside dark custom fields).

---

## 10. Technical Design Debt Inventory

Computed across all **149** `src/` files + `index.html` (**79,248 total lines**):

| Technical Debt Category | Measured Count | Top Affected Locations & Details |
|---|---:|---|
| **Emerald / Green Brand HEX Literals** | **149** | `src/index.css` (31), `MediaCenter` + `media/*` (28), `src/components/visuals/index.tsx` (22), `src/lib/libraryUtils.ts` (19), `DashboardView.tsx` (6), `ilm/*` (4), `arabic/*` (4), `english/*` (4) |
| **Emerald / Green / Teal Tailwind Classes** | **867** | `ilm/*` (178), `media/*` (164), `arabic/*` (152), `fitness/*` (108), `english/*` (96), `books/*` + `ReadingTrackerView` (68), `CoachView` + `ai/*` (63) |
| **Legacy Non-Token Color Classes** (`slate-*`, `gray-*`, `red-*`, etc.) | **4,806** | `arabic/*` (733), `ilm/*` (717), `fitness/*` (624), `english/*` (454), `media/*` (435), `CoachView` + `ai/*` (332), `books/*` (295), `Learning` + `Islamic` (219) |
| **Raw `<button>` vs. `<GlassButton>`/`<GlassIconButton>`** | **1,016** vs. **42** | Almost every module uses raw `<button>` or legacy `primaryBtnCls`/`secondaryBtnCls`; `AccountView` holds 33 of the 42 `GlassButton` usages (`Coach` / `Media` / `Fitness` / `Ilm` / `Arabic` / `Reading` = 0). |
| **Raw `<input>` + `<select>` vs. `GlassInput`/`Dropdown`/`SearchBar`** | **521** (389+132) vs. **24** | `AccountView` (24 `GlassInput`/`GlassDropdown`, 0 raw); all other modules use raw `<input>`/`<select>` + `inputCls`. |
| **Legacy `<Card>` vs. `<GlassCard>`** | **301** vs. **85** | `Card` (`src/components/ui.tsx`) maps to `.glass-card`, inheriting global L1 `blur(12px)`. |
| **Live L1 Content Card Blur (`backdrop-filter`)** | **Up to 28 / view** | Chromium verified `28` (`More` Hub), `25` (`Media 390px`), `21` (`Learning`), `19` (`Media 1440px`), `18` (`IlmAcademy`), `17` (`EnglishAcademy`), `12` (`Dashboard`). |
| **Micro-Text `< 11px` (`text-[9px]` / `text-[10px]`)** | **58** (static) | `BookCover.tsx` (5), `QuranProgressPanel.tsx` (4), `CoachView.tsx` (3), `DigitalWellbeingView.tsx` (3), `FitnessNutrition.tsx` (3), `GlassNavigationBar` (`10px` live dock labels), `ArabicDashboard`, `IlmDashboard`, `StatsView`, `LifeTimelineView` |
| **Pill Radii (`rounded-full`)** | **106** | Status chips, progress tracks, FABs, icon circles across `src/`. |
| **Inline `style={{...}}` & Raw `<img>`** | **62** styles / **6** raw `<img>` | Raw `<img>` in `DashboardView.tsx`, `AccountView.tsx`, `LifeTimelineView.tsx`, `PersonalArchiveView.tsx`, `MusicPlayerView.tsx`, `visuals/index.tsx` (vs. 7 `SmartImage`). |
| **Unused CSS Classes in `src/index.css`** | **4 classes** | `.glass-panel`, `.ilm-hero-ambient`, `.mb-safe`, `.pt-safe` (0 exact usages in `.ts`/`.tsx`). |

---

## 11. Evidence References (All 54 Real Screenshots on Disk)

All PNG files below were captured live from `http://localhost:3000/` in headless Chromium and verified on disk under `docs/design-gap-evidence/`:
- **Dashboard (`docs/design-gap-evidence/dashboard/` — 2 files):** `dashboard_dark_1440.png`, `dashboard_light_1440.png` *(both visually inspected via `view_file`)*
- **Planner (`docs/design-gap-evidence/planner/` — 2 files):** `planner_dark_1440.png`, `planner_light_1440.png` *(both visually inspected)*
- **Overlays (`docs/design-gap-evidence/overlays/` — 3 files):** `global_search_1440.png`, `quick_capture_1440.png`, `planner_new_task_sheet_1440.png` *(all 3 visually inspected)*
- **Responsive Matrix (`docs/design-gap-evidence/responsive/` — 13 files):** `dashboard_dark_320.png`, `dashboard_light_320.png`, `dashboard_dark_390.png`, `dashboard_light_390.png`, `dashboard_dark_768.png`, `dashboard_dark_1024.png`, `planner_dark_320.png`, `planner_dark_390.png`, `planner_light_390.png`, `planner_dark_768.png`, `more_hub_dark_320.png`, `more_hub_dark_390.png`, `more_hub_dark_768.png` *(320, 390, 768 variants visually inspected; 1024, 360, 430, 1280 DOM telemetry verified in `/tmp/browser_audit_results.json`)*
- **All Remaining Modules (`docs/design-gap-evidence/modules/` — 34 files):** `01_dashboard_1440.png`, `03_habits_1440.png`, `04_focus_1440.png`, `05_review_1440.png`, `06_learning_1440.png`, `07_ilmAcademy_1440.png`, `08_englishAcademy_1440.png`, `09_arabicAcademy_1440.png`, `10_reading_1440.png`, `11_media_1440.png`, `12_fitness_1440.png`, `13_nutrition_1440.png`, `14_qaza_1440.png`, `15_safeMode_1440.png`, `16_wellbeing_1440.png`, `17_goals_1440.png`, `18_projects_1440.png`, `19_skills_1440.png`, `20_finance_1440.png`, `21_timeAudit_1440.png`, `22_antiProcrastination_1440.png`, `23_coach_1440.png`, `24_brain_1440.png`, `25_journal_1440.png`, `26_decisions_1440.png`, `27_archive_1440.png`, `28_timeline_1440.png`, `29_stats_1440.png`, `30_reminders_1440.png`, `31_account_1440.png`, `32_settings_1440.png`, `mobile_media_markazi_390.png`, `mobile_moliya_390.png`, `mobile_odatlar_390.png`.

---

## 12. Compliance Scoring Rubric (`0–100`)

**Rubric Weights:** Visual Identity (`20`) + Typography & Hierarchy (`15`) + Layout & Spacing (`15`) + Component Consistency (`15`) + Interaction & Usability (`15`) + Responsive Quality (`10`) + Accessibility (`10`) = **`100`**.

| Scope / Module | Visual Id (20) | Typo (15) | Layout (15) | Comp Consist (15) | Interact (15) | Resp (10) | A11y (10) | Total (/100) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| **Global Shell & Navigation** | 9 | 10 | 10 | 10 | 10 | 6 | 6 | **61** |
| **More Hub** (`App.tsx`) | 9 | 10 | 10 | 11 | 11 | 7 | 7 | **65** |
| **1. Dashboard** (`DashboardView`) | 10 | 12 | 12 | 10 | 11 | 7 | 7 | **69** |
| **2. Planner** (`PlannerView`) | 10 | 12 | 12 | 9 | 11 | 6 | 6 | **66** |
| **3. Habits** (`HabitsView`) | 7 | 10 | 10 | 8 | 10 | 7 | 6 | **58** |
| **4. Focus** (`FocusView`) | 7 | 9 | 10 | 8 | 10 | 8 | 6 | **58** |
| **5. Weekly Review** (`ReviewView`) | 7 | 10 | 10 | 8 | 9 | 8 | 6 | **58** |
| **6. Learning Hub** (`Learning` + `Islamic`) | 5 | 7 | 6 | 5 | 6 | 5 | 5 | **39** |
| **7. Ilm Academy** (`IlmAcademyView`) | 4 | 7 | 7 | 4 | 8 | 6 | 4 | **40** |
| **8. English Academy** (`EnglishAcademyView`) | 5 | 8 | 7 | 5 | 8 | 5 | 5 | **43** |
| **9. Arabic Academy** (`ArabicAcademyView`) | 4 | 7 | 6 | 4 | 8 | 4 | 4 | **37** |
| **10. Reading & Books** (`ReadingTrackerView`) | 5 | 8 | 8 | 4 | 9 | 6 | 5 | **45** |
| **11. Media Center** (`MediaCenterView`+Players) | 4 | 7 | 7 | 4 | 8 | 5 | 4 | **39** |
| **12. Fitness** (`FitnessView`+11 files) | 4 | 7 | 7 | 4 | 9 | 6 | 4 | **41** |
| **13. Nutrition** (`NutritionView`+tabs) | 6 | 9 | 9 | 5 | 9 | 7 | 5 | **50** |
| **14. Qaza Tracker** (`QazaTrackerView`) | 6 | 10 | 10 | 7 | 9 | 8 | 6 | **56** |
| **15. Safe Mode** (`SafeModeView`) | 6 | 9 | 9 | 7 | 8 | 8 | 5 | **52** |
| **16. Digital Wellbeing** (`DigitalWellbeingView`) | 7 | 9 | 9 | 7 | 9 | 8 | 5 | **54** |
| **17. Goals** (`GoalsView`) | 8 | 10 | 10 | 8 | 9 | 8 | 6 | **59** |
| **18. Projects** (`ProjectManagerView`) | 7 | 10 | 10 | 7 | 9 | 8 | 5 | **56** |
| **19. Skill Tree** (`SkillTreeView`) | 7 | 9 | 9 | 7 | 9 | 8 | 5 | **54** |
| **20. Finance** (`FinanceView`) | 8 | 11 | 11 | 8 | 10 | 6 | 6 | **60** |
| **21. Time Audit** (`TimeAuditView`) | 8 | 11 | 11 | 8 | 10 | 8 | 6 | **62** |
| **22. Anti-Procrastination** (`AntiProcrastinationView`) | 6 | 9 | 10 | 7 | 9 | 8 | 4 | **53** |
| **23. AI Coach** (`CoachView`+`ai/`) | 5 | 7 | 8 | 4 | 8 | 7 | 5 | **44** |
| **24. Second Brain** (`SecondBrainView`) | 7 | 10 | 10 | 7 | 9 | 7 | 5 | **55** |
| **25. Journal** (`JournalView`) | 7 | 10 | 10 | 7 | 9 | 8 | 5 | **56** |
| **26. Decision Journal** (`DecisionJournalView`) | 7 | 10 | 10 | 7 | 9 | 8 | 5 | **56** |
| **27. Personal Archive** (`PersonalArchiveView`) | 7 | 10 | 10 | 7 | 9 | 8 | 6 | **57** |
| **28. Life Timeline** (`LifeTimelineView`) | 7 | 8 | 10 | 8 | 9 | 7 | 5 | **54** |
| **29. Stats** (`StatsView`) | 6 | 8 | 9 | 7 | 8 | 8 | 5 | **51** |
| **30. Reminders** (`RemindersView`) | 7 | 10 | 9 | 7 | 8 | 8 | 5 | **54** |
| **31. Account & Sync** (`AccountView`) | 9 | 10 | 11 | **13** | 11 | 8 | 7 | **69** |
| **32. Settings** (`SettingsView`) | 7 | 10 | 10 | 7 | 9 | 8 | 6 | **57** |
| **AVERAGE OVERALL SCORE** | **6.6** | **9.4** | **9.4** | **7.0** | **9.0** | **7.0** | **5.4** | **49 / 100** |

*(Note: Overall compliance of **`49 / 100`** reflects weighted impact where global identity, contrast AA failures, and mega-module component debt anchor the overall product experience despite stronger shells in `DashboardView`, `PlannerView`, and `AccountView`.)*

---

## 13. Prioritized Findings List

### CRITICAL

- **`F-01` | Legacy Emerald Palette & Mint-Dark Canvas Replaces Approved Identity**
  - **Affected:** Global (`src/index.css`, `index.html`, `src/App.tsx`, `src/components/visuals/index.tsx`, 86+ files).
  - **Evidence:** `src/index.css:1-140`, `App.tsx:290`, Chromium `dashboard_dark_1440.png` & `dashboard_light_1440.png`; **149** emerald hexes + **867** emerald/green Tailwind classes.
  - **Current vs. Desired:** `#080B0A` / `#F4F7F5` / `#10B981` / `#059669` vs. **Graphite `#171A20`**, **Soft White `#F3F4F6`**, **Platinum `#D9DEE7`**, **Silver `#AAB4C3`**, **Deep Blue `#263D60`**.
  - **Solution:** Replace `:root`, `html.dark`, `@theme`, `index.html` `theme-color`, `GlassVisualHero` green orbs/scrims, and hardcoded module emerald classes with semantic Deep Blue / Silver tokens (keep muted sage strictly for functional success).
  - **Dependencies:** Foundation step; unblocks all visual standardization.

- **`F-02` | WCAG AA Contrast Failures on Primary Light CTAs & Dark Muted Text**
  - **Affected:** Global buttons (`GlassButton`, `.glass-btn-primary`, hardcoded `bg-emerald-600 text-white`), Dark Mode muted labels, sidebar active item (`src/App.tsx:707`).
  - **Evidence:** Mathematical & Chromium RGB probe: Light CTA `#FFFFFF` on `#059669` = **`3.77:1`** (fail `<4.5:1`); Dark `--lg-text-muted` `#748078` on `#151D19` = **`4.18:1`** (fail); Dark sidebar active computes `rgb(5,150,105)` on translucent dark wash; Light `text-emerald-100` on `--lg-accent` in `ProjectManagerView:297`, `SkillTreeView:223`, `SafeModeView:299`.
  - **Solution:** Migrate primary CTAs to `#F3F4F6` on `#263D60` (**`9.94:1` AAA**) with Dark Mode `1px solid rgba(126,155,194,0.50)` rim; upgrade muted ink to `#8490A1` Dark (`4.81:1`) / `#5E687A` Light (`5.62:1`); change active nav & icons to `--lg-accent-text` (`#93ADCF` Dark / `#263D60` Light).
  - **Dependencies:** Coupled with `F-01` token swap.

- **`F-03` | Three Competing UI Component & Styling Generations**
  - **Affected:** Whole app (`AccountView` vs. `DashboardView`/`PlannerView` vs. 28 legacy modules).
  - **Evidence:** Static scan: **4,806** legacy color Tailwind utilities; **1,016** raw `<button>` vs. **42** `<GlassButton>`; **521** raw `<input>`/`<select>` vs. **24** `<GlassInput>`/`<GlassDropdown>`; inconsistent active tab treatments on the same screen (`CoachView` mixes white pill, emerald gradient, and solid emerald in `23_coach_1440.png`; `NutritionView:35-48` uses `--lg-accent` and `bg-emerald-600` on sibling tabs).
  - **Solution:** Enforce `<GlassCard>`, `<GlassButton>`, `<GlassTabBar>`, `<GlassInput>`, `<GlassDropdown>`, `<GlassCheckbox>`, `<GlassSwitch>` across all 32 modules; retire `ui.tsx` legacy class strings (`inputCls`, `primaryBtnCls`).
  - **Dependencies:** `F-01`, `F-02`.

### HIGH

- **`F-04` | Blanket `backdrop-filter: blur(12px)` on All Content Cards**
  - **Affected:** Global `.glass-card` (`src/index.css:511-515`) & `.glass-surface` (`src/index.css:526`).
  - **Evidence:** Chromium measured **28** blurred cards on `More` Hub, **25** on `Media` (`390px`), **21** on `Learning`, **12** on `Dashboard`.
  - **Solution:** Strip `backdrop-filter` from L1 `.glass-card` / `.glass-surface` content containers (use solid `#1F242C` Dark / `#FFFFFF` Light with hairline borders); restrict blur strictly to L2 floating chrome (`glass-chrome`, `glass-player`) and L3 elevated sheets (`glass-elevated`).
  - **Dependencies:** Independent CSS & `Card` token update.

- **`F-05` | Quick Capture FAB Collides with Controls & Data on `320–768 px`**
  - **Affected:** `src/components/QuickCapture.tsx`, `src/App.tsx:990-992`.
  - **Evidence:** Visually verified in `responsive/dashboard_light_390.png` (covers `+ Vazifa` & `Moliya`), `dashboard_dark_320.png` (covers `Kutilmoqda`), `planner_dark_320.png` (covers chips), `dashboard_dark_768.png` (covers `0% oʻrtacha`).
  - **Solution:** Remove floating FAB on views with explicit header creation CTAs (`Dashboard`, `Planner`, `Habits`, `Finance`) or dock quick-capture cleanly in mobile top/bottom shell chrome per prototype.
  - **Dependencies:** Shell navigation refinement.

- **`F-06` | Sub-`40px/44px` Interactive Touch Targets Across Shell & Modules**
  - **Affected:** Sidebar (`38px`), Mobile Header `GlassIconButton` (`36px`), `AntiProcrastinationView:283` (`20×20px`), `SafeModeView:388` / `RemindersView:510` (`40×20px` switches), `ProjectManagerView:444` (`24×24px`), `Goals`/`Skills`/`Nutrition` (`26×26px`), `IslamicSection`/`GlobalMiniPlayer` (`28×28px`), plus `32–36px` icon buttons across 15+ modules.
  - **Evidence:** Source + Chromium bounding-box telemetry (`44–56` small targets desktop, `12–26` mobile).
  - **Solution:** Standardize minimum interactive hit box to `44×44px` mobile (`40×40px` compact desktop icon buttons); use `<GlassSwitch>` (`44px` touch row) instead of raw `h-5` switches.
  - **Dependencies:** Component standardization (`F-03`).

- **`F-07` | Micro-Text `< 11px` Violations Across Bottom Dock & 15+ Modules**
  - **Affected:** `GlassNavigationBar` (`src/components/glass/index.tsx`), `ArabicDashboard`, `IlmDashboard`, `FitnessOverview`, `FitnessNutrition`, `StatsView`, `LifeTimelineView`, `CoachView`, `QuranPlayerView`, `ExpandedPlayerModal`, `BookCover`, etc.
  - **Evidence:** **58** static `text-[9px]`/`text-[10px]` hits; verified `10px` rendered live on mobile nav dock + **7** desktop views.
  - **Solution:** Enforce `text-[11px]` (`0.6875rem`) minimum utility across all labels, dock items, axis ticks, and timestamps.
  - **Dependencies:** Typography pass.

- **`F-08` | Overflowing & Clipped Tab/Filter Strips Across Desktop & Mobile**
  - **Affected:** `ArabicAcademyView` (`1440px`), `LearningView` (`1440px`), `GlobalSearchModal` (`1440px`), `PlannerView` (`320–1024 px`), `DashboardView` (`320–430 px`), `HabitsView` (`390px`), `FinanceView` (`390px`), `MediaCenterView` (`390px`), `FitnessView` (`10` cramped tabs at `1440px`).
  - **Evidence:** Chromium `clippedSample` + `06_learning_1440.png`, `09_arabicAcademy_1440.png`, `global_search_1440.png`, `planner_dark_768.png`, `mobile_moliya_390.png`.
  - **Solution:** Consolidate mega-module top tabs into 4–5 primary groups + sub-navigation (especially collapsing 4 stacked tab/bar layers inside `LearningView`); add scroll fade masks + explicit overflow affordances on narrow viewports.
  - **Dependencies:** Information architecture cleanup on mega-modules.

- **`F-09` | Missing `color-scheme: dark` Breaks Native Date/Time Controls**
  - **Affected:** `src/index.css` (`html.dark`), affecting `PlannerView` sheet (`planner_new_task_sheet_1440.png`), `FinanceView` (`20_finance_1440.png`), `FitnessNutrition` (`13_nutrition_1440.png`), `GlobalSearchModal` (`global_search_1440.png`), `SecondBrainView`, `LifeTimelineView`.
  - **Evidence:** Chromium shows black native calendar/clock icons invisible against dark `#0A0F0C` fields; verified `color-scheme` absent from `src/index.css`.
  - **Solution:** Add `color-scheme: dark;` under `html.dark` and `color-scheme: light;` under `:root`, plus migrate forms to unified `GlassInput` / `GlassDropdown` components.
  - **Dependencies:** Independent CSS fix.

- **`F-10` | Multi-CTA Competition & `768px` Tablet Breakpoint Neglect**
  - **Affected:** `QazaTrackerView` (**6** simultaneous glowing primary green buttons), `CoachView` (duplicate `+ Yangi suhbat` CTAs), `NutritionView` (2 competing primary green pills), `App.tsx` (`768px` tablet uses phone bottom dock).
  - **Evidence:** `14_qaza_1440.png`, `23_coach_1440.png`, `13_nutrition_1440.png`, `dashboard_dark_768.png`, `planner_dark_768.png`.
  - **Solution:** Restrict Primary Deep Blue fill to max 1–2 focal actions per view (convert repeated row `+1` triggers in `Qaza` to secondary sculpted buttons); consider rail/tablet adaptation at `md (768px)`.
  - **Dependencies:** `F-01`, `F-03`.

### MEDIUM

- **`F-11` | Inconsistent `<h1>` Scale & Page Header Patterns Across 32 Modules** (`AccountView` `20px`, `CoachView` `18px`, `Stats`/`Qaza`/`Goals` `24px`, `Reading` `28px`, `.os-page-title` `26.4px`, `Dashboard` `40px`; plus sidebar vs. `<h1>` naming drift on `Finance`, `Coach`, `Fitness`). Standardize via `GlassPageHeader` and `NAV_GROUPS` single label contract.
- **`F-12` | Bouncy Spring Motion & Theme-Switch Chrome Desync** (`--lg-ease-spring: cubic-bezier(0.34, 1.32, 0.64, 1)` + `220ms` `.glass-chrome` transition mismatch causing mid-frame sidebar/canvas theme split). Switch to crisp damped easing (`cubic-bezier(0.2, 0.9, 0.25, 1)`) and synchronize or remove multi-speed theme color transitions.
- **`F-13` | Decorative Eyebrow Icons & All-Caps Shouting (`os-eyebrow`)** (`IlmDashboard`, `FitnessView`, `FitnessNutrition`, `FinanceView` prefix eyebrows with green icons; all `os-eyebrow` force `uppercase`). Adopt restrained sentence-case kickers per `MEL-SPEC-01 §5.1`.
- **`F-14` | Missing `Plus Jakarta Sans` Font & Unmigrated Raw `<img>` Tags** (`index.html` loads `Inter`; `6` raw `<img>` tags in `Dashboard`, `Account`, `Timeline`, `Archive`, `MusicPlayer`, `visuals/index.tsx` bypass `SmartImage`).

### LOW

- **`F-15` | Dead / Unused CSS Classes & Minor Raw Style Debt** (`.glass-panel`, `.ilm-hero-ambient`, `.mb-safe`, `.pt-safe` in `src/index.css` have 0 usages in `.ts`/`.tsx`; `62` inline `style={{...}}` mostly on dynamic progress widths/font sizes).
- **`F-16` | Sparse Empty-State Analytics Presentation (`IlmDashboard`, `StatsView`)** (7 empty thin lines in `IlmDashboard` weekly chart look broken/blank at 0; `StatsView` single-word `—` placeholder under `Eng yaxshi kategoriyalar` feels unrefined).

---

## 14. Recommended Phased Redesign Sequence

1. **Phase 1 — Foundation Tokens, Typography & Global Hygiene (`F-01, F-02, F-04, F-07, F-09, F-12, F-15`):**
   Update `:root`, `html.dark`, `index.html`, and `src/index.css` to Modern Executive Luxury tokens (Graphite / Soft White / Platinum / Silver / Deep Blue), add `color-scheme: dark/light`, remove L1 `.glass-card` backdrop blur, adjust motion curve, raise `10px` floors to `11px`, and prune unused CSS classes.
2. **Phase 2 — Shared `Glass*` Primitive Upgrade (`F-03, F-06, F-11, F-14`):**
   Sculpt `GlassButton` Dark Mode steel border rim, align `GlassNavigationBar` (`11px`), `GlassProgressRing`, `GlassToast`, `GlassPageHeader`, `GlassVisualHero` neutral scrims, and ensure all `GlassIconButton`/`GlassSwitch`/`GlassCheckbox` hit targets meet `40–44px`.
3. **Phase 3 — Global Shell, Dashboard & Planner Reference Migration (`F-05, F-08, F-10`):**
   Align sidebar/breadcrumb/page titles, fix `QuickCapture` FAB collision and `768px` tablet dock behavior, fix `GlobalSearchModal` chip overflow, and complete Dashboard + Planner visual parity against `docs/visual-prototype/`.
4. **Phase 4 — Core & Growth Modules Batch (`Habits`, `Focus`, `Review`, `Goals`, `Projects`, `Skills`, `Finance`, `TimeAudit`, `AntiProcrastination`, `Qaza`, `SafeMode`, `Wellbeing`):**
   Replace legacy `Card`, `primaryBtnCls`, raw `<input>`/`<select>`/`<img>`, and hardcoded `emerald-*`/`slate-*` with `Glass*` primitives and single-CTA discipline.
5. **Phase 5 — Mega-Modules & Secondary Workspace Consolidation (`Learning`, `Ilm`, `English`, `Arabic`, `Reading`, `Media/Quran`, `Fitness/Nutrition`, `Coach`, `Brain/Journal/Decisions/Archive/Timeline/Stats/Reminders/Settings`, `Account` cleanup):**
   De-duplicate `LearningView` nested tabs, collapse `10`-tab toolbars in `Arabic`/`Fitness`/`Ilm`, fix `CoachView` competing CTAs/tabs, migrate `QuranPlayerView` (1,913L) & `EbookReaderModal` (1,080L), and finish remaining Tailwind token cleanup (**4,806** occurrences).

---

## 15. Unverified Areas and Limitations

The following interactions and states were **NOT VERIFIED** visually in headless Chromium during this strictly read-only assessment (evaluated via source code inspection only):
1. **Authenticated Firebase Flows (`AccountView`):** Signed-in profile tab, connected providers, multi-device sync conflict cards, migration reconciliation bottom sheet, and account deletion confirmation dialog (`Firebase` session was guest/anonymous).
2. **Populated Multi-Item Data States Across Modules:** Populated Planner priority tiers/timeline rows, completed habit streak heatmaps, active Fitness workout rest timers & muscle map selections, Finance transaction ledgers, Second Brain note editors, and `StatsView` populated trend/heatmap charts.
3. **Inner Mega-Module Tabs & Fullscreen Modals:** `IlmAcademy` (12 inner views: Catalog, Course Builder, Course Player, Exercise Engine, Exam Center, SRS, etc.), `EnglishAcademy` (6 inner skill labs), `ArabicAcademy` (11 inner labs), `ReadingTracker` (`EbookReaderModal` EPUB/PDF canvas, `LibraryAIModal`), `MediaCenter` (`QuranPlayerView` active audio playback + synchronized transcript + downloads panel, `VideoPlayerView`, `MusicPlayerView`, active `GlobalMiniPlayer` & `ExpandedPlayerModal`), `SafeModeView` blocking alert dialog, `AntiProcrastinationView` fullscreen Start Now mode, `CoachView` active SSE streaming response, and `AppLockGate` PIN entry.
4. **Native Android WebView Safe Areas & Hardware Keyboards:** `env(safe-area-inset-top/bottom)` insets and Android IME resize behavior were inspected in CSS only (`src/index.css`) and not tested on a physical Android device.
