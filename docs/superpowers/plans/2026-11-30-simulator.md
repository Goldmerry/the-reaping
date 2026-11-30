# Hunger Games Simulator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A browser-based, text-driven Hunger Games simulator with customizable tributes, a stateful event engine (alliances, injuries, items, zones, grudges), shareable setup files and exact-replay recordings, shipped as a hosted installable web app plus a single emailable HTML file.

**Architecture:** A pure-TypeScript engine (`src/engine`) holds all game state as plain JSON and advances one phase at a time using a serializable seeded RNG and data-driven event templates. `src/io` handles file formats and persistence. `src/session` turns an engine log (live) or a recording (replay) into a sequence of screens. `src/ui` is vanilla-DOM screens. Builds use Vite: one config for the hosted PWA, one for the single-file build.

**Tech Stack:** TypeScript (strict), Vite, Vitest (+ happy-dom for DOM tests, fake-indexeddb for storage tests), vite-plugin-pwa, @vite-pwa/assets-generator, vite-plugin-singlefile. No UI framework. Node.js v26 LTS.

**Spec:** `docs/specs/2026-11-30-simulator-design.md` (approved). Read it before starting any task.

## Global Constraints

- Project root: `E:\Projects\Claude Projects\hunger-games-simulator`. All paths below are relative to it.
- If `node`/`npm` is not found in a shell, refresh PATH first (PowerShell): `$env:Path = [Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [Environment]::GetEnvironmentVariable("Path","User")`.
- `src/engine/**` must not import from `src/io`, `src/session`, `src/ui`, or reference `window`/`document`.
- All `GameState` data is plain JSON: no classes, Maps, Sets, functions, or `undefined`-dependent semantics. `JSON.parse(JSON.stringify(state))` must be a perfect copy.
- All randomness in the engine goes through the `Rng` (Task 1). Never `Math.random()` in `src/engine`.
- Event text is original, present tense, PG-13: deaths are stated plainly, never graphic. No text, event lists or visual design copied from any existing simulator.
- Districts 1–24, tributes per District 1–4, minimum 2 tributes total. Defaults 12 × 2.
- Genders: `male` | `female` | `nonbinary` → he/him/his/his/himself, she/her/her/hers/herself, they/them/their/theirs/themself. Multi-member groups → they/them/their/theirs/themselves. Gender has no gameplay effect.
- Uploaded images: center-crop square, 256×256 JPEG, quality 0.8.
- File types: `type: 'hgs-setup'` and `type: 'hgs-recording'`, `formatVersion: 1`, `appVersion` from `package.json`. Filenames `<name>.setup.json`, `<name>.recording.json`.
- Asset paths relative (`base: './'`) in both builds.
- Phone-first layout; dark, original theme.
- Commit after each task with a conventional message ending in `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Tiny casts (2 or 3 tributes, e.g. 1 District × 2 or 3 Districts × 1).** Expected: the Games still run and end with one victor; the opening never kills everyone. → Task 9 soak includes cast sizes 2 and 3.
2. **Duplicate, blank, or very long names.** Expected: duplicates are allowed (tributes are keyed by id, not name); blanks become random names at Start; names are capped at 40 characters (input `maxlength`, and `validateSetup`/`parseSetup` reject longer); 40-character names wrap without breaking layout. → Task 3 tests `fills blank names and allows duplicates` and `validateSetup rejects names over 40 characters`; Task 11 manual check with a 40-character unbroken name.
3. **Wrong or broken imports** (a recording loaded as a setup, corrupted JSON, a newer `formatVersion`, a garbled text code). Expected: a clear error message, and the current setup/session is untouched. → Task 10 tests `rejects wrong type`, `rejects newer formatVersion`, `rejects corrupt JSON`, `rejects garbled code`.
4. **Browser storage unavailable or full** (file:// in some browsers, private mode, quota exceeded on large images). Expected: the app runs, autosave is off, a one-time notice. → Task 10 test `falls back to memory when indexedDB throws`; Task 11 notice.
5. **Broken image URL** (dead link, offline recipient). Expected: the generated placeholder avatar shows instead. → Task 11 test `portrait falls back to placeholder on image error`.

---

## File Structure

```
package.json, tsconfig.json, vite.config.ts, vite.single.config.ts, vitest.config.ts, index.html, .gitignore, README.md
.github/workflows/deploy.yml
public/icon.svg                          source for generated PWA icons
src/main.ts                              boot: open store, restore session, mount app
src/engine/
  rng.ts                                 serializable sfc32 RNG
  types.ts                               all engine types (Task 2)
  text.ts                                pronouns, name lists, template rendering
  catalog.ts                             items, zones, hazards
  names.ts                               random name list (~200 original first names)
  setup.ts                               Setup defaults/resize/randomize/validate
  game.ts                                newGame, advance, isOver (public engine API)
  effects.ts                             planEffects / applyEffects
  select.ts                              eligibility, bindings, weighted option choice
  phase.ts                               resolvePhase (unit building, event loop)
  modes.ts                               choose phase mode (opening/arena/feast/convergence), passive effects
  stats.ts                               getStats
  conditions.ts                          small predicate helpers used by templates
  events/index.ts                        ALL_TEMPLATES
  events/{opening,flavor,survival,items,injury,sponsor,feast,social,combat,deaths,final,arena}.ts
src/io/
  setupFile.ts, textCode.ts, recording.ts, persist.ts, exportFile.ts, errors.ts
src/session/
  session.ts                             Session type, screen sequence, proceed, aliveAt
src/ui/
  dom.ts, styles.css, app.ts, portrait.ts, images.ts
  setupScreen.ts, gameScreen.ts, fallenScreen.ts, tributesPanel.ts, victorScreen.ts, statsScreen.ts
tests/
  rng.test.ts, text.test.ts, setup.test.ts, effects.test.ts, phase.test.ts, modes.test.ts,
  content.test.ts, soak.test.ts, io.test.ts, persist.test.ts, session.test.ts, ui.test.ts
```

---

### Task 1: Project scaffold and serializable RNG

**Files:**
- Create: `package.json`, `tsconfig.json`, `vitest.config.ts`, `vite.config.ts` (minimal for now), `index.html` (placeholder `<div id="app">`), `src/main.ts` (placeholder), `.gitignore` (`node_modules`, `dist`, `dist-single`, `coverage`)
- Create: `src/engine/rng.ts`
- Test: `tests/rng.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface RngState { a: number; b: number; c: number; d: number }
  export interface Rng {
    state: RngState;              // live, JSON-safe; mutated by every call
    next(): number;               // [0, 1)
    int(min: number, max: number): number;   // inclusive both ends
    chance(p: number): boolean;
    pick<T>(items: readonly T[]): T;          // throws on empty
    shuffle<T>(items: T[]): T[];              // in place, returns same array
    weighted<T>(items: readonly T[], weight: (t: T) => number): T; // throws if all weights <= 0
  }
  export function createRng(seed: number): Rng;
  export function rngFromState(state: RngState): Rng;   // continues the exact sequence
  export function randomSeed(): number;                  // uses crypto.getRandomValues; for app use only
  ```

- [ ] **Step 1:** `git init`; create `package.json` (`"type": "module"`, `"private": true`, `"version": "0.1.0"`, scripts `dev`, `build` = `tsc --noEmit && vite build`, `build:single`, `preview`, `test` = `vitest run`), then `npm install -D typescript vite vitest happy-dom fake-indexeddb`. `tsconfig.json`: `strict`, `noUncheckedIndexedAccess`, `target ES2022`, `module ESNext`, `moduleResolution bundler`, `lib ["ES2022","DOM","DOM.Iterable"]`, `resolveJsonModule`, `include ["src","tests"]`. `vitest.config.ts`: default environment `node`; files in `tests/ui.test.ts` use `// @vitest-environment happy-dom`.

