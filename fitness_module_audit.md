# MY LIFE OS — Complete Read-Only Fitness Module Audit

> **Audit Date:** 2026-12-29  
> **Audit Scope & Safety Confirmation:** Strictly **READ-ONLY** audit of the Fitness module. No application code was modified, no dependencies were installed, and no Firebase configuration, Firestore rules, auth state, or production data were accessed or modified. Findings are verified directly from source code, Firestore rules, and a read-only Node analysis of `src/data/fitnessLibrary.ts`. Visual rendering, computed contrast, animations, and responsive layouts were audited via source/CSS only—no headless browser or live runtime screenshots were taken.

---

## A. Fitness Module Overview

### Architecture
- **Main shell:** `src/components/FitnessView.tsx` renders 11 scrollable tabs (`overview`, `plan`, `workout`, `library`, `history`, `progress`, `nutrition`, `hydration`, `recovery`, `coach`, `settings`) plus a persistent active-session resume strip.
- **Duplicate top-level route:** `src/App.tsx:814–833` mounts a mobile-only `GlassTabBar` (`bodySubTab`: `fitness` | `nutrition`) above `FitnessView`, switching to `src/components/NutritionView.tsx` (which re-renders `FitnessNutrition` and `FitnessHydration`). A separate `section === 'nutrition'` route also renders `NutritionView`.
- **Sub-components (`src/components/fitness/`):** `FitnessOverview.tsx`, `FitnessPlanner.tsx`, `FitnessWorkoutMode.tsx`, `FitnessLibrary.tsx`, `FitnessHistory.tsx`, `FitnessProgress.tsx`, `FitnessHydration.tsx`, `FitnessNutrition.tsx`, `FitnessRecovery.tsx`, `FitnessCoach.tsx`, `FitnessSettings.tsx`.
- **Data & logic:** `src/data/fitnessLibrary.ts` (34 enriched exercises + 17 reference foods), `src/data/defaults.ts` (unused stale `DEFAULT_EXERCISES`, 25 items), `src/lib/fitnessUtils.ts`, `src/lib/i18n.ts`, `src/components/visuals/MuscleAnatomyDiagram.tsx`, `src/types.ts:106–302`.
- **Persistence & cloud sync:** Offline-first `AppDataState` via `src/lib/db.ts`. Cloud sync writes the **entire Fitness domain into a single Firestore document**: `users/{uid}/modules/fitness` (`firestore.rules:464–489`, `src/lib/accountLogic.ts:1259–1273`), protected by `isVerifiedOwner(uid)`.
- **AI backend:** `FitnessCoach.tsx` calls `/api/ai/chat` via `src/lib/aiClient.ts:71–101` with `taskType: 'fitness'`; server guardrail prompt lives in `server.ts:162–163`.
- **Shared UI:** `src/components/ui.tsx` maps `Sheet`, `ConfirmDialog`, `Card`, `ProgressRing` onto Liquid Glass primitives (`./glass`), with `.fitness-hero-ambient` in `src/index.css:538–551`.
- **Tests:** **Zero** Fitness unit, component, or sync tests exist (`tests/sync.test.ts:285` only sets `fitness: false`).

---

## B. Existing Feature Inventory

| Feature | Status | Evidence & Key Notes |
| --- | --- | --- |
| Fitness Dashboard / Overview | **Partially implemented** | `FitnessOverview.tsx`. Shows hero, muscle map, water quick-add, recovery snapshot, 3 logs. Bugs: only `todayPlans[0]` shown, rest-day CTA still launches `todayPlans[0]`, recent logs unsorted. |
| Weekly Plan Section | **Partially implemented** | `FitnessPlanner.tsx`. Mon–Sun selector, rest-day toggle, plan CRUD, duplicate, move day. Bugs: `lb` unit bug (`targetWeightKg`), no search/filter in picker (raw `<select>`), hidden rest-day conflicts. |
| Exercise Library | **Partially implemented** | `FitnessLibrary.tsx`, `src/data/fitnessLibrary.ts`. Search, category/level filters, detail sheet, custom CRUD. Small catalog (34 items), 0 advanced, 0 images, deleting built-ins resurrects on reload. |
| Workout Creation & Editing | **Partially implemented** | `FitnessPlanner.tsx:401–605`. Supports name, description, weekdays, notes, add/reorder/remove exercises, sets/reps/targetWeight/rest. Raw dropdown picker; no validation against empty workout or rest-day clash. |
| Workout Execution | **Fully implemented (with defects)** | `FitnessWorkoutMode.tsx`. Live elapsed timer (pause-aware), rest timer w/ presets, set complete/skip, reorder/add/remove, auto-save. Minor bugs: frozen resume-strip clock, 0s rest fallback, no timer-end alert. |
| Workout History | **Partially implemented** | `FitnessHistory.tsx`. Search, view details, edit basic fields/reps/weight, delete, 2-session compare. Edit sheet lacks add/remove exercise/set & complete/skip toggles; compare drops duplicate exercises. |
| Progress Tracking & Statistics | **Partially implemented** | `FitnessProgress.tsx`. Weekly/monthly/total counts, 6-week bar chart, per-exercise trend bars. No bodyweight chart, no 7/30/90d charts, `monthly.pct` unused, truncated lists (12 PRs / 8 weights). |
| Body Measurements | **Partially implemented (weight only)** | Bodyweight log only (`FitnessProgress.tsx:303–386`); no edit UI, no timestamps, no trend chart, no waist/chest/arm/hip measurements. |
| Personal Records | **Broken (logic defect)** | `fitnessUtils.ts:171–201`. Mixes `maxReps` from lighter sets with `maxWeight`; `bestSetVolume` date decoupled from actual record date. |
| Exercise Instructions | **Partially implemented** | Text guidance (`instructions`, `technique`, `commonMistakes`, `safety`) on all 34 items, but no `startingPosition` / structured `movementSteps`, no built-in images/videos, mixed UZ/EN names. |
| Rest Timers | **Fully implemented (with defects)** | `FitnessWorkoutMode.tsx:130–187, 490–547`. Works inside live workout tab; no chime/vibration on finish; auto-rest fires even when workout is paused; `0s` rest treated as falsy. |
| Training Recommendations | **Partially implemented (AI chat only)** | `FitnessCoach.tsx`. Conversational Gemini tips; no automated set-to-set progression, no RPE/RIR, no workout generator, no missed-workout rescheduling. |
| Achievements & Milestones | **Missing** | No Fitness badges, milestones, or consistency streaks (PR list only). |
| Hydration Tracking | **Partially implemented** | `FitnessHydration.tsx`, `fitnessUtils.ts:251–297`. Quick-add, custom, edit/delete, 7-day chart. Severe pre-migration total loss bug (`FIT-003`) & sync max-wins conflict. |
| Nutrition / Food Journal | **Partially implemented** | `FitnessNutrition.tsx`. 17 generic foods (0 Uzbek dishes), custom items, meal templates. Bugs: cumulative macro rounding drift (`FIT-005`), date overwrite on edit in weekly view (`FIT-006`). |
| Recovery Journal | **Partially implemented** | `FitnessRecovery.tsx`. Sleep, energy (1–5), rest/mobility/pain flags, pain warning banner. Bugs: stale form on external sync, no delete action. |
| Settings & Reminders | **Partially implemented** | `FitnessSettings.tsx`. Units, rest default, water presets, AI consent, 5 preset + custom reminders. Keystroke clamp bug, desynced reminder toggles, `<50 ml` preset stripped on reload. |
| Local Persistence & Offline | **Fully implemented (with defects)** | `src/lib/db.ts`. Offline-first state persists locally; `activeSession` survives reload. Bugs: `dedupeById` ignores `updatedAt`; built-in deletes resurrect; `<50 ml` presets dropped. |
| Firebase Synchronization | **Broken at scale / lossy** | `src/lib/accountLogic.ts:1050–1083, 1259–1273`. `.slice(-N)` drops **newest** items on 5 prepended arrays; `state.exercises` never synced; no deletion tombstones; single 1 MiB doc limit. |
| Account Isolation | **Implemented (verified in rules)** | `firestore.rules:15–21, 464–489` enforces `isVerifiedOwner(uid)` on `users/{uid}/modules/fitness`. Local client state isolation is handled by existing `useCloudAccount` UID scoping. |
| Responsive Layouts & Visuals | **Not testable with available tooling** | CSS uses responsive Tailwind grids (`sm:`, `md:`, `lg:`) and `overflow-x-auto` tabs. No live browser screenshot/viewport test was executed in this audit. |

