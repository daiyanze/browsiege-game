// Five notes, a zither and a flute, no drums. It is our own.
import { band } from '../../../shared/content/music';

export const song = band({
  loud: 0.97, bpm: 63, form: 'AB', verses: {
    A: 'D5 A4:3 B4 D5:4 | D5 E5:2 F#5 E5 D5:4 | Bm B4:3 D5 F#5:4 | A5 E5:6 .:2 | E5 B4:2 E5:2 F#5:4 | Bm A5:3 F#5 E5:2 D5:2 | A5 B4:2 A4:2 E5:4 | D5 D5:8',
    B: 'Bm F#5:4 A5:2 B5:2 | Bm D6:4 B5:2 A5:2 | E5 B5:2 A5 F#5 E5:4 | A5 A5:8 | D5 F#5:3 A5 F#5 E5 D5:2 | Bm B4:2 D5:2 F#5:4 | A5 E5:3 D5 B4:2 A4:2 | D5 D5:8',
  },
  lead: { A: { voice: 'zither', loud: 0.2, echo: 0.3 }, B: { voice: 'flute', loud: 0.1, echo: 0.4 } },
  band: [
    { voice: 'zither', loud: 0.085, by: 1, echo: 0.2, play: ['1:4 2:2 3:2 .:8', '.:4 3 2 1:2 2:8'] },
    { voice: 'bass', loud: 0.12, play: ['R:8', '.:8'] },
  ],
});
