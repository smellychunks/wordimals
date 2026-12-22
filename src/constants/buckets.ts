export const MIN_WORD_LENGTH = 3
export const MAX_WORD_LENGTH = 7

// Sort a flat word list into one bucket per supported length (3 to 7).
// Duplicates and words of other lengths are dropped.
export const bucketByLength = (words: string[]) => {
  const unique = Array.from(new Set(words))
  const buckets: Record<number, string[]> = {}
  for (let n = MIN_WORD_LENGTH; n <= MAX_WORD_LENGTH; n++) {
    buckets[n] = unique.filter((w) => w.length === n)
  }
  return buckets
}
