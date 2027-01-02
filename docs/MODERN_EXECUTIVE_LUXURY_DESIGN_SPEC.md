> **Governance Notice (Stage 0 — `MLO-DS-STAGE-00`):** Visual identity rules in this document are **superseded** by [`docs/CINEMATIC_EXECUTIVE_LIQUID_GLASS_SPEC.md`](./CINEMATIC_EXECUTIVE_LIQUID_GLASS_SPEC.md) (`MLO-CELG-SPEC-01`). This file is preserved intact as **historical specification provenance**.

# MY LIFE OS — Modern Executive Luxury Visual Identity Specification

**Document ID:** `MEL-SPEC-01`  
**Phase:** Visual Identity Redesign — Phase 1 (Design Exploration & Specification ONLY)  
**Design Concept Name:** **MODERN EXECUTIVE LUXURY**  
**Status:** Specification complete — **NOT implemented, NOT rendered, NOT visually tested**  
**Target Codebase:** MY LIFE OS (React + Vite + Tailwind CSS v4)  
**Scope Guarantee:** Read-only phase. Zero source files, CSS tokens, themes, components, dependencies, Firebase configs, Auth, Firestore rules, or backend files were modified.

> **Legend — Facts vs. Recommendations**  
> - **[VERIFIED FACT]** — Directly observed in the current repository (`src/`, `index.html`, `public/`) or computed mathematically from exact HEX values using the WCAG 2.1 relative luminance formula.  
> - **[RECOMMENDATION]** — Proposed target design decision, token value, component treatment, or future migration step for Phase 2+.  
> - **[NOT RENDERED]** — Visual concepts and ASCII blueprints in this document describe planned layouts; no screenshots of Modern Executive Luxury exist yet.

---

## 1. Final Visual Identity Principles

**[RECOMMENDATION]** Modern Executive Luxury positions MY LIFE OS as a quiet, high-trust **personal executive operating system** — closer to brushed anodized aluminum, tailored charcoal wool, architectural stationery, and precision horology than to a gamified tracker, neon dashboard, or green wellness template.

### 1.1 Three Core Identity Pillars
1. **Strong & Professional** — Anchored in **Graphite (`#171A20`)** and **Deep Blue (`#263D60`)**; decisive typographic hierarchy, disciplined hairline rules, crisp alignment, and zero visual gimmicks.
2. **Modern & Technological** — Precision tabular numerals (`tabular-nums`), restrained GPU-composited motion (`≤200ms` routine interactions), subtle single-layer translucent chrome (not frosted everywhere), and structured data density.
3. **Elegant & Premium** — Generous breathing room, monochrome-cool neutrality (**Silver `#AAB4C3`** and **Platinum `#D9DEE7`**), whisper-quiet specular top highlights, and deliberate restraint in color allocation.

### 1.2 Governing Design Rules
- **60–30–10 Color Discipline:** ~60% neutral canvas (`#171A20` Dark / `#F3F4F6` Light), ~30% architectural surfaces & hairline structure, ~10% restrained **Deep Blue (`#263D60`)** interaction accents.
- **Explicit Rejections:**
  - **Electric Blue is prohibited** as a primary accent, glow, CTA, or dominant surface color. All derived blues must stay within **HSL Hue `214°–216°`** and **Saturation `≤ 44%`**.
  - **Emerald Green is retired** as the primary brand accent, navigation active state, button fill, focus ring, and hero glow.
- **Selective Liquid Glass (Not Everywhere):** Reserve translucent blur strictly for floating/persistent chrome (header, bottom navigation dock, elevated sheets/dialogs, expanded player). Keep primary data cards, ledgers, task rows, and forms predominantly crisp solid-tinted architectural surfaces with subtle `1px` hairlines.
- **Content Over Decoration:** Zero decorative pulsing dots, zero ghost watermarks, zero thick left accent stripes (`border-l-4`), zero static pill-badge sandwiches around metadata. Use clean unboxed text separated by typographic delimiters (`·`, `/`).
- **Hue-Independent State Signaling:** Success, warning, error, priority, and active states must pair color with explicit text labels and/or functional icons (`CheckCircle2`, `AlertCircle`, `aria-current="page"`, `aria-pressed`).
- **Equal Craft Across Both Themes:** Dark Mode and Light Mode are authored as independent tonal systems sharing one semantic token contract — never a CSS invert filter.

---

## 2. Complete Color Token Proposal (with HEX Values)

**[RECOMMENDATION]** Every brand, neutral, surface, and interactive token below is derived directly from the five approved foundation colors. Semantic status colors remain subtly desaturated so they communicate function without competing with Deep Blue.

### 2.1 Approved Foundation Palette

| Role | Name | HEX | HSL (computed) | Usage Mandate |
|---|---|---|---|---|
| Primary Dark | **Graphite** | `#171A20` | `220°, 16%, 11%` | Dark Mode canvas & Light Mode primary ink |
| Secondary Neutral | **Silver** | `#AAB4C3` | `216°, 17%, 72%` | Dark Mode secondary text, icons & precision metallic cues |
| Primary Light | **Soft White** | `#F3F4F6` | `220°, 14%, 96%` | Light Mode canvas & Dark Mode primary ink / CTA label |
| Light Detail | **Platinum** | `#D9DEE7` | `219°, 22%, 88%` | Light Mode hairline borders, dividers & subtle structural tracks |
| Primary Accent | **Deep Blue** | `#263D60` | `216°, 43%, 26%` | Primary CTAs, active controls, Light Mode focus & links |

### 2.2 Derived Accent Ramp (Restrained Slate-Navy — Zero Electric Blue)

| Token Purpose | HEX | HSL (computed) | Relationship to `#263D60` |
|---|---|---|---|
| Deep Blue Pressed (Light) | `#16253B` | `216°, 46%, 16%` | `-10%` lightness for active press on Light Mode |
| Deep Blue Pressed (Dark) / Hover (Light) | `#1E314D` | `216°, 44%, 21%` | `-5%` lightness deep navy anchor |
| **Deep Blue Base (Approved)** | **`#263D60`** | **`216°, 43%, 26%`** | Primary brand accent anchor |
| Deep Blue Hover (Dark) | `#314D77` | `216°, 42%, 33%` | `+7%` lightness restrained hover lift |
| Deep Blue Soft Wash (Light) | `#E5EAF2` | `217°, 34%, 92%` | Active nav/pill surface on Light Mode |
| Deep Blue Soft Wash (Dark) | `#222E40` | `216°, 31%, 19%` | Active nav/pill surface on Dark Mode |
| Steel Focus / Interactive Rim (Dark) | `#7E9BC2` | `214°, 36%, 63%` | Visible focus ring & Dark Mode CTA rim (non-electric) |
| Steel Accent Text / Link (Dark) | `#93ADCF` | `214°, 39%, 69%` | Accessible text/icon accent on Graphite surfaces |
| Steel Active Label (Dark Nav) | `#D5E0EE` | `213°, 44%, 88%` | Ultra-legible label inside active Dark Mode nav |

> **Electric Blue Audit Check:** Typical electric blues sit around `S = 80%–100%`, `L = 45%–60%` (e.g., `#2563EB`, `#3B82F6`, `#007BFF`). Every proposed accent token above sits at **`H = 213°–217°` and `S = 31%–46%`**, completely excluding electric blue.

### 2.3 Derived Neutral Ramp