---

## C. Exercise Library Audit (High Priority)

### Verified Exact Counts (`src/data/fitnessLibrary.ts`)
- **Total unique exercises:** **34** (`ENRICHED_EXERCISE_LIBRARY`).
- **Stale unused duplicate file:** `src/data/defaults.ts:17–52` defines `DEFAULT_EXERCISES` with **25** overlapping IDs (zero imports found anywhere in `src/` or `tests/`).
- **Duplicate IDs inside `ENRICHED_EXERCISE_LIBRARY`:** **0** (34 unique IDs).
- **Semantic duplicates / overlaps:** Minimal at 34 items, though `ex-pushup` / `ex-incline-pushup` / `ex-pike-pushup` are closely related push-up variants while major barbell/machine/cable basics (bench press, deadlift, lat pulldown, cable row, leg press, hip thrust) are absent.

#### By Category (`ExerciseCategory` — 12 categories)
| Category | Count |
| --- | --- |
| `chest` | 3 |
| `back` | 3 |
| `shoulders` | 3 |
| `arms` | 3 |
| `legs` | 3 |
| `core` | 3 |
| `full_body` | 3 |
| `mobility` | 3 |
| `bodyweight` | 3 |
| `cardio` | 3 |
| `neck` | 2 |
| `calisthenics` | 2 |
| **Total** | **34** |

#### By Difficulty Level
| Difficulty | Count | Share |
| --- | --- | --- |
| `beginner` | **24** | 70.6% |
| `intermediate` | **10** | 29.4% |
| **`advanced`** | **0** | **0%** |

#### By Muscle Group (Required 13-Group Check)
> Because `ExerciseItem` uses a flat untyped `muscleGroups: string[]` array with no `primaryMuscle` / `secondaryMuscles` separation, counts reflect raw tag mentions across exercises (plus non-muscle tags like `Balance`, `Coordination`, `Cardio`, `Heart & Lungs`, `Decompression`, `Spine`, `Hips` mixed in).

| Target Muscle Group | Count in `muscleGroups` | Status |
| --- | --- | --- |
| Chest | 4 (`Chest`: 4; plus `Lower Chest`: 1, `Upper Chest`: 1) | Thin |
| Back | `Lats`: 3, `Upper Back`: 4, `Lower Back`: 2, `Back`: 1, `Rhomboids`: 1 | Thin / inconsistent naming |
| Shoulders | 10 (`Shoulders`: 10; plus `Front Shoulders`: 2, `Rear Shoulders`: 1, `Side Delts`: 1, `Upper Traps`: 1) | Inconsistent naming |
| Biceps | 4 | Thin |
| Triceps | 7 | Adequate for core starter, no isolation cables/machines |
| Forearms | 3 (plus `Grip`: 1) | Thin |
| Abs | **0 literal `"Abs"` tags** (`Core`: 12, `Lower Core`: 1, `Deep Core`: 1) | Missing canonical label |
| **Obliques** | **0** | **Missing completely** |
| Quadriceps | `Quads`: 3 (plus generic `Legs`: 3) | Thin |
| Hamstrings | 3 | Thin |
| Glutes | 7 | Adequate for starter |
| Calves | 2 | Very thin (only 1 dedicated calf exercise, `ex-calf-raise`) |
| Full Body | 1 literal tag (3 exercises in `full_body` category) | Inconsistent |

#### By Equipment Type (Required 8-Category Check)
> `equipment` is **unstructured free text** containing **21 distinct strings** across 34 exercises—impossible to filter reliably.

