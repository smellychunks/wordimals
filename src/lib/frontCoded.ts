// Decodes a sorted word list stored "front-coded": each entry is one character
// giving how many leading letters it shares with the previous word, followed by
// the rest of the word. 0-9/A-E mean 0-14 for a core word; F-T mean the same
// for a word outside the core list.
export const decodeFrontCoded = (coded: string) => {
  const all: string[] = []
  const core: string[] = []
  let prev = ''
  let i = 0
  while (i < coded.length) {
    const c = coded.charCodeAt(i)
    const n = c <= 57 ? c - 48 : c - 55
    let end = i + 1
    // lowercase letters are 97 and up, the count characters are all below
    while (end < coded.length && coded.charCodeAt(end) >= 97) end++
    prev = prev.slice(0, n % 15) + coded.slice(i + 1, end)
    all.push(prev)
    if (n < 15) core.push(prev)
    i = end
  }
  return { all, core }
}
