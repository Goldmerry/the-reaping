# Hunger Games Simulator — Design

Date: 2026-11-30
Status: Approved 2026-11-30

## 1. Intent

A text-based Hunger Games simulator that runs in a web browser. The user builds a cast of tributes (one set per District), presses Start, and watches the Games unfold day by day until one victor remains.

It is for solo play **and** for playing with friends — whichever the user chooses. Friends share in two ways:

1. **Share a setup** — someone else loads your exact cast, but their Games play out randomly.
2. **Share a recording** — someone else steps through a completed session exactly as you saw it, same events, same outcomes.

What sets it apart from typical simulators: **consistency**. The simulation keeps real state for each tribute (alliances, injuries, supplies, location, grudges) and every event reads and changes that state. If two tributes ally, the next phase shows them together unless something splits them up.

A native mobile app (iOS/Android) is a likely future step, so the project is built to be wrapped with Capacitor later without a rewrite.

## 2. Goals

- Customize tributes per District: name, gender, image.
- Simulate an open-ended number of days; each day has Morning, Afternoon and Night.
- A large, varied pool of events: uneventful moments, encounters, alliances, betrayals, injuries, item finds, arena hazards, sponsor gifts, and deaths.
- Strong continuity driven by tribute state.
- Share setups (games stay random) and recordings (exact replay) as files.
- Phone-friendly from day one.
- Distributable as a finished app: a built web app that recipients open with nothing installed.

## 3. Non-goals (for this version)

- Online multiplayer, user accounts, server-side code, or share links for setups/recordings (sharing stays file-based; the only hosting is a static copy of the app itself, see §5).
- Seeds or replay codes (recordings replace them; see §8).
- Packaging the native mobile app (only keep the path open).
- A user-facing editor for writing custom events.
- Sound and music.
- Letting the user intervene mid-Games (e.g. choosing sponsor gifts).

## 4. Anti-goals (failure even if it "works")

