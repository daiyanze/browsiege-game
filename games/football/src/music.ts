// Baião from the north-east of Brazil: an accordion and a triangle. It is our own.
import { band, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: band({
    loud: 0.90, bpm: 112, form: 'aABA', verses: {
      A: 'G7 D5 D5 E5 F5 D5:2 B4:2 | G7 D5 F5 E5 D5 B4:4 | C7 E5 E5 F5 G5 E5:2 C5:2 | G7 D5:2 B4:2 G4:4 | G7 G5 G5 F5 E5 D5:2 B4:2 | C7 E5 G5 E5 C5 Bb4:4 | D7 F#5 A5 F#5 E5 C5 D5 E5 F#5 | GM G5:4 .:4',
      B: 'C7 G5:3 E5 C5:4 | GM B4 D5 G5:2 D5:4 | C7 Bb5:3 G5 E5:4 | GM D5:2 G5:2 B5:4 | C7 G5 E5 C5 E5 G5:4 | GM B5:2 G5:2 D5:4 | A7 C#5:2 E5:2 G5:4 | D7 F#5:4 A5:4',
    },
    lead: { voice: 'accordion', loud: 0.173, echo: 0.1 },
    band: [
      { voice: 'guitar', loud: 0.06, play: '. K . K . K . K' },
      { voice: 'bass', loud: 0.26, play: 'R:3 V:3 r:2' },
      { voice: 'tom', loud: 0.32, play: 'x:3 x:5' },
      { voice: 'box', loud: 0.014, oct: 3, by: 1, play: '1 . 1 . 1 1 1 . 1 . 1 . 1 1 1 .' },
      { voice: 'shaker', loud: 0.025, by: 1, play: 'x . x x x . x x x . x x x . x x' },
    ],
  }),
}, sound, 0.4);
