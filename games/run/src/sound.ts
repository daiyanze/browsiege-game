// What the shooter sounds like.
import { Synth, type Note } from '../../../shared/engine';

const NOTES = {
  // [wave, from Hz, to Hz, seconds, loudness]
  pistol: ['square', 620, 180, 0.06, 0.05], rapid: ['square', 520, 210, 0.045, 0.045], spread: ['triangle', 260, 60, 0.16, 0.26], beam: ['sawtooth', 1500, 300, 0.2, 0.07], rocket: ['sawtooth', 160, 420, 0.22, 0.09], car: ['square', 330, 120, 0.05, 0.06],
  jump: ['sine', 300, 560, 0.09, 0.07], land: ['triangle', 150, 70, 0.06, 0.12], blow: ['triangle', 210, 50, 0.16, 0.34], throw: ['sine', 420, 760, 0.1, 0.08], blast: ['triangle', 130, 34, 0.4, 0.42],
  block: ['square', 700, 520, 0.05, 0.05], dead: ['square', 380, 70, 0.13, 0.11], broken: ['sawtooth', 300, 80, 0.14, 0.12], aim: ['sine', 980, 760, 0.07, 0.03], stomp: ['triangle', 90, 28, 0.4, 0.5],
  hurt: ['sawtooth', 420, 90, 0.24, 0.2], down: ['sawtooth', 380, 45, 0.7, 0.22], back: ['triangle', 400, 900, 0.2, 0.1], got: ['sine', 620, 1240, 0.14, 0.12], freed: ['triangle', 520, 1560, 0.35, 0.18], empty: ['square', 300, 200, 0.1, 0.07],
  enter: ['triangle', 160, 320, 0.25, 0.16], leave: ['triangle', 320, 180, 0.16, 0.12], boss: ['sawtooth', 70, 130, 0.9, 0.2], jam: ['square', 900, 240, 0.35, 0.1], go: ['square', 660, 880, 0.2, 0.09],
  won: ['triangle', 440, 1320, 0.8, 0.25], over: ['sawtooth', 260, 50, 0.9, 0.18], pick: ['triangle', 420, 520, 0.05, 0.12],
} satisfies Record<string, Note>;
export type Name = keyof typeof NOTES;
export const heard = (n: string): n is Name => n in NOTES;
export const sound = new Synth<Name>(NOTES);
