import { readFileSync } from 'node:fs'
import { expect, test as base, type Page } from '@playwright/test'
import config from '../game.config'
import { serve } from './server'

const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }

const test = base.extend<{ server: Awaited<ReturnType<typeof serve>> }>({
  server: async ({}, use) => {
    const server = await serve()
    await use(server)
    server.close()
  },
})

/** Loads the app and waits until the service worker has precached it and controls the page */
async function install(page: Page, url: string) {
  await page.goto(url)
  await expect(page.locator('#app[data-phase=ready]')).toBeVisible()
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
}

const openMenu = (page: Page) => page.getByRole('button', { name: 'Menu' }).click()

/** Runs in the page: reads or writes one record of an IndexedDB database */
async function record(page: Page, database: string, value?: unknown) {
  return page.evaluate(
    async ([name, next]) => {
      const open = indexedDB.open(name as string, 1)
      open.onupgradeneeded = () => open.result.createObjectStore('saves')
      const db = await new Promise<IDBDatabase>(done => (open.onsuccess = () => done(open.result)))
      const transaction = db.transaction('saves', 'readwrite')
      const store = transaction.objectStore('saves')
      const request = next === null ? store.get('current') : store.put(next, 'current')
      await new Promise(done => (transaction.oncomplete = done))
      db.close()
      return request.result as unknown
    },
    [database, value ?? null] as const,
  )
}

test('plays without scrolling, errors or external requests', async ({ page, server }) => {
  const errors: string[] = []
  const external: string[] = []
  page.on('pageerror', error => errors.push(String(error)))
  page.on('request', request => {
    if (!request.url().startsWith(server.url) && !request.url().startsWith('blob:')) external.push(request.url())
  })
  await install(page, server.url)
  await expect(page).toHaveTitle(config.name)
  await page.locator('#canvas').click()
  await expect(page.locator('#app[data-phase=playing]')).toBeVisible()
  const sizes = await page.evaluate(() => {
    const canvas = document.querySelector('canvas')!
    return {
      pixels: canvas.width,
      css: canvas.getBoundingClientRect().width,
      ratio: devicePixelRatio,
      scrollable: document.documentElement.scrollHeight > innerHeight,
    }
  })
  expect(sizes.pixels).toBe(Math.round(sizes.css * sizes.ratio))
  expect(sizes.scrollable).toBe(false)
  await openMenu(page)
  await expect(page.locator('#app[data-phase=paused]')).toBeVisible()
  await expect(page.locator('#version')).toHaveText(new RegExp(`^v${version} · \\w+$`))
  for (const button of await page.locator('button:visible').all()) {
    const box = (await button.boundingBox())!
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44)
  }
  expect(errors).toEqual([])
  expect(external).toEqual([])
})

test('reloads while offline', async ({ page, server }) => {
  await install(page, server.url)
  server.state.down = true
  await page.reload()
  await expect(page.locator('#app[data-phase=ready]')).toBeVisible()
  await openMenu(page)
  await expect(page.locator('#version')).toContainText(`v${version}`)
})

test('updates from an old version only when tapped, keeping other games', async ({ page, server }) => {
  server.state.folder = '.e2e/old'
  await install(page, server.url)
  await record(page, `${config.id}:db`, { schemaVersion: 2, data: { bestScore: 5, rounds: 1 } })
  await record(page, 'other-game:db', { keep: true })
  await page.evaluate(async () => {
    await (await caches.open('other-game:precache:1')).put('./other', new Response('other'))
    await caches.open('unrelated-cache')
    localStorage.setItem('other-game:muted', '1')
  })

  server.state.folder = 'dist'
  await page.reload()
  await openMenu(page)
  const update = page.getByRole('button', { name: 'Update available' })
  await expect(update).toBeVisible()
  // Still the old version after another reload, until the player taps
  await page.reload()
  await openMenu(page)
  await expect(page.locator('#version')).toContainText('v0.0.1')
  await update.click()
  await openMenuAfterReload(page)

  await expect(page.locator('#version')).toContainText(`v${version}`)
  await expect(page.locator('#summary')).toHaveText('Best: 5 · Rounds: 1')
  const names = await page.evaluate(() => caches.keys())
  expect(names.filter(n => n.startsWith(`${config.id}:precache:`))).toEqual([expect.stringContaining(`:${version}:`)])
  expect(names).toEqual(expect.arrayContaining(['other-game:precache:1', 'unrelated-cache']))
  expect(await record(page, 'other-game:db')).toEqual({ keep: true })
  expect(await page.evaluate(() => localStorage.getItem('other-game:muted'))).toBe('1')
})

async function openMenuAfterReload(page: Page) {
  await expect(page.locator('#menu')).toBeHidden()
  await expect(page.locator('#app[data-phase=ready]')).toBeVisible()
  await openMenu(page)
}

test('migrates an old save', async ({ page, server }) => {
  await install(page, server.url)
  await record(page, `${config.id}:db`, { schemaVersion: 1, data: { best: 7 } })
  await page.reload()
  await openMenu(page)
  await expect(page.locator('#summary')).toHaveText('Best: 7 · Rounds: 0')
})

test('exports and imports a save', async ({ page, server }) => {
  page.on('dialog', dialog => dialog.accept())
  await install(page, server.url)
  await openMenu(page)
  const file = JSON.stringify({ gameId: config.id, schemaVersion: 2, data: { bestScore: 31, rounds: 9 } })
  await page.locator('#import-file').setInputFiles({ name: 'save.json', mimeType: 'application/json', buffer: Buffer.from(file) })
  await expect(page.locator('#status')).toHaveText('Save imported.')
  await expect(page.locator('#summary')).toHaveText('Best: 31 · Rounds: 9')
  // The share sheet cannot be automated: force the download path
  await page.evaluate(() => Object.defineProperty(navigator, 'canShare', { value: () => false }))
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export save' }).click()
  const exported = readFileSync(await (await download).path(), 'utf8')
  expect(JSON.parse(exported)).toEqual(JSON.parse(file))
})