- Allies who wander apart between phases with no event explaining it.
- Dead tributes appearing in later events, or living ones vanishing.
- Items used that were never obtained (a tribute "fires their bow" without one).
- Games that stall forever or end with no victor.
- Copying the text, event lists or look of any existing simulator. All event text and visual design are original.
- Gore. Deaths are stated plainly, PG-13 in tone, not graphic. *(Builder's call — the user can adjust.)*

## 5. Constraints

- **Stack (decided):** TypeScript + Vite. No UI framework. Vitest for automated tests.
- Node.js LTS (v26) is installed on the developer machine. People receiving the app need nothing installed.
- **Two distributions (decided):**
  1. **Hosted copy** — `npm run build` produces a static web app published to a free static host. This is the main way friends get it, and the only reliable way on phones. It is an installable web app (manifest + service worker): phones can add it to the home screen and it works offline after the first visit. Host: **GitHub Pages** (the project will be a git repo anyway); Netlify is an equal alternative. The user creates the free account; deployment is a documented script/workflow. *(Host choice is the builder's call.)*
  2. **Single file** — a second build target produces one self-contained HTML file (via `vite-plugin-singlefile` or equivalent) for sending to computer users. It works offline by nature, has no service worker, and must tolerate restricted storage when opened from disk (see §7.1 fallback). Phones are not a target for this file.
- All asset paths are relative so both builds work from any location.
- The simulation engine is pure TypeScript with no browser/DOM dependencies, so it is testable in isolation and reusable in a future mobile shell.

## 6. Approaches considered

| Approach | Trade-off | Outcome |
|---|---|---|
| Plain HTML/JS, no build tools | Nothing to install; weaker checking of complex state; awkward base for Capacitor | Rejected |
| **TypeScript + Vite build** | Requires Node.js for the developer; type-checks the state model; standard base for Capacitor; still ships as plain files | **Chosen** — user picked it for distributable builds and the future mobile app |
| Hosted app with a server | Short share links, but server hosting, accounts and ongoing cost; more than file-based sharing needs | Rejected |

Distribution options considered: single file only (no hosting, but unreliable on phones), **single file plus a free static hosted copy (chosen by the user)**, hosted copy only.

## 7. Screens

All screens are responsive, designed phone-first and scaling up to desktop. Dark, original visual theme.

### 7.1 Setup

```
┌──────────────────────────────────────┐
│ Districts: [12 ▾]  Per District: [2 ▾]│
│ [Randomize all] [Import] [Export]    │
├──────────────────────────────────────┤
│ DISTRICT 1                           │
│ ┌────┐ Name [__________]             │
│ │img │ Gender (M) (F) (NB)           │
│ └────┘ [Upload] [Image URL]          │
│ ┌────┐ Name [__________]  ...        │
├──────────────────────────────────────┤
│ DISTRICT 2 ...                       │
├──────────────────────────────────────┤
│              [ START ]               │
└──────────────────────────────────────┘
```

- Number of Districts (default 12) and tributes per District (default 2) are configurable. Minimum total: 2 tributes. Suggested limits: 1–24 Districts, 1–4 per District.
- **Name** — free text. Blank names are filled with a random name at Start.
- **Gender** — Male / Female / Nonbinary. Used for pronouns only (he/him, she/her, they/them). No effect on gameplay.
- **Image** — upload a picture, or paste an image URL. Uploads are center-cropped and resized to a small square (about 256px, JPEG) so files stay small. With no image, show a generated placeholder (initials on a colored background).
- **Randomize** — per tribute and for the whole roster; fills names, genders and placeholder images.
- The current setup auto-saves in the browser (IndexedDB, since images can exceed localStorage limits) and is restored on return.
- **Games and replays in progress also auto-save** after every phase, and on startup the app offers "Resume your Games?". Phones often reload background tabs (e.g. when switching apps to share a file), so without this a long Games could be lost before it can be exported. This requires the whole engine state, including the random-number generator's position, to be serializable. *(Builder's call.)*
- If browser storage is unavailable (some browsers restrict it for local files or private windows), the app still runs, just without auto-save, and says so once. *(Builder's call.)*

### 7.2 Game

```
┌──────────────────────────────────────┐
│ DAY 2 · AFTERNOON        18 remain   │
├──────────────────────────────────────┤
│ [img][img] Ava and Kai search the    │
│            riverbank for fish.       │
│ [img]      Mira finds a coil of rope │
│            in an abandoned camp.     │
│ [img][img] Theo ambushes Lena. She   │
│            does not survive.  ☠      │
├──────────────────────────────────────┤
│ [Tributes]              [PROCEED ▸]  │
└──────────────────────────────────────┘
```

- Each phase shows a header (Day N · Phase, number remaining) and a list of event cards with the portraits of everyone involved and the event text. Death events are visually marked.
- **Proceed** advances to the next phase. The user always controls the pace.
- After each Night, a **Fallen Tributes** screen shows the portraits of everyone who died that day ("N cannon shots"), or notes that no cannons sounded.
- A **Tributes** panel shows everyone alive or dead (dead ones greyed), with their District. It shows no hidden state such as items or health, to keep some mystery. *(Builder's call.)*
- Arena-wide events and the Feast get a distinct header (e.g. "Arena Event: Wildfire").

### 7.3 Victor and Stats

- **Victor** screen: portrait, name, District, kills, days survived.
- **Stats**: placement order (1st to last), kills per tribute, cause of death and who killed them, the day and phase of death, days survived, alliances formed (members, when formed, how they ended).
- Buttons: **Export recording**, **Play again (same setup)**, **Back to setup**.

## 8. Sharing

Both shared items are JSON files. Uploaded images are embedded as data URLs; image URLs are stored as URLs (the recipient needs internet access, and the link must still work).

Every file contains `{ type, formatVersion, appVersion, ... }`.

### 8.1 Setup file (`<name>.setup.json`)

Contains the District/tribute counts and each tribute's name, gender and image. Importing it replaces the current setup. Games then run randomly as usual.

**Text code:** when a setup has no uploaded images (URLs or placeholders only), it can also be copied as a compact text code (compressed + base64) and pasted into an Import box. Setups with uploaded images are too large for this; the UI explains that the file is needed.

### 8.2 Recording file (`<name>.recording.json`)

Exported from the Victor/Stats screen once a session is complete. It contains the cast **and the complete generated story**: every phase, every event's rendered text and participants, deaths, and final stats.

Importing a recording enters **Replay mode**: the same Game screens, stepped through with Proceed, showing exactly what the original player saw. Nothing is re-simulated, so recordings stay identical even after future versions change the event pool. Replay mode is clearly labeled and offers "Skip to results".

### 8.3 Mobile path

Files are produced through one export abstraction. On the web it triggers a download. In a future Capacitor app it would use the native share sheet. Import uses a file picker in both cases.

## 9. Simulation engine

### 9.1 Tribute state

| Field | Purpose |
|---|---|
| `id`, `name`, `gender`, `district`, `image` | Identity (from setup) |
| `alive`, `deathInfo` | Day/phase, cause, killer |
| `health` | `healthy` → `injured` → `critical`. Untreated `critical` can die from wounds |
| `hunger`, `thirst` | Phases since last ate/drank. High values weaken the tribute and can kill |
| `inventory` | Weapons (e.g. knife, spear, bow, axe, trident, slingshot) and supplies (food, water, medicine, rope, sleeping bag, etc.) |
| `zone` | Current arena area |
| `allianceId` | Current alliance, or none |
| `grudges` | Tributes they want revenge on (e.g. whoever killed their ally) |
| `kills` | Count and victim list |

### 9.2 Arena zones

The arena has a handful of named zones (e.g. Cornucopia, Forest, River, Hills, Caves, Meadow). Every tribute has a current zone. Tributes interact only with others in the same zone. Movement happens through events ("heads for the hills"). Allies move together. Zones make the story consistent ("the tribute hiding in the caves" stays there until they leave) and control how often tributes meet.

### 9.3 Alliances

- An alliance is a group of 2+ tributes formed by an event. District partners are more likely to ally.
- **Allies appear together:** in each phase, an alliance acts as one unit and appears in one event that involves every member. The event is either internal to the group (sharing food, keeping watch) or the group against others. This continues until an event changes it.
- Alliances end through events: splitting up amicably, a quarrel, betrayal (one ally kills or abandons another), or death reducing them to one member.
- Betrayal becomes more likely as fewer tributes remain.
- If every remaining tribute is in the same alliance, it must break ("only one can go home").

### 9.4 Phase resolution

1. Group living tributes into **units**: solo tributes, plus one unit per alliance.
2. Shuffle the units. Each unit not yet used this phase picks an event: a solo/internal event, or an interaction with one or more other unused units in the **same zone**.
3. Choose events by weighted random from **eligible** templates, i.e. templates whose preconditions hold given current state.
4. Apply each event's effects immediately, so later events in the same phase see the updated state.
5. **Invariant:** every living tribute appears in exactly one event per phase. Dead tributes appear in none.
6. At end of phase, apply passive effects: hunger and thirst tick, untreated wounds may worsen.

### 9.5 Event templates (data-driven)

Each template declares:

- **Phases** it can appear in (morning, afternoon, night, opening, arena event, feast).
- **Roles**: e.g. actor, target, group, with counts.
- **Preconditions**: e.g. actor has a ranged weapon, target is not an ally, actor is injured, has food, alliance size ≥ 3, actor holds a grudge against target.
- **Weight**, optionally modified by game state, e.g. lethal events become more likely as days pass.
- **Effects**: kill, injure, heal, give/take/consume item, move zone, form/join/leave/break alliance, add grudge, record kill.
- **Text** with placeholders for names and pronouns, e.g. `{A} hands {B} the last of {A.his} water.` Pronouns resolve per tribute (he/she/they, with correct verb agreement for "they").

Target content at launch: **at least 150 templates**, spread across categories:

- Uneventful / flavor: day and night variants
- Survival: finding food or water, building shelter, foraging, hunting
- Items: finding, crafting, stealing, losing
- Injury and recovery: injuries, using medicine
- Social: forming alliances, splitting up, quarrels, reconciliations, betrayals
- Combat: ambushes, fights, standoffs, revenge
- Deaths: combat, traps, environment, wounds, starvation, dehydration
- Sponsor gifts
- Arena events
- The Feast
- The opening Cornucopia scramble

Night events skew toward camping, sleeping, watching the sky and night ambushes.

### 9.6 Special phases

- **Opening (Day 1 Morning):** the Cornucopia scramble. Every tribute either grabs supplies, flees, or fights. This phase has a high death rate. Survivors are distributed into zones.
- **Arena events:** from Day 2, with a modest chance per phase and never two in a row, an arena-wide hazard replaces the normal phase. Examples: wildfire, flood, fog, swarm of mutated creatures, earthquake, freezing night. Each unit gets an event from that hazard's own pool (escape, get hurt, die, help someone). Hazards may push tributes into new zones.
- **The Feast:** happens once, when roughly a third of tributes remain. Supplies are offered at the Cornucopia; tributes choose to go (risky, with rewards) or stay away.
- **Sponsor gifts:** occasional events delivering food, medicine or a weapon, more likely when a tribute is in need.

### 9.7 Pacing and ending

- The Games last as long as they last; there is no fixed day count.
- Lethality ramps up gently over time.
- **Stall breaker:** if no one has died for a while (e.g. 3 consecutive phases) or few tributes remain spread across zones, the Gamemakers herd tributes together, e.g. by closing zones or with a hazard pushing everyone to one area. This raises the chance of encounters.
- **Guaranteed victor:** an event that would leave zero tributes alive is ineligible. The Games end the moment one tribute remains.
- **Hard safety cap:** if the Games reach a very high day count (e.g. 30), the final convergence is forced.

### 9.8 Randomness

The engine takes an injectable random-number generator. In the app it is seeded randomly and the seed is never shown to the user. Tests use fixed seeds so results are reproducible. The generator's internal state must be serializable (e.g. a small PRNG such as mulberry32 or sfc32) so an in-progress Games can be saved and resumed exactly (§7.1).

## 10. Testing

Automated tests (Vitest) cover the engine and file formats:

- Thousands of simulated Games with varied cast sizes, asserting that:
  - every Game ends with exactly one victor;
  - dead tributes never appear again;
  - every living tribute appears exactly once per phase;
  - allies appear together;
  - item usage matches inventory;
  - Games stay under the safety cap.
- Every event template is exercised at least once in tests and renders with no unresolved placeholders. Pronoun rendering is correct for all three genders.
- Setup file, setup text code and recording file each round-trip exactly (export → import → identical).
- Recording replay shows the same phases and events as the original session.

UI is verified by running the app in the browser.

## 11. Project layout (suggested)

```
hunger-games-simulator/
  docs/specs/            this document
  src/engine/            pure TS: state, phase resolution, templates, effects
  src/engine/events/     event template data, by category
  src/io/                setup + recording formats, text code, export/import
  src/ui/                screens and components (DOM)
  src/main.ts
  tests/
  index.html
  vite.config.ts
```

## 12. Left to the builder

- All event text (original, PG-13), names list for Randomize, arena zone names.
- Exact weights, ramp rates and probability tuning, within the rules above.
- Visual styling within the "dark, original, phone-first" direction.
- Exact file-size and image-compression settings.
- Copy and labels throughout the UI.
