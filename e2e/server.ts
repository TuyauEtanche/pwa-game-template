/** Static server under a sub-path like GitHub Pages, with a switchable folder and an off switch. */
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join, normalize } from 'node:path'

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
}
const BASE = '/some-repo-name/'

export async function serve(folder = 'dist') {
  const state = { folder, down: false, broken: '' }
  const server = createServer(async (req, res) => {
    // Dropping the connection is what "offline" looks like to the service worker
    if (state.down) return req.socket.destroy()
    const path = new URL(req.url ?? '/', 'http://localhost').pathname
    const name = normalize(path.slice(BASE.length) || 'index.html')
    try {
      if (!path.startsWith(BASE) || name.startsWith('..') || (state.broken && name.startsWith(state.broken))) throw new Error()
      const body = await readFile(join(state.folder, name))
      res.writeHead(200, { 'content-type': TYPES[extname(name)] ?? 'application/octet-stream', 'cache-control': 'max-age=600' })
      res.end(body)
    } catch {
      res.writeHead(404).end()
    }
  })
  await new Promise<void>(done => server.listen(0, done))
  return {
    state,
    url: `http://localhost:${(server.address() as AddressInfo).port}${BASE}`,
    close: () => {
      server.closeAllConnections()
      server.close()
    },
  }
}
