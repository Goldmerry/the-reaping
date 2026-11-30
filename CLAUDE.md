# Project notes for Claude

## Git workflow
- After committing to `main`, push it to `origin` (`git push origin main`) without asking first. The user has approved this standing instruction.
- Only push `main`. Leave other branches local unless asked.
- Run `npm test` before committing; don't push a red suite.
- Never force-push.

## Commands
- `npm run dev`: local dev server
- `npm test`: full test suite (includes a ~3,000-game soak test, ~15s)
- `npm run build`: hosted PWA → `dist/` (GitHub Pages deploys this from `main` via `.github/workflows/deploy.yml`)
- `npm run build:single`: single self-contained HTML → `dist-single/hunger-games-simulator.html`
