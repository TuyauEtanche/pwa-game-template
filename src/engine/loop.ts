/** Fixed-step game loop: the game runs at the same speed on 60 Hz and 120 Hz screens. */
export function createStepper(step: number, update: (seconds: number) => void, maxFrame = 0.25) {
  let pending = 0
  return {
    advance(elapsed: number) {
      // A long stall is cut off instead of being replayed all at once
      pending += Math.min(Math.max(elapsed, 0), maxFrame)
      while (pending >= step - 1e-9) {
        update(step)
        pending -= step
      }
    },
    reset() {
      pending = 0
    },
  }
}

export function createLoop(update: (seconds: number) => void, render: () => void) {
  const stepper = createStepper(1 / 120, update)
  let frame = 0
  let last: number | null = null
  const tick = (now: number) => {
    stepper.advance(last === null ? 0 : (now - last) / 1000)
    last = now
    render()
    // Requested last, so an error stops the loop (and the crash screen shows)
    frame = requestAnimationFrame(tick)
  }
  return {
    start() {
      if (frame) return
      last = null
      stepper.reset()
      frame = requestAnimationFrame(tick)
    },
    stop() {
      cancelAnimationFrame(frame)
      frame = 0
    },
  }
}
