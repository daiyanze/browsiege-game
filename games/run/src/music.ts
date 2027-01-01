// A light bossa: a guitar and a flute. It is our own.
import { band, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: band({
    loud: 0.86, bpm: 138, form: 'aABA', verses: {
      A: 'Dmaj9 F#5:3 E5 D5:2 A4:2 | Dmaj9 .:2 B4 C#5 E5:4 | Em7 G5:3 F#5 E5:2 B4:2 | A9 .:2 C#5 E5 B4:4 | F#m7 A5:3 F#5 E5:2 C#5:2 | B7b9 D#5:4 F#5:4 | Em7 G5 F#5 E5 D5 B4:4 | A9 C#5:6 E5:2',
      B: 'Gmaj7 B5:3 A5 F#5:4 | Gm6 Bb5:3 G5 E5:4 | F#m7 A5:2 E5:2 C#5:4 | B7b9 .:2 F#5 A5 D#5:4 | Em7 G5:3 B5 D5:4 | A9 E5:2 G5:2 B5:4 | Dmaj9 A5:3 F#5 E5:4 | A9 G5:2 E5:2 C#5:4',
    },
    lead: { voice: 'flute', loud: 0.09, echo: 0.15 },
    band: [
      { voice: 'guitar', loud: 0.085, play: ['K:1 . K:2 . K . K', '. K . K:2 . K:2'] },
      { voice: 'bass', loud: 0.2, play: 'R:3 V V:3 V' },
      { voice: 'hat', loud: 0.016, play: 'x x x x x x x x' },
      { voice: 'rim', loud: 0.035, play: ['x . . x . . x .', '. . x . . x . .'] },
    ],
  }),
}, sound, 0.4);
