# Offline iPhone PWA game (GitHub Pages)

Vite, strict TypeScript, Canvas 2D, Vitest, pnpm, Node 22. No runtime dependencies, CDN or external requests.
The site is public: no secrets or personal information in code, commits or issues.

## Commands
- `pnpm install --frozen-lockfile`, `pnpm dev`
- `pnpm typecheck`, `pnpm test`, `pnpm vitest run <file>`, `pnpm build`
- `pnpm e2e` (needs `pnpm build` first). WebKit: `pnpm exec playwright install --with-deps webkit`.
  Without WebKit, `E2E_BROWSER=chromium pnpm e2e` is a partial check: report WebKit as NOT RUN.
- `pnpm icons` redraws the placeholder icons. `node scripts/new-game.mjs <id> "<Name>"` starts a game.

## Structure
- `game.config.ts`: ID, name, colours, orientation, platforms (`iphone`, `desktop`, `both`; `pnpm dev` never blocks). Manifest and title are generated from it.
- `src/game/`: the game. `rules.ts` is pure and tested; `save.ts` holds the save schema. A new game mostly replaces this folder.
- `src/engine/`: loop, input, canvas, audio, saves, updates, service worker template.
- `src/ui/`: menu and wiring. `index.html`: page and crash screen.
- `vite.config.ts`: generates the manifest and `sw.js`. `tests/`: unit. `e2e/`: browser.

## Gotchas
- All Pages games share one origin. Prefix every cache, database and localStorage key with `<game id>:`.
  Delete only `<id>:precache:` caches. Never change the ID of a released game: saves would be lost.
- Relative URLs only; the site lives under `/<repo>/`.
- No `skipWaiting()` on install: updates apply only when the player taps. iOS may still activate a
  waiting version after the app is fully closed; that cannot be prevented.
- Change the save shape: raise `saveSpec.version`, add one migration and a test. Never edit old migrations.
- Safari unlocks audio on `touchend`/`click`, not `pointerdown`. Close the audio context in the background. iOS ignores manifest orientation.
- After rotating, iOS can read touches away from where it draws (`src/engine/viewport.ts`).
- The share sheet, safe areas, silent switch and Home Screen install can only be checked on a real iPhone.

## Workflow
- `feature/*` -> PR -> `main`. Merging to `main` publishes to Pages, after CI passes. Never push to `main`.
- Every app change bumps `package.json` version (fix = patch, feature = minor) and `CHANGELOG.md` in the same PR.
- You may commit, push feature branches, open PRs and merge once checks pass, without asking.
  Merge with `gh pr merge --squash --match-head-commit <sha>`. Never `--admin`, never force-push.
- Ask before deleting things, changing repository visibility or adding runtime packages.
- New behaviour needs a test that fails without it.
- A skipped check is NOT RUN, never a pass. Never claim real-iPhone results without the owner's test.

## Tokens and reporting
- Read by grep or line range. Never read `node_modules/` or `dist/`. Do not paste whole logs or diffs.
- Keep replies short. After each deploy, give the URL, version and commit.