| Dark Surface / Ink Step | HEX | Light Surface / Ink Step | HEX |
|---|---|---|---|
| Canvas Recess | `#12151A` | Card Elevated / Base | `#FFFFFF` |
| **Primary Canvas (Graphite)** | **`#171A20`** | **Primary Canvas (Soft White)** | **`#F3F4F6`** |
| Secondary Chrome / Sidebar | `#1C2027` | Secondary Chrome / Sidebar | `#E9ECF1` |
| Primary Card Surface | `#1F242C` | Recessed Control / Track | `#E2E6EE` |
| Elevated Sheet / Dialog | `#262C36` | **Hairline Border (Platinum)** | **`#D9DEE7`** |
| Subtle Hover Surface | `#2A303B` | Strong Border | `#BFC7D5` |
| Input Border (WCAG 3:1 UI) | `#646F80` | Input Border (WCAG 3:1 UI) | `#7E8899` |
| Muted Text / Label | `#8490A1` | Muted Text / Label | `#5E687A` |
| **Secondary Text (Silver)** | **`#AAB4C3`** | Secondary Text | `#495262` |
| Disabled Text (exempt) | `#5E6570` | Disabled Text (exempt) | `#8E97A6` |
| **Primary Text (Soft White)** | **`#F3F4F6`** | **Primary Text (Graphite)** | **`#171A20`** |

### 2.4 Functional Semantic Status Colors (Distinct, Desaturated)

Status hues are strictly reserved for **real functional meaning** (errors, destructive actions, overload warnings, completed confirmation) and never used as brand decoration:

| Semantic Role | Dark FG | Dark Soft BG | Light FG | Light Soft BG |
|---|---|---|---|---|
| **Success** (muted sage, non-brand) | `#6EA88F` | `#1F302C` | `#266A52` | `#E6F0EC` |
| **Warning** (muted brass) | `#D9B166` | `#302A1E` | `#8F5B12` | `#F6EEE0` |
| **Danger** (muted crimson) | `#D9777B` | `#322126` | `#A63038` | `#F6E7E8` |
| **Info** (aligned to Deep Blue ramp) | `#93ADCF` | `#222E40` | `#263D60` | `#E5EAF2` |

> **Why keep muted sage for functional success?** On a financial ledger, completed checkmark, or healthy time-budget status (`Boʻsh`), a restrained desaturated sage (`#266A52` / `#6EA88F`) preserves instant cognitive recognition without re-introducing bright Emerald (`#10B981` / `#059669`) as the brand identity. For brand/primary controls (CTAs, active navigation, active tabs, selected calendar day, progress rings), **Deep Blue (`#263D60`)** and **Steel Silver (`#93ADCF`)** are used exclusively.

---

## 3. Dark Mode Token Mapping (`html.dark`)

**[RECOMMENDATION]** Complete mapping to the existing `--lg-*` CSS custom property contract in `src/index.css` so all shared primitives migrate consistently without inventing a second variable prefix:

| CSS Custom Property | Proposed Dark Value | Notes |
|---|---|---|
| `--lg-bg` | `#171A20` | Primary Dark (Graphite) |
| `--lg-bg-secondary` | `#1C2027` | Sidebar & secondary shell plane |
| `--lg-surface-base` | `#1F242C` | Primary card base (`+5%` luminance lift over Graphite) |
| `--lg-surface-elevated-base` | `#262C36` | Sheets, modals, expanded player, tooltips |
| `--lg-surface-solid` | `rgba(31, 36, 44, 0.97)` | Reduced-transparency / no-blur fallback |
| `--lg-surface-subtle` | `rgba(170, 180, 195, 0.06)` | Silver-tinted row hover & segmented tracks |
| `--lg-surface-hover` | `rgba(170, 180, 195, 0.11)` | Hover fill on ghost/secondary controls |
| `--lg-text` | `#F3F4F6` | Soft White primary ink |
| `--lg-text-secondary` | `#AAB4C3` | Approved Silver secondary ink |
| `--lg-text-muted` | `#8490A1` | Upgraded to pass WCAG AA (`4.81:1` on card) |
| `--lg-text-subtle` | `#8490A1` | Placeholder text (`4.81:1` on card; replaces low-contrast subtle) |
| `--lg-accent` | `#263D60` | Approved Deep Blue (button/chip/fill anchor) |
| `--lg-accent-secondary` | `#314D77` | Restrained hover / progress highlight |
| `--lg-accent-hover` | `#314D77` | Dark Mode primary button hover lift |
| `--lg-accent-pressed` | `#1E314D` | Pressed state |
| `--lg-accent-text` | `#93ADCF` | Accessible steel-blue accent text/icons |
| `--lg-accent-soft-solid` | `#222E40` | Opaque active nav surface |
| `--lg-accent-soft` | `rgba(38, 61, 96, 0.42)` | Active nav pill & subtle selected wash |
| `--lg-accent-border` | `rgba(126, 155, 194, 0.45)` | Active nav & primary CTA rim on Graphite |
| `--lg-accent-glow` | `rgba(38, 61, 96, 0.28)` | Restrained architectural ambient depth (no neon glow) |
| `--lg-accent-contrast` | `#F3F4F6` | Soft White text on Deep Blue (`9.94:1`) |
| `--lg-border` | `rgba(170, 180, 195, 0.12)` | Subtle Silver hairline |
| `--lg-border-strong` | `rgba(170, 180, 195, 0.22)` | Stronger structural hairline / card hover |
| `--lg-input-border` *(new)* | `#646F80` | WCAG 1.4.11 (`3.06:1`) interactive control boundary |
| `--lg-input-bg` | `rgba(18, 21, 26, 0.68)` | Recessed Graphite input field |
| `--lg-input-focus-bg` | `#1F242C` | Crisp focused field |
| `--lg-highlight` | `rgba(243, 244, 246, 0.08)` | Whisper-quiet specular top edge |
| `--lg-surface` | `linear-gradient(180deg, rgba(243,244,246,0.04) 0%, transparent 32%), #1F242C` | Calm, mostly solid architectural card |
| `--lg-surface-elevated` | `linear-gradient(180deg, rgba(243,244,246,0.06) 0%, transparent 36%), #262C36` | Elevated overlay surface |
| `--lg-surface-chrome` | `rgba(23, 26, 32, 0.80)` | Translucent floating header/sidebar/dock |
| `--lg-surface-chrome-scrolled` | `rgba(23, 26, 32, 0.92)` | Scrolled mobile header |
| `--lg-surface-player` | `rgba(28, 32, 39, 0.88)` | Persistent mini/expanded media dock |
| `--lg-scrim` | `rgba(10, 12, 16, 0.68)` | Modal backdrop scrim |
| `--lg-state-hover` | `rgba(170, 180, 195, 0.07)` | Interactive row hover |
| `--lg-state-pressed` | `rgba(170, 180, 195, 0.13)` | Interactive row pressed |
| `--lg-state-selected` | `rgba(38, 61, 96, 0.42)` | Selected row / tab wash |
| `--lg-state-focus` | `#7E9BC2` | Focus-visible ring (`6.10:1` on canvas) |
| `--lg-state-disabled` | `#5E6570` | Disabled ink |
| `--lg-success` / `-soft` | `#6EA88F` / `rgba(110, 168, 143, 0.16)` | Functional success |
| `--lg-warning` / `-soft` | `#D9B166` / `rgba(217, 177, 102, 0.16)` | Functional warning |
| `--lg-danger` / `-soft` | `#D9777B` / `rgba(217, 119, 123, 0.16)` | Functional danger / critical |
| `--lg-info` / `-soft` | `#93ADCF` / `rgba(38, 61, 96, 0.36)` | Informational |
| `--lg-ambient-1` | `rgba(38, 61, 96, 0.14)` | Subtle top-left navy architectural light |
| `--lg-ambient-2` | `rgba(170, 180, 195, 0.04)` | Soft silver upper-right sheen |
| `--lg-ambient-3` | `rgba(18, 21, 26, 0.28)` | Deep lower graphite grounding |

