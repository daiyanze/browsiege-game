// A waltz on a corner in Paris. It is our own.
import { band, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: band({
    loud: 0.72, bpm: 176, beats: 3, form: 'ABA', verses: {
      A: 'Am E5:2 A5:2 C6:2 | Am B5 A5 G#5 A5 E5:2 | Dm F5:2 A5:2 D6:2 | Dm C6 B5 A5:4 | E7 B5:2 G#5:2 E5:2 | E7 D5 E5 F5 E5 D5:2 | Am C5:2 E5:2 A5:2 | Am A5:6 | Am C6:2 B5:2 A5:2 | A7 G5 A5 G5 E5 C#5:2 | Dm D5:2 F5:2 A5:2 | Dm F5:6 | B7 D#5:2 F#5:2 A5:2 | B7 B5:4 A5:2 | E7 G#5:2 B5:2 D5:2 | E7 E5:6',
      B: 'CM G5:3 E5 C5:2 | CM E5:2 G5:2 C6:2 | GM B5:3 G5 D5:2 | GM B4:2 D5:2 G5:2 | E7 G#5:3 B5 D6:2 | E7 B5:4 G#5:2 | Am C6:3 B5 A5:2 | Am E5:6 | FM A5:2 C6:2 A5:2 | FM F5:4 C5:2 | CM G5:2 E5:2 C5:2 | CM E5:6 | B7 F#5:2 A5:2 D#5:2 | B7 B4:4 F#5:2 | E7 G#4:2 B4:2 D5:2 | E7 E5:6',
    },
    lead: { voice: 'accordion', loud: 0.17, echo: 0.12 },
    band: [
      { voice: 'guitar', loud: 0.11, play: '.:2 K:1 . K:1 .' },
      { voice: 'pizz', loud: 0.34, play: ['R:6', 'V:6'] },
      { voice: 'brush', loud: 0.025, play: '.:2 x:2 x:2' },
    ],
  }),
}, sound, 0.4);
