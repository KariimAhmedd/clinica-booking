import '@fontsource-variable/instrument-sans'
import '@fontsource/instrument-serif/400.css'
import './styles/global.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { warmUpLiveData } from './api/client'
import { App } from './App'

async function startMockApi() {
  try {
    const { startMockWorker } = await import('./mocks/browser')
    await startMockWorker()
  } catch (error) {
    // Without the worker the API calls fail and the app shows its error states.
    console.error('Mock API failed to start', error)
  }
}

// Vite replaces VITE_API_MODE at build time, so a live build leaves out the mock API and
// its demo data entirely: everything comes from Medcare through /api.
if (import.meta.env.VITE_API_MODE === 'live') {
  warmUpLiveData()
} else {
  await startMockApi()
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
