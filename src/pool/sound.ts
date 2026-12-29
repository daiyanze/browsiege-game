// What the table sounds like. How loud a knock is comes from how hard it was.
import { Synth, type Hiss, type Note } from '../engine';

const NOTES = {
  cue: [['triangle', 900, 420, 0.035, 0.4], ['hiss', 3200, 900, 0.03, 0.16]],
  hit: [['sine', 2300, 1750, 0.028, 0.5], ['hiss', 6500, 2500, 0.018, 0.2]],
  rail: [['sine', 190, 90, 0.09, 0.5], ['hiss', 700, 200, 0.06, 0.14]],
  pot: [['sine', 240, 80, 0.13, 0.5], ['triangle', 420, 150, 0.06, 0.2, 0.05], ['sine', 170, 70, 0.14, 0.3, 0.13]],
  foul: ['sawtooth', 240, 120, 0.28, 0.12], turn: ['triangle', 520, 620, 0.09, 0.12], good: [['triangle', 660, 660, 0.08, 0.13], ['triangle', 880, 880, 0.14, 0.13, 0.08]],
  won: [['triangle', 523, 523, 0.16, 0.2], ['triangle', 659, 659, 0.16, 0.2, 0.14], ['triangle', 784, 1046, 0.5, 0.22, 0.28]], lost: ['sawtooth', 260, 60, 0.7, 0.12],
} satisfies Record<string, Note | Hiss | (Note | Hiss)[]>;
export const sound = new Synth(NOTES, 0.02);
