# MY LIFE OS — Phase 1.5 Modern Executive Luxury Visual Prototype

Standalone, isolated HTML/CSS/JS visual prototype created for visual evaluation of **MY LIFE OS** before approving Phase 2A production implementation.

**Source of Truth:** `docs/MODERN_EXECUTIVE_LUXURY_DESIGN_SPEC.md`

> **Strict Isolation Notice:** This prototype lives exclusively under `docs/visual-prototype/`. It is not imported into, linked from, or connected to `src/**`, `index.html`, `public/**`, Firebase, Auth, Firestore, backend APIs, or project dependencies.

---

## 1. How to Open

### Recommended (ensures local image assets load identically across all browsers)
From the repository root, start a temporary static server and open the prototype URL:

```bash
python3 -m http.server 4173 --bind 127.0.0.1
```

Then open:

```text
http://127.0.0.1:4173/docs/visual-prototype/index.html
```

Stop the server with `Ctrl+C` when finished.

### Direct File Option
You may also open `docs/visual-prototype/index.html` directly in Chromium/Chrome/Safari/Firefox. Some browsers restrict relative asset inspection or local font requests on `file://`, so the local HTTP option above is recommended.

---

## 2. How to Switch Variants & States

Use either the top **Prototype Switcher Bar** (visible by default) or URL query parameters:

| Variant | URL Query String |
| --- | --- |
| Dashboard — Dark Mode (Graphite `#171A20`) | `?screen=dashboard&theme=dark` |
| Dashboard — Light Mode (Soft White `#F3F4F6`) | `?screen=dashboard&theme=light` |
| Planner — Dark Mode (Graphite `#171A20`) | `?screen=planner&theme=dark` |
| Planner — Light Mode (Soft White `#F3F4F6`) | `?screen=planner&theme=light` |

### Additional State Parameters

| Parameter | Values | Purpose |
| --- | --- | --- |
| `mode` | `priority` \| `timeline` | Switch Planner view between priority tiers and chronological timeline |
| `day` | `2026-12-28` .. `2027-01-03` | Select a week day (`2026-12-29` renders the calm Planner empty state) |
| `bar` | `0` | Hide the top prototype switcher bar for unobstructed design review / screenshots |

Example (clean Planner Empty State in Dark Mode):

```text
http://127.0.0.1:4173/docs/visual-prototype/index.html?screen=planner&theme=dark&day=2026-12-29&bar=0
```

Interactive controls inside the prototype work locally in memory:
- Toggle task checkboxes on Dashboard (updates hero completion ring, remaining count, and completion labels live) and Planner (updates daily time budget ledger live).
- Filter by category chips (`All`, `Worship`, `Education`, `Fitness`, `Discipline`, `Finance`).
- Switch Priority Focus tabs (`Attention`, `Upcoming`, `Done`) and Planner view mode (`By Priority` / `Timeline`).
- Open and submit the elevated **New Task** modal sheet (adds temporary tasks in memory).
- Toggle Light / Dark theme from the sidebar or mobile header moon/sun icon.

---

## 3. Screenshots Index

Captured in real headless Chromium (`playwright-cli`) with zero console errors, zero warnings, zero broken images, and zero horizontal overflow (`overflowX: false`):

| File | Variant | Viewport | Mode |
| --- | --- | --- | --- |
| `screenshots/dashboard_dark_1440.png` | Dashboard — Dark | `1440×900` | Full page (`?bar=0`) |
| `screenshots/dashboard_light_1440.png` | Dashboard — Light | `1440×900` | Full page (`?bar=0`) |
| `screenshots/planner_dark_1440.png` | Planner — Dark (By Priority) | `1440×900` | Full page (`?bar=0`) |
| `screenshots/planner_light_1440.png` | Planner — Light (By Priority) | `1440×900` | Full page (`?bar=0`) |
| `screenshots/planner_dark_timeline_1440.png` | Planner — Dark (Timeline) | `1440×900` | Full page (`?bar=0`) |
| `screenshots/planner_dark_empty_1440.png` | Planner — Dark (Empty Tue 29) | `1440×900` | Full page (`?bar=0`) |
| `screenshots/dashboard_dark_switcher_1440.png` | Dashboard — Dark w/ Switcher Bar | `1440×900` | Viewport (default bar visible) |
| `screenshots/dashboard_dark_768.png` | Dashboard — Dark | `768×1024` | Viewport (`?bar=0`) |
| `screenshots/planner_light_768.png` | Planner — Light | `768×1024` | Viewport (`?bar=0`) |
| `screenshots/dashboard_dark_390.png` | Dashboard — Dark | `390×844` | Viewport (`?bar=0`) |
| `screenshots/dashboard_light_390.png` | Dashboard — Light | `390×844` | Viewport (`?bar=0`) |
| `screenshots/planner_dark_390.png` | Planner — Dark | `390×844` | Viewport (`?bar=0`) |
| `screenshots/planner_light_390.png` | Planner — Light | `390×844` | Viewport (`?bar=0`) |

