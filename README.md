# The Reaping

The Reaping is a text-based Hunger Games simulator that runs in the browser. Build a cast of tributes, one set per District, with a name, gender and picture for each. Press **Begin the Games** and watch the Games unfold, morning, afternoon and night, until one victor remains.

The simulation keeps real state for every tribute, so the story stays consistent from phase to phase:

- Allies appear together until something splits them up.
- Wounds can turn into infections.
- Weapons have to be found before they can be used.
- Hunger and thirst build up over time.
- Grudges lead to revenge.


## Watching the Games

Each phase is told in sections, one per tribute or alliance, with 1–3 actions that build on each other. When tributes meet, the encounter gets its own section and plays out step by step: how they find each other, the fight, and what happens after.

- **Tap Continue** to reveal the next section. Fights reveal one step per tap, so every twist lands on its own.
- **Skip** shows the rest of the current phase at once.
- **Autoplay** reveals steps on a timer (Slow, Normal or Fast) and runs until the victor is crowned. Your choice is remembered on that device.
- Nothing is spoiled early: the "remain" count, the Tributes panel and portraits only show deaths once you reach them.
- If you close the page, **Resume** brings you back to the exact step you were on.


## Sharing

- **Share a setup.** Use **Export** to save a `.setup.json` file, or **Copy code** for a short text code. Codes only work for setups without uploaded photos. Whoever loads it gets your exact cast, but their Games play out differently.
- **Share a recording.** When the Games end, use **Export recording** to save a `.recording.json` file. Anyone who opens it with **Watch a recording** steps through exactly the same Games you saw.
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
| `docs/` | Design spec and implementation plan |


## Sending the single file

`npm run build:single` produces `dist-single/the-reaping.html`. It's one file with everything inside, so you can email it or put it on a USB stick. It opens in any desktop browser and works offline.

Phones often won't run an HTML file opened from email or a files app, so send phone users the [hosted link](https://goldmerry.github.io/the-reaping/) instead. Some browsers block storage for files opened from disk. The app still works in that case, but it shows a notice that autosave is off.
