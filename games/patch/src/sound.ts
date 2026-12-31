// What Load More sounds like.
import { Synth, type Hiss, type Note } from '../../../shared/engine';

const NOTES = {
  // [wave, from Hz, to Hz, seconds, loudness, wait]
  pick: ['triangle', 520, 640, 0.04, 0.08],
  no: ['square', 180, 140, 0.09, 0.05],
  step: ['hiss', 900, 400, 0.04, 0.05],
  hit: [['triangle', 190, 60, 0.12, 0.28], ['hiss', 2200, 300, 0.09, 0.18]],
  smash: [['triangle', 150, 34, 0.3, 0.38], ['hiss', 1600, 120, 0.3, 0.24]],
  shot: [['square', 760, 240, 0.09, 0.06], ['hiss', 3800, 900, 0.07, 0.12]],
  boom: [['triangle', 120, 30, 0.4, 0.4], ['hiss', 1400, 90, 0.4, 0.28]],
  key: [['hiss', 3000, 900, 0.05, 0.16], ['square', 660, 990, 0.12, 0.05, 0.04]],
  heal: [['triangle', 520, 520, 0.09, 0.12], ['triangle', 780, 780, 0.15, 0.12, 0.08]],
  take: [['square', 990, 990, 0.05, 0.05], ['square', 1320, 1320, 0.12, 0.05, 0.05]],
  mine: [['triangle', 330, 330, 0.09, 0.14], ['triangle', 494, 494, 0.16, 0.14, 0.08]],
  gift: [['triangle', 523, 523, 0.09, 0.14], ['triangle', 659, 659, 0.09, 0.14, 0.08], ['triangle', 784, 784, 0.2, 0.14, 0.16]],
  build: [['hiss', 1200, 500, 0.08, 0.2], ['hiss', 1200, 500, 0.08, 0.2, 0.12], ['triangle', 392, 523, 0.22, 0.14, 0.24]],
  day: [['sine', 440, 440, 0.12, 0.08], ['sine', 587, 587, 0.18, 0.08, 0.1]],
  patch: [['triangle', 392, 392, 0.1, 0.14], ['triangle', 523, 523, 0.1, 0.14, 0.1], ['triangle', 659, 659, 0.1, 0.14, 0.2], ['triangle', 784, 784, 0.3, 0.14, 0.3]],
  fight: [['sawtooth', 147, 147, 0.16, 0.12], ['sawtooth', 196, 196, 0.3, 0.12, 0.16]],
  won: [['triangle', 440, 440, 0.14, 0.2], ['triangle', 554, 554, 0.14, 0.2, 0.13], ['triangle', 659, 880, 0.5, 0.22, 0.26]],
  lost: [['triangle', 330, 300, 0.2, 0.18], ['triangle', 247, 165, 0.5, 0.18, 0.2]],
} satisfies Record<string, Note | Hiss | (Note | Hiss)[]>;
export const sound = new Synth(NOTES);
