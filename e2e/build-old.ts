/** An older build of the game, to update from. dist/ (built beforehand) is the new one. */
import { execSync } from 'node:child_process'

export default function () {
  execSync('pnpm exec vite build --outDir .e2e/old --emptyOutDir', {
    stdio: 'pipe',
    env: { ...process.env, APP_VERSION: '0.0.1' },
  })
}
