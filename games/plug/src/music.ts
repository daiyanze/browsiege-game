// Highlife from West Africa: two guitars that answer each other. It is our own.
import { band, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: band({
    loud: 0.87, bpm: 116, form: 'aABA', verses: {
      A: 'FM C6 A5 F5 A5:2 C6:3 | BbM D6 Bb5 F5 Bb5:2 D6:3 | CM C6 G5 E5 G5:2 C6:3 | FM A5 C6 A5 F5 C5:4 | FM F5 A5 C6 A5:2 F5:3 | BbM F5 Bb5 D6 C6:2 Bb5:3 | CM G5 E5 G5 Bb5:2 G5:3 | FM A5:2 F5:2 .:4',
      B: 'BbM D6:3 C6 Bb5:4 | FM C6:3 A5 F5:4 | CM E5 G5 C6:2 G5:4 | FM A5:4 C5:4 | BbM Bb5 D6 Bb5 F5 D5:4 | FM A5 C6 A5 F5 C5:4 | CM G5 Bb5 G5 E5 C5:4 | CM E5:4 G5:4',
    },
    lead: { voice: 'guitar', loud: 0.324, echo: 0.15 },
    band: [
      { voice: 'banjo', loud: 0.06, oct: 1, by: 1, play: ['1 . 3 . 2 . 3 1 . 2 . 3 . 1 2 .', '3 . 1 . 2 . 1 3 . 2 . 1 . 3 2 .'] },
      { voice: 'bass', loud: 0.27, play: ['R:2 . R V:2 r:2', '. V:2 R:3 V:2'] },
      { voice: 'kick', loud: 0.25, play: 'x:2 x:2 x:2 x:2' },
      { voice: 'rim', loud: 0.04, by: 1, play: 'x:3 x:3 x:4 x:2 x:4' },
      { voice: 'shaker', loud: 0.03, by: 1, play: 'x . x x x . x x x . x x x . x x' },
    ],
  }),
}, sound, 0.4);
