# MY LIFE OS — Stage 2 Motion Design Foundation
## Comprehensive Architecture Audit & Implementation Roadmap

**Project ID:** `MLO-CELG-STAGE-02-AUDIT`  
**Mode:** Strictly Read-Only Audit & Planning (Zero source changes, zero dependency changes, prototype not built)  
**Authoritative Spec:** `docs/CINEMATIC_EXECUTIVE_LIQUID_GLASS_SPEC.md` (`MLO-CELG-SPEC-01`)  
**Prior Stage Baselines:** `docs/MLO-CELG-STAGE-01-COMPLETION-REPORT.md`, `docs/MLO-GLOBAL-WALLPAPER-01-COMPLETION-REPORT.md`  
**Historical Context (Visual Identity Superseded):** `docs/DESIGN_SYSTEM_IMPLEMENTATION_BLUEPRINT.md`, `docs/DESIGN_GAP_ASSESSMENT.md`, `docs/MODERN_EXECUTIVE_LUXURY_DESIGN_SPEC.md`

---

## 1. Current Motion Architecture Inventory

Verified directly against `package.json`, `src/index.css` (`1,764` lines), `src/components/glass/index.tsx` (`1,368` lines), `src/components/ui.tsx` (`168` lines), `src/App.tsx` (`1,045` lines), and all TSX/TS files under `src/`:

### 1.1 Dependencies (`package.json`)
- **Third-party animation libraries:** **None** (`framer-motion`, `@react-spring/*`, `gsap`, `lottie-web`, and `@formkit/auto-animate` are absent).
- **Rendering stack:** React `19.0.1`, Vite `8.3.0`, Tailwind CSS `4.3.3` (`@tailwindcss/vite`), `lucide-react` `0.546.0`.
- **Assessment:** Zero unnecessary animation dependencies exist in `package.json`.

### 1.2 CSS Motion Tokens & Curves (`src/index.css:356–359`)
| Token | Current Value | Usage Status |
|---|---|---|
| `--lg-ease` | `cubic-bezier(0.22, 1, 0.36, 1)` | Primary exponential-out deceleration curve across sheets, collapsibles, bars, cards |
| `--lg-ease-spring` | `cubic-bezier(0.22, 1.18, 0.32, 1)` | Re-calibrated down from `1.32` overshoot in Stage 1; still imparts `18%` overshoot on `.glass-card`, `.lg-droplet`, `.glass-btn-*`, `.os-chip`, `GlassSwitch`, `GlassNavigationBar`, `GlassTabBar`, `QuickCapture` |
| `--lg-duration` | `180ms` | Default transition duration for inputs, borders, hover shadows |
| `--lg-theme-duration` | `180ms` | Light/Dark theme transition duration on `body` and glass surfaces |

### 1.3 CSS `@keyframes` & Class Usage (`src/index.css:1410–1643` + `src/`)
16 `@keyframes` definitions exist in `src/index.css`:

| Keyframe / Class | Spec / Timing | Animated Properties | Live JSX / Component Usage Count |
|---|---|---|---|
| `sheetSlideUp` / `.animate-sheet-up` | `220ms var(--lg-ease) both` | `translate3d(0,24px,0)` + `opacity` | `6` (`GlassBottomSheet`, `GlassToast`, `QuickCapture`, `AudioPlayerDock`) |
| `sheetSlideDown` / `.animate-sheet-down` | `160ms ease-in both` | `translate3d(0,24px,0)` + `opacity` | `2` (`GlassBottomSheet`, `QuickCapture`) |
| `fadeIn` / `.animate-fade-in` | `180ms ease-out both` | `opacity` | `7` (scrims, `GlassTooltip`, inline errors) |
| `fadeOut` / `.animate-fade-out` | `140ms ease-in both` | `opacity` | `4` (scrims via `usePresence`) |
| `viewEnter` / `.animate-view-enter` | `240ms var(--lg-ease) backwards` | `opacity`, `translate3d(0,10px,0) scale(0.992)` | `3` (`App.tsx:813` `<main>`, `GlobalMiniPlayer:70`, `ExpandedPlayerModal:116`) |
| `dialogScaleIn` / `.animate-dialog-in` | `180ms var(--lg-ease-spring) both` | `opacity`, `translate3d(0,8px,0) scale(0.96)` | `3` (`GlassDialog`, `GlobalSearchModal`, inline dialogs) |
| `dialogScaleOut` / `.animate-dialog-out` | `140ms ease-in both` | `opacity`, `translate3d(0,4px,0) scale(0.97)` | `2` (`GlassDialog`, `GlobalSearchModal`) |
| `menuRevealIn` / `.animate-menu-in` | `160ms var(--lg-ease-spring) both` | `opacity`, `translate3d(0,-4px,0) scale(0.97)` | `1` (`GlassMenu`) |
| `menuRevealOut` / `.animate-menu-out` | `120ms ease-in both` | `opacity`, `translate3d(0,-3px,0) scale(0.97)` | `1` (`GlassMenu`) |
| `emptyRise` / `.animate-empty-rise` | `220ms var(--lg-ease) both` | `opacity`, `translate3d(0,6px,0)` | `3` (`ui.tsx` `EmptyState`, `PlannerView`) |
| `popIn` / `.animate-pop-in` | `180ms var(--lg-ease-spring) both` | `opacity`, `scale(0.8 -> 1)` | `5` (`GlassCheckbox`, `GlassSearchBar` clear icon, badges) |
| `shakeSoft` / `.animate-shake-soft` | `220ms ease-in-out both` | `translate3d(±3px,0,0)` | `3` (`GlassInput` error, `GlassToast` danger) |
| `barGrowY` / `.animate-bar-grow` | `240ms var(--lg-ease) both` | `scaleY(0 -> 1)`, `opacity` | `1` (Weekly momentum bars) |
| `glassShimmer` / `.glass-skeleton` | `1.35s ease-in-out infinite` | `background-position` (`220% -> -100%`) | CSS component (`GlassSkeleton`) |
| `aiPulse` / `.ai-stream-cursor` | `900ms ease-in-out infinite` | `opacity` (`0.35 <-> 1`) | CSS class (AI streaming cursor) |
| `glassSpin` / `.glass-spinner` | `750ms linear infinite` | `rotate(360deg)` | CSS class (`GlassButton` loading, `GlassLoadingIndicator`) |
| Tailwind `animate-spin` | `1s linear infinite` | `rotate(360deg)` | `21` (`Loader2` buttons/players across modules) |
| Tailwind `animate-pulse` | `2s cubic-bezier(...) infinite` | `opacity` | `5` (`CoachView.tsx:1323–1325` typing dots, `1406` mic active) |

