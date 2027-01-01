// A tavern in the middle ages: a lute over a drone. It is our own.
import { band, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: band({
    loud: 1.29, bpm: 132, beats: 3, form: 'ABA', verses: {
      A: 'Gm G4:2 Bb4 C5 D5:2 | FM C5 A4 F4:2 A4:2 | Gm Bb4:2 D5:2 G5:2 | Dm F5:3 E5 D5:2 | EbM G5:2 Eb5:2 Bb4:2 | BbM D5:2 F5 D5 Bb4:2 | FM A4 Bb4 C5:2 A4:2 | Gm G4:6 | Gm D5:2 G5 A5 Bb5:2 | FM A5 G5 F5:2 C5:2 | EbM Eb5:2 G5:2 Bb5:2 | Dm A5:4 F5:2 | EbM G5 F5 Eb5:2 Bb4:2 | BbM D5:3 C5 Bb4:2 | DM A4:2 F#4:2 A4:2 | Gm G4:6',
      B: 'BbM D5:3 Eb5 F5:2 | FM C5:4 A4:2 | Gm Bb4:3 C5 D5:2 | Dm A4:6 | EbM Bb4:2 Eb5:2 G5:2 | BbM F5:4 D5:2 | Cm Eb5:2 D5 C5 G4:2 | DM F#4:2 A4:2 D5:2',
    },
    lead: { voice: 'guitar', loud: 0.401, echo: 0.2, oct: 1 },
    band: [
      { voice: 'guitar', loud: 0.09, play: '1 . 2 3 2 3' },
      { voice: 'fiddle', loud: 0.045, oct: -1, play: '1:6' },
      { voice: 'tom', loud: 0.2, play: ['x:3 x x:2', 'x:4 x:2'] },
      { voice: 'flute', loud: 0.035, only: 'B', oct: 1, play: '3:4 2:2' },
    ],
  }),
}, sound, 0.4);
