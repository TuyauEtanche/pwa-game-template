/** Small synthesized sounds, so there are no audio files to load. */
export function createAudio(muted: boolean) {
  let context: AudioContext | null = null
  const resume = () => {
    // Refused outside a user gesture; the next tap tries again
    if (context && context.state !== 'running') context.resume().catch(() => {})
  }
  const unlock = () => {
    context ??= new AudioContext()
    resume()
  }
  // Safari counts the end of a touch as a user gesture, not pointerdown
  for (const type of ['touchend', 'pointerup', 'click', 'keydown']) document.addEventListener(type, unlock, true)

  return {
    muted,
    // iOS can leave a context broken after the background, so the next tap makes a new one
    release() {
      context?.close().catch(() => {})
      context = null
    },
    beep(frequency: number, seconds: number) {
      if (this.muted || !context || context.state !== 'running') return
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      oscillator.frequency.value = frequency
      gain.gain.setValueAtTime(0.2, context.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + seconds)
      oscillator.connect(gain).connect(context.destination)
      oscillator.start()
      oscillator.stop(context.currentTime + seconds)
    },
  }
}
