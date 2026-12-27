import type { SaveSpec } from './types'

/** Every name is prefixed with the game ID: all Pages games share one origin. */
export const storageName = (gameId: string, what: string) => `${gameId}:${what}`

interface Stored {
  schemaVersion: number
  data: unknown
}

export function migrate<S>(spec: SaveSpec<S>, stored: unknown): S {
  if (typeof stored !== 'object' || stored === null) throw new Error('This is not a save.')
  const { schemaVersion, data } = stored as Partial<Stored>
  if (!Number.isInteger(schemaVersion) || schemaVersion! < 1) throw new Error('The save has no valid version.')
  if (schemaVersion! > spec.version) throw new Error('This save is from a newer version. Update the game first.')
  const migrated = spec.migrations.slice(schemaVersion! - 1).reduce((value, step) => step(value), data)
  if (!spec.isValid(migrated)) throw new Error('The save is damaged.')
  return migrated
}

export function exportSave<S>(gameId: string, spec: SaveSpec<S>, data: S): string {
  return JSON.stringify({ gameId, schemaVersion: spec.version, data }, null, 2) + '\n'
}

export function importSave<S>(gameId: string, spec: SaveSpec<S>, text: string): S {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('The file is not a save.')
  }
  if ((parsed as { gameId?: unknown } | null)?.gameId !== gameId) throw new Error('This save belongs to another game.')
  return migrate(spec, parsed)
}

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function openDatabase(gameId: string): Promise<IDBDatabase> {
  const req = indexedDB.open(storageName(gameId, 'db'), 1)
  req.onupgradeneeded = () => req.result.createObjectStore('saves')
  return request(req)
}

async function put(db: IDBDatabase, key: string, value: unknown) {
  const transaction = db.transaction('saves', 'readwrite')
  transaction.objectStore('saves').put(value, key)
  await new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onabort = transaction.onerror = () => reject(transaction.error)
  })
}

export interface SaveStore<S> {
  data: S
  /** Set when saving is off; the stored save is then left exactly as it is */
  problem: string | null
  write(next: S): Promise<void>
}

export async function openSaveStore<S>(gameId: string, spec: SaveSpec<S>): Promise<SaveStore<S>> {
  const store: SaveStore<S> = {
    data: spec.initial(),
    problem: null,
    async write(next) {
      this.data = next
    },
  }
  try {
    const db = await openDatabase(gameId)
    const stored: unknown = await request(db.transaction('saves').objectStore('saves').get('current'))
    if (stored !== undefined) {
      store.data = migrate(spec, stored)
      // Keep the old form before it is replaced
      if ((stored as Stored).schemaVersion < spec.version) await put(db, 'before-migration', stored)
    }
    const save = (data: S) => put(db, 'current', { schemaVersion: spec.version, data })
    await save(store.data)
    let queue = Promise.resolve()
    store.write = next => {
      store.data = next
      queue = queue.then(() => save(next)).catch(() => {
        store.problem = 'Saving failed. Export your save from this menu.'
      })
      return queue
    }
  } catch (error) {
    store.problem = `Progress is not being saved: ${error instanceof Error ? error.message : String(error)}`
  }
  return store
}
