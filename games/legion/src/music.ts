// Baroque: a harpsichord and two bows. It is our own.
import { band, gameMusic } from '../../../shared/content/music';

export const newMusic = (sound: { muted: boolean }) => gameMusic({
  game: band({
    loud: 0.86, bpm: 88, form: 'aABA', verses: {
      A: 'Dm D5:3 E5 F5:2 A5:2 | AM E5:3 D5 C#5:4 | BbM D5 C5 D5 F5 Bb5:4 | FM A5:3 G5 F5:4 | Gm G5 F5 G5 Bb5 D5:4 | Dm A5:2 F5:2 D5:4 | Gm Bb5 A5 G5:2 F5 E5 D5:2 | AM C#5:4 E5:4',
      B: 'FM C5:2 F5:2 A5 G5 F5:2 | CM G5:3 F5 E5:4 | Dm F5 E5 F5 A5 D5:4 | AM E5:2 A5:2 C#5:4 | BbM F5:2 D5:2 Bb5:4 | FM A5 G5 F5:2 C5:4 | Gm D5 G5 Bb5:2 A5 G5:3 | AM E5:4 A5:4',
    },
    lead: { voice: 'fiddle', loud: 0.08, echo: 0.25 },
    band: [
      { voice: 'banjo', loud: 0.1, by: 1, play: ['1 2 3 2 1 2 3 2 1 2 3 2 1 2 3 2', '3 2 1 2 3 2 1 2 3 2 1 2 3 2 1 2'] },
      { voice: 'fiddle', loud: 0.06, oct: -1, play: ['1:4 2:4', '3:4 2:4'] },
      { voice: 'pizz', loud: 0.28, play: 'R:2 T:2 V:2 R:2' },
    ],
  }),
}, sound, 0.4);