- [ ] **Step 2: Write the failing tests** in `tests/rng.test.ts`
  ```ts
  test('same seed gives same sequence', () => {
    const a = createRng(42), b = createRng(42);
    expect([...Array(5)].map(() => a.next())).toEqual([...Array(5)].map(() => b.next()));
  });
  test('state round-trips through JSON mid-sequence', () => {
    const a = createRng(7); a.next(); a.next();
    const b = rngFromState(JSON.parse(JSON.stringify(a.state)));
    expect([...Array(10)].map(() => b.next())).toEqual([...Array(10)].map(() => a.next()));
  });
  test('int is inclusive and in range', () => {
    const r = createRng(1); const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) { const v = r.int(1, 3); expect(v).toBeGreaterThanOrEqual(1); expect(v).toBeLessThanOrEqual(3); seen.add(v); }
    expect(seen).toEqual(new Set([1, 2, 3]));
  });
  test('weighted never picks zero-weight items', () => {
    const r = createRng(3);
    for (let i = 0; i < 500; i++) expect(r.weighted(['x', 'y'], t => (t === 'x' ? 0 : 1))).toBe('y');
  });
  test('pick throws on empty', () => expect(() => createRng(1).pick([])).toThrow());
  ```
- [ ] **Step 3:** Run `npx vitest run tests/rng.test.ts` → FAIL (module not found).
- [ ] **Step 4:** Implement `src/engine/rng.ts` using sfc32. Seed by running 15 warm-up rounds from `{a: seed, b: seed ^ 0x9e3779b9, c: seed ^ 0x85ebca6b, d: 1}`. Keep all four words as unsigned 32-bit numbers.
- [ ] **Step 5:** Run `npx vitest run tests/rng.test.ts` → PASS. Run `npx tsc --noEmit` → no errors.
- [ ] **Step 6:** Commit `chore: scaffold project; feat(engine): serializable sfc32 rng`.

---

### Task 2: Engine types, catalog, and text rendering

**Files:**
- Create: `src/engine/types.ts`, `src/engine/catalog.ts`, `src/engine/text.ts`
- Test: `tests/text.test.ts`

**Interfaces:**
- Produces `src/engine/types.ts`. Later tasks use these exact names:
  ```ts
  export type Gender = 'male' | 'female' | 'nonbinary';
  export type ImageRef = { kind: 'data'; dataUrl: string } | { kind: 'url'; url: string };
  export interface TributeSetup { name: string; gender: Gender; image: ImageRef | null }
  export interface Setup { districtCount: number; perDistrict: number; tributes: TributeSetup[][] } // [district-1][slot]

  export type TimeOfDay = 'morning' | 'afternoon' | 'night';
  export type PhaseMode = 'opening' | 'normal' | 'arena' | 'feast';
  export type ZoneId = 'cornucopia' | 'forest' | 'river' | 'hills' | 'caves' | 'meadow';
  export type WeaponId = 'knife' | 'spear' | 'bow' | 'axe' | 'trident' | 'slingshot';
  export type SupplyId = 'food' | 'water' | 'medicine' | 'rope' | 'sleepingBag' | 'matches';
  export type ItemId = WeaponId | SupplyId;
  export type Health = 'healthy' | 'injured' | 'critical';
  export type HazardId = 'wildfire' | 'flood' | 'fog' | 'mutts' | 'quake' | 'freeze' | 'convergence';

  export interface DeathInfo { day: number; time: TimeOfDay; cause: string; killerId: string | null; phaseIndex: number }
  export interface Tribute {
    id: string;                 // 't0', 't1', … in setup order
    name: string; gender: Gender; district: number; image: ImageRef | null;
    alive: boolean; death: DeathInfo | null;
    health: Health;
    hunger: number; thirst: number;   // phases since last ate / drank
    inventory: ItemId[];              // multiset
    zone: ZoneId;
    allianceId: string | null;
    grudges: string[];                // tribute ids
    kills: string[];                  // victim ids
  }
  export type AllianceEnd = 'split' | 'quarrel' | 'betrayal' | 'death' | 'final';
  export interface Alliance {
    id: string; members: string[]; everMembers: string[];
    formedDay: number; formedTime: TimeOfDay;
    ended: { day: number; time: TimeOfDay; reason: AllianceEnd } | null;
  }
  export interface EventRecord { templateId: string; text: string; participants: string[]; deaths: string[] }
  export interface PhaseRecord {
    day: number; time: TimeOfDay; mode: PhaseMode; hazard: HazardId | null;
    title: string;              // e.g. 'Day 2 · Afternoon', 'The Cornucopia', 'Arena Event: Wildfire', 'The Feast'
    intro: string | null;       // hazard/feast announcement text
    events: EventRecord[]; deaths: string[];
  }
  export interface GameState {         // RngState imported from './rng'
    version: 1;
    rng: RngState;
    day: number; time: TimeOfDay;          // the NEXT phase to resolve
    totalTributes: number;
    tributes: Tribute[]; alliances: Alliance[];
    log: PhaseRecord[];
    phasesSinceDeath: number;
    lastMode: PhaseMode | null; lastHazard: HazardId | null;
    feastHeld: boolean;
    convergenceBoost: number;              // >0 after a convergence; decays by 1 per phase
    nextAllianceSeq: number;
    over: boolean; victorId: string | null;
  }
  ```
- Produces `src/engine/catalog.ts`: `ZONES: Record<ZoneId, { name: string }>` (e.g. cornucopia → 'the Cornucopia', forest → 'the forest'), `ITEMS: Record<ItemId, { name: string; kind: 'weapon' | 'supply' }>`, `WEAPONS: WeaponId[]`, `SUPPLIES: SupplyId[]`, `HAZARDS: Record<HazardId, { name: string; intro: string; moveAllTo: ZoneId | null }>` (`convergence` moves everyone to `cornucopia`; `flood` to `hills`; others `null`).
- Produces `src/engine/text.ts`:
  ```ts
  export function nameList(names: string[]): string;   // 'A' | 'A and B' | 'A, B and C'
  export interface TextSubject { names: string[]; gender: Gender | null; firstWeapon: string | null } // gender null for groups
  export function render(template: string, subjects: Record<string, TextSubject>, vars: Record<string, string>): string; // throws Error on any unresolved placeholder
  export function capitalizeFirst(s: string): string;
  ```

