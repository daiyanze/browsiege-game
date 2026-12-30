// Tiny synthesised sound effects. No audio files are shipped.
import { Hiss, Note, Synth } from '../../../shared/engine';

export type Sound = 'shot' | 'rocket' | 'boom' | 'hit' | 'crash' | 'coin' | 'punch' | 'ok' | 'fail' | 'siren' | 'door';
export type Sfx = Synth<Sound>;

const SOUNDS: Record<Sound, Note | Hiss | (Note | Hiss)[]> = {
  shot: [['square', 720, 140, 0.09, 0.05], ['hiss', 3000, 80, 0.07, 0.06]],
  rocket: [['hiss', 1200, 80, 0.35, 0.08], ['sawtooth', 220, 60, 0.3, 0.04]],
  boom: [['hiss', 900, 80, 0.55, 0.22], ['sine', 110, 30, 0.5, 0.18]],
  hit: ['hiss', 1800, 80, 0.05, 0.05],
  crash: [['hiss', 1400, 80, 0.3, 0.14], ['triangle', 180, 50, 0.25, 0.08]],
  coin: ['square', 880, 1320, 0.08, 0.035],
  punch: ['triangle', 160, 70, 0.09, 0.1],
  ok: [['square', 523, 523, 0.1, 0.04], ['square', 784, 784, 0.16, 0.04, 0.1]],
  fail: ['sawtooth', 300, 90, 0.4, 0.05],
  siren: ['square', 600, 900, 0.22, 0.025],
  door: ['triangle', 220, 330, 0.07, 0.05],
};

export const makeSfx = (): Sfx => new Synth(SOUNDS, 0.045, 0.001);
