# Arenas and Simple/Advanced Setup: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add four arenas, each with its own terrain names, wording and hazards, plus a Simple/Advanced settings panel (pace, hazards, deadliness, alliances, Feast, Shrink). The settings must survive files, codes, saves and recordings.

**Architecture:** UI settings (`GameSettings`, on `Setup`) are resolved once, in `newGame`, into concrete `GameRules` on `GameState`. The engine reads only `state.rules`. A new `arenas.ts` holds each arena's data and the lookup helpers (zone names, hazard skins, per-arena template text and causes). Templates keep one set of rules and gain optional `arenas` / `arenaText` fields. A per-arena terrain-word lint makes sure every arena's wording fits.

**Tech Stack:** TypeScript (strict), Vite 8, Vitest 5 (happy-dom, fake-indexeddb). No UI framework.

**Spec:** `docs/specs/2026-12-01-arenas-and-setup-modes-design.md` (approved). Read it first; this plan argues from it.

## Global Constraints

- **Default = today.** With Simple + `wilds` + `standard`, the game makes exactly today's RNG calls in the same order: no arena roll, `rng.pick` over today's six hazards in `RANDOM_HAZARDS` order, `rng.chance(0.12)`, kill multiplier `1`, stall after `3` phases. The only allowed output difference is the new opening intro on `log[0]`.
- Zone IDs never change (`cornucopia`, `forest`, `river`, `hills`, `caves`, `meadow`). Arenas change display names only.
- The engine stays DOM-free and JSON-serialisable. All randomness goes through `Rng`.
- Old inputs keep loading: setup format 1, `HGS1:` codes, recording formats 1 and 2, `GameState.version` 1 saves, and the old setup saved on the device. All of them load as The Wilds / Standard.
- Invalid or unknown settings values fall back to defaults with no error.
- Brand is "The Reaping". Event text follows the placeholder and pronoun rules in `docs/HANDOFF.md` §5 (`{A} {A#verbs|verb}` form).
- Feature work stays on `feature/arenas`. Run `npm test` before each commit. Don't merge to `main` without the user's OK.
- Node: in Git Bash, `export PATH="/c/Program Files/nodejs:$PATH"`. For multi-line edits, use the Edit tool or a `.mjs` script in the scratchpad (HANDOFF §10).

## Review Focus

