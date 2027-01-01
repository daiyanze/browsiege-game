// A charleston: a banjo and a trumpet. It is our own.
import { band, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: band({
    loud: 1.64, bpm: 192, swing: 0.2, form: 'AABA', verses: {
      A: 'BbM F5:3 D5:3 F5:2 | G7 D5:2 B4:2 G4:4 | C9 E5:3 G5:3 E5:2 | C9 D5:2 C5:2 G4:4 | F7 A4:3 C5:3 Eb5:2 | F7 F5:2 Eb5:2 C5:4 | BbM D5:3 F5:3 Bb5:2 | F7 A5:4 F5:4',
      B: 'D7 F#5:3 A5:3 F#5:2 | D7 C5:4 A4:4 | G7 B4:3 D5:3 F5:2 | G7 G5:4 D5:4 | C9 E5:3 G5:3 Bb5:2 | C9 G5:4 E5:4 | F7 Eb5:3 C5:3 A4:2 | F7 F5:4 C5:4',
    },
    lead: { voice: 'horn', loud: 0.06, echo: 0.1 },
    band: [
      { voice: 'banjo', loud: 0.07, oct: 1, play: 'K:1 . K:1 K K:1 . K:1 K' },
      { voice: 'reed', loud: 0.1, play: 'R:2 .:2 V:2 .:2' },
      { voice: 'snare', loud: 0.045, play: '.:2 x:2 .:2 x x' },
      { voice: 'rim', loud: 0.035, play: 'x:3 x:5' },
    ],
  }),
}, sound, 0.4);
