// Ragtime, as in old films. It is our own.
import { band, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: band({
    loud: 0.57, bpm: 168, form: 'AABA', verses: {
      A: 'CM E5 G5:2 C6 B5 G5:2 E5 | CM G5:2 E5 C5:5 | FM A5 C6:2 A5 F5 A5:2 C5 | CM G5:4 E5:4 | G7 D5 F5:2 B5 A5 F5:2 D5 | G7 B4:2 D5 G5:5 | CM E5 D5 C5 E5:2 G5:3 | G7 F5:4 D5:4',
      B: 'Am C6:2 A5 E5:5 | E7 B5:2 G#5 E5:5 | Am A5 B5 C6:2 A5 E5:3 | A7 C#5:2 E5:2 G5:4 | Dm A5:2 F5 D5:5 | A7 G5:2 E5 C#5:5 | D7 F#5 A5:2 C6:2 A5 F#5:2 | G7 B5:4 G5:4',
    },
    lead: { voice: 'piano', loud: 0.144, echo: 0.08 },
    band: [
      { voice: 'piano', loud: 0.085, play: '.:2 K:1 . .:2 K:1 .' },
      { voice: 'piano', loud: 0.24, play: 'R:2 .:2 V:2 .:2' },
      { voice: 'brush', loud: 0.03, play: '.:2 x:2 .:2 x:2' },
    ],
  }),
}, sound, 0.4);