1. **A resumed Standard/Wilds save from v1.0.0 must continue identically.** Old `GameState` has no `rules`, and `upgradeState` must add Wilds/Standard rules without consuming RNG. Tested in Task 5 (`resumes a v1 save identically`).
2. **Every hazard disabled in Advanced, or frequency "Never":** the Games must still finish (Day-30 convergence) and no `rng.chance` call is made for hazards. Tested in Task 3 (`empty pool never rolls a hazard`) and Task 8 (extremes soak).
3. **Feast off and Shrink off together with Gentle:** the Games still end by Day 40 (soak invariant `day ≤ 40`). Tested in Task 8.
4. **A friend imports an `HGS2:` code with a Random arena:** settings come across, the arena stays `random`, and the friend's own roll happens at Begin. Tested in Task 5 (`random survives a code round trip`).
5. **A replay of a Frozen Wastes recording on a fresh device** shows the arena's zone names and hazard titles. Those come from `recording.arena`, not from device settings. Tested in Task 6 (`replay uses the recording's arena for zone tags`).

---

## File map

| File | Change |
|---|---|
| `src/engine/types.ts` | `ArenaId`, new `HazardId`s, new `TemplateTag`s, `GameSettings`, `GameRules`, `Setup.settings`, `GameState.version: 2` + `rules`, template fields `arenas` / `arenaText` |
| `src/engine/settings.ts` (new) | defaults, level tables, pace presets, effective settings, pace label, `resolveRules`, `defaultRules`, `coerceSettings` |
| `src/engine/arenas.ts` (new) | `ARENAS` data + helpers |
| `src/engine/catalog.ts` | six new `HAZARDS` entries |
| `src/engine/setup.ts` | `defaultSetup`/`resizeSetup` carry `settings` |
| `src/engine/game.ts` | `newGame` resolves rules |
| `src/engine/modes.ts`, `select.ts`, `effects.ts`, `turn.ts` | read `state.rules` + arena helpers |
| `src/engine/events/*.ts` | `arenaText`, new tags, new hazard and arena-only templates (new file `events/arenaOnly.ts`; new hazard events go in `arena.ts`) |
| `src/io/setupFile.ts`, `textCode.ts`, `recording.ts`, `legacy.ts` | formats and upgrades |
| `src/ui/app.ts` | upgrade the saved setup on load |
| `src/session/session.ts`, `src/ui/gameScreen.ts`, `statsScreen.ts`, `victorScreen.ts` | arena-aware names, arena line |
| `src/ui/arenaPanel.ts` (new), `setupScreen.ts`, `styles.css` | settings panel |
| `tests/settings.test.ts`, `tests/arenas.test.ts` (new); `content`, `io`, `legacy`, `modes`, `ui`, `session` tests; `tests/soakHelpers.ts`, `tests/soak-arenas.test.ts` (new); fixtures | tests |

---

### Task 1: Golden fixtures (before any engine change)

Captures today's behaviour so later tasks can prove the default is unchanged.

**Files:** Create `tests/fixtures/golden-wilds.json`, `tests/fixtures/v1-setup.json`, `tests/fixtures/v1-code.txt`, `scripts/make-golden.ts` (a vitest-run helper; delete it after this task, or keep it under `tests/` as a skipped test).

- [ ] **Step 1:** Generate the golden fixture with the current code. Build a setup with `randomizeSetup(resizeSetup(defaultSetup(), 12, 2), createRng(7))` and run `newGame(setup, 12345)` with `advance` until it's over. Save `{ setup, seed: 12345, log, tributes }` as JSON. Generate a second golden for `resizeSetup(defaultSetup(), 3, 1)` with seed `99` in the same file (`{ games: [...] }`).
- [ ] **Step 2:** Save `serializeSetup(setup)` as `v1-setup.json` and `await encodeSetupCode(setup)` as `v1-code.txt` (the setup without images).
- [ ] **Step 3:** Add `tests/golden.test.ts`. The test `default settings replay the golden games` replays each golden game and expects `log` to equal the fixture's log, ignoring `log[0].intro`, and `tributes` to be deep-equal. Run `npx vitest run tests/golden.test.ts`. Expected: PASS.
- [ ] **Step 4:** Commit `test: golden fixtures for today's default Games`.

### Task 2: Settings and rules

**Files:** Modify `src/engine/types.ts`, `src/engine/setup.ts`. Create `src/engine/settings.ts`, `tests/settings.test.ts`.

**Interfaces (Produces):**
```ts
// types.ts
export type ArenaId = 'wilds' | 'frozen' | 'volcanic' | 'city';
export type HazardId = 'wildfire' | 'flood' | 'fog' | 'mutts' | 'quake' | 'freeze'
  | 'blizzard' | 'avalanche' | 'eruption' | 'tsunami' | 'collapse' | 'surge' | 'convergence';
export type TemplateTag = /* existing */ | 'forage' | 'itemFind' | 'ambush' | 'exposure';
export type Pace = 'quick' | 'standard' | 'long';
export type HazardFrequency = 'never' | 'rare' | 'normal' | 'often' | 'chaos';
export type Deadliness = 'gentle' | 'normal' | 'brutal' | 'bloodbath';
export type AllianceRate = 'rare' | 'normal' | 'common';
export interface AdvancedSettings {
  hazardFrequency: HazardFrequency; deadliness: Deadliness; alliances: AllianceRate;
  feast: boolean; shrink: boolean; disabledHazards: Partial<Record<ArenaId, HazardId[]>>;
}
export interface GameSettings { mode: 'simple' | 'advanced'; arena: ArenaId | 'random'; pace: Pace; advanced: AdvancedSettings }
export interface Setup { districtCount: number; perDistrict: number; tributes: TributeSetup[][]; settings: GameSettings }
export interface GameRules {
  arena: ArenaId;
  hazards: { id: HazardId; weight: number }[];   // pool after disabling, in the arena's order
  hazardChance: number; killMultiplier: number; allianceMultiplier: number;
  stallPhases: number; feast: boolean; shrink: boolean;
}
// GameState: version: 2; rules: GameRules
```
```ts
// settings.ts
export const HAZARD_CHANCE: Record<HazardFrequency, number>;   // never 0, rare 0.06, normal 0.12, often 0.2, chaos 0.35
export const KILL_MULTIPLIER: Record<Deadliness, number>;      // gentle 0.6, normal 1, brutal 1.6, bloodbath 2.5
export const STALL_PHASES: Record<Deadliness, number>;         // gentle 5, normal 3, brutal 2, bloodbath 2
export const ALLIANCE_MULTIPLIER: Record<AllianceRate, number>;// rare 0.4, normal 1, common 2
export const PACES: Record<Pace, { hazardFrequency: HazardFrequency; deadliness: Deadliness }>;
  // quick {often, brutal}, standard {normal, normal}, long {rare, gentle}
