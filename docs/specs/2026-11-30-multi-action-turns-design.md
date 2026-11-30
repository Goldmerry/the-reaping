# The Reaping — Multi-Action Turns & Presentation: Design

Date: 2026-11-30
Status: Approved 2026-11-30
Builds on: `docs/specs/2026-11-30-simulator-design.md` (the original design; everything not changed here still holds)

## 1. Intent

Make the Games more exciting to read. Each phase should read as a set of short scenes instead of one flat list of one-liners:

- every tribute or alliance gets its **own headed section** each phase, made of **1–3 actions** that build on each other;
- when units meet, the encounter gets a **shared section** ("Kai & Mira vs Theo") that plays out step by step;
- the phase **reveals one step per tap**, so a group watching together reacts to each twist, with an **autoplay** toggle for hands-free watching;
- a few **small animations** add punch.

This is project 1 of 3, agreed with the user. Project 2 (Simple/Advanced setup modes + arena types) and project 3 (betting) come later and are out of scope here.

## 2. Goals

- Sectioned phases: one section per unit (solo tribute or alliance), shared sections for encounters.
- 1–3 actions per section that chain: an action's effects (items, injuries, location, alliances) shape which actions can follow.
- Tap-to-reveal by default; autoplay toggle with speeds and Skip.
- Small animations, with static versions for reduced-motion users.
- Keep every existing consistency guarantee (allies together, dead never act, items only used once found, Games always end with one victor).
- Recordings keep replaying exactly, including recordings made with the current version.

## 3. Non-goals

- Arena types, Simple/Advanced setup modes, betting (later projects).
- Sound.
- Changing the Setup, Fallen Tributes, Victor or Stats screens beyond what the new reveal needs.
- Simultaneous-round simulation (considered and rejected, §5).

## 4. Anti-goals

- A tribute appearing in two sections in the same phase, or acting after dying earlier in that phase.
- Spoilers: the "remain" counter, Tributes panel or portraits revealing a death before its action is revealed.
- Repetitive prose: every action in a section starting with the same name.
- Tap fatigue so bad that a 24-tribute phase feels like a chore (mitigated by section-level taps and autoplay).

## 5. Approaches considered

| Approach | Trade-off | Outcome |
|---|---|---|
| **Sequential turns:** units act one at a time; each takes 1–3 chained actions; an encounter becomes a shared section and ends both sides' turns | Later units see earlier sections' effects (story told in order, not simultaneous); simple, consistent, maps 1:1 onto tap-to-reveal | **Chosen by the user** |
| Simultaneous rounds: every unit acts in round 1, then round 2…, sections assembled afterwards | More "realistic" timing, but sections are stitched from scattered moments, turns split around encounters confusingly, much more engine complexity | Rejected |
| One event per unit, written as longer 2–3-sentence stories | Almost no engine change, but actions can't build on each other and needs a lot of new writing to avoid repetition | Rejected |

Reveal style options considered: whole phase at once (A), tap to reveal (B), plays itself (C). **User chose B as default with C as an autoplay toggle.**

## 6. Simulation changes

### 6.1 Turn structure

Within a phase (after the phase mode is chosen exactly as today):

1. Build units (alliances + solo tributes) and shuffle them, as today.
2. For each unit that hasn't acted yet and still has living members, play its **turn**:
   - Pick a **turn length**: 1, 2 or 3 actions, weighted roughly 30% / 45% / 25% (builder may tune) — normal phases only. Special phases are shorter (see "Special phases" below).
   - **What counts toward the length:** each solo/alliance action counts as one; an encounter counts as **one** (its approach and aftermath steps don't count) and always ends the turn. *(Builder's call.)*
   - **Turns end early** after any action that changes the unit's alliance: a member leaving, a disband, a betrayal, or a new alliance forming. The section stops there, so nobody ends up needing a second section. *(Builder's call.)*
   - For each action: choose an option exactly as today (weighted, eligibility-checked, never leaving zero alive), apply its effects immediately, and record it.
   - **Encounters:** a `meet` option may pair the unit with another unit **that hasn't acted yet** in the same zone (as now). The encounter becomes its own shared section (§6.2), and **both units' turns end** with it. If the acting unit had already taken solo actions this turn, those stay in its own section, and the encounter follows as a separate shared section.
   - The turn also ends early if every member of the unit is dead, or the Games are over.
