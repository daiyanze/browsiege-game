// Flamenco: guitars and hands that clap. It is our own.
import { band, gameMusic } from '../../../shared/content/music';

export const newMusic = (sound: { muted: boolean }) => gameMusic({
  game: band({
    loud: 0.68, bpm: 126, form: 'aABA', verses: {
      A: 'Am E5:2 A5 G5 F5 E5 D5 C5 | GM D5:2 G5 F5 E5 D5 C5 B4 | FM C5:2 F5 E5 D5 C5 B4 A4 | EM B4:2 G#4:2 E5:4 | Am A4 C5 E5 A5:2 E5 C5:2 | GM B4 D5 G5:2 D5 B4:3 | FM A4 C5 F5:2 E5 D5 C5:2 | EM B4:4 E5:4',
      B: 'Dm F5:2 E5 D5 A5:4 | Am E5:2 C5:2 A4:4 | Dm D5 F5 A5:2 G5 F5 D5:2 | EM E5:4 G#5:4 | FM A5:3 G5 F5:4 | CM G5:3 E5 C5:4 | FM F5 E5 D5 C5 A4:4 | EM G#4:4 B4:4',
    },
    lead: { voice: 'guitar', loud: 0.522, echo: 0.2 },
    band: [
      { voice: 'guitar', loud: 0.085, by: 1, play: 'K:3 K:3 K K K:2 K:2 K K K:2' },
      { voice: 'bass', loud: 0.2, play: 'R:3 V:3 r:2' },
      { voice: 'rim', loud: 0.05, play: '. x x . x x . x' },
      { voice: 'hand', loud: 0.09, play: 'x . . x . . x .' },
    ],
  }),
}, sound, 0.4);
