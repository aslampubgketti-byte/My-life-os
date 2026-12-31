# MY LIFE OS — Dashboard Visual Design Specification
**Phase 1: Read-Only Design Investigation & Implementation-Ready Transformation Blueprint**

> **Mode Compliance**: Strict read-only investigation. **Zero** project source files, CSS, design tokens, assets, dependencies, or Firebase resources were modified. This document captures the complete visual redesign specification for Phase 2 implementation.

---

## 1. Executive Design Direction

**Concept Name**: **“Quiet Command — Editorial Glass OS”**

The current MY LIFE OS Dashboard already possesses high-grade architectural photography (`/src/assets/images/`), a disciplined emerald-graphite token system (`src/index.css`), and working Liquid Glass primitives (`src/components/glass/index.tsx`). Yet it reads as a **generic vertical stack of nine uniform rounded boxes** because every widget shares the same `p-4 glass-card` container, the flagship architectural photograph is crushed into a heavily darkened ~120px strip, and the highest-priority daily execution signal (Daily Completion + Today’s Tasks) competes equally with low-frequency secondary widgets (12 Life Areas, Smart Insights, Shortcuts, Quick Notes).

The redesigned Dashboard shifts from a **flat stacked admin page** to a **layered Personal Operating System home screen** built on three principles:
1. **One Dominant Focal Anchor Above the Fold** (`[DESIGN]`): Elevate `hero_dashboard_calm` from a blacked-out strip to an atmospheric **220–280px editorial hero** with a directional left-to-right scrim that preserves the matte black dome lamp and twilight window on the right while embedding **Today’s Completion Ring + streak + primary `+ Add task` action** directly into the hero composition.
2. **Asymmetric Bento Rhythm, Not Card Soup** (`[DESIGN]`): Replace identical full-width stacked boxes with a deliberate **12-column desktop Bento grid** alternating translucent glass surfaces, open typographic hairlines (no nested bordered boxes inside bordered boxes), and **single-elevation depth**.
3. **Calm Visual Restraint** (`[DESIGN]`): Deep graphite canvas (`#080B0A`), crisp alabaster-graphite surface steps (`#101613` → `#151D19` → `#1B2520`), restrained emerald strictly on the active day, progress stroke, streak signal, and primary CTA (`~10%` accent budget). Zero pulsing decorative dots, zero neon glows, zero pill-badge clutter on static metadata.

---

## 2. Existing Dashboard Architecture

- **`[VERIFIED]` Entry Point**: `src/App.tsx:816` renders `<DashboardView state={state} onUpdate={updateState} onNavigate={navigate} />` inside `<main key={section} className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-5 pb-[calc(var(--os-dock-bottom)+1.25rem)] lg:pb-[calc(var(--os-desktop-dock-bottom)+3.5rem)] animate-view-enter space-y-4">`.
- **`[VERIFIED]` Global Shell (`src/App.tsx`)**:
  - Desktop (`lg:`): Sticky `w-64` (`256px`) Liquid Glass sidebar (`glass-chrome`), `h-16` header, grouped navigation, bottom language/theme toggles.
  - Mobile (`<lg`): Sticky floating `h-[52px]` header (`glass-chrome`, `pt-[var(--os-header-pad-top)]`), floating bottom tab dock (`--os-nav-height: 4rem`), floating `QuickCaptureFAB` (`52×52px`).
- **`[VERIFIED]` Core Dashboard Component**: `src/components/DashboardView.tsx` (937 lines).
  - Hero: `<GlassVisualHero asset="dashboard" compact ... />` (`src/components/visuals/index.tsx:180–276`).
  - Horizontal Week Selector: 7-column `grid-cols-7` button strip (`DashboardView.tsx:764–789`).
  - Conditional Sunday Review Banner (`DashboardView.tsx:792–807`).
  - 9 Customizable Widgets (`DEFAULT_DASHBOARD_WIDGETS` in `src/lib/db.ts:30–40`):
    1. `overviewStats` — ProgressRing card + 2×2 stat card (`Habits`, `Workout`, `Learning`, `Streak`)
    2. `checklist` — Daily tasks with category chips, complete toggle, edit/delete
    3. `weeklyChart` — 7-bar CSS height chart (`h-14`) + weekly average
    4. `disciplineSummary` — 4 nested tiles (`Phone today`, `Safe Mode`, `Qaza today`, `Upcoming alerts`)
    5. `smartInsights` — Bullet list derived from recorded state
    6. `priorityOverview` — 3-column card row (`Needs attention`, `Upcoming priorities`, `Completed recently`)
    7. `lifeAreas` — 12-tile nested grid (`DEFAULT_LIFE_AREAS`, `src/lib/db.ts:401–414`)
    8. `quickNotes` — `<QuickNotesStrip />` (`src/components/QuickCapture.tsx:310–368`)
    9. `shortcuts` — 6-card link grid (`Second Brain`, `Projects`, `Anti-Procrastination`, `Reading Tracker`, `Time Audit`, `Goals`)
  - Sheets/Dialogs: Customize Dashboard Sheet, Add/Edit Task Sheet, Delete ConfirmDialog.
- **`[VERIFIED]` Bundled Visual Assets (`/src/assets/images/`, all inspected directly)**:
  1. `hero_dashboard_calm_1798277561864.jpg` — Architectural concrete wall with eucalyptus shadow (left), matte black dome lamp casting warm light onto dark slate desk with ceramic cup, notebook & pen (right), twilight window with deep emerald interior reflection.
  2. `hero_goals_horizon_1798277563481.jpg` — Misty alpine mountain ridge at dawn over emerald pines.
  3. `hero_library_reading_1798277563214.jpg` — Dark slate reading table with linen book & pencil, walnut bookshelves, fiddle-leaf fig.
  4. `hero_arabic_education_1798277564735.jpg` — Overhead dark slate desk, open cream notebook with Islamic lattice shadow, matte black fountain pen, brass compass, eucalyptus leaves.
  5. `hero_fitness_studio_1798277562142.jpg` — Monolithic dark concrete gym with matte black hex dumbbell rack and subtle emerald wall tone.
  6. `hero_mosque_serenity_1798277561900.jpg` — Dawn limestone mosque courtyard with reflecting pool and muted emerald-peach sky.
- **`[VERIFIED]` Styling & Font System**:
  - `index.html:23` loads **`Inter`** (sans), **`IBM Plex Mono`** (mono), and **`Amiri`** (Arabic).
  - `src/index.css` defines unified `:root` (Light) and `html.dark` (Dark) `--lg-*` tokens, `@layer components` Liquid Glass classes (PR-08), `.os-page`/`.os-eyebrow`/`.os-page-title`/`.os-section-title`/`.os-meta`/`.os-chip`, and compositor animations (`viewEnter`, `barGrowY`, `popIn`, `sheetSlideUp`).

