/** The demo game. Replace this folder to make a new game. */
import type { GameModule } from '../engine/types'
import * as rules from './rules'
import { saveSpec, type Save } from './save'

/** A tap this soon after a round ends is a late hit, not a request to play again */
const RESTART_DELAY = 0.6

export const game: GameModule<Save> = {
  saveSpec,
  summary: save => `Best: ${save.bestScore} · Rounds: ${save.rounds}`,
  create(host) {
    let state = rules.initialState()
    let overFor = 0
    let accent = ''
    return {
      get phase() {
        return state.phase
      },
      resize(width, height) {
        state = rules.resize(state, width, height)
      },
      update(seconds) {
        if (state.phase === 'over') overFor += seconds
        const before = state.phase
        state = rules.update(state, seconds)
        if (before === 'playing' && state.phase === 'over') {
          overFor = 0
          const save = host.readSave()
          host.writeSave({ bestScore: Math.max(save.bestScore, state.score), rounds: save.rounds + 1 })
          host.beep(220, 0.4)
        }
      },
      pointerDown(x, y) {
        if (state.phase === 'over' && overFor < RESTART_DELAY) return
        const before = state
        state = rules.tap(state, x, y, Math.random)
        if (state.score > before.score) host.beep(660, 0.08)
      },
      render(ctx) {
        const { width, height, phase, score, timeLeft, target } = state
        accent ||= getComputedStyle(document.documentElement).getPropertyValue('--accent')
        const text = (value: string, y: number, size: number) => {
          ctx.font = `600 ${size}px system-ui, sans-serif`
          ctx.fillText(value, width / 2, y)
        }
        ctx.clearRect(0, 0, width, height)
        ctx.textAlign = 'center'
        ctx.fillStyle = '#fff'
        if (phase === 'playing') {
          text(`${score}  ·  ${Math.ceil(timeLeft)}s`, 40, 24)
          for (const [radius, color] of [[1, accent], [0.66, '#fff'], [0.33, accent]] as const) {
            ctx.beginPath()
            ctx.arc(target.x, target.y, rules.TARGET_RADIUS * radius, 0, Math.PI * 2)
            ctx.fillStyle = color
            ctx.fill()
          }
          return
        }
        text(phase === 'over' ? `Score: ${score}` : 'Tap the target', height / 2 - 24, 32)
        text(phase === 'over' ? 'Tap to play again' : 'Tap to start', height / 2 + 24, 20)
        text(`Best: ${host.readSave().bestScore}`, height / 2 + 64, 16)
      },
    }
  },
}
