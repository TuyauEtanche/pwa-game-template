import { describe, expect, it } from 'vitest'
import { initialState, resize, ROUND_SECONDS, tap, TARGET_RADIUS, update } from '../src/game/rules'

const random = () => 0.5
const playing = () => tap(initialState(390, 700), 0, 0, random)

describe('tap the target', () => {
  it('starts on the first tap without scoring', () => {
    expect(playing()).toMatchObject({ phase: 'playing', score: 0, timeLeft: ROUND_SECONDS })
  })
  it('scores a hit and ignores a miss', () => {
    const state = playing()
    const { x, y } = state.target
    expect(tap(state, x + TARGET_RADIUS, y, random).score).toBe(1)
    expect(tap(state, x + TARGET_RADIUS + 1, y, random).score).toBe(0)
  })
  it('ends when time runs out', () => {
    expect(update(playing(), ROUND_SECONDS)).toMatchObject({ phase: 'over', timeLeft: 0 })
  })
  it('keeps a touch-sized target on screen, also after a resize', () => {
    expect(TARGET_RADIUS * 2).toBeGreaterThanOrEqual(44)
    for (const t of [0, 0.999]) {
      const { target } = tap(initialState(390, 700), 0, 0, () => t)
      expect(target.x).toBeGreaterThanOrEqual(TARGET_RADIUS)
      expect(target.x).toBeLessThanOrEqual(390 - TARGET_RADIUS)
      expect(target.y).toBeLessThanOrEqual(700 - TARGET_RADIUS)
    }
    expect(resize(playing(), 120, 200).target.x).toBeLessThanOrEqual(120 - TARGET_RADIUS)
  })
})