---

## 3. Current Visual Assessment

### What Works Today (`[VERIFIED]`)
- **Exceptional photography library**: All 6 bundled images share one cohesive architectural graphite/slate/emerald art direction — far above typical stock imagery.
- **Clean color discipline in tokens**: `:root` and `html.dark` already avoid navy/purple drift and define subtle specular edge highlights (`--lg-highlight`, `--lg-specular-top`).
- **Sound architecture & customization**: Real data across 12 life areas, reorderable/hideable widgets, honest recorded-data insights (no hallucinated scores), and working light/dark switching.

### What Weakens Visual Impact (`[VERIFIED]` from code + viewed assets)
- **Hero photo is virtually hidden**: Passing `compact` to `GlassVisualHero` compresses the 16:9 architectural photo to a tight band (`p-4 sm:p-5`), while two stacked full-surface scrims (`from-[#080B0A]/90 via-[#0C1411]/72 to-[#064E3B]/45` + `from-[#080B0A]/85 via-transparent to-[#080B0A]/30`) plus a green radial blur (`bg-[#10B981]/18 blur-3xl`) obliterate the lamp glow, eucalyptus leaf shadow, and twilight architecture.
- **Duplicated completion information**: Hero description repeats `percent% · tasksDone/tasksTotal · streak` in tiny `12–13px` text, then immediately below it the week selector interrupts, and immediately below *that* `overviewStats` repeats the exact same `percent%`, `tasksDone/tasksTotal`, and `streak` inside two more cards.
- **Cards-inside-cards nesting**: `disciplineSummary` puts 4 `glass-surface-subtle` rounded boxes inside a `glass-card` (`DashboardView.tsx:442–489`); `lifeAreas` puts 12 `glass-surface-subtle` rounded boxes inside a `glass-card` (`DashboardView.tsx:551–569`). Visually repetitive, heavy on borders, low typographic contrast.
- **Weak desktop viewport presence**: `src/App.tsx:807` caps `<main>` at `max-w-5xl` (`1024px`). On a `1440px` monitor with a `256px` sidebar, `1184px` remains — leaving unused empty margins while squeezing `priorityOverview`, `lifeAreas`, and `checklist`.
- **Uniform widget cadence**: Every section after the hero looks like an equally weighted horizontal slab stacked with `gap-5`/`gap-6`. There is no visual pacing between dense interactive work (`checklist`) and serene visual rest (`shortcuts` / `weeklyChart`).
- **Missing module identity on Dashboard**: The 6 shortcut buttons (`DashboardView.tsx:701–723`) are bare text + right arrow inside plain `glass-card` boxes with zero iconography or visual tie to the module photography already bundled in the app.
- **Flat typography**: `Inter` is used everywhere at modest sizes (`text-xl`–`text-2xl` hero, `text-sm` body, `text-[11px]`–`text-xs` labels). There is insufficient scale contrast between hero headline, primary KPI numerals, section titles, and metadata.

---

## 4. Main Design Problems

1. **P1 — Buried Hero Identity**: `hero_dashboard_calm` has gorgeous left/right composition (quiet concrete wall left, dome lamp + emerald window right) that is currently ruined by `compact` height and omnidirectional dark scrims.
2. **P2 — Redundant Top-of-Page Stack**: Hero → Week Strip → Optional Banner → Two-card `overviewStats` pushes the **actual Daily Checklist below the fold** on both `390px` phones and shorter laptops.
3. **P3 — Nested Box Fatigue**: 16 nested `glass-surface-subtle` tiles inside outer `glass-card` wrappers (`disciplineSummary` + `lifeAreas`) create visual noise and contradict single-elevation depth.
4. **P4 — Undifferentiated Card Hierarchy**: Primary daily work (`Daily Checklist`), analytics (`Weekly Productivity`), alerts (`Needs Attention`), and navigation (`Shortcuts`) all use the exact same `Card` surface, radius, and padding.
5. **P5 — Generic Shortcut Cards**: 6 core life modules lack icons, category rhythm, or visual connection to the bundled photographic world.
6. **P6 — Under-scaled Numerals & Headings**: KPI figures (`text-lg`–`text-xl`) and section headers (`.os-section-title` at `15px`) feel timid on a desktop Personal OS canvas.
7. **P7 — Subtle Typography Inconsistency**: `DashboardView` mixes `.os-eyebrow` (`11px` uppercase), inline `text-[11px]`, `text-xs`, and `text-sm` with `tracking-wide` inconsistencies; `GlassVisualHero` uses an all-caps `11px` eyebrow (`tracking-[0.12em]`) while `Daily Checklist` uses `15px` sentence case.

---

## 5. Proposed New Dashboard Concept

### Structural Shift: From 9 Uniform Slabs → 5 Intentional Tiers
Instead of dumping 9 equally weighted full-width slabs down the center column, the Dashboard is organized into **5 scannable architectural tiers** (while **still honoring `prefs.widgetOrder` and `prefs.hiddenWidgets`** — see Section 14!):

1. **Tier 1 — Living Command Hero (Top, full-width)**:
   - Atmospheric `hero_dashboard_calm` photography framed cleanly right-side, calm concrete negative space left-side.
   - Embedded **Glass Completion Lens** (ProgressRing + `tasksDone/tasksTotal` + `streak`) sitting in the bottom-right or right column inside the hero — **eliminating the separate redundant hero summary sentence AND elevating completion above the fold**.
   - Integrated **minimal hairline week strip** docked neatly along the hero bottom edge (or directly beneath with zero bloated card chrome).
2. **Tier 2 — Quiet Glance Strip (4 unboxed KPIs in 1 single hairline bar)**:
   - Replaces the 2nd `overviewStats` card with one clean horizontal **Metric Ledger** (`Habits`, `Workout`, `Learning`, `Streak` — keeping existing 4 live values): separated strictly by `1px` vertical hairlines, **no 4 nested boxes**.
3. **Tier 3 — Primary Workspace Split (12-col Desktop Bento: `8 cols` + `4 cols`)**:
   - **Left (8 cols)**: **Daily Checklist** — elevated primary workspace surface, roomy `52px+` rows, crisp category underline/segmented filter tabs, inline `+ Add task` quick entry cue, clear hover/focus states.
   - **Right Rail (4 cols)**: **Weekly Momentum Chart** (taller `112px` bars with interactive day highlight) stacked cleanly above **Priority Focus** (compact tabbed switcher: `Attention` / `Upcoming` / `Done` — replacing 3 cramped columns when in rail, or expanding to 3 open columns when full-width) and **Smart Insights** (calm unboxed hairline notes).
