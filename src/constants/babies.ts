import { bucketByLength } from './buckets'

// Names for young animals. Plurals are fine where they keep a length stocked.
const BABY_WORDS = [
  // 3 letters
  'cub',
  'pup',
  'kid',
  'kit',

  // 4 letters
  'calf',
  'colt',
  'foal',
  'lamb',
  'fawn',
  'joey',
  'cubs',
  'pups',

  // 5 letters
  'chick',
  'filly',
  'puppy',
  'bunny',
  'kitty',
  'owlet',
  'larva',
  'lambs',
  'fawns',
  'joeys',

  // 6 letters
  'kitten',
  'piglet',
  'cygnet',
  'heifer',
  'pullet',
  'chicks',
  'calves',
  'owlets',

  // 7 letters
  'gosling',
  'tadpole',
  'leveret',
  'kittens',
  'puppies',
  'piglets',
  'bunnies',
]

export const BABIES_BY_LENGTH = bucketByLength(BABY_WORDS)
