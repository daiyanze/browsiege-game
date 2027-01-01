// A small island with a ukulele; faster and higher when the walls close in. Both are our own.
import { band, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

const tune = (bpm: number, up = 0) => band({
  loud: 0.63, bpm, up, swing: 0.1, form: 'aABA', verses: {
    A: 'AM E5 C#5 E5 A5:2 E5:3 | DM F#5 D5 F#5 A5:2 F#5:3 | E7 G#5 E5 G#5 B5:2 G#5:3 | AM A5:2 E5:2 C#5:4 | AM C#5 E5 A5 C#6:2 A5:3 | F#m A5 F#5 C#5 F#5:2 A5:3 | E7 B5 G#5 E5 D5:2 B4:3 | AM A4:4 .:4',
    B: 'DM A5:3 F#5 D5:4 | AM C#5 E5:2 A5 E5:4 | Bm F#5:3 D5 B4:4 | E7 E5:2 G#5:2 B5:4 | DM F#5 A5:2 D6 A5:4 | AM E5:3 C#5 A4:4 | Bm D5 F#5 B5:2 F#5:4 | E7 G#5:4 E5:4',
  },
  lead: { voice: 'box', loud: 0.15, echo: 0.15 },
  band: [
    { voice: 'guitar', loud: 0.085, oct: 1, play: ['K:2 K K . K K K', 'K:2 K K . K K:2'] },
    { voice: 'pizz', loud: 0.3, play: 'R:3 V:3 R:2' },
    { voice: 'shaker', loud: 0.04, play: 'x x x x x x x x' },
    { voice: 'hand', loud: 0.08, play: 'x . . x . . x .' },
  ],
});

export const music = gameMusic({
  hop: tune(112),
  hurry: tune(128, 2),
}, sound, 0.4);