---

## 4. Key Design Decisions Implemented

1. **Approved Foundation Palette Only**
   - Dark Mode canvas: **Graphite** `#171A20` (elevated surfaces `#1F242C` / `#262C36`)
   - Light Mode canvas: **Soft White** `#F3F4F6` with **Platinum** `#D9DEE7` hairlines and `#FFFFFF` cards
   - Secondary neutral: **Silver** `#AAB4C3`
   - Primary accent: **Deep Blue** `#263D60` (hover `#1E314D`, active `#16253B`)
   - Zero Electric Blue; Emerald green retired as primary brand accent. Functional desaturated semantic colors are restricted to status cues (`#266A52` / `#6EA88F` success & Free status, `#8F5B12` / `#D9B166` warning, `#A63038` / `#D9777B` Critical/overdue danger).
2. **Dark Mode Sculpted Primary CTA Rim**
   - Because `#263D60` sits at low surface separation over `#171A20` (`1.59:1`), Dark Mode primary CTAs apply a sculpted hairline rim (`rgba(126, 155, 194, 0.50)`) and crisp top highlight, with `#F3F4F6` label text (`9.94:1`).
3. **Selective Liquid Glass (Zero Overuse)**
   - Backdrop blur is restricted to floating navigation chrome (desktop sidebar, mobile header, mobile bottom dock) and modal scrims.
   - Standard Layer 1 workspace cards use crisp solid Graphite or White surfaces with Platinum/Silver hairlines and restrained shadows.
4. **Clear Dashboard vs. Planner Differentiation**
   - **Dashboard** is the atmospheric *Executive Command Center* (architectural hero banner with desaturated dusk workspace photography + radial progress ring + weekly strip + 4-metric ledger + Bento workspace + 6 monochrome-accented Life Areas portal cards).
   - **Planner** is the calm, high-clarity *Precision Scheduling Workspace* (no decorative hero banner; crisp header + week strip + 3-column Daily Time Budget ledger + By Priority / Timeline segmented toggle + priority-grouped task cards + calm empty state).
5. **Typography & Tabular Numerals**
   - Uses `Plus Jakarta Sans` + `IBM Plex Mono` with clean system sans/monospace fallbacks when offline. All KPI values, dates, clocks, and durations use `tabular-nums`.

---

## 5. Reused Bundled Assets

Referenced directly via relative paths (`../../src/assets/images/...`) with zero copies and zero modifications:

- `src/assets/images/hero_dashboard_calm_1798277561864.jpg` — Dashboard Hero (desaturated with Graphite/Deep Blue scrim to remove the doorway turquoise cast) + Projects & Time Audit portal cards
- `src/assets/images/hero_arabic_education_1798277564735.jpg` — Second Brain portal card
- `src/assets/images/hero_library_reading_1798277563214.jpg` — Reading Tracker portal card
- `src/assets/images/hero_goals_horizon_1798277563481.jpg` — Strategic Goals & Start Mode portal cards

---

## 6. Known Limitations

- **Prototype-Only Static Data:** All tasks, metrics, and dates are in-memory mock data mirroring realistic MY LIFE OS copy for visual evaluation; reloading resets changes.
- **Secondary Navigation Inactive:** Only **Dashboard** and **Tasks & Planner** are built in Phase 1.5; other sidebar items remain visual anchors.
- **Offline Font Fallback:** In offline or air-gapped environments where Google Fonts cannot load, the browser falls back to the local system sans-serif stack (`Inter`, `-apple-system`, `Segoe UI`, `sans-serif`), which can produce slightly tighter kerning on certain glyphs.
- **No Production Side-by-Side Capture Archive:** Prior Phase 5A `.playwright-cli` comparison screenshots are not present in this workspace snapshot, so this prototype was evaluated independently against `docs/MODERN_EXECUTIVE_LUXURY_DESIGN_SPEC.md`.
- **Production App Unmigrated:** Existing `src/**` components still run the prior Editorial Glass OS theme until Phase 2A is approved.