test('shows a crash screen on an error', async ({ page, server }) => {
  await install(page, server.url)
  await page.evaluate(() => void setTimeout(() => { throw new Error('boom') }))
  await expect(page.getByRole('alert').getByRole('button', { name: 'Reload' })).toBeVisible()
})

test('shows a crash screen when the app script cannot load', async ({ page, server }) => {
  server.state.broken = 'assets'
  await page.goto(server.url)
  await expect(page.getByRole('alert').getByRole('button', { name: 'Reload' })).toBeVisible()
})

test('takes a tap from a second finger', async ({ page, server }) => {
  await install(page, server.url)
  await page.locator('#canvas').dispatchEvent('pointerdown', { isPrimary: false, button: 0, pointerId: 2, clientX: 100, clientY: 300 })
  await expect(page.locator('#app[data-phase=playing]')).toBeVisible()
})

test('does not rewrite the page every frame', async ({ page, server }) => {
  await install(page, server.url)
  const writes = await page.evaluate(async () => {
    let count = 0
    new MutationObserver(list => (count += list.length)).observe(document.getElementById('app')!, { attributeFilter: ['data-phase'] })
    await new Promise(done => setTimeout(done, 500))
    return count
  })
  expect(writes).toBe(0)
})

test('pauses while the phone is sideways', async ({ page, server }) => {
  test.skip(config.platforms === 'desktop', 'rotation is for phones')
  await install(page, server.url)
  await page.locator('#canvas').click()
  await page.setViewportSize({ width: 750, height: 340 })
  await expect(page.locator('#rotate')).toBeVisible()
  await expect(page.locator('#app[data-phase=paused]')).toBeAttached()
})

test('realigns the page after a rotation and reports the screen layout', async ({ page, server }) => {
  test.skip(config.platforms === 'desktop', 'rotation is for phones')
  await install(page, server.url)
  await page.evaluate(() => {
    const scroll = window.scrollTo.bind(window)
    window.scrollTo = ((x: number, y: number) => {
      document.body.dataset.realigned = `${x},${y}`
      scroll(x, y)
    }) as typeof window.scrollTo
  })
  const size = page.viewportSize()!
  await page.setViewportSize({ width: size.height, height: size.width })
  await page.setViewportSize(size)
  await expect(page.locator('body[data-realigned="0,0"]')).toBeAttached()
  await page.locator('#canvas').click({ position: { x: 100, y: 300 } })
  await openMenu(page)
  await expect(page.locator('#screen')).toContainText(`window ${size.width}×${size.height}`)
  await expect(page.locator('#screen')).toContainText('tap 100,300')
})

/** The supported platforms come from game.config.ts; set them here to test every choice on one build */
const setPlatforms = (page: Page, platforms: string) =>
  page.evaluate(async value => {
    document.documentElement.dataset.platforms = value
    // Two frames, so the game has noticed which overlay appeared or left
    for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame)
  }, platforms)

test('builds with the configured platforms', async ({ page, server }) => {
  await page.goto(server.url)
  await expect(page.locator('html')).toHaveAttribute('data-platforms', config.platforms)
  await expect(page.locator('html')).toHaveAttribute('data-block', 'on')
})

test('turns a touch device away from a desktop-only game', async ({ page, server }) => {
  test.skip(config.platforms === 'desktop', 'needs a touch profile')
  await install(page, server.url)
  await setPlatforms(page, 'desktop')
  await expect(page.locator('#no-mouse')).toBeVisible()
  await setPlatforms(page, 'both')
  await expect(page.locator('#no-mouse')).toBeHidden()
})

test.describe('with a mouse and keyboard', () => {
  test.use({ viewport: { width: 1280, height: 720 }, hasTouch: false, isMobile: false, deviceScaleFactor: 1 })

  test('turns a computer away from an iPhone-only game', async ({ page, server }) => {
    await install(page, server.url)
    await setPlatforms(page, 'iphone')
    await expect(page.locator('#no-touch')).toBeVisible()
    await page.keyboard.press('Space')
    await expect(page.locator('#app[data-phase=ready]')).toBeAttached()
  })

  test('keeps the play area in shape on a wide window', async ({ page, server }) => {
    test.skip(config.orientation === 'any', 'the game fills any shape')
    await install(page, server.url)
    await setPlatforms(page, 'both')
    const wanted = config.orientation === 'portrait' ? 9 / 16 : 16 / 9
    await expect.poll(async () => {
      const box = (await page.locator('#canvas').boundingBox())!
      return box.width / box.height
    }).toBeCloseTo(wanted, 2)
  })

  test('plays from the keyboard and pauses when the window loses focus', async ({ page, server }) => {
    await install(page, server.url)
    await setPlatforms(page, 'both')
    await page.keyboard.press('Space')
    await expect(page.locator('#app[data-phase=playing]')).toBeAttached()
    await page.evaluate(() => window.dispatchEvent(new Event('blur')))
    await expect(page.locator('#app[data-phase=paused]')).toBeAttached()
    await page.keyboard.press('Space')
    await expect(page.locator('#app[data-phase=playing]')).toBeAttached()
    await page.keyboard.press('Escape')
    await expect(page.locator('#menu')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.locator('#menu')).toBeHidden()
  })
})