---

## 4. Light Mode Token Mapping (`:root`)

**[RECOMMENDATION]** Complete mapping designed specifically for crisp **architectural stationery** feel — Soft White canvas, pure White elevated cards, Platinum structural hairlines, and Deep Blue controls:

| CSS Custom Property | Proposed Light Value | Notes |
|---|---|---|
| `--lg-bg` | `#F3F4F6` | Primary Light (Soft White) |
| `--lg-bg-secondary` | `#E9ECF1` | Sidebar & secondary shell plane |
| `--lg-surface-base` | `#FFFFFF` | Crisp elevated card surface |
| `--lg-surface-elevated-base` | `#FFFFFF` | Sheets, modals, popovers |
| `--lg-surface-solid` | `rgba(255, 255, 255, 0.98)` | Reduced-transparency / no-blur fallback |
| `--lg-surface-subtle` | `rgba(23, 26, 32, 0.04)` | Quiet segmented track / hover tint |
| `--lg-surface-hover` | `rgba(23, 26, 32, 0.075)` | Hover fill on secondary/ghost controls |
| `--lg-text` | `#171A20` | Approved Graphite primary ink |
| `--lg-text-secondary` | `#495262` | High-contrast graphite-silver secondary ink |
| `--lg-text-muted` | `#5E687A` | Muted labels (`5.62:1` on card) |
| `--lg-text-subtle` | `#6B7587` | Placeholders (`4.65:1` on card) |
| `--lg-accent` | `#263D60` | Approved Deep Blue |
| `--lg-accent-secondary` | `#314D77` | Subtle progress / secondary accent |
| `--lg-accent-hover` | `#1E314D` | Darker hover for crisp Light Mode press |
| `--lg-accent-pressed` | `#16253B` | Deep pressed state |
| `--lg-accent-text` | `#263D60` | Deep Blue inline text/links (`10.94:1` on card) |
| `--lg-accent-soft-solid` | `#E5EAF2` | Solid active nav/pill wash |
| `--lg-accent-soft` | `rgba(38, 61, 96, 0.09)` | Translucent active wash |
| `--lg-accent-border` | `rgba(38, 61, 96, 0.24)` | Active nav / selected outline |
| `--lg-accent-glow` | `rgba(38, 61, 96, 0.14)` | Subtle shadow tint (no bright halo) |
| `--lg-accent-contrast` | `#F3F4F6` | Soft White label on Deep Blue (`9.94:1`) |
| `--lg-border` | `#D9DEE7` | Approved Platinum hairline |
| `--lg-border-strong` | `#BFC7D5` | Strong hairline & interactive hover border |
| `--lg-input-border` *(new)* | `#7E8899` | WCAG 1.4.11 (`3.58:1`) form control boundary |
| `--lg-input-bg` | `#FFFFFF` | Crisp stationery input |
| `--lg-input-focus-bg` | `#FFFFFF` | Focused input with Deep Blue ring |
| `--lg-highlight` | `rgba(255, 255, 255, 0.90)` | Top edge specular hairline |
| `--lg-surface` | `#FFFFFF` | Solid crisp card with Platinum border + whisper shadow |
| `--lg-surface-elevated` | `#FFFFFF` | Crisp elevated sheet/dialog |
| `--lg-surface-chrome` | `rgba(243, 244, 246, 0.82)` | Translucent floating header/sidebar/dock |
| `--lg-surface-chrome-scrolled` | `rgba(255, 255, 255, 0.94)` | Scrolled mobile header |
| `--lg-surface-player` | `rgba(243, 244, 246, 0.90)` | Persistent mini/expanded media dock |
| `--lg-scrim` | `rgba(23, 26, 32, 0.34)` | Modal backdrop scrim |
| `--lg-state-hover` | `rgba(23, 26, 32, 0.05)` | Row hover |
| `--lg-state-pressed` | `rgba(23, 26, 32, 0.09)` | Row pressed |
| `--lg-state-selected` | `#E5EAF2` | Selected nav/tab surface |
| `--lg-state-focus` | `#263D60` | Focus-visible ring (`10.94:1` on card) |
| `--lg-state-disabled` | `#8E97A6` | Disabled ink |
| `--lg-success` / `-soft` | `#266A52` / `#E6F0EC` | Functional success |
| `--lg-warning` / `-soft` | `#8F5B12` / `#F6EEE0` | Functional warning |
| `--lg-danger` / `-soft` | `#A63038` / `#F6E7E8` | Functional danger / critical |
| `--lg-info` / `-soft` | `#263D60` / `#E5EAF2` | Informational |
| `--lg-ambient-1` | `rgba(38, 61, 96, 0.045)` | Whisper-quiet top-left navy tint |
| `--lg-ambient-2` | `rgba(170, 180, 195, 0.07)` | Soft silver sheen |
| `--lg-ambient-3` | `rgba(217, 222, 231, 0.14)` | Platinum lower wash |

---

## 5. Typography System

**[VERIFIED FACT]** Currently `index.html` loads `Inter` (`400;500;600;700`), `IBM Plex Mono` (`400;500;600`), and `Amiri` (`400;700`), mapped via `@theme` in `src/index.css`.

**[RECOMMENDATION]** For an executive, non-generic luxury voice (avoiding generic UI defaults where appropriate while retaining flawless Uzbek Latin + English + Arabic RTL rendering):
- **Primary Sans (Display & Body):** Evaluate transitioning from `Inter` to **`Plus Jakarta Sans`** (clean architectural geometry, authoritative headings, refined numerals) OR **`Manrope`** (precise, modern, crisp at `12px–15px` UI density). **Fallback decision:** keep `Inter` only if Uzbek diacritics (`oʻ`, `gʻ`, `ʼ`) or bundle size constraints require zero font-loading change in Phase 2; verify glyph rendering before switching.
- **Data / Monospace:** Retain **`IBM Plex Mono`** strictly for code, technical timestamps, or ledger alignment where needed. Always apply `font-variant-numeric: tabular-nums` to KPIs, durations, dates, budgets, and progress counters.
- **Arabic / Quranic Script:** Retain **`Amiri`** (`dir="rtl"`, `line-height: 1.95–2.05`).
- **Active Weights:** Restrict UI prose to **Regular (`400`)**, **Medium (`500`)**, and **SemiBold (`600`)** — reserve **Bold (`700`)** sparingly for `h1` wordmarks or major KPI anchors.

### 5.1 Type Scale & Hierarchy