| Required Category | Dedicated Count | Hybrid / Mentions | Raw Strings Found |
| --- | --- | --- | --- |
| **Bodyweight** | ~18 | +2 | `'None (Bodyweight)'` (5), `'Mat'` (7), `'None'` (3), `'Wall'` (1), `'None or Step'` (1), `'Bench / Sturdy Elevated Surface'` (1), `'None (Bodyweight or Dumbbell)'` (1) |
| **Dumbbells** | 4 | +5 | `'Dumbbells'` (1), `'Light Dumbbells'` (1), `'Single Dumbbell'` (1), `'Dumbbell + Bench'` (1), `'Dumbbell or Band'` (1), `'Dumbbells or Barbell'` (1), `'Dumbbells or Barbell + Bench'` (1), `'Kettlebell or Dumbbell'` (1), `'None (Bodyweight or Dumbbell)'` (1) |
| **Barbells** | **0** | 2 hybrid | Only `'Dumbbells or Barbell'` (1), `'Dumbbells or Barbell + Bench'` (1) |
| **Resistance Bands** | **0** | 1 hybrid | Only `'Dumbbell or Band'` (1) |
| **Machines** | **0** | **0** | **Missing completely** |
| **Kettlebells** | **0** | 1 hybrid | Only `'Kettlebell or Dumbbell'` (1) |
| **Cable Machines** | **0** | **0** | **Missing completely** |
| **Other** | 6 | — | `'Pull-up Bar'` (2), `'Low Bar / Rings'` (1), `'Parallel Bars'` (1), `'Jump Rope'` (1), `'Running Shoes'` (1), `'Comfortable Shoes'` (1) |

#### Incomplete / Missing Metadata
- **0 / 34** have `mediaUrl`, images, or illustrations.
- **0 / 34** have structured `primaryMuscle` vs `secondaryMuscles` arrays.
- **0 / 34** have structured `startingPosition` or step-by-step `movementSteps` arrays (all crammed into one `instructions` paragraph).
- **0 / 34** have canonical enum `equipment` tags (prevents reliable equipment filtering).
- **34 / 34** do have non-empty `instructions`, `technique`, `commonMistakes`, and `safety` strings.
- **2 / 34** (`ex-neck-isometric`, `ex-neck-tilt`) carry extra `notes` in Uzbek.
- **Semantic metadata errors:**
  - `ex-lateral-raise` tags `'Side Delts'`, which triggers **Obliques** on `MuscleAnatomyDiagram.tsx:36` (`'side'`).
  - `ex-kb-swing` tags `'Hip'`/`'Glutes'`/`'Back'`, and `ex-bench-press` merges Dumbbells and Barbell into one record (`'Gantel / Shtanga jim (Chest Press)'`) instead of separate exercises with accurate setup/safety cues.

### Expansion Strategy (Target: ~160–220 Curated Exercises)
- **Preserve all 34 existing IDs** (`ex-pushup`, `ex-squat`, etc.) so saved `workoutPlans` and historical `workoutLogs` never break.
- **Split hybrid entries cleanly** (keep legacy ID mapped to primary variant, e.g., `ex-bench-press` → `Barbell Bench Press`, add `ex-db-bench-press`).
- **Normalize taxonomy:** Introduce canonical enums for `primaryMuscle` (13 groups incl. `obliques`, `abs`, `forearms`, `quadriceps`, `hamstrings`, `glutes`, `calves`), `secondaryMuscles[]`, `equipment[]` (`bodyweight`, `dumbbell`, `barbell`, `resistance_band`, `machine`, `kettlebell`, `cable`, `pull_up_bar`, `rings`, `bench`, `mat`, `jump_rope`, `none`, etc.), `movementPattern` (`push`, `pull`, `hinge`, `squat`, `lunge`, `carry`, `core_stability`, `rotation`, `mobility`, `cardio`), `difficulty` (`beginner`, `intermediate`, `advanced` — aim for ~35% / 45% / 20%).
- **Fill major gaps first:** Obliques (Russian twists, side planks, woodchoppers, Pallof press), Machines (leg press, leg curl/ext, chest press, pec deck, seated row, lat pulldown), Cables (tricep pushdown, face pull, cable fly, cable crunch, cable curl), Barbells (back squat, RDL, deadlift, bent-over row, barbell OHP, hip thrust), Kettlebells (goblet squat, Turkish get-up, clean & press, farmer carry), Resistance Bands (band pull-apart, banded squat, face pull, assisted pull-up), Advanced progressions (pistol squat, muscle-up progression, dragon flag, archer push-up, weighted dip, handstand push-up).
- **Schema upgrade:** Add optional `startingPosition`, `movementSteps: string[]`, `primaryMuscle`, `secondaryMuscles`, `equipmentTags[]`, `mediaAsset?` (keeping old fields optional/compatible).
- **Sync safety:** Store **static built-in catalog in app code only**, never write 200 full instruction records into Firestore `users/{uid}/modules/fitness`; only store user-created/edited overrides and tombstones.

---

## D. English-Only Exercise Content Audit (High Priority)

### Current Non-English Violations (Verified)
1. **Exercise names (`src/data/fitnessLibrary.ts:24–538`):** **34 / 34 (100%) contain Uzbek**:
   - `ex-pushup`: `'Otjimaniya (Push-ups)'`
   - `ex-bench-press`: `'Gantel / Shtanga jim (Chest Press)'`
   - `ex-incline-pushup`: `'Nishab otjimaniya (Incline Push-ups)'`
   - `ex-pullup`: `'Turnikda tortilish (Pull-ups)'`
   - `ex-row`: `'Gantel tortish (One-Arm Row)'`
   - `ex-aus-pullup`: `'Past turnikda tortilish (Inverted Row)'`
   - `ex-ohp`: `'Yelkaga koʻtarish (Overhead Press)'`
   - `ex-lateral-raise`: `'Yon tomonga koʻtarish (Lateral Raise)'`
   - `ex-pike-pushup`: `'Pike otjimaniya (Pike Push-up)'`
   - `ex-bicep-curl`: `'Bitseps mashqi (Bicep Curl)'`
   - `ex-dips`: `'Brusda otjimaniya (Parallel Bar Dips)'`
   - `ex-tricep-ext`: `'Tritseps yozish (Tricep Extension)'`
   - `ex-squat`: `'Oʻtirib turish (Squat)'`
   - `ex-lunge`: `'Oldinga qadam (Lunges)'`
   - `ex-calf-raise`: `'Oyoq uchida koʻtarilish (Calf Raise)'`
   - `ex-plank`: `'Planka (Plank, soniya)'`
   - `ex-leg-raise`: `'Oyoq koʻtarish (Leg Raise)'`
   - `ex-dead-bug`: `'Dead Bug (Barqarorlik)'`
   - `ex-neck-isometric`: `'Boʻyin izometrik mashqi (yengil bosim)'`
   - `ex-neck-tilt`: `'Boʻyin egish va choʻzish (Mobility)'`
   - `ex-hanging`: `'Turnikda osilish (Dead Hang)'`
   - `ex-burpee`: `'Burpi (Burpees)'`
   - `ex-brisk-walk`: `'Tez yurish (Brisk Walk, daqiqa)'`
   - `ex-jogging`: `'Yengil yugurish (Jogging, daqiqa)'`
   - `ex-jump-rope`: `'Arqon sakrash (Jump Rope)'`
   - `ex-goblet-squat-press`: `'Goblet Squat to Press (Butun tana)'`
   - `ex-mountain-climber`: `'Mountain Climber (Alpinist)'`
   - `ex-kb-swing`: `'Kettlebell / Gantel Swing (Son-orqa)'`
   - `ex-cat-cow`: `'Cat-Cow (Umurtqa mobilligi)'`
   - `ex-hip-90-90`: `'90/90 Hip Flow (Tos-son boʻgʻimi)'`
   - `ex-thoracic-open`: `'Koʻkrak qafasi ochish (Thoracic Rotation)'`
   - `ex-glute-bridge`: `'Glute Bridge (Tos koʻtarish)'`
   - `ex-wall-sit`: `'Devor yonida oʻtirish (Wall Sit)'`
   - `ex-bird-dog`: `'Bird Dog (Muvozanat va bel)'`
