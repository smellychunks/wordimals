// Decodes a sorted word list stored "front-coded": each entry is one character
// 0-9/A-E (how many leading letters it shares with the previous word) followed
// by the rest of the word.
export const decodeFrontCoded = (coded: string): string[] => {
  const words: string[] = []
  let prev = ''
  const re = /([0-9A-E])([a-z]*)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(coded))) {
    const shared = m[1] <= '9' ? +m[1] : m[1].charCodeAt(0) - 55
    prev = prev.slice(0, shared) + m[2]
    words.push(prev)
  }
  return words
}