### 1.4 React Motion Lifecycle & Custom Hooks (`src/components/glass/index.tsx`)
- **`usePresence(open, exitDurationMs = 180)` (`lines 157–170`):** Delays unmounting on close via `window.setTimeout` (`190ms` in `GlassBottomSheet`, `170ms` in `GlassDialog` and `GlobalSearchModal`, `140ms` in `GlassMenu`, `180ms` in `QuickCaptureFAB`). Cleans up timers on re-open/unmount.
- **`useSlidingIndicator(activeKey)` (`lines 175–211`):** Measures active item rect (`offsetLeft`, `offsetTop`, `offsetWidth`, `offsetHeight`) in `useLayoutEffect` + `ResizeObserver` (`disconnect()` cleanup verified). Positions indicator via `translate3d(x, y, 0)` with inline `width`/`height` in `GlassNavigationBar` (`duration-280`) and `GlassTabBar` (`duration-260`).
- **`GlassAnimatedNumber` (`lines 847–891`):** Runs `requestAnimationFrame` (`420ms` `easeOutCubic`), cleans up via `cancelAnimationFrame`, checks `(prefers-reduced-motion: reduce)` inside `useEffect`.
- **`useDialogA11y` (`lines 36–148`):** Stacked modal registry, focus trap, Escape handling, body scroll lock, focus restoration using cancelled `rAF`.

### 1.5 Transitions, Routing, Theme, & Listeners
- **View/Route Transition (`src/App.tsx:601, 809–813`):** `<main key={section}>` unmounts and remounts the active module on every navigation change, applying `.animate-view-enter` (`240ms`), simultaneously firing `window.scrollTo({top: 0, behavior: 'smooth'})` (`line 601`).
- **Tailwind Transition Hygiene (`src/` scan):**
  - **`32` `transition-all` occurrences** across `22` files (including core components: `App.tsx` ×2, `glass/index.tsx` ×2 on `GlassSwitch` and `GlassCheckbox`, `Books/AudioPlayerDock.tsx` ×2, `DashboardView.tsx` ×4, `PlannerView.tsx` ×3, `IlmDashboard.tsx` ×2, `BooksStatsPanel.tsx` ×2, plus 15 module files).
  - **`8` `transition-[width]`** occurrences (live audio/goal progress bars in `GlobalMiniPlayer:76`, `ExpandedPlayerModal:261`, `QuranPlayerView:1613`, `QuranProgressPanel:167`, `QuranDownloadsPanel:140,389`, `PlannerView:467`, `DashboardView:429`).
  - **`2` `transition-[bottom]`** occurrences (`QuickCapture.tsx:191`, `App.tsx:1034` offline banner).
  - **`1` `transition-[stroke-dashoffset]`** occurrence (`GlassProgressRing`, `glass/index.tsx:962`).
  - **`170` `transition-colors`**, **`38` `transition-transform`**, **`5` `transition-opacity`**.
  - **Custom Tailwind v4 durations:** Verified via `dist/assets/index-*.css` that Tailwind v4 dynamically compiles all used custom values (`duration-180`, `220`, `250`, `260`, `280`, `350`, `400`).
- **Theme Transitions (`src/index.css:686, 760–833, 1169–1191` & `App.tsx:281–298`):** `html.dark` toggles synchronously via `classList.toggle('dark')`. `body` and glass surface classes transition `background-color` / `border-color` / `box-shadow` over `180ms`, while `.lg-canvas::before` wallpaper/veil swaps immediately and inner child colors/gradients snap in frame 1.
- **`visibilitychange` Listeners (`src/`):** `5` listeners exist (`App.tsx` daily reset, `FocusView` timer, `playbackService` audio lifecycle) — **none** govern or pause continuous CSS animations (`animate-pulse`, `.glass-spinner`, `.glass-skeleton`, `.ai-stream-cursor`).
- **Scroll Behavior:** `5` programmatic smooth scroll calls (`App.tsx:601`, `CoachView:233`, `FitnessCoach:71`, `QuranPlayerView:351,359`).
- **Reduced Motion (`src/index.css:1736–1763`):** Disables animations on listed `.animate-*` classes + `.glass-spinner`/`.glass-skeleton`/`.ai-stream-cursor`, removes transitions on `.glass-collapsible`, and sets `transition-duration: 0.01ms !important` on `*`.

---

## 2. Existing Implementation Strengths

1. **Lean Native Runtime:** Zero heavy external animation runtimes; CSS keyframes + Web Animations / React hooks avoid adding JS bundle bloat on top of the existing `3.5 MB` main chunk.
2. **Compositor-First Keyframes:** All 13 non-infinite transition keyframes animate exclusively `transform: translate3d(...) scale(...)` and `opacity` — avoiding `top/left/height/width` keyframes.
3. **Overlay Exit Lifecycle Already Designed:** `usePresence` + `useDialogA11y` cleanly prevent premature DOM unmounting on dialogs, sheets, and menus while preserving Escape and focus restoration semantics.
4. **Stage 1 GPU Protections In Place:** Removed `background-attachment: fixed`, retired `#lg-liquid-refract` SVG turbulence filter, capped blur radii (`L1 8px`, `L2 18–24px`, `L3 26px`), enforced nested `backdrop-filter: none`, and added `contain: layout style` on `.glass-card-interactive`.
5. **Layout Grid Collapsibles:** `.glass-collapsible` (`src/index.css:1016–1031`) uses CSS `grid-template-rows: 0fr -> 1fr` + `opacity` rather than legacy `max-height` hacks.
6. **Hardware-Measured Pill Indicator:** `useSlidingIndicator` uses `ResizeObserver` + `translate3d` for sliding tabs and bottom dock pills without polling.