2. **`defaultReps` (`src/data/fitnessLibrary.ts`):** **10 / 34 contain Uzbek words**:
   - `ex-lunge`: `'10 har oyoq'`
   - `ex-dead-bug`: `'10 har tomon'`
   - `ex-neck-tilt`: `'10 sekin'`
   - `ex-brisk-walk`: `'30 daq'`
   - `ex-jogging`: `'20 daq'`
   - `ex-jump-rope`: `'2 daq'`
   - `ex-cat-cow`: `'10 sekin'`
   - `ex-hip-90-90`: `'8 har tomon'`
   - `ex-thoracic-open`: `'8 har tomon'`
   - `ex-bird-dog`: `'10 har tomon'`
3. **`notes` (`src/data/fitnessLibrary.ts:302, 318`):** **2 / 34 contain Uzbek**:
   - `ex-neck-isometric`: `'Ogʻriqsiz va sekin bajaring.'`
   - `ex-neck-tilt`: `'Keskin harakat qilmang.'`
4. **Stale duplicate catalog (`src/data/defaults.ts:17–52`):** All **25 / 25** names + matching `defaultReps` and `notes` are mixed UZ/EN.
5. **Instructions/technique/mistakes/safety:** Already **34 / 34 English-only**, creating a jarring half-Uzbek/half-English UX even when the app language is `'en'`.

### Localization Paths That Translate Exercise Content
| File & Lines | What Gets Translated into Uzbek |
| --- | --- |
| `src/lib/i18n.ts:167–196` | `exerciseCategoryLabels.uz` translates all 12 categories (`Koʻkrak`, `Orqa`, `Yelka`, `Qoʻllar`, `Oyoqlar`, `Pres / Kor`, `Butun tana`, `Mobillik`, `Boʻyin`, `Kalistenika`, `Oʻz vazni`, `Kardio`). |
| `src/components/fitness/FitnessLibrary.tsx:52, 202, 227, 273, 359` | Renders `exerciseCategoryLabels[lang][cat]` for filters, cards, detail sheet, and form select. |
| `src/components/fitness/FitnessLibrary.tsx:132–136, 171–174, 371–373` | Translates difficulty labels to Uzbek (`Boshlangʻich`, `Oʻrta`, `Yuqori`). |
| `src/components/fitness/FitnessLibrary.tsx:277–282` + `src/components/visuals/MuscleAnatomyDiagram.tsx:27–43, 144, 333` | Passes `lang` prop, translating muscle group labels into Uzbek (`Koʻkrak`, `Orqa (Keng)`, `Yelka`, `Dumba`, `Son oldi`, etc.) inside the Exercise Detail sheet. |
| `src/components/fitness/FitnessWorkoutMode.tsx:61` | Snapshots `meta?.name` into `WorkoutLogExercise.exerciseName`—freezing mixed UZ/EN names inside historical logs! |
| `src/components/fitness/FitnessWorkoutMode.tsx:789` | Displays raw `ex.category` slug (e.g., `full_body`) instead of a formatted English label. |
| `src/components/fitness/FitnessPlanner.tsx:377, 457, 493` | Renders `info?.name` directly (currently mixed UZ/EN), with no category/muscle/equipment metadata displayed. |

### Recommended English-Only Content Architecture
1. Add a **single canonical English catalog** in `src/data/fitnessLibrary.ts` (delete or stop maintaining duplicate `DEFAULT_EXERCISES` in `src/data/defaults.ts`).
2. Add **language-independent formatters** in `src/lib/fitnessTaxonomy.ts`: `EXERCISE_CATEGORY_LABEL_EN`, `MUSCLE_GROUP_LABEL_EN`, `EQUIPMENT_LABEL_EN`, `DIFFICULTY_LABEL_EN` — **never** accept `lang` in exercise content formatters.
3. Update `FitnessPlanner.tsx`, `FitnessLibrary.tsx`, `FitnessWorkoutMode.tsx`, and `MuscleAnatomyDiagram` (when rendered inside exercise detail/picker) to always pass/use English labels for exercise names, categories, muscles, equipment, difficulty, reps/duration text, and instructions—while keeping **app chrome/navigation/buttons** (e.g., *Save*, *Cancel*, *Weekly Workout Planner*) in the user's chosen `lang`.
4. Normalize existing stored built-in `state.exercises` on load in `db.ts:621–644` so built-in IDs adopt canonical English fields (preserving user `isCustom: true` entries untouched), and optionally resolve historical `WorkoutLogExercise.exerciseName` via the catalog ID at display time (without mutating historical records unexpectedly).
5. Enforce this invariant via an automated unit test checking no Uzbek characters/tokens (`ʻ`, `har oyoq`, `daq`, `sekin`, etc.) appear in the built-in exercise catalog.

---

## E. Bugs and Defects

