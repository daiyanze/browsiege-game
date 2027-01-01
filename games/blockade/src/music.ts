// Night: a bass, and a few notes of the vibes. It is our own.
import { band, gameMusic } from '../../../shared/content/music';
import { sound } from './sound';

export const music = gameMusic({
  game: band({
    loud: 0.98, bpm: 98, form: 'aABA', verses: {
      A: 'Am7 .:4 E5:2 G5:2 | Am7 A5:4 .:4 | D9 .:4 F#5:2 E5:2 | D9 C5:4 .:4 | Am7 .:4 C5 D5 E5:2 | Am7 G5:4 E5:4 | D9 F#5:2 A5:2 E5:4 | D9 .:8',
      B: 'Fmaj7 A5:4 G5:2 E5:2 | Em7 G5:4 D5:4 | Dm7 F5:4 E5:2 C5:2 | Em7 B4:8 | Fmaj7 C5:2 E5:2 A5:4 | Em7 B5:4 G5:4 | Bm7b5 F5:2 D5:2 A4:4 | E7b9 G#4:4 B4:4',
    },
    lead: { voice: 'vibes', loud: 0.14, echo: 0.35 },
    band: [
      { voice: 'bass', loud: 0.28, by: 1, play: ['R:3 R . r:2 . V:3 . V r:2', 'R:3 R . r:2 . V:2 T:2 R:2 L:2'] },
      { voice: 'organ', loud: 0.014, play: 'K:8' },
      { voice: 'guitar', loud: 0.05, by: 1, play: '.:4 K .:5 K .:5' },
      { voice: 'kick', loud: 0.24, play: 'x:3 x x:4' },
      { voice: 'rim', loud: 0.05, play: '.:2 x:2 .:2 x:2' },
      { voice: 'hat', loud: 0.014, by: 1, play: 'x . x x x . x . x . x x x . x x' },
    ],
  }),
}, sound, 0.4);
