// What the machines sound like.
import { Synth, type Hiss, type Note } from '../../../shared/engine';

const up = (from: number, n: number, gap: number, loud: number): Note[] => Array.from({ length: n }, (_, i): Note => ['triangle', from * 1.19 ** i, from * 1.19 ** i, gap * 1.5, loud, i * gap]);
const NOTES = {
  // [wave, from Hz, to Hz, seconds, loudness, wait]
  pull: [['hiss', 900, 2600, 0.16, 0.12], ['triangle', 190, 90, 0.12, 0.2, 0.1]],
  force: [['hiss', 700, 3600, 0.26, 0.16], ['square', 150, 75, 0.2, 0.1, 0.1], ['square', 300, 600, 0.14, 0.05, 0.2]],
  turn: ['triangle', 1250, 1150, 0.012, 0.035],
  stop: [['triangle', 230, 140, 0.06, 0.22], ['hiss', 1500, 500, 0.04, 0.09]],
  pin: [['triangle', 700, 980, 0.05, 0.12], ['hiss', 3200, 1500, 0.03, 0.06]],
  out: ['triangle', 900, 620, 0.05, 0.1],
  miss: ['triangle', 210, 170, 0.12, 0.09],
  win: up(523, 3, 0.09, 0.16),
  more: up(523, 6, 0.09, 0.18),
  free: [...up(392, 5, 0.07, 0.14), ['hiss', 1200, 4200, 0.4, 0.07]],
  won: up(440, 8, 0.1, 0.2),
  lost: [['triangle', 330, 300, 0.2, 0.18], ['triangle', 247, 165, 0.5, 0.18, 0.2]],
} satisfies Record<string, Note | Hiss | (Note | Hiss)[]>;
export const sound = new Synth(NOTES);
