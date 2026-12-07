# The Reaping: Project Handoff

Last updated 2026-12-07, after Projects 1–3, the v1.2.0 release and the v1.2.1 consistency fixes, so work can continue in a fresh chat. Read this first, then `CLAUDE.md`, then the relevant spec in `docs/specs/`.

## 1. What this is

**The Reaping** is a text-based, Hunger Games-style battle royale simulator that runs in the browser. Users set up tributes per District (name, gender, picture), press **Begin the Games**, and watch a consistent, stateful story play out morning, afternoon and night until one victor remains.

- **Live site:** https://goldmerry.github.io/the-reaping/ (GitHub Pages, installable, works offline)
- **Repo:** https://github.com/Goldmerry/the-reaping (branch `main`)
- **Latest release:** v1.2.2 (more consistency fixes), https://github.com/Goldmerry/the-reaping/releases/tag/v1.2.2, after v1.2.1 (consistency fixes) and v1.2.0 (Sponsors). The user deleted v1.0.0 and v1.1.0 (releases and tags). Their notes are kept in `docs/release-notes/` for history.
- **License:** MIT, copyright Goldmerry (`LICENSE`). The app shows a small credit line ("The Reaping vX · Made by Goldmerry · Source on GitHub") at the bottom of the setup and Stats screens; keep it in every build (`src/ui/credit.ts`).
- **Local folder:** `E:\Projects\Claude Projects\hunger-games-simulator` (the folder still has the old name; the app is branded "The Reaping")

## 2. What the user cares about

- **Consistency is the top priority.** If two tributes ally, the next phase must show them together until something splits them. Nobody may act after dying, use an item they never found, or contradict the previous line. Prose quality (pronouns, verb agreement, no repetition, no contradictions) counts as part of consistency.
- **For solo play or with friends**, whichever the user picks.
- **Sharing has two forms, both file-based (no server):**
  - a setup file or short code: same cast, different random Games;
  - a recording: an exact replay of a finished Games.

  Seeds were explicitly dropped in favour of these.
- **A native mobile app may come later** (via Capacitor). The stack is TypeScript + Vite partly for this. Keep the engine DOM-free.
- **Brand:** "The Reaping". Don't reintroduce "Hunger Games Simulator" as the app name. In-game theme words (Districts, tributes, Cornucopia, "Begin the Games") are fine.
- **Credit:** the user is credited as **Goldmerry** (their GitHub name). Don't use their real name or email anywhere public.
- **Style of working the user has accepted:** design first (a short brainstorm, then a written spec they approve), then a written plan, then building it in this session ("Native" execution: one context, test-first, a ledger of decisions, then one fresh reviewer at the end and a fix pass). They like being told the decisions made on their behalf.

## 3. Standing instructions (also in `CLAUDE.md`)

- After committing to `main`, push to `origin` without asking. Push only `main` by default; never force-push. Run `npm test` before committing.
- Feature work happens on a branch. Merge it to `main` only when the user agrees, since that publishes to the live site.
- **To release:**
  1. `npm version X.Y.Z --no-git-tag-version`.
  2. Add `docs/release-notes/vX.Y.Z.md`.
  3. Commit and push `main`.
  4. `git tag vX.Y.Z && git push origin vX.Y.Z`.

  `.github/workflows/release.yml` then tests, builds and publishes the release with `the-reaping.html` and `the-reaping-web.zip`.
- **Git identity** is set repo-locally to the user's account email. The user knows it's public on GitHub; they were told how to switch to a no-reply address. Don't rewrite history.

## 4. Tech and layout

TypeScript (strict), Vite 8, Vitest 5 (+ happy-dom and fake-indexeddb), vite-plugin-pwa, vite-plugin-singlefile, Node 26 LTS. No UI framework.

