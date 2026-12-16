/**
 * Vercel Function behind /api/* (vercel.json rewrites /api/<path> to /api/medcare?path=<path>).
 * The logic lives in server/medcareGateway.ts, shared with the Vite dev server.
 * Needs MEDCARE_RELAY_URL and APIFY_TOKEN in the project's environment variables.
 */
import { gatewayConfigFromEnv, handleApiRequest } from '../server/medcareGateway.js'

export default {
  fetch(request: Request): Promise<Response> {
    return handleApiRequest(request, gatewayConfigFromEnv(process.env))
  },
}