**Placeholder grammar (pinned):**
| Placeholder | Meaning |
|---|---|
| `{X}` | names of subject X via `nameList` |
| `{X.they}` `{X.them}` `{X.their}` `{X.theirs}` `{X.themself}` | pronoun forms for X; capitalized key (`{X.They}`) capitalizes the result |
| `{X\|sing\|plur}` | verb agreeing with X's **pronoun**: plural if X is a group or nonbinary |
| `{X#sing\|plur}` | verb agreeing with X's **name**: plural only if X is a group |
| `{X.weapon}` | `firstWeapon` name; throws if null |
| `{varName}` | a key from `vars` (e.g. `{item}`, `{zone}`) |
The rendered sentence's first character is capitalized.

- [ ] **Step 1: Write the failing tests** in `tests/text.test.ts`
  ```ts
  const ava = { names: ['Ava'], gender: 'female' as const, firstWeapon: 'spear' };
  const sam = { names: ['Sam'], gender: 'nonbinary' as const, firstWeapon: null };
  const grp = { names: ['Ava', 'Kai', 'Mira'], gender: null, firstWeapon: null };
  test('name lists', () => {
    expect(nameList(['A'])).toBe('A'); expect(nameList(['A','B'])).toBe('A and B'); expect(nameList(['A','B','C'])).toBe('A, B and C');
  });
  test('pronouns per gender', () => {
    expect(render('{A} grabs {A.their} pack.', { A: ava }, {})).toBe('Ava grabs her pack.');
    expect(render('{A.They} {A|runs|run}.', { A: sam }, {})).toBe('They run.');
    expect(render('{A.They} {A|hides|hide} {A.themself}.', { A: { ...ava, gender: 'male' } }, {})).toBe('He hides himself.');
  });
  test('name agreement vs pronoun agreement', () => {
    expect(render('{A} {A#searches|search}.', { A: sam }, {})).toBe('Sam searches.');
    expect(render('{U} {U#search|search} the river; {U.they} {U|finds|find} fish.', { U: grp }, {}))
      .toBe('Ava, Kai and Mira search the river; they find fish.');
  });
  test('weapon and vars', () => {
    expect(render('{A} sharpens {A.their} {A.weapon} near {zone}.', { A: ava }, { zone: 'the river' })).toBe('Ava sharpens her spear near the river.');
  });
  test('unresolved placeholders throw', () => {
    expect(() => render('{B} waves.', { A: ava }, {})).toThrow();
    expect(() => render('{A.weapon}', { A: sam }, {})).toThrow();
    expect(() => render('{item}', { A: ava }, {})).toThrow();
  });
  ```
- [ ] **Step 2:** Run `npx vitest run tests/text.test.ts` → FAIL.
- [ ] **Step 3:** Implement `types.ts`, `catalog.ts`, `text.ts`. `render` uses one regex pass over `\{([^}]+)\}`.
- [ ] **Step 4:** Run tests → PASS; `npx tsc --noEmit` clean.
- [ ] **Step 5:** Commit `feat(engine): core types, catalog, text rendering`.

---

### Task 3: Setup model and new game

**Files:**
- Create: `src/engine/names.ts`, `src/engine/setup.ts`, `src/engine/game.ts` (only `newGame` for now)
- Test: `tests/setup.test.ts`

**Interfaces:**
- Consumes: `Rng`, `createRng`, `rngFromState` (Task 1); types (Task 2).
- Produces:
  ```ts
  // setup.ts
  export const LIMITS = { minDistricts: 1, maxDistricts: 24, minPer: 1, maxPer: 4, minTotal: 2 } as const;
  export function defaultSetup(): Setup;                                   // 12 × 2, names '', slot 0 male, slot 1 female, slots 2+ alternate, image null
  export function resizeSetup(s: Setup, districtCount: number, perDistrict: number): Setup; // keeps existing entries, pads with defaults; clamps to LIMITS
  export function randomizeTribute(t: TributeSetup, rng: Rng, taken: Set<string>): TributeSetup; // random unused name + random gender, keeps image
  export function randomizeSetup(s: Setup, rng: Rng): Setup;              // all names unique within the setup
  export function validateSetup(s: Setup): string[];                      // human-readable problems; [] if valid
  // names.ts
  export const NAMES: readonly string[];                                   // ≥ 200 original first names, unique
  // game.ts
  export function newGame(setup: Setup, seed: number): GameState;
  ```
- `newGame`: tributes `t0…tN-1` in district then slot order; blank (trimmed-empty) names filled from `NAMES` avoiding names already used; all start `zone: 'cornucopia'`, `health: 'healthy'`, `hunger: 0`, `thirst: 0`, empty inventory, no alliance; `day: 1`, `time: 'morning'`; throws if `validateSetup` returns problems.

- [ ] **Step 1: Write the failing tests** in `tests/setup.test.ts`: `defaultSetup is 12 × 2 with 24 tributes`; `resizeSetup keeps existing names and clamps (0 → 1 District, 30 → 24, per 9 → 4)`; `randomizeSetup produces unique names and valid genders`; `validateSetup rejects fewer than 2 tributes total` (1 × 1); `validateSetup rejects names over 40 characters`; `fills blank names and allows duplicates` (two tributes named 'Sam' stay 'Sam' with distinct ids; blank becomes a non-empty name not equal to any other); `newGame state survives JSON round-trip` (`expect(JSON.parse(JSON.stringify(g))).toEqual(g)`); `newGame is deterministic for a seed`.
- [ ] **Step 2:** Run `npx vitest run tests/setup.test.ts` → FAIL.
- [ ] **Step 3:** Implement `names.ts`, `setup.ts`, `newGame` in `game.ts`.
- [ ] **Step 4:** Run tests → PASS.
- [ ] **Step 5:** Commit `feat(engine): setup model and newGame`.

---

### Task 4: Event template model and effects

**Files:**
- Create: `src/engine/effects.ts`, `src/engine/conditions.ts`; add template types to `src/engine/types.ts`
- Test: `tests/effects.test.ts`

