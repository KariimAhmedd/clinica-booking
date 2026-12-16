import { setupWorker } from 'msw/browser'
import { handlers } from './handlers'

/**
 * Demo mode only: starts Mock Service Worker, which answers the app's API calls inside the
 * browser with Medcare's real response shapes. The app's API code is the same in both modes.
 */
export async function startMockWorker() {
  await setupWorker(...handlers).start({
    onUnhandledRequest: 'bypass',
    quiet: true,
    serviceWorker: { url: `${import.meta.env.BASE_URL}mockServiceWorker.js` },
  })
}
