import { afterEach, describe, expect, it, vi } from 'vitest'
import { createAudio } from '../src/engine/audio'

afterEach(() => vi.unstubAllGlobals())

describe('audio after the app was in the background', () => {
  it('starts over with a new context on the next tap', () => {
    const made: { close: ReturnType<typeof vi.fn> }[] = []
    let tap = () => {}
    vi.stubGlobal('document', { addEventListener: (_type: string, fn: () => void) => (tap = fn) })
    vi.stubGlobal(
      'AudioContext',
      class {
        state = 'running'
        close = vi.fn(async () => {})
        suspend = async () => {}
        resume = async () => {}
        constructor() {
          made.push(this)
        }
      },
    )
    const audio = createAudio(false)
    tap()
    tap()
    expect(made).toHaveLength(1)
    audio.release()
    expect(made[0]!.close).toHaveBeenCalled()
    tap()
    expect(made).toHaveLength(2)
  })
})
