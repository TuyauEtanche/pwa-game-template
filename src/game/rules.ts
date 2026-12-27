/** Tap the target: pure rules, no DOM. */
import type { Phase } from '../engine/types'

export const ROUND_SECONDS = 20
/** 64 px across, above Apple's 44 px minimum */
export const TARGET_RADIUS = 32
/** Room kept at the top for the score and the menu button */
export const TOP_MARGIN = 72

export interface State {
  phase: Phase
  score: number
  timeLeft: number
  width: number
  height: number
  target: { x: number; y: number }
}

type Random = () => number

export const initialState = (width = 0, height = 0): State => ({
  phase: 'ready',
  score: 0,
  timeLeft: ROUND_SECONDS,
  width,
  height,
  target: { x: width / 2, y: height / 2 },
})

const between = (min: number, max: number, t: number) => min + Math.max(0, max - min) * t

function place(state: State, random: Random): State['target'] {
  return {
    x: between(TARGET_RADIUS, state.width - TARGET_RADIUS, random()),
    y: between(TOP_MARGIN + TARGET_RADIUS, state.height - TARGET_RADIUS, random()),
  }
}

export function resize(state: State, width: number, height: number): State {
  const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(v, max))
  const target =
    state.phase === 'playing'
      ? { x: clamp(state.target.x, TARGET_RADIUS, width - TARGET_RADIUS), y: clamp(state.target.y, TOP_MARGIN + TARGET_RADIUS, height - TARGET_RADIUS) }
      : { x: width / 2, y: height / 2 }
  return { ...state, width, height, target }
}

export function update(state: State, seconds: number): State {
  if (state.phase !== 'playing') return state
  const timeLeft = state.timeLeft - seconds
  return timeLeft > 1e-9 ? { ...state, timeLeft } : { ...state, timeLeft: 0, phase: 'over' }
}

export function tap(state: State, x: number, y: number, random: Random): State {
  if (state.phase !== 'playing') {
    const fresh = { ...initialState(state.width, state.height), phase: 'playing' as const }
    return { ...fresh, target: place(fresh, random) }
  }
  if (Math.hypot(x - state.target.x, y - state.target.y) > TARGET_RADIUS) return state
  return { ...state, score: state.score + 1, target: place(state, random) }
}