---

## 3. Technical and Visual Gaps

1. **No Tiered Motion Token Architecture:** Only 4 motion variables (`--lg-ease`, `--lg-ease-spring`, `--lg-duration`, `--lg-theme-duration`) exist. Micro-interactions, components, spatial handoffs, and cinematic sequences share an ad hoc pool of inline Tailwind durations (`150`–`400ms`).
2. **Overshoot Curve Misapplied to Controls (`--lg-ease-spring`):** `cubic-bezier(0.22, 1.18, 0.32, 1)` (`18%` overshoot) drives hover/active states on `.glass-card`, `.glass-btn-primary/secondary/ghost`, and `.os-chip` (`src/index.css:771, 911, 946, 971, 1297`). Executive M1 controls feel slightly floaty/bouncy rather than decisive and taut.
3. **Incomplete `prefers-reduced-motion` Coverage (`src/index.css:1736–1763`):**
   - Tailwind's **`.animate-spin` (`21` usages)** and **`.animate-pulse` (`5` usages in `CoachView`)** are **omitted** from the reduced-motion block, so infinite spinning/pulsing keeps running even when reduced motion is enabled.
   - Five `scrollIntoView({ behavior: 'smooth' })` / `window.scrollTo({ behavior: 'smooth' })` calls do not check `prefers-reduced-motion`.
   - `GlassAnimatedNumber` reads `matchMedia` only inside the trigger effect; `GlassProgressRing` (`stroke-dashoffset`) still transitions continuously during rapid increments.
4. **Layout & Paint Triggers (`32` `transition-all`, `10` geometry transitions, `5` `filter` transitions):**
   - `GlassSwitch` (`glass/index.tsx:796`) and `GlassCheckbox` (`glass/index.tsx:827`) use `transition-all`.
   - `AudioPlayerDock:298` uses `fixed transition-all duration-250` across `inset-0` / `bottom-[...]` geometry states — triggering full viewport layout/paint recalculation during expansion.
   - `QuickCaptureFAB:191` and Offline Banner (`App.tsx:1034`) animate `transition-[bottom]` (triggers layout reflow on every frame when mini-player toggles).
   - `8` audio/task progress bars animate `width` (`transition-[width]`) instead of compositor-friendly `transform: scaleX(...)` (`GlassProgressBar` already uses `scaleX`).
   - `.glass-btn-primary`, `.glass-btn-danger`, `.os-chip-active`, and `.lg-droplet` button states animate `box-shadow` and `filter: brightness(...)`, creating extra rasterization work on mobile GPUs.
5. **Exit Transition Gaps:** `GlobalMiniPlayer`, `ExpandedPlayerModal`, `GlassToast`, and `GlassTooltip` return `null` immediately instead of using `usePresence`, causing abrupt pop-out exits that break spatial continuity.
6. **Navigation Remount vs. Smooth Scroll Race (`App.tsx:601, 810`):** `<main key={section}>` mounts `.animate-view-enter` (`240ms`) concurrently with `window.scrollTo({ top: 0, behavior: 'smooth' })` when scrolled down — producing conflicting vertical motion vectors and zero directional awareness between peer tabs (`Asosiy` ↔ `Vazifalar`) vs hierarchical sub-routes (`More` → detail via `GlassBackBar`).
7. **Sliding Pill Width Snap (`useSlidingIndicator`):** Only `transform` (`translate3d`) transitions on the floating droplet indicator (`GlassNavigationBar:413`, `GlassTabBar:475`), causing pill widths to jump abruptly on tabs with varying label lengths (especially accented by 15–35% longer Uzbek labels). Also absent from the desktop sidebar (`App.tsx:702–716`).
8. **Light↔Dark Theme Transition Split:** `.lg-canvas::before` wallpaper & `--lg-wallpaper-veil` swap instantaneously while glass chrome (`glass-chrome`, `glass-card`, `glass-elevated`) lags `180ms` on `background-color` and `border-color`, while module borders/text snap immediately.
9. **Ambient Motion & `visibilitychange` Governance Missing:** Infinite `.glass-skeleton`, `.ai-stream-cursor`, and `CoachView` `animate-pulse` never pause when the tab is backgrounded (`visibilitychange`), and no governed M4/ambient layer exists for subtle optical cauldron/caustic depth.

---

## 4. Four-Tier Motion Architecture Proposal

A disciplined four-tier system (**M1–M4**) plus a **Governed Ambient** cross-tier capability keeps motion fast, meaningful, and hierarchically scaled to visual mass:

