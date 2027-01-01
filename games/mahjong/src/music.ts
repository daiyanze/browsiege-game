// A foxtrot in old Shanghai. It is our own.
import { band, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: band({
    loud: 0.95, bpm: 120, swing: 0.28, form: 'aABA', verses: {
      A: 'F6 C5:3 D5 F5:4 | F6 A5:2 G5 F5 D5:4 | Gm7 D5:3 F5 G5:4 | C9 G5:2 E5:2 D5:4 | F6 C5 D5 F5 G5 A5:4 | Dm7 A5:2 C6 A5 F5:4 | Gm7 G5:2 F5 D5 Bb4:2 D5:2 | C9 C5:8',
      B: 'Bb6 D6:3 C6 Bb5:4 | F6 A5:3 F5 C5:4 | Gm7 Bb5:2 A5 G5 D5:4 | F6 A5:8 | Bb6 D5 F5 G5 Bb5 D6:4 | Am7 C6:2 A5:2 G5:4 | G9 B5:2 A5 G5 D5:4 | C9 G5:4 E5:4',
    },
    lead: { A: { voice: 'fiddle', loud: 0.103, echo: 0.25 }, B: { voice: 'horn', loud: 0.0644, echo: 0.2, oct: -1 } },
    band: [
      { voice: 'piano', loud: 0.07, play: '.:2 K .  .:2 K .' },
      { voice: 'bass', loud: 0.28, play: 'R:4 V:4' },
      { voice: 'banjo', loud: 0.035, play: '. . K . . . K .' },
      { voice: 'brush', loud: 0.028, play: 'x:2 x x x:2 x x' },
      { voice: 'kick', loud: 0.18, play: 'x:4 x:4' },
    ],
  }),
}, sound, 0.4);
