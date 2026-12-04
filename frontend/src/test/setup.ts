import '@testing-library/jest-dom/vitest'

// API navigateur absentes de jsdom, utilisées par framer-motion et le routeur.
class IO {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() { return [] }
}
globalThis.IntersectionObserver ??= IO as unknown as typeof IntersectionObserver
window.scrollTo = (() => {}) as typeof window.scrollTo
window.matchMedia ??= ((q: string) => ({
  matches: false, media: q, onchange: null,
  addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false,
})) as unknown as typeof window.matchMedia
// Le routeur crée des Request avec l'AbortSignal de jsdom, refusé par le fetch natif de Node.
const NativeRequest = globalThis.Request
globalThis.Request = class extends NativeRequest {
  constructor(input: RequestInfo | URL, init?: RequestInit) {
    const { signal: _s, ...rest } = init ?? {}
    super(input, rest)
  }
} as typeof Request