| Role | Size | Weight | Line Height | Tracking | Case & Rules |
|---|---|---|---|---|---|
| Command Hero Title (`h1`) | `clamp(1.75rem, 3.2vw, 2.35rem)` | `600` | `1.10` | `-0.03em` | Sentence case, `text-wrap: balance` |
| Page Title (`GlassPageHeader`) | `1.45rem` → `1.65rem` (`sm+`) | `600` | `1.18` | `-0.025em` | Sentence case, max 2 lines mobile |
| Section Heading (`h2`) | `1rem` (`16px`) | `600` | `1.35` | `-0.015em` | Natural title/sentence case |
| Subsection / Tier Heading (`h3`) | `0.875rem` (`14px`) | `600` | `1.35` | `-0.01em` | Clean, no decorative dot |
| KPI Value (Primary) | `1.5rem` – `1.75rem` (`24–28px`) | `600` | `1.05` | `-0.025em` | `tabular-nums` |
| Task / List Row Title | `0.9375rem` (`15px`) | `500` | `1.38` | `0` | Optimal scannability |
| Body Prose | `0.875rem`–`0.9375rem` (`14–15px`) | `400` | `1.55` | `0` | Max measure `65ch` |
| Eyebrow / Kicker | `0.75rem` (`12px`) | `500` | `1.3` | `+0.02em` | **Sentence case preferred** (replace all-caps shouting) |
| Metadata / Caption | `0.75rem` (`12px`) | `400`–`500` | `1.4` | `0` | Unboxed, separated by `·` |
| Micro Label Floor | `0.6875rem` (`11px`) | `500` | `1.2` | `+0.01em` | Hard floor — **never `<11px`** (fix `GlassNavigationBar` `text-[10px]`) |

*Dark Mode Optical Compensation:* Add `+0.005em` letter-spacing on `12px–14px` body copy in Dark Mode to prevent thin light-on-dark strokes from looking spindly.

---

## 6. Spacing, Layout & Radius System

**[RECOMMENDATION]** Enforce a disciplined `4px` spatial grid (`0.25rem` base unit) with nested radius math ($r_{\text{inner}} = r_{\text{outer}} - \text{padding}$).

### 6.1 Spacing & Rhythm Tokens
- **Page Vertical Stack (`.os-page`):** `20px` (`gap-5`) mobile → `24px` (`gap-6`) desktop.
- **Card Padding:** `16px` (`p-4`) compact mobile → `20px` (`p-5`) standard desktop. Never allow container padding to be smaller than the gap between its children.
- **Section Grid Gap:** `16px` (`gap-4`) mobile/tablet → `20px` (`gap-5`) desktop.
- **Content Max Width:** `max-w-6xl` (`1152px`) for Dashboard Bento; `max-w-5xl` (`1024px`) for focused Planner workspace.
- **Mobile Clearance:** Maintain existing CSS geometry tokens (`--os-header-offset`, `--os-nav-height`, `--os-dock-bottom`) and ensure fixed/sticky chrome height stays compact.

### 6.2 Architectural Radius Scale
Slightly tighter, crisper corners communicate executive precision compared to overly bubbly rounded shapes:

| Surface Level | Current Radius | Proposed Radius | Rationale |
|---|---|---|---|
| Hero Container | `24–28px` | `22px` (`sm:24px`) | Refined frame, crisp architectural poise |
| Primary Card / Ledger | `20px` (`--lg-radius-card`) | `16px`–`18px` | Tailored, sharp executive cards |
| Elevated Sheet / Dialog | `24–28px` | `20px` (mobile top `24px`) | Clean elevation separation |
| Floating Nav Dock | `26px` | `22px` | Harmonized with inner `16px` active pill (`22 - 6 = 16`) |
| Controls / Buttons / Inputs | `14px` (`--lg-radius-control`) | `12px` | Crisp precision feel |
| Segmented Tab Item / Active Pill | `12px` inside `16px` | `10px` inside `14px` | Exact nested math (`14 - 4 = 10`) |
| Checkbox / Small Icon Button | `8px` | `8px` | Balanced square tactile geometry |

### 6.3 Borders & Hairlines
- Standard divider / card frame: `1px solid var(--lg-border)` (Silver `12%` Dark / Platinum `#D9DEE7` Light).
- Hover / active structural boundary: `1px solid var(--lg-border-strong)`.
- Interactive inputs/selects: `1px solid var(--lg-input-border)` (guaranteed WCAG 1.4.11 `≥3:1`).
- **Rule:** Maximum **1 level** of bordered card elevation per screen — separate inner sections with hairline `divide-x`/`divide-y` or whitespace, never cards inside cards.

---

## 7. Surface, Elevation & Selective Glass Treatment Rules

**[RECOMMENDATION]** Liquid Glass is a **luxury finish**, not a wallpaper. Applying blur to every card creates visual muddiness, reduces readability, and increases Android/WebView compositing cost.

| Layer | Component Examples | Surface Style | Backdrop Blur | Border & Shadow |
|---|---|---|---|---|
| **L0 — Canvas** | App background (`lg-canvas`) | Solid Graphite `#171A20` / Soft White `#F3F4F6` + ultra-subtle static ambient vignette | None | None |
| **L1 — Primary Content** | KPI Ledger, Task Lists, Planner Budget, Tier Cards, Forms | **Crisp solid-tinted surface** (`#1F242C` Dark / `#FFFFFF` Light) with subtle top specular hairline | **None** (zero card blur clutter) | `1px solid var(--lg-border)`; Light: `0 1px 2px rgba(23,26,32,0.04), 0 8px 24px -16px rgba(23,26,32,0.08)`; Dark: `inset 0 1px 0 rgba(243,244,246,0.06), 0 12px 28px -20px rgba(0,0,0,0.65)` |
| **L2 — Persistent Chrome** | Desktop Sidebar, Mobile Floating Header, Floating Bottom Nav, Mini-Player | **Translucent frosted glass** (`--lg-surface-chrome`) | `blur(20px) saturate(125%)` | `1px solid var(--lg-border)` + soft float shadow |
| **L3 — Elevated Overlays** | Bottom Sheets, Dialogs, Menus, Tooltips, Expanded Player | Elevated solid-glass (`--lg-surface-elevated`) | `blur(24px) saturate(120%)` | `1px solid var(--lg-border-strong)` + deep shadow; scrim underneath |

- **Fallback Rule:** Retain existing `@supports not (backdrop-filter: blur(1px))` and `@media (prefers-reduced-transparency: reduce)` solid fallbacks.
- **No Stacked Heavy Blur:** Never place a blurred element inside an already-blurred sheet/dialog.

---

## 8. Button, Iconography, Motion & Interaction State Specifications

### 8.1 Button Hierarchy

| Variant | Default | Hover | Active / Pressed | Focus-Visible | Disabled |
|---|---|---|---|---|---|
| **Primary** (max 1 focal CTA per view) | BG `#263D60`, Ink `#F3F4F6`. **Dark Mode:** add `1px solid rgba(126,155,194,0.50)` rim + subtle top sheen so button separates crisply from `#171A20` | Light: `#1E314D` · Dark: `#314D77` | Light: `#16253B` · Dark: `#1E314D` + `scale(0.98)` | `2px solid var(--lg-state-focus)` with `2px` offset | `opacity: 0.45`, no shadow, `cursor-not-allowed` |
| **Secondary** | Light: `#FFFFFF`, Platinum border `#D9DEE7`, Ink `#171A20` · Dark: `rgba(170,180,195,0.08)`, border `rgba(170,180,195,0.20)`, Ink `#F3F4F6` | Light: `#F8F9FB` + border `#BFC7D5` · Dark: `rgba(170,180,195,0.13)` | `scale(0.98)` + slight surface darken | `2px solid var(--lg-state-focus)` | `opacity: 0.45` |
| **Ghost / Quiet** | Transparent BG, Ink `var(--lg-text-secondary)` | `var(--lg-surface-subtle)`, Ink `var(--lg-text)` | `var(--lg-surface-hover)` + `scale(0.97)` | `2px solid var(--lg-state-focus)` | `opacity: 0.40` |
| **Destructive** | Muted crimson (`#A63038` Light / `#9E3239` Dark with `#F3F4F6` ink) | Slightly deeper crimson | `scale(0.98)` | `2px solid var(--lg-danger)` | `opacity: 0.45` |

