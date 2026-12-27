import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { IDBFactory } from 'fake-indexeddb'
import { exportSave, importSave, migrate, openSaveStore, storageName } from '../src/engine/saves'
import { saveSpec } from '../src/game/save'

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory()
})

/** Reads or writes the raw stored record */
async function raw(gameId: string, key: string, value?: unknown): Promise<unknown> {
  const open = indexedDB.open(storageName(gameId, 'db'), 1)
  open.onupgradeneeded = () => open.result.createObjectStore('saves')
  const db = await new Promise<IDBDatabase>(done => (open.onsuccess = () => done(open.result)))
  const store = db.transaction('saves', 'readwrite').objectStore('saves')
  const request = value === undefined ? store.get(key) : store.put(value, key)
  const result = await new Promise(done => (request.onsuccess = () => done(request.result)))
  db.close()
  return result
}

describe('save migrations', () => {
  it('has one migration per schema step', () => {
    expect(saveSpec.migrations).toHaveLength(saveSpec.version - 1)
  })
  it('migrates a version 1 save and keeps the original', async () => {
    const old = { schemaVersion: 1, data: { best: 7 } }
    await raw('a', 'current', old)
    const store = await openSaveStore('a', saveSpec)
    expect(store.data).toEqual({ bestScore: 7, rounds: 0 })
    expect(await raw('a', 'current')).toEqual({ schemaVersion: 2, data: { bestScore: 7, rounds: 0 } })
    expect(await raw('a', 'before-migration')).toEqual(old)
  })
  it.each([
    ['from a newer version', { schemaVersion: 99, data: {} }],
    ['damaged', { schemaVersion: 2, data: { bestScore: 'x' } }],
  ])('leaves a save %s untouched', async (_name, stored) => {
    await raw('a', 'current', stored)
    const store = await openSaveStore('a', saveSpec)
    expect(store.problem).toMatch(/not being saved/)
    await store.write({ bestScore: 1, rounds: 1 })
    expect(await raw('a', 'current')).toEqual(stored)
  })
  it("does not touch another game's save", async () => {
    await raw('other', 'current', { schemaVersion: 1, data: { best: 3 } })
    await (await openSaveStore('a', saveSpec)).write({ bestScore: 9, rounds: 2 })
    expect(await raw('other', 'current')).toEqual({ schemaVersion: 1, data: { best: 3 } })
    expect((await openSaveStore('a', saveSpec)).data).toEqual({ bestScore: 9, rounds: 2 })
  })
})

describe('export and import', () => {
  const data = { bestScore: 12, rounds: 4 }
  it('round-trips', () => {
    expect(importSave('a', saveSpec, exportSave('a', saveSpec, data))).toEqual(data)
  })
  it("refuses another game's file and junk", () => {
    expect(() => importSave('b', saveSpec, exportSave('a', saveSpec, data))).toThrow(/another game/)
    expect(() => importSave('a', saveSpec, 'nope')).toThrow(/not a save/)
    expect(() => importSave('a', saveSpec, 'null')).toThrow(/another game/)
    expect(() => migrate(saveSpec, { schemaVersion: 0, data })).toThrow(/version/)
  })
})
