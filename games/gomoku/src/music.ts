// Circles of notes that run into each other. It is our own.
import { band } from '../../../shared/content/music';

export const song = band({
  loud: 0.95, bpm: 96, form: 'aABA', verses: {
    A: 'Fmaj9 C6:8 | Fmaj9 G5:4 A5:4 | Dm7 A5:8 | Dm7 C6:4 F5:4 | Am7 E5:8 | Am7 G5:4 C6:4 | Bbmaj7 D6:8 | C9 Bb5:4 G5:4',
    B: 'Dbmaj7 C6:8 | Dbmaj7 Ab5:4 F5:4 | Ebmaj7 Bb5:8 | Ebmaj7 D6:4 G5:4 | Cm7 G5:8 | Cm7 Bb5:4 Eb5:4 | Bbmaj7 F5:8 | Csus G5:4 C6:4',
  },
  lead: { voice: 'hum', loud: 0.141, echo: 0.3, oct: -1 },
  band: [
    { voice: 'vibes', loud: 0.07, by: 1, play: '1 . 2 4 . 3 . 2 4 . 1 3 . 2 4 .' },
    { voice: 'pizz', loud: 0.13, oct: 1, by: 1, play: '. 3 . 1 . . 3 . . 1 . 3 . . 1 .', },
    { voice: 'box', loud: 0.06, oct: 1, by: 1, only: 'B', play: '4 . . 3 . . 2 . . 4 . . 3 . 2 .' },
    { voice: 'bass', loud: 0.2, play: ['R:8', 'V:8'] },
  ],
});
