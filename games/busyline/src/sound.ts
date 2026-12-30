// What everything sounds like: the weapons as in the unpacking, and what only this game has.
import { Stereo, type Hiss, type Note } from '../../../shared/engine';
import { NOTES } from '../../unpack/src/sound';

const OWN: Record<string, (Note | Hiss)[]> = {
  crack: [['hiss', 1500, 200, 0.22, 0.5], ['square', 240, 70, 0.12, 0.12]],
  crumble: [['hiss', 900, 60, 2.4, 0.9], ['sine', 70, 26, 1.8, 0.8], ['sawtooth', 90, 30, 0.8, 0.2, 0.15]],
  boost: [['sine', 90, 70, 0.1, 0.4], ['sine', 90, 70, 0.1, 0.4, 0.16], ['triangle', 420, 1300, 0.35, 0.16, 0.05]],
  charge: [['sine', 240, 900, 1.7, 0.1], ['square', 980, 980, 0.06, 0.08, 0.5], ['square', 980, 980, 0.06, 0.08, 1], ['square', 980, 980, 0.06, 0.08, 1.5]],
  shock: [['sine', 700, 1500, 0.4, 0.14], ['square', 130, 50, 0.16, 0.3, 0.42], ['hiss', 3000, 300, 0.14, 0.35, 0.42]],
  crate: [['sine', 150, 70, 0.14, 0.45], ['hiss', 900, 200, 0.1, 0.25]],
  got: [['triangle', 900, 1250, 0.06, 0.12], ['triangle', 1250, 1250, 0.05, 0.1, 0.06]],
  silk: [['hiss', 700, 2600, 0.35, 0.4]],
  known: [['square', 980, 980, 0.07, 0.12], ['square', 740, 740, 0.12, 0.12, 0.09]],
  spot: [['triangle', 1500, 1500, 0.05, 0.16], ['triangle', 2000, 2000, 0.08, 0.16, 0.06]],
  door: [['square', 260, 140, 0.05, 0.14], ['hiss', 1100, 120, 0.09, 0.2, 0.04]],
  mend: [['triangle', 1500, 900, 0.05, 0.14], ['hiss', 5200, 900, 0.05, 0.12]],
  clank: [['triangle', 420, 180, 0.09, 0.28], ['hiss', 2600, 200, 0.06, 0.2]],
  // A bullet that only leaves a scratch.
  ping: [['triangle', 2600, 3300, 0.05, 0.1], ['hiss', 6000, 3000, 0.03, 0.08]],
  // A station starts to send.
  relay: [['sine', 520, 520, 0.12, 0.2], ['sine', 780, 780, 0.12, 0.2, 0.14], ['sine', 1040, 1560, 0.4, 0.2, 0.28]],
  relayOff: [['sine', 780, 520, 0.2, 0.22], ['sine', 390, 110, 0.7, 0.26, 0.2], ['hiss', 1800, 200, 0.5, 0.18, 0.2]],
  // Engines are short pieces that overlap, higher the faster it goes.
  bike: [['sawtooth', 108, 112, 0.17, 0.05]],
  jeep: [['sawtooth', 62, 64, 0.17, 0.07]],
  apc: [['sawtooth', 48, 49, 0.17, 0.08], ['hiss', 420, 200, 0.16, 0.06]],
  tank: [['sawtooth', 38, 39, 0.17, 0.1], ['hiss', 700, 200, 0.1, 0.12]],
  base: [['sawtooth', 44, 45, 0.17, 0.09], ['sine', 260, 262, 0.17, 0.02]],
  truck: [['sawtooth', 55, 57, 0.17, 0.08]],
  heli: [['hiss', 640, 120, 0.11, 0.3], ['sine', 74, 46, 0.1, 0.24]],
  plane: [['sawtooth', 128, 130, 0.17, 0.05], ['hiss', 1600, 900, 0.17, 0.06]],
};
export class Sound extends Stereo<string> { constructor() { super({ ...NOTES, ...OWN }); } }