export function defaultSettings(): GameSettings;   // simple, wilds, standard, advanced = standard preset + feast/shrink true + {}
export function effectiveSettings(s: GameSettings): AdvancedSettings; // simple → pace preset, alliances normal, feast/shrink true, no disabled
export function paceLabel(s: GameSettings): Pace | 'custom';          // compares advanced frequency+deadliness to PACES
export function applyPace(s: GameSettings, pace: Pace): GameSettings; // sets pace and resets advanced frequency+deadliness
export function rulesFor(arena: ArenaId, eff: AdvancedSettings): GameRules;
export function resolveRules(s: GameSettings, rng: Rng): GameRules;   // rolls rng.pick(ARENA_IDS) ONLY when arena === 'random'
export function defaultRules(): GameRules;                            // rulesFor('wilds', effectiveSettings(defaultSettings()))
export function coerceSettings(v: unknown): GameSettings;             // field-by-field fallback to defaults; drops unknown hazard ids
```
`rulesFor` needs the arena pools from Task 3. In this task, read pools through an `ARENAS` import, and create `arenas.ts` with the four `ArenaDef`s holding only `id`, `name` and `hazards` (Task 3 fills in the rest). `ARENA_IDS: ArenaId[] = ['wilds','frozen','volcanic','city']`.

Pools (order matters for `wilds`):
- wilds: wildfire, flood, fog, mutts, quake, freeze, all weight 1
- frozen: blizzard 1.5, avalanche 1, freeze 1.5, mutts 1, fog 1
- volcanic: eruption 1.5, tsunami 1, quake 1.5, wildfire 1.5, fog 1, mutts 1
- city: collapse 1.5, surge 1, mutts 1, fog 1, wildfire 1

- [ ] **Step 1: Write failing tests** in `tests/settings.test.ts`:
  - `defaultRules matches today`: `arena 'wilds'`, hazard ids equal `RANDOM_HAZARDS`, `hazardChance 0.12`, `killMultiplier 1`, `allianceMultiplier 1`, `stallPhases 3`, `feast true`, `shrink true`.
  - `simple ignores advanced values`: with mode simple and advanced `{ bloodbath, chaos, feast false }`, `effectiveSettings` equals the standard preset.
  - `paceLabel reads custom`: advanced with deadliness brutal and frequency normal gives `'custom'`; `applyPace(s,'quick')` gives `paceLabel 'quick'`.
  - `disabled hazards are per arena`: disabling `blizzard` for frozen leaves `rulesFor('city', …)` unchanged and removes it from `rulesFor('frozen', …).hazards`.
  - `resolveRules rolls only for random`: compare `rng.state` before and after for `wilds` (unchanged) and `random` (changed, with arena in `ARENA_IDS`).
  - `coerceSettings falls back`: `coerceSettings({ arena: 'mars', pace: 'quick', advanced: { deadliness: 7, disabledHazards: { frozen: ['blizzard','nope'] } } })` gives arena `wilds`, pace `quick`, deadliness `normal`, `disabledHazards.frozen` `['blizzard']`. `coerceSettings(undefined)` equals `defaultSettings()`.
  - `resizeSetup keeps settings`: settings carry across a resize. `defaultSetup().settings` equals `defaultSettings()`.
- [ ] **Step 2:** Run `npx vitest run tests/settings.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3:** Implement the types, `settings.ts`, the minimal `arenas.ts`, and `setup.ts` (`resizeSetup` copies `s.settings ?? defaultSettings()`). Fix compile errors where tests or app code build `Setup` literals by adding `settings: defaultSettings()`.
- [ ] **Step 4:** Run `npm test`. Expected: all pass (including golden).
- [ ] **Step 5:** Commit `feat(engine): game settings and resolved rules`.

