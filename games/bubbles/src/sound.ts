// What the bubbles sound like.
import { Synth, type Hiss, type Note } from '../../../shared/engine';

const NOTES = {
  // [wave, from Hz, to Hz, seconds, loudness, wait]
  drop: ['sine', 210, 430, 0.1, 0.16], send: [['hiss', 2600, 300, 0.24, 0.22], ['triangle', 190, 60, 0.2, 0.24], ['sine', 900, 1500, 0.08, 0.05]], box: ['triangle', 260, 90, 0.1, 0.12], item: [['triangle', 620, 620, 0.06, 0.12], ['triangle', 930, 930, 0.1, 0.12, 0.06]],
  hung: [['square', 330, 330, 0.12, 0.12], ['square', 220, 220, 0.22, 0.12, 0.13]], freed: [['sine', 440, 880, 0.14, 0.16], ['sine', 880, 1320, 0.16, 0.12, 0.1]], out: ['sawtooth', 380, 60, 0.35, 0.16], push: ['triangle', 160, 320, 0.09, 0.16], link: ['sine', 500, 1400, 0.16, 0.1], use: ['sine', 700, 1050, 0.12, 0.12],
  load: [['triangle', 520, 520, 0.06, 0.14], ['triangle', 700, 700, 0.08, 0.14, 0.07]], score: [['triangle', 523, 523, 0.1, 0.18], ['triangle', 784, 784, 0.22, 0.18, 0.1]], lose: [['triangle', 392, 392, 0.12, 0.14], ['triangle', 262, 262, 0.24, 0.14, 0.12]], back: ['sine', 300, 700, 0.18, 0.1],
  closing: [['square', 880, 880, 0.12, 0.1], ['square', 880, 880, 0.12, 0.1, 0.2]], closed: ['triangle', 120, 60, 0.09, 0.12], count: ['square', 440, 440, 0.12, 0.08], go: ['square', 880, 880, 0.3, 0.1], tick: ['square', 660, 660, 0.05, 0.06],
  won: [['triangle', 523, 523, 0.16, 0.2], ['triangle', 659, 659, 0.16, 0.2, 0.14], ['triangle', 784, 1046, 0.5, 0.22, 0.28]], lost: ['sawtooth', 260, 60, 0.7, 0.12], pick: ['triangle', 420, 520, 0.05, 0.12],
} satisfies Record<string, Note | (Note | Hiss)[]>;
export const sound = new Synth(NOTES);