3. Every living tribute appears in **exactly one** section per phase as an actor (its own section, or an encounter it took part in, or both if its solo actions preceded an encounter it started). A unit pulled into an encounter by someone else appears only in that encounter section.
4. Passive effects (hunger, thirst, wounds) run once at the end of the phase, as today.

Later actions in a turn are drawn fresh against the updated state.

**Special phases** *(builder's call; existing special-mode templates read as complete stories, so they aren't chained with each other)*:
- **Opening (Cornucopia) and the Feast:** one action per unit, exactly as today. Encounters there are clash-only (no approach or aftermath steps).
- **Arena hazards:** the first action comes from the hazard's pool (as today). Survivors who weren't in an encounter may take **one optional follow-up** (~50%) drawn only from templates tagged `followUp` (§6.6), e.g. treating burns or catching their breath. Hazard encounters are clash-only.

**Final alliance phase:** the final alliance's first action must be a `finalBreak` template (as today); its turn ends there.

### 6.2 Encounter sections

An encounter section plays out over up to three steps:

1. **Approach** (optional, ~60% of encounters): a new non-lethal `approach` template that sets the scene, e.g. "Kai and Mira follow fresh tracks to the riverbank." Chosen with the same eligibility rules; never changes alliances or kills.
2. **Clash** (always): the existing `meet` template that resolves the encounter (kill, wound, theft, alliance, standoff…).
3. **Aftermath** (optional, ~50%): a new `aftermath` template conditioned on the clash's outcome, e.g. looting the fallen ("Mira takes Theo's knife"), binding a wound, or two new allies sharing a meal. Aftermath templates can read the clash result via context (who died, who was injured, whether an alliance formed).

### 6.3 Records

`PhaseRecord.events` is replaced by `PhaseRecord.sections`:

```ts
interface ActionRecord { templateId: string; text: string; participants: string[]; deaths: string[] }
interface SectionRecord {
  kind: 'unit' | 'encounter';
  /** unit: the acting unit's members. encounter: side A (initiators). */
  sideA: string[];
  /** encounter only: side B. Empty for unit sections. */
  sideB: string[];
  /** Where the section ends (after any moves). Null for sections converted from v1 recordings. */
  zone: ZoneId | null;
  actions: ActionRecord[];
}
```

The section header shows `zone` (e.g. "the forest") when present. *(Builder's call: the end zone, because it's where the tribute is "now" when the reader moves on.)*

`PhaseRecord.deaths` stays (all deaths in the phase, in order).

### 6.4 Text: pronouns after the first action

Within one section, once the section's subject has been named, later actions should refer to it by pronoun when the sentence starts with that subject: "Ava climbs a pine… **She** spots smoke…".

- The text renderer gains an option that makes `{X}` render the subject's pronoun (`she`/`he`/`they`, capitalized at sentence start), and makes `{X#…}` name-agreement placeholders agree with the pronoun instead (so a nonbinary tribute gets "They search", not "They searches").
- Applied only to the section's own subject (`U` in unit sections, or `A` when the unit is a single tribute, since most solo templates start with `{A}`; side A's subject in encounter sections), only for actions after the first, and only when the template text **begins** with that subject placeholder. Everything else renders as today.

### 6.5 Pacing

More actions per phase means more chances to die. Re-tune weights and the lethality ramp so that a 24-tribute Games has a **median final day of 6–9** and opening deaths stay around 20–35% of the cast (the opening itself is unchanged, so this mainly guards against regressions). The soak test asserts these ranges.

### 6.6 New content

- **Approach** templates: at least 20 (solo-vs-solo, group-vs-solo, solo-vs-group, group-vs-group, day and night variants).
- **Aftermath** templates: at least 20, covering after a kill, after a wounding, after a theft, after a standoff, after an alliance forms.
- Everything existing in the normal pool stays usable as actions. Add at least 15 short **follow-up** solo/group actions, tagged `followUp`, that read naturally as second or third beats in any phase (checking a snare, changing position, catching breath after a scare, treating a fresh wound). Normal phases may use them at any position; hazard phases use only these for their optional second action.

All original, present tense, PG-13, following the existing content rules and tests (placeholder checks, all-gender rendering, fallback coverage).

## 7. Presentation

### 7.1 Phase screen

```
┌─────────────────────────────────────────┐
│ DAY 2                          14 remain│
│ Afternoon                               │
│            Section 2 of 9               │
├─────────────────────────────────────────┤
│ (A) Ava                      the forest │
│  • Ava climbs a pine to scout the valley│
│  • She spots smoke near the river.      │
├─────────────────────────────────────────┤
│ (K)(M) VS (T)  Kai & Mira vs Theo  ENC. │
│  • Kai and Mira follow fresh tracks…    │
│  • They close in from both sides.       │
├─────────────────────────────────────────┤
│        [ Tap to continue ▸ ]            │
└─────────────────────────────────────────┘
```

