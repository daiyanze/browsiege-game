// What the sea battle sounds like.
import { Stereo, type Hiss, type Note } from '../engine';

const NOTES = {
  dd: [['hiss', 3400, 120, 0.22, 0.5], ['sine', 170, 50, 0.18, 0.5]],
  ca: [['hiss', 2400, 90, 0.45, 0.7], ['sine', 120, 36, 0.36, 0.7]],
  bb: [['hiss', 1700, 60, 0.9, 0.9], ['sine', 90, 26, 0.8, 0.9], ['sawtooth', 70, 24, 0.5, 0.2]],
  small: [['hiss', 3800, 200, 0.12, 0.25], ['square', 240, 80, 0.06, 0.06]],
  splash: [['hiss', 900, 2600, 0.5, 0.35], ['hiss', 2600, 500, 0.6, 0.2, 0.25]],
  hit: [['hiss', 2200, 80, 0.35, 0.7], ['square', 160, 50, 0.16, 0.16]],
  clang: [['triangle', 620, 540, 0.3, 0.2], ['triangle', 910, 800, 0.22, 0.12]],
  deep: [['hiss', 1500, 50, 0.9, 0.9], ['sine', 80, 24, 0.9, 0.9], ['sawtooth', 200, 40, 0.4, 0.14]],
  mark: [['triangle', 1200, 1200, 0.05, 0.16]],
  crit: [['triangle', 900, 900, 0.07, 0.2], ['triangle', 1350, 1350, 0.16, 0.22, 0.07]],
  sunk: [['triangle', 660, 660, 0.09, 0.2], ['triangle', 880, 880, 0.09, 0.2, 0.09], ['triangle', 1320, 1320, 0.25, 0.2, 0.18]],
  launch: [['hiss', 600, 2600, 0.4, 0.4], ['sine', 220, 90, 0.2, 0.2]],
  fire: [['hiss', 1400, 300, 0.7, 0.35], ['square', 420, 420, 0.09, 0.1], ['square', 420, 420, 0.09, 0.1, 0.16]],
  torp: [['square', 980, 980, 0.09, 0.14], ['square', 980, 980, 0.09, 0.14, 0.15], ['square', 980, 980, 0.09, 0.14, 0.3]],
  seen: [['triangle', 740, 520, 0.16, 0.16]],
  bell: [['triangle', 1050, 1040, 0.16, 0.1], ['triangle', 1050, 1040, 0.2, 0.08, 0.1]],
  pick: [['triangle', 420, 520, 0.05, 0.14]],
  use: [['sine', 300, 700, 0.2, 0.16]],
  dry: [['square', 170, 150, 0.05, 0.08]],
  won: [['triangle', 523, 523, 0.18, 0.2], ['triangle', 659, 659, 0.18, 0.2, 0.16], ['triangle', 784, 1046, 0.6, 0.22, 0.32]],
  lost: [['sawtooth', 240, 60, 0.9, 0.14]],
} satisfies Record<string, (Note | Hiss)[]>;
export type Sound = keyof typeof NOTES;
export const sound = new Stereo<Sound>(NOTES, 0.05);