4. **Tier 4 — Life Pulse & Discipline (Open Hairline Ledger, zero nested boxes)**:
   - **Digital Discipline & Qaza** + **12 Life Areas** rendered as clean open grids with `1px` hairline dividers (`divide-x`/`divide-y` or quiet surface hover shifts), strong tabular numerals (`18px–22px`), and subtle micro-icons only where meaningful.
5. **Tier 5 — Visual Module Portal (`Shortcuts` + `Quick Notes`)**:
   - Reimagines the 6 shortcut cards as a **6-tile Visual OS Dock Grid** (`3×2` desktop, `2×3` tablet/large phone, `1-col` compact `320px`) pairing recognizable Lucide icons and subtle photographic backdrop peeks (reusing `VISUAL_ASSETS` **without** generating new images) with live record counts (`notes`, `active projects`, `books`, `goals`).
   - `QuickNotesStrip` sits neatly below as an editorial pinned-note ledger with clean `·` metadata.

---

## 6. Hero Section Specification

- **`[VERIFIED]` Current**: `<GlassVisualHero asset="dashboard" compact ... />` (`~115–135px` height), heavy dual scrims + green blur blob hide the lamp/window, redundant text line repeats metrics shown again immediately below.
- **`[DESIGN]` Asset Decision — KEEP `hero_dashboard_calm_1798277561864.jpg`**:
  - **Do NOT replace it.** Seeing the actual file proves it is a bespoke, moody, architectural centerpiece ideally matched to MY LIFE OS.
  - **Exact problem**: Vertical cropping (`compact` + `objectPosition: 'center 55%'`) cuts off the upper concrete/window architecture, and full-bleed heavy dark scrims crush the warm lamp glow and emerald window reflection into muddy black-green.
  - **Fix**: Switch `objectPosition` to `78% 46%` on desktop (and `68% 42%` on mobile) so the **dome lamp, warm pool, ceramic cup, notebook, and twilight window sit cleanly in the right 45%**, while the **quiet concrete wall anchors the left 55%**.
- **Dimensions & Proportions**:
  - `320–430px` (Mobile): `min-h-[210px]` (`p-5`), `rounded-[24px]`.
  - `768px` (Tablet): `min-h-[236px]` (`p-6`), `rounded-[26px]`.
  - `1024–1440px` (Desktop): `min-h-[268px]` (`p-7 lg:p-8`), `rounded-[28px]`.
- **Directional Measured Scrim (replaces triple murky overlay)**:
  - Layer 1 (left copy legibility): `bg-gradient-to-r from-[#080B0A]/88 via-[#080B0A]/52 to-[#080B0A]/12` (preserves full luminance of lamp & emerald glass window on right).
  - Layer 2 (bottom edge grounding for week strip / contrast safety): `bg-gradient-to-t from-[#080B0A]/76 via-transparent to-transparent`.
  - **Remove** the artificial `bg-[#10B981]/18 blur-3xl` radial corner blob (`GlassVisualHero.tsx:236`) — the real twilight window in the photo already contains authentic emerald light.
  - Top specular rim: `h-px bg-gradient-to-r from-white/25 via-white/10 to-transparent` (subtle glass edge, not a glowing stripe).
- **Light Mode Handling**:
  - Hero intentionally stays **dark-framed photography** with crisp `#F5F7F5` text in both themes (preserving cinematic anchor contrast, exact same strategy as `QuranPlayerView` and `MusicPlayerView`), framed by a crisp outer ring (`border border-black/10 dark:border-white/[0.12]`) so it pops gracefully against `#F4F7F5` Light Mode canvas.
- **Internal Composition (Desktop 2-column split inside hero)**:
  - **Left Zone (copy + actions)**:
    - Date line (unboxed, **sentence case**, not shouting all-caps): `Wednesday, December 31` (`13px`, `font-medium`, `#B8CEC1`, `tabular-nums`).
    - Greeting `<h1>`: `Good afternoon` / `Xayrli kun` (`clamp(1.75rem, 3.2vw, 2.5rem)`, `font-semibold`, `tracking-[-0.03em]`, `leading-[1.08]`, `#F5F7F5`, `text-balance`).
    - Concise 1-line dynamic context (no duplicated KPI string): e.g., `3 tasks left today` / `All clear for today` (`14px`, `#DCE5DF`/85%).
    - Action row (`mt-5`, `gap-2.5`):
      - Primary CTA: `+ Add task` (`min-h-[44px] px-5 rounded-[14px] glass-btn-primary text-sm font-semibold`).
      - Secondary translucent control: `Customize` icon+label (`min-h-[44px] px-4 rounded-[14px] bg-white/[0.10] hover:bg-white/[0.18] backdrop-blur-md border border-white/[0.18] text-[#F5F7F5] text-sm font-medium`).
  - **Right Zone (embedded Glass Completion Lens, `hidden sm:flex`)**:
    - Compact frosted pane (`rounded-[22px] p-4 bg-[#080B0A]/45 backdrop-blur-xl border border-white/[0.14] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]`) holding:
      - `<ProgressRing percent={dayProgress.percent} size={76} stroke={7} tone="onDark" />`
      - Beside it: `tasksDone/tasksTotal` (`20px font-semibold tabular-nums text-[#F5F7F5]`), `remaining` quiet subtext (`12px text-[#DCE5DF]/75`), and subtle emerald streak line (`7d streak` in `#34D399`).
    - **On Mobile (`<640px`)**: Compact inline summary row below the greeting inside the hero (`56px` ProgressRing + `done/total` + `streak` on one tight horizontal glass bar) so hero stays `≤260px` tall and preserves the photo.
- **Week Date Selector (docked rhythm directly beneath hero, `-mt-1` visual pairing)**:
  - **Current**: 7 bulky `rounded-[16px]` `glass-card` boxes competing with hero weight.
  - **Proposed**: One sleek translucent horizontal bar (`rounded-[18px] glass-surface-subtle p-1.5 grid grid-cols-7 gap-1`):
    - Inactive day: transparent, hover `bg-[var(--lg-surface-hover)]`, `min-h-[48px]`, `11px` weekday + `14px tabular-nums` date.
    - Today (unselected): crisp `2px` bottom/inline emerald tick or subtle `ring-1 ring-[var(--lg-accent-border)]`.
    - Selected day: solid emerald rounded inner pill (`rounded-[13px] bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)] shadow-[0_6px_18px_-8px_var(--lg-accent)]`).

---

## 7. Statistics Specification