### 8.2 Iconography Rules
- Retain **`lucide-react`** as the single icon family.
- **Stroke weight:** `1.65px–1.75px` for precision executive feel (avoid chunky `2.5px` except checkmarks inside checkboxes).
- **Color:** Default `var(--lg-text-secondary)` (Silver on Dark / Slate-Graphite on Light); active icons switch to `var(--lg-accent-text)` (`#93ADCF` Dark / `#263D60` Light).
- **Restraint:** Reserve icons for functional affordances and navigation — avoid line-by-line decorative icon prefixes.

### 8.3 Motion & Transition Rules
- **Curve:** Decisive architectural ease: `cubic-bezier(0.2, 0.9, 0.25, 1)` (calm settle, minimal overshoot). Replace bouncy springs (`1.32` overshoot) on professional controls with crisp damped settling.
- **Durations:** Hover/press/color `140ms–180ms`; tab/nav sliding indicator `200ms–220ms`; sheets/dialogs `220ms` in / `160ms` out.
- **Compositor Only:** Animate `transform` and `opacity` only (never layout geometry).
- **Accessibility:** Honor existing `@media (prefers-reduced-motion: reduce)` rule strictly.

---

## 9. Dashboard Visual Concept — *Executive Command Center*

**[NOT RENDERED — Design Blueprint]**  
**Purpose:** High-level daily situational awareness, strategic progress, and calm navigation across life domains. Should feel like an **executive morning briefing console** — expansive, curated, calm, and scannable in 5 seconds.

```text
+------------------------------------------------------------------------+
| [SIDEBAR: Translucent L2]   [COMMAND HERO: Graphite Architectural]     |
|  MY LIFE OS                 Thursday, 31 December 2026                 |
|  - Core                     Good morning                +------------+ |
|    [■ Dashboard] (active)   3 tasks remaining today     |  72% ring  | |
|    - Planner                                            |  4/6 tasks | |
|    - Habits                 [ + Add task ] [ Customize ]|  12d strk  | |
|    ...                                                  +------------+ |
|                                                                        |
|                             [UNIFIED WEEK STRIP: 7-col, 1 bar]         |
|                              Mon  Tue  Wed  [Thu 31]  Fri  Sat  Sun    |
|                                                                        |
|                             [4-COL METRIC LEDGER: single L1 surface]   |
|                             Habits  | Workout | Learning | Streak      |
|                             5/6     | Done    | 45 m     | 12 d        |
|                                                                        |
|                             [12-COL BENTO WORKSPACE]                   |
|                             +- 8 cols: Daily Checklist -+- 4 cols ---+ |
|                             | Filter tabs  [+ Task]     | Weekly Mom.| |
|                             | [ ] Task row (hairline)   | (7 bars,   | |
|                             | [x] Task row (done)       |  Deep Blue)| |
|                             +---------------------------+------------+ |
|                                                         | Priority   | |
|                                                         | Focus Tabs | |
|                                                         +------------+ |
|                             [MODULE PORTAL CARDS: 3-col architectural] |
|                             Second Brain   Projects    Reading         |
+------------------------------------------------------------------------+
```

### Dashboard Visual Characteristics
- **Hero Treatment:** Keep `GlassVisualHero` (`variant="command"`) with existing photographic depth, but **shift scrim & tint strictly from green-tinted `#064E3B` to cool Graphite/Deep Blue** (`from-[#12151A]/90 via-[#171A20]/65 to-[#263D60]/25`). Remove emerald halo blobs; keep a subtle Silver top specular line.
- **Progress Ring:** Track `rgba(243,244,246,0.18)`; active arc **Steel Silver-Blue (`#93ADCF`)** on dark hero (not `#34D399` emerald).
- **Metric Ledger:** Solid L1 card divided by hairline `1px` Platinum/Silver rules. Deep Blue thin progress bar under Habits; calm Graphite/Soft White numerals; functional sage check icon only on completed Workout status.
- **Weekly Momentum Chart:** Selected day bar in **Deep Blue (`#263D60` Light / `#93ADCF` Dark)**; unselected bars muted **Silver (`#AAB4C3`)** at low opacity — crisp, restrained, institutional.
- **Module Portal Cards:** Subtle desaturated architectural photo peek (`grayscale-[35%]`), icon tile washed in soft Deep Blue (`var(--lg-accent-soft)` / `var(--lg-accent-text)`).

---

## 10. Planner Visual Concept — *Precision Scheduling Workspace*

**[NOT RENDERED — Design Blueprint]**  
**Purpose:** Tactical execution, priority sorting, realistic time budgeting, and focus handoff. **Visually distinct from the Dashboard** — NO photographic hero banner; leads immediately with a calm typographic header and precision operational controls.

```text
+------------------------------------------------------------------------+
| [SIDEBAR]  Smart daily planner                           [ + Add task ]|
|            Tasks & Planner                                             |
|                                                                        |
|            [UNIFIED WEEK STRIP — Mon 28 · Tue 29 · ... · [Thu 31] ...] |
|                                                                        |
|            +---------------------------------------------------------+ |
|            | Daily time budget             Thursday, 31 Dec · 1/4    | |
|            |---------------------------------------------------------| |
|            | Scheduled        | Available        | Free              | |
|            | 140 min          | 360 min          | ✓ 220 min         | |
|            | [===========------------------------------] (Deep Blue) | |
|            +---------------------------------------------------------+ |
|                                                                        |
|            [By Priority | Timeline]      [All] [Discipline] [Edu] ...  |
|                                                                        |
|            +---------------------------------------------------------+ |
|            | ! Critical                                    45 m · 1  | |
|            |---------------------------------------------------------| |
|            | [ ] Qur'an reading & reflection        [Focus] [✎] [🗑] | |
|            |     Critical · Worship · 06:30 · 45 m                   | |
|            +---------------------------------------------------------+ |
|            +---------------------------------------------------------+ |
|            | Important                                     60 m · 1  | |
|            |---------------------------------------------------------| |
|            | [ ] English grammar & reading          [Focus] [✎] [🗑] | |
|            |     Important · Education · 10:00 · 60 m                | |
|            +---------------------------------------------------------+ |
|            +---------------------------------------------------------+ |
|            | Optional                                           1    | |
|            |---------------------------------------------------------| |
|            | [x] Daily plan & hydration                     [✎] [🗑] | |
|            +---------------------------------------------------------+ |
+------------------------------------------------------------------------+
```

