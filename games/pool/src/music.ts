// Slow blues in the smoke. It is our own.
import { band, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: band({
    loud: 0.89, bpm: 156, beats: 6, form: 'AB', verses: {
      A: 'Cm7 .:3 G4:2 C5 Eb5:3 F5:2 Eb5 | Cm7 C5:6 .:6 | Fm7 .:3 Ab4:2 C5 Eb5:6 | Cm7 G4:3 Bb4:3 C5:6 | Cm7 .:3 C5:2 Eb5 G5:5 F5 | Cm7 Eb5:3 C5:3 Bb4:6 | Fm7 .:3 C5:2 Eb5 F5:3 Ab5:3 | Fm7 Eb5:6 C5:6 | Cm7 G5:3 F5:2 Eb5 C5:6 | Cm7 Bb4:3 G4:9 | Ab9 .:3 C5:3 Eb5:3 Gb5:3 | G7b9 F5:3 D5:3 B4:6',
      B: 'Cm7 G5:6 Bb5:5 G5 | Cm7 F5:3 Eb5:3 C5:6 | Fm7 Ab5:6 F5:3 Eb5:3 | Cm7 C5:12 | Cm7 Eb5:2 F5 G5:3 Bb5:6 | Cm7 G5:3 Eb5:3 C5:6 | Fm7 C5:3 Eb5:3 Ab5:6 | Fm7 F5:6 C5:6 | Cm7 .:3 G4:3 Bb4:3 C5:3 | Cm7 Eb5:6 G4:6 | Ab9 Gb5:6 Eb5:6 | G7b9 D5:6 .:6',
    },
    lead: { A: { voice: 'guitar', loud: 0.454, echo: 0.35 }, B: { voice: 'reed', loud: 0.106, echo: 0.3, oct: -1 } },
    band: [
      { voice: 'organ', loud: 0.018, play: 'K:12' },
      { voice: 'bass', loud: 0.27, play: ['R:3 T:3 V:3 L:3', 'R:3 V:3 r:3 L:3'] },
      { voice: 'brush', loud: 0.05, play: '.:3 x:3 .:3 x:3' },
      { voice: 'hat', loud: 0.022, play: 'x . x x . x x . x x . x' },
    ],
  }),
}, sound, 0.4);
