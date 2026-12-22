// Profiles are just a typed name. Two spellings that differ only in case,
// spacing or Unicode form ("Mom & Dad", "mom  &  DAD") are the same profile.
// The server applies the same rule (server/names.js).

export const MAX_NAME_LENGTH = 40

// What the person typed, tidied: trimmed, inner whitespace collapsed,
// capitalization kept so it can be shown back to them.
export const displayName = (name: string) =>
  name.normalize('NFKC').replace(/\s+/g, ' ').trim()

// The identity of a profile: display form, lowercased.
export const normalizeName = (name: string) =>
  displayName(name).toLocaleLowerCase('en-US')

export const isValidName = (name: string) => {
  const d = displayName(name)
  // no control characters; everything else (& ' . - accents, emoji) is fine
  return (
    d.length >= 1 &&
    Array.from(d).length <= MAX_NAME_LENGTH &&
    // eslint-disable-next-line no-control-regex
    !/[\u0000-\u001f\u007f]/.test(d)
  )
}

export const sameProfile = (a: string, b: string) =>
  normalizeName(a) === normalizeName(b)
