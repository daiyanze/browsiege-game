// What it sounds like.
import { Synth, type Hiss, type Note } from '../../../shared/engine';

const NOTES = {
  // The beat that the banners come on.
  beat: ['triangle', 110, 48, 0.1, 0.16], strong: [['triangle', 150, 44, 0.16, 0.26], ['hiss', 6000, 2500, 0.03, 0.04]],
  cut: [['hiss', 7000, 900, 0.11, 0.24], ['triangle', 420, 160, 0.08, 0.16]], perfect: [['hiss', 9000, 1200, 0.12, 0.24], ['sine', 1320, 1980, 0.12, 0.13], ['triangle', 460, 170, 0.08, 0.18]],
  air: ['hiss', 2600, 500, 0.12, 0.05], missed: [['sawtooth', 190, 70, 0.26, 0.16], ['square', 520, 390, 0.12, 0.04]], wrong: [['square', 240, 150, 0.16, 0.1], ['hiss', 1200, 200, 0.12, 0.14]], letter: [['sine', 520, 260, 0.35, 0.18], ['sine', 392, 196, 0.45, 0.14, 0.1]],
  kept: [['sine', 784, 784, 0.1, 0.12], ['sine', 1175, 1175, 0.2, 0.12, 0.09]], gift: [['square', 988, 988, 0.06, 0.04], ['square', 1319, 1319, 0.16, 0.04, 0.06], ['hiss', 7000, 900, 0.11, 0.2]],
  shield: [['sine', 392, 784, 0.2, 0.16], ['triangle', 784, 1175, 0.22, 0.14, 0.08]], blocked: [['square', 1568, 1175, 0.09, 0.05], ['triangle', 330, 165, 0.2, 0.24], ['hiss', 8000, 2500, 0.1, 0.14]],
  row: [['triangle', 523, 523, 0.08, 0.16], ['triangle', 659, 659, 0.08, 0.16, 0.07], ['triangle', 784, 1046, 0.2, 0.16, 0.14]], wave: [['triangle', 330, 330, 0.12, 0.18], ['triangle', 494, 494, 0.24, 0.18, 0.12]],
  boss: [['sawtooth', 70, 140, 0.9, 0.17], ['square', 740, 740, 0.1, 0.05], ['square', 740, 740, 0.1, 0.05, 0.2]], burst: [['hiss', 5000, 150, 0.6, 0.35], ['triangle', 200, 40, 0.5, 0.3]],
  won: [['triangle', 523, 523, 0.16, 0.2], ['triangle', 659, 659, 0.16, 0.2, 0.15], ['triangle', 784, 1046, 0.5, 0.22, 0.3]], lost: ['sawtooth', 260, 50, 0.9, 0.16],
  pick: ['triangle', 420, 640, 0.14, 0.12], joined: [['triangle', 520, 780, 0.12, 0.16], ['triangle', 780, 1170, 0.18, 0.16, 0.1]],
} satisfies Record<string, Note | Hiss | (Note | Hiss)[]>;
export type Name = keyof typeof NOTES;
export const sound = new Synth<Name>(NOTES);
