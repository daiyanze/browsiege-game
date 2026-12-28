// Who can be played in our games. A game picks from these and brings its own numbers.
/** The order is that of the sheet of small figures, one row each. New ones go to the end. */
export const CAST = [
  'badger', 'croc', 'fox', 'kangaroo', 'raccoon', 'goat', 'puffer', 'penguin', 'octopus',
  'bat', 'flamingo', 'snail', 'beaver', 'opossum', 'capybara', 'hamster', 'sloth', 'rooster',
  'elephant', 'chameleon', 'crab', 'shark', 'bee', 'gorilla', 'panda', 'rabbit', 'turtle',
  'frog', 'owl', 'peacock', 'spider', 'snake', 'duck', 'llama', 'pig', 'lion',
] as const;
export type HeroId = (typeof CAST)[number];