**Interfaces:**
- Produces (append to `types.ts`):
  ```ts
  export type RoleKey = 'A' | 'B' | 'C';
  export type UnitKey = 'U' | 'V';
  export type Ref = RoleKey | UnitKey;
  export type ItemChoice = ItemId | 'randomWeapon' | 'randomSupply' | 'anyWeapon' | 'anyItem';

  export type Effect =
    | { kind: 'kill'; who: Ref; by?: RoleKey; cause: string }       // cause e.g. 'Killed by {killer}' is rendered later; store plain text like 'speared', 'drowned'
    | { kind: 'injure'; who: Ref; steps?: 1 | 2 }                   // healthy→injured→critical; injuring critical is a no-op
    | { kind: 'heal'; who: Ref }                                    // → healthy
    | { kind: 'give'; who: RoleKey; item: ItemChoice }              // sets vars.item to the item name
    | { kind: 'take'; from: RoleKey; to: RoleKey | null; item: ItemChoice } // to null = item destroyed/lost; sets vars.item
    | { kind: 'consume'; who: RoleKey; item: SupplyId }             // food resets hunger, water resets thirst
    | { kind: 'eat'; who: Ref } | { kind: 'drink'; who: Ref }       // reset hunger / thirst without items
    | { kind: 'move'; who: UnitKey | 'UV'; to?: ZoneId }            // omitted → random zone different from current; sets vars.zone
    | { kind: 'ally'; a: UnitKey; b: UnitKey }                      // merge: result is one alliance (reuse an existing one if either side has it)
    | { kind: 'leave'; who: RoleKey; reason: AllianceEnd }          // reason used if the alliance drops below 2
    | { kind: 'disband'; who: UnitKey; reason: AllianceEnd }
    | { kind: 'grudge'; holder: Ref; against: RoleKey };

  export interface Ctx {
    state: GameState; mode: PhaseMode; time: TimeOfDay; hazard: HazardId | null;
    U: Tribute[]; V: Tribute[]; A?: Tribute; B?: Tribute; C?: Tribute;
    alive: number;               // living tributes at phase start
  }
  export interface EventTemplate {
    id: string;                  // '<category>.<kebab-name>', unique
    modes: PhaseMode[];
    times?: TimeOfDay[];         // omitted = any
    hazards?: HazardId[];        // required when modes includes 'arena'
    shape: 'unit' | 'meet';
    uSize?: [number, number];    // default [1, 1]
    vSize?: [number, number];    // meet only; default [1, 1]
    roles?: { key: RoleKey; from: UnitKey }[]; // default: unit → [{A,U}]; meet → [{A,U},{B,V}]
    when?: (c: Ctx) => boolean;
    weight: number | ((c: Ctx) => number);
    effects: Effect[];
    text: string;
    tags?: ('finalBreak' | 'betrayal' | 'formsAlliance' | 'sponsor' | 'revenge')[];
  }
  ```
- Produces `effects.ts`:
  ```ts
  export interface Binding { U: string[]; V: string[]; roles: Partial<Record<RoleKey, string>> }
  export interface Planned { effects: ResolvedEffect[]; vars: Record<string, string>; deaths: string[] }
  export type ResolvedEffect = /* Effect with refs resolved to tribute ids and item/zone choices fixed */;
  export function planEffects(state: GameState, t: EventTemplate, b: Binding, rng: Rng): Planned; // throws if 'take'/'consume'/'anyWeapon' finds no such item
  export function applyEffects(state: GameState, planned: Planned, phaseIndex: number): void;
  ```
- Produces `conditions.ts` (used by templates): `hasWeapon(t)`, `hasItem(t, id)`, `isHurt(t)` (not healthy), `isCritical(t)`, `isHungry(t)` (hunger ≥ 6), `isStarving(t)` (≥ 12), `isThirsty(t)` (thirst ≥ 4), `isParched(t)` (≥ 9), `sameDistrict(a, b)`, `holdsGrudge(a, b)`, `allianceSize(c: Ctx, k: UnitKey)`, `endgameFactor(c: Ctx)` = `1 - c.alive / c.state.totalTributes`.

**Kill rules (pinned):** set `alive=false`, `death = { day, time, cause, killerId, phaseIndex }`, push the victim to the killer's `kills`, add the killer to `grudges` of every other current member of the victim's alliance, remove the victim from the alliance; if the alliance drops below 2 members, set `ended` with reason `'death'` (unless already ended this event with another reason) and clear the remaining member's `allianceId`. A kill whose `by` is in the same alliance as the victim first ends that alliance with reason `'betrayal'`. Alliance size cap: `ally` that would exceed 6 members throws (templates must guard with `when`).

- [ ] **Step 1: Write the failing tests** in `tests/effects.test.ts` using a small helper `mkState(n)` built from `newGame` with n tributes: `kill records death, killer kills, and grudges for victim's allies`; `kill shrinking alliance to 1 ends it with reason death`; `betrayal kill ends alliance with reason betrayal`; `injure steps healthy→injured→critical and heal resets`; `give randomWeapon adds a weapon and sets vars.item`; `take moves the item and sets vars.item`; `take with no matching item throws`; `consume food resets hunger and removes one food`; `move U picks a different zone and sets vars.zone`; `ally merges two solos into a new alliance with both members`; `ally merges solo into existing alliance`; `ally over 6 members throws`; `leave drops member and ends alliance below 2`.
- [ ] **Step 2:** Run `npx vitest run tests/effects.test.ts` → FAIL.
- [ ] **Step 3:** Implement `effects.ts` and `conditions.ts`. `planEffects` resolves all random choices (items, zones) so that text renders against the plan and `applyEffects` makes no random choices.
- [ ] **Step 4:** Run tests → PASS.
- [ ] **Step 5:** Commit `feat(engine): event template model and effects`.

---

### Task 5: Option selection and normal phase resolution

**Files:**
- Create: `src/engine/select.ts`, `src/engine/phase.ts`
- Test: `tests/phase.test.ts` (uses small inline test templates, not real content)

**Interfaces:**
- Consumes: Task 4 (`planEffects`, `applyEffects`, `Binding`, `EventTemplate`, `Ctx`), `render` (Task 2).
- Produces:
  ```ts
  // select.ts
  export interface Option { template: EventTemplate; binding: Binding; weight: number }
  export function unitsOf(state: GameState): string[][];      // each living alliance's members (one unit) + each living solo tribute as [id]
  export function optionsFor(state: GameState, unit: string[], partners: string[][], env: PhaseEnv, templates: readonly EventTemplate[], rng: Rng): Option[];
  export interface PhaseEnv { mode: PhaseMode; time: TimeOfDay; hazard: HazardId | null; alive: number; finalAlliance: boolean; encounterBoost: number }
  // phase.ts
  export function resolvePhase(state: GameState, env: PhaseEnv, templates: readonly EventTemplate[], rng: Rng): PhaseRecord;
  ```

**Selection rules (pinned):**
1. A template is a candidate if `env.mode` ∈ `modes`, `env.time` ∈ `times` (if set), `env.hazard` ∈ `hazards` (if set), and unit sizes fit `uSize`/`vSize`. `meet` templates only pair with partner units **in the same zone** as the unit (all members of a unit share a zone).
2. For each candidate, enumerate role bindings (distinct tributes; `from` decides which unit each role is drawn from), keep those where `when(ctx)` is true, and keep **one** of them chosen at random as that template/partner's option.
3. Reject options whose planned deaths would leave **0** living tributes.
4. When `env.finalAlliance` is true and the unit is that alliance, only `finalBreak` templates are candidates.
5. Weight = template weight × modifiers: lethal options (any `kill`) × `(1 + 0.1·(day−1) + 0.25·phasesSinceDeath)` × (5 if `day ≥ 30`); `meet` options × `(1 + encounterBoost)`; `betrayal` × `(1 + 2·endgameFactor)`; `formsAlliance` × 3 if any A/B pair shares a district; `sponsor` × 3 if any participant is hurt, hungry or thirsty; `revenge` × 4.
6. `resolvePhase`: build units, shuffle; for each unit not yet used and still alive, gather unit options + meet options against other unused living units, pick by weight, plan effects, render text (subjects `U`, `V`, `A`, `B`, `C` from the binding; `firstWeapon` from current inventory), apply, append `EventRecord`, mark all involved units used. If living count reaches 1, stop the phase immediately.
7. If a unit has no options, throw `Error('No eligible event for unit …')` — content must make this impossible (tested in Task 9).

