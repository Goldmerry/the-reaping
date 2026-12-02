# Sponsors (Betting): Design

Status: approved 2026-12-02 · Project 3 of the roadmap in `docs/HANDOFF.md`

## 1. Intent

Friends playing together on **one device** each pick the tribute they think will win before the Games start. Each picker is called a **Sponsor**. During the Games everyone can see who sponsors whom, so Sponsors root for their own pick and against everyone else's. At the end, a reveal shows who called the victor and how far every other pick got.

It's a party feature for a group around one screen. It is optional, and solo play is unchanged.

## 2. Goals, non-goals, anti-goals

**Goals**
- A **Sponsors** switch on the setup screen. It is **off by default** and remembered on that device.
- When it's on, a **Choose your Sponsors** step comes before the Games. Each Sponsor enters a name and picks a tribute.
- Picks are **public during the Games**: a sponsors strip, name tags on picked tributes, and notes on the Fallen screen. None of these may spoil anything.
- A **The Sponsors** reveal after the Victor screen.
- One round per Games. **Play again** asks for picks again, with the names kept.

**Non-goals (this project)**
- Betting on recordings, or on Games watched from a file.
- Picks in setup files, setup codes or recordings.
- Scores that carry over between Games, points or odds.
- **Sponsor aid** (a future idea, recorded in §9).

**Anti-goals (a failure even if it works)**
- Any spoiler. A ✕ or a "Sam's pick" Fallen note appearing before that death has been revealed counts.
- Solo play changing when Sponsors is off. No extra steps and no new clutter.
- Changes to the simulation, its pacing or the golden replays. Sponsors are presentation only.
- Picks leaking into exported files.

## 3. Approaches considered

- **A. Sponsors belong to the live session (chosen).** The list is stored on the live `Session`, which is saved on the device, so Resume keeps it. Screens read it together with the existing spoiler-free `aliveAt`. The engine, `GameState`, file formats and the golden replays are untouched. Trade-off: the future aid feature will need to move Sponsors into the game state.
- **B. Sponsors inside `GameState` now.** This prepares for aid, but it changes the saved-game format, puts data in the engine that it doesn't use yet, and risks picks leaking into recordings. Rejected for now.
- **C. A separate device store outside the session.** This makes Resume and Play again harder to keep in step. Rejected.

The user chose **A**.

## 4. The experience

### Turning it on
- The setup screen gets a **Sponsors** switch, placed just after the Arena panel, with a one-line explanation: "Friends each pick a tribute to back before the Games begin."
- It is a **device preference** like Autoplay (`Prefs`), **not** part of `Setup`. Setup files and codes never carry it. It is off by default.

### Choose your Sponsors (only when the switch is on)

Pressing **Begin the Games** opens this screen instead of starting straight away:

```
 CHOOSE YOUR SPONSORS
 ┌ Sam ─────────── sponsors ── [portrait] Kai, District 4   ✎  ✕ ┐
 ┌ Priya ───────── sponsors ── [portrait] Kai, District 4   ✎  ✕ ┐
 [ + Add a Sponsor ]
 Name: [_______]   then tap a tribute:
 [portrait grid: the whole cast, with names and Districts]
 [ Back to setup ]   [ Skip ]                     [ Begin the Games ▶ ]
```

- **Number of Sponsors:** 1 to 12.
- **Names:** required, trimmed, at most 24 characters, and unique (compared ignoring case). Tribute names may be reused as Sponsor names.
- **Picks:** several Sponsors may pick the same tribute.
- **Begin the Games** is enabled once at least one Sponsor has a valid name and a pick. *Decision made for the user:* a row with a name but no pick means that person is sitting this Games out. Their row is dropped when the Games begin, and nobody has to delete it. A row with a pick but no valid name (blank, too long or duplicated) blocks Begin and shows why.
- **Remembered names (decision made for the user):** the names of all rows are saved to prefs when **Begin** is pressed, including people who sat out, so the next Choose your Sponsors screen starts with the same rows and no picks. Skip and Back don't change the remembered list. Removing a row with ✕ removes that name.
- **Skip** starts the Games with no Sponsors. **Back to setup** returns without starting.
- **Tribute names:** blank tribute names become random names only when the Games start (`newGame`). This screen must show the names the Games will use, so the cast must be resolved first. See §6.

### During the Games (when there are Sponsors)
1. **Sponsors strip:** shown under the session header on phase and Fallen screens. One chip per Sponsor: `Sam → Ava ●` while the pick is alive, `✕` once the pick is out. The state follows `aliveAt(session, screen, step)`, so a ✕ only appears once the death has been revealed. It wraps on phones and never scrolls sideways.
2. **Name tags:** in section headers, a picked tribute's name gets small tags naming its Sponsors, for example `Kai ·Priya·`. With several Sponsors the tags read `·Priya, Jo·`. The Tributes panel shows the same tags.
3. **Fallen screen:** a fallen tribute's card says "Sam's pick", or "Sam and Jo's pick". The Fallen screen already only shows revealed deaths.

