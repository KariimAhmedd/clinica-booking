import { setupServer } from 'msw/node'
import { handlers } from '../mocks/handlers'

/** The same mock API the browser demo uses, served in Node for tests. */
export const server = setupServer(...handlers)