- [ ] **Step 1: Write the failing tests** in `tests/phase.test.ts`. First create `tests/fixtures/templates.ts` exporting `TEST_TEMPLATES`: a non-lethal unit fallback (`uSize [1,6]`) for every mode and every hazard, a lethal meet, an `ally` meet (guarded to size ≤ 6), and a `finalBreak` unit template. Tasks 5 and 6 reuse it. Tests: `every living tribute appears exactly once`; `dead tributes never appear`; `alliance members appear in the same event`; `meet only pairs units in the same zone`; `never kills the last tribute` (2 tributes, only the lethal meet + flavor available, run 200 seeds: always ≥ 1 alive); `phase stops when one remains`; `finalAlliance restricts to finalBreak templates`; `throws when a unit has no eligible option`.
- [ ] **Step 2:** Run `npx vitest run tests/phase.test.ts` → FAIL.
- [ ] **Step 3:** Implement `select.ts` and `phase.ts` per the rules above.
- [ ] **Step 4:** Run tests → PASS.
- [ ] **Step 5:** Commit `feat(engine): option selection and phase resolution`.

---

### Task 6: Game loop, special phases, passive effects, stats

**Files:**
- Create: `src/engine/modes.ts`, `src/engine/stats.ts`; extend `src/engine/game.ts`
- Test: `tests/modes.test.ts`

**Interfaces:**
- Consumes: `resolvePhase`, `PhaseEnv` (Task 5).
- Produces:
  ```ts
  // modes.ts
  export function choosePhaseEnv(state: GameState, rng: Rng): PhaseEnv & { title: string; intro: string | null };
  export function applyPassive(state: GameState, mode: PhaseMode, rng: Rng): void;
  // game.ts
  export function advance(state: GameState, templates?: readonly EventTemplate[]): PhaseRecord; // default ALL_TEMPLATES; mutates state; throws if over
  export function isOver(state: GameState): boolean;
  // stats.ts
  export interface Placement { id: string; place: number; kills: number; killerId: string | null; cause: string | null; day: number | null; time: TimeOfDay | null; daysSurvived: number }
  export interface AllianceSummary { id: string; members: string[]; formedDay: number; formedTime: TimeOfDay; ended: Alliance['ended'] }
  export interface GameStats { victorId: string; days: number; placements: Placement[]; alliances: AllianceSummary[] }
  export function getStats(state: GameState): GameStats; // throws if not over
  ```

**Mode rules (pinned), checked in this order:**
1. Day 1 morning → `opening`, title `'The Cornucopia'`.
2. Final alliance: every living tribute is in one alliance → `normal` with `finalAlliance: true`.
3. Convergence: `phasesSinceDeath ≥ 3`, or `day ≥ 30` → `arena`, hazard `convergence`; afterwards set `convergenceBoost = 3`.
4. Feast: not held, `time === 'morning'`, `day ≥ 2`, living ≤ `ceil(totalTributes / 3)`, living ≥ 3 → `feast`, title `'The Feast'`.
5. Arena: `day ≥ 2`, `lastMode !== 'arena'`, `rng.chance(0.12)` → `arena` with a random hazard other than `convergence`; title `'Arena Event: ' + HAZARDS[h].name`.
6. Otherwise `normal`, title `'Day N · Morning|Afternoon|Night'`.
Hazards with `moveAllTo` set every living tribute's zone before events. `encounterBoost = convergenceBoost`, which then decays by 1 per phase.

**Passive rules (pinned), after every non-opening phase:** each living tribute `hunger += 1`, `thirst += 1`; tributes in `river` reset `thirst = 0`; tributes with `thirst ≥ 4` holding `water` consume one and reset; with `hunger ≥ 6` holding `food` consume one and reset; `injured` tributes without `medicine` become `critical` with chance 0.1; `injured` or `critical` tributes holding `medicine` consume it and become `healthy` with chance 0.5. Passive effects never kill (deaths only come from events).

**advance:** choose env, resolve phase, push record to `log`, apply passive, update `phasesSinceDeath` (0 if any death), `lastMode`/`lastHazard`, `feastHeld`, advance `time` (morning→afternoon→night→next day morning), set `over`/`victorId` when one remains. Write `state.rng` back from the live Rng after each call.

**Stats:** victor place 1; others ordered by death `phaseIndex` descending, then by event order within the phase (later deaths place higher). `daysSurvived` = death day − 1 for the dead (a Day 1 death survived 0 days), final `day` for the victor. `days` = day of the final phase.

