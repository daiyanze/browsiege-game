// An Irish jig. It is our own.
import { band, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: band({
    loud: 0.65, bpm: 168, beats: 3, form: 'AABB', verses: {
      A: 'DM D5 F#5 A5 D5 F#5 A5 | DM B5 A5 F#5 D5:3 | GM B4 D5 G5 B5 A5 G5 | AM E5 F#5 G5 E5:3 | DM D5 F#5 A5 D5 F#5 A5 | GM B5 D6 B5 A5 G5 E5 | AM C#5 E5 A5 G5 F#5 E5 | DM D5:3 D5:3',
      B: 'Bm F#5 B5 C#6 D6 C#6 B5 | AM A5 E5 C#5 E5:3 | GM G5 B5 D6 B5 A5 G5 | DM F#5:3 A5:3 | Bm D6 C#6 B5 F#5:3 | GM B5 A5 G5 E5 D5 B4 | AM C#5 E5 G5 F#5 E5 C#5 | DM D5:6',
    },
    lead: { voice: 'flute', loud: 0.0832, echo: 0.12, oct: 1 },
    band: [
      { voice: 'guitar', loud: 0.1, play: 'K:2 K K:2 K' },
      { voice: 'bass', loud: 0.2, play: 'R:3 V:3' },
      { voice: 'tom', loud: 0.16, play: 'x:2 x x:2 x' },
      { voice: 'hand', loud: 0.03, play: '. x . . x .' },
    ],
  }),
}, sound, 0.4);
