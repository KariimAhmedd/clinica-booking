import { rmSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { join, resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { loadEnv, type Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import { gatewayConfigFromEnv, handleApiRequest, type GatewayConfig } from './server/medcareGateway.ts'

/**
 * Serves /api/* from the same gateway the hosted site runs (server/medcareGateway.ts), so
 * `npm run dev:live` behaves like production. In demo mode the browser's mock API answers
 * first and these requests never reach the server.
 */
function medcareApi(gateway: GatewayConfig | null): Plugin {
  const middleware = async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    if (!req.url?.startsWith('/api/')) return next()
    try {
      const response = await handleApiRequest(
        new Request(new URL(req.url, 'http://localhost'), { method: req.method }),
        gateway,
      )
      res.statusCode = response.status
      response.headers.forEach((value, name) => res.setHeader(name, value))
      res.end(Buffer.from(await response.arrayBuffer()))
    } catch (error) {
      res.statusCode = 500
      res.end(String(error))
    }
  }
  return {
    name: 'medcare-api',
    configureServer: (server) => void server.middlewares.use(middleware),
    configurePreviewServer: (server) => void server.middlewares.use(middleware),
  }
}

/** Live builds never register the mock API, so its service worker isn't shipped either. */
function dropMockWorker(): Plugin {
  let outDir = 'dist'
  return {
    name: 'drop-mock-worker',
    apply: 'build',
    configResolved: (config) => void (outDir = resolve(config.root, config.build.outDir)),
    closeBundle: () => rmSync(join(outDir, 'mockServiceWorker.js'), { force: true }),
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const live = env.VITE_API_MODE === 'live'
  const gateway = gatewayConfigFromEnv(env)

  if (live && !gateway && process.env.VITEST !== 'true') {
    console.warn('\nLive mode needs MEDCARE_RELAY_URL and APIFY_TOKEN in .env.local (see .env.example).\n')
  }

  return {
    plugins: [react(), medcareApi(gateway), ...(live ? [dropMockWorker()] : [])],
    build: {
      // The largest chunk is the demo's doctor snapshot (src/mocks/fixtures), loaded
      // on demand with the mock API. It is about 56 kB gzipped; the app itself is far smaller.
      chunkSizeWarningLimit: 800,
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}', 'server/**/*.test.ts', 'relay/**/*.test.js'],
      // exFAT drives add "._name" metadata files next to every file.
      exclude: ['**/node_modules/**', '**/._*'],
      restoreMocks: true,
    },
  }
})
