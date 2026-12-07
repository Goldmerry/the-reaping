# Contributing to The Reaping

Thanks for helping! Bug reports, ideas, new events and fixes are all welcome. By taking part you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Reporting bugs and ideas

- **Bugs:** use the [Bug report form](https://github.com/Goldmerry/the-reaping/issues/new/choose). For a problem during a Games, export the recording at the end ("Export recording") and attach the `.recording.json` file. It lets anyone replay exactly what you saw.
- **Ideas:** use the Feature request form. Say what you'd like and why.
- **Security problems:** please don't open a public issue. See [SECURITY.md](SECURITY.md).

## What matters most: consistency

The Reaping tells a stateful story, so a contradiction is a bug. Any change should keep these true:

- Nobody acts after dying, or uses an item they never found.
- Allies appear together until something splits them up.
- No line contradicts the line before it.
- Nobody eats, drinks, tends a wound or settles in for the night twice in one turn.
- Wording fits the arena the Games is in. Nobody climbs a tree in the Frozen Wastes.
- Pronouns and verbs agree, including for tributes who use "they".

## Setting up

You'll need [Node.js](https://nodejs.org) 26 (LTS).

```sh
npm install
npm run dev      # local development server
npm test         # full test suite (about 40 s, including thousands of simulated Games)
npm run build    # hosted web app -> dist/
```

The simulation engine (`src/engine`) is plain TypeScript with no browser code. Keep it that way: a native mobile app may build on it later. All randomness goes through the engine's `Rng`, so Games can be saved, resumed and replayed exactly.

## Adding or changing events

Events are data in `src/engine/events/`. Each template has rules (who is involved, what changes, when it can happen) and text with placeholders:

- `{A}`, `{B}`, `{U}`, `{V}` are tributes or groups. Use `{A.their}`, `{A.them}` and so on for pronouns.
- Subject-led lines use `{A} {A#verbs|verb}`, for example `{A} {A#climbs|climb} a tree.`, so they read correctly for "he", "she" and "they".
- `{item}`, `{aItem}` and `{zone}` come from the template's effects.

A turn does each activity at most once (`src/engine/activities.ts`). Eating, drinking, tending wounds and sponsor gifts are worked out from a template's effects and tags. For anything else, set `activities`: `'night'` for a line that covers the whole night (sleeping, shivering, keeping watch), which also ends the turn; `'camp'` for making camp; `'snares'` for setting or checking snares. Set `opensSection: true` on a line that only makes sense first, such as waking up, and `wholeTurn: true` on one that fills the whole turn, such as being too feverish or exhausted to do anything else.

Every shared template must also read correctly in each arena. When a line doesn't fit an arena, add a version of it, or `null` to switch it off there, in `src/engine/events/arenaText/<arena>.ts`. Arena-only events go in `src/engine/events/arenaOnly.ts`.

You don't have to find mismatches by hand. `npm test` lists every line whose words don't fit an arena, every placeholder problem and every verb-agreement slip, then plays thousands of Games in every arena and pace to check that nothing contradicts itself.

## Pull requests

1. Fork the repository and create a branch from `main`.
2. Make your change, with tests for any new behaviour.
3. Run `npm test` and `npm run build`. Both must pass.
4. Open a pull request and fill in the template.

Keep pull requests focused on one change. If you change a file format (setups, codes, recordings, saves), files made by earlier versions must still load. The tests include old files for this.

By contributing, you agree that your contributions are licensed under the project's [MIT License](LICENSE).