- **`[VERIFIED]` Current**: `overviewStats` splits completion ring (left card) and 4 metrics (right 2×2 card). Below that, `disciplineSummary` shows 4 nested boxes, and `lifeAreas` shows 12 nested boxes. Total = **22 bordered metric boxes** on one screen.
- **`[DESIGN]` Primary Visible Statistics (Strictly 4 + 1 Hero Ring = 5 core signals)**:
  1. **Daily Completion** (inside Hero Glass Lens): `%` ring, `tasksDone/tasksTotal`, remaining count, streak tag.
  2. **Habits** (`habitsDone/habitsTotal`) — with subtle micro progress bar (`h-1 w-full rounded-full`) showing today’s ratio directly beneath the numeral.
  3. **Workout** (`Done` / `Pending` with crisp `CheckCircle2` or `Dumbbell` status indicator — text + color, never hue-only).
  4. **Learning** (`learningMin min`, tabular numerals).
  5. **Streak** (`streak d`, rendered in `--lg-accent-text` — emerald reserved for momentum).
- **Layout & Surface Treatment (Replaces 2×2 boxed `overviewStats` card)**:
  - Single horizontal **Metric Ledger** container (`glass-card rounded-[20px] px-2 py-1 grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[var(--lg-border)]`).
  - Each cell is a full-cell interactive `<button>` (`min-h-[76px] p-4 rounded-[14px] text-left hover:bg-[var(--lg-surface-subtle)] transition-colors`), containing:
    - Quiet label (`12px`, `font-medium`, `--lg-text-secondary`).
    - Oversized tabular figure (`24px sm:26px`, `font-semibold`, `tracking-[-0.025em]`, `tabular-nums`, `--lg-text`).
    - Optional 1-line micro progress track (`Habits`) or quiet secondary hint (`Logged today` / `Active study`).
- **Secondary Statistics (`disciplineSummary` + `lifeAreas`)**:
  - **No nested `glass-surface-subtle` borders.** Render directly inside a calm `glass-card` as clean **hairline rows/cells** (`border-t`/`border-l` subtle hairlines or borderless hover-tinted tiles) with `18px–20px` `tabular-nums` values.
  - Give **Safe Mode** an explicit text + icon state (`ShieldCheck` + `On` / `Off`), never color alone.
- **Weekly Momentum Chart (`weeklyChart`)**:
  - Increase bar height from `h-14` (`56px`) → **`h-28` (`112px`)** with rounded-t-[6px] pill caps, crisp `28px` max bar width, translucent graphite track (`bg-[var(--lg-surface-subtle)]`), solid emerald fill for `selectedDate`, soft emerald-tinted (`bg-[var(--lg-accent)]/35`) for completed non-zero days, and neutral muted fill for `0%`.
  - Add direct numeric percentage micro-label (`tabular-nums`, `11px`, muted) above hovered/selected bar so users read exact values at a glance without guessing bar height.
  - Header displays `Weekly momentum` left and bold `weeklyAvg%` + `avg` right.

---

## 8. Module Cards Specification

- **`[VERIFIED]` Current**: 6 shortcut cards (`DashboardView.tsx:701–723`) render identical `p-4 glass-card` rectangles containing plain title + count + right emerald arrow.
- **`[DESIGN]` Cohesive OS Module Portals (Reusing Existing Bundled Photos)**:
  - Each of the 6 core Dashboard shortcuts gains a **clear recognizable Lucide icon** (unified `18px`, `stroke-[1.75]`) and a **subtle architectural thumbnail strip or ambient corner photo wash** (`opacity-[0.22]` dark mode / left-faded mask) — reusing **existing** bundled assets without adding a single new image file:

  | Module Shortcut | Route | Lucide Icon | Existing Asset Wash (`VISUAL_ASSETS`) | Secondary Live Metric |
  |---|---|---|---|---|
  | Second Brain | `brain` | `Brain` | `education` (lattice desk) | `{count} notes` |
  | Projects | `projects` | `FolderKanban` | `dashboard` (slate desk) | `{active} active` |
  | Anti-Procrastination | `antiProcrastination` | `Zap` | `goals` (alpine ridge) | `Smallest step` |
  | Reading Tracker | `reading` | `BookOpen` | `library` (linen book) | `{count} books` |
  | Time Audit | `timeAudit` | `Clock` | `dashboard` (minimalist desk) | `Track daily hours` |
  | Goals | `goals` | `Target` | `goals` (horizon ridge) | `{count} goals` |

  - **Card Anatomy** (`min-h-[88px] rounded-[20px] p-4 relative overflow-hidden glass-card glass-card-interactive`):
    - Background photo peek anchored right (`w-[55%] inset-y-0 right-0 opacity-[0.22] dark:opacity-[0.26]`) masked smoothly with `bg-gradient-to-r from-[var(--lg-surface-base)] via-[var(--lg-surface-base)]/80 to-transparent` so text contrast stays ultra-crisp in **both Light and Dark themes**.
    - Top row: quiet icon glyph container (`w-8 h-8 rounded-[10px] bg-[var(--lg-accent-soft)] text-[var(--lg-accent-text)] flex items-center justify-center`) + subtle hover-sliding `ArrowUpRight` (`w-4 h-4`, shifts `+2px/-2px` on hover).
    - Bottom block: Module title (`15px font-semibold text-[var(--lg-text)]`), live subtitle (`12px tabular-nums text-[var(--lg-text-secondary)]`).
  - **Layout**: `grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-3 gap-3.5`.
  - **Important Constraint**: Card hover uses subtle border brightening (`--lg-border-strong`) + `translateY(-1px)` + soft shadow — **never** flashy scale jumps or glowing green neon outlines.

---

## 9. Quick Actions Specification

- **`[VERIFIED]` Current Actions**:
  1. Hero `+ Add task` (`openNew`)
  2. Hero `Customize` (`setCustomizeOpen(true)`)
  3. Global floating `QuickCaptureFAB` (`Task`, `Note`, `Idea`, `Reminder`, `Expense` + voice input)
  4. Checklist empty-state `+ Add first task`
  5. Sunday review banner `Open review` (conditional)
- **`[DESIGN]` Clear Hierarchy & Grouping**:
  - **Primary (1 hero CTA)**: `+ Add task` inside the hero (`glass-btn-primary`, `min-h-[44px]`).
  - **Secondary (1 quiet control)**: `Customize` beside primary CTA inside hero (translucent glass ghost button, icon-only at `<640px` with `aria-label`, icon + label at `≥640px`).
  - **Tertiary (Contextual inline action)**: Subtle `+ New task` ghost icon/text action in the right side of the `Daily Checklist` card header (for fast capture after scrolling past the hero).
  - **Global Ambient Capture**: Keep existing `QuickCaptureFAB` untouched (bottom-right thumb zone) — zero duplicate floating buttons.
  - **Mobile Arrangement (`320–430px`)**: Hero action row keeps `+ Add task` flexible (`flex-1 sm:flex-none`) + `Customize` square `44×44px` icon button side by side on **one crisp line** — zero wrapping, strong thumb reachability.