### The Sponsors reveal
- **Order of screens:** a new screen comes after **Victor** and before **Stats**, only when the session has Sponsors. Autoplay stops at the Victor screen as it does today. The reveal is reached by the Victor screen's main button, which reads **The Sponsors** when there are Sponsors and **View stats** otherwise. The reveal then continues to Stats.
- **Content:**
  - every Sponsor who picked the victor, marked as a winner (🏆 "Priya picked Kai, the victor!");
  - if nobody did: "Nobody saw that coming.";
  - every other Sponsor in order of how far their pick got, using `GameStats.placements`, for example "Sam picked Ava: 4th, died Day 6" or "…died at the Cornucopia" for opening deaths;
  - Sponsors who share a pick share the line.

### Play again, Resume, replays
- **Play again (Sponsors on):** opens Choose your Sponsors with the previous names pre-filled and the picks cleared. *Decision made for the user:* the finished Games stays in place until **Begin** is pressed. **Back** from this screen returns to the finished Games' Victor screen, not to setup, so nothing is lost by changing your mind.
- **Starting from setup with Games in progress:** the existing "replace Games in progress?" check runs when **Begin the Games** is pressed on the setup screen, before the Sponsors screen opens. It doesn't run again on the Sponsors screen.
- **Resume:** brings back the Games with their Sponsors.
- **Replays:** watching a recording never shows the Sponsors step, strip, tags or reveal.
- **Exported recordings:** contain no Sponsor data.

## 5. Data

```ts
// src/session/session.ts
export interface Sponsor { name: string; tributeId: string }
// live session: { kind: 'live'; setup; game; cursor; step?; sponsors?: Sponsor[] }   (absent or [] = none)
// Screen gains { kind: 'sponsors' }, placed after 'victor' when the live session has sponsors.
```

- **Prefs** gains `sponsors: boolean` (default `false`) and `sponsorNames: string[]` (remembered names). `coercePrefs` fills both safely.
- **Old saved sessions** have no `sponsors` and load as none. `upgradeSession` keeps a valid `sponsors` array and drops entries whose `tributeId` isn't in the game.
- **`makeRecording`** is unchanged. It never reads the session, so picks can't leak.

## 6. Resolving the cast before picks

Today `newGame` fills blank tribute names with random ones, and `startLive` calls `newGame` and plays the first phase. Picks need the final names and ids before the Games begin.

**Decision made for the user:** build the game (`newGame`) when the Sponsors screen opens, but don't play any phase yet. Show the resolved cast from that `GameState`. On **Begin**, attach the Sponsors and play the first phase, exactly as `startLive` does today. On **Back to setup**, throw the game away.

The RNG sequence is therefore identical whether Sponsors is on or off, and the golden replays still hold. The seed is drawn when the Sponsors screen opens, which is the same moment the Games would have started without Sponsors. Going Back throws the game away, and the next attempt draws a new seed.

*Decision made for the user:* the unstarted game and the picks in progress live only in memory, as their own app view, and are **not saved**. A reload during picking returns to the setup screen. Remembered names survive because they're in prefs, but picks are lost, and blank tribute names get new random names next time. Picking takes a minute, and saving it would mean the session code has to handle Games with no phases.

## 7. Testing

- **Unit:**
  - Sponsor validation: names required, unique ignoring case, at most 24 characters, 1–12 Sponsors, a pick required;
  - `coercePrefs` defaults;
  - `upgradeSession` with and without sponsors, and with a sponsor whose tribute is unknown;
  - `screensOf` with and without sponsors;
  - reveal ordering and grouping.
- **Spoilers:** for a session with Sponsors, at every step of a played Games, a chip shows ✕ if and only if its pick is outside `aliveAt` at that step. A Fallen note appears only on the Fallen screen for that day.
- **UI:**
  - the switch is off by default and Begin goes straight to the Games;
  - with the switch on, Begin opens Choose your Sponsors;
  - Begin there is disabled until valid;
  - Skip starts without Sponsors;
  - the names shown on the Sponsors screen match the names the Games use, including random fills;
  - name tags and the strip appear;
  - Victor → The Sponsors → Stats;
  - Play again keeps the names and clears the picks;
  - Resume keeps the Sponsors;
  - replays show nothing Sponsor-related;
  - exported recordings contain no `sponsors`.
- **Regression:** the golden replays and the soaks are unchanged.

## 8. Left to the builder
- Exact copy beyond the strings given here, and the visual styling within the existing dark, phone-first look.
- How the name + tribute picker is laid out on a phone: tap a Sponsor row to edit it, then tap a tribute.
- Whether long Sponsor lists collapse in the strip on very small screens, for example "+3 more". The rule is no sideways scrolling.

## 9. Future idea (not this project): Sponsor aid
Recorded at the user's request, to be designed later:
- Sponsors earn the right to help their pick, for example by sending supplies or intel, once the pick reaches a milestone such as a number of kills or days survived.
- Different kinds of aid cost different amounts.
- The existing anonymous "sponsor" gift events stay, but only for tributes **no player sponsors**. Real players can't ferry their pick to a guaranteed win, so the balance holds.
- This will need Sponsors inside the game state (approach B) and engine hooks for aid.
