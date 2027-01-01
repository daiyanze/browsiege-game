import { Synth, type Hiss, type Note } from '../../../shared/engine';
const up = (from: number, n: number, gap: number, loud: number): Note[] => Array.from({ length: n }, (_, i): Note => ['triangle', from * 1.19 ** i, from * 1.19 ** i, gap * 1.5, loud, i * gap]);
const NOTES = {
  // [wave, from Hz, to Hz, seconds, loudness, wait]
  roll: [['hiss', 2400, 900, 0.05, 0.12], ['hiss', 1900, 800, 0.05, 0.12, 0.11], ['hiss', 2600, 900, 0.05, 0.12, 0.2], ['hiss', 1700, 700, 0.05, 0.1, 0.31]],
  die: [['triangle', 260, 150, 0.07, 0.24], ['hiss', 1500, 500, 0.04, 0.09]],
  six: up(523, 3, 0.07, 0.14),
  step: ['triangle', 620, 760, 0.045, 0.1],
  out: [['hiss', 600, 2800, 0.35, 0.12], ['triangle', 220, 660, 0.3, 0.14]],
  jump: ['triangle', 420, 880, 0.16, 0.16],
  fly: [['hiss', 700, 3400, 0.7, 0.14], ['triangle', 330, 990, 0.6, 0.12]],
  hit: [['square', 300, 70, 0.28, 0.1], ['hiss', 2200, 300, 0.3, 0.18]],
  home: up(587, 5, 0.07, 0.16),
  stuck: ['triangle', 210, 170, 0.12, 0.09],
  pick: ['triangle', 700, 980, 0.05, 0.1],
  won: up(440, 8, 0.1, 0.2),
  lost: [['triangle', 330, 300, 0.2, 0.18], ['triangle', 247, 165, 0.5, 0.18, 0.2]],
} satisfies Record<string, Note | Hiss | (Note | Hiss)[]>;
export const sound = new Synth(NOTES);