### Critical
| ID | File / Location | Evidence & Reproduction | Recommended Fix |
| --- | --- | --- | --- |
| **FIT-001** | `src/lib/accountLogic.ts:1261–1270` | **Cloud sync drops newest records.** `workoutLogs`, `bodyWeights`, `meals`, `waterEntries`, and `recoveryLogs` are all **prepended** (`[newItem, ...prev]`) in UI/utils (`FitnessWorkoutMode.tsx:327`, `FitnessProgress.tsx:107`, `FitnessNutrition.tsx:236,280`, `fitnessUtils.ts:269`, `FitnessRecovery.tsx:82`), yet `buildModulePayload('fitness')` calls `.slice(-300)` / `.slice(-365)` / `.slice(-200)`. Exceeding the cap deletes the **newest** items from sync. | Sort descending by date/`updatedAt` before `.slice(0, N)` (and migrate long histories to subcollections). |
| **FIT-002** | `src/lib/accountLogic.ts:1050–1083, 1259–1273, 1398–1415` | **Custom & edited `exercises` never cloud-sync.** Absent from `buildModulePayload('fitness')`, `mergeFitnessDomain`, and `applyModulePayload`. | Sync custom exercises + user overrides + deletion tombstones (never sync static built-in catalog). |
| **FIT-003** | `src/lib/fitnessUtils.ts:272–276` | **Silent loss of pre-migration water total.** On 1st `WaterIntakeEntry` for a day with legacy `waterLogs.ml`, total is `existingLog.ml + cleanMl`. On 2nd entry (or any edit/delete via `recalcWaterDayFromEntries`), `waterEntries.some(...)` becomes `true`, wiping `existingLog.ml`. | Materialize a synthetic legacy `WaterIntakeEntry` on migration/first append. |

### High
| ID | File / Location | Evidence & Reproduction | Recommended Fix |
| --- | --- | --- | --- |
| **FIT-004** | `src/components/fitness/FitnessPlanner.tsx:380, 551–569` | **`lb` weight unit bug.** Displays/binds raw `pe.targetWeightKg` with label `{unit}`. Typing `100` in `lb` mode saves `100 kg`. | Use `displayWeightNumber` and `inputWeightToKg`. |
| **FIT-005** | `src/components/fitness/FitnessNutrition.tsx:190–206` | **Cumulative macro rounding drift.** `handleItemQtyChange` scales from already-rounded `kcal`/`proteinG`/`carbsG`/`fatG`. | Store immutable base per-unit/per-100g nutrition and compute totals from `base * qty`. |
| **FIT-006** | `src/components/fitness/FitnessNutrition.tsx:219` | **Weekly meal edit overwrites date.** `saveMeal` writes `date: selectedDate`; editing another weekday's meal in Week view moves it to `selectedDate`. | Preserve original `meal.date` when editing and add a date picker in the edit sheet. |
| **FIT-007** | `src/lib/accountLogic.ts:1050–1083` | **Sync deletion resurrection & merge bugs.** `unionById` lacks tombstones; `waterLogs` takes `w.ml > prev.ml` (line 1064), resurrecting deleted/reduced water; cleared `restDays` falls back to cloud (line 1070). | Add tombstones, `updatedAt` timestamps, and `restDaysUpdatedAt`. |
| **FIT-008** | `src/lib/db.ts:621–644` + `FitnessLibrary.tsx:439` | **Deleting built-in exercises silently fails on reload.** `db.ts:640–642` unconditionally re-adds missing `ENRICHED_EXERCISE_LIBRARY` IDs. Referenced deleted exercises show raw IDs in plans/sessions. | Disallow deleting built-ins (allow hide/archive) or store `deletedExerciseIds`; warn before removing referenced items. |
| **FIT-009** | `src/lib/aiClient.ts:280–281` | **Global memories bypass `aiDataPermission`.** When fitness permission is `false`, `memoriesSummary` is still sent to `/api/ai/chat`. | Suppress/filter `memoriesSummary` when `taskType === 'fitness'` and `!aiDataPermission`. |

### Medium
| ID | File / Location | Evidence & Reproduction | Recommended Fix |
| --- | --- | --- | --- |
| **FIT-010** | `src/lib/fitnessUtils.ts:171–201` | PR calculation mixes `maxReps` across unrelated weights and attaches `date` only to `maxWeight`. | Track `heaviestSet`, `mostRepsSet`, and `bestVolumeSet` separately with dates. |
| **FIT-011** | `src/components/fitness/FitnessProgress.tsx:75, 245` | Duplicate React key `key={h.date}` when the same exercise is logged twice on the same day; `.find()` ignores duplicate occurrences in one workout. | Key by `${log.id}-${date}` or aggregate per day. |
| **FIT-012** | `src/components/visuals/MuscleAnatomyDiagram.tsx:36–40` | Substring collisions: `'side'` matches `"Side Delts"` → highlights **Obliques**; `'back'` matches `"Lower/Upper Back"` → `lats`; `'hip'` → `glutes`; `'son'` → `quads`. | Match exact canonical muscle IDs instead of `.includes()`. |
| **FIT-013** | `src/components/FitnessView.tsx:59–68` | Resume-strip elapsed clock freezes outside the Workout tab (no 1s interval). | Tick every 1s while `activeSession && !pausedAt && tab !== 'workout'`. |
| **FIT-014** | `src/components/fitness/FitnessSettings.tsx:120–165, 429–433` + `src/lib/db.ts:221` | Default `workoutRemindersEnabled: true` creates no reminder; deleting a preset reminder leaves toggle `true`; editing reminder time omits `updatedAt`. | Derive toggles from `state.reminders` or sync both on delete; stamp `updatedAt`. |
| **FIT-015** | `src/components/fitness/FitnessSettings.tsx:102` + `src/lib/db.ts:964` | Water presets 20–49 ml accepted by UI but silently deleted on reload (`n >= 50`). | Align validation bounds. |
| **FIT-016** | `src/components/fitness/FitnessSettings.tsx:254` | `defaultRestSec` clamps to `15..300` on every keystroke—typing `90` or `120` snaps to `15`. | Validate/clamp on `blur`. |
| **FIT-017** | `src/components/fitness/FitnessRecovery.tsx:32–43` | Form initializes from `existing` on mount only; external sync updates leave form stale. | Sync form with `existing` when `updatedAt` changes (if not dirty). |
| **FIT-018** | `src/components/fitness/FitnessCoach.tsx:178–183` | Toggling `aiDataPermission` in Coach omits `fitness.settings.updatedAt`. | Stamp `updatedAt` on change. |
| **FIT-019** | `src/lib/aiClient.ts:75–80` | Sends unsorted `workoutLogs.slice(0, 8)` without exercises, sets, reps, weights, or `unit`. | Sort descending by date and include compact exercise/set/PR summary. |
| **FIT-020** | `src/App.tsx:814–833` | Duplicate Nutrition/Hydration navigation on mobile; resizing to desktop with `bodySubTab === 'nutrition'` traps the Fitness route on `NutritionView`. | Consolidate routing; remove hidden duplicate switcher. |
| **FIT-021** | `src/components/fitness/FitnessOverview.tsx:140` | Rest-day CTA button still passes `todayPlans[0]` to `onStartPlan`. | Pass `isTodayRest ? undefined : todayPlans[0]`. |
| **FIT-022** | `src/lib/fitnessUtils.ts:90–100`, `FitnessProgress.tsx:38–42`, `FitnessHydration.tsx:18–22` | Local noon `Date` converted with `.toISOString().slice(0, 10)` can shift dates in extreme timezones. | Use local `YYYY-MM-DD` formatting helper. |
| **FIT-023** | `src/lib/fitnessUtils.ts:141–169` | `computeMonthlyCompletion` counts future days in the month, deflating mid-month %. | Cap planned days at `today`. |
| **FIT-024** | `src/lib/fitnessUtils.ts:203–245` | `compareSessions` uses `.find()`, skipping duplicate exercises within one workout. | Aggregate sets by `exerciseId`. |
| **FIT-025** | `src/types.ts:176–181`, `src/lib/db.ts:1188` | `BodyWeightEntry` lacks timestamps (cloud overwrites local on tie); backup `dedupeById` ignores `updatedAt` for all Fitness arrays. | Add `createdAt`/`updatedAt` and make `dedupeById` timestamp-aware. |
| **FIT-026** | `src/components/fitness/FitnessPlanner.tsx:454–460` | Plan exercise picker is a plain `<select>` with **no search, category, muscle, equipment, or difficulty filtering** (unusable once library scales to 150+ exercises). | Replace with searchable, multi-filter exercise picker Sheet. |

