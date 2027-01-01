// Late at night on a case: a low guitar. It is our own.
import { band, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: band({
    loud: 1.18, bpm: 112, form: 'aABA', verses: {
      A: 'Fm Ab4:3 G4 F4:4 | Fm .:2 C5:2 Ab4:4 | DbM F5:3 C5 Ab4:4 | C7 E4:2 G4:2 Bb4:4 | Fm C5:3 Ab4 F4:4 | Bbm Db5:3 F5 Bb4:4 | C7 G4:2 Bb4:2 E5:4 | Fm F4:8',
      B: 'Bbm Db5:2 F5:2 Bb4:4 | Bbm F5:3 Db5 Bb4:4 | Fm Ab4:2 C5:2 F5:4 | Fm C5:8 | Gm7b5 Bb4:2 Db5:2 F5:4 | C7 E5:3 C5 G4:4 | DbM Ab4:2 F4:2 Db5:4 | C7 Bb4:4 G4:4',
    },
    lead: { voice: 'banjo', loud: 0.26, echo: 0.5, oct: -1 },
    band: [
      { voice: 'bass', loud: 0.24, play: ['R:2 R V:3 T:2', 'R:2 R V:2 r V L'] },
      { voice: 'vibes', loud: 0.05, play: ['.:6 K:2', '.:8'] },
      { voice: 'hand', loud: 0.08, by: 1, play: 'x:2 x x .:2 x:2 x:2 x x .:2 x x' },
      { voice: 'brush', loud: 0.035, by: 1, play: '.:4 x:3 x .:4 x:2 x:2' },
    ],
  }),
}, sound, 0.4);
