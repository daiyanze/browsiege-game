// What the basketball sounds like.
import { Synth, type Note } from '../../../shared/engine';

const NOTES = {
  // [wave, from Hz, to Hz, seconds, loudness]
  bounce: ['sine', 150, 62, 0.09, 0.3], pass: ['triangle', 520, 330, 0.07, 0.07], catch: ['triangle', 210, 130, 0.06, 0.14], shot: ['sine', 330, 620, 0.12, 0.07], leap: ['sine', 260, 430, 0.08, 0.05],
  snatch: ['square', 190, 95, 0.13, 0.16], ours: ['triangle', 392, 784, 0.2, 0.16], theirs: ['triangle', 392, 208, 0.22, 0.11],
  rim: ['square', 880, 640, 0.09, 0.09], board: ['triangle', 240, 110, 0.12, 0.26], net: ['sawtooth', 2600, 500, 0.16, 0.05], drive: ['sine', 420, 760, 0.09, 0.06], block: ['square', 260, 55, 0.2, 0.28], steal: ['triangle', 700, 1150, 0.12, 0.14],
  dunk: ['triangle', 130, 36, 0.34, 0.45], bump: ['triangle', 120, 70, 0.1, 0.16], no: ['square', 210, 160, 0.12, 0.07], call: ['square', 760, 980, 0.09, 0.06], horn: ['sawtooth', 330, 310, 0.6, 0.12], go: ['square', 880, 880, 0.2, 0.08],
  point: ['triangle', 523, 1046, 0.28, 0.16], against: ['triangle', 330, 196, 0.3, 0.12], won: ['triangle', 440, 1320, 0.8, 0.25], lost: ['sawtooth', 260, 70, 0.9, 0.14], pick: ['triangle', 420, 520, 0.05, 0.12],
} satisfies Record<string, Note>;
export const sound = new Synth(NOTES);
