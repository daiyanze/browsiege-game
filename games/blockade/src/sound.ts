// What the sea battle sounds like.
import GUNS from 'virtual:guns';
import { Stereo, type Hiss, type Note } from '../../../shared/engine';
import { KM } from './data';

/** The recordings whose names begin so. */
const takes = (name: string): string[] => Object.keys(GUNS).filter((k) => k === name || k.startsWith(`${name}-`)).map((k) => GUNS[k]);

const NOTES = {
  dd: takes('dd'), ca: takes('ca'), bb: takes('bb'), cv: takes('dd'), flak: takes('dd'), far: takes('far'), over: takes('over'), splash: takes('splash'), hit: takes('hit'), deep: takes('bb'),
  small: [['hiss', 3800, 200, 0.12, 0.25], ['square', 240, 80, 0.06, 0.06]],
  clang: [['triangle', 620, 540, 0.3, 0.2], ['triangle', 910, 800, 0.22, 0.12]],
  mark: [['triangle', 1200, 1200, 0.05, 0.16]],
  crit: [['triangle', 900, 900, 0.07, 0.2], ['triangle', 1350, 1350, 0.16, 0.22, 0.07]],
  sunk: [['triangle', 660, 660, 0.09, 0.2], ['triangle', 880, 880, 0.09, 0.2, 0.09], ['triangle', 1320, 1320, 0.25, 0.2, 0.18]],
  // The breech closes: that turret is loaded.
  load: [['hiss', 2600, 500, 0.07, 0.2], ['square', 190, 120, 0.06, 0.05], ['hiss', 1500, 300, 0.12, 0.24, 0.11], ['triangle', 520, 480, 0.12, 0.07, 0.12]],
  launch: [['hiss', 600, 2600, 0.4, 0.4], ['sine', 220, 90, 0.2, 0.2]],
  fire: [['hiss', 1400, 300, 0.7, 0.35], ['square', 420, 420, 0.09, 0.1], ['square', 420, 420, 0.09, 0.1, 0.16]],
  torp: [['square', 980, 980, 0.09, 0.14], ['square', 980, 980, 0.09, 0.14, 0.15], ['square', 980, 980, 0.09, 0.14, 0.3]],
  seen: [['triangle', 740, 520, 0.16, 0.16]],
  bell: [['triangle', 1050, 1040, 0.16, 0.1], ['triangle', 1050, 1040, 0.2, 0.08, 0.1]],
  pick: [['triangle', 420, 520, 0.05, 0.14]],
  use: [['sine', 300, 700, 0.2, 0.16]],
  dry: [['square', 170, 150, 0.05, 0.08]],
  // Paper through the air, and paper that is torn.
  whoosh: [['hiss', 400, 2200, 0.7, 0.3], ['hiss', 900, 3200, 0.5, 0.2, 0.25]],
  tear: [['hiss', 5200, 1400, 0.16, 0.3], ['hiss', 3000, 700, 0.2, 0.22, 0.12]],
  won: [['triangle', 523, 523, 0.18, 0.2], ['triangle', 659, 659, 0.18, 0.2, 0.16], ['triangle', 784, 1046, 0.6, 0.22, 0.32]],
  lost: [['sawtooth', 240, 60, 0.9, 0.14]],
} satisfies Record<string, (Note | Hiss)[] | string[]>;
export type Sound = keyof typeof NOTES;
export const sound = new Stereo<Sound>(NOTES, 0.05);

/**
 * Something heard across the water: with the distance it gets quieter and duller, and comes later. Over a
 * whole sea real sound would take half a minute, so it is some five times as fast as in truth, but the flash still comes first.
 */
export function across(name: Sound, far: number, side: number, loud = 1, tune = 1, wait = 0): void {
  const km = far / KM;
  sound.hear(name, { loud: loud / (1 + (km / 3.2) ** 1.4), side: side * Math.min(1, km), dull: 350 + 17000 * Math.exp(-km / 2.6), tune, wait: wait + Math.min(4, km * 0.2) });
}