---

## 10. Typography and Color Specification

### Typography Scale (`[DESIGN]`)
> Note (`[ASSUMPTION]`): Keep the project’s loaded **`Inter`**, **`IBM Plex Mono`**, and **`Amiri`** fonts in Phase 2 to avoid font-loading shifts and preserve brand stability; if you want a more distinctive display personality in a later phase, upgrading **only** display headings to **`Plus Jakarta Sans`** or **`Manrope`** (`@theme --font-display`) is an optional enhancement.

| Role | Size (Mobile → Desktop) | Weight | Line Height | Tracking | Color Token | Notes |
|---|---|---|---|---|---|---|
| Hero Greeting (`h1`) | `28px` → `40px` (`clamp(1.75rem,3.2vw,2.5rem)`) | `600` | `1.08` | `-0.03em` | `#F5F7F5` | `text-wrap: balance` |
| Hero Date Line | `13px` | `500` | `1.3` | `0.01em` | `#B8CEC1` | Sentence case (drop all-caps shouting) |
| Primary KPI Numeral | `24px` → `28px` | `600` | `1.15` | `-0.025em` | `--lg-text` | `tabular-nums` mandatory |
| Section Title (`h2`) | `16px` → `17px` | `600` | `1.3` | `-0.015em` | `--lg-text` | Sentence case, clean count beside in `--lg-text-muted` |
| Module / Card Title (`h3`) | `15px` | `600` | `1.35` | `-0.01em` | `--lg-text` | Truncate safely |
| Task Row / Body Prose | `14px` → `15px` | `400` / `500` | `1.45` | `0` | `--lg-text` | `65ch` max on descriptions |
| Secondary Label / Metadata | `12px` | `500` | `1.35` | `0.005em` | `--lg-text-secondary` | Unboxed with `·` separators |
| Micro Tick (Chart / Week strip) | `11px` | `500` | `1.2` | `0.01em` | `--lg-text-secondary` | **Floor = `11px`** (zero `8–10px` on Dashboard) |

### Color Palette (100% Reuse of Existing `src/index.css` Tokens)

| Semantic Role | Dark Mode (`html.dark`) | Light Mode (`:root`) | Existing Token |
|---|---|---|---|
| Main Canvas (60%) | `#080B0A` | `#F4F7F5` | `--lg-bg` |
| Secondary Canvas | `#101613` | `#EAF0EC` | `--lg-bg-secondary` |
| Primary Card Surface (30%) | `#151D19` (translucent) | `#FFFFFF` (translucent) | `--lg-surface-base` / `--lg-surface` |
| Elevated Surface | `#1B2520` (translucent) | `#F8FBF9` (translucent) | `--lg-surface-elevated-base` / `--lg-surface-elevated` |
| Subtle Interactive Wash | `rgba(255,255,255,0.055)` | `rgba(20,32,25,0.045)` | `--lg-surface-subtle` |
| Primary Text | `#F5F7F5` | `#142019` | `--lg-text` |
| Secondary Text | `#A7B3AC` | `#526158` | `--lg-text-secondary` |
| Muted Text | `#748078` | `#647269` | `--lg-text-muted` |
| Primary Accent (10%) | `#10B981` | `#059669` | `--lg-accent` |
| Accent Text (high contrast) | `#34D399` | `#047857` | `--lg-accent-text` |
| Accent Hover / Pressed | `#059669` / `#047857` | `#047857` / `#065F46` | `--lg-accent-hover` / `--lg-accent-pressed` |
| Hairline Border | `rgba(255,255,255,0.10)` | `rgba(20,32,25,0.10)` | `--lg-border` |
| Strong Hover Border | `rgba(255,255,255,0.17)` | `rgba(20,32,25,0.17)` | `--lg-border-strong` |
| Semantic Success / Warning / Danger | `#34D399` / `#FBBF24` / `#F87171` | `#059669` / `#B45309` / `#C62F3B` | `--lg-success` / `--lg-warning` / `--lg-danger` |

---

## 11. Liquid Glass Specification

**Hierarchy Principle**: Glass is earned by elevation layer, not sprayed on every rectangle.

| Surface Layer | Elements | Treatment | Blur | Border | Shadow |
|---|---|---|---|---|---|
| **Layer 0 — Canvas** | App shell backdrop | Solid `--lg-bg` with faint ambient emerald depth (`--lg-ambient-*`) | None | None | None |
| **Layer 1 — Primary Cards** | Daily Checklist, Metric Ledger, Weekly Chart, Priority Rail, Module Portals, Discipline Ledger | `.glass-card` (`--lg-surface`) | `var(--lg-blur-card)` (`12px`) | `1px solid var(--lg-border)` | `--lg-shadow-card` (subtle inset top specular) |
| **Layer 2 — Embedded Hero Lens & Floating Strip** | Hero Completion Lens, Bottom Dock, Mobile Header | `.glass-elevated` / frosted inline lens | `18px–24px` | `1px solid rgba(255,255,255,0.14)` | Deep soft lift shadow |
| **Layer 3 — Inside Cards** | Inner metric cells, checklist rows, life area items, discipline cells, priority rows | **ZERO blur, ZERO card border.** Transparent + `1px` hairline `divide-y`/`divide-x` + hover `--lg-surface-subtle` | **None** | Hairline separator only | None |

**Explicit Restrictions**:
- **Never nest `.glass-card` or bordered rounded tiles inside `.glass-card`.**
- **Max 1 active backdrop-blur layer** in any vertical scroll stack (`Daily Checklist` and rows remain crisp on Android WebView at 60 FPS).
- Honor `@media (prefers-reduced-transparency: reduce)` already declared in `src/index.css:543–557`.

---

## 12. Iconography and Motion

### Iconography (`[DESIGN]`, reusing `lucide-react`)
- **Family**: `lucide-react` (already installed & used project-wide).
- **Sizes**:
  - Navigation / inline actions: `16px` (`w-4 h-4`).
  - Module portal icons: `18px` (`w-[18px] h-[18px]`).
  - Hero / Empty state icons: `20–24px`.
- **Stroke weight**: Uniform `1.75` (`stroke-[1.75]`) except completed task checkmark (`stroke-[2.5]`).
- **Style**: Outlined consistently (no mixing filled emojis/glyphs — **replace** `'★ '` prefix in `QuickNotesStrip.tsx:328` with a clean `Pin` Lucide icon).
- **Container rule**: Reserve rounded icon tiles (`w-8 h-8 rounded-[10px] bg-[var(--lg-accent-soft)]`) strictly for the **6 Module Portal cards**; **do not** put icon boxes beside every KPI, row, or bullet.

