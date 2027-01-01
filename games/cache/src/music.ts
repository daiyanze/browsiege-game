// One piano alone, light on water. It is our own.
import { band, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: band({
    loud: 0.55, bpm: 80, form: 'aABA', verses: {
      A: 'Emaj9 G#5:3 F#5 D#5:4 | C#m7 E5:3 G#5 B5:4 | Amaj7 C#5:3 E5 G#5:4 | F#m7 A5:2 G#5 F#5 E5:4 | Emaj9 B5:3 G#5 F#5:4 | G#m7 D#5:2 F#5:2 B4:4 | Amaj7 G#5:4 E5:4 | Bsus E5:4 F#5:4',
      B: 'Cmaj7 G5:4 B5:4 | Gmaj7 F#5:4 D5:4 | Amaj7 E5:2 G#5:2 C#6:4 | Emaj9 B5:8 | Cmaj7 E5:2 G5:2 B5:4 | Gmaj7 D5:2 F#5:2 B5:4 | F#m7 A5:4 C#5:4 | Bsus B4:4 F#5:4',
    },
    lead: { voice: 'piano', loud: 0.2, echo: 0.35, oct: 1 },
    band: [
      { voice: 'piano', loud: 0.1, by: 1, play: ['1 2 3 4 3 2 3 4 1 2 3 4 3 2 3 2', '1 3 2 4 3 4 2 3 1 3 2 4 3 4 2 3'] },
      { voice: 'piano', loud: 0.2, play: 'R:4 V:4' },
    ],
  }),
}, sound, 0.4);
