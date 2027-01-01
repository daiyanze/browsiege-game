// Slow hip hop: a piano and far strings. It is our own.
import { band, gameMusic } from '../../../shared/content/music';

export const newMusic = (sound: { muted: boolean }) => gameMusic({
  game: band({
    loud: 0.76, bpm: 76, swing: 0.1, form: 'aABA', verses: {
      A: 'Abmaj9 .:2 G4 Bb4 C5:4 | Gm7 .:2 F4 G4 Bb4:4 | Cm7 .:2 Eb5 D5 Bb4:4 | Cm7 G4:8 | Abmaj9 .:2 C5 Eb5 G5:4 | Gm7 F5 D5:3 Bb4:4 | Fm7 .:2 Ab4 C5 Eb5:4 | Bb9 D5:8',
      B: 'Fm7 C5:3 Ab4 Eb4:4 | Gm7 D5:3 Bb4 F4:4 | Abmaj9 Eb5:3 C5 G4:4 | Bb9 F5:2 D5:2 C5:4 | Fm7 Eb5:2 C5:2 Ab4:4 | Gm7 D5:2 F5:2 Bb4:4 | Abmaj9 C5:8 | Bb9 Bb4:4 D5:4',
    },
    lead: { voice: 'piano', loud: 0.22, echo: 0.35 },
    band: [
      { voice: 'bows', loud: 0.03, play: 'K:8' },
      { voice: 'bass', loud: 0.26, play: ['R:5 R V:2', 'R:8'] },
      { voice: 'kick', loud: 0.4, by: 1, play: 'x:4 .:3 x:3 x:6' },
      { voice: 'snare', loud: 0.1, play: '.:2 x:2 .:2 x:2' },
      { voice: 'hat', loud: 0.025, play: 'x x x x x x x x' },
    ],
  }),
}, sound, 0.28);