- **Section header:** portraits and names; zone label for unit sections; "VS" between sides and a red-tinted card for encounters.
- **Actions** listed as a small timeline; actions with deaths get a red marker.
- The intro banner (arena event / Feast) shows before the first section.

### 7.2 Reveal steps

- A **solo or alliance section** is revealed in **one step** (all its actions at once).
- An **encounter section** is revealed **one action per step**, so a fight unfolds tap by tap and a death lands on its own step.
- Counter "Section N of M" under the header. Earlier sections stay on screen (scroll up to reread); the newest step scrolls into view.
- The footer button reads **Continue ▸** while steps remain and **Next ▸** when the phase is fully revealed (it then behaves like today's Proceed). The Fallen, Victor and Stats screens are unchanged.

### 7.3 No spoilers

The "remain" counter, the Tributes panel and portraits reflect only deaths in **revealed** actions. The counter ticks down when a death is revealed.

### 7.4 Autoplay

- A toggle in the footer, **Autoplay**, with three speeds: Slow (~2.4s per step), Normal (~1.5s), Fast (~0.7s).
- While on, steps reveal on a timer; at the end of a phase it moves on to the next screen (including Fallen screens) after a short pause, and stops at the Victor screen.
- **Skip** reveals the rest of the current phase instantly.
- Tapping Continue/Next while autoplay is on reveals the next step immediately and keeps autoplay running.
- The autoplay on/off choice and speed are remembered on that device.

### 7.5 Animations

- Sections slide in; encounter sections get a brief shake and red flash when a death is revealed.
- Portraits fade to grey when their tribute dies.
- The "remain" counter ticks down with a small pulse.
- The victor's portrait gets a slow glow.
- Content must never depend on an animation finishing to be visible (keep today's rule: transform-based entrances, no opacity-0 starting states).
- Users with reduced motion enabled get static versions.

## 8. Sessions, saving, recordings

- **Session position** gains a reveal step within the current phase screen, so Resume returns to exactly the step you were on. Replay uses the same reveal mechanics and controls (Skip to results still jumps to the Victor screen).
- **Recording format v2** stores `sections` instead of `events`. Parsing accepts v1 and v2:
  - v1 recordings are converted on import: each old event becomes a one-action section (`kind: 'unit'`, `sideA` = its participants). They replay with the new layout, one step per old event, with identical text and outcomes.
  - Files with a newer `formatVersion` than 2 are rejected with the existing message.
- **Saved sessions** from the previous version (old `events` shape) are converted the same way when resumed.
- Setup files are unchanged (format v1).

## 9. Testing

- Engine (thousands of soak Games, existing cast shapes):
  - every living tribute appears in exactly one section per phase as an actor (by the rules in §6.1.3); nobody acts after dying;
  - alliance members always act together within a section;
  - every encounter section has exactly one clash action, at most one approach before it and at most one aftermath after it;
  - turn lengths stay within the limits for each phase mode (normal ≤ 3 counted actions; opening/Feast exactly 1; hazards ≤ 2 with the second always `followUp`), and a turn ends right after any alliance-changing action;
  - pacing ranges from §6.5.
- Text: pronoun-after-first-action rendering for all genders and groups, including verb agreement.
- Content: every new template fires at least once across the soak; existing content checks extended to approach/aftermath.
- Records: v1 → v2 conversion for recordings and saved sessions (converted sections have `zone: null`; a resumed old session starts at the first step of its current phase screen); v2 round-trip; replay of a v2 recording matches its live session step for step. Setup files stay at format v1 while recordings move to v2.
- UI (happy-dom): one step per solo/alliance section, one per encounter action; counter text; Continue/Next labels; remain counter and Tributes panel only reflect revealed deaths; Skip; autoplay advances on a fake timer and stops at the Victor screen; resume restores the reveal step.
- Browser check: a full Games by tap and by autoplay at phone width.

## 10. Left to the builder

- Exact turn-length weights, approach/aftermath probabilities and re-tuned lethality, within §6.5's targets.
- Autoplay timings within the ranges given; animation details.
- New template text (original, PG-13).
- Visual polish consistent with the existing theme and the approved mockup (B with C toggle).
