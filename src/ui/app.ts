/** Wires the engine, the game and the menu together. */
import config from '../../game.config'
import { createAudio } from '../engine/audio'
import { fitCanvas } from '../engine/canvas'
import { blockPageGestures, onPress } from '../engine/input'
import { createLoop } from '../engine/loop'
import { exportSave, importSave, openSaveStore, storageName } from '../engine/saves'
import type { GameModule } from '../engine/types'
import { watchUpdates } from '../engine/updates'
import { describeScreen, realignAfterRotation } from '../engine/viewport'

const element = <T extends HTMLElement = HTMLElement>(id: string) => {
  const found = document.getElementById(id)
  if (!found) throw new Error(`Missing #${id}`)
  return found as T
}

/** localStorage throws when storage is blocked; a setting is not worth a crash */
const setting = {
  get: (key: string) => {
    try {
      return localStorage.getItem(storageName(config.id, key))
    } catch {
      return null
    }
  },
  set: (key: string, value: string) => {
    try {
      localStorage.setItem(storageName(config.id, key), value)
    } catch {
      /* the setting lasts until the app closes */
    }
  },
}

export const versionLabel = `v${__APP_VERSION__} · ${__COMMIT__}`

export async function startApp<S>(module: GameModule<S>) {
  const app = element('app')
  const canvas = element<HTMLCanvasElement>('canvas')
  const menu = element('menu')
  const menuButton = element<HTMLButtonElement>('menu-button')
  const updateButton = element<HTMLButtonElement>('update')
  const soundButton = element<HTMLButtonElement>('sound')
  const fileInput = element<HTMLInputElement>('import-file')
  const status = element('status')
  element('version').textContent = versionLabel

  const saves = await openSaveStore(config.id, module.saveSpec)
  navigator.storage?.persist?.().catch(() => {})
  const audio = createAudio(setting.get('muted') === '1')
  const game = module.create({
    readSave: () => saves.data,
    writeSave: next => void saves.write(next),
    beep: (frequency, seconds) => audio.beep(frequency, seconds),
  })
  const ctx = fitCanvas(canvas, (width, height) => game.resize(width, height))

  let paused = false
  let crashed = false
  // Told by the browser when the overlay appears, instead of asking for the layout every step
  const covering = new Set<Element>()
  const overlays = new ResizeObserver(entries => {
    for (const { target, contentRect } of entries) {
      if (contentRect.width > 0) covering.add(target)
      else covering.delete(target)
    }
  })
  for (const id of ['rotate', 'no-touch', 'no-mouse']) overlays.observe(element(id))
  const blocked = () => !menu.hidden || covering.size > 0

  const draw = () => {
    game.render(ctx)
    const phase = paused ? 'paused' : game.phase
    if (app.dataset.phase !== phase) app.dataset.phase = phase
    if (!paused) return
    const { width, height } = canvas.getBoundingClientRect()
    ctx.fillStyle = '#000c'
    ctx.fillRect(0, 0, width, height)
    ctx.fillStyle = '#fff'
    ctx.textAlign = 'center'
    ctx.font = '600 24px system-ui, sans-serif'
    ctx.fillText('Paused · tap to resume', width / 2, height / 2)
  }
  const loop = createLoop(seconds => {
    if (blocked()) paused = game.phase === 'playing'
    else if (!paused) game.update(seconds)
  }, draw)

  const pause = () => {
    paused = game.phase === 'playing'
  }
  document.addEventListener('visibilitychange', () => {
    if (crashed) return
    if (document.visibilityState === 'hidden') {
      pause()
      loop.stop()
      audio.release()
    } else {
      loop.start()
    }
  })
  window.addEventListener('game-crash', () => {
    crashed = true
    loop.stop()
    audio.release()
  })

  realignAfterRotation(app)
  let lastTap = 'none'
  onPress(canvas, (x, y) => {
    lastTap = `${Math.round(x)},${Math.round(y)}`
    if (paused) paused = false
    else game.pointerDown(x, y)
  })
  blockPageGestures(menu)

  let updateReady = false
  const refreshMenu = () => {
    element('summary').textContent = module.summary(saves.data)
    soundButton.textContent = audio.muted ? 'Sound: off' : 'Sound: on'
    updateButton.hidden = !updateReady
    // Never reload in the middle of a round
    updateButton.disabled = game.phase === 'playing'
    updateButton.textContent = updateButton.disabled ? 'Update available (finish this round)' : 'Update available'
    status.textContent = saves.problem ?? ''
    element('screen').textContent = `${describeScreen(canvas)} · tap ${lastTap}`
  }

  const openMenu = () => {
    pause()
    menu.hidden = false
    refreshMenu()
  }
  const closeMenu = () => {
    menu.hidden = true
    // Otherwise Space would press the button that still has focus
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  }
  menuButton.addEventListener('click', openMenu)
  element('close').addEventListener('click', closeMenu)
  // Another window can take the keyboard while this one stays visible
  window.addEventListener('blur', pause)
  document.addEventListener('keydown', event => {
    if (crashed || covering.size > 0 || event.repeat) return
    if (event.key === 'Escape') {
      if (menu.hidden) openMenu()
      else closeMenu()
    } else if (event.code === 'Space' && menu.hidden) {
      event.preventDefault()
      if (paused) paused = false
      else if (game.phase !== 'playing') {
        const { width, height } = canvas.getBoundingClientRect()
        game.pointerDown(width / 2, height / 2)
      }
    }
  })
  soundButton.addEventListener('click', () => {
    audio.muted = !audio.muted
    setting.set('muted', audio.muted ? '1' : '0')
    refreshMenu()
  })

  element('export').addEventListener('click', async () => {
    const name = `${config.id}-save.json`
    const file = new File([exportSave(config.id, module.saveSpec, saves.data)], name, { type: 'application/json' })
    // The share sheet is the reliable way to get a file out of a Home Screen app
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] }).catch(() => {})
      return
    }
    const link = document.createElement('a')
    link.href = URL.createObjectURL(file)
    link.download = name
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
  })
  element('import').addEventListener('click', () => fileInput.click())
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0]
    fileInput.value = ''
    if (!file) return
    try {
      const data = importSave(config.id, module.saveSpec, await file.text())
      if (!confirm('Replace your progress with this save?')) return
      await saves.write(data)
      refreshMenu()
      status.textContent = saves.problem ?? 'Save imported.'
    } catch (error) {
      status.textContent = error instanceof Error ? error.message : String(error)
    }
  })

  loop.start()

  const updates = await watchUpdates(() => {
    updateReady = true
    menuButton.classList.add('has-update')
    if (!menu.hidden) refreshMenu()
  })
  updateButton.addEventListener('click', () => updates.apply())
}
