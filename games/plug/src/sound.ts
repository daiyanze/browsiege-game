// What the field sounds like.
import { Synth, type Hiss, type Note } from '../../../shared/engine';

const NOTES = {
  // [wave, from Hz, to Hz, seconds, loudness, wait]
  swing: ['hiss', 1800, 500, 0.09, 0.12], shoot: ['triangle', 760, 420, 0.07, 0.09], hit: ['triangle', 240, 120, 0.07, 0.14], hurt: ['square', 170, 90, 0.1, 0.1], last: ['triangle', 880, 1320, 0.06, 0.1],
  cast0: [['sine', 420, 820, 0.12, 0.14], ['hiss', 2400, 700, 0.14, 0.1]], cast1: [['sine', 320, 640, 0.14, 0.14], ['triangle', 640, 960, 0.1, 0.08, 0.05]], cast2: [['sawtooth', 110, 440, 0.32, 0.12], ['hiss', 900, 4000, 0.34, 0.16], ['sine', 440, 880, 0.3, 0.12, 0.12]],
  boom: [['hiss', 1400, 160, 0.28, 0.26], ['triangle', 150, 46, 0.26, 0.26]], heal: [['sine', 520, 780, 0.14, 0.09], ['sine', 780, 1040, 0.16, 0.07, 0.08]],
  tower: ['square', 320, 110, 0.12, 0.09], fall: [['hiss', 900, 90, 0.7, 0.34], ['sawtooth', 120, 34, 0.6, 0.18]], plug: [['square', 900, 200, 0.08, 0.14], ['hiss', 5000, 600, 0.3, 0.22, 0.04], ['triangle', 392, 784, 0.3, 0.16, 0.12]], bad: [['triangle', 392, 294, 0.16, 0.16], ['triangle', 262, 196, 0.3, 0.16, 0.15]],
  kill: [['triangle', 523, 523, 0.08, 0.16], ['triangle', 784, 1046, 0.2, 0.18, 0.08]], out: ['sawtooth', 360, 50, 0.5, 0.16], mate: ['triangle', 330, 220, 0.18, 0.1], level: [['triangle', 523, 523, 0.08, 0.13], ['triangle', 659, 659, 0.08, 0.13, 0.08], ['triangle', 784, 784, 0.18, 0.14, 0.16]],
  bytes: ['square', 1180, 1560, 0.05, 0.05], buy: [['triangle', 620, 620, 0.06, 0.14], ['triangle', 930, 930, 0.12, 0.14, 0.06]], no: ['square', 150, 130, 0.12, 0.08], home: ['sine', 300, 900, 0.4, 0.12], back: ['sine', 420, 840, 0.22, 0.12],
  boss: [['sawtooth', 90, 70, 0.5, 0.18], ['square', 220, 200, 0.4, 0.08, 0.1]], reboot: [['sine', 880, 440, 0.18, 0.12], ['sine', 660, 330, 0.26, 0.12, 0.16]], turn: [['sine', 300, 500, 0.12, 0.08], ['sine', 500, 300, 0.12, 0.08, 0.12]], wave: ['triangle', 392, 523, 0.18, 0.1], call: [['square', 660, 660, 0.07, 0.08], ['square', 880, 880, 0.12, 0.08, 0.08]], pull: ['sawtooth', 200, 340, 0.12, 0.06],
  won: [['triangle', 523, 523, 0.16, 0.2], ['triangle', 659, 659, 0.16, 0.2, 0.14], ['triangle', 784, 1046, 0.55, 0.22, 0.28]], lost: ['sawtooth', 260, 50, 0.8, 0.14], pick: ['triangle', 420, 520, 0.05, 0.12],
} satisfies Record<string, Note | (Note | Hiss)[] | Hiss>;
export const sound = new Synth(NOTES);
