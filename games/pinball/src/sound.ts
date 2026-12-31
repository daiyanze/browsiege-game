// What it sounds like: steel on wood, bells and coils.
import { Synth, type Hiss, type Note } from '../../../shared/engine';

const NOTES = {
  knock: [['triangle', 240, 150, 0.045, 0.09], ['hiss', 1800, 500, 0.03, 0.05]], flip: [['square', 130, 70, 0.045, 0.06], ['hiss', 1100, 200, 0.05, 0.08]], shot: [['hiss', 900, 3000, 0.22, 0.12], ['sawtooth', 110, 320, 0.16, 0.05]],
  bump: [['square', 330, 210, 0.05, 0.05], ['triangle', 880, 880, 0.14, 0.12]], sling: [['square', 250, 160, 0.045, 0.05], ['triangle', 587, 587, 0.09, 0.08]], peg: ['sine', 1250, 1130, 0.045, 0.06], core: [['sawtooth', 160, 80, 0.1, 0.09], ['triangle', 988, 988, 0.18, 0.12]],
  target: [['triangle', 660, 660, 0.08, 0.12], ['hiss', 2600, 800, 0.03, 0.06]], brick: [['hiss', 2200, 300, 0.11, 0.13], ['square', 190, 90, 0.07, 0.05]], bank: [['triangle', 523, 523, 0.09, 0.14], ['triangle', 784, 784, 0.16, 0.14, 0.08]], wall: [['hiss', 1600, 80, 0.5, 0.22], ['triangle', 392, 784, 0.3, 0.16, 0.1]],
  lane: ['sine', 784, 988, 0.09, 0.11], lanes: [['triangle', 659, 659, 0.08, 0.13], ['triangle', 784, 784, 0.08, 0.13, 0.07], ['triangle', 1046, 1046, 0.2, 0.13, 0.14]], spin: ['square', 1400, 1250, 0.022, 0.022], ramp: [['triangle', 440, 880, 0.18, 0.14], ['triangle', 1174, 1174, 0.2, 0.11, 0.16]], up: [['triangle', 330, 990, 0.35, 0.15]],
  hole: [['sine', 520, 160, 0.22, 0.17], ['square', 140, 90, 0.05, 0.05, 0.6]], port: [['sine', 300, 1300, 0.22, 0.12], ['sine', 1300, 500, 0.18, 0.1, 0.45]], cross: ['triangle', 740, 1108, 0.12, 0.12], magnet: ['sine', 170, 260, 0.2, 0.13], lock: [['square', 180, 90, 0.08, 0.07], ['triangle', 494, 370, 0.3, 0.14, 0.08]],
  multi: [['triangle', 523, 1046, 0.3, 0.17], ['triangle', 659, 1318, 0.3, 0.15, 0.12], ['triangle', 784, 1568, 0.45, 0.15, 0.24]], task: [['triangle', 523, 523, 0.1, 0.17], ['triangle', 659, 659, 0.1, 0.17, 0.1], ['triangle', 1046, 1046, 0.3, 0.17, 0.2]], clear: [['triangle', 523, 523, 0.14, 0.18], ['triangle', 659, 659, 0.14, 0.18, 0.13], ['triangle', 784, 784, 0.14, 0.18, 0.26], ['triangle', 1046, 1046, 0.6, 0.2, 0.39]],
  mult: ['triangle', 880, 1760, 0.22, 0.13], push: ['triangle', 95, 45, 0.15, 0.3], tilt: ['sawtooth', 210, 55, 0.7, 0.17], saved: [['sine', 440, 880, 0.14, 0.14], ['sine', 660, 1320, 0.18, 0.12, 0.12]], lost: [['triangle', 330, 110, 0.55, 0.2]], ball: ['square', 110, 170, 0.07, 0.05], rise: ['hiss', 700, 1800, 0.07, 0.06], over: [['triangle', 392, 392, 0.2, 0.17], ['triangle', 330, 330, 0.2, 0.17, 0.2], ['triangle', 262, 262, 0.6, 0.18, 0.4]], pick: ['triangle', 420, 640, 0.1, 0.1],
} satisfies Record<string, Note | Hiss | (Note | Hiss)[]>;
export type Name = keyof typeof NOTES;
export const heard = (n: string): n is Name => n in NOTES;
export const sound = new Synth<Name>(NOTES, 0.03);