| Tier | Purpose & Scope | Duration Range | Timing / Spring Character | Entry Pattern | Exit Pattern | Trigger Conditions | Interruption Behavior | Reduced-Motion Alternative | Performance Constraints |
|---|---|---|---|---|---|---|---|---|---|
| **M1 — Micro-interactions** | Buttons, icon buttons, switches, checkboxes, chips, focus rings, inline validation errors, active icons | `90ms – 150ms` *(status shake `200ms`)* | **Taut / Crisp:** `cubic-bezier(0.2, 0.85, 0.3, 1)` (zero bounce for CTAs/chips); subtle `1.04` snap only on switch thumb / check glyph | Immediate pointer/keyboard state (`scale(0.97)` press, `translate3d(0,-1px,0)` hover) | Instant spring release (`120ms`) | `:hover` (pointer fine only), `:active`, `:focus-visible`, `checked`/`aria-pressed` change | CSS transition automatically retargets mid-flight on compositor (`transform`/`opacity`) | Instant state swap (`0.01ms`); rely on border contrast, background tint, checkmark, `2px` focus outline | **Zero `transition-all`**, zero animated `filter` on blurred parents, no `box-shadow` animation on >3 elements |
| **M2 — Component Motion** | Cards, `GlassDialog`, `GlassBottomSheet`, `GlassMenu`, `GlassCollapsible`, `GlassToast`, `GlassTooltip`, progress bars, `GlassAnimatedNumber` | `150ms – 240ms` *(animated KPI counter `360ms`)* | **Damped Executive Settle:** `cubic-bezier(0.22, 1, 0.36, 1)`; light spring `cubic-bezier(0.22, 1.06, 0.36, 1)` reserved strictly for dialogs/menus | Scrim fade + panel `translate3d` / `scale(0.96->1)` or `sheetSlideUp` (`20px`); `scaleX` progress | Reversible `usePresence` exit (`20–40ms` faster than entry: `120–170ms`) + scrim fade-out | Open/close state change, data/progress update, error validation | **Interruptible:** Re-opening during `closing` cancels unmount timer immediately and transitions smoothly from current CSS state | Instant appear/disappear (`opacity` crossfade `<=100ms` or immediate); numeric counters snap directly to target value | Strict `usePresence` cleanup; progress fills use `transform: scaleX(...)`; cap concurrent blurred L2/L3 entering panels |
| **M3 — Spatial Transitions** | Route/section changes (`main`), peer vs drill-down depth (`GlassBackBar`), sliding indicators (`GlassNavigationBar`, `GlassTabBar`, sidebar), `Mini <-> Expanded` player morph, `QuickCaptureFAB` dock clearance | `200ms – 300ms` | **Weighted Fluidity:** `cubic-bezier(0.22, 1, 0.36, 1)` | Vertical depth enter (`8px`, `0.994->1`) on drill-down; gentle directional cross-slide (`±12px`) on peer tabs; `translate3d` pill glide | Exit current overlay/player smoothly via `usePresence` before unmount | Route change (`section`), tab change, `expandedOpen` toggle, `hasMiniPlayer` dock shift | New navigation immediately aborts in-flight timer/rAF and adopts new target key cleanly; scroll resets **immediately** (`behavior: 'auto'`) on section change before entry animation | Immediate view switch / subtle `<=120ms` opacity fade only (`translate: 0`); `scrollTo` forced `auto`; indicator snaps cleanly | Never combine heavy `blur()` animation with full-viewport `translate3d`; dock shifts use `transform: translate3d` (never `transition-[bottom]`) |
| **M4 — Cinematic Motion** | Non-blocking initial shell reveal (cold boot hero/bento settle), synchronized Light↔Dark theme choreography, flagship hero atmospheric settles | `280ms – 420ms` *(theme swap `180ms`)* | **Architectural Glide:** `cubic-bezier(0.16, 1, 0.3, 1)` (long serene deceleration tail) | Staggered top-down fade+rise (`<=4` visible slots, `35ms` step, capped `<=120ms` delay total) on **initial mount only** | None on route switch (does not block interaction) | First authenticated/guest paint after `!state` loader clears; explicit Light/Dark toggle | User tap/scroll/navigation immediately takes precedence (non-blocking `pointer-events: auto` throughout) | Zero stagger, zero hero scale/translate; clean instant or `100ms` opacity theme fade | Runs once per boot (never re-runs per tab switch); GPU `transform`/`opacity` only; total reveal `<420ms` |
| **Governed Ambient (Cross-Tier)** | Subtle optical caustic sheen drift on hero L3 / `obsidian`/`platinum` highlight breath, active focus/recording status indicator, skeleton shimmer | `3.5s – 12s` ambient cycle; `1.4s` shimmer | Linear or symmetric `ease-in-out` | Smooth opacity ramp `0 -> target` (`400ms`) | Immediate pause on hide (`animation-play-state: paused`) | Active focus session, AI streaming, skeleton loading, idle foreground L3 hero highlight | **Auto-pauses immediately** when `document.hidden === true` (`visibilitychange`), modal covers screen, or low-battery/reduced-motion active | **Completely disabled (`animation: none`)**; replaced by static hairline rim, static accent dot, or explicit text badge (`Ishlayapti` / `Tinglamoqda`) | **Max 1** ambient animated layer per viewport; `opacity` or small `translate3d` sheen ONLY — **never** animate `backdrop-filter`, `background-position` on large wallpapers, or SVG `feTurbulence` |

---

## 5. Motion Token Specification (`src/index.css` Target Additions)

Designed to layer cleanly alongside existing `--lg-*` / `--celg-*` variables without breaking any Stage 1 consumer:

| Token Name | Proposed Value | Intended Tier & Purpose | Rationale |
|---|---|---|---|
| `--celg-motion-micro` | `120ms` | **M1** press/release, chip, checkbox, focus, icon toggle | Standard human tactile perception threshold (`~100–130ms`) for crisp mechanical response |
| `--celg-motion-comp` | `180ms` | **M2** card hover, menu enter, dialog enter, collapsible fade | Aligned with existing `--lg-duration: 180ms`; balances optical clarity with zero sluggishness |
| `--celg-motion-comp-exit` | `140ms` | **M2** dialog/sheet/menu/toast exit | Exits must be `~20–25%` faster than entries so dismissed UI clears out of the user's way |
| `--celg-motion-spatial` | `240ms` | **M3** route enter, sliding nav/tab pill, sheet slide-up, player expand | Matches Android 60Hz/120Hz crisp window timing (`14–28` frames); matches existing `viewEnter` `240ms` |
| `--celg-motion-cinematic` | `360ms` | **M4** cold-boot hero reveal & capped 3-slot landing settle | Distinctly slower than interactive M1–M3 (`360ms`) while remaining non-blocking `<400ms` |
| `--celg-motion-theme` | `180ms` | **M4** synchronized Light↔Dark crossfade | Matches `--lg-theme-duration` and prevents prolonged color lag between wallpaper and cards |
| `--celg-motion-stagger` | `35ms` | **M4** initial boot reveal step (max 3 steps = `105ms`) | Subtle rhythmic cascade without delaying above-the-fold interactivity |
| `--celg-ease-taut` | `cubic-bezier(0.2, 0.85, 0.3, 1)` | **M1** buttons, switches, chips, checkboxes | Zero-overshoot executive precision replacing `1.18` bounce on primary interactive controls |
| `--celg-ease-fluid` | `cubic-bezier(0.22, 1, 0.36, 1)` | **M2 / M3** sheets, views, collapsibles, bars | Preserves existing tuned `--lg-ease` deceleration curve |
| `--celg-ease-spring-soft` | `cubic-bezier(0.22, 1.06, 0.36, 1)` | **M2 / M3** toggle droplet knob, pop-in checkmark, sliding pill | Restrained `6%` settle feels like surface-tension liquid glass instead of toy elasticity (`1.32` / `1.18`) |
| `--celg-ease-exit` | `cubic-bezier(0.4, 0, 1, 1)` | **M2 / M3** exit accelerations (`fadeOut`, `sheetDown`, `dialogOut`) | Fast departure acceleration hides unmount timing cleanly |
| `--celg-ease-cinematic` | `cubic-bezier(0.16, 1, 0.3, 1)` | **M4** cold-boot settle & expanded player open | Smooth long deceleration tail for large visual surface mass |
| `--celg-motion-ambient-play` | `running` *(set `paused` by `[data-app-hidden="true"]` or reduced-motion)* | **Ambient** CSS play-state gate | Single root attribute enables instant zero-re-render pausing of all ambient keyframes via `visibilitychange` |