### How Planner Differs Intentionally from Dashboard
| Dimension | Dashboard (Command Center) | Planner (Scheduling Workspace) |
|---|---|---|
| Top Area | Photographic `GlassVisualHero` (`variant="command"`) with greeting & completion ring | Clean typographic `GlassPageHeader` — **zero banner photo** to keep focus on tasks |
| Primary Readout | 4-col cross-domain life metrics (`Habits`, `Workout`, `Learning`, `Streak`) | 3-col operational time ledger (`Scheduled`, `Available`, `Free` / `Over`) |
| Task Organization | Flat daily checklist (quick capture & scan) | Tiered priority cards (`Critical`, `Important`, `Normal`, `Optional`) + `Timeline` chronological mode |
| Priority Distinction | High priority label in muted crimson | Dedicated tier header (`AlertCircle` + muted crimson `#D9777B`/`#A63038` for Critical), Deep Blue for Important actions/focus, neutral Silver/Platinum for Normal & Optional |
| Density | Balanced editorial Bento (8/4 split) | Single-column crisp operational stack (`max-w-5xl`) |
| Primary CTA | Opens quick task sheet | Opens full Smart Planner sheet (voice parsing, duration, deadline, tier, daily recurrence) |

### Priority Level Distinction (No Hue-Only Signaling)
1. **Critical** — Muted crimson header with `AlertCircle` icon + explicit `"Critical"` label (`#D9777B` Dark / `#A63038` Light).
2. **Important** — Strong primary ink header (`font-semibold`) + subtle steel-blue focus emphasis (`#93ADCF` Dark / `#263D60` Light).
3. **Normal** — Standard Graphite/Soft White header (`font-medium`), neutral metadata.
4. **Optional** — Quiet muted secondary header (`#8490A1` Dark / `#5E687A` Light), lower visual urgency so overload deferral is obvious.

---

## 11. Responsive Design Principles

| Breakpoint | Shell & Navigation | Dashboard Adaptation | Planner Adaptation |
|---|---|---|---|
| **Desktop (`≥1024px`)** | Fixed `w-64` translucent L2 sidebar; no mobile header/bottom dock | `max-w-6xl`; 4-col Metric Ledger; 8/4 or 7/5 Bento split; 3-col Portal Cards | `max-w-5xl`; 3-col Time Ledger; inline `Focus` + Edit + Delete actions |
| **Tablet (`768px–1023px`)** | Compact floating L2 mobile header + floating bottom nav dock | 2×2 or 4-col Metric Ledger; stacked Bento; 2–3 col Portal Cards | Single-column stack; full-width controls; inline task actions |
| **Mobile (`360px–767px`)** | Floating header (`52px` height) + 5-tab floating bottom dock (`Asosiy`, `Vazifalar`, `Odatlar`, `Ilm`, `Koʻproq`) | Compact frosted summary bar inside Hero; 2×2 Metric Ledger; horizontal chip scroll | Unified 7-col week bar (`min-h-[48px]`); compact 3-col Time Ledger; horizontal filter chips; `44×44px` checkbox & `40×40px` action targets |
| **Ultra-Narrow (`320px–359px`)** | Tighter dock padding (`gap-0.5`, `px-0.5`); concise single-word labels (`11px` floor) | Single-column Portal Cards below `390px`; scaled hero typography | Concise `"Boʻsh"` / `"Free"` budget label; task action buttons stack cleanly underneath task title so titles never wrap into narrow vertical slivers |

**Global Mobile Hygiene:**
- Minimum tap target: **`44×44px`** for primary/checkbox targets, **`40×40px`** minimum for compact secondary icon buttons.
- Zero horizontal document overflow (`scrollWidth <= innerWidth`) across `320px`, `390px`, `768px`, and `1440px`.
- Respect safe areas (`env(safe-area-inset-top/bottom)`).

---

## 12. Accessibility & WCAG 2.1 Contrast Analysis

**[VERIFIED FACT]** All contrast ratios below were computed mathematically using the WCAG 2.1 relative luminance formula ($L = 0.2126R + 0.7152G + 0.0722B$).

### 12.1 Current Emerald Baseline vs. Proposed Identity

| Pair | Current Emerald System | Ratio | Status | Proposed Modern Executive Luxury | Ratio | Status |
|---|---|---|---|---|---|---|
| Light primary button text | `#FFFFFF` on `#059669` | `3.77:1` | **FAIL AA** | `#F3F4F6` on `#263D60` | **`9.94:1`** | **AAA** |
| Dark primary button text | `#041A12` on `#10B981` | `7.13:1` | AAA | `#F3F4F6` on `#263D60` | **`9.94:1`** | **AAA** |
| Light inline accent text | `#047857` on `#FFFFFF` | `5.48:1` | AA | `#263D60` on `#FFFFFF` | **`10.94:1`** | **AAA** |
| Dark inline accent text | `#34D399` on `#151D19` | `8.94:1` | AAA | `#93ADCF` on `#1F242C` | **`6.77:1`** | **AA** |
| Light muted label | `#647269` on `#FFFFFF` | `5.06:1` | AA | `#5E687A` on `#FFFFFF` | **`5.62:1`** | **AA** |
| Dark muted label | `#748078` on `#151D19` | `4.18:1` | **FAIL AA** | `#8490A1` on `#1F242C` | **`4.81:1`** | **AA** |

### 12.2 Complete Dark Mode Contrast Matrix

| Foreground / Element | Foreground HEX | Background HEX | Contrast | WCAG 2.1 Level |
|---|---|---|---|---|
| Primary text on canvas | `#F3F4F6` | `#171A20` | **`15.84:1`** | AAA |
| Primary text on card | `#F3F4F6` | `#1F242C` | **`14.17:1`** | AAA |
| Primary text on elevated sheet | `#F3F4F6` | `#262C36` | **`12.76:1`** | AAA |
| Secondary text (Silver) on canvas | `#AAB4C3` | `#171A20` | **`8.32:1`** | AAA |
| Secondary text (Silver) on card | `#AAB4C3` | `#1F242C` | **`7.44:1`** | AAA |
| Secondary text (Silver) on elevated | `#AAB4C3` | `#262C36` | **`6.70:1`** | AA |
| Muted label on canvas | `#8490A1` | `#171A20` | **`5.38:1`** | AA |
| Muted label / placeholder on card | `#8490A1` | `#1F242C` | **`4.81:1`** | AA |
| Primary CTA label on Deep Blue | `#F3F4F6` | `#263D60` | **`9.94:1`** | AAA |
| Primary CTA label on Hover | `#F3F4F6` | `#314D77` | **`7.76:1`** | AAA |
| Primary CTA label on Pressed | `#F3F4F6` | `#1E314D` | **`11.91:1`** | AAA |
| Accent text on canvas | `#93ADCF` | `#171A20` | **`7.57:1`** | AAA |
| Accent text on card | `#93ADCF` | `#1F242C` | **`6.77:1`** | AA |
| Selected nav text (steel-blue) | `#93ADCF` | `#222E40` | **`5.95:1`** | AA |
| Selected nav text (soft ice) | `#D5E0EE` | `#222E40` | **`10.26:1`** | AAA |
| Focus ring vs. canvas | `#7E9BC2` | `#171A20` | **`6.10:1`** | AA (UI `≥3:1`) |
| Focus ring vs. card | `#7E9BC2` | `#1F242C` | **`5.46:1`** | AA (UI `≥3:1`) |
| Input border vs. card (non-text UI) | `#646F80` | `#1F242C` | **`3.06:1`** | PASS 1.4.11 |
| Success status on card / soft | `#6EA88F` | `#1F242C` / `#1F302C` | `5.69:1` / `5.05:1` | AA |
| Warning status on card / soft | `#D9B166` | `#1F242C` / `#302A1E` | `7.74:1` / `7.07:1` | AAA |
| Danger status on card / soft | `#D9777B` | `#1F242C` / `#322126` | `5.10:1` / `4.98:1` | AA |
| Disabled text on card (WCAG exempt) | `#5E6570` | `#1F242C` | `2.65:1` | Exempt |

