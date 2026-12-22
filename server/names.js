'use strict'
// Same rules as src/lib/profile.ts: a profile is a typed name; case, spacing
// and Unicode form don't matter, capitalization is kept for display.
const MAX_NAME_LENGTH = 40

const displayName = (name) =>
  String(name).normalize('NFKC').replace(/\s+/g, ' ').trim()

const normalizeName = (name) => displayName(name).toLocaleLowerCase('en-US')

const isValidName = (name) => {
  if (typeof name !== 'string' || name.length > MAX_NAME_LENGTH * 4)
    return false
  const d = displayName(name)
  return (
    d.length >= 1 &&
    Array.from(d).length <= MAX_NAME_LENGTH &&
    !/[\u0000-\u001f\u007f]/.test(d)
  )
}

module.exports = { MAX_NAME_LENGTH, displayName, normalizeName, isValidName }
