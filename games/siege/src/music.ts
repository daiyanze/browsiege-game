// On tiptoe, plucked; the same with bows and drums while they come. Both are our own.
import { band, gameMusic } from '../../../shared/content/music';

const sneak = (bpm: number, more = false) => band({
  loud: more ? 1.09 : 1.6, bpm, swing: 0.15, form: 'aABA', verses: {
    A: 'Gm G4 .  Bb4 . D5:2 .:2 | Gm C#5 D5 .:2 Bb4:2 .:2 | Cm C5 . Eb5 . G5:2 .:2 | DM F#5 A5 .:2 D5:2 .:2 | Gm G5 . F5 . D5:2 .:2 | EbM Bb4 Eb5 .:2 G5:2 .:2 | Am7b5 C5:2 Eb5:2 A4:2 .:2 | DM D5:2 F#4:2 .:4',
    B: 'EbM G5:3 F5 Eb5:4 | BbM D5:3 F5 Bb4:4 | Cm Eb5 D5 C5:2 G4:4 | Gm Bb4:4 D5:4 | EbM Bb4 Eb5 G5:2 Eb5:4 | BbM F5 D5 Bb4:2 F5:4 | Am7b5 Eb5:3 C5 A4:4 | DM F#4:2 A4:2 D5:4',
  },
  lead: { voice: 'reed', loud: 0.0708, echo: 0.2, oct: -1 },
  band: [
    { voice: 'pizz', loud: 0.3, play: 'R . .  . V . . .' },
    { voice: 'pizz', loud: 0.11, play: ['. . 1+2 . . . 2+3 .', '. . 1+2 . . 3 2+3 .'] },
    ...(more ? [
      { voice: 'bows', loud: 0.03, play: 'K:8' },
      { voice: 'tom', loud: 0.3, play: ['x:3 x:3 x:2', 'x:3 x x:2 x x'] },
      { voice: 'snare', loud: 0.035, by: 1, play: '.:4 x:3 x .:4 x:2 x x' },
    ] as const : [{ voice: 'rim', loud: 0.04, play: '.:2 x:2 .:2 x:2' }] as const),
  ],
});

export const newMusic = (sound: { muted: boolean }) => gameMusic({
  build: sneak(92),
  wave: sneak(108, true),
}, sound, 0.4);
