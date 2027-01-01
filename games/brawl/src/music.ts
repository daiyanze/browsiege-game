// Cha-cha-cha: a piano and a muted trumpet. It is our own.
import { band, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: band({
    loud: 1.03, bpm: 120, form: 'aABA', verses: {
      A: 'Cm7 .:2 G4 C5 Eb5:2 D5 C5 | Fm7 .:2 Ab4 C5 Eb5:4 | G7b9 .:2 B4 D5 F5:2 D5 B4 | Cm7 C5:2 G4:2 .:4 | Cm7 .:2 C5 Eb5 G5:2 F5 Eb5 | Fm7 .:2 C5 Eb5 Ab5:4 | G7b9 G5 F5 D5:2 B4:4 | Cm7 C5:4 .:4',
      B: 'Abmaj7 G5:3 Eb5 C5:4 | Abmaj7 C5 Eb5 G5:2 Eb5:4 | Bb9 F5:3 D5 C5:4 | Bb9 D5 F5 G5:2 F5:4 | Ebmaj7 G5:3 F5 D5:4 | Cm7 Eb5:2 C5:2 G4:4 | G7b9 B4:2 D5:2 F5:4 | G7b9 G5:4 .:4',
    },
    lead: { voice: 'horn', loud: 0.105, echo: 0.18 },
    band: [
      { voice: 'piano', loud: 0.085, play: ['1+3 2 4 1+3 . 2 4 2', '. 1+3 . 2 4 1+3 . 2'] },
      { voice: 'bass', loud: 0.26, play: '. R:2 V:3 r:2' },
      { voice: 'hand', loud: 0.08, play: '. x . x . x x x' },
      { voice: 'shaker', loud: 0.03, play: 'x x x x x x x x' },
      { voice: 'rim', loud: 0.035, play: ['x:3 x:3 x:2', '.:2 x:2 x:4'] },
    ],
  }),
}, sound, 0.4);
