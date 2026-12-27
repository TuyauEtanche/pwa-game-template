/**
 * iOS can leave a Home Screen app shifted after a rotation: it draws in one place and reads touches in
 * another. Scrolling back to the top and laying the page out again is meant to bring them together.
 */
export function realignAfterRotation(root: HTMLElement) {
  const realign = () => {
    window.scrollTo(0, 0)
    root.style.height = '99%'
    void root.offsetHeight
    root.style.height = ''
  }
  let timer = 0
  const later = () => {
    clearTimeout(timer)
    // iOS reports the new size before it has finished turning
    timer = window.setTimeout(realign, 350)
  }
  window.addEventListener('orientationchange', later)
  window.addEventListener('resize', later)
}

/** The numbers that show a shifted or stale layout, for the menu */
export function describeScreen(canvas: HTMLCanvasElement) {
  const box = canvas.getBoundingClientRect()
  const view = window.visualViewport
  const round = Math.round
  return [
    `window ${window.innerWidth}×${window.innerHeight}`,
    `scroll ${round(window.scrollY)}`,
    `view ${round(view?.offsetTop ?? 0)}+${round(view?.height ?? 0)}`,
    `canvas ${round(box.top)}+${round(box.height)} (${canvas.height}px)`,
  ].join(' · ')
}
