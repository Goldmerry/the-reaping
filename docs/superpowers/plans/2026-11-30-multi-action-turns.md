# Multi-Action Turns & Presentation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn each phase into headed sections (one per tribute/alliance, shared sections for encounters) made of 1–3 chained actions, revealed one step per tap with an autoplay toggle and small animations.

**Architecture:** The engine's phase loop becomes a sequence of *turns* (`src/engine/turn.ts`): each unit takes up to 3 actions chosen with the existing option machinery, and encounters become approach → clash → aftermath sections. `PhaseRecord.events` is replaced by `sections`. A legacy converter upgrades v1 recordings and old saved sessions. Sessions gain a reveal `step` inside phase screens. The UI renders sections progressively, and an autoplay controller drives `proceed` on a timer.

**Tech Stack:** Existing: TypeScript, Vite, Vitest (+ happy-dom, fake-indexeddb). No new dependencies.

**Spec:** `docs/specs/2026-11-30-multi-action-turns-design.md` (approved), building on `docs/specs/2026-11-30-simulator-design.md`. Read both.

## Global Constraints

- All rules of the original plan still hold: the engine stays pure and JSON-serializable, all randomness goes through `Rng`, and text is original, present tense and PG-13.
- `CLAUDE.md` workflow: run `npm test` before every commit, commit to `main`, then `git push origin main`. Never force-push.
- Turn lengths:
  - Normal phases: 1/2/3 counted actions, weighted 0.30/0.45/0.25.
  - Opening and Feast: exactly 1.
  - Arena hazard: 1, plus a `followUp` action with chance 0.5 if not in an encounter.
  - An encounter counts as 1 and ends both units' turns.
  - Any action that changes alliances (`ally`/`leave`/`disband` effect, or the `betrayal` tag) ends the turn.
- Encounter steps:
  - Approach (chance 0.6) happens in normal phases only.
  - The clash always happens.
  - Aftermath (chance 0.5) happens in normal phases only.
  - Opening, Feast and hazard encounters are clash-only.
- Recording `formatVersion` is 2. Setup files stay at 1. Parsers accept recording v1 (converted) and v2. A newer version is rejected with the existing message.
- Autoplay speeds per step: Slow 2400 ms, Normal 1500 ms, Fast 700 ms. Fallen screens are held for 2 steps' worth before autoplay moves on.
- Pacing target for 24 tributes: median final day 6–9; average opening deaths 20–35%.
- Content minimums:
  - `approach`: at least 20 templates.
  - `aftermath`: at least 20 templates.
  - `followUp`-tagged: at least 15 templates.
- Animations never start from opacity 0, and `prefers-reduced-motion` disables them.

## Review Focus

