import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, vi } from 'vitest'
import { resetApiSession } from '../api/client'
import { server } from './server'

// Browsers ignore focus() on anything inside an `inert` subtree (the page behind an open
// modal). jsdom doesn't implement inert, so model it; otherwise a focus bug that only
// shows up in real browsers would pass here.
// (Server and relay tests run in Node, where there is no DOM.)
if (typeof HTMLElement !== 'undefined') {
  const nativeFocus = HTMLElement.prototype.focus
  HTMLElement.prototype.focus = function focus(this: HTMLElement, options?: FocusOptions) {
    if (this.closest('[inert]')) return
    nativeFocus.call(this, options)
  }
}

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))

afterEach(() => {
  cleanup()
  server.resetHandlers()
  resetApiSession()
  vi.useRealTimers()
})

afterAll(() => server.close())
