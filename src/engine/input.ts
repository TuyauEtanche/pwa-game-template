/** Pointer presses on the canvas, in CSS pixels from its top-left corner. */
export function onPress(element: HTMLElement, press: (x: number, y: number) => void) {
  element.addEventListener('pointerdown', event => {
    if (!event.isPrimary) return
    event.preventDefault()
    const box = element.getBoundingClientRect()
    press(event.clientX - box.left, event.clientY - box.top)
  })
}

/** iOS ignores user-scalable=no, so stop pinch, double-tap zoom and rubber-banding here. */
export function blockPageGestures(scrollable: HTMLElement) {
  const stop = (event: Event) => event.preventDefault()
  for (const type of ['gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(type, stop)
  document.addEventListener(
    'touchmove',
    event => {
      const inMenu = event.target instanceof Node && scrollable.contains(event.target)
      if (!inMenu || event.touches.length > 1 || scrollable.scrollHeight <= scrollable.clientHeight) event.preventDefault()
    },
    { passive: false },
  )
}
