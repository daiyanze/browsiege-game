// Gypsy jazz: a quick guitar and a violin. It is our own.
import { band, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: band({
    loud: 0.59, bpm: 176, swing: 0.25, form: 'AABA', verses: {
      A: 'Dm6 A4 D5 F5 A5:3 G5 F5 | Dm6 E5:2 F5:2 D5:4 | Gm6 Bb4 D5 G5 Bb5:3 A5 G5 | Gm6 E5:4 D5:4 | A7b9 C#5 E5 G5 Bb5:3 A5 G5 | A7b9 E5:2 C#5:2 A4:4 | Dm6 D5 F5 E5 D5 A4:4 | A7b9 C#5:4 E5:4',
      B: 'D7 F#5:4 A5:4 | D7 C6:3 A5 F#5:4 | Gm6 G5:4 Bb5:4 | Gm6 D5:8 | C9 E5:4 G5:4 | C9 Bb5:3 G5 E5:4 | Fmaj7 A5:4 C5:4 | A7b9 G5:2 E5:2 C#5:4',
    },
    lead: { voice: 'fiddle', loud: 0.129, echo: 0.15 },
    band: [
      { voice: 'guitar', loud: 0.1, play: 'K:1 . K:1 . K:1 . K:1 .' },
      { voice: 'pizz', loud: 0.3, play: 'R:4 V:4' },
      { voice: 'brush', loud: 0.045, play: '.:2 x:2 .:2 x:2' },
    ],
  }),
}, sound, 0.4);