Backward-compatibility aliases preserved: `--lg-duration: var(--celg-motion-comp)`, `--lg-theme-duration: var(--celg-motion-theme)`, `--lg-ease: var(--celg-ease-fluid)`, `--lg-ease-spring: var(--celg-ease-spring-soft)`.

---

## 6. Android Performance Strategy

MY LIFE OS targets portrait Android devices first (`320–430px`) with Chrome / Android System WebView:

1. **Frame Budgets & Refresh Rates (`UNVERIFIED` on device):**
   - `60 FPS` target = **`16.67ms`** total frame budget (`~8–10ms` JS + style/layout + composite).
   - `120 Hz` LTPO/ProMotion compatibility = **`8.33ms`** frame budget; achieved by letting CSS transitions/WAAPI run purely on the **compositor thread** (`transform`, `opacity`) with zero per-frame JS layout reads inside scroll or animation loops.
2. **Eliminate Layout-Thrashing Transitions:**
   - Replace all **`32` `transition-all`** declarations (`GlassSwitch`, `GlassCheckbox`, `App.tsx`, `AudioPlayerDock`, modules) with explicit properties (`transition-transform`, `transition-colors`, `transition-opacity`).
   - Replace **`8` `transition-[width]`** progress fills with `transform: scaleX(ratio)` (`transform-origin: left` — RTL-safe `origin-start` if RTL bars added).
   - Replace **`2` `transition-[bottom]`** (`QuickCaptureFAB`, Offline Banner) with static CSS clearance plus compositor `transform: translate3d(0, var(--offset), 0)`.
   - Replace **`AudioPlayerDock`** `transition-all` fullscreen/dock snap with separate mounted state / compositor `translate3d`/`scale` transition (avoids animating `top/left/right/bottom/inset-0` across the entire viewport).
