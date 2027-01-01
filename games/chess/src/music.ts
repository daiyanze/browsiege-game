// A waltz for a piano. It is our own.
import { band } from '../../../shared/content/music';

export const song = band({
  loud: 0.55, bpm: 112, beats: 3, swing: 0.2, form: 'ABA', verses: {
    A: 'Dm7 A4:2 D5:2 F5:2 | Bm7b5 F5:3 E5 D5:2 | E7b9 G#4:2 B4:2 D5:2 | Am7 C5:6 | Fmaj7 A5:3 G5 E5:2 | Bbmaj7 D5:2 F5:2 A5:2 | Em7b5 G5:3 F5 E5:2 | A7b9 C#5:6 | Dm7 D5:2 A5:2 F5:2 | Gm7 Bb5:3 A5 G5:2 | C9 E5:2 G5:2 Bb5:2 | Fmaj7 A5:6 | Bbmaj7 F5:3 D5 Bb4:2 | Em7b5 Bb4:2 D5:2 E5:2 | A7b9 G5:2 E5:2 C#5:2 | Dm6 D5:6',
    B: 'Bbmaj7 F5:4 D5:2 | C9 E5:4 D5:2 | Am7 C5:2 E5:2 G5:2 | Dm7 F5:6 | Gm7 D5:2 G5:2 Bb5:2 | Em7b5 Bb5:3 A5 G5:2 | A7b9 E5:2 G5:2 C#5:2 | Dm7 D5:6',
  },
  lead: { voice: 'piano', loud: 0.19, echo: 0.2 },
  band: [
    { voice: 'bass', loud: 0.2, play: ['R:6', 'V:6'] },
    { voice: 'piano', loud: 0.05, play: '.:2 K:2 K:2' },
    { voice: 'bows', loud: 0.018, only: 'B', play: 'K:6' },
  ],
});
