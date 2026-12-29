import { Synth, type Hiss, type Note } from '../engine';

const NOTES = {
  // [wave, from Hz, to Hz, seconds, loudness, wait]
  tap: ['triangle', 520, 640, 0.04, 0.08],
  order: [['triangle', 392, 440, 0.06, 0.12], ['triangle', 587, 659, 0.08, 0.12, 0.06]],
  undo: ['sine', 420, 280, 0.09, 0.09],
  no: ['square', 170, 140, 0.1, 0.05],
  go: [['triangle', 330, 330, 0.1, 0.15], ['triangle', 440, 440, 0.1, 0.15, 0.09], ['triangle', 660, 660, 0.2, 0.16, 0.18]],
  day: ['sine', 880, 880, 0.03, 0.03],
  hit: [['hiss', 1500, 220, 0.14, 0.17], ['triangle', 150, 70, 0.12, 0.16]],
  chain: [['square', 440, 660, 0.07, 0.07], ['square', 587, 880, 0.08, 0.07, 0.07], ['hiss', 2600, 160, 0.3, 0.24, 0.12], ['triangle', 170, 40, 0.32, 0.32, 0.12]],
  took: [['triangle', 523, 523, 0.12, 0.2], ['triangle', 659, 659, 0.12, 0.2, 0.11], ['triangle', 784, 784, 0.3, 0.22, 0.22]],
  bad: [['triangle', 330, 300, 0.18, 0.17], ['triangle', 247, 190, 0.32, 0.17, 0.16]],
  won: [['triangle', 440, 440, 0.14, 0.2], ['triangle', 554, 554, 0.14, 0.2, 0.13], ['triangle', 659, 880, 0.6, 0.22, 0.26]],
} satisfies Record<string, Note | Hiss | (Note | Hiss)[]>;
export const sound = new Synth(NOTES, 0.06);