### Task 3: Arena data and engine wiring

**Files:** Modify `src/engine/arenas.ts`, `catalog.ts`, `game.ts`, `modes.ts`, `select.ts`, `effects.ts`, `turn.ts`, `types.ts` (template fields). Tests: `tests/arenas.test.ts`, `tests/modes.test.ts`.

**Interfaces (Produces):**
```ts
// types.ts, EventTemplate gains:
arenas?: ArenaId[];                                   // arena-only; absent = every arena
arenaText?: Partial<Record<ArenaId, string | null>>;  // null = switched off in that arena
// arenas.ts
export interface ArenaDef {
  id: ArenaId; name: string; blurb: string;           // blurb: one line for the setup screen
  zones: Record<ZoneId, string>;                      // spec §4 table, e.g. frozen.river = 'the frozen lake'
  hazards: { id: HazardId; weight: number }[];
  skins: Partial<Record<HazardId, { name: string; intro: string }>>;
  openingIntro: string; feastIntro: string; convergenceIntro: string;
  causes: Record<string, string>;                     // default kill cause → this arena's cause
  tagWeights: Partial<Record<TemplateTag, number>>;
  forbidden: RegExp | null;                           // terrain-word lint; null for wilds
}
export const ARENAS: Record<ArenaId, ArenaDef>; export const ARENA_IDS: ArenaId[];
export function zoneName(arena: ArenaId, z: ZoneId): string;
export function hazardName(arena: ArenaId, h: HazardId): string;   // skin name ?? HAZARDS[h].name
export function hazardIntro(arena: ArenaId, h: HazardId): string;  // convergence → convergenceIntro
export function availableIn(t: EventTemplate, arena: ArenaId): boolean; // arenas filter + arenaText !== null
export function templateText(t: EventTemplate, arena: ArenaId): string; // arenaText[arena] ?? t.text
export function causeFor(arena: ArenaId, cause: string): string;
```
- `catalog.ts`: add `HAZARDS` entries. Names: Blizzard, Avalanche, Eruption, Tsunami, Building Collapse, Storm Surge. `moveAllTo`: eruption → `meadow`, tsunami → `hills`, surge → `hills`, others `null`. Write one-sentence intros in the existing style.
- Wilds: zones from today's `ZONES`, `feastIntro = FEAST_INTRO`, `convergenceIntro = HAZARDS.convergence.intro`, a new `openingIntro`, `causes {}`, `tagWeights {}`, `forbidden null`.
- Other arenas: fill in names, zones, skins (frozen: mutts → White Wolves, fog → Whiteout; volcanic: fog → Ash Cloud; city: mutts → Rat Swarms, fog → Toxic Smog), intros, and `tagWeights` (frozen `{ forage: 0.5, exposure: 2 }`, volcanic `{ exposure: 1.5 }`, city `{ itemFind: 1.5, ambush: 1.5 }`). `causes` stay `{}` until the content tasks.
- `forbidden` patterns (case-insensitive, whole words):
  - frozen: `trees?|forest|river|stream|meadow|hills?|grass|moss|nuts|berries|jungle|lava|beach|rooftops?|streets?`
  - volcanic: `snow|ice|icy|frozen|river|stream|meadow|hills|forest|streets?|rooftops?`
  - city: `forest|river|stream|meadow|hills?|caves?|snow|jungle|lava|beach`

Wiring:
- `game.ts newGame`: after names are picked, `rules: resolveRules(setup.settings, rng)`, `version: 2`. If `setup.settings` is missing, use `defaultSettings()`.
- `modes.ts`: random hazard when `day ≥ 2 && lastMode !== 'arena' && rules.hazards.length > 0 && rules.hazardChance > 0 && rng.chance(rules.hazardChance)`. Pick with `rng.pick(ids)` when all weights are equal, otherwise `rng.weighted`. The stall trigger becomes `rules.shrink && phasesSinceDeath >= rules.stallPhases`; `day >= CONVERGENCE_DAY` stays unconditional. The Feast also needs `rules.feast`. Titles and intros come from `hazardName`/`hazardIntro`/`feastIntro`. The opening intro is `openingIntro`. Remove `ARENA_CHANCE` and `RANDOM_HAZARDS` uses; keep `RANDOM_HAZARDS` exported for tests.
- `select.ts`: `optionsFor` skips templates where `!availableIn(t, state.rules.arena)`. `modifiedWeight` multiplies kill templates by `rules.killMultiplier` (after the ramp) and `formsAlliance` by `rules.allianceMultiplier`, then by the product of `tagWeights` over the template's tags.
- `effects.ts`: the `move` var uses `zoneName(state.rules.arena, to)`. Kill `cause` goes through `causeFor`.
- `turn.ts`: `leadId`, `pronounFor` and `render` use `templateText(o.template, state.rules.arena)`.

