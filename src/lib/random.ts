// A uniform number in [0, 1) from the browser's cryptographic generator, so
// every install and every page load draws from its own unpredictable source.
// Math.random is only the fallback for old environments without it.
export const secureRandom = (): number => {
  const c = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined
  if (c && typeof c.getRandomValues === 'function') {
    const buf = new Uint32Array(1)
    c.getRandomValues(buf)
    return buf[0] / 4294967296
  }
  return Math.random()
}
