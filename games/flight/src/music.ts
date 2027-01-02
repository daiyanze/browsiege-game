// A light tango: a violin, then an accordion, over a piano and plucked strings, without drums. It is our own.
import { band, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: band({
    loud: 0.9, bpm: 116, form: 'aABA', verses: {
      A: 'Dm A4:3 D5 F5:2 E5:2 | Dm D5:3 A4 F5:4 | Gm Bb5:3 A5 G5:2 D5:2 | A7 E5:3 F5 E5:2 C#5:2 | Dm D5:2 F5 A5 D6:4 | Gm G5:2 Bb5 A5 G5:4 | A7 C#6:2 Bb5 A5 G5 F5 E5 C#5 | Dm D5:5 .:3',
      B: 'FM C6:3 A5 F5:2 A5:2 | C7 Bb5:3 G5 E5:4 | Gm D5:2 G5 Bb5 D6:2 Bb5:2 | FM A5:3 G5 F5:4 | BbM F5:3 Bb5 D6:2 C6 Bb5 | FM A5:2 C6 A5 F5:4 | Gm G5:2 Bb5 G5 D5:4 | A7 C#5:3 E5 A5:4',
    },
    lead: { A: { voice: 'fiddle', loud: 0.095, echo: 0.25 }, B: { voice: 'accordion', loud: 0.085, echo: 0.2 } },
    band: [
      { voice: 'bass', loud: 0.27, play: 'R:3 V r:2 V:2' },
      { voice: 'piano', loud: 0.06, play: ['K .:2 K K . K .', 'K .:2 K K K K:2'] },
      { voice: 'pizz', loud: 0.1, play: '. 1 2 . 3 . 2 1' },
    ],
  }),
}, sound, 0.4);