- [ ] **Step 1: Write failing tests:**
  - `arenas.test.ts`:
    - `every arena names all six zones, cornucopia stays 'the Cornucopia'`;
    - `wilds pool order equals RANDOM_HAZARDS`;
    - `pools never contain the spec's excluded hazards` (frozen: no wildfire/flood/quake; volcanic: no freeze/flood; city: no freeze/flood/quake);
    - `availableIn honours arenas and null text`;
    - `templateText falls back to text`;
    - `hazardName uses skins` (`hazardName('frozen','mutts') === 'White Wolves'`).
  - `modes.test.ts`:
    - `empty pool never rolls a hazard`: rules with `hazards: []`, 200 phases, and a spy `Rng` records no `chance` calls from hazard selection, and there is no `arena` mode except convergence;
    - `feast off skips the Feast`;
    - `shrink off still converges from Day 30`;
    - `frozen titles use skin names`.
- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. Expected: all pass, and the golden test still passes (Wilds output unchanged except the opening intro).
- [ ] **Step 5:** Commit `feat(engine): arenas drive hazards, names and rules`.

### Tasks 4a–4c: Arena content (Frozen Wastes, Volcanic Island, Flooded City)

These are three tasks with the same shape, one per arena, in order frozen → volcanic → city. Each ends green and committed.

**Files:** `src/engine/arenas.ts` (`causes`, intros), `src/engine/events/*.ts` (`arenaText`, tags), `src/engine/events/arena.ts` (new hazard templates), `src/engine/events/arenaOnly.ts` (new, exported in `events/index.ts`), `tests/content.test.ts`.

**Content tests (written in 4a; later tasks extend `CONTENT_ARENAS`):** at the top of `content.test.ts`, `const CONTENT_ARENAS: ArenaId[] = ['wilds', 'frozen']`. Task 4b adds `volcanic`, and Task 4c adds `city` and replaces the constant with `ARENA_IDS`.
- `terrain lint per arena`: for each arena with `forbidden`, check every template where `availableIn` holds, skipping arena-mode templates whose `hazards` are all outside that arena's pool (convergence templates are always checked): `templateText`, every kill cause through `causeFor`, the skin names and intros of the arena's hazards, and the three intros. None may match `forbidden`. The failure lists template ids.
- `every pool hazard has ≥5 templates and a fallback per unit size in each arena`: generalise the existing hazard tests over `CONTENT_ARENAS` × that arena's pool, using `availableIn`.
- `fallback coverage` (existing test): run it once per arena in `CONTENT_ARENAS`.
- `arenaText obeys the same rules as text`: run the static placeholder check, the render-for-all-genders test and the `{A} {A#verbs|verb}` agreement test over every `arenaText` string too.
- `arena-only templates name valid arenas`.

**Steps for each arena:**
- [ ] **Step 1:** Add the arena to `CONTENT_ARENAS`. Run `npx vitest run tests/content.test.ts`. Expected: FAIL. The lint lists the offending template ids, and the hazard tests list the new hazards.
- [ ] **Step 2:** Write the arena's content until the tests pass:
  - For every template the lint flags, add an `arenaText[arena]` that keeps the same action, roles and effects in the arena's terrain, or `null` where the action makes no sense there.
  - Kill causes that mention terrain get `causes` entries.
  - The two new hazards get at least 5 templates each, following `arena.ts` patterns: lethal and non-lethal, unit-size fallbacks, `followUp`-safe.
  - Re-skinned hazards get `arenaText` where their text names the original beast or fog.
  - Add 3–6 arena-only templates in `arenaOnly.ts`, including the spec's signature moment (frozen: falling through lake ice; volcanic: a vent burns someone; city: a floor collapses).
  - Tag existing templates `forage`, `itemFind`, `ambush` or `exposure` where they fit. Tags apply in every arena; the weights are per arena.
  - The water zone must read as drinkable.