### Low
| ID | File / Location | Evidence | Recommended Fix |
| --- | --- | --- | --- |
| **FIT-027** | `src/components/fitness/FitnessOverview.tsx:72, 104–152` | Recent logs unsorted/unfiltered; clicking opens generic History; only `todayPlans[0]` shown. | Sort/filter completed, deep-link to log, list all today's plans. |
| **FIT-028** | `src/components/fitness/FitnessWorkoutMode.tsx:65, 293, 310, 789` | `parseInt` drops rep ranges; `0s` rest falls back to default; allows saving 0-set workouts; auto-rest runs while paused; raw `ex.category` slug (`full_body`) shown in picker. | Fix falsy `0`, confirm empty finish, skip auto-rest when paused, format category English. |
| **FIT-029** | `src/components/fitness/FitnessHistory.tsx:393–444` | Edit sheet cannot toggle `completed`/`skipped` or add/remove sets/exercises. | Reuse shared set editor. |
| **FIT-030** | `src/components/fitness/FitnessProgress.tsx:155, 281, 359` | Hides `monthly.pct`; silently truncates PRs (12) and bodyweights (8); no bodyweight edit or bounds validation. | Add expand buttons, edit UI, and physiological bounds. |
| **FIT-031** | `src/components/fitness/FitnessCoach.tsx:241–250` | Retry duplicates user message and fails after reload. | Retry against existing message ID. |
| **FIT-032** | `src/components/fitness/FitnessRecovery.tsx:89` | No delete action for recovery logs; uncleaned `setTimeout`. | Add delete dialog & cleanup effect. |
| **FIT-033** | `src/components/fitness/FitnessLibrary.tsx:100–102, 417` | Allows `http://` despite `(https://)` label; silently drops invalid URLs. | Enforce `https://` with inline error. |
| **FIT-034** | `src/components/fitness/FitnessPlanner.tsx` | Schedules workouts on rest days without warning, then hides them when `isSelectedRest`. | Warn or offer to unmark rest day. |
| **FIT-035** | `src/data/defaults.ts:17–52` | Stale unused `DEFAULT_EXERCISES` (25 mixed UZ/EN items). | Remove after confirming zero consumers. |

---

## F. Missing Features (Reference Comparison)

> Based on verified public capabilities of **Mezon** (*Mezon: kaloriya hisoblovchi*, Uzbekistan/Central Asia), **Pushup Legends** (*Duel Arena*), **GlowUp Daily**, and **BodBot**. Items not verifiable from public info are marked accordingly.

