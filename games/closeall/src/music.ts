// A swaggering boogie. It is our own.
import { band, gameMusic } from '../../../shared/content/music';

export const newMusic = (sound: { muted: boolean }) => gameMusic({
  game: band({
    loud: 0.88, bpm: 116, swing: 0.33, form: 'AB', verses: {
      A: 'E7 B4 D5:2 E5 G5:2 E5:2 | E7 D5 B4:3 .:4 | E7 B4 D5:2 E5 G5 E5 D5:2 | E7 E5:4 .:4 | A7 E5 G5:2 A5 G5:2 E5:2 | A7 C#5 E5:3 .:4 | E7 B4 D5:2 E5 G5:2 E5:2 | E7 B4:4 .:4 | B7 D#5:2 F#5:2 A5:2 F#5:2 | A7 G5:2 E5:2 C#5:4 | E7 E5:2 D5 B4 E5:4 | B7 F#5:4 B4:4',
      B: 'E7 G#5:2 E5 G#5:2 B5:3 | E7 B5 G#5:2 E5:5 | E7 D5:2 E5 G#5:2 B5:3 | E7 D6:4 B5:4 | A7 C#6:3 A5 G5:4 | A7 E5 G5 A5:2 C#6:4 | E7 B5:3 G#5 E5:4 | E7 B4:2 D5:2 E5:4 | B7 F#5:3 A5 B5:4 | A7 A5:2 G5:2 E5:4 | E7 G#5:3 E5 B4:4 | B7 .:4 A4:2 B4:2',
    },
    lead: { A: { voice: 'reed', loud: 0.101, echo: 0.15 }, B: { voice: 'guitar', loud: 0.27, echo: 0.2 } },
    band: [
      { voice: 'piano', loud: 0.15, play: 'R+V R+V R+S R+S R+V R+V R+S R+S' },
      { voice: 'bass', loud: 0.24, play: 'R:2 T:2 V:2 T:2' },
      { voice: 'kick', loud: 0.25, play: 'x:4 x:4' },
      { voice: 'snare', loud: 0.07, play: '.:2 x:2 .:2 x:2' },
      { voice: 'hat', loud: 0.02, play: 'x x x x x x x x' },
    ],
  }),
}, sound, 0.4);
