/** Draws the placeholder icons (a target) as PNGs, with no dependencies. */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { crc32, deflateSync } from 'node:zlib'

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data])
  const out = Buffer.alloc(body.length + 8)
  out.writeUInt32BE(data.length, 0)
  body.copy(out, 4)
  out.writeUInt32BE(crc32(body), body.length + 4)
  return out
}

/** Opaque RGB: iOS paints transparent apple-touch icons black. */
export function targetPng(size, background, accent, scale) {
  const rings = [[1, rgb(accent)], [0.66, [255, 255, 255]], [0.33, rgb(accent)]]
  const rows = Buffer.alloc(size * (size * 3 + 1))
  let at = 0
  for (let y = 0; y < size; y++) {
    rows[at++] = 0
    for (let x = 0; x < size; x++) {
      const distance = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2)
      let color = rgb(background)
      for (const [ring, paint] of rings) {
        const cover = Math.min(1, Math.max(0, (size / 2) * scale * ring - distance + 0.5))
        color = color.map((c, i) => Math.round(c + (paint[i] - c) * cover))
      }
      for (const c of color) rows[at++] = c
    }
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(size, 0)
  header.writeUInt32BE(size, 4)
  header.set([8, 2, 0, 0, 0], 8)
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

export function writeIcons(root, background, accent) {
  const folder = join(root, 'public', 'icons')
  mkdirSync(folder, { recursive: true })
  // The maskable icon keeps the drawing inside the central 80% safe zone
  for (const [name, size, scale] of [['apple-touch-icon', 180, 0.8], ['icon-192', 192, 0.85], ['icon-512', 512, 0.85], ['maskable-512', 512, 0.65]]) {
    writeFileSync(join(folder, `${name}.png`), targetPng(size, background, accent, scale))
  }
}
