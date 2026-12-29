// What everything sounds like: the weapons as in the unpacking, and what only this game has.
import { Stereo, type Hiss, type Note } from '../engine';
import { NOTES } from '../unpack/sound';

const OWN: Record<string, (Note | Hiss)[]> = {
  crack: [['hiss', 1500, 200, 0.22, 0.5], ['square', 240, 70, 0.12, 0.12]],
  crumble: [['hiss', 900, 60, 2.4, 0.9], ['sine', 70, 26, 1.8, 0.8], ['sawtooth', 90, 30, 0.8, 0.2, 0.15]],
  door: [['square', 260, 140, 0.05, 0.14], ['hiss', 1100, 120, 0.09, 0.2, 0.04]],
  mend: [['triangle', 1500, 900, 0.05, 0.14], ['hiss', 5200, 900, 0.05, 0.12]],
  clank: [['triangle', 420, 180, 0.09, 0.28], ['hiss', 2600, 200, 0.06, 0.2]],
  // Engines are short pieces that overlap, higher the faster it goes.
  bike: [['sawtooth', 108, 112, 0.17, 0.05]],
  jeep: [['sawtooth', 62, 64, 0.17, 0.07]],
  apc: [['sawtooth', 48, 49, 0.17, 0.08], ['hiss', 420, 200, 0.16, 0.06]],
  tank: [['sawtooth', 38, 39, 0.17, 0.1], ['hiss', 700, 200, 0.1, 0.12]],
  heli: [['hiss', 640, 120, 0.11, 0.3], ['sine', 74, 46, 0.1, 0.24]],
  plane: [['sawtooth', 128, 130, 0.17, 0.05], ['hiss', 1600, 900, 0.17, 0.06]],
};
export class Sound extends Stereo<string> { constructor() { super({ ...NOTES, ...OWN }); } }