| Reference Capability | Source App | MY LIFE OS Status |
| --- | --- | --- |
| Regional Uzbek food database (palov, somsa, lag'mon, shashlik) | Mezon *(verified)* | **Missing** (only 17 generic items) |
| Custom recipe / cooked-weight portion calculator | Mezon *(verified)* | **Partially implemented** |
| Barcode / nutrition-label photo scanning | Mezon *(verified)* | **Missing** |
| Weight & body-measurement charts (7/30/90d) + PDF/CSV export | Mezon *(verified)* | **Missing** |
| Health Connect / step tracking | Mezon *(verified)* | **Missing** (native Android bridge needed) |
| Meal reminders | Mezon *(verified)* | **Missing** |
| RU language option (UZ/RU/EN) | Mezon *(verified)* | **Missing** (UZ/EN only; exercise content must remain EN-only) |
| Large exercise library (1,000+) with video/GIF demos | GlowUp Daily *(verified)* | **Partially implemented** (34 text-only exercises, 0 media) |
| Guided follow-along workout player w/ audio/vibration cues | GlowUp Daily *(verified)* | **Partially implemented** |
| Embedded breathing/mindset timer inside Recovery | GlowUp Daily *(verified)* | **Missing** (static text only) |
| Adaptive workout generator (goals, equipment, schedule, supersets) | BodBot *(verified)* | **Missing** |
| Set-to-set / session-to-session adaptive progression (RPE/RIR) | BodBot *(verified)* | **Missing** |
| Missed-workout rescheduling | BodBot *(verified)* | **Missing** |
| Recovery/pain-aware workout auto-adjustment | BodBot *(verified)* | **Partially implemented** (logs exist, no workout adaptation/warning) |
| Mobility/posture assessment & injury/joint exercise routing | BodBot *(verified)* | **Missing** |
| Camera pose-detection rep counting | Pushup Legends *(verified)* | **Missing** (requires on-device ML) |
| Personal training streaks & milestone badges | Pushup Legends / GlowUp Daily *(verified)* | **Missing** |
| 1v1 duels, ranked seasons, RPG quests, global leaderboards | Pushup Legends *(verified)* | **Not applicable** (outside calm personal OS scope) |
| Calorie-deficit / restrictive diet targets | Mezon *(verified)* | **Not applicable by design** (intentionally non-restrictive) |
| 3D face scan / social confidence lab | GlowUp Daily *(verified)* | **Not applicable** |

---

## G. UI/UX Problems

1. **Keyboard & screen-reader accessibility (`MuscleAnatomyDiagram.tsx:161–312`):** Interactive SVG `<path>`/`<g>` regions lack `role="button"`, `tabIndex`, `aria-label`, `aria-pressed`, and `onKeyDown`.
2. **Design-token drift (`MuscleAnatomyDiagram.tsx:118–120`, `NutritionView.tsx:47`):** Hardcoded hex fills (`#34D399`, `#10B981`, `#1F2D27`, `#16201B`) and `bg-emerald-600 text-white` bypass `--lg-accent` Liquid Glass tokens.
3. **Exercise picker UX (`FitnessPlanner.tsx:454–460`):** Plain `<select>` dropdown lacks search, muscle/equipment/difficulty badges, or quick preview—unusable at scale.
4. **Navigation overload:** 11 horizontal tabs in `FitnessView.tsx:107–132` + duplicate mobile `Fitness | Nutrition` switcher in `App.tsx:816–825`.
5. **Weak visualizations:** CSS `div` bars only (no axis ticks, tooltips, hover/tap values, trendlines, or bodyweight chart).
6. **Active-workout ergonomics:** No rest-timer end sound/vibration, no "last session reps/load" hint, no `+/−` touch steppers, no `painFlag` banner inside Workout Mode.
7. **Hardcoded English UI chrome `aria-label`s** scattered in `FitnessWorkoutMode.tsx`, `FitnessLibrary.tsx`, `FitnessHistory.tsx`, `FitnessSettings.tsx` (distinct from the intentional English-only *exercise content* requirement).
8. **Missing feedback:** No toast on save/delete, no inline warning for invalid `mediaUrl`, rest-day scheduling conflicts, or out-of-range bodyweight.

---

## H. Technical and Data Integrity Problems

1. **Firestore 1 MiB single-document risk (`firestore.rules:464–489`):** Putting all Fitness logs, meals, weights, water entries, recovery logs, and settings into one `users/{uid}/modules/fitness` document creates a hard scaling ceiling (and explains why `.slice(-N)` caps were added—incorrectly!).
2. **Lossy sync & backup merges (`accountLogic.ts:1050–1083, 1259–1273`, `db.ts:1188`):** Truncates newest items, omits `exercises`, lacks tombstones, uses max-wins for `waterLogs`, and backup `dedupeById` ignores `updatedAt`.
3. **Schema gaps (`src/types.ts:106–181`):** `ExerciseItem` lacks `primaryMuscle`, `secondaryMuscles`, canonical `equipment[]`, `startingPosition`, and `movementSteps[]`; `BodyWeightEntry` and `WaterDayLog` lack `createdAt`/`updatedAt`.
4. **Expansion backwards-compatibility:** Changing existing `ExerciseItem.id`s would break `workoutPlans[].exercises[].exerciseId` and `workoutLogs[].exercises[].exerciseId`. Expanding the library MUST **preserve all 34 existing IDs** and keep the built-in catalog out of Firestore.
5. **Unstructured cloning & keys:** Uses `JSON.parse(JSON.stringify(...))` (`FitnessHistory.tsx:250,338`, `FitnessNutrition.tsx:149`), duplicate key `h.date` (`FitnessProgress.tsx:245`), and index keys on mutable sets (`FitnessWorkoutMode.tsx:622`).
6. **Zero automated tests:** No unit tests for `fitnessUtils.ts`, `MuscleAnatomyDiagram.tsx`, `accountLogic.ts` fitness merge/truncation, or English-only catalog validation.
7. **Account isolation & security:** Firestore rules cleanly restrict `users/{uid}/modules/fitness` to `isVerifiedOwner(uid)`. Local AI privacy has one gap (`FIT-009`, global `memoriesSummary`).
8. **Performance:** `FitnessWorkoutMode` ticks `setNowMs` every 1s even when paused with no rest timer running; `FitnessProgress` recomputes stats cleanly via `useMemo`, though large unindexed arrays will grow linearly.

---

## I. Prioritized Implementation Roadmap

| Phase | Objective | Scope & Target Files | Dependencies | Risks | Acceptance Criteria & Required Tests |
| --- | --- | --- | --- | --- | --- |
| **1. Critical Bug & Sync Fixes** | Stop data loss & corruption | Fix `FIT-001`–`FIT-009`, `FIT-025` (`accountLogic.ts`, `db.ts`, `fitnessUtils.ts`, `types.ts`, `FitnessPlanner.tsx`, `FitnessNutrition.tsx`, `aiClient.ts`, `FitnessLibrary.tsx`) | None | Legacy water migration edge cases | Newest 300 logs synced; custom exercises synced; tombstones stop resurrection; `lb` converts accurately; macros don't drift; weekly meal edit keeps date. Tests: `tests/fitness.sync.test.ts`, `tests/fitness.utils.test.ts`. |
| **2. English-Only Exercise Content Standardization** | Enforce 100% English exercise metadata regardless of app language | Rewrite all 34 built-in names/`defaultReps`/`notes` to English; add EN-only label maps (`fitnessTaxonomy.ts`); stop calling `exerciseCategoryLabels[lang]`, UZ difficulty, and UZ muscle labels on exercise content; remove unused `DEFAULT_EXERCISES` (`defaults.ts`); normalize built-in records in `db.ts` | Phase 1 | Old `workoutLogs` still hold frozen mixed names unless resolved at render | Zero Uzbek strings in built-in catalog, categories, muscles, equipment, difficulty under both `lang='uz'` and `lang='en'`. Test: automated catalog language lint test. |
| **3. Exercise Database Expansion** | Grow catalog from 34 → ~160–220 curated safe exercises | Upgrade `ExerciseItem` schema (`primaryMuscle`, `secondaryMuscles`, `equipmentTags[]`, `startingPosition`, `movementSteps[]`, `difficulty`); populate all 13 muscles (incl. Obliques, Abs, Calves), all 8 equipment types (Machines, Cables, Barbells, Bands, Kettlebells), and Advanced tier; keep all 34 legacy IDs | Phase 2 | Breaking existing plans/logs if IDs change | Every muscle group & equipment category covered; 100% English; balanced beginner/intermediate/advanced; zero broken refs. Test: schema/coverage validator test. |
| **4. Exercise Search, Filtering & Categorization** | Make 160–220+ catalog fast & effortless to browse | Replace `<select>` in `FitnessPlanner.tsx` with reusable searchable multi-filter picker Sheet (muscle, equipment, difficulty, category); enhance `FitnessLibrary.tsx` & `FitnessWorkoutMode.tsx` picker; fix `MuscleAnatomyDiagram` exact matching (`FIT-012`) & keyboard a11y | Phase 3 | Mobile sheet scrolling perf | Instant filtering by muscle/equipment/difficulty/query; `Side Delts` never highlights Obliques; full keyboard navigation. Test: `resolveMuscleZones` + filter unit tests. |
| **5. Workout Planning Improvements** | Safer, smarter scheduling | Fix rest-day conflict warning (`FIT-034`) & overview CTA (`FIT-021`, `FIT-027`); support missed-workout move/reschedule; add optional starter templates (using English exercise IDs) | Phase 4 | Plan/rest-day state consistency | Multiple same-day plans visible; scheduling on rest days warns clearly; no `lb` bug. |
| **6. Workout Execution Improvements** | Better live gym experience | Live resume-strip clock (`FIT-013`), rest-end sound/vibration, `0s` rest fix (`FIT-028`), pause-safe ticker, previous-session load/reps hints, `painFlag` banner in Workout Mode, editable History sets (`FIT-029`) | Phase 1, 4 | Audio/vibration browser permission quirks | Timer alerts at 0; empty-workout confirm; previous set values shown inline. |
| **7. Progress Tracking, Statistics & Measurements** | Real actionable insights | Fix PRs (`FIT-010`), duplicate keys (`FIT-011`), monthly % (`FIT-023`), comparison (`FIT-024`), timezone helper (`FIT-022`); add bodyweight & volume trend charts (7/30/90d), body measurements, CSV export, milestones/streaks; expand Uzbek foods in Nutrition (Mezon-inspired) | Phase 1 | Chart bundle size | Accurate separated PRs; bodyweight/volume charts render empty/single/multi-point states cleanly. |
| **8. UI/UX & Liquid Glass Improvements** | Simplify nav & polish visuals | Remove duplicate mobile Nutrition switcher (`FIT-020`), group 11 tabs cleanly, unify `--lg-accent` tokens in `MuscleAnatomyDiagram`/`NutritionView`, fix `FitnessSettings` keystroke clamp & reminder sync (`FIT-014`–`FIT-016`), add Recovery delete & sync effect (`FIT-017`, `FIT-032`) | Phase 4–7 | Route bookmark compatibility | Zero nav traps across mobile↔desktop resize; consistent Liquid Glass tokens; clean responsive layout verified in browser. |
| **9. Performance & Reliability** | Long-term scale & safety | Move high-volume fitness collections (`workoutLogs`, `meals`, `waterEntries`) toward chunked/subcollection Firestore sync to avoid 1 MiB limit; replace `JSON.parse(JSON.stringify)`; fix `FIT-018`, `FIT-019`, `FIT-031`, `FIT-033`; add validation helpers | Phase 1–8 | Firestore migration complexity & rule updates | Handles 1,000+ logs cleanly without hitting 1 MiB snapshot limit; sorted rich AI context respecting `aiDataPermission`. |
| **10. Final Regression Testing** | Verify end-to-end quality | Run full Fitness unit + sync + emulator + TypeScript + lint + production build + headless browser responsive/a11y verification | Phase 1–9 | — | All Fitness, sync, rules, and build checks green; zero console/React-key errors. |

---

## J. Final Assessment

- **Overall Maturity:** **Early Beta** — Strong product direction, calm non-restrictive health philosophy, good security isolation on Firestore rules, and clean Liquid Glass styling, **but** the exercise library is severely undersized and non-compliant with English-only requirements, and cloud sync has silent data-loss bugs.
- **Readiness for Daily Use:** Suitable for **light offline personal logging**, **not yet ready for heavy multi-device long-term use** until Phases 1–3 are completed.
- **Highest-Priority Problems:**
  1. `.slice(-N)` silently drops **newest** workouts, weights, meals, water entries, and recovery logs on cloud sync (`FIT-001`).
  2. Custom/edited exercises never sync (`FIT-002`) and deleted built-ins resurrect (`FIT-008`).
  3. **34-exercise catalog** has **0 advanced**, **0 machines**, **0 cable machines**, **0 obliques**, inconsistent free-text equipment, and **0 images**—plus **34/34 (100%) mixed UZ/EN names**.
  4. Silent legacy water loss (`FIT-003`), `lb`→`kg` Planner bug (`FIT-004`), macro rounding drift (`FIT-005`), weekly meal date overwrite (`FIT-006`), and no sync tombstones (`FIT-007`).
  5. Global AI memories bypassing Fitness `aiDataPermission` (`FIT-009`).
- **Recommended Implementation Order:** Strictly **Phase 1 → Phase 2 → Phase 3 → Phase 4**, then **Phases 5–10**. Do not expand the exercise library until Phase 1 (sync/tombstones) and Phase 2 (English-only taxonomy) are in place.

---

### Final Verification Confirmations
- Application files modified, created, deleted, renamed, or moved during the audit: **0**. (This report file `fitness_module_audit.md` was created afterward at explicit user request.)
- Dependencies installed or updated: **0**.
- Firebase configuration, Firestore rules, auth, or production data changed/accessed: **None**.
- Verified evidence vs. unverified areas: All counts, line numbers, code defects, and rules checks are verified directly from project files and a read-only Node parse of `src/data/fitnessLibrary.ts`. Runtime rendering, visual contrast, animations, mobile viewport overflow, and live Firebase/AI calls were **not** executed in this read-only audit.