### 12.3 Complete Light Mode Contrast Matrix

| Foreground / Element | Foreground HEX | Background HEX | Contrast | WCAG 2.1 Level |
|---|---|---|---|---|
| Primary text (Graphite) on canvas | `#171A20` | `#F3F4F6` | **`15.84:1`** | AAA |
| Primary text (Graphite) on card | `#171A20` | `#FFFFFF` | **`17.43:1`** | AAA |
| Secondary text on canvas | `#495262` | `#F3F4F6` | **`7.16:1`** | AAA |
| Secondary text on card | `#495262` | `#FFFFFF` | **`7.88:1`** | AAA |
| Secondary text on sidebar | `#495262` | `#E9ECF1` | **`6.65:1`** | AA |
| Muted label on canvas | `#5E687A` | `#F3F4F6` | **`5.11:1`** | AA |
| Muted label on card | `#5E687A` | `#FFFFFF` | **`5.62:1`** | AA |
| Subtle / placeholder on card | `#6B7587` | `#FFFFFF` | **`4.65:1`** | AA |
| Primary CTA label on Deep Blue | `#F3F4F6` | `#263D60` | **`9.94:1`** | AAA |
| Primary CTA label on Hover | `#F3F4F6` | `#1E314D` | **`11.91:1`** | AAA |
| Primary CTA label on Pressed | `#F3F4F6` | `#16253B` | **`14.01:1`** | AAA |
| Accent text (Deep Blue) on canvas | `#263D60` | `#F3F4F6` | **`9.94:1`** | AAA |
| Accent text (Deep Blue) on card | `#263D60` | `#FFFFFF` | **`10.94:1`** | AAA |
| Selected nav text on soft wash | `#263D60` | `#E5EAF2` | **`9.06:1`** | AAA |
| Focus ring vs. canvas / card | `#263D60` | `#F3F4F6` / `#FFFFFF` | `9.94:1` / `10.94:1` | AAA |
| Input border vs. card (non-text UI) | `#7E8899` | `#FFFFFF` | **`3.58:1`** | PASS 1.4.11 |
| Success status on card / soft | `#266A52` | `#FFFFFF` / `#E6F0EC` | `6.43:1` / `5.52:1` | AA |
| Warning status on card / soft | `#8F5B12` | `#FFFFFF` / `#F6EEE0` | `5.72:1` / `4.96:1` | AA |
| Danger status on card / soft | `#A63038` | `#FFFFFF` / `#F6E7E8` | `6.77:1` / `5.65:1` | AA |
| Disabled text on card (WCAG exempt) | `#8E97A6` | `#FFFFFF` | `2.95:1` | Exempt |

### 12.4 Critical Design Safeguard — Dark Mode Primary Button Separation
- **[VERIFIED FACT]** Solid `#263D60` on `#171A20` has only **`1.59:1` surface contrast** (`#314D77` on `#171A20` is `2.04:1`).
- **[RECOMMENDATION]** In Dark Mode, **never render a borderless `#263D60` button directly on `#171A20`**. Pair it with a crisp `1px solid rgba(126, 155, 194, 0.50)` steel-silver border (which achieves **`6.10:1` edge contrast at full strength**) plus a subtle top inner highlight (`rgba(243,244,246,0.16)`). This creates an unmistakably tactile, luxury titanium-navy button.
- Note: Decorative container hairlines (`#D9DEE7` on `#F3F4F6` = `1.23:1`) are intentionally subtle architectural separators and are **not** relied upon to define interactive form inputs — form inputs use `--lg-input-border` (`≥3.06:1` Dark / `≥3.58:1` Light).

---

## 13. Existing Design Elements to Preserve

**[VERIFIED FACT]** Audit of `src/index.css`, `src/components/glass/index.tsx`, `src/App.tsx`, `src/components/DashboardView.tsx`, and `src/components/PlannerView.tsx` confirms these strong architectural assets should be **preserved** during the redesign:

1. **Dual-Theme Infrastructure:** Tailwind v4 `@custom-variant dark (&:where(.dark, .dark *));` and clean `html.dark` / `:root` CSS variable architecture (`--lg-*`) with zero `!important` light/dark inversion hacks.
2. **Accessibility Foundations:** `useDialogA11y` (stacked dialogs, Escape dismissal, Tab focus trapping, focus restoration, body scroll locking), `aria-current="page"`, `aria-pressed`, `role="tablist"`, `focus-visible` outlines, reduced-motion, and reduced-transparency fallbacks.
3. **Layout & Navigation Architecture:** Desktop `w-64` sidebar, compact mobile floating header (`52px`), 5-tab mobile bottom dock (`Asosiy`, `Vazifalar`, `Odatlar`, `Ilm`, `Koʻproq`), safe-area CSS geometry variables (`--os-header-offset`, `--os-nav-height`, `--os-dock-bottom`), and `GlassBackBar` breadcrumbs.
4. **Shared UI Primitives:** `GlassCard`, `GlassToolbar`, `GlassPlayer`, `GlassButton`, `GlassIconButton`, `GlassNavigationBar`, `GlassTabBar`, `GlassBottomSheet`, `GlassDialog`, `GlassInput`, `GlassSearchBar`, `GlassDropdown`, `GlassSlider`, `GlassSwitch`, `GlassCheckbox`, `GlassProgressRing`, `GlassProgressBar`, `GlassAnimatedNumber`, `GlassPageHeader`, `GlassSectionHeader`, `GlassMenu`, `GlassToast`.
5. **Structural Layouts Already Proven:** Dashboard's Command Hero + Unified 1-bar Week Selector + 4-col Metric Ledger + 12-col Bento split + compact editorial empty state; Planner's Unified 1-bar Week Selector + 3-col Time Budget Ledger + Priority tier cards + `320px`-safe action layout.
6. **GPU-Composited Motion Engine:** `usePresence`, `useSlidingIndicator`, and `transform`/`opacity`-only keyframes.
7. **Arabic & Data Typography Utilities:** `.font-arabic` / `.rtl-arabic`, `Amiri`, `IBM Plex Mono`, and `.tabular-nums`.

---

## 14. Existing Design Elements to Replace

**[VERIFIED FACT]** Codebase scan of **149 files** under `src/` identified:
- **963 emerald/green-hex occurrences across 86 files** (top hotspots: `QuranPlayerView.tsx` `87`, `CoachView.tsx` `36`, `src/index.css` `31`, `IlmExerciseEngine.tsx` `29`, `QuranDownloadsPanel.tsx` `29`, `EbookReaderModal.tsx` `27`, `MusicPlayerView.tsx` `27`, `IlmDashboard.tsx` `26`, `ArabicListening.tsx` `24`, `EnglishAcademyView.tsx` `24`, `ArabicReading.tsx` `23`, `IlmExamCenter.tsx` `23`).
- **3,815 legacy Tailwind color utility hits** (`slate-*`, `gray-*`, `red-*`, `green-*`, `blue-*`, `amber-*`, etc.) across `src/`.
- **Dead class alias:** `.glass-panel` has **0 usages** in `.ts`/`.tsx` files.

