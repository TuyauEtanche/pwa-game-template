import { describe, expect, it } from 'vitest'
import { createStepper } from '../src/engine/loop'

describe('frame-rate independence', () => {
  it.each([30, 60, 120, 144])('runs one second of game time in one second at %i Hz', hz => {
    let time = 0
    const stepper = createStepper(1 / 120, seconds => (time += seconds))
    for (let i = 0; i < hz; i++) stepper.advance(1 / hz)
    expect(time).toBeCloseTo(1, 1)
  })
  it('does not replay a long stall', () => {
    let time = 0
    createStepper(1 / 120, seconds => (time += seconds)).advance(60)
    expect(time).toBeCloseTo(0.25)
  })
})
