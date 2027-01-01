// Soul in the streets; strings that push on while the popups come. Both are our own.
import { band, gameMusic } from '../../../shared/content/music';

export const newMusic = (sound: { muted: boolean }) => gameMusic({
  streets: band({
    loud: 1.08, bpm: 94, swing: 0.08, form: 'aABA', verses: {
      A: 'Em7 .:2 B4 D5 E5:2 G5 E5 | A9 C#5:4 .:4 | Em7 .:2 G5 E5 D5:2 B4:2 | A9 E5:4 .:4 | Em7 B5:2 A5 G5 E5:4 | A9 G5 E5 C#5:2 E5:4 | Cmaj7 G5:2 E5:2 B4:4 | Bm7 D5:4 F#5:4',
      B: 'Cmaj7 E5:3 G5 B5:4 | Bm7 A5:3 F#5 D5:4 | Am7 C5:2 E5:2 G5:4 | D9 F#5:4 E5:4 | Cmaj7 B5:3 G5 E5:4 | Bm7 F#5:2 D5:2 A4:4 | Am7 G5:2 E5:2 C5:4 | B7b9 D#5:4 F#5:4',
    },
    lead: { voice: 'horn', loud: 0.0869, echo: 0.25, oct: -1 },
    band: [
      { voice: 'guitar', loud: 0.05, oct: 1, by: 1, play: '. . K K . K . . . . K . K K . .' },
      { voice: 'organ', loud: 0.016, play: 'K:8' },
      { voice: 'bass', loud: 0.27, by: 1, play: ['R:2 . R . . V r:2 . R . V:2 T V', 'R:2 . R . . V:2 . r . V L:4'] },
      { voice: 'kick', loud: 0.28, by: 1, play: 'x:4 .:3 x:3 x:6' },
      { voice: 'snare', loud: 0.07, play: '.:2 x:2 .:2 x:2' },
      { voice: 'hat', loud: 0.018, by: 1, play: 'x x x x x x x x x x x x x x x x' },
    ],
  }),
  tide: band({
    loud: 1.00, bpm: 132, form: 'aABA', verses: {
      A: 'Cm C5:4 G4:4 | Cm Eb5:3 D5 C5:4 | AbM C5:4 Eb5:4 | AbM Ab5:3 G5 Eb5:4 | Fm F5:4 C5:4 | Fm Ab5:3 G5 F5:4 | GM D5:4 B4:4 | GM G5:8',
      B: 'EbM G5:4 Eb5:4 | BbM F5:4 D5:4 | Cm Eb5:4 G5:4 | AbM C6:8 | EbM Bb5:4 G5:4 | BbM F5:3 G5 F5:4 | Fm Ab5:4 F5:4 | GM B5:4 G5:4',
    },
    lead: { voice: 'hum', loud: 0.1, echo: 0.3 },
    band: [
      { voice: 'pizz', loud: 0.14, play: '1 2 3 2 1 2 3 2' },
      { voice: 'fiddle', loud: 0.045, oct: -1, play: '1 1 1 1 1 1 1 1' },
      { voice: 'bass', loud: 0.2, play: 'R R R R R R R R' },
      { voice: 'tom', loud: 0.3, play: ['x:3 x:3 x:2', 'x:3 x x:2 x x'] },
      { voice: 'shaker', loud: 0.03, play: '. x . x . x . x' },
    ],
  }),
}, sound, 0.4);
