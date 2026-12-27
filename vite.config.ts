/// <reference types="vitest/config" />
import { execSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import config from './game.config.ts'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }
/** APP_VERSION is only for the update test, which needs an "old" build. */
const version = process.env.APP_VERSION ?? pkg.version

function commitHash(): string {
  const fromEnv = process.env.GIT_SHA ?? process.env.GITHUB_SHA
  if (fromEnv) return fromEnv.slice(0, 7)
  try {
    return execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return 'nogit'
  }
}
const commit = commitHash()

const manifest = () =>
  JSON.stringify(
    {
      name: config.name,
      short_name: config.name,
      id: './',
      start_url: './',
      scope: './',
      display: 'standalone',
      orientation: config.orientation,
      theme_color: config.themeColor,
      background_color: config.backgroundColor,
      icons: [
        { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
        { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    null,
    2,
  ) + '\n'

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')

const listFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? listFiles(join(dir, e.name)) : [join(dir, e.name)]))

/** Page title and manifest from game.config.ts, and a service worker that precaches every output file. */
function gameShell(): Plugin {
  let outDir = ''
  return {
    name: 'game-shell',
    configResolved(c) {
      outDir = resolve(c.root, c.build.outDir)
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url?.endsWith('/manifest.webmanifest')) return next()
        res.setHeader('content-type', 'application/manifest+json')
        res.end(manifest())
      })
    },
    transformIndexHtml(html, context) {
      return html
        .replaceAll('%PLATFORMS%', config.platforms)
        // The dev server never turns a device away, so any game can be worked on at a computer
        .replaceAll('%BLOCK%', context.server ? 'off' : 'on')
        .replaceAll('%GAME_NAME%', escapeHtml(config.name))
        .replaceAll('%THEME_COLOR%', config.themeColor)
        .replaceAll('%BACKGROUND_COLOR%', config.backgroundColor)
        .replaceAll('%ACCENT_COLOR%', config.accentColor)
        .replaceAll('%ORIENTATION%', config.orientation)
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: manifest() })
    },
    // closeBundle: public/ has been copied by now, so the folder holds every output file
    closeBundle() {
      const files = listFiles(outDir)
        .map(f => relative(outDir, f).split('\\').join('/'))
        .filter(f => f !== 'sw.js')
        .sort()
      const entries = files.map(f => [f, 'sha256-' + createHash('sha256').update(readFileSync(join(outDir, f))).digest('base64')])
      const template = readFileSync(new URL('./src/engine/sw.template.js', import.meta.url), 'utf8')
      const build = createHash('sha256').update(template + JSON.stringify(entries)).digest('hex').slice(0, 8)
      const sw = template
        .replace('__GAME_ID__', JSON.stringify(config.id))
        .replace('__BUILD__', JSON.stringify(`${version}:${commit}:${build}`))
        .replace('__PRECACHE__', JSON.stringify(entries))
      writeFileSync(join(outDir, 'sw.js'), sw)
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [gameShell()],
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __COMMIT__: JSON.stringify(commit),
  },
  // css.include: tests read style.css as text, and vitest blanks CSS otherwise
  test: { include: ['tests/**/*.test.ts'], css: { include: [/style\.css/] } },
})
