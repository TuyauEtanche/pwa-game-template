#!/usr/bin/env node
/** Turns a copy of the template into a new game: node scripts/new-game.mjs <id> "<Name>" */
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { writeIcons } from './lib/icons.mjs'

const fail = message => {
  console.error(message)
  process.exit(1)
}
const [id, name, ...rest] = process.argv.slice(2)
if (!id || !name || rest.length) fail('Usage: node scripts/new-game.mjs <id> "<Name>"')
if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) fail('The ID takes lower-case letters, digits and single dashes, e.g. star-catcher.')
if (id === 'pwa-game-template') fail('Pick a new ID: games on one Pages origin must not share it.')
if (!name.trim() || name.length > 40 || /[\x00-\x1f]/.test(name)) fail('The name takes 1 to 40 printable characters.')

const root = fileURLToPath(new URL('..', import.meta.url))
const read = path => readFileSync(join(root, path), 'utf8')
const write = (path, text) => writeFileSync(join(root, path), text)

// An accent colour of its own, so the placeholder icons differ between games
const hue = createHash('sha256').update(id).digest()[0] / 256
const channel = offset => {
  const k = (offset + hue * 12) % 12
  return Math.round(255 * (0.65 - 0.3 * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0')
}
const accent = `#${channel(0)}${channel(8)}${channel(4)}`

const quoted = `'${name.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`
let config = read('game.config.ts')
for (const [key, value] of [['id', `'${id}'`], ['name', quoted], ['accentColor', `'${accent}'`]]) {
  const line = new RegExp(`^(  ${key}: )'(?:[^'\\\\]|\\\\.)*',$`, 'm')
  if (!line.test(config)) fail(`game.config.ts has no "${key}" line to replace.`)
  config = config.replace(line, (_, start) => `${start}${value},`)
}
write('game.config.ts', config)

const pkg = JSON.parse(read('package.json'))
pkg.name = id
pkg.version = '0.1.0'
write('package.json', JSON.stringify(pkg, null, 2) + '\n')

const date = new Date().toISOString().slice(0, 10)
write('CHANGELOG.md', `# Changelog\n\n## 0.1.0 - ${date}\n\n- ${name} created from pwa-game-template.\n`)
write('README.md', `# ${name}\n\nAn offline iPhone web game (PWA) on GitHub Pages.\n\n- Run: \`pnpm install\`, then \`pnpm dev\`\n- Check: \`pnpm typecheck && pnpm test && pnpm build && pnpm e2e\`\n- Game code: \`src/game/\`. Setup and Pages: \`docs/NEW_GAME.md\`. Rules: \`CLAUDE.md\`.\n`)

const background = config.match(/backgroundColor: '(#[0-9a-fA-F]{6})'/)[1]
writeIcons(root, background, accent)
console.log(`${name} (${id}) is ready at 0.1.0. Next: docs/NEW_GAME.md`)