### Specific Items to Replace in Future Phases
1. **Emerald Accent System (`src/index.css`):** Replace `--color-os-*-light/dark`, `--lg-accent*`, `--lg-ambient-*`, `.fitness-hero-ambient`, `.arabic-hero-ambient`, `.ilm-hero-ambient`, `.ai-hero-ambient` emerald/sage gradients with the Graphite / Silver / Soft White / Platinum / Deep Blue system.
2. **Dark Canvas Tint (`src/index.css` & `index.html`):** Shift `#080B0A` (green-black) → `#171A20` (Graphite) and `#F4F7F5` (mint-white) → `#F3F4F6` (Soft White), including `<meta name="theme-color">` in `index.html` and PWA icon/manifest assets if desired.
3. **Hardcoded Green in Shared Primitives:**
   - `GlassNavigationBar`: replace `text-[var(--lg-accent)]` on active tab with `text-[var(--lg-accent-text)]`, and raise **`text-[10px]`** → **`text-[11px]`**.
   - `GlassProgressRing`: replace hardcoded `stroke="var(--color-os-accent-secondary-dark)"` on `tone="onDark"` with `#93ADCF` (steel silver-blue).
   - `GlassToast`: replace hardcoded `border-red-500/40 text-red-500` with `border-[var(--lg-danger)]/40 text-[var(--lg-danger)]` and remove decorative status dot if neutral.
   - `GlassSlider` & `GlassStatTile`: replace `text-[var(--lg-accent)]` with `text-[var(--lg-accent-text)]` for guaranteed Dark Mode contrast.
   - `GlassButton` (primary) & `glass-btn-primary`: remove emerald glow/gradient; apply sculpted Deep Blue `#263D60` with Dark Mode `rgba(126,155,194,0.50)` border rim.
4. **Navigation Active States (`src/App.tsx`):** Replace `text-[var(--lg-accent)]` on active sidebar items, mobile `AI` button, and `More` module icons with `text-[var(--lg-accent-text)]`; replace `border-amber-500/40` on offline banner with `border-[var(--lg-warning)]/40`.
5. **Hero & Visual Overlays (`src/components/visuals/index.tsx`):** Shift `GlassVisualHero` gradient scrims from emerald (`#064E3B`, `#10B981` blur orb) to Graphite/Deep Blue; shift `EmptyStateIllustration` radial glow & corner accents from `#10B981`/`#34D399` to `#263D60`/`#93ADCF`; shift `SmartImage` fallback background from `#064E3B/#151D19/#080B0A` to `#263D60/#1F242C/#171A20`.
6. **Card Blur Restraint (`src/index.css`):** Remove `backdrop-filter: blur(...)` from L1 `.glass-card` data containers; retain selective blur on L2 chrome (`.glass-chrome`, `.glass-toolbar`, `.glass-player`) and L3 overlays (`.glass-elevated`, `.glass-scrim`).
7. **Uppercase Eyebrow Restraint:** Update `.os-eyebrow` to sentence case (`text-transform: none`, `0.75rem`, `+0.02em`) instead of `0.6875rem` all-caps shouting.
8. **Hardcoded Light-Mode Contrast Bug:** Update `.os-chip-active` to use `background: var(--lg-accent)` (`#263D60`) with `#F3F4F6` (`9.94:1` — automatically fixes the old `#059669` `3.77:1` contrast defect globally!).
9. **Module-Specific Hardcoded Emerald (`86` files):** Systematically replace `emerald-*` and green hex strings across academies, media players, coach, fitness, reading, and secondary modules.

---

## 15. Migration Strategy for Future Implementation Phases

**[RECOMMENDATION]** Execute the transformation in small, independently verifiable PRs/phases with real Chromium screenshots (Dark + Light, `320/390/768/1440px`) and zero backend/Firebase changes:

| Phase | Scope | Files Targeted | Exit Gate |
|---|---|---|---|
| **Phase 2A — Core Token & Primitive Foundation** | Update `:root` & `html.dark` tokens, button/chip/input/card rules, selective glass blur policy, `.os-eyebrow`, `<meta name="theme-color">`, `GlassProgressRing`, `GlassNavigationBar`, `GlassToast`, `GlassVisualHero`, `EmptyStateIllustration`, `App.tsx` shell | `src/index.css`, `index.html`, `src/components/glass/index.tsx`, `src/components/visuals/index.tsx`, `src/App.tsx` | Zero emerald tokens in global CSS; Dark/Light contrast spot-check; `tsc --noEmit`, `npm run build`, `tests/sync.test.ts` 73/73 |
| **Phase 2B — Core Screen Calibration (Dashboard & Planner)** | Tune Dashboard Hero scrim/ring/bars & Planner tier/budget accents; verify optional `Plus Jakarta Sans` vs `Inter` Uzbek glyph rendering | `src/components/DashboardView.tsx`, `src/components/PlannerView.tsx` | Real Chromium before/after screenshots (`320, 390, 768, 1440px`, Dark & Light); zero overflow/console errors |
| **Phase 3 — High-Traffic Module Rollout** | Migrate top emerald/legacy hotspots: `CoachView`, `QuranPlayerView`, `QuranDownloadsPanel`, `MusicPlayerView`, `EbookReaderModal`, `ReadingTrackerView` | 6 hotspot files (~232 emerald hits) | Zero emerald hits in targeted files; visual verification |
| **Phase 4 — Academies Rollout** | Migrate `Ilm*`, `Arabic*`, and `English*` academy views | `src/components/ilm/*`, `src/components/arabic/*`, `src/components/english/*` | Consistent Deep Blue / Graphite / Silver visual identity across all learning modules |
| **Phase 5 — Health, Growth & System Rollout** | Migrate `Fitness*`, `Nutrition`, `Habits`, `Focus`, `Review`, `Finance`, `Goals`, `Projects`, `Skills`, `Brain`, `Journal`, `Decisions`, `Wellbeing`, `SafeMode`, `Qaza`, `Account`, `Settings` | Remaining files in `src/components/` | Codebase scan: `0` brand-emerald hits outside functional semantic status; `0` electric blue hits |
| **Phase 6 — Final QA & Asset Polish** | Update PWA icons (`public/icon.svg`, `pwa-*.png`) from green to Graphite + Deep Blue; optional dead `.glass-panel` cleanup; full regression screenshot sweep | `public/*`, `src/index.css` | Full build, lint, sync tests, and cross-viewport Dark/Light approval |

---

## Validation Checklist (Phase 1 Self-Audit)

- [x] All 15 required sections included in `docs/MODERN_EXECUTIVE_LUXURY_DESIGN_SPEC.md`.
- [x] Approved foundation HEX values used accurately (`#171A20`, `#AAB4C3`, `#F3F4F6`, `#D9DEE7`, `#263D60`).
- [x] Electric Blue explicitly rejected and excluded (all derived accent blues verified at `H = 213°–217°`, `S = 31%–46%`).
- [x] Emerald Green explicitly retired as primary brand accent (retained nowhere as brand token; only muted sage `#266A52`/`#6EA88F` proposed strictly for functional success signaling).
- [x] Complete Dark Mode and Light Mode token mappings provided using the existing `--lg-*` contract.
- [x] All WCAG 2.1 contrast ratios mathematically calculated and reported truthfully (including the Dark Mode `#263D60` on `#171A20` button rim requirement).
- [x] Verified facts clearly separated from recommendations and unrendered blueprints.
- [x] Zero application source files, CSS, configs, dependencies, Firebase, Auth, Firestore, or backend systems modified.
