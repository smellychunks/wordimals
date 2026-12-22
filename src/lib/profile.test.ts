import { displayName, isValidName, normalizeName, sameProfile } from './profile'

test('case and spacing do not matter', () => {
  expect(sameProfile('Sam & Alex', '  sam   &  ALEX ')).toBe(true)
  expect(sameProfile('Sam', 'Sama')).toBe(false)
})

test('special characters are allowed and kept', () => {
  expect(isValidName("Mom & Dad's")).toBe(true)
  expect(isValidName('José 🦊')).toBe(true)
  expect(displayName('  Mom   &  Dad ')).toBe('Mom & Dad')
})

test('unicode forms are equivalent', () => {
  expect(normalizeName('José')).toBe(normalizeName('José'))
})

test('empty, control-character and overlong names are rejected', () => {
  expect(isValidName('   ')).toBe(false)
  expect(isValidName('a\u0000b')).toBe(false)
  expect(isValidName('x'.repeat(41))).toBe(false)
  expect(isValidName('x'.repeat(40))).toBe(true)
})