- [ ] **Step 1: Write the failing tests** in `tests/modes.test.ts`: `day 1 morning is opening`; `no two arena phases in a row` (scan 200 seeded games' logs; game content comes from inline test templates passed to `advance`); `convergence after 3 phases with no death moves everyone to the cornucopia`; `feast happens at most once and only when living ≤ ceil(total/3)`; `passive increments hunger and thirst and resets thirst at the river`; `passive never kills`; `advance throws once over`; `saved mid-game state resumes identically` (run game A to the end; run game B for 5 phases, JSON round-trip, continue; logs equal); `stats placements are complete, unique and victor is first`.
- [ ] **Step 2:** Run `npx vitest run tests/modes.test.ts` → FAIL.
- [ ] **Step 3:** Implement. `advance` builds its Rng with `rngFromState(state.rng)` on every call and writes `rng.state` back before returning. Tests pass `TEST_TEMPLATES` (Task 5 fixture) to `advance`.
- [ ] **Step 4:** Run `npx vitest run` → all PASS.
- [ ] **Step 5:** Commit `feat(engine): game loop, special phases, passive effects, stats`.

---

### Task 7: Event content, part 1 (opening, flavor, survival, items, injury, sponsor, feast)

**Files:**
- Create: `src/engine/events/{opening,flavor,survival,items,injury,sponsor,feast}.ts`, `src/engine/events/index.ts` (`export const ALL_TEMPLATES: readonly EventTemplate[]`)
- Test: `tests/content.test.ts`

**Interfaces:**
- Consumes: `EventTemplate`, `conditions.ts` helpers.
- Produces: `ALL_TEMPLATES` (Task 8 appends its categories here).

**Content requirements (minimums):**
| File | Count | Must include |
|---|---|---|
| opening | ≥ 18 | grab supplies and flee (give + move), flee empty-handed (move), ≥ 2 that stay at the Cornucopia, ≥ 5 lethal meets, ≥ 2 `formsAlliance` meets that move together, unit fallback |
| flavor | ≥ 25 | day and night variants; solo **and** group (`uSize [2,6]`) variants; no-effect "nothing happens" moments; ≥ 3 that `move` |
| survival | ≥ 18 | forage/fish/hunt (`eat`), find water (`drink`), build shelter, use `matches`/`sleepingBag` at night; group variants |
| items | ≥ 14 | find (`give`), craft a weapon, steal from a sleeping tribute (meet, `take`), lose an item (`take` to null) |
| injury | ≥ 12 | accidental injuries (unit), treat wound with `medicine` (`consume` + `heal`), ally tends wounds (group) |
| sponsor | ≥ 8 | tag `sponsor`; food, water, medicine, weapon gifts; group gift |
| feast | ≥ 8 | mode `feast`: go and win supplies, go and die (meet lethal), go and get hurt, stay away (unit fallback, solo and group) |

**Fallback rule:** for every mode (`opening`, `normal`, `feast`) × every time × unit size 1–6, at least one candidate template has no `when` and no `kill`. (Arena fallbacks come in Task 8.)

- [ ] **Step 1: Write the failing tests** in `tests/content.test.ts`:
  ```ts
  test('ids are unique and categorized', ...)        // /^[a-z]+\.[a-z0-9-]+$/ and no duplicates
  test('category minimums', ...)                       // counts per id prefix match the table
  test('static placeholder check', ...)                // every {X…} refers to U, V or a declared role; {item} only if a give/take effect exists; {zone} only if a move exists; {X.weapon} only if `when` is present
  test('fallback coverage for opening/normal/feast', ...)
  test('every template renders for all genders', ...)  // for each template, render with synthetic subjects: male, female, nonbinary and a 3-member group for U/V; vars item='rope', zone='the forest', firstWeapon='knife'; must not throw and must not contain '{'
  ```
- [ ] **Step 2:** Run `npx vitest run tests/content.test.ts` → FAIL.
- [ ] **Step 3:** Write the template files. Use `conditions.ts` helpers in `when`; guard every `take`/`consume`/`{X.weapon}` with the matching `has…` check.
- [ ] **Step 4:** Run tests → PASS.
- [ ] **Step 5:** Commit `feat(content): opening, flavor, survival, items, injury, sponsor, feast events`.

---

### Task 8: Event content, part 2 (social, combat, deaths, final, arena)

**Files:**
- Create: `src/engine/events/{social,combat,deaths,final,arena}.ts`; add them to `events/index.ts`
- Test: extend `tests/content.test.ts`

**Content requirements (minimums):**
| File | Count | Must include |
|---|---|---|
| social | ≥ 22 | form alliance solo+solo and solo+group (`formsAlliance`, guard size ≤ 6); amicable split (`disband` 'split' + `move`); quarrel (`leave` 'quarrel'); betrayal with kill (`betrayal`, `uSize [2,6]`, A kills B); betrayal by abandonment with theft; group bonding moments; mourning a fallen ally (`when` grudges non-empty) |
| combat | ≥ 22 | ambush solo/solo, group vs solo, group vs group; weapon kills using `{A.weapon}`; standoffs that end with no death; fights where the loser is injured; `revenge` kills (`when` A holds grudge against B); night ambushes |
| deaths | ≥ 12 | succumbs to wounds (`when` critical, unit, weight high), starvation (`isStarving`), dehydration (`isParched`), traps, falls, poisonous berries, drowning (river zone) |
| final | ≥ 4 | tag `finalBreak`, `uSize [2,6]`: tense parting (disband 'final' + move), a final betrayal kill, a mutual agreement to split |
| arena | ≥ 34 | for each hazard `wildfire, flood, fog, mutts, quake, freeze`: ≥ 5 templates (escape, injured, killed, helps someone/group, unit fallback solo and group); `convergence`: ≥ 4 non-lethal templates |

**Fallback rule (extended):** arena mode × every hazard × time × unit size 1–6 has a `when`-less, non-lethal candidate.

- [ ] **Step 1: Write the failing tests:** extend the minimums table and fallback test to the new categories; add `total templates ≥ 150`.
- [ ] **Step 2:** Run `npx vitest run tests/content.test.ts` → FAIL.
- [ ] **Step 3:** Write the template files.
- [ ] **Step 4:** Run `npx vitest run` → all PASS.
- [ ] **Step 5:** Commit `feat(content): social, combat, death, final, arena events`.

---

### Task 9: Soak tests and tuning

**Files:**
- Test: `tests/soak.test.ts`
- Modify (tuning only): template weights in `src/engine/events/*.ts`, constants in `src/engine/modes.ts` / `select.ts`

**Interfaces:**
- Consumes: `newGame`, `advance`, `getStats`, `ALL_TEMPLATES`, `randomizeSetup`, `resizeSetup`.

- [ ] **Step 1: Write the tests.** Run fixed seeds `1..N` over cast sizes 2 (1×2), 3 (3×1), 8 (4×2), 24 (12×2), 48 (12×4), with real content. Use `test.each`; give the file `{ timeout: 180_000 }`. Assert per game, checking state before and after every `advance`:
  - ends with exactly one living tribute = `victorId`, by day 40;
  - each record's participants are living at phase start, and each phase start living tribute appears exactly once (except the final phase, which may stop early);
  - members of each alliance at phase start appear in the same event;
  - no tribute appears after death;
  - no exceptions (the engine throws on missing items and unrendered text).
  
  Across all games: every template id in `ALL_TEMPLATES` fired at least once; for 24-tribute games, the median final day is between 4 and 12 and the average opening deaths are between 15% and 45% of the cast.
- [ ] **Step 2:** Run `npx vitest run tests/soak.test.ts`. Tune weights and constants until it passes. If a template never fires, fix its `when` or weight; don't delete it unless a category minimum still holds.
- [ ] **Step 3:** Read 3 full 24-tribute game logs (a scratch script that prints `log` text) and check continuity by eye: allies act together, items mentioned were obtained, the tone is right. Fix any text that reads wrong.
- [ ] **Step 4:** Run `npx vitest run` → all PASS.
- [ ] **Step 5:** Commit `test(engine): soak invariants; tune pacing`.

---

### Task 10: Files, text codes, persistence, and sessions

**Files:**
- Create: `src/io/errors.ts`, `src/io/setupFile.ts`, `src/io/textCode.ts`, `src/io/recording.ts`, `src/io/persist.ts`, `src/io/exportFile.ts`, `src/session/session.ts`
- Test: `tests/io.test.ts`, `tests/persist.test.ts`, `tests/session.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // errors.ts
  export class ImportError extends Error {}      // message is user-facing copy
  // setupFile.ts
  export function serializeSetup(s: Setup): string;           // { type:'hgs-setup', formatVersion:1, appVersion, setup }
  export function parseSetup(text: string): Setup;            // throws ImportError; validates shape, limits, genders, image refs
  // textCode.ts
  export function canEncodeAsCode(s: Setup): boolean;         // false if any image.kind === 'data'
  export async function encodeSetupCode(s: Setup): Promise<string>;  // 'HGS1:' + base64url(deflate-raw(JSON of setup)) via CompressionStream; throws if !canEncodeAsCode
  export async function decodeSetupCode(code: string): Promise<Setup>; // trims whitespace; throws ImportError
  // recording.ts
  export interface CastMember { id: string; name: string; gender: Gender; district: number; image: ImageRef | null }
  export interface Recording { type: 'hgs-recording'; formatVersion: 1; appVersion: string; createdAt: string; cast: CastMember[]; phases: PhaseRecord[]; stats: GameStats }
  export function makeRecording(state: GameState): Recording;  // throws if not over
  export function serializeRecording(r: Recording): string;
  export function parseRecording(text: string): Recording;     // throws ImportError
  // persist.ts
  export interface Store { available: boolean; get<T>(key: string): Promise<T | undefined>; set(key: string, value: unknown): Promise<boolean>; del(key: string): Promise<void> }
  export async function openStore(): Promise<Store>;          // IndexedDB db 'hgs', store 'kv'; any failure → in-memory Store with available=false; set() returning false on quota errors
  export const KEYS = { setup: 'setup', session: 'session' } as const;
  // exportFile.ts
  export function exportFile(filename: string, text: string, mime: string): void; // the single seam for a future native share sheet
  export function safeFileName(s: string): string;
  // session.ts
  export type Screen = { kind: 'phase'; index: number } | { kind: 'fallen'; day: number } | { kind: 'victor' } | { kind: 'stats' };
  export type Session =
    | { kind: 'live'; setup: Setup; game: GameState; cursor: number }
    | { kind: 'replay'; recording: Recording; cursor: number };
  export function screensOf(phases: PhaseRecord[], over: boolean): Screen[];
  export function sessionScreens(s: Session): Screen[];
  export function proceed(s: Session): Session;               // live: at the last screen and not over → advance(game) first; replay: cursor + 1; never past 'stats'
  export function skipToResults(s: Session): Session;          // replay only → cursor at 'victor'
  export function aliveAt(s: Session, screen: Screen): Set<string>; // living as of that screen (deaths in phases ≤ that screen)
  export function fallenOn(phases: PhaseRecord[], day: number): string[]; // death order
  export function castOf(s: Session): CastMember[];
  ```
- `screensOf`: one `phase` per record; after each `night` record, a `fallen` screen for that day; if `over` and the last record isn't a night, add `fallen` for that day; then `victor`, `stats`.
- Error copy (pinned): wrong `type` → "This file isn't a setup." / "This file isn't a recording."; newer `formatVersion` → "This file was made with a newer version of the simulator."; bad JSON → "This file couldn't be read."; bad code → "That setup code isn't valid."

- [ ] **Step 1: Write the failing tests.**
  - `io.test.ts`: `setup file round-trips`; `rejects wrong type` (recording text into `parseSetup` → ImportError with the pinned copy); `rejects newer formatVersion`; `rejects corrupt JSON`; `rejects out-of-limit counts`; `text code round-trips`; `canEncodeAsCode is false with data images`; `rejects garbled code`; `recording round-trips and equals makeRecording`.
  - `persist.test.ts` (use `fake-indexeddb/auto`): `set/get/del round-trip`; `falls back to memory when indexedDB throws` (stub `globalThis.indexedDB.open` to throw → `available === false`, get/set still work in memory).
  - `session.test.ts`: `screensOf inserts fallen after nights and ends with victor, stats`; `live proceed advances the game only at the end`; `replay of a recording yields the same screens and event text as the live session it came from`; `aliveAt excludes only deaths up to that screen`; `proceed never passes stats`; `live session survives JSON round-trip and continues identically`.
- [ ] **Step 2:** Run `npx vitest run tests/io.test.ts tests/persist.test.ts tests/session.test.ts` → FAIL.
- [ ] **Step 3:** Implement. Read `appVersion` via `import pkg from '../../package.json'` (`resolveJsonModule`).
- [ ] **Step 4:** Run `npx vitest run` → all PASS.
- [ ] **Step 5:** Commit `feat(io): setup/recording files, setup codes, persistence, sessions`.

---

### Task 11: UI shell and Setup screen

**Files:**
- Create: `src/ui/dom.ts`, `src/ui/styles.css`, `src/ui/app.ts`, `src/ui/portrait.ts`, `src/ui/images.ts`, `src/ui/setupScreen.ts`; replace `src/main.ts`, `index.html`
- Create: `.claude/launch.json` (config `dev`: `npm run dev -- --port 5173`, port 5173)
- Test: `tests/ui.test.ts` (`// @vitest-environment happy-dom`)

**Interfaces:**
- Consumes: Tasks 3, 10.
- Produces:
  ```ts
  // dom.ts
  export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props?: Record<string, unknown>, ...children: (Node | string | null | false)[]): HTMLElementTagNameMap[K];
  // portrait.ts
  export function placeholderAvatar(name: string, colorKey: string): string; // SVG data URL, initials on a color picked by hashing colorKey
  export function portrait(image: ImageRef | null, name: string, colorKey: string, opts?: { dead?: boolean; size?: 'sm' | 'md' | 'lg' }): HTMLElement; // <img> that swaps to placeholder on error
  // images.ts
  export async function fileToSquareJpeg(file: File, size?: number /*256*/, quality?: number /*0.8*/): Promise<string>; // throws ImportError('That image couldn't be loaded.')
  // app.ts
  export interface AppCtx { store: Store; storageNotice: boolean; show(screen: 'setup' | 'session'): void; session: Session | null; setup: Setup; saveSetup(): void; saveSession(): void }
  export function mountApp(root: HTMLElement, store: Store): Promise<void>;
  // setupScreen.ts
  export function renderSetupScreen(ctx: AppCtx): HTMLElement;
  ```
- Behavior:
  - On boot, `mountApp` loads `KEYS.setup` (else `defaultSetup()`) and `KEYS.session`. If a session exists, it shows a banner "Resume your Games?" [Resume] [Discard].
  - If `!store.available`, a one-time dismissible notice reads: "Autosave is off in this browser. Export your setup to keep it."
  - The Setup screen follows the spec §7.1 layout:
    - District/per-District selects (`resizeSetup`).
    - Per-tribute card: portrait, name input (`maxlength 40`), gender radio M/F/NB, Upload (`<input type=file accept="image/*">` → `fileToSquareJpeg`), "Image URL" (prompt-free inline input), Clear image, Randomize (per tribute).
    - Toolbar: Randomize all, Export (file), Copy code (disabled with tooltip "Setups with uploaded photos can only be shared as a file" when `!canEncodeAsCode`), Import (file picker or paste code into a dialog).
    - Start button (disabled with `validateSetup` messages shown when invalid).
    - Every change calls `saveSetup()`, debounced 300 ms.
  - Import errors show the `ImportError` message inline and leave the current setup untouched.
  - Start creates a `live` session with `newGame(setup, randomSeed())` and hands off to Task 12 (until Task 12 lands, Start may show a stub).

- [ ] **Step 1: Write the failing tests** in `tests/ui.test.ts`: `portrait falls back to placeholder on image error` (dispatch `error` on the `<img>` → `src` starts with `data:image/svg+xml`); `placeholderAvatar uses initials`; `setup screen renders 24 cards by default`; `changing districts to 3 renders 6 cards and keeps first names`; `Start is disabled for 1 × 1`; `import of a recording file into setup shows the error and keeps setup`.
- [ ] **Step 2:** Run `npx vitest run tests/ui.test.ts` → FAIL.
- [ ] **Step 3:** Implement. Styles: CSS custom properties, dark theme, single column under 640px, 2–4 column grid above; touch targets ≥ 44px; long names wrap (`overflow-wrap: anywhere`).
- [ ] **Step 4:** Run `npx vitest run` → PASS.
- [ ] **Step 5:** Verify in the browser. Start the `dev` preview, then check:
  - Randomize all;
  - upload a large photo (it is resized to 256 px);
  - a broken image URL shows the placeholder;
  - a 40-character unbroken name wraps;
  - export, then re-import;
  - copy code, then paste-import;
  - reload, and the setup is restored;
  - phone layout at 375px wide.
- [ ] **Step 6:** Commit `feat(ui): app shell and setup screen`.

---

### Task 12: Game, Fallen, Tributes, Victor, and Stats screens; replay and resume

**Files:**
- Create: `src/ui/gameScreen.ts`, `src/ui/fallenScreen.ts`, `src/ui/tributesPanel.ts`, `src/ui/victorScreen.ts`, `src/ui/statsScreen.ts`; modify `src/ui/app.ts`
- Test: extend `tests/ui.test.ts`

**Interfaces:**
- Consumes: `Session`, `sessionScreens`, `proceed`, `skipToResults`, `aliveAt`, `fallenOn`, `castOf`, `makeRecording`, `serializeRecording`, `parseRecording`, `exportFile`, `getStats`.
- Produces: `renderSessionScreen(ctx: AppCtx): HTMLElement` dispatching on the current `Screen`.
- Behavior (spec §7.2–7.3):
  - **Phase screen:** header `record.title` + "N remain" (from `aliveAt`), optional `intro` banner for arena/feast, event cards (participant portraits + text; cards with deaths get a marker and greyed victim portraits), footer [Tributes] [Proceed ▸]. Proceed is disabled while advancing (prevents double-advance).
  - **Fallen screen:** "Fallen Tributes · Day N", portraits + names + District of `fallenOn(day)`, then "N cannon shots sound in the distance." / "One cannon shot sounds in the distance." / "No cannons sound today."
  - **Tributes panel:** overlay grid grouped by District; dead greyed; no items/health shown.
  - **Victor screen:** large portrait, name, District, kills, days survived. Buttons: Export recording, Play again (same setup; live only), Back to setup, View stats.
  - **Stats screen:** placement table (place, portrait, name, District, kills, cause/killer, Day · time of death, days survived); alliances list (members, formed, how it ended).
  - **Replay mode:** a "Replay" badge in the header, plus a "Skip to results" button; the Import recording button lives on the Setup toolbar.
  - `saveSession()` after every `proceed`; clear the saved session on Back to setup.

- [ ] **Step 1: Write the failing tests:** `proceed button advances and renders the next screen`; `fallen screen copy for 0, 1, 3 deaths`; `tributes panel greys only tributes dead by the current screen`; `replay shows Replay badge and skip goes to victor`; `stats table lists every tribute once`.
- [ ] **Step 2:** Run `npx vitest run tests/ui.test.ts` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npx vitest run` → PASS.
- [ ] **Step 5:** Verify in the browser:
  - play a full 24-tribute Games to the stats screen;
  - reload mid-Games and Resume, landing on the same screen;
  - export the recording, import it, and step through: the text matches;
  - Skip to results;
  - Play again;
  - phone layout at 375px.
- [ ] **Step 6:** Commit `feat(ui): game, fallen, tributes, victor, stats screens; replay and resume`.

---

### Task 13: Builds and distribution

**Files:**
- Modify: `vite.config.ts`, `package.json`
- Create: `vite.single.config.ts`, `public/icon.svg`, `pwa-assets.config.ts`, `.github/workflows/deploy.yml`, `README.md`

**Interfaces:**
- Consumes: the full app.
- Produces: `npm run build` → `dist/` (hosted PWA); `npm run build:single` → `dist-single/hunger-games-simulator.html`.

- [ ] **Step 1:** `npm install -D vite-plugin-pwa @vite-pwa/assets-generator vite-plugin-singlefile`.
- [ ] **Step 2:** Configure the hosted build in `vite.config.ts`:
  - `base: './'`;
  - `VitePWA({ registerType: 'autoUpdate', manifest: { name: 'Hunger Games Simulator', short_name: 'HG Sim', display: 'standalone', background_color, theme_color matching styles.css }, pwaAssets: { config: true } })`;
  - `pwa-assets.config.ts` generates icons from `public/icon.svg` (an original simple mark, not franchise art).
- [ ] **Step 3:** Configure the single-file build in `vite.single.config.ts`:
  - `viteSingleFile()`, no PWA plugin, `build.outDir: 'dist-single'`;
  - `build:single` script = `tsc --noEmit && vite build --config vite.single.config.ts --mode single && node -e "import('node:fs').then(f=>f.renameSync('dist-single/index.html','dist-single/hunger-games-simulator.html'))"`;
  - the service-worker registration in `main.ts` (via `virtual:pwa-register`) runs only when `import.meta.env.MODE !== 'single'`; in the single build the virtual module must not be imported (use a dynamic import inside that guard).
- [ ] **Step 4:** Add `.github/workflows/deploy.yml`:
  - on push to `main`: checkout, setup-node (Node 26), `npm ci`, `npm test`, `npm run build`;
  - then `actions/configure-pages`, `actions/upload-pages-artifact` (path `dist`), `actions/deploy-pages`;
  - permissions `pages: write`, `id-token: write`.
- [ ] **Step 5:** Write `README.md` covering:
  - what the app is;
  - `npm install`, `npm run dev`, `npm test`, `npm run build`, `npm run build:single`;
  - **Publishing**: create a free GitHub account and repo, push, then Settings → Pages → Source: GitHub Actions;
  - how to share the single file;
  - a note that a store release would need an original app name.
- [ ] **Step 6:** Run `npm run build` and `npm run build:single` → both succeed. Then verify:
  - `npx vite preview` in the browser pane: the app loads, the manifest and service worker are registered, and it reloads offline;
  - open `dist-single/hunger-games-simulator.html` directly from disk (`file://`) in the browser pane: a full Games plays, and the storage notice appears if storage is blocked.
- [ ] **Step 7:** Run `npx vitest run` → all PASS. Commit `build: hosted PWA, single-file build, Pages workflow, README`.
