// What Full Stack sounds like.
import { Synth, type Hiss, type Note } from '../engine';

const NOTES = {
  // [wave, from Hz, to Hz, seconds, loudness, wait]
  pick: ['triangle', 520, 640, 0.04, 0.08],
  play: [['hiss', 3000, 700, 0.07, 0.16], ['triangle', 240, 150, 0.06, 0.12]],
  cut: [['square', 880, 620, 0.05, 0.06], ['square', 1170, 880, 0.06, 0.06, 0.06]],
  hit: [['triangle', 190, 60, 0.12, 0.3], ['hiss', 2200, 300, 0.09, 0.2]],
  smash: [['triangle', 150, 34, 0.35, 0.42], ['hiss', 1600, 120, 0.35, 0.28]],
  stop: [['square', 260, 210, 0.06, 0.07], ['hiss', 4200, 2600, 0.05, 0.1]],
  hurt: [['sawtooth', 230, 90, 0.16, 0.13], ['hiss', 1300, 250, 0.12, 0.16]],
  block: ['triangle', 300, 460, 0.12, 0.14],
  mark: ['square', 420, 300, 0.1, 0.05],
  rage: ['sawtooth', 130, 210, 0.13, 0.08],
  fury: [['sawtooth', 160, 420, 0.3, 0.11], ['square', 320, 840, 0.3, 0.06]],
  heal: [['triangle', 520, 520, 0.09, 0.12], ['triangle', 780, 780, 0.15, 0.12, 0.08]],
  gone: [['square', 700, 90, 0.22, 0.09], ['hiss', 3000, 200, 0.2, 0.14]],
  gold: [['square', 990, 990, 0.05, 0.05], ['square', 1320, 1320, 0.12, 0.05, 0.05]],
  turn: ['sine', 560, 740, 0.12, 0.08],
  go: [['triangle', 330, 330, 0.07, 0.12], ['triangle', 495, 495, 0.1, 0.12, 0.07]],
  gift: [['triangle', 523, 523, 0.09, 0.14], ['triangle', 659, 659, 0.09, 0.14, 0.08], ['triangle', 784, 784, 0.2, 0.14, 0.16]],
  no: ['square', 180, 140, 0.09, 0.06],
  won: [['triangle', 440, 440, 0.14, 0.2], ['triangle', 554, 554, 0.14, 0.2, 0.13], ['triangle', 659, 880, 0.5, 0.22, 0.26]],
  lost: [['triangle', 330, 300, 0.2, 0.18], ['triangle', 247, 165, 0.5, 0.18, 0.2]],
} satisfies Record<string, Note | Hiss | (Note | Hiss)[]>;
export const sound = new Synth(NOTES);
