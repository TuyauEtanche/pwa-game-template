import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'

const template = readFileSync(new URL('../src/engine/sw.template.js', import.meta.url), 'utf8')

function load(cacheNames: string[]) {
  const listeners: Record<string, (event: unknown) => void> = {}
  const deleted: string[] = []
  const self = {
    addEventListener: (type: string, fn: (event: unknown) => void) => (listeners[type] = fn),
    skipWaiting: vi.fn(),
    clients: { claim: vi.fn() },
  }
  const caches = { keys: async () => cacheNames, delete: async (name: string) => deleted.push(name) }
  const source = template.replace('__GAME_ID__', '"tap"').replace('__BUILD__', '"2.0.0:abc"').replace('__PRECACHE__', '[]')
  new Function('self', 'caches', source)(self, caches)
  const run = async (type: string, extra: object = {}) => {
    let done: unknown
    listeners[type]!({ waitUntil: (p: unknown) => (done = p), ...extra })
    await done
  }
  return { self, deleted, run }
}

describe('service worker', () => {
  it("deletes only this game's old caches", async () => {
    const sw = load([
      'tap:precache:1.0.0:old',
      'tap:precache:2.0.0:abc',
      'tap-deluxe:precache:1.0.0:x',
      'other:precache:1.0.0:x',
      'chrupipe-shell-v1',
    ])
    await sw.run('activate')
    expect(sw.deleted).toEqual(['tap:precache:1.0.0:old'])
  })
  it('waits for the player before taking over', async () => {
    const sw = load([])
    expect(template.match(/skipWaiting\(\)/g)).toHaveLength(1)
    await sw.run('message', { data: { type: 'OTHER' } })
    expect(sw.self.skipWaiting).not.toHaveBeenCalled()
    await sw.run('message', { data: { type: 'SKIP_WAITING' } })
    expect(sw.self.skipWaiting).toHaveBeenCalled()
  })
})
