# Hunger Games Simulator

A text-based Hunger Games simulator that runs in the browser. Build a cast of tributes, one set per District, with a name, gender and picture for each. Press **Begin the Games** and watch the Games unfold, morning, afternoon and night, until one victor remains.

The simulation keeps real state for every tribute, so the story stays consistent from phase to phase:

- Allies appear together until something splits them up.
- Wounds can turn into infections.
- Weapons have to be found before they can be used.
- Hunger and thirst build up over time.
- Grudges lead to revenge.

## Sharing

- **Share a setup.** Use **Export** to save a `.setup.json` file, or **Copy code** for a short text code. Codes only work for setups without uploaded photos. Whoever loads it gets your exact cast, but their Games play out differently.
- **Share a recording.** When the Games end, use **Export recording** to save a `.recording.json` file. Anyone who opens it with **Watch a recording** steps through exactly the same Games you saw.

## Development

You'll need [Node.js](https://nodejs.org) 26 (LTS).

```sh
npm install        # once
npm run dev        # local development server
npm test           # run the test suite
npm run build      # hosted web app -> dist/
npm run build:single   # one self-contained HTML file -> dist-single/hunger-games-simulator.html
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

`npm run build:single` produces `dist-single/hunger-games-simulator.html`. It's one file with everything inside, so you can email it or put it on a USB stick. It opens in any desktop browser and works offline.

Phones often won't run an HTML file opened from email or a files app, so send phone users the hosted link instead. Some browsers block storage for files opened from disk. The app still works in that case, but it shows a notice that autosave is off.

## A note on the name

"The Hunger Games" is a trademarked franchise. That's fine for a personal fan project. If you ever release this in an app store, give it an original name.
