// Cool jazz with five beats to the bar. It is our own.
import { band, gameMusic } from '../../../shared/content/music';

export const newMusic = (sound: { muted: boolean }) => gameMusic({
  game: band({
    loud: 0.80, bpm: 138, beats: 5, form: 'aABA', verses: {
      A: 'Dm9 A4:2 C5:2 E5:6 | G9 D5:2 F5:2 A5:3 F5:3 | Dm9 E5:2 C5:2 A4:6 | G9 B4:4 D5:6 | Bbmaj7 D5:2 F5:2 A5:6 | Am7 G5:2 E5:2 C5:6 | Gm7 Bb4:2 D5:2 F5:3 D5:3 | A7b9 C#5:4 E5:6',
      B: 'Gm7 F5:4 D5:3 Bb4:3 | C9 E5:4 G5:6 | Fmaj7 A5:4 E5:3 C5:3 | Bbmaj7 D5:10 | Em7b5 G5:4 E5:3 D5:3 | A7b9 C#5:4 G5:6 | Dm9 F5:4 E5:3 C5:3 | A7b9 E5:4 A4:6',
    },
    lead: { voice: 'vibes', loud: 0.15, echo: 0.3 },
    band: [
      { voice: 'guitar', loud: 0.07, play: '1 . 3 . 2 3 4 2 3 4' },
      { voice: 'bass', loud: 0.27, play: 'R:2 V:2 R:3 V:3' },
      { voice: 'brush', loud: 0.045, play: '.:2 x:2 .:3 x:3' },
      { voice: 'hat', loud: 0.02, play: 'x:2 x:2 x x x x x x' },
    ],
  }),
}, sound, 0.28);
