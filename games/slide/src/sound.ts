// What it sounds like.
import { Synth, type Hiss, type Note } from '../../../shared/engine';

const NOTES = {
  pistol: ['square', 620, 200, 0.05, 0.028], spread: ['triangle', 260, 60, 0.13, 0.14], dart: ['sine', 900, 380, 0.07, 0.05], loadBeam: ['sawtooth', 1300, 700, 0.05, 0.018], rocket: ['sawtooth', 170, 420, 0.18, 0.06],
  hit: ['square', 300, 200, 0.03, 0.018], dead: ['square', 420, 90, 0.1, 0.05], bang: ['hiss', 1400, 90, 0.4, 0.3], bite: ['triangle', 260, 60, 0.12, 0.2], hook: ['sine', 500, 1000, 0.12, 0.08], quack: ['sawtooth', 420, 260, 0.14, 0.08], ice: ['triangle', 1500, 700, 0.3, 0.09],
  coin: [['square', 988, 988, 0.06, 0.035], ['square', 1319, 1319, 0.14, 0.035, 0.06]], joined: [['triangle', 520, 780, 0.12, 0.16], ['triangle', 780, 1170, 0.18, 0.16, 0.1]], fell: ['sawtooth', 380, 60, 0.6, 0.16],
  gun: [['triangle', 330, 660, 0.12, 0.2], ['square', 660, 1320, 0.22, 0.06, 0.1]], full: ['sine', 620, 1240, 0.16, 0.1], hurt: ['sawtooth', 300, 80, 0.2, 0.17], block: ['square', 1000, 640, 0.12, 0.06],
  warn: [['square', 740, 740, 0.1, 0.06], ['square', 740, 740, 0.1, 0.06, 0.2]], strike: ['triangle', 120, 30, 0.5, 0.45], boss: ['sawtooth', 70, 140, 0.9, 0.17], pick: ['triangle', 420, 640, 0.14, 0.12], picked: ['triangle', 640, 960, 0.14, 0.14],
  won: [['triangle', 523, 523, 0.16, 0.2], ['triangle', 659, 659, 0.16, 0.2, 0.15], ['triangle', 784, 1046, 0.5, 0.22, 0.3]], lost: ['sawtooth', 260, 50, 0.9, 0.16],
} satisfies Record<string, Note | Hiss | (Note | Hiss)[]>;
export type Name = keyof typeof NOTES;
export const heard = (n: string): n is Name => n in NOTES;
export const sound = new Synth<Name>(NOTES);
