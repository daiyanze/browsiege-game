// A musical box and a harp, like a lullaby. It is our own.
import { band, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: band({
    loud: 0.77, bpm: 96, beats: 3, form: 'aABA', verses: {
      A: 'GM D5:3 B4:3 | Em G5:3 E5:3 | CM E5:2 D5 C5:3 | DM A4:6 | GM B4:2 D5 G5:3 | Em B5:3 G5:3 | Am C5:2 E5 A5:3 | DM F#5:3 D5:3',
      B: 'CM E5:3 G5:3 | GM D5:6 | Am C5:2 B4 A4:3 | Em B4:6 | CM G5:2 E5 C5:3 | GM B4:2 D5 G5:3 | Am A5:3 E5:3 | DM D5:6',
    },
    lead: { voice: 'box', loud: 0.15, echo: 0.3, oct: 1 },
    band: [
      { voice: 'guitar', loud: 0.11, play: '1 2 3 2 3 2' },
      { voice: 'guitar', loud: 0.15, play: 'R:6' },
      { voice: 'bows', loud: 0.022, play: 'K:6' },
    ],
  }),
}, sound, 0.4);
