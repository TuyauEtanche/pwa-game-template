/** Keeps the canvas sharp: its pixel size is its CSS size times the device pixel ratio. */
export function fitCanvas(canvas: HTMLCanvasElement, resized: (width: number, height: number) => void) {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D is not available')
  const fit = () => {
    const { width, height } = canvas.getBoundingClientRect()
    const ratio = window.devicePixelRatio || 1
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    resized(width, height)
  }
  new ResizeObserver(fit).observe(canvas)
  window.addEventListener('resize', fit)
  fit()
  return ctx
}
