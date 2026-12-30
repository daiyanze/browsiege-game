// What the climb sounds like.
import { Synth, type Note } from '../../../shared/engine';

const NOTES = {
  // [wave, from Hz, to Hz, seconds, loudness]
  jump: ['sine', 300, 560, 0.09, 0.08], again: ['sine', 430, 800, 0.09, 0.08], land: ['triangle', 150, 90, 0.05, 0.1], fell: ['triangle', 130, 50, 0.16, 0.26], grab: ['square', 520, 620, 0.04, 0.05],
  spring: ['sine', 240, 1300, 0.28, 0.14], stomp: ['square', 260, 640, 0.1, 0.12], hit: ['sawtooth', 420, 70, 0.3, 0.2], crack: ['square', 190, 120, 0.05, 0.05], broke: ['triangle', 220, 60, 0.16, 0.14],
  warn: ['square', 760, 760, 0.09, 0.06], shut: ['triangle', 110, 40, 0.2, 0.2], done: ['triangle', 520, 1040, 0.3, 0.14], hurry: [['square', 880, 880, 0.12, 0.1], ['square', 880, 880, 0.12, 0.1, 0.2]], tick: ['square', 660, 660, 0.06, 0.08],
  count: ['square', 440, 440, 0.12, 0.1], go: ['square', 880, 880, 0.3, 0.12], won: [['triangle', 523, 523, 0.16, 0.2], ['triangle', 659, 659, 0.16, 0.2, 0.14], ['triangle', 784, 1046, 0.5, 0.22, 0.28]], lost: ['sawtooth', 260, 60, 0.7, 0.14], pick: ['triangle', 420, 520, 0.05, 0.12],
} satisfies Record<string, Note | Note[]>;
export const sound = new Synth(NOTES);
