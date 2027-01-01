// Wooden drums on an island, and a low flute. It is our own.
import { band, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: band({
    loud: 1.03, bpm: 96, form: 'aABA', verses: {
      A: 'Am A4:3 C5 D5:4 | Am E5:3 D5 C5 A4:3 | G5 D5:2 E5 G5:5 | Am E5:8 | Am A5:3 G5 E5:4 | D5 D5:2 E5 G5 A5:4 | G5 G5 E5 D5:2 C5 D5:3 | Am A4:8',
      B: 'F5 C5:4 A5:4 | G5 G5:3 E5 D5:4 | Am E5:4 C5:4 | Am A4:8 | F5 A5:3 G5 F5 C5:3 | G5 D5:3 E5 G5:4 | E5 B4:4 E5:4 | E5 E5:8',
    },
    lead: { voice: 'flute', loud: 0.1, echo: 0.4, oct: -1 },
    band: [
      { voice: 'tom', loud: 0.36, by: 1, play: ['x:3 x:3 x:2 x:4 x:2 x x', 'x:3 x:3 x:4 x:2 x:2 x:2'] },
      { voice: 'hand', loud: 0.1, by: 1, play: '.:2 x:2 .:2 x x .:2 x:2 x:2 .:2' },
      { voice: 'pizz', loud: 0.2, oct: -1, play: '1 . 2 1 . 2 3 .' },
      { voice: 'shaker', loud: 0.03, play: 'x . x x x . x x' },
    ],
  }),
}, sound, 0.4);