| Path | What's in it |
|---|---|
| `src/engine/` | Pure, JSON-serializable simulation. `rng.ts` is a serializable sfc32 RNG, and all randomness goes through it. Other files: `types.ts`, `text.ts` (placeholders and pronoun rendering), `activities.ts` (what a turn may do only once), `effects.ts` (planEffects/applyEffects), `select.ts` (eligible options, weights), `turn.ts` (multi-action turns, encounters), `phase.ts`, `modes.ts` (opening, arena hazards, Feast, convergence, passive hunger/thirst/wounds), `game.ts` (`newGame`, `advance`), `stats.ts`, `setup.ts`, `catalog.ts` (zones, items, hazards), `conditions.ts`, `settings.ts` (GameSettings → GameRules, pace presets, level tables), `arenas.ts` (the four arenas: zone names, hazard pools and skins, intros, causes, tag weights, terrain-word lint; helpers `zoneName`, `templateText`, `availableIn`, `causeFor`) |
| `src/engine/events/` | About 330 data-driven event templates by category: opening, flavor, survival, items, injury, sponsor, feast, social, combat, deaths, final, arena, approach, aftermath, followup. `arenaOnly.ts` holds arena-only templates; `arenaText/<arena>.ts` holds each arena's wording for shared templates (id → text, or `null` to switch one off), merged in by `withArenaText` |
| `src/io/` | Setup files (format **2**, with settings; format 1 loads as defaults), setup text codes (`HGS2:` + deflate + base64url; `HGS1:` still loads), recordings (format **3**, with `arena` and `rules`; v1/v2 load as The Wilds), `legacy.ts` (upgrades v1 phases and old saved sessions), `persist.ts` (IndexedDB with memory fallback and a 2 s timeout) |
| `src/session/session.ts` | Turns a live game or a recording into screens (phase → Fallen after each night → Victor → The Sponsors, when there are Sponsors → Stats) and reveal `step`s within a phase. Spoiler-free `aliveAt`. `prepareGame` / `beginLive` split `startLive` so the Sponsors screen can show the resolved cast. Live sessions may carry `sponsors` |
| `src/session/sponsors.ts` | Sponsors (betting): roster validation, grouping by tribute, "Sam's pick" wording, reveal lines. Presentation only: never in the engine, setups, codes or recordings |
| `src/ui/` | Vanilla DOM screens. `app.ts` (views `setup` / `sponsors` / `session`, `AppCtx`), `setupScreen.ts`, `arenaPanel.ts` (Simple/Advanced arena settings), `sponsorsScreen.ts` (Choose your Sponsors; `ctx.pending`, memory only), `sessionScreens.ts` (header, Sponsors strip, footer, Continue/Next/Skip, autoplay), `gameScreen.ts` (sections, Sponsor tags), `fallenScreen.ts`, `victorScreen.ts`, `sponsorsReveal.ts`, `statsScreen.ts`, `tributesPanel.ts`, `autoplay.ts` (also the device `Prefs`: autoplay, speed, sponsors, sponsorNames), `credit.ts`, `styles.css` (dark, phone-first; animations are transform-only and never start hidden) |
| `tests/` | About 350 tests. `soak.test.ts` plays about 3,000 default Games across 8 cast shapes and checks invariants, pacing and a prose lint (`soakHelpers.ts`). `soak-<arena>.test.ts` (via `soakArena.ts`) soak each arena at every pace with pacing bands and a terrain lint. `golden.test.ts` (with `goldenData.ts`) replays two recorded default Games so any change to them is deliberate. It was re-recorded for the once-per-turn activity rule (§6, item 7). `sponsors.test.ts` covers Sponsor rules; Sponsor screens are in `ui.test.ts`. `fixtures/v1-*` are real files from before format changes |
| `docs/specs/` | The approved designs: the original simulator, multi-action turns, arenas and setup modes, Sponsors |
| `docs/release-notes/` | Notes for each release (the release workflow doesn't read them; they're pasted from here) |
| `docs/superpowers/plans/` | The implementation plans that were executed |
| `.github/` | `workflows/deploy.yml` (Pages, on push to `main`), `workflows/release.yml` (on `v*` tags), `ISSUE_TEMPLATE/` (bug report and feature request forms), `pull_request_template.md` |
| Repo root | `README.md`, `LICENSE` (MIT), `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md` (Contributor Covenant 2.1), `SECURITY.md` (supports the latest minor version only; update its table on each minor release) |

**Commands:** `npm run dev`, `npm test` (~40 s), `npm run build` (→ `dist/`), `npm run build:single` (→ `dist-single/the-reaping.html`).

## 5. How the simulation works (key rules)

