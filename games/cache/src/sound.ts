// What it sounds like: glass and small bells, each link of a chain a step higher.
import { Synth, type Hiss, type Note } from '../../../shared/engine';

const STEPS = [523, 587, 659, 784, 880, 1046, 1174];
const clear = Object.fromEntries(STEPS.map((f, i) => [`clear${i + 1}`, [['triangle', f, f, 0.16, 0.13], ['sine', f * 2, f * 2, 0.22, 0.06, 0.05], ['hiss', 3200, 1500, 0.05, 0.04]]])) as unknown as Record<`clear${1 | 2 | 3 | 4 | 5 | 6 | 7}`, (Note | Hiss)[]>;
const NOTES = {
  ...clear,
  pick: ['triangle', 420, 640, 0.1, 0.1], take: ['triangle', 700, 760, 0.05, 0.08], move: ['sine', 360, 380, 0.03, 0.05], swap: ['triangle', 380, 560, 0.08, 0.1], back: [['triangle', 330, 240, 0.09, 0.1], ['triangle', 240, 200, 0.1, 0.1, 0.1]], land: ['hiss', 700, 260, 0.045, 0.05],
  made: [['triangle', 784, 1568, 0.16, 0.12], ['sine', 1568, 1568, 0.25, 0.07, 0.1]], row: [['hiss', 900, 5200, 0.24, 0.13], ['sawtooth', 220, 880, 0.2, 0.05]], pop: [['hiss', 1400, 120, 0.3, 0.2], ['triangle', 160, 60, 0.2, 0.2]], all: [['sine', 440, 1760, 0.4, 0.12], ['sine', 660, 2640, 0.4, 0.07, 0.08], ['hiss', 1200, 6000, 0.35, 0.07]],
  open: [['square', 1300, 1700, 0.03, 0.04], ['triangle', 988, 988, 0.1, 0.1, 0.04]], wiped: ['hiss', 2600, 900, 0.1, 0.07], file: [['triangle', 659, 659, 0.09, 0.15], ['triangle', 988, 988, 0.22, 0.15, 0.09]],
  ready: [['triangle', 784, 784, 0.08, 0.12], ['triangle', 1174, 1174, 0.2, 0.12, 0.08]], skill: [['triangle', 330, 1320, 0.25, 0.16], ['hiss', 800, 3800, 0.2, 0.08]], mix: [['hiss', 1000, 2600, 0.2, 0.09], ['hiss', 2600, 1000, 0.2, 0.09, 0.22]],
  foe: [['sawtooth', 150, 90, 0.2, 0.1], ['square', 210, 120, 0.12, 0.05, 0.08]], down: [['sawtooth', 300, 50, 0.5, 0.13], ['hiss', 1500, 90, 0.5, 0.2], ['triangle', 784, 1568, 0.3, 0.14, 0.35]], sent: ['triangle', 240, 720, 0.2, 0.11], fell: [['square', 130, 60, 0.18, 0.09], ['hiss', 600, 100, 0.2, 0.18]],
  tick: ['square', 880, 880, 0.03, 0.04], go: ['triangle', 660, 1320, 0.25, 0.15], won: [['triangle', 523, 523, 0.13, 0.17], ['triangle', 659, 659, 0.13, 0.17, 0.13], ['triangle', 784, 784, 0.13, 0.17, 0.26], ['triangle', 1046, 1046, 0.55, 0.19, 0.39]], lost: [['triangle', 392, 392, 0.2, 0.15], ['triangle', 330, 330, 0.2, 0.15, 0.2], ['triangle', 262, 262, 0.5, 0.16, 0.4]],
} satisfies Record<string, Note | Hiss | (Note | Hiss)[]>;
export type Name = keyof typeof NOTES;
export const sound = new Synth<Name>(NOTES, 0.03);
