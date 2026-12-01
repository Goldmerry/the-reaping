# Arenas and Simple/Advanced Setup: Design

Status: approved 2026-12-01 · Project 2 of the roadmap in `docs/HANDOFF.md`

## 1. Intent

Players should be able to shape each Games before it starts without the setup screen becoming intimidating. A **Simple / Advanced toggle** on the setup screen does this:

- **Simple** offers two broad choices: an **arena** and a **pace**.
- **Advanced** adds finer control: individual hazards, hazard frequency, deadliness, how often alliances form, and the Feast and "The Arena Shrinks" switches.

Arenas must **feel** different, not just play differently. Each has its own terrain names, its own wording and its own signature hazards. Consistency is still the top priority, so a Frozen Wastes Games must never mention trees in a meadow or fishing in a river.

## 2. Goals, non-goals, anti-goals

**Goals**
- Four arenas: The Wilds (today's arena), Frozen Wastes, Volcanic Island and Flooded City, plus a Random choice.
- Three paces: Quick, Standard and Long.
- Advanced controls, as listed in §5.
- Settings travel in setup files, setup codes, saved sessions and recordings, so replays and resume stay exact.
- Old files (setup format 1, recording formats 1 and 2, older saved sessions) keep loading as The Wilds on Standard.

**Non-goals (this project)**
- Tribute traits, betting, highlights and the arena map: these are later projects or still only ideas.
- Arenas made by players.
- New zones or a different number of zones.

**Anti-goals (a failure even if it works)**
- A new default Games that plays differently from today. Simple + The Wilds + Standard must be today's game.
- Any line whose terrain or action contradicts the arena.
- Breaking an existing file, code, recording or save.
- Pacing drift: Standard must stay within today's soak-test bounds in every arena.

## 3. Approaches considered

How arena wording fits into the event system:

- **A. Terrain words become placeholders** (`{water}`, `{cover}`), filled in by each arena. This needs the least writing, but the actions don't fit ("catches fish in the shallows of the frozen lake"). Rejected because consistency comes first.
- **B. Shared rules, with alternate text per arena (chosen).** Each template keeps one set of rules (effects, weights, `when` guards) and may carry alternate text for each arena, or be switched off there. Arena-only templates cover the new hazards and signature moments. One rule set keeps pacing tuned in one place, and tests guarantee coverage.
- **C. A separate event set per arena.** This means copying about 280 templates four times. Pacing and fixes would drift apart. Rejected.

The user chose **B**.

## 4. The arenas

Zone **IDs stay** (`cornucopia`, `forest`, `river`, `hills`, `caves`, `meadow`) because the engine and templates use them as roles. Each arena gives every zone a display name.

| Role (zone ID) | The Wilds | Frozen Wastes | Volcanic Island | Flooded City |
|---|---|---|---|---|
| hub (`cornucopia`) | the Cornucopia | the Cornucopia | the Cornucopia | the Cornucopia |
| cover (`forest`) | the forest | the pine woods | the jungle | the overgrown ruins |
| water (`river`) | the river | the frozen lake | the springs | the flooded streets |
| high ground (`hills`) | the hills | the ice ridges | the volcano's slopes | the rooftops |
| shelter (`caves`) | the caves | the ice caves | the lava tubes | the subway tunnels |
| open ground (`meadow`) | the meadow | the snowfield | the black-sand beach | the plaza |

The water zone is still a source of drinking water in every arena (`applyPassive` resets thirst there). Arena text must make that believable: breaking lake ice, fresh springs, rain pooled in the streets.

### Hazards per arena

Every arena has a **hazard pool**. A hazard outside an arena's pool never strikes there. Existing hazards can be **re-skinned** per arena: a new name, a new intro and new text for their events, with the same ID and mechanics. Six hazards are **new**, each with its own events.

| Arena | Pool (★ new, ⟲ re-skinned) | Not in pool |
|---|---|---|
| The Wilds | wildfire, flood, fog, mutts, quake, freeze: exactly as today | — |
| Frozen Wastes | ★ Blizzard, ★ Avalanche, Deep Freeze (more likely), ⟲ mutts → White Wolves, ⟲ fog → Whiteout | wildfire, flood, quake |
| Volcanic Island | ★ Eruption (moves everyone to the beach), ★ Tsunami (moves everyone up the slopes), quake (more likely), wildfire (more likely), ⟲ fog → Ash Cloud, mutts | freeze, flood |
| Flooded City | ★ Building Collapse, ★ Storm Surge (moves everyone onto the rooftops), ⟲ mutts → Rat Swarms, ⟲ fog → Toxic Smog, wildfire | freeze, flood, quake |

"More likely" means a higher pick weight inside the pool. The chance that *some* hazard strikes in a phase comes from the hazard frequency setting (§5).

**Convergence** ("The Arena Shrinks") and the **Feast** exist in every arena, with an intro written for each arena. Their events may get arena text where terrain is mentioned.

### Arena character

Beyond hazards, each arena has a few arena-only templates (about 3–6) that give it flavour, plus weight nudges:

- **Frozen Wastes:** more exposure, hunger and thirst pressure. Fewer foraging-success events. Example signature moment: falling through lake ice.
- **Volcanic Island:** heat, sulphur, and vents that burn the unwary.
- **Flooded City:** more item finds in the wreckage, more ambushes and encounters, collapsing floors.

Pacing must stay inside the bounds in §8.

*Decision made for the user:* arena character comes from the **event mix only**, meaning arena-only templates and weight nudges by tag. Mechanics such as `applyPassive`'s hunger and thirst rates are the same in every arena. This keeps one place to tune pacing. The nudges need new event-category tags, such as `forage`, `itemFind` and `ambush`, since today's tags don't cover them.

### Announcing the arena

The opening phase (Day 1 morning, "The Cornucopia") gets an arena intro line, such as "The tributes rise into a white, wind-scoured wasteland…". This matters most for **Random**, which is resolved when the Games begin and is a surprise until then.

## 5. Settings

```
 ARENA  ─────────────────────────  [ Simple | Advanced ]
 [The Wilds] [Frozen Wastes] [Volcanic Island] [Flooded City] [Random]
 Pace: ( Quick ) ( Standard ) ( Long )
 ── Advanced only ──────────────────────────────────────
 Hazards here:  ☑ Blizzard ☑ Avalanche ☑ Deep Freeze ☑ White Wolves ☑ Whiteout
 Hazard frequency:  Never · Rare · Normal · Often · Chaos
 Deadliness:        Gentle · Normal · Brutal · Bloodbath
 Alliances:         Rare · Normal · Common
 ☑ The Feast        ☑ The Arena Shrinks
```

- **Simple** shows the arena row and Pace only.
- **Advanced** shows everything. The hazard checkboxes list only the current arena's pool, using that arena's names. When Random is selected, Advanced shows no hazard checkboxes, since the arena isn't known yet; every hazard in the rolled arena's pool is on.
- **Pace** is a named preset of hazard frequency and deadliness (alliances stay Normal):

  | Pace | Hazard frequency | Deadliness | Target median final day (24 tributes) |
  |---|---|---|---|
  | Quick | Often | Brutal | about 5 |
  | Standard | Normal | Normal | 6–9, as today |
  | Long | Rare | Gentle | about 11–13 |

  The level → number mappings are tuned against these targets in the soak test.
- **Advanced overrides Pace.** If the Advanced values differ from the selected pace's preset, the Pace label reads **Custom**. Choosing a pace resets hazard frequency and deadliness to that preset.
- **Switching modes:** **Simple always plays the preset exactly as shown.** Advanced values are remembered, but they only apply while Advanced is on. What you see is what plays.
- **Hazard toggles are stored per arena** (as a list of disabled hazard IDs per arena), so turning off Blizzard doesn't affect Flooded City.
- **Hazard frequency "Never"**, or all hazards unchecked, means no random hazards. Convergence and the Feast are not affected.
- **The Feast off:** no Feast phase.
- **The Arena Shrinks off:** the stall trigger (3 phases without a death) is disabled, but convergence is **still forced from Day 30**, so a Games always ends.
- **Defaults** for a new setup: Simple, The Wilds, Standard. This plays identically to today.

## 6. Data and formats

- **`Setup`** gains `settings: GameSettings`. Proposed shape, which the builder may refine:
  ```ts
  type ArenaId = 'wilds' | 'frozen' | 'volcanic' | 'city';
  interface GameSettings {
    mode: 'simple' | 'advanced';
    arena: ArenaId | 'random';
    pace: 'quick' | 'standard' | 'long';
    advanced: {
      hazardFrequency: 'never' | 'rare' | 'normal' | 'often' | 'chaos';
      deadliness: 'gentle' | 'normal' | 'brutal' | 'bloodbath';
      alliances: 'rare' | 'normal' | 'common';
      feast: boolean;
      shrink: boolean;
      disabledHazards: Partial<Record<ArenaId, HazardId[]>>;
    };
  }
  ```
- **`newGame`** resolves the settings into concrete **rules** stored in `GameState`: the arena ID (Random rolled through the game RNG), the hazard pool with weights, the hazard chance, the kill-weight multiplier, the alliance multiplier, and the feast and shrink flags. The engine reads only `state.rules`, never the UI settings. This keeps resume and recordings exact.
- **`GameState.version` → 2.** `legacy.ts` upgrades version 1 saves by adding Wilds/Standard rules.
- **Setup file format → 2.** Format 1 loads with default settings. Unknown or invalid settings values fall back to defaults with no error.
- **Setup text code:** the new prefix `HGS2:` carries settings. `HGS1:` codes still load with defaults.
- **Recording format → 3:** adds the resolved `arena` (and rules) so zone names, hazard names and section tags render correctly. Formats 1 and 2 load as The Wilds. The validator accepts the new hazard IDs.
- **Importing a shared setup** (file or code) replaces the cast **and** all the settings, including the mode and the remembered Advanced values. *Decision made for the user:* a friend who receives a "Frozen Wastes, Quick" setup should get exactly that. A setup set to Random stays Random, so each recipient rolls their own arena. This is still "same cast, different random Games".
- **Default stays exact:** Simple + The Wilds + Standard must draw from the RNG exactly as today: no extra roll when the arena isn't Random, an even pick from today's six hazards, and the same 0.12 chance. This keeps old saves resuming identically.
- The **setup saved on the device** (IndexedDB `setup` key) includes the settings. Upgrade it on load like a format 1 file.

## 7. Engine changes (where the work lands)

- **`catalog.ts`:** an `ARENAS` table with zone display names, the hazard pool with weights, hazard re-skins (name and intro), the opening, Feast and convergence intros, and weight nudges. `HazardId` gains the six new hazards. `ZONES[id].name` call sites (`effects.ts`, `gameScreen.ts`) go through an arena-aware lookup.
- **`modes.ts`:** `ARENA_CHANCE`, the hazard pick, the stall trigger and the Feast condition read from `state.rules`. A phase's `title` and `intro` use the arena's hazard name and intro.
- **`select.ts` `modifiedWeight`:** kill weights × the deadliness multiplier; `formsAlliance` × the alliance multiplier; arena nudges by tag. Templates switched off for the arena, or not tagged for it, are not eligible.
- **Templates (`EventTemplate`):**
  - `arenas?: ArenaId[]`: arena-only templates. When this is absent, the template is available in every arena.
  - `arenaText?: Partial<Record<ArenaId, string | null>>`: alternate text, or `null` to switch the template off in that arena. When there's no entry, the template uses its default `text`. Kill effects whose `cause` mentions terrain need an arena-specific cause too, because causes appear on the Fallen and Stats screens. Exact shape is the builder's call, e.g. `arenaCause` or a combined `{ text, cause }` object.
- **Coverage is enforced by a terrain-word lint, not by hand-tagging.** Each non-Wilds arena has a list of forbidden words, such as `tree`, `river`, `stream`, `meadow`, `cave` and `hills` in Frozen Wastes (with care for words the arena actually uses, like "ice caves"). A content test renders every template's text and causes that are eligible in each arena and fails on any forbidden word. The soak test's prose lint also runs in every arena.
- **Hazard events** for re-skinned hazards need arena text where their default text names the original hazard ("a mutt", "the fog").

## 8. Testing and pacing

- **Soak:** run the existing cast shapes in all four arenas and all three paces. Every invariant and the prose lint must hold in all of them.
  - **Standard:** median final day 6–9 and opening deaths 20–35%, in **every** arena.
  - **Quick and Long:** pin bands around their targets (§5), set by the builder after tuning.
- **Advanced extremes:** Bloodbath + Chaos, and Gentle + Never with Feast and Shrink off, must still finish and keep every invariant.
- **Regression:** the default settings (Simple, Wilds, Standard) must keep today's behaviour. The existing tests pass unchanged except where formats change.
- **Format tests:**
  - round trips for setup format 2 and code `HGS2:`;
  - format 1 setups and v1/v2 recording fixtures still import (no format-1 setup fixture exists yet, so make one from the current code before changing formats);
  - old saved sessions upgrade.
- **UI tests:**
  - the toggle shows and hides the Advanced controls;
  - Pace shows "Custom" when the values differ from its preset;
  - Simple ignores Advanced values;
  - hazard checkboxes follow the arena.

## 9. Left to the builder

- All new prose: about 25 reworded terrain lines per new arena, about 5 events for each of the six new hazards, arena-only flavour templates, and the intros. The tone matches the existing events, and the text follows the placeholder and pronoun rules (`{A} {A#verbs|verb}` form; content tests enforce this).
- The numbers behind each frequency, deadliness and alliance level, tuned to the pace targets.
- Hazard pool weights and how much more likely the "more likely" hazards are.
- The exact visual design of the arena picker (buttons or cards) within the existing dark, phone-first style.
- Whether the Stats or Victor screen names the arena. A small "Arena: Frozen Wastes" line is suggested.
