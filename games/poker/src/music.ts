// Swing in a small bar: a bass that walks and a clarinet. It is our own.
import { band, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: band({
    loud: 0.87, bpm: 126, swing: 0.33, form: 'AB', verses: {
      A: 'Gm7 .:2 D5 F5 G5:2 F5 D5 | Gm7 C5 D5:3 Bb4:4 | Gm7 .:2 D5 F5 G5:2 Bb5 G5 | Gm7 F5:2 D5:2 .:4 | Cm7 .:2 Eb5 G5 Bb5:2 G5 Eb5 | Cm7 C5 Eb5:3 G4:4 | Gm7 .:2 D5 F5 G5:2 F5 D5 | Gm7 Bb4:2 G4:2 .:4 | Eb9 .:2 G5 F5 Db5:2 Bb4:2 | D7b9 C5 Eb5:2 C5 F#4:4 | Gm7 G4:2 Bb4 D5 F5:4 | D7b9 .:2 A4 C5 Eb5:2 D5:2',
      B: 'Gm7 G5:6 F5 D5 | Cm7 Eb5:4 C5:2 G4:2 | Gm7 Bb4 D5 F5 Bb5 A5:2 G5:2 | Gm7 F5:6 .:2 | Cm7 G5 Eb5:2 G5 Bb5:4 | Cm7 G5 Eb5 C5 Bb4 G4:4 | Gm7 D5:2 F5:2 D5 Bb4:3 | Gm7 G4:4 .:4 | Eb9 Db5:2 F5:2 G5 F5 Db5:2 | D7b9 F#5:4 Eb5:2 C5:2 | Gm7 D5:3 Bb4 G4:4 | D7b9 .:4 D5:2 F#4:2',
    },
    lead: { A: { voice: 'reed', loud: 0.075, echo: 0.12, oct: -1 }, B: { voice: 'piano', loud: 0.15, echo: 0.15 } },
    band: [
      { voice: 'bass', loud: 0.26, play: ['R:2 T:2 V:2 L:2', 'R:2 V:2 r:2 L:2'] },
      { voice: 'piano', loud: 0.045, play: ['. . . K . . . .', 'K . . . . K . .'] },
      { voice: 'hat', loud: 0.035, play: 'x:2 x x x:2 x x' },
      { voice: 'brush', loud: 0.05, play: '.:2 x:2 .:2 x:2' },
    ],
  }),
}, sound, 0.4);
