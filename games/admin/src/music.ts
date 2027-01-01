// Silk and bamboo: a fiddle, a zither and a small drum. It is our own.
import { band, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: band({
    loud: 1.12, bpm: 108, form: 'aABA', verses: {
      A: 'C5 G4:2 A4 C5 D5:4 | Am E5:3 D5 C5:2 A4:2 | F5 C5 D5 F5:2 D5 C5 A4:2 | G5 G4:6 .:2 | C5 E5:2 G5 E5 D5:2 C5:2 | Am A4 C5 D5 E5 A4:4 | G5 D5:3 E5 D5 C5 A4 G4 | C5 C5:8',
      B: 'F5 A5:3 G5 F5:2 C5:2 | C5 G5:4 E5:2 D5:2 | D5 D5 E5 G5:2 A5:4 | G5 G5:6 E5 D5 | F5 C5:2 D5:2 F5 G5 A5:2 | C5 G5:2 E5 D5 C5:4 | D5 A4:2 D5:2 E5 D5 C5 A4 | G5 D5:8',
    },
    lead: { voice: 'fiddle', loud: 0.085, echo: 0.2 },
    band: [
      { voice: 'zither', loud: 0.1, by: 1, play: ['1:2 2 3 2:2 3:2 1:2 2 3 2:4', '1:2 3:2 2 3 2 1 2:2 3:2 2:4'] },
      { voice: 'bass', loud: 0.16, play: 'R:4 V:4' },
      { voice: 'hand', loud: 0.07, play: ['x:2 . x x:2 x:2', 'x . x x . x x:2'] },
      { voice: 'rim', loud: 0.025, play: '.:2 x:2 .:2 x:2' },
    ],
  }),
}, sound, 0.4);
