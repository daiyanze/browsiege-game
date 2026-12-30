// What the island sounds like. All of it is made on the spot.
import { Synth, type Hiss, type Note } from '../../../shared/engine';

const NOTES = {
  pick: ['triangle', 420, 520, 0.05, 0.12], miss: ['hiss', 1400, 500, 0.08, 0.06], chop: [['triangle', 210, 120, 0.07, 0.22], ['hiss', 2400, 700, 0.06, 0.08]], thud: ['square', 170, 80, 0.07, 0.12], dead: [['sawtooth', 320, 70, 0.28, 0.12], ['triangle', 520, 780, 0.12, 0.1, 0.12]],
  hurt: ['sawtooth', 300, 110, 0.16, 0.18], bitten: ['triangle', 140, 80, 0.08, 0.12], broke: [['hiss', 1800, 200, 0.3, 0.2], ['triangle', 120, 45, 0.25, 0.2]], built: [['triangle', 260, 260, 0.06, 0.18], ['triangle', 390, 390, 0.1, 0.18, 0.08]], repair: ['triangle', 330, 420, 0.07, 0.14],
  razed: [['triangle', 300, 150, 0.1, 0.16], ['hiss', 1500, 400, 0.14, 0.1]],
  made: ['triangle', 620, 760, 0.06, 0.05], blast: [['triangle', 130, 45, 0.2, 0.2], ['hiss', 1200, 200, 0.18, 0.12]], upgrade: [['triangle', 392, 392, 0.08, 0.18], ['triangle', 587, 587, 0.08, 0.18, 0.08], ['triangle', 784, 784, 0.18, 0.18, 0.16]],
  shoot: ['hiss', 3000, 900, 0.09, 0.09], eat: [['square', 260, 180, 0.05, 0.08], ['square', 240, 170, 0.05, 0.08, 0.1]], no: ['square', 150, 120, 0.12, 0.09], howl: ['sawtooth', 520, 760, 0.16, 0.07], part: [['triangle', 523, 523, 0.1, 0.18], ['triangle', 784, 784, 0.18, 0.18, 0.1]],
  fix: [['triangle', 392, 392, 0.1, 0.18], ['triangle', 523, 523, 0.1, 0.18, 0.1], ['triangle', 659, 659, 0.2, 0.18, 0.2]], call: [['square', 880, 880, 0.12, 0.09], ['square', 1175, 1175, 0.12, 0.09, 0.18], ['square', 880, 880, 0.12, 0.09, 0.36]],
  night: [['sine', 220, 165, 0.6, 0.2], ['sine', 165, 110, 0.8, 0.2, 0.4]], day: [['sine', 330, 440, 0.3, 0.16], ['sine', 440, 660, 0.5, 0.16, 0.25]], boss: [['sawtooth', 90, 42, 1.1, 0.3], ['hiss', 700, 120, 1, 0.22]],
  won: [['triangle', 523, 523, 0.16, 0.2], ['triangle', 659, 659, 0.16, 0.2, 0.14], ['triangle', 784, 1046, 0.5, 0.22, 0.28]], lost: ['sawtooth', 260, 60, 0.7, 0.14],
} satisfies Record<string, Note | Hiss | (Note | Hiss)[]>;
export const sound = new Synth(NOTES);