1. **Encounter where the initiator dies in the clash** (e.g. `combat.turned-tables`). Expected: the section still renders; any aftermath reads correctly (never has the dead act); the "remain" counter drops on that step. → Task 3 test `aftermath never has a dead tribute act`.
2. **The Games end mid-turn or mid-phase** (the last kill happens in an encounter's clash). Expected: no further actions or sections; the next screen after the phase is Fallen → Victor. → Task 3 test `phase stops right after the last kill`.
3. **Resuming a session saved by the previous version** (log has `events`, no `sections`; no `step`). Expected: it converts and resumes at step 0 of the saved screen without crashing. → Task 6 test `old saved session converts and resumes`.
4. **Autoplay while the Tributes panel opens, the user leaves to Setup, or the user taps Continue.** Expected: exactly one advance per tick, no double-advance, and no timer left running after leaving the session screen. → Task 8 tests `autoplay pauses while the roster is open` and `leaving the session stops autoplay`.
5. **Very large casts (48+ tributes) and tap fatigue.** Expected: each section is one step, Skip shows the whole phase, and a phase resolves in well under 50 ms. → Task 5 soak includes 12×4, plus a timing assertion.

---

## File Structure

```
src/engine/types.ts        MODIFY: ActionRecord, SectionRecord; PhaseRecord.sections; EventTemplate.role; 'followUp' tag; ClashInfo; Ctx.clash
src/engine/text.ts         MODIFY: render(..., opts?: { pronounSubject?: string })
src/engine/select.ts       MODIFY: optionsFor(..., filter?) ; PhaseEnv.clash ; makeCtx copies clash
src/engine/turn.ts         NEW: playTurn, playEncounter, turnLength
src/engine/phase.ts        MODIFY: resolvePhase builds sections via turns
src/engine/events/approach.ts, aftermath.ts, followup.ts   NEW content
src/engine/events/index.ts MODIFY
src/io/legacy.ts           NEW: upgradePhase(v1 → v2), upgradeSession
src/io/setupFile.ts        MODIFY: readEnvelope(text, type, wrongType, maxVersion)
src/io/recording.ts        MODIFY: v2 validation, v1 conversion, RECORDING_FORMAT = 2
src/session/session.ts     MODIFY: Session.step, stepsIn, revealed, proceed/skipPhase, aliveAt by step
src/ui/gameScreen.ts       MODIFY: renderPhaseBody(rec, cast, step)
src/ui/sessionScreens.ts   MODIFY: Continue/Next, counter, Skip, autoplay controls
src/ui/autoplay.ts         NEW: Prefs, loadPrefs/savePrefs, AutoplayController
src/ui/app.ts              MODIFY: upgrade saved session on load; prefs
src/ui/styles.css          MODIFY: section/timeline styles, animations
tests/*                    MODIFY/NEW as listed per task
```

---

### Task 1: Pronoun-subject rendering

**Files:**
- Modify: `src/engine/text.ts`
- Test: `tests/text.test.ts`

**Interfaces:**
- Produces: `render(template: string, subjects: Record<string, TextSubject>, vars: Record<string, string>, opts?: { pronounSubject?: string }): string`. When `opts.pronounSubject === 'X'`:
  - `{X}` renders X's `they` form (capitalized by the existing first-letter rule when it starts the sentence).
  - `{X#sing|plur}` agrees with the pronoun, the same as `{X|sing|plur}`.
  - All other placeholders are unchanged.
- Produces: `export function leadingSubject(template: string): string | null` returns the subject key if the template starts with `{X` (followed by `}` or `.`/`|`/`#`), otherwise null.

- [ ] **Step 1: Write the failing tests** in `tests/text.test.ts`:
  ```ts
  test('pronoun subject replaces the leading name', () => {
    expect(render('{A} spots smoke near {zone}.', { A: ava }, { zone: 'the river' }, { pronounSubject: 'A' })).toBe('She spots smoke near the river.');
  });
  test('pronoun subject switches name agreement to pronoun agreement', () => {
    expect(render('{A} {A#searches|search} the bank.', { A: sam }, {}, { pronounSubject: 'A' })).toBe('They search the bank.');
    expect(render('{U} {U#rests|rest}.', { U: grp }, {}, { pronounSubject: 'U' })).toBe('They rest.');
  });
  test('leadingSubject', () => {
    expect(leadingSubject('{A} climbs.')).toBe('A');
    expect(leadingSubject('{U#rests|rest}')).toBe('U');
    expect(leadingSubject('A cold rain falls on {U}.')).toBeNull();
  });
  ```
- [ ] **Step 2:** Run `npx vitest run tests/text.test.ts`. Expected: FAIL (`leadingSubject` is not exported; the opts argument is ignored).
- [ ] **Step 3:** Implement in `text.ts`.
- [ ] **Step 4:** Run `npx vitest run` → all PASS. Run `npx tsc --noEmit` → clean.
- [ ] **Step 5:** Commit `feat(engine): pronoun-subject rendering for follow-up actions`, then push.

---

### Task 2: Sections data model, recording v2 and legacy conversion

Behavior is unchanged in this task: every unit still takes one action. Each old event becomes a one-action section, so the whole suite moves to the new shape before turns get longer.

**Files:**
- Modify: `src/engine/types.ts`, `src/engine/phase.ts`, `src/io/setupFile.ts`, `src/io/recording.ts`, `src/ui/gameScreen.ts` (minimal: iterate sections → actions), tests that read `.events` (`tests/phase.test.ts`, `tests/session.test.ts`, `tests/soak.test.ts`)
- Create: `src/io/legacy.ts`
- Test: `tests/io.test.ts`, `tests/legacy.test.ts`

**Interfaces:**
- Produces (types.ts; `EventRecord` is renamed to `ActionRecord`):
  ```ts
  export type ActionStep = 'solo' | 'approach' | 'clash' | 'aftermath';
  export interface ActionRecord { templateId: string; text: string; participants: string[]; deaths: string[]; step: ActionStep }
  export interface SectionRecord { kind: 'unit' | 'encounter'; sideA: string[]; sideB: string[]; zone: ZoneId | null; actions: ActionRecord[] }
  // PhaseRecord: replace `events: EventRecord[]` with `sections: SectionRecord[]` (deaths unchanged)
  ```
- Produces (`legacy.ts`):
  - `upgradePhase(p: unknown): PhaseRecord`. If `p.sections` exists, it returns `p` as-is. Otherwise each `events[i]` becomes `{ kind: 'unit', sideA: e.participants, sideB: [], zone: null, actions: [{ ...e, step: 'solo' }] }`.
  - `upgradeState(g: GameState): GameState` maps `log` through `upgradePhase`.
- Produces (`setupFile.ts`): `readEnvelope(text, type, wrongType, maxVersion = 1)`; exports `SETUP_FORMAT = 1`.
- Produces (`recording.ts`): `RECORDING_FORMAT = 2`; `Recording.formatVersion: 2`. `parseRecording`:
  - accepts versions 1–2;
  - validates v1 `events` with the existing checks, then upgrades them;
  - validates v2 `sections`: `kind` in the allowed set; `sideA`/`sideB`/`participants`/`deaths` are string arrays of known ids; `zone` is a ZoneId or null; `step` is in the ActionStep set; each encounter section has exactly one `clash`.
- `phase.ts` in this task: each unit's single event becomes one section:
  - `kind: 'encounter'` when it was a `meet` (`sideA` = U, `sideB` = V, `step: 'clash'`);
  - otherwise `kind: 'unit'` (`step: 'solo'`);
  - `zone` = the first living participant's zone after the action, or the last participant's zone if all died.

- [ ] **Step 0: Capture a real v1 fixture before changing anything.** On the current code, generate a finished 8-tribute Games (seed 7). Write it with `serializeRecording(makeRecording(g))` to `tests/fixtures/v1-recording.json`, and save a live `Session` snapshot taken mid-Games to `tests/fixtures/v1-session.json` (both via a throwaway script). Commit them with Task 2.
- [ ] **Step 1: Write the failing tests:**
  - `io.test.ts`: `the pre-upgrade v1 fixture parses and converts` (from `tests/fixtures/v1-recording.json`: every old event's text appears, in order, as a one-action section).
  - `legacy.test.ts`: `upgradePhase converts events to one-action unit sections` (checks text, participants and deaths are preserved, and `zone` is null); `upgradePhase leaves v2 phases untouched`.
  - `io.test.ts`:
    - `recording v2 round-trips`;
    - `v1 recording is accepted and converted` (build a v1 object by mapping a v2 recording's sections back to flat `events`, set `formatVersion: 1`, then parse);
    - `rejects formatVersion 3`;
    - `rejects encounter section without exactly one clash`;
    - `rejects unknown step`.
  - Update the existing `.events` assertions in `phase.test.ts`, `session.test.ts` and `soak.test.ts` to read `sections.flatMap(s => s.actions)`. Their meaning is unchanged.
- [ ] **Step 2:** Run `npx vitest run`. Expected: FAIL (types and modules missing).
- [ ] **Step 3:** Implement. Update `renderPhaseBody` minimally so it lists `sections.flatMap(s => s.actions)` as it lists events today. The real UI comes in Task 7.
- [ ] **Step 4:** Run `npx vitest run` → all PASS. Run `npx tsc --noEmit` → clean.
- [ ] **Step 5:** Commit `refactor: phases record sections; recording format v2 with v1 conversion`, then push.

---

### Task 3: Multi-action turns and encounter steps

**Files:**
- Create: `src/engine/turn.ts`
- Modify: `src/engine/phase.ts`, `src/engine/select.ts`, `src/engine/types.ts`
- Modify fixture: `tests/fixtures/templates.ts`:
  - add `TEST_APPROACH` (role `approach`, meet, no effects);
  - add `TEST_AFTERMATH_LOOT` (role `aftermath`, meet, `when: c => !!c.clash?.deaths.length && c.B !== undefined && !c.B.alive && hasAnyItem(c.B) && !!c.A?.alive`, effect `take` B → A);
  - add `TEST_FOLLOWUP` (unit `[1,6]`, tag `followUp`, modes normal).
- Test: `tests/turn.test.ts`

**Interfaces:**
- Produces (types.ts):
  ```ts
  export interface ClashInfo { templateId: string; deaths: string[]; injured: string[]; allied: boolean; itemsMoved: boolean }
  // EventTemplate: add `role?: 'approach' | 'aftermath'`; TemplateTag: add 'followUp'
  // Ctx: add `clash?: ClashInfo`
  ```
- Produces (select.ts):
  - `PhaseEnv` gains `clash?: ClashInfo`; `makeCtx` copies it into `Ctx`.
  - `optionsFor(state, unit, partners, env, templates, rng, filter?: (t: EventTemplate) => boolean)`. The filter is applied before every other check.
  - Templates with a `role` are excluded unless `filter` admits them.
- Produces (turn.ts):
  ```ts
  export function turnLength(mode: PhaseMode, rng: Rng): number; // normal: weighted 1/2/3; others: 1
  export interface TurnResult { sections: SectionRecord[]; deaths: string[]; actors: string[] } // actors = everyone who appeared
  export function playTurn(state: GameState, unit: string[], partners: string[][], env: PhaseEnv, templates: readonly EventTemplate[], rng: Rng, phaseIndex: number): TurnResult;
  ```
- `phase.ts`: `resolvePhase` shuffles units, then for each unit not yet in `actors` it calls `playTurn` with partners = units not yet in `actors` (living members only), then appends the resulting sections and deaths. It stops when one tribute remains.

**Turn rules (pinned; also see Global Constraints):**
1. **Actions:** `length = turnLength(...)`. Each action calls `optionsFor` with the right filter, picks by weight, plans, renders and applies.
   - **First action:**
     - final-alliance unit: `finalBreak` templates only (these exist only for that unit);
     - arena phase: the hazard pool (no role);
     - otherwise: the mode pool, with no role templates.
   - **Later actions** (normal phases only): the normal pool. Arena phases may take one more action, filtered to `followUp` tag + `normal` mode (`env.mode` temporarily `'normal'` for that pick), with chance 0.5.
   - **Unit section:** solo actions accumulate in a `unit` section for the acting unit, with `step: 'solo'`.
2. **Text:** for action index ≥ 1 within the same section, call `render` with `pronounSubject = leadingSubject(text)`, but only when that key is `U`, or `A` with a single-tribute unit (in encounter sections: `U`/`A` of side A). Otherwise render normally.
3. **Encounters:** if the chosen option is a `meet` without a role:
   - **Close the unit section.** Close the current unit section if it has actions.
   - **Approach.** In a normal phase, with chance 0.6, pick an approach option via `optionsFor(state, U, [V], env, templates, rng, t => t.role === 'approach')`. If one exists, record it first with `step: 'approach'`.
   - **Clash.** Re-plan and apply the clash with the originally chosen binding. Record it as `step: 'clash'` and build `ClashInfo`:
     - `injured` = participants whose health worsened;
     - `allied` = the effect list has `ally`;
     - `itemsMoved` = the effect list has `give`/`take`.
   - **Aftermath.** In a normal phase, with chance 0.5, call `optionsFor` with the original U and V (dead members included; partners must still share a zone) and `env.clash` set, filtered to `role === 'aftermath'`. Record it with `step: 'aftermath'` if one exists.
   - **End.** Both units' turns end. Add everyone to `actors`.
4. **Early end:** end the turn after an action whose effects include `ally`, `leave` or `disband`, or whose tags include `betrayal`. Also end it when every unit member is dead or one tribute remains.
5. **Section zone:** the zone of the first living `sideA` member at the section's end, or else the last `sideA` member's zone.

- [ ] **Step 1: Write the failing tests** in `tests/turn.test.ts`, using fixture templates and fixed seeds:
  - `normal-phase turns produce 1–3 solo actions per unit section`: run 50 phases on 12 tributes spread across 6 zones, so there are no meets.
  - `turnLength distribution` (normal over 3,000 draws: each bucket within ±0.05 of its weight; opening/feast/arena always 1).
  - `opening and feast give exactly one action per unit`.
  - `arena follow-ups only use followUp templates and only in unit sections`.
  - `an encounter ends both turns and appears once` (every tribute is in at most one encounter section and at most one unit section; a unit section that precedes the same tribute's encounter must belong to side A).
  - `encounter sections have approach? → clash → aftermath? in order`.
  - `aftermath never has a dead tribute act` (seed a lethal clash plus `TEST_AFTERMATH_LOOT`; the aftermath's A is alive).
  - `alliance-changing action ends the turn` (`ALLY` meet forms an alliance; that section is its last).
  - `follow-up actions use the pronoun subject` (a 2-action solo section whose second text starts with She/He/They).
  - `phase stops right after the last kill` (2 tributes, lethal-heavy templates; when someone dies, no further sections follow).
- [ ] **Step 2:** Run `npx vitest run tests/turn.test.ts` → FAIL.
- [ ] **Step 3:** Implement `turn.ts` and wire it into `phase.ts`/`select.ts`.
- [ ] **Step 4:** Run `npx vitest run`. Expected: all PASS. If the soak fails only on its two pacing assertions, widen those bounds temporarily with a `// retuned in Task 5` comment. Never loosen an invariant assertion here; Task 5 rewrites them for sections.
- [ ] **Step 5:** Commit `feat(engine): multi-action turns with approach/clash/aftermath encounters`, then push.

---

### Task 4: New content: approach, aftermath, follow-up

**Files:**
- Create: `src/engine/events/approach.ts`, `src/engine/events/aftermath.ts`, `src/engine/events/followup.ts`
- Modify: `src/engine/events/index.ts`, `tests/content.test.ts`

**Content requirements:**

| File | Count | Rules |
|---|---|---|
| approach | ≥ 20 | `role: 'approach'`, `shape: 'meet'`, `modes: ['normal']`, effects only `[]` or `grudge`; cover solo/solo, group/solo, solo/group, group/group, and day and night variants; at least 4 with no `when` covering every size combination |
| aftermath | ≥ 20 | `role: 'aftermath'`, `shape: 'meet'`, `modes: ['normal']`; every template's `when` checks `c.clash` and that its acting roles are alive; no `kill`, `ally`, `leave` or `disband`; cover after a kill (loot with `take`, a moment of silence), after a wounding (bind wounds, `heal`), after a theft, after a standoff, after an alliance forms (share a meal: `eat` U and V) |
| followUp | ≥ 15 | tag `followUp`, `shape: 'unit'`, `modes: ['normal']`; short second/third beats; at least 3 with no `when`, `uSize [1,6]`, one per time of day; includes treating a fresh wound (`isHurt` → `heal` with low weight), checking snares, repositioning (`move`) |

- [ ] **Step 1: Write the failing tests** in `tests/content.test.ts`:
  - add the minimums `approach: 20`, `aftermath: 20`, plus a `followUp`-tag count ≥ 15;
  - `role templates only in their own file and with their rules` (role ⇔ category prefix; approach effects ⊆ {grudge}; aftermath has `when` and no kill/ally/leave/disband);
  - `approach fallback exists for every unit size pair` (sizes 1–6 × 1–6, both times);
  - add `aItem`/`item`/`zone` checks to new categories (already generic).
- [ ] **Step 2:** Run `npx vitest run tests/content.test.ts` → FAIL.
- [ ] **Step 3:** Write the three files and register them in `index.ts`.
- [ ] **Step 4:** Run `npx vitest run` → PASS.
- [ ] **Step 5:** Commit `feat(content): approach, aftermath and follow-up actions`, then push.

---

### Task 5: Soak invariants for sections and re-tuning

**Files:**
- Modify: `tests/soak.test.ts`; tuning constants in `src/engine/turn.ts`, `select.ts`, `modes.ts`, and template weights

- [ ] **Step 1: Rewrite the per-phase invariant block for sections** (same cast shapes, about 3,000 Games):
  - Every participant is alive at phase start. Nobody appears after the action that killed them (track deaths in action order within the phase).
  - Each tribute is in at most one `unit` section and at most one `encounter` section. If in both, the unit section comes first and the tribute is on the encounter's `sideA`. Unless the Games ended mid-phase, every living-at-start tribute appears.
  - Alliance members alive at a section's start all appear in that section.
  - The turn-length limits hold per mode (count `solo` actions per unit section: normal ≤ 3; opening/feast = 1; arena ≤ 2, with the second's template tagged `followUp`).
  - Each encounter has exactly one `clash`, approach/aftermath only in normal phases, and steps in order.
  - Every template fires at least once; the pacing targets hold.
  - Timing: the mean `advance()` time for 48-tribute games is under 50 ms (measure with `performance.now()`).
- [ ] **Step 2:** Run `npx vitest run tests/soak.test.ts` and tune until it passes. Record the final median day, opening deaths and actions-per-section distribution in the commit message.
- [ ] **Step 3:** Read 2 full 24-tribute logs with a scratch script that prints sections with their headers. Fix any text that reads wrong in sequence (repetition, contradictions, pronoun slips).
- [ ] **Step 4:** Run `npx vitest run` → PASS.
- [ ] **Step 5:** Commit `test(engine): section invariants; retune pacing for multi-action turns`, then push.

---

### Task 6: Reveal steps in sessions, no spoilers, and resume conversion

**Files:**
- Modify: `src/session/session.ts`, `src/ui/app.ts` (upgrade on load)
- Test: `tests/session.test.ts`, `tests/legacy.test.ts`

**Interfaces:**
- `Session` gains `step: number` (reveal step within the current phase screen; 0 elsewhere). `startLive` sets `step: 0`.
- `stepsIn(rec: PhaseRecord): number`: each unit section counts 1 step, and each encounter section counts one step per action. A phase with zero sections has 1 step.
- `revealed(rec: PhaseRecord, step: number): { sections: number; actionsInLast: number }`. This is how many sections are visible, and how many actions of the last visible one (all of them for unit sections).
- `proceed(s)`: on a phase screen with `step < stepsIn - 1` it returns `step + 1`. Otherwise it moves to the next screen with `step = 0`, simulating as today when live and at the end.
- `skipPhase(s)`: on a phase screen it sets `step = stepsIn - 1`. Elsewhere it is a no-op.
- `aliveAt(s, screen, step = <s.step when screen is current, else full>)`: deaths count only from revealed actions on that phase screen and from all earlier phases.
- `upgradeSession(raw: unknown): Session | null` (in `legacy.ts`): upgrades a live game's log or a replay's phases, and adds `step: 0`. It returns null if the input is unusable. `mountApp` uses it for the saved session.

- [ ] **Step 1: Write the failing tests:**
  - `stepsIn counts encounter actions individually`;
  - `revealed maps steps to sections and actions`;
  - `proceed walks every step before leaving a phase`;
  - `skipPhase reveals the whole phase`;
  - `aliveAt hides deaths not yet revealed` (an encounter with a kill: alive before the clash step, dead after);
  - `old saved session converts and resumes` (`tests/fixtures/v1-session.json` resumes at step 0 on the same screen);
  - `replay steps match live steps`.
- [ ] **Step 2:** Run `npx vitest run tests/session.test.ts tests/legacy.test.ts` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npx vitest run` → PASS.
- [ ] **Step 5:** Commit `feat(session): reveal steps within phases; spoiler-free alive counts; upgrade old saves`, then push.

---

### Task 7: Sectioned phase screen with tap-to-reveal

**Files:**
- Modify: `src/ui/gameScreen.ts`, `src/ui/sessionScreens.ts`, `src/ui/styles.css`
- Test: `tests/ui.test.ts`

**Interfaces:**
- `renderPhaseBody(rec: PhaseRecord, cast: CastMap, step: number, dead: Set<string>): HTMLElement`. It renders only the revealed sections and actions.
  - **Unit section header:** portraits + `nameList` + zone label (`ZONES[zone].name` when non-null).
  - **Encounter section header:** side A portraits, a "VS" badge, side B portraits, then `"{A names} vs {B names}"` and an "Encounter" tag. The card gets the `encounter` class.
  - **Actions:** an `<ol class="timeline">` of `<li>`. Death actions get `class="death"`.
  - **Revealed markers:** the newest revealed section gets `just-revealed`. The newest action gets `just-revealed`. If that action has deaths, its section gets `flash`.
  - **Portraits:** greyed for anyone in `dead` (deaths revealed so far).
- **Footer:**
  - The primary button reads **Continue ▸** while `step < stepsIn - 1` on a phase screen. Otherwise it reads **Next ▸** (or "Crown the victor" as today).
  - A **Skip** button (class `skip-phase`) shows on phase screens with steps remaining.
  - The counter `"Section {revealed.sections} of {sections.length}"` (class `section-counter`) sits under the header on phase screens.
  - After each step, the newest element is scrolled into view (`scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' })`).
- **Header:** the "remain" counter uses `aliveAt` with the current step.

- [ ] **Step 1: Write the failing tests** in `tests/ui.test.ts`:
  - `a unit section reveals all its actions in one step`;
  - `an encounter reveals one action per Continue`;
  - `counter and Continue/Next labels`;
  - `Skip reveals the whole phase`;
  - `remain counter only drops when the death is revealed`;
  - `tributes panel only greys revealed deaths`;
  - `encounter header shows both sides and VS`.

  Use a hand-built `PhaseRecord` set into a replay session for determinism.
- [ ] **Step 2:** Run `npx vitest run tests/ui.test.ts` → FAIL.
- [ ] **Step 3:** Implement. Section and timeline styles follow the approved mockup:
  - dark cards;
  - header strip `--surface-2`;
  - gold timeline dots, red for deaths;
  - encounter cards red-tinted.
- [ ] **Step 4:** Run `npx vitest run` → PASS.
- [ ] **Step 5:** Commit `feat(ui): sectioned phases with tap-to-reveal`, then push.

---

### Task 8: Autoplay, animations and browser verification

**Files:**
- Create: `src/ui/autoplay.ts`
- Modify: `src/ui/sessionScreens.ts`, `src/ui/app.ts`, `src/io/persist.ts` (`KEYS.prefs = 'prefs'`), `src/ui/styles.css`
- Test: `tests/ui.test.ts`

**Interfaces:**
- **Prefs** (`autoplay.ts`):
  ```ts
  export type Speed = 'slow' | 'normal' | 'fast';
  export interface Prefs { autoplay: boolean; speed: Speed }
  export const STEP_MS: Record<Speed, number> = { slow: 2400, normal: 1500, fast: 700 };
  export class AutoplayController {
    constructor(tick: () => void);
    schedule(ms: number): void;   // clears any pending timer first
    cancel(): void;
  }
  ```
  `AppCtx` gains `prefs: Prefs` and `savePrefs(): void`. Prefs load from the store at mount (default `{ autoplay: false, speed: 'normal' }`).
- **Scheduling:** `sessionScreens` owns one module-level controller.
  - After each render of a session screen, it cancels any pending tick. If `prefs.autoplay` is on, the roster isn't open, and the screen is phase or fallen, it schedules one tick. The delay is `STEP_MS[speed]` (×2 on fallen screens).
  - The tick calls the same advance path as Continue.
  - Victor and stats screens never schedule.
  - Leaving the session (Setup button, Back to setup) cancels.
- **Footer controls:**
  - an **Autoplay** toggle button (`class="autoplay-toggle"`, `aria-pressed`);
  - a speed segmented control (Slow/Normal/Fast) shown while autoplay is on.
- **Animations** (CSS, all disabled under `prefers-reduced-motion`):
  - `.just-revealed` slide-in (transform only);
  - `.flash` red flash plus a 300 ms shake on the encounter card;
  - portrait greyscale transition 400 ms;
  - `.remaining strong.tick` pulse when the number changes (compare with the previously rendered value held in the module);
  - a victor portrait glow keyframe (box-shadow pulse).

- [ ] **Step 1: Write the failing tests** with `vi.useFakeTimers()`:
  - `autoplay advances one step per interval`;
  - `autoplay moves through a Fallen screen and stops at the Victor screen`;
  - `autoplay pauses while the roster is open`;
  - `leaving the session stops autoplay` (no further `proceed` after Setup, verified by advancing timers);
  - `tapping Continue during autoplay advances once and reschedules`;
  - `autoplay preference persists` (toggle, remount with the same store, still on).
- [ ] **Step 2:** Run `npx vitest run tests/ui.test.ts` → FAIL.
- [ ] **Step 3:** Implement the controller, controls, prefs and CSS.
- [ ] **Step 4:** Run `npx vitest run` → PASS. Run `npx tsc --noEmit`, `npm run build` and `npm run build:single` → OK.
- [ ] **Step 5: Browser verification.** Start `hgs-dev` and check:
  - a 24-tribute Games by taps at 375 px wide: sections, encounter steps, counter and remain-tick behave as specified;
  - the same Games with autoplay at Fast through to the Victor screen;
  - Skip;
  - reload mid-phase, Resume, and confirm the same step;
  - import `tests/fixtures/v1-recording.json` through Watch a recording and confirm it replays;
  - nothing is hidden when animations are frozen (the pane may be hidden).
- [ ] **Step 6:** Commit `feat(ui): autoplay, speeds and reveal animations`, then push.
