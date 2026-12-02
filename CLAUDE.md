# Project notes for Claude

**Start here in a new session:** read `docs/HANDOFF.md` (project status, user priorities, agreed roadmap, gotchas).

## Git workflow
- After committing to `main`, push it to `origin` (`git push origin main`) without asking first. The user has approved this standing instruction.
- Only push `main`. Leave other branches local unless asked.
- Run `npm test` before committing; don't push a red suite.
- Never force-push.

## Commands
- `npm run dev`: local dev server
- `npm test`: full test suite (includes ~3,000 default soak Games plus a soak per arena, ~40 s)
- `npm run build`: hosted PWA → `dist/` (GitHub Pages deploys this from `main` via `.github/workflows/deploy.yml`)
- `npm run build:single`: single self-contained HTML → `dist-single/the-reaping.html`

## Releases
- To publish an end-user release: `npm version X.Y.Z --no-git-tag-version`, add `docs/release-notes/vX.Y.Z.md`, commit and push `main`, then `git tag vX.Y.Z && git push origin vX.Y.Z`. `.github/workflows/release.yml` tests, builds and publishes the GitHub release with `the-reaping.html` and `the-reaping-web.zip` attached. The tag must match package.json.