### Motion & Micro-Interactions (`[DESIGN]`, compositor-only)
- **Hero entrance**: Reuse `.animate-view-enter` (`240ms cubic-bezier(0.22,1,0.36,1)` `backwards` — preserves PR-01A fixed-position safety). No delayed fade-ins that hide above-the-fold text.
- **Card hover / press**: `border-color`, `transform` (`hover:-translate-y-[1px] active:scale-[0.988]`), `box-shadow` within `160–180ms`.
- **Primary CTA / Week selector press**: `active:scale-[0.97]` (`140ms`).
- **Progress ring & animated counters**: Keep existing `GlassAnimatedNumber` + smooth SVG stroke transition.
- **Weekly bar grow**: Existing `.animate-bar-grow` (`transform: scaleY`, staggered `30ms` per bar).
- **Reduced motion**: Existing `@media (prefers-reduced-motion: reduce)` in `src/index.css:1100` remains enforced.

---

## 13. Responsive Design Blueprint

| Viewport | Outer Canvas & Padding | Hero Height & Layout | Primary KPIs | Workspace Split (Checklist + Rail) | Module Portals (`Shortcuts`) | Touch Targets |
|---|---|---|---|---|---|---|
| **`320px`** | `px-3`, single col, `gap-4` | `min-h-[210px]`, stacked copy + inline horizontal completion lens; actions 1-row (`+ Add task` flex-1 + `44×44` icon) | `grid-cols-2` hairline ledger (`min-h-[72px]`) | Stacked: Checklist first, Weekly Chart below, Priority tabs below | `grid-cols-1` (clean horizontal strip height `76px`) | All `≥44px` (checkbox hitbox expanded to `44×44` via negative margin padding) |
| **`360px`** | `px-3.5`, single col | Same stacked hero with clearer right-side lamp breathing room | `grid-cols-2` | Stacked | `grid-cols-1` (keeps Uzbek labels clean) | `≥44px` |
| **`390px`** | `px-4`, single col | `min-h-[220px]`, full lamp visible behind subtle right vignette | `grid-cols-2` | Stacked | `grid-cols-2` (`min-h-[96px]`) | `≥44px` |
| **`430px`** | `px-4`, single col | `min-h-[228px]` | `grid-cols-2` | Stacked | `grid-cols-2` | `≥44px` |
| **`768px`** | `px-6`, `max-w-5xl` | `min-h-[244px]`, **2-zone hero split** (copy left + Glass Completion Lens right) | `grid-cols-4` single row | Stacked (`Checklist` wide, `Weekly` + `Priority` side-by-side `grid-cols-2`) | `grid-cols-3` (`2` rows) | `≥40–44px` |
| **`1024px`** | `px-6`, sidebar `256px` | `min-h-[256px]`, 2-zone split | `grid-cols-4` single row | **12-col Bento (`col-span-7` Checklist / `col-span-5` Right Rail)** | `grid-cols-3` | `≥40px` |
| **`1440px`** | `px-8`, **expand `<main>` to `max-w-6xl` (`1152px`)** | `min-h-[276px]`, generous breathing room revealing full concrete/lamp/emerald window | `grid-cols-4` single row | **12-col Bento (`col-span-8` Checklist / `col-span-4` Right Rail)** | `grid-cols-3` (`2` rows, lush spacing) | `≥40px` |

- **Overflow safety**: Every text cell uses `min-w-0 truncate` or `text-balance`; horizontal category filter row uses `overflow-x-auto no-scrollbar`; week strip uses `grid-cols-7` with `2–3` char short labels (`shortDayLabel`).
- **Mobile sticky cap**: Mobile top header (`52px`) + bottom dock (`64px`) = `116px` (`~13.7%` of `844px` height on `390×844` — stays cleanly inside the `15%` sticky cap).

---

## 14. Functionality Preservation Map

Every single existing handler, data binding, preference, and route **MUST** remain 100% intact:

| Existing Feature | Source Binding (`DashboardView.tsx`) | Preservation in Redesign |
|---|---|---|
| Daily progress computation | `computeDailyProgress(state, selectedDate)` | Powers Hero Glass Lens + Metric Ledger + Checklist counter |
| Overall streak | `computeOverallStreak(state)` | Shown in Hero Glass Lens + Metric Ledger `Streak` cell |
| Date switcher (`weekDates`) | `setSelectedDate(iso)` | Docked translucent 7-day strip directly beneath hero |
| Greeting & locale | `greeting`, `lang` (`uz`/`en`), `copy[lang]` | Preserved in Hero `<h1>` + bilingual copy throughout |
| Sunday Review Banner | `isSunday && !weeklyReviewDone` → `onNavigate('review')` | Rendered directly below week strip when active (with subtle emerald hairline tint — fixed in PR-08 F-009) |
| Widget order & visibility | `prefs.widgetOrder`, `prefs.hiddenWidgets` | **Fully preserved.** Primary Bento wrapper groups `checklist` + `weeklyChart` + `priorityOverview` when adjacent, OR falls back seamlessly to `renderWidget(id)` in user-customized order |
| Compact layout mode | `prefs.layout === 'compact'` | Tightens hero/card padding and ledger vertical padding cleanly |
| Task CRUD | `openNew`, `openEdit`, `saveTask`, `toggleTask`, `deleteId` ConfirmDialog | Identical state updates, sheets, and confirmation modal |
| Category filter | `categoryFilter` (`all` + 6 categories) | Converted visually to clean single-line segmented/underline filter strip inside Checklist header |
| 12 Life Areas visibility toggle | `prefs.visibleAreas`, `DEFAULT_LIFE_AREAS` | Preserved identically in Customize Sheet & open hairline ledger |
| Smart Insights | `smartInsights` memo (recorded data only) | Preserved identically; zero fabricated metrics |
| Digital Discipline & Qaza | `getPhoneUsageForDate`, `state.safeMode`, `state.qaza`, `state.reminders` | All 4 navigation buttons preserved (`wellbeing`, `safeMode`, `qaza`, `reminders`) |
| Quick Notes Strip | `<QuickNotesStrip state={state} onUpdate={onUpdate} />` | Preserved with pin/delete handlers |
| QuickCaptureFAB | Global FAB in `App.tsx` / `QuickCapture.tsx` | Untouched |
| Customize Sheet | `moveWidget`, `toggleWidgetHidden`, `toggleAreaVisible`, `Restore default` | Untouched logic |
| Auth / Cloud Sync / Guest / Offline | Shell & `AppDataState` props | Zero changes to Firebase Auth, Firestore, sync, or offline storage |

---

## 15. Before-Redesign Screenshot Evidence

