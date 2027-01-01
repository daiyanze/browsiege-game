// Magic in the desert: a lute and hand drums. It is our own.
import { band, gameMusic } from '../../../shared/content/music';

export const newMusic = (sound: { muted: boolean }) => gameMusic({
  game: band({
    loud: 1.09, bpm: 104, form: 'aABA', verses: {
      A: 'D5 D5:2 Eb5 F#5:2 Eb5 D5:2 | D5 A4:3 Bb4 A4:4 | Cm7 G4:2 C5 Eb5:2 D5 C5:2 | D5 D5:8 | D5 A5:2 G5 F#5:2 Eb5 D5:2 | Gm7 Bb4:2 D5 G5:2 F5 D5:2 | Cm7 Eb5:2 D5 C5:2 Bb4 G4:2 | D5 A4:8',
      B: 'Gm7 G5:3 A5 Bb5:4 | Gm7 A5 G5 F5 D5 G5:4 | Cm7 Eb5:3 F5 G5:4 | D5 A5:8 | Gm7 Bb5:2 A5 G5:2 F5 D5:2 | Cm7 G5:2 Eb5 D5 C5:4 | Cm7 Eb5 D5 C5 Bb4 C5:4 | D5 D5:8',
    },
    lead: { A: { voice: 'zither', loud: 0.202, echo: 0.25 }, B: { voice: 'reed', loud: 0.0832, echo: 0.3 } },
    band: [
      { voice: 'bass', loud: 0.22, play: 'R:3 R:3 V:2' },
      { voice: 'tom', loud: 0.26, play: 'x:3 .:1 x:4' },
      { voice: 'hand', loud: 0.1, play: ['. x . x . . x .', '. x . x . x x x'] },
      { voice: 'shaker', loud: 0.018, by: 1, play: 'x x x x x x x x x x x x x x x x' },
      { voice: 'hum', loud: 0.02, play: 'K:8', oct: -1, only: 'B' },
    ],
  }),
}, sound, 0.4);
