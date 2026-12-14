// The page's only way to the pipeline. Inside the exe, Electron's preload exposes window.gpc.
// In a plain browser (npm run dev) there is no pipeline: we fall back to the labelled sample file.
// Contract for the data: ../../../CONTRACT.md
import sample from '../../../fixtures/prices.sample.json'
import sites from '../../../sites.json'

const gpc = typeof window !== 'undefined' ? window.gpc : undefined

export const inExe = Boolean(gpc)

const sampleResult = () => ({ data: sample, origin: 'sample', saved_at: null })

export async function latest() {
  if (!gpc) return sampleResult()
  return gpc.latest()
}

export async function loadSample() {
  return gpc ? gpc.sample() : sampleResult()
}

// Inputs the pipeline accepts (from sites.json, bundled at build time).
export const options = {
  products: sites.products.map((p) => ({ id: p.id, label: p.label, saved: Object.keys(p.replay_fixtures || {}) })),
  cards: sites.cards,
  defaults: sites.defaults,
}

// opts: { paid: "replay" | "live" | "off", product, card, pincode }
export async function runLookup(opts) {
  if (!gpc) return { error: 'Live lookups only run inside the desktop app (npm start in the project root).' }
  return gpc.runLookup(opts)
}

export function onLog(fn) {
  return gpc ? gpc.onLog(fn) : () => {}
}

export function openExternal(url) {
  if (gpc) return gpc.openExternal(url)
  window.open(url, '_blank', 'noopener,noreferrer')
}
