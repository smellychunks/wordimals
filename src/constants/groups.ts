import { bucketByLength } from './buckets'

// Collective nouns: what a group of animals is called.
const GROUP_WORDS = [
  // 3 letters
  'pod',
  'den',

  // 4 letters
  'herd',
  'pack',
  'army',
  'hive',
  'wake',
  'nest',

  // 5 letters
  'flock',
  'swarm',
  'pride',
  'troop',
  'brood',
  'drove',
  'shoal',
  'cloud',
  'covey',
  'tower',
  'crash',
  'charm',

  // 6 letters
  'murder',
  'school',
  'gaggle',
  'colony',
  'litter',
  'clutch',
  'flight',
  'parade',
  'ambush',
  'dazzle',
  'cackle',
  'waddle',
  'troupe',
  'scurry',

  // 7 letters
  'rookery',
  'flutter',
  'caravan',
  'sounder',
  'company',
  'clowder',
]

export const GROUPS_BY_LENGTH = bucketByLength(GROUP_WORDS)
