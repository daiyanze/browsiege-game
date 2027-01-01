// A cello in the dark and a drum like a heart. It is our own.
import { band, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: band({
    loud: 0.99, bpm: 66, form: 'aABA', verses: {
      A: 'Cm G4:4 Eb5:4 | Cm D5:3 Eb5 C5:4 | AbM C5:4 Eb5:4 | GM D5:8 | Cm Eb5:4 G5:4 | Fm F5:3 Eb5 C5:4 | Dm7b5 D5:4 F5:4 | GM B4:8',
      B: 'Fm Ab5:4 F5:4 | Cm G5:4 Eb5:4 | Fm C5:3 Eb5 F5:4 | GM G5:8 | AbM Eb5:4 C5:4 | EbM Bb4:4 G4:4 | Dm7b5 F5:4 D5:4 | GM B4:4 D5:4',
    },
    lead: { voice: 'fiddle', loud: 0.11, echo: 0.35, oct: -1 },
    band: [
      { voice: 'bows', loud: 0.03, play: 'K:8' },
      { voice: 'piano', loud: 0.1, oct: 1, echo: 0.4, play: ['.:2 3:2 .:4', '.:6 1:2', '.:8', '.:4 2:4'] },
      { voice: 'kick', loud: 0.35, play: 'x x:3 x x:3' },
      { voice: 'bass', loud: 0.18, play: 'R:8' },
    ],
  }),
}, sound, 0.28);