- [ ] **Step 3:** Run `npm test`. Expected: all pass, golden included. Wilds is unaffected because its `arenaText` entries and arena-only templates don't apply.
- [ ] **Step 4:** Commit `feat(content): <Arena name> wording, hazards and signature events`.

### Task 5: Formats and upgrades

**Files:** `src/io/setupFile.ts`, `textCode.ts`, `recording.ts`, `legacy.ts`, `src/ui/app.ts`. Tests: `tests/io.test.ts`, `tests/legacy.test.ts`.

**Interfaces (Produces):**
```ts
// setupFile.ts: SETUP_FORMAT = 2; parseSetup accepts 1..2; coerceSetup reads settings via coerceSettings(v.settings)
// textCode.ts: encode with 'HGS2:'; decode accepts 'HGS1:' and 'HGS2:' (same payload shape; missing settings → defaults)
// recording.ts: RECORDING_FORMAT = 3; Recording gains arena: ArenaId; rules: GameRules
//   formatVersion 1|2 import → arena 'wilds', rules defaultRules(); v3 with an invalid arena → ImportError(MESSAGES.invalidRecording)
//   the hazard validator accepts every key of HAZARDS
// legacy.ts:
export function upgradeState(g: GameState): GameState;  // also: version 1 → 2, rules ??= defaultRules()
export function upgradeSetup(raw: unknown): Setup | null; // keeps the cast, settings = coerceSettings(raw.settings)
// upgradeSession: live sessions upgrade both setup and game
```
- [ ] **Step 1: Write failing tests:**
  - `v1 setup file loads with default settings` (fixture `v1-setup.json`);
  - `v1 code loads with default settings` (`v1-code.txt`);
  - `setup v2 round trip keeps every setting` (advanced, frozen, disabled blizzard, feast off);
  - `random survives a code round trip` (`settings.arena === 'random'` after encode/decode);
  - `HGS2 code starts with HGS2:`;
  - `recording v3 round trip keeps arena`;
  - `v1 and v2 recordings import as wilds`;
  - `v3 recording with arena 'mars' is rejected`;
  - `upgradeSetup fills settings for an old saved setup`;
  - `resumes a v1 save identically`: build a v1-shaped state by running the golden setup for 5 phases with the current code, deleting `rules` and setting `version: 1`. Upgrade it, advance to the end, and compare with the golden log.
- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3:** Implement. In `app.ts`, route `store.get(KEYS.setup)` through `upgradeSetup` (if null, use the default setup).
- [ ] **Step 4:** Run `npm test`. Expected: pass.
- [ ] **Step 5:** Commit `feat(io): setup format 2, HGS2 codes, recording format 3`.

### Task 6: Arena-aware screens

**Files:** `src/session/session.ts`, `src/ui/gameScreen.ts`, `statsScreen.ts`, `victorScreen.ts`. Tests: `tests/session.test.ts`, `tests/ui.test.ts`.

**Interfaces:** `export function arenaOf(s: Session): ArenaId` in `session.ts` (live → `game.rules.arena`, replay → `recording.arena`). Screens use `zoneName(arenaOf(session), zone)` for section tags. The Stats and Victor screens show a muted line `Arena: <ARENAS[a].name>`.

- [ ] **Step 1: Failing tests:**
  - `replay uses the recording's arena for zone tags`: a frozen recording renders the section tag "the frozen lake" for zone `river`;
  - `stats screen names the arena`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Run `npm test`. Expected: pass.
- [ ] **Step 6:** Commit `feat(ui): screens show the arena's names`.

### Task 7: Setup screen arena panel

**Files:** Create `src/ui/arenaPanel.ts`. Modify `setupScreen.ts` and `styles.css`. Test: `tests/ui.test.ts`.

**Interfaces:**
- `export function renderArenaPanel(ctx: AppCtx): HTMLElement`, inserted into the setup screen after the District controls panel.
- All changes go through `ctx.setup = { ...ctx.setup, settings: … }; ctx.rerender()`, so the existing debounced save persists them.

