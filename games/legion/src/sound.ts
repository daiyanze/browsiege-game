// Short sounds made on the spot, nothing to load.
import { Synth, type Hiss, type Note } from '../../../shared/engine';

const NOTES = {
  // [wave, from Hz, to Hz, seconds, loudness, seconds later]
  pick: ['triangle', 420, 520, 0.05, 0.12], place: ['triangle', 240, 400, 0.1, 0.25], no: ['square', 150, 110, 0.14, 0.09],
  raise: [['triangle', 400, 800, 0.14, 0.2], ['triangle', 600, 1200, 0.16, 0.16, 0.09]], sell: ['sine', 700, 380, 0.12, 0.14], buy: [['sine', 660, 660, 0.06, 0.13], ['sine', 990, 990, 0.09, 0.13, 0.06]], hire: ['sawtooth', 180, 420, 0.14, 0.08],
  stab: ['square', 700, 380, 0.04, 0.025], hit: ['triangle', 190, 70, 0.08, 0.12], zap: ['sawtooth', 900, 1500, 0.05, 0.02], blast: ['triangle', 130, 45, 0.16, 0.14], all: ['square', 300, 120, 0.06, 0.04],
  die: ['square', 420, 640, 0.05, 0.035], fell: ['sine', 380, 120, 0.2, 0.12], shot: ['sawtooth', 260, 700, 0.09, 0.06], pulse: ['triangle', 90, 38, 0.45, 0.32],
  leak: [['sawtooth', 300, 150, 0.16, 0.12], ['sawtooth', 220, 90, 0.24, 0.12, 0.14]], alarm: [['square', 620, 620, 0.09, 0.05], ['square', 470, 470, 0.12, 0.05, 0.12]],
  wave: [['square', 260, 260, 0.1, 0.07], ['square', 390, 390, 0.18, 0.07, 0.11]], boss: [['sawtooth', 110, 90, 0.5, 0.16], ['sawtooth', 78, 65, 0.7, 0.16, 0.3]], clear: [['triangle', 520, 520, 0.09, 0.16], ['triangle', 780, 780, 0.2, 0.16, 0.09]],
  won: [['triangle', 440, 440, 0.16, 0.2], ['triangle', 660, 660, 0.16, 0.2, 0.15], ['triangle', 880, 880, 0.5, 0.22, 0.3]], lost: [['sawtooth', 260, 180, 0.35, 0.13], ['sawtooth', 170, 60, 0.8, 0.13, 0.3]],
} satisfies Record<string, Note | Hiss | (Note | Hiss)[]>;
export type Sound = keyof typeof NOTES;
export const newSound = () => new Synth<Sound>(NOTES, 0.05, 0.001);
