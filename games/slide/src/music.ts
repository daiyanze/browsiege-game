// A country road, whistled; for the last one the same road at night. Both are our own.
import { band, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  road: band({
    loud: 0.69, bpm: 116, form: 'aABA', verses: {
      A: 'GM D5:2 G5:2 B5:3 A5 | CM G5:4 E5:4 | GM D5:2 G5:2 B5:2 D6:2 | DM A5:8 | Em B5:3 A5 G5:4 | CM E5:2 G5:2 C6:4 | GM B5:2 A5 G5 D5:4 | DM F#5:4 D5:4',
      B: 'CM C6:4 B5 A5 G5:2 | GM B5:4 D5:4 | Am A5:3 G5 E5:4 | DM F#5:2 A5:2 D6:4 | CM C6:2 B5 A5 G5:4 | GM B5:2 G5:2 D5:4 | Am C5:2 E5:2 A5:4 | DM A5:3 G5 F#5:4',
    },
    lead: { voice: 'whistle', loud: 0.085, echo: 0.2 },
    band: [
      { voice: 'guitar', loud: 0.12, play: '1 3 2 3 1 3 2 3' },
      { voice: 'bass', loud: 0.24, play: 'R:4 V:4' },
      { voice: 'brush', loud: 0.04, play: 'x x x x x x x x', by: 2 },
      { voice: 'kick', loud: 0.2, play: 'x:4 x:4' },
    ],
  }),
  boss: band({
    loud: 0.90, bpm: 124, form: 'ABA', verses: {
      A: 'Em E5:3 F#5 G5:4 | Em B5:4 G5:4 | CM G5:3 E5 C5:4 | DM D5:2 F#5:2 A5:4 | Em G5:3 F#5 E5:4 | Am C5:2 E5:2 A5:4 | B7 F#5:3 D#5 B4:4 | Em E5:8',
      B: 'Am A5:3 G5 E5:4 | Em B5:4 E5:4 | Am C6:2 B5:2 A5:4 | B7 B5:4 F#5:4 | CM E5:2 G5:2 C6:4 | GM B5:3 A5 G5:4 | Am E5:2 C5:2 A4:4 | B7 D#5:4 F#5:4',
    },
    lead: { voice: 'fiddle', loud: 0.122, echo: 0.2, oct: -1 },
    band: [
      { voice: 'guitar', loud: 0.1, play: '1 2 3 1 2 3 1 2' },
      { voice: 'bass', loud: 0.24, play: 'R:3 R:3 R:2' },
      { voice: 'tom', loud: 0.3, play: 'x:3 x:3 x:2' },
      { voice: 'hand', loud: 0.07, play: '. x . . x . x x' },
    ],
  }),
}, sound, 0.4);