- **Tribute state:** health (healthy → injured → critical), hunger and thirst counters, inventory (weapons and supplies), zone (cornucopia, forest, river, hills, caves, meadow), alliance, grudges and kills.
- **Phases:** Day 1 morning is the Cornucopia opening.
  - Random arena hazards from Day 2, never two in a row. Which hazards and how often come from `state.rules` (the arena's pool and the hazard frequency; Standard is 12% per phase). The Wilds' pool is wildfire, flood, fog, mutts, quake and freeze.
  - The Feast happens once, when about a third of the cast remains; everyone gathers at the Cornucopia.
  - "The Arena Shrinks" (convergence) after `rules.stallPhases` phases without a death (3 at Standard; never if Shrink is off), and always from Day 30.
  - When only one alliance is left, it must break up.
  - An event can never leave zero alive.
- **Turns (multi-action, v1.0.0):** units (solo tributes or alliances) act one at a time in a random order.
  - **Turn length:** normal phases take 1–3 actions (30/45/25%). Opening and Feast take 1. Hazards take 1, plus an optional `followUp`-tagged action.
  - **Encounters:** a meeting becomes a shared section (approach? → clash → aftermath?) and ends both sides' turns. Approaches and aftermaths happen in normal phases only. Clashes tagged `selfStaged` get no approach. Aftermaths read `ClashInfo` (deaths, injured, allied, itemsMoved, theft).
  - **Early end:** alliance-changing actions end the turn. A section never repeats the same template.
- **Text:** placeholders are `{A}`, `{U}`, `{A.their}`, `{A|sing|plur}` (pronoun agreement) and `{A#sing|plur}` (name agreement), plus vars `{item}`, `{aItem}` and `{zone}`. Follow-up actions refer to the section's subject by pronoun on the first mention only, with these exceptions:
  - the name is kept after a death in the section, or for "X and Y" openings, or for possessive openings;
  - a nonbinary tribute keeps their name unless every verb in the sentence agrees with "they";
  - in an alliance's section, "she/he" may refer back to the member the previous line opened with.

  Most subject-led templates use the `{A} {A#verbs|verb}` form; a content test enforces this.
- **Pacing (24 tributes):** Standard: the median final day is about 8, and about 25% die in the opening; the soaks pin a median of 6–9 and opening deaths of 20–35% in every arena. Quick ends around Day 5 (band 4–6) and Long around Day 11 (band 10–14).
- **Sponsors are presentation only.** They live on the live `Session` and in device `Prefs`, never in `GameState`, setups, codes or recordings, and they never change the simulation.

## 6. What's done

1. **Original build (v0.x):**
   - setup screen: Districts 1–24 × tributes 1–4, names, genders, photos or image links, Randomize, import/export, codes;
   - the full engine, 283 events, Fallen, Victor and Stats screens;
   - recordings, resume after reload;
   - the PWA plus a single-file build, GitHub Pages deploy, and rebrand to The Reaping.
2. **Multi-action turns and presentation** (spec `docs/specs/2026-11-30-multi-action-turns-design.md`):
   - sections per tribute or alliance, and encounter sections with VS headers;
   - tap-to-reveal ("Section N of M", Continue/Next, Skip);
   - Autoplay with Slow, Normal and Fast, remembered per device;
   - spoiler-free counts and small animations;
   - recording format v2 with v1 conversion;
   - a reviewer pass and fixes, including the prose lint.
3. **Release v1.0.0**, with a reusable release workflow.
4. **Arenas and Simple/Advanced setup** (spec `docs/specs/2026-12-01-arenas-and-setup-modes-design.md`, plan `docs/superpowers/plans/2026-12-01-arenas-and-setup-modes.md`):
   - four arenas (The Wilds, Frozen Wastes, Volcanic Island, Flooded City) plus Random, each with its own zone names, wording, hazards (six new ones) and signature events;
   - Pace (Quick/Standard/Long) and Advanced controls (hazards, frequency, deadliness, alliances, Feast, Shrink);
   - settings travel in setup files, codes, saves and recordings; the default (Simple, Wilds, Standard) replays v1.0.0 Games exactly (golden test).
   - Merged to `main` and released as v1.1.0.
5. **Sponsors (betting)** (spec `docs/specs/2026-12-02-sponsors-design.md`, plan `docs/superpowers/plans/2026-12-02-sponsors.md`):
   - a **Sponsors** switch on the setup screen (device preference, off by default);
   - **Choose your Sponsors** before the Games on one device: up to 12 named Sponsors each back a tribute; a named row with no pick sits out; names are remembered;
   - picks are public during the Games (strip under the header, name tags in sections and the Tributes panel, "Sam's pick" on Fallen cards), never ahead of the reveal;
   - **The Sponsors** reveal after the Victor screen; Play again asks for new picks with names kept;
   - not in setup codes, files or recordings; replays show nothing Sponsor-related.
   - Released as v1.2.0.
6. **Credit, license and community files** (released with v1.2.0): the in-app credit line, the MIT `LICENSE`, issue forms, a pull request template, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md` and `SECURITY.md`. GitHub's Community Standards score is 100%.
7. **Consistency and text pass** (merged; released as v1.2.1):
   - a turn does each activity at most once: eat, drink, tend a wound and sponsor gift (from effects and tags), plus `night`, `camp` and `snares` set on templates. A `night` action (sleeping, shivering, keeping watch) also ends the turn, and `opensSection` lines ("wakes stiff", "at first light") only come first. This stops "drinks rainwater from a leaf … drinks at a spring" in one section;
   - verb agreement for "they" after an adverb ("and quietly cries") and "doesn't"; "spends the day resting" and "Sleet falls all day" no longer appear at night; the "but B wakes" theft sets its own scene;
   - soak lints for all of the above;
   - a Humanizer pass over event, UI and public doc text (specs, plans, release notes and the Code of Conduct were left as they are);
   - released as v1.2.2: `wholeTurn` lines ("drifts in and out of consciousness", "too exhausted to do anything but sit") are the only action in their section; a pair gets "A keeps watch while B sleeps"; the quarrel is over "who is pulling their weight", not food; Frozen and City have their own wording for the spring, and Frozen for resting in the shade.

## 7. Agreed roadmap: what's next

The three agreed projects are all done: Project 1 (multi-action turns), Project 2 (arenas and setup modes) and Project 3 (Sponsors), shipped in v1.2.0, and the consistency and text pass shipped in v1.2.1. **Nothing else is agreed yet.** In a new session, ask the user what's next; §8 lists ideas they've heard, including their own Sponsor-aid idea.

Any new feature should go through the same process: brainstorm and confirm the details, write a spec for approval, write a plan, build on a branch, review, merge on the user's OK.

### Project 2: Simple/Advanced setup modes + arena types (done, see §6)

The user asked for a **toggle on the setup screen**:
- a **"Simple"** mode limited to broad, easy-to-understand options;
- an **"Advanced"** mode allowing granular control per game.

Arena types (which hazards can occur and how often) are the first options to live in these modes.

My proposal, which the user accepted as the direction when agreeing the order. Confirm the details in the brainstorm:
- **Simple:**
  - pick an **arena preset**, e.g. Forest, Frozen Wastes, Volcanic Island, Flooded City. Each sets which hazards can appear, how often they strike, and possibly renames the zones (an ice arena with glaciers instead of a forest);
  - pick a **pace**: Quick, Standard or Long Games.
- **Advanced:** everything in Simple, plus:
  - turning individual hazards on or off;
  - setting hazard frequency;
  - fine-tuning pace (how deadly fights are, how often alliances form);
  - **tribute traits** could live here later (see §8).
- **Implementation notes (from before the build; kept for history, see §4–§6 for how it works now):**
  - Hazards were a fixed list in `catalog.ts` (`RANDOM_HAZARDS`, now The Wilds' pool).
  - `ARENA_CHANCE = 0.12` was in `modes.ts` (now `HAZARD_CHANCE.normal` in `settings.ts`).
  - The lethality ramp and weights are in `select.ts` `modifiedWeight`.
  - Zones are fixed in `catalog.ts`, and some templates guard on specific zones (river, hills, caves, meadow), so renaming zones means keeping zone IDs and changing only display names, or auditing those guards.
  - The arena and pace settings must be stored in the **setup** (and setup files and codes, so likely setup format 2 with v1 still accepted) and in the **GameState** (so recordings and resume stay exact).

### Project 3: Betting (done as "Sponsors", see §6)

The user chose: one device only, one round per Games, picks public during the Games, off by default, and the name "Sponsors".

## 8. Other ideas offered, not yet agreed

These were suggested to the user; only autoplay was built. Raise them again, don't assume them:
- **Tribute traits:** strength, stealth and charisma, set at setup or rolled, shifting odds. Probably an Advanced-mode feature.
- **Highlights:** a daily or end-of-Games recap (first kill, biggest betrayal, longest alliance).
- **Arena map:** a small map showing which zone each tribute is in.
- **Sponsor aid (the user's own idea, wanted in a future version):** Sponsors earn the right to help their pick, sending supplies or intel, once it reaches a milestone (a number of kills or days survived), with different costs for different aid. The anonymous "sponsor" gift events stay, but **only for tributes no player sponsors**, so real players can't ferry their pick to a guaranteed win. This needs Sponsors in the game state and engine hooks (spec `docs/specs/2026-12-02-sponsors-design.md` §9).

## 9. Known small gaps and notes

- An older cached copy of the app opening a save made by the new version may need a reload. Only backward compatibility is guaranteed.
- A follow-up "She…" can occasionally be ambiguous when the previous line ended on the other side of a fight. This follows the spec's pronoun rule.
- Some older event text has same-gender ambiguity ("He creeps into Skye's camp while he sleeps").
- Animations are covered by DOM tests, but nobody has watched them play in a visible browser pane yet: the pane was hidden during checks, which freezes animations.
- **Auditing story text:** dump multi-action sections from a dozen Games across all arenas (a throwaway vitest file that plays Games and writes `sec.actions` text with template ids to the scratchpad) and read a sample.
- **Deferred from reviews (minor):** a saved replay whose `arena` is invalid falls back to The Wilds but keeps its stored `rules` (nothing reads them during a replay).
- **Unconfirmed on GitHub:** whether the two YAML issue forms render (check https://github.com/Goldmerry/the-reaping/issues/new/choose while signed in), and whether private vulnerability reporting is switched on (Settings → Advanced Security), which `SECURITY.md` relies on.
- **Arena wording is enforced by tests, not by hand.** Adding or editing a template: run `npm test`; `content.test.ts` lists any line whose words don't fit an arena (`ARENAS[a].forbidden`), and each arena's soak lints the rendered text too. Fix it with an entry in `src/engine/events/arenaText/<arena>.ts`.
- **Regenerating the golden fixture:** `MAKE_GOLDEN=1 npx vitest run tests/golden.test.ts` also rewrites `tests/fixtures/v1-setup.json` and `v1-code.txt`, which must stay as real v1 files. Restore them afterwards with `git checkout tests/fixtures/v1-setup.json tests/fixtures/v1-code.txt`.
- **Tuning pace:** only the non-`normal` values in `settings.ts` may change; `normal` must stay `0.12` / `1` / `3` or the golden test fails. Set `SOAK_SUMMARY=<file>` when running the arena soaks to get the medians.

## 10. Environment gotchas (Windows)

- **Node path:** Node is at `C:\Program Files\nodejs`. In Git Bash, prefix `export PATH="/c/Program Files/nodejs:$PATH"`.
- **Shell escaping:** the Bash tool collapses `\\` to `\`, and quoted heredocs with backslashes or quotes have broken before. For multi-line edits, write a `.mjs` script with the file tool into the scratchpad and run it with `node`, or use the Edit tool.
- **Dev servers:** the browser pane's `preview_start` by name wants a `.claude/launch.json` inside the project, and there isn't one (configs `hgs-dev` / `hgs-preview` live in the parent folder `E:\Projects\Claude Projects\.claude\launch.json`). What works: run `npx vite --port 5173 --strictPort` in the background, then `preview_start` with `url: http://localhost:5173/`. Vite's hot reload sends the app back to the setup screen after edits; use **Resume** to continue a Games.
- **Hidden browser pane:** timers are throttled and animations frozen; check state with short JS calls.
- **GitHub CLI:** `gh` is not installed. Public GitHub API calls via `curl` work for checking Actions runs and releases. Pushing (branches and tags, including deleting a tag with `git push origin :refs/tags/vX`) works through Git Credential Manager. Anything needing a signed-in GitHub account (deleting a release, repo settings) has to be done by the user, or in the browser pane after they sign in there.
- **Running TypeScript ad hoc:** there's no `tsx`/`vite-node`, and Node can't run the sources directly (extensionless imports). Put a throwaway `tests/zz-*.test.ts` in place, run it with `npx vitest run <file>`, and delete it before committing.
- **Escaping in `.mjs` edit scripts:** inside a JS template literal `\'` becomes `'`, so a search for source text written as `doesn\'t` won't match. Use the Edit tool for lines with escaped quotes.
- **Deploys:** a push to `main` cancels any older Pages deploy still running, so a "cancelled" deploy right after a quick second push is normal; check the newest run.
- **No YAML parser** is installed (no Python, no `yaml` package), so issue-form YAML can't be checked locally.
