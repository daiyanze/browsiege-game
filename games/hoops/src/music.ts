// Lazy reggae, the guitar between the beats. It is our own.
import { band, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: band({
    loud: 1.13, bpm: 78, swing: 0.12, form: 'aABA', verses: {
      A: 'Fmaj7 C5 A4:2 C5 D5:2 C5:2 | Dm7 A4:4 .:4 | Bb6 D5 Bb4:2 D5 F5:2 D5:2 | C9 E5:4 .:4 | Fmaj7 A5 G5:2 A5 C5:4 | Dm7 F5:2 E5:2 D5:4 | Gm7 Bb4:2 D5:2 F5:2 D5:2 | C9 E5:4 G4:4',
      B: 'Bb6 F5:4 D5:4 | Am7 E5:3 C5 G4:4 | Gm7 D5:3 F5 Bb5:4 | C9 G5:2 E5:2 C5:4 | Bb6 D5:2 F5:2 G5:4 | Am7 G5:2 E5:2 C5:4 | Gm7 Bb4:2 D5:2 F5:4 | C9 E5:4 D5:4',
    },
    lead: { voice: 'organ', loud: 0.06, echo: 0.3 },
    band: [
      { voice: 'guitar', loud: 0.11, by: 1, play: '.:4 K:1 .:7 K:1 .:3' },
      { voice: 'bass', loud: 0.3, play: ['R:3 R V:2 .:2', '.:2 R V r:2 V:2'] },
      { voice: 'kick', loud: 0.28, play: '.:4 x:4' },
      { voice: 'rim', loud: 0.07, play: '.:4 x:4' },
      { voice: 'hat', loud: 0.022, play: '. . x . . . x x' },
    ],
  }),
}, sound, 0.4);
