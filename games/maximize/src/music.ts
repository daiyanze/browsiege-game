// A slow dance of the fifties, with people humming. It is our own.
import { band, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: band({
    loud: 0.63, bpm: 192, beats: 6, form: 'aABA', verses: {
      A: 'CM E5:3 G5:3 E5:3 C5:3 | Am E5:3 C5:3 A4:6 | FM A4:3 C5:3 F5:3 A5:3 | GM G5:6 D5:6 | CM G5:5 E5 C5:6 | Am A5:3 G5:3 E5:6 | FM F5:3 E5 D5:2 C5:6 | GM B4:6 D5:6',
      B: 'FM A5:6 F5:6 | CM G5:6 E5:6 | FM A5:3 C6:3 A5:3 F5:3 | CM G5:12 | FM A5:5 G5 F5:6 | CM G5:5 E5 C5:6 | DM F#5:3 A5:3 D5:6 | GM B5:3 G5:3 D5:6',
    },
    lead: { voice: 'guitar', loud: 0.684, echo: 0.3 },
    band: [
      { voice: 'piano', loud: 0.05, play: 'K K K K K K K K K K K K' },
      { voice: 'hum', loud: 0.03, play: 'K:9 K:3' },
      { voice: 'bass', loud: 0.28, play: 'R:5 R V:6' },
      { voice: 'kick', loud: 0.22, play: 'x:6 x:6' },
      { voice: 'snare', loud: 0.06, play: '.:3 x:6 x:3' },
    ],
  }),
}, sound, 0.4);
