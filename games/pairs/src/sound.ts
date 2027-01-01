// What it sounds like.
import { Synth, type Hiss, type Note } from '../../../shared/engine';

const NOTES = {
  pick: ['triangle', 620, 700, 0.06, 0.12], drop: ['triangle', 520, 400, 0.06, 0.1], step: ['sine', 480, 480, 0.03, 0.05],
  wrong: [['square', 210, 180, 0.08, 0.045], ['square', 170, 140, 0.1, 0.045, 0.09]],
  // A pair in a row sounds higher than the one before.
  pair1: [['triangle', 523, 523, 0.08, 0.16], ['triangle', 784, 784, 0.14, 0.15, 0.07]], pair2: [['triangle', 587, 587, 0.08, 0.16], ['triangle', 880, 880, 0.14, 0.15, 0.07]],
  pair3: [['triangle', 659, 659, 0.08, 0.16], ['triangle', 988, 988, 0.14, 0.15, 0.07]], pair4: [['triangle', 784, 784, 0.08, 0.16], ['triangle', 1175, 1175, 0.14, 0.15, 0.07]],
  pair5: [['triangle', 880, 880, 0.08, 0.16], ['triangle', 1319, 1319, 0.18, 0.15, 0.07], ['sine', 1760, 1760, 0.14, 0.07, 0.14]],
  moved: ['hiss', 900, 240, 0.12, 0.05], opened: ['sine', 700, 1150, 0.09, 0.07], hint: [['sine', 880, 1320, 0.1, 0.1], ['sine', 1320, 1760, 0.14, 0.08, 0.09]],
  shuffled: [['hiss', 1500, 500, 0.09, 0.1], ['hiss', 1900, 600, 0.09, 0.1, 0.09], ['hiss', 2300, 700, 0.12, 0.1, 0.18]],
  late: [['square', 880, 880, 0.08, 0.05], ['square', 880, 880, 0.08, 0.05, 0.16]],
  won: [['triangle', 523, 523, 0.14, 0.2], ['triangle', 659, 659, 0.14, 0.2, 0.13], ['triangle', 784, 784, 0.14, 0.2, 0.26], ['triangle', 1046, 1046, 0.4, 0.22, 0.39]], lost: [['triangle', 392, 370, 0.2, 0.18], ['triangle', 311, 294, 0.2, 0.18, 0.2], ['triangle', 233, 196, 0.5, 0.2, 0.4]],
} satisfies Record<string, Note | Hiss | (Note | Hiss)[]>;
export type Name = keyof typeof NOTES;
export const heard = (n: string): n is Name => n in NOTES;
export const sound = new Synth<Name>(NOTES);
