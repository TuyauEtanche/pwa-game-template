/** Registers the service worker and reports a waiting version. Nothing changes until apply(). */
export async function watchUpdates(ready: () => void) {
  const none = { apply() {} }
  if (!('serviceWorker' in navigator)) return none
  const container = navigator.serviceWorker
  let requested = false
  // Only the tab that asked reloads, so no other tab is interrupted mid-game
  container.addEventListener('controllerchange', () => {
    if (requested) location.reload()
  })
  let registration: ServiceWorkerRegistration
  try {
    registration = await container.register('./sw.js', { updateViaCache: 'none' })
  } catch {
    return none
  }
  const report = () => {
    // No controller means this is the first install, not an update
    if (registration.waiting && container.controller) ready()
  }
  const follow = (worker: ServiceWorker | null) => worker?.addEventListener('statechange', report)
  registration.addEventListener('updatefound', () => follow(registration.installing))
  follow(registration.installing)
  report()
  const check = () => {
    // Fails when offline; the next return to the app tries again
    if (document.visibilityState === 'visible') registration.update().then(report).catch(() => {})
  }
  document.addEventListener('visibilitychange', check)
  window.addEventListener('pageshow', check)
  check()
  return {
    apply() {
      if (!registration.waiting) return
      requested = true
      registration.waiting.postMessage({ type: 'SKIP_WAITING' })
    },
  }
}