**Layout and copy** (spec §5 sketch):
- a panel heading "Arena" with a `segmented` Simple | Advanced toggle;
- arena choice buttons: the four `ARENAS[a].name` plus "Random", with the chosen arena's `blurb` under them;
- "Pace" segmented Quick | Standard | Long. When `paceLabel` is `custom`, no pace button is pressed and a small "Custom" label shows.
- Advanced only:
  - "Hazards here" checkboxes for the chosen arena's pool, using `hazardName` (hidden when Random, with a muted note "Hazards depend on the arena rolled.");
  - segmented rows for Hazard frequency, Deadliness and Alliances, with labels exactly as in spec §5;
  - checkboxes "The Feast" and "The Arena Shrinks", with a muted hint under the latter: "Even when off, it still happens from Day 30."
- Use the existing `h()`, `segmented`, `field` and `panel` patterns. Phone-first, no new colours.

- [ ] **Step 1: Failing tests:**
  - `simple hides advanced controls`;
  - `advanced shows hazards for the chosen arena` (frozen lists Blizzard, Avalanche, Deep Freeze, White Wolves, Whiteout);
  - `random hides hazard checkboxes`;
  - `pace shows custom after a deadliness change`;
  - `choosing a pace resets frequency and deadliness`;
  - `unchecking a hazard stores it per arena`;
  - `settings persist through the setup save` (existing persist pattern).
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Check it by eye: start the `hgs-dev` preview, open the setup screen at mobile width, switch modes and arenas, take a screenshot, and check that it looks right in the dark theme.
- [ ] **Step 6:** Run `npm test`, then commit `feat(ui): Simple/Advanced arena panel`.

### Task 8: Soak across arenas and paces; tune

**Files:** Create `tests/soakHelpers.ts` (move `playChecked`, its invariants and `lintPhase` here, parameterised by `settings: GameSettings`; `soak.test.ts` imports them unchanged in behaviour). Create `tests/soak-arenas.test.ts`. Modify `src/engine/settings.ts` (tuning values only).

**Interfaces:** `playChecked(districts: number, per: number, seed: number, settings?: GameSettings): GameState`; `lintPhase` also checks `ARENAS[arena].forbidden` against every action text and phase intro.

- [ ] **Step 1: Tests in `soak-arenas.test.ts`:**
  - **For each arena × pace:** 200 Games of 24 tributes (12×2), plus 100 each of 2-tribute and 3-tribute casts. Every invariant and the lint hold.
  - **Pacing bands, 24 tributes:**
    - Standard: median final day 6–9 and opening deaths 20–35%, in every arena;
    - Quick: median 4–6;
    - Long: median 10–14;
    - opening deaths 10–50% for Quick and Long.
  - **Extremes:** 100 Games each of `{bloodbath, chaos}` and `{gentle, never, feast false, shrink false}` in every arena finish by Day 40.
  - **Every arena-only and new-hazard template fires at least once** across this file.
- [ ] **Step 2:** Run `npx vitest run tests/soak-arenas.test.ts`. Expected: probably FAIL on the Quick/Long bands.
- [ ] **Step 3:** Tune only non-default values in `settings.ts` (`KILL_MULTIPLIER` gentle/brutal/bloodbath, `HAZARD_CHANCE` rare/often/chaos, `STALL_PHASES` gentle/brutal/bloodbath) and `tagWeights` until every band holds. `normal` values must stay `1`, `0.12` and `3`. Record the final values and medians in the ledger.
- [ ] **Step 4:** Run `npm test`. Expected: all pass. The whole suite must stay under about 60 s; trim the game counts if needed.
- [ ] **Step 5:** Commit `test: soak every arena and pace; tune pace levels`.

### Task 9: Docs and final checks

**Files:** `README.md` (arenas and setup modes), `docs/HANDOFF.md` (Project 2 done, new formats, new gotchas).

- [ ] **Step 1:** Update the docs.
- [ ] **Step 2:** Run `npm test`, `npm run build` and `npm run build:single`. Expected: all succeed.
- [ ] **Step 3:** Play one Games per arena in the preview, Random included, to check the opening intro announces the arena and the hazard titles use skin names.
- [ ] **Step 4:** Commit `docs: arenas and setup modes`. Then do the whole-branch review and fix pass (per the Native process). Merge to `main` only with the user's OK.
