# New game from this template

Replace `<id>`, `<Name>` and `<owner>`. The ID is lower-case with dashes, unique among your Pages games, and never changes after release.

## 1. Create the repository
On the template's GitHub page: **Use this template** > **Create a new repository**. Name it `<id>`.
Private repositories can publish to Pages only on GitHub Pro, Team or Enterprise. The site is public either way.

## 2. Copy settings the template does not carry over
1. **Settings > Pages > Build and deployment > Source: GitHub Actions.**
2. **Settings > Rules > Rulesets > New ruleset > New branch ruleset**: name `main`, Enforcement **Active**,
   target **Include default branch**, enable **Restrict deletions**, **Block force pushes**,
   **Require a pull request before merging** (0 approvals) and **Require status checks to pass** with the check `check`.
   The check can be picked after CI has run once. Private repositories need GitHub Pro or higher.
3. **Settings > General**: enable **Automatically delete head branches** if you want.

## 3. Name the game
```bash
git clone https://github.com/<owner>/<id> && cd <id>
git config user.email "<your GitHub noreply address, from Settings > Emails>"
pnpm install --frozen-lockfile
git switch -c feature/new-game
node scripts/new-game.mjs <id> "<Name>"
pnpm typecheck && pnpm test && pnpm build
git add -A && git commit -m "Create <Name>" && git push -u origin feature/new-game
```
Open a PR to `main`, wait for CI, merge. The site is `https://<owner>.github.io/<id>/`.

## 4. Build the game
Set `platforms` in `game.config.ts` to `'iphone'` (touch screens), `'desktop'` (mouse and trackpad) or `'both'`.
`pnpm dev` never turns a device away; use `pnpm build && pnpm preview` to see the message.
Replace `src/game/` (keep the `game` export of `index.ts`, see `src/engine/types.ts`) and its tests
`tests/rules.test.ts` and the save cases in `tests/saves.test.ts`. The e2e tests expect the demo's
tap-to-start, menu summary and save shape: update them with your game. Replace the icons in `public/icons/`.

## 5. Install on iPhone
Open the site in Safari > Share > **Add to Home Screen**. Open it once online; then it works offline.