> **Explicit Tool Limitation**: **No browser rendering or screenshot tools are available in this environment** (`DISPLAY=UNSET`, `playwright`/`chromium`/`google-chrome`/`firefox` are not installed). **No baseline screenshots could be captured**, and **no screenshots are fabricated**.

- **`[VERIFIED]` Visual evidence collected instead**: All 6 bundled raster assets in `/src/assets/images/` were directly opened and visually inspected via file viewer.
- **What IS confirmed from direct code + asset inspection**: `hero_dashboard_calm_1798277561864.jpg` is high quality with clear left/right editorial balance, and current TSX/CSS applies `compact` vertical compression + dual dark scrims + blur blob over it.
- **Action required before/during Phase 2 implementation**: In a browser-enabled environment (or preview pane), capture **`390×844`** and **`1440×900`** baseline screenshots in **Dark Mode** and **Light Mode** before merging Phase 2 so before/after visual deltas are verified pixel-for-pixel.

---

## 16. Proposed Dashboard Layout Diagram

### Desktop (`1440px` — inside `max-w-6xl` beside `256px` sidebar)
```text
┌────────────────────────────────────────────────────────────────────────────┐
│ HERO (276px · hero_dashboard_calm · left-to-right scrim · dome lamp right) │
│                                                                            │
│   Wednesday, December 31                       ┌──────────────────────┐    │
│   Good afternoon                               │  ( 68% )  5/7 done   │    │
│   2 tasks remaining today                      │   ring    2 left     │    │
│                                                │           7d streak  │    │
│   [ + Add task ]   [ ⚙ Customize ]             └──────────────────────┘    │
└────────────────────────────────────────────────────────────────────────────┘
┌────────────────────────────────────────────────────────────────────────────┐
│  Mon 29   Tue 30   [Wed 31]   Thu 1   Fri 2   Sat 3   Sun 4   (1 glass bar)│
└────────────────────────────────────────────────────────────────────────────┘
┌────────────────────────────────────────────────────────────────────────────┐
│  Habits          │  Workout        │  Learning         │  Streak           │
│  4/6             │  Done           │  45 min           │  7 d              │
│  ━━━━──          │  Logged today   │  Active study     │  Personal rhythm  │
└────────────────────────────────────────────────────────────────────────────┘
┌────────────────────────────────────────────────┬───────────────────────────┐
│ DAILY CHECKLIST (8 cols · primary glass card)  │ WEEKLY MOMENTUM (4 cols)  │
│ 5/7 done · Water 1200/2500 ml        [+ Task]  │ Weekly avg: 74%           │
│ All  Discipline  Education  Fitness  Finance   │   ▁  ▃  █  ▆  ▄  ▂  ▅    │
│ ────────────────────────────────────────────── │   M  T [W] T  F  S  S    │
│ [✓] Morning reading · Worship · 06:30   [✎][🗑] ├───────────────────────────┤
│ [ ] Deep work block · Discipline · 10:00       │ PRIORITY FOCUS (tabs)     │
│ [ ] Evening workout · Fitness · 18:00          │ [Attention][Soon][Done]   │
│                                                │ · Overdue task · Dec 30   │
│                                                │ · Project due · Jan 2     │
│                                                ├───────────────────────────┤
│                                                │ SMART INSIGHTS (open)     │
│                                                │ · 1 earlier task pending  │
└────────────────────────────────────────────────┴───────────────────────────┘
┌────────────────────────────────────────────────────────────────────────────┐
│ DIGITAL DISCIPLINE & QAZA (open 4-col hairline ledger — zero nested boxes) │
│ Phone 42/180m   │  Safe Mode: On   │  Qaza today: 2   │  Alerts: 4         │
└────────────────────────────────────────────────────────────────────────────┘
┌────────────────────────────────────────────────────────────────────────────┐
│ LIFE AREAS OVERVIEW · 12 (open 4×3 hairline ledger — zero nested boxes)    │
│ Annual 3 · 40%  │ Quarterly 2 · 60% │ Monthly 4 · 50% │ Daily tasks 5/7    │
│ Habits 4/6      │ Education 45m     │ Fitness 3 wk    │ Finance 2.4M UZS   │
│ Islamic 3/5 · 8 │ Active proj 2     │ Reading 1/4     │ Skills 6/15        │
└────────────────────────────────────────────────────────────────────────────┘
┌───────────────────────────┬───────────────────────────┬────────────────────┐
│ [Icon] Second Brain     ↗ │ [Icon] Projects         ↗ │ [Icon] Focus Start↗│
│ 14 notes  [photo peek]    │ 2 active   [photo peek]   │ Smallest step      │
├───────────────────────────┼───────────────────────────┼────────────────────┤
│ [Icon] Reading Tracker  ↗ │ [Icon] Time Audit       ↗ │ [Icon] Goals      ↗│
│ 8 books   [photo peek]    │ Track daily hours         │ 5 goals            │
└───────────────────────────┴───────────────────────────┴────────────────────┘
┌────────────────────────────────────────────────────────────────────────────┐
│ QUICK NOTES & IDEAS · 3 (editorial hairline list with Pin icon & · meta)   │
└────────────────────────────────────────────────────────────────────────────┘
```

### Mobile (`390px` — single column)
```text
┌────────────────────────────────────┐
│ [MY LIFE OS]   [🔍][AI][☁][☾]     │  ← floating 52px header
├────────────────────────────────────┤
│ ┌────────────────────────────────┐ │
│ │ HERO (220px · calm lamp right) │ │
│ │ Wednesday, Dec 31              │ │
│ │ Good afternoon                 │ │
│ │ ┌────────────────────────────┐ │ │
│ │ │ (68%) 5/7 · 2 left · 7d    │ │ │
│ │ └────────────────────────────┘ │ │
│ │ [ + Add task         ] [ ⚙ ]   │ │
│ └────────────────────────────────┘ │
│ ┌────────────────────────────────┐ │
│ │ M29 T30 [W31] T1  F2  S3  S4   │ │  ← 1 unified strip
│ └────────────────────────────────┘ │
│ ┌───────────────┬────────────────┐ │
│ │ Habits   4/6  │ Workout  Done  │ │  ← 2×2 hairline ledger
│ ├───────────────┼────────────────┤ │
│ │ Learn   45m   │ Streak    7d   │ │
│ └───────────────┴────────────────┘ │
│ ┌────────────────────────────────┐ │
│ │ DAILY CHECKLIST        [+Task] │ │  ← above/at first scroll
│ │ [All] [Discipline] [Ed] →      │ │
│ │ [✓] Morning reading            │ │
│ │ [ ] Deep work block            │ │
│ └────────────────────────────────┘ │
│ ┌────────────────────────────────┐ │
│ │ WEEKLY MOMENTUM      74% avg   │ │
│ │   ▂  ▄  █  ▆  ▃  ▁  ▅         │ │
│ └────────────────────────────────┘ │
│   Priority Focus (tabbed card)     │
│   Discipline (2×2 open ledger)     │
│   Life Areas (2×6 open ledger)     │
│   Module Portals (2×3 photo peek)  │
│   Quick Notes (editorial list)     │
└────────────────────────────────────┘
│  [Home][Tasks][Learn][Body][More]  │  ← floating 64px dock (+ FAB)
```