3. **`backdrop-filter` Interaction Guardrails:**
   - Android Adreno/Mali GPUs suffer severe tile-invalidation costs when moving large blurred layers over scrolling backgrounds or stacking `>2` blurred layers.
   - **Rule:** Never animate `backdrop-filter: blur(...)` radius itself, never animate `filter: brightness(...)` on blurred containers (swap surface tint opacity/border instead), and avoid applying `backdrop-filter` inside fast-staggered list items (already gated by Stage 1's `L1` `8px` + anti-stacking rule; confirm in Android trace whether `L1` `8px` blur needs suppression on mid-tier hardware during scroll).
4. **Memory, Layer Promotion & `will-change` Hygiene:**
   - Keep `will-change: auto` at rest (as Stage 1 already does on `.lg-canvas::before`). Do **not** sprinkle permanent `will-change: transform` onto cards or 32 nav items (causes excessive GPU texture memory allocation on 4–6 GB RAM Android devices). Apply `will-change: transform, opacity` only during active M2/M3 keyframe classes or short WAAPI runs, releasing immediately on `animationend`.
5. **Battery & Thermal Discipline:**
   - Introduce a single root `visibilitychange` hook setting `document.documentElement.dataset.appHidden = String(document.hidden)` to pause **all** infinite CSS loops (`--celg-motion-ambient-play: paused`), `requestAnimationFrame` counters (`GlassAnimatedNumber`), and JS timers when backgrounded.
   - Avoid continuous `requestAnimationFrame` loops when static; `useSlidingIndicator` reads DOM only on `activeKey` change or `ResizeObserver` event (`layout` once per switch, zero scroll polling).
6. **Measurement Requirement (Honesty Boundary):** Real 60/120 FPS stability and thermal throttling cannot be certified statically and **require** Chrome DevTools Performance traces (`4× CPU slowdown` baseline + physical Android device frame-timing checks).

---

## 7. Accessibility Strategy (WCAG 2.2 AA)

1. **Complete `prefers-reduced-motion` Overhaul (`src/index.css:1736–1763`):**
   - Add Tailwind's `.animate-pulse` and `.animate-spin` to `@media (prefers-reduced-motion: reduce)`:
     - `.animate-pulse` (`CoachView` dots, mic) → `animation: none !important;` (use static opaque indicators + text status).
     - `.animate-spin` / `.glass-spinner` → either static high-contrast arc/hourglass state or ultra-calm opacity pulse (`>= 2s` only if essential? **Better WCAG 2.2 strictness:** `animation: none !important;` paired with crisp textual `"Yuklanmoqda..."` / `aria-busy="true"` or slow `1.5s` rotation disabled for vestibuled users — simplest zero-risk rule is `animation: none !important;` on continuous loops + ensuring `GlassButton loading` / `GlassLoadingIndicator` always renders visible text label or static half-arc ring!).
   - Force `scroll-behavior: auto !important;` globally under `prefers-reduced-motion: reduce` and wrap every `window.scrollTo` / `scrollIntoView` helper (`scrollIntoViewRespectingMotion()`).
   - Add reactive `usePrefersReducedMotion()` hook (`MediaQueryList.addEventListener('change', ...)`) consumed by `GlassAnimatedNumber`, `usePresence` (bypass exit delay -> `0ms`), and WAAPI/JS motion helpers.
   - **Critical CSS/Presence Detail:** Notice setting `animation: none` disables `animationend` events if any component waits for them; `usePresence` uses deterministic `setTimeout`, so when `reducedMotion` is active, set `exitDurationMs = 0` so screens dismiss cleanly with zero dead clicks.
2. **Non-Motion Feedback Alternatives:**
   - Error shake (`shakeSoft`) → must always pair with `--lg-danger` border + `role="alert"` / inline error message (`GlassInput` already renders error text below field).
   - Loading spinners → keep static visible SVG ring gap / text indicator (`role="status"`).
   - AI streaming / recording (`CoachView` `animate-pulse`) → always show static border + mic active tint + accessible `aria-label` / text state (`Tinglanmoqda...`, `Javob yozilmoqda...`).
3. **WCAG 2.2 AA Interaction & Motion Safety:**
   - **`2.2.2` Pause, Stop, Hide:** All ambient/auto-updating continuous motion pauses automatically on `visibilitychange` and honors `prefers-reduced-motion`.
   - **`2.3.3` Animation from Interactions:** Triggered spatial/parallax animations disable cleanly when `prefers-reduced-motion` is active.
   - **`2.4.11` Focus Not Obscured:** Focus transitions (`border-color`/`outline`) stay crisp (`2px solid var(--lg-state-focus)` with `2px` offset); scrolling focus targets into view must account for bottom dock clearance (`scroll-padding-bottom: calc(var(--os-dock-bottom) + 1rem)`).
   - **`useDialogA11y` Safety:** Never block Escape or Tab focus movement behind long `>220ms` open/close locks.

---

## 8. Stage 1 Integration Requirements

Stage 2 **must not modify** Stage 1's visual design tokens, color taxonomy, contrast calibration, or wallpaper assets:

1. **Preserve 14-Family Governance & Anti-Branding Rules:** Motion glows/sheens/indicators must pull exclusively from `--lg-accent*`, `--celg-sapphire*`, and `--celg-<family>*` tokens — **never** reintroduce Electric Blue or Emerald focus/pill trails.
2. **Preserve L0–L3 Material Boundaries & Anti-Stacking:**
   - **L0 (`obsidian-dark-mobile.jpg` / `platinum-light-mobile.jpg` on `.lg-canvas::before`):** Never animate `background-size` or continuously scroll `background-position` on the wallpaper JPG. Subtle ambient light (if added) must be a lightweight non-wallpaper radial sheen layer or static L3 caustic.
   - **L1/L2/L3 Blur Tiers:** Keep `L1: 8px`, `L2: 18–24px`, `L3: 26px` and nested `backdrop-filter: none` intact when wrapping cards inside animated wrappers.
3. **Synchronized Theme Choreography:** During Light↔Dark switches, ensure `html`, `body`, `.lg-canvas::before` veil, and `.celg-l1/l2/l3` / `.glass-*` primitives share exact `--celg-motion-theme` (`180ms`) timing cleanly — eliminating the 180ms sidebar-vs-canvas lag without dimming readability.
4. **Module Accent Integration (`--celg-mod-*`):** Interactive hover/focus borders on Stage 4+ cards may reference module accent borders cleanly, keeping hover transitions limited to `transform`, `border-color`, and `opacity` (already preserving WCAG `>=4.5:1` text contrast over Platinum/Obsidian).

---

## 9. Visual Prototype Plan (`docs/visual-prototype-stage2/`)

**Status:** *Planned specification only — NOT built in this audit.*

Build an isolated interactive HTML/CSS/vanilla-JS prototype at `docs/visual-prototype-stage2/index.html` consuming real Stage 1 tokens + proposed `--celg-motion-*` tokens and real wallpapers (`../../public/assets/wallpapers/*`):

1. **Section 1 — M1 Micro-Interaction Lab:** Side-by-side comparison of Old `1.18` overshoot vs Proposed `--celg-ease-taut` on Primary/Secondary/Ghost/Danger `GlassButton`, `GlassSwitch` (without `transition-all`), `GlassCheckbox`, `.os-chip`, and `GlassInput` shake + non-motion error feedback.
2. **Section 2 — M2 Component Motion Lab:** Interactive triggers for `GlassBottomSheet` (`sheetSlideUp/Down` with interruptible re-open), `GlassDialog`, `GlassMenu`, `GlassToast` (enter + graceful exit), `GlassCollapsible`, `scaleX` progress bar, and `GlassAnimatedNumber`.
3. **Section 3 — M3 Spatial Continuity Lab:**
   - Lateral vs depth page switching simulator (`main` transition without scroll jump).
   - `GlassNavigationBar` & `GlassTabBar` with varying Uzbek label widths (`Barchasi`, `Ingliz akademiyasi`, `Qazo namozlar`) and RTL Arabic tab sample demonstrating smooth sliding pill alignment.
   - `MiniPlayer` ↔ `ExpandedPlayer` spatial transition mockup.
4. **Section 4 — M4 & Ambient Lab:**
   - Cold-boot stagger choreography replay button (3-slot non-blocking reveal).
   - Synchronized Light (Platinum) ↔ Dark (Obsidian) theme switch verifier.
   - Governed Ambient sheen with live `document.hidden` / Visibility Pause simulator + live `rAF` frame-time (`ms` / `FPS`) meter.
5. **Control Bar (All Demonstrations Simultaneously Governed):**
   - Theme toggle (`Light` / `Dark`).
   - `Reduce Motion` toggle (switches live class simulating `@media (prefers-reduced-motion: reduce)` + JS hook).
   - `Reduce Transparency` toggle.
   - Viewport frame preset switcher (`320`, `393`, `768`, `1024`, `1440px`).

---

## 10. Dependency-Aware Implementation Roadmap

Strict incremental execution order — **foundations before shell before module polish** (explicitly **NOT** animating all 32 modules in Stage 2):

### Phase 2.0 — Pre-Gate Baseline Verification *(Required before Phase 2.3)*
- **Scope:** Verify Stage 1's remaining unverified browser/Android items (live L1–L3 composited contrast over `platinum-light-mobile.jpg` & `obsidian-dark-mobile.jpg`, RTL Arabic at `320px`, baseline Chromium Performance trace).
- **Dependencies:** Existing Stage 1 + `MLO-GLOBAL-WALLPAPER-01`.
- **Files:** Read-only verification scripts + evidence only (`docs/visual-evidence/` if needed).
- **Acceptance & Performance:** Verified AA contrast on composited DOM (`>=4.5:1`), 0 console/page errors, baseline frame timing recorded.
- **Risks / Rollback:** N/A (read-only gate).

### Phase 2.1 — Stage 2 Backup, Motion Tokens & Hook Foundations
- **Scope:** Create `.stage2-backup/` (preserving `.stage1-backup/`). Add `--celg-motion-*` tokens & complete `prefers-reduced-motion` fixes (`.animate-pulse`, `.animate-spin`, `scroll-behavior`) in `src/index.css`. Add `src/lib/motion.ts` (`usePrefersReducedMotion`, `useVisibilityPause`, `scrollIntoViewSafe`, refined `usePresence`, `useSlidingIndicator`).
- **Dependencies:** Phase 2.0.
- **Affected Files:** `src/index.css`, `src/lib/motion.ts` (new), `src/components/glass/index.tsx` (re-export/wire hooks).
- **Acceptance Criteria:** Backward-compatible `--lg-*` aliases unchanged; `tsc --noEmit` & `80/80` tests pass.
- **Testing & Performance:** Automated reduced-motion DOM assertions + unit test for `usePresence` rapid-toggle timer safety.
- **Risks / Rollback:** Regressing existing overlay timing → preserve exact default durations on alias tokens; restore cleanly from `.stage2-backup/`.

### Phase 2.2 — Isolated Visual Prototype (`docs/visual-prototype-stage2/`)
- **Scope:** Build interactive prototype (§9) and inspect in headless Chromium across Light/Dark, `320–1440px`, and simulated `prefers-reduced-motion`.
- **Dependencies:** Phase 2.1 token definitions.
- **Affected Files:** `docs/visual-prototype-stage2/index.html` (and local assets/CSS if modularized). Zero production `src/` edits.
- **Acceptance Criteria:** Tuned M1–M4 curves visually approved; reduced-motion verified in Chromium with screenshots.
- **Risks / Rollback:** Zero app risk (isolated under `docs/`).

### Phase 2.3 — Core `Glass*` Primitives Upgrade (`src/components/glass/index.tsx`)
- **Scope:** Migrate `GlassCard`, `GlassButton`, `GlassSwitch` (drop `transition-all`), `GlassCheckbox` (drop `transition-all`), `GlassToast` (add `usePresence`), `GlassTooltip` (add `usePresence`), `GlassProgressRing`, `GlassAnimatedNumber` (reactive reduced-motion hook), `GlassTabBar`/`GlassNavigationBar` (smooth rect & reduced-motion aware).
- **Dependencies:** Phase 2.1 + 2.2 sign-off.
- **Affected Files:** `src/components/glass/index.tsx`, `src/index.css`, `src/components/ui.tsx` (preserved public APIs only).
- **Acceptance & Performance:** **`0` `transition-all` remaining in `src/components/glass/index.tsx`**. Interactive states feel crisp with zero layout-triggering width/height transitions.
- **Testing:** Verify dialogs/sheets/menus/toasts keyboard & Escape behavior, `80/80` tests, Chromium reduced-motion audit.
- **Risks / Rollback:** Breaking `ui.tsx` wrappers or `AccountView` 81 `Glass*` usages → preserve all prop signatures; rollback via `.stage2-backup/`.

### Phase 2.4 — Global Shell, Navigation, Theme Sync & Player Continuity
- **Scope:** Fix `App.tsx` scroll vs `animate-view-enter` race (instant scroll reset before directional M3 enter + `scroll-padding-bottom` for `2.4.11`), add active transition smoothness to desktop sidebar, synchronize Light↔Dark theme choreography, upgrade `GlobalMiniPlayer` & `ExpandedPlayerModal` (add `usePresence` + progress `scaleX`), fix `QuickCaptureFAB` & Offline Banner `transition-[bottom]` -> `translate3d`, remove `transition-all` from `App.tsx`, `GlobalSearchModal.tsx`, `AudioPlayerDock.tsx`.
- **Dependencies:** Phase 2.3.
- **Affected Files:** `src/App.tsx`, `src/components/QuickCapture.tsx`, `src/components/GlobalSearchModal.tsx`, `src/components/media/GlobalMiniPlayer.tsx`, `src/components/media/ExpandedPlayerModal.tsx`, `src/components/books/AudioPlayerDock.tsx`, `src/index.css`.
- **Acceptance Criteria:** Zero visual theme-switch desync; clean mini↔expanded audio continuity; zero overlapping focus or dock jump; `0` `transition-[bottom]`.
- **Testing & Performance:** Live Chromium navigation + audio player open/close + theme toggle matrix (`320–1440px`); Chrome DevTools Performance check (`0` dropped forced layouts during navigation/dock shift).
- **Risks / Rollback:** `GlobalMiniPlayer` dynamic `--os-mini-player-height` ResizeObserver feedback loop → decouple measured height from transition wrapper; rollback via `.stage2-backup/`.

### Phase 2.5 — Hot-Spot Hygiene (`transition-all`), `CoachView` Pulse Governance & Governed Ambient Layer
- **Scope:** Replace remaining `transition-all` (`24` occurrences across `DashboardView`, `PlannerView`, `IlmDashboard`, `Fitness*`, etc.) and remaining `6` `transition-[width]` bars with compositor `scaleX` / `transition-colors`/`transition-transform` (strictly *targeted mechanical replacements without redesigning modules*). Wire `visibilitychange` root `[data-app-hidden]` gating and replace `CoachView`'s infinite `animate-pulse` with reduced-motion-safe governed indicator. Add subtle optional M4/Ambient highlight (≤1 active subtle sheen on L3 Hero / boot stagger).
- **Dependencies:** Phase 2.4.
- **Affected Files:** `src/index.css`, `src/App.tsx`, targeted component class fixes (`DashboardView`, `PlannerView`, `CoachView`, `Quran*`, `Fitness*`, `IlmDashboard`, `BooksStatsPanel`, etc.).
- **Acceptance Criteria:** `transition-all` count reduced **`32 -> 0`**; `transition-[width]` reduced **`8 -> 0`**; `transition-[bottom]` **`2 -> 0`**; ambient motion pauses `100%` on `document.hidden`; physical/emulated reduced-motion passes with `0` unstopped continuous loops.
- **Risks / Rollback:** Accidental styling drift in deferred Stage 4–5 modules → change **only** transition/width utility classes on touched lines (no color/layout refactors).

---

## 11. Risks and Mitigations

| Risk | Severity | Impact | Mitigation |
|---|---|---|---|
| **No Git repository in workspace** | High | Accidental regression harder to revert manually | Preserve `.stage1-backup/` intact; snapshot every Phase 2 target file into `.stage2-backup/` with SHA-256 checksums before Phase 2.1 |
| **Android GPU Jank on Moving Blurred Sheets** | High | `backdrop-filter: blur(26px)` + `translate3d` causes <40 FPS on budget Android WebViews | Keep blur static during transform; cap simultaneous moving blurred surfaces `<=2`; test with DevTools `4×` CPU throttle + mobile Android Chrome trace |
| **Rapid Open/Close Timer Race in `usePresence`** | Medium | Dialog/Player unmounts unexpectedly after fast double-tap | Clear prior timeout cleanly on every `open` change (`useEffect` cleanup already handles this, verify under rapid toggle unit tests) |
| **Sliding Pill Clipping / Misalignment on Uzbek & RTL Tabs** | Medium | 15–35% longer Uzbek labels or RTL layouts shift `offsetLeft` | Keep `ResizeObserver` active; compute `dir`-aware transforms if RTL tabs exist; clamp container scroll changes safely |
| **Scroll Reset Fighting `viewEnter` Animation** | Medium | Jittery jump when switching tabs from bottom of long list | Snap `window.scrollTo({top: 0, behavior: 'auto'})` *before* animating incoming `<main>` panel |
| **Infinite `animate-spin`/`animate-pulse` Accessibility Violation** | Medium | Violates WCAG 2.2 AA (`2.2.2` / `2.3.3`) under `prefers-reduced-motion` | Explicitly disable/swap infinite Tailwind animations inside `@media (prefers-reduced-motion: reduce)` and provide static labels |
| **`transition-[width]` Progress Paint Storms** | Low–Medium | Audio progress updates trigger `5–10` layout/paint passes per second | Convert all 8 audio/goal progress bars to `transform: scaleX(...)` on compositor |

---

## 12. Measurable Acceptance Criteria for Stage 2 Sign-Off

1. **Motion Hygiene Counts (Static Scan):**
   - `transition-all` occurrences across `src/`: **`0`** (down from `32`).
   - `transition-[width]` and `transition-[bottom]` occurrences across `src/`: **`0`** (down from `8` and `2`).
   - Compositor-only animations (`transform` + `opacity`) across all `@keyframes`: **`>= 95%`** (only `.glass-spinner` rotation and `.glass-skeleton` background-position or replaced transform-based shimmer).
2. **Reduced Motion & Pause Verification:**
   - `@media (prefers-reduced-motion: reduce)` pauses/disables **100%** of continuous animations including `.animate-pulse` and `.animate-spin`.
   - `visibilitychange` listener sets background pause state (`document.hidden === true` pauses all active ambient & rAF loops).
   - `usePrefersReducedMotion()` dynamically updates `GlassAnimatedNumber` and `usePresence` without page reload.
3. **Browser & Layout Stability (Headless Chromium across `320, 360, 393, 430, 768, 1024, 1440px` × Light & Dark):**
   - `0` console errors, `0` page errors, `0` horizontal overflow (`scrollWidth <= innerWidth`).
   - Zero theme-switch visual flash or sidebar/canvas lag split.
   - `GlobalMiniPlayer` / `ExpandedPlayerModal` / `GlassBottomSheet` / `GlassDialog` / `GlassMenu` / `GlassToast` verified entering and exiting smoothly with intact keyboard Escape & focus restoration.
4. **Regression & Build Gates:**
   - `npx tsc --noEmit` exits `0`.
   - `npx tsx --test tests/sync.test.ts tests/quran.test.ts` passes `80/80` (plus any added motion lifecycle unit tests).
   - `node scripts/design-debt-scanner.mjs` reports `unreconciledDelta: 0` without weakening allowlists.
   - `npm run build` succeeds cleanly with unchanged single-entry PWA precache discipline.

---

## 13. Explicit List of Unverified Assumptions & Deferred Checks

The following items are **NOT verified** by this static audit and **must not** be claimed complete without future runtime testing:

1. **Physical Android Hardware FPS & 120 Hz Frame Pacing:** Emulated Chromium desktop cannot prove real Mali/Adreno GPU frame drops, WebView scrolling smoothness, or thermal throttling under sustained `L1`–`L3` `backdrop-filter` + motion.
2. **Stage 1 Live Rendered Pixel Contrast (`backdrop-filter: saturate(160–175%)`):** While Obsidian & Platinum wallpapers were visually verified across all 7 widths in `MLO-GLOBAL-WALLPAPER-01`, exact composited contrast ratios over the brightest Platinum specular highlights and Obsidian metallic ridges inside inner sub-views/modals remain unmeasured by pixel-sampling telemetry.
3. **Battery & OS Low-Power Mode Behavior:** Web browsers do not expose a universal synchronous OS Battery Saver API on Android Chrome; relying on `prefers-reduced-motion` + `visibilitychange` is assumed sufficient unless `navigator.getBattery()` signals are gated cautiously without breaking cross-browser support.
4. **Populated Multi-Module Scrolling & Stagger Performance:** Real-world FPS when `DashboardView`, `PlannerView`, `FitnessView`, `QuranPlayerView`, and `IlmAcademy` contain hundreds of populated Firestore items remains unmeasured.
5. **Modal & Mega-Module Visual States Under Stage 1 Wallpapers:** Auth-gated `AccountView` tabs, active `QuranPlayerView` / `ExpandedPlayerModal` audio sessions, and `EbookReaderModal` EPUB rendering were not captured visually in the `MLO-GLOBAL-WALLPAPER-01` sweep.
6. **PWA Icon Refresh & Deferred 32-Module Refactoring:** Legacy emerald PNG icons (`pwa-192x192.png`, etc.) and `CoachView`/`Ilm*`/`Arabic*`/`Media*` class refactors stay explicitly out of Stage 2 scope (scheduled for Stages 3–6).
