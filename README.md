# The Reaping

The Reaping is a text-based Hunger Games simulator that runs in the browser. Build a cast of tributes, one set per District, with a name, gender and picture for each. Press **Begin the Games** and watch the Games unfold, morning, afternoon and night, until one victor remains.

The simulation keeps real state for every tribute, so the story stays consistent from phase to phase:

- Allies appear together until something splits them up.
- Nobody does the same thing twice in one turn: a tribute who drinks rainwater won't drink at a spring a moment later, and whoever beds down for the night stays down.
- Wounds can turn into infections.
- Weapons have to be found before they can be used.
- Hunger and thirst build up over time.
- Grudges lead to revenge.

## Choosing the arena

The **Arena** panel on the setup screen has two modes.

- **Simple** offers an arena and a pace.
  - Arenas:
    - **The Wilds**: the classic arena of forest, river, hills and caves.
    - **Frozen Wastes**: blizzards, avalanches and white wolves.
    - **Volcanic Island**: eruptions, tsunamis and steam vents.
    - **Flooded City**: collapsing buildings, storm surges and rat swarms.
    - **Random**: rolled when the Games begin.
  - Each arena has its own terrain, its own wording and its own hazards.
  - **Pace:** **Quick** (about 5 days with 24 tributes), **Standard** (about 8) or **Long** (about 11).
- **Advanced** adds finer controls:
  - which of the arena's hazards can strike;
  - how often hazards strike (Never to Chaos);
  - how deadly the Games are (Gentle to Bloodbath);
  - how often alliances form;
  - switches for **The Feast** and **The Arena Shrinks**. When The Arena Shrinks is switched off, it still happens from Day 30, so the Games always end.

  Changing a value marks the pace as **Custom**, and picking a pace resets the values it controls.

Simple always plays exactly what it shows. Your Advanced choices are remembered, but they only apply while Advanced is on.

## Sponsors

Playing with friends on one device? Turn on **Sponsors** on the setup screen. It's off by default, and the app remembers your choice.

- When you press **Begin the Games**, **Choose your Sponsors** lets each friend type their name and tap the tribute they're backing. Several Sponsors can back the same tribute. Anyone left without a pick sits that Games out. Names are remembered for next time.
- During the Games, everyone can see who's backing whom: a strip under the header shows each Sponsor's pick and whether it's still in the Games, and picked tributes carry their Sponsors' names in the story, the Tributes panel and on the Fallen screen. Nothing is shown before you reach it.
- After the Victor, **The Sponsors** reveals who called it, and how far every other pick got.
- **Play again** asks for new picks with the same names. Sponsors are for one device only: they aren't included in setup codes, files or recordings.

## Watching the Games

Each phase is told in sections, one per tribute or alliance, with 1–3 actions that build on each other. When tributes meet, the encounter gets its own section and plays out step by step: how they find each other, the fight, and what happens after.

- **Tap Continue** to reveal the next section. Fights reveal one step per tap.
- **Skip** shows the rest of the current phase at once.
- **Autoplay** reveals steps on a timer (Slow, Normal or Fast) and runs until the victor is crowned. Your choice is remembered on that device.
- Nothing is spoiled early: the "remain" count, the Tributes panel and portraits only show deaths once you reach them.
- If you close the page, **Resume** brings you back to the exact step you were on.


## Sharing

- **Share a setup.** Use **Export** to save a `.setup.json` file, or **Copy code** for a short text code. Codes only work for setups without uploaded photos. Whoever loads it gets your exact cast, arena and settings, but their Games play out differently. A Random arena stays random, so each friend rolls their own. Setup files and codes from earlier versions still load, as The Wilds at Standard pace.
- **Share a recording.** When the Games end, use **Export recording** to save a `.recording.json` file. Anyone who opens it with **Watch a recording** steps through exactly the same Games you saw.
  - Recordings keep their arena, so a Frozen Wastes replay shows Frozen Wastes names on any device.
  - Recordings made before sectioned phases still open; they replay with one action per section.
  - Recordings made with the current version need the current app. Anyone on an old copy of the single file should download the new one.


## Development

You'll need [Node.js](https://nodejs.org) 26 (LTS).

```sh
npm install        # once
npm run dev        # local development server
npm test           # run the test suite
npm run build      # hosted web app -> dist/
npm run build:single   # one self-contained HTML file -> dist-single/the-reaping.html
```

Project layout:

| Folder | What's in it |
|---|---|
| `src/engine` | The simulation: pure TypeScript, no browser code |
| `src/engine/events` | Every event the arena can produce, as data |
| `src/io` | Setup and recording files, setup codes, browser storage |
| `src/session` | Turns a live game or a recording into screens |
| `src/ui` | The screens (plain DOM, no framework) |
| `docs/` | Design specs, implementation plans and release notes |


## Sending the single file

`npm run build:single` produces `dist-single/the-reaping.html`. It's one file with everything inside, so you can email it or put it on a USB stick. It opens in any desktop browser and works offline.

Phones often won't run an HTML file opened from email or a files app, so send phone users the [hosted link](https://goldmerry.github.io/the-reaping/) instead. Some browsers block storage for files opened from disk. The app still works in that case, but it shows a notice that autosave is off.

## Contributing

Found a bug or have an idea? [Open an issue](https://github.com/Goldmerry/the-reaping/issues/new/choose). Pull requests are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md) for how to set up, add events and test. Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md). To report a security problem, see [SECURITY.md](SECURITY.md).

## License

The Reaping is created by [Goldmerry](https://github.com/Goldmerry) and released under the [MIT License](LICENSE). You're free to use, change and host it, including the downloadable builds. Keep the copyright and license notice with your copy, and please keep the small credit line in the app that links back here.