---

## 17. Prioritized Implementation Roadmap (Phase 2 — Not Started)

| Phase | Visual Objective | Components Affected | Expected Visible Result | Risk | Required Checks & Verification |
|---|---|---|---|---|---|
| **P2.1 — Hero & Week Strip Transformation** | Biggest visual leap immediately above the fold | `src/components/visuals/index.tsx` (add optional directional scrim/right-slot prop), `src/components/DashboardView.tsx` | Full architectural dome-lamp photo shines through, embedded Glass Completion Lens, unified 1-bar week strip | Low (`GlassVisualHero` is shared — make new props opt-in so other modules don't shift) | `tsc --noEmit`, `npm run build`, screenshot check of Dashboard + Fitness/Quran heroes (`390px` & `1440px`, Dark & Light) |
| **P2.2 — Metric Ledger & Desktop Bento Grid** | Replace uniform stacked boxes with true OS hierarchy | `src/components/DashboardView.tsx`, `src/App.tsx:807` (`max-w-5xl` → `max-w-6xl`) | 4-col hairline KPI ledger, `8/4` Checklist + Weekly Chart/Priority Rail split, `112px` chart bars | Medium (preserve `prefs.widgetOrder` & `hiddenWidgets` when user reorders) | Verify default order AND custom order/hidden widgets in Customize Sheet; `tests/sync.test.ts`; screenshots `320px`/`390px`/`1024px`/`1440px` |
| **P2.3 — Open Hairline Ledgers (Zero Nested Boxes)** | Eliminate 16 nested bordered tiles | `src/components/DashboardView.tsx` (`disciplineSummary`, `lifeAreas`, `smartInsights`) | Clean, breathable Swiss-editorial hairlines; higher contrast numerals | Low | Check Uzbek long labels (`Raqamli intizom`, `Koʻnikma bosqichlari`) for truncation at `320px` |
| **P2.4 — Visual Module Portal Cards & Quick Notes Polish** | Give 6 core modules instant icon + photographic identity | `src/components/DashboardView.tsx` (`shortcuts`), `src/components/QuickCapture.tsx` (`QuickNotesStrip` replace `'★ '` with `Pin` icon) | Lush 3×2 OS portal cards reusing existing `VISUAL_ASSETS` | Low | Confirm Light Mode text contrast over masked right photo peek; verify all 6 navigation routes |

---

## 18. Risks and Technical Constraints

1. **Shared `GlassVisualHero` Blast Radius** (`[VERIFIED]`): `GlassVisualHero` is used across multiple modules (Fitness, Reading, Quran, Goals, Arabic, etc.). **Do not change its default scrim/height blindly.** Add opt-in props (`variant="command"`, `aside={...}`, `objectPositionOverride`) so only Dashboard opts into the new directional hero layout.
2. **Customizable `widgetOrder` Interaction** (`[VERIFIED]`): Users can reorder/hide all 9 widgets via `prefs.widgetOrder`. In Phase 2, keep `DEFAULT_DASHBOARD_WIDGETS` unchanged and only activate the `8/4` Bento pairing when `checklist` and `weeklyChart` (or `priorityOverview`) appear in adjacent visible order — otherwise render gracefully at full width.
3. **Android WebView Blur Performance** (`[VERIFIED]`): Keep `backdrop-filter: none` on nested rows/cells and avoid adding extra `backdrop-blur` wrappers inside the Checklist or Life Areas grids.
4. **Main Container Width (`max-w-5xl` → `max-w-6xl`)** (`[VERIFIED]`): Widening `<main>` in `src/App.tsx:807` affects **every** route, not just Dashboard. Check whether secondary narrow-form views (`Settings`, `Account`, `Journal`) prefer `max-w-5xl` or look balanced at `max-w-6xl` (`[ASSUMPTION]` — confirm before changing globally, or apply `max-w-6xl` conditionally on Dashboard only).
5. **Dual-Theme Contrast on Photo Peeks**: Module portal cards with photo peeks must use CSS variable mask gradients (`from-[var(--lg-surface-base)]` / Light `#FFFFFF` vs Dark `#151D19`) so Light Mode never puts dark text over a dark photograph.

---

## 19. Final Design Decisions

| Decision | Status | Rationale |
|---|---|---|
| **Keep `hero_dashboard_calm_1798277561864.jpg`** | **`[DESIGN]` Confirmed** | Directly inspected; studio-grade architectural photo ruined only by `compact` cropping and heavy triple scrim. |
| **Embed Completion Ring inside Hero Glass Lens** | **`[DESIGN]` Confirmed** | Creates ONE unmistakable focal anchor and brings Daily Checklist dramatically closer to the fold. |
| **Collapse 7 boxed day buttons → 1 unified glass strip** | **`[DESIGN]` Confirmed** | Reduces chrome clutter immediately beneath the hero while preserving exact `setSelectedDate` behavior. |
| **Eliminate nested cards in `disciplineSummary` & `lifeAreas`** | **`[DESIGN]` Confirmed** | Removes 16 redundant borders in favor of crisp hairline ledgers and single-elevation depth. |
| **Use `8/4` Desktop Bento for Checklist + Weekly/Priority Rail** | **`[DESIGN]` Confirmed** | Elevates primary daily execution while keeping momentum and attention alerts scannable in parallel. |
| **Reuse 6 existing `VISUAL_ASSETS` inside Module Portal cards** | **`[DESIGN]` Confirmed** | Zero new image generation or bundle bloat needed; delivers strong OS identity immediately. |
| **Keep `Inter` + `IBM Plex Mono` + `Amiri` for Phase 2** | **`[ASSUMPTION]` Confirm** | Lowest risk for Uzbek diacritics (`ʻ`, `ʼ`) and existing layout math; optional `Plus Jakarta Sans`/`Manrope` display swap can follow separately. |
| **Widen `<main>` from `max-w-5xl` to `max-w-6xl` (Dashboard only vs global)** | **`[ASSUMPTION]` Confirm** | Recommended for Dashboard `1440px` presence; scope globally only after checking other views. |
| **No new dependencies, no Firebase changes, no logic rewrites** | **`[DESIGN]` Confirmed** | Pure presentation upgrade honoring all PR-01–PR-08 safety, accessibility, and sync guarantees. |
