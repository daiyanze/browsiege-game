// The computer players. They know what everybody can read in the odds, and never what comes next.
import { HOUSE, advice, chance, dice, type Move, type Seat } from './rules';

export interface Skill { /** Which reels to hold. */ pins: 'never' | 'any' | 'best'; /** Waits for a good chance to force it. */ wait: boolean }
/** Easy, normal, hard. */
export const SKILLS: Skill[] = [{ pins: 'never', wait: false }, { pins: 'best', wait: false }, { pins: 'best', wait: true }];
/** For the balance script: holds reels without a thought. */
export const WILD: Skill = { pins: 'any', wait: false };

/** `pull` counts from 0. */
export function decide(me: Seat, k: Skill, seed: number, seat: number, pull: number): Move {
  const luck = (what: number) => dice(seed ^ 0x5bd1e995, seat, pull, what);
  const pins = !me.can || k.pins === 'never' ? 0 : k.pins === 'best' ? advice(me.stops) : luck(1) < 0.7 ? 1 + Math.floor(luck(2) * 6) : 0;
  const togo = HOUSE.pulls - pull, share = me.forces / togo;
  // The more of them are left, the less it takes.
  const force = me.forces > 0 && (togo <= me.forces || (k.wait ? chance(me.stops, pins).mean > Math.max(0.95, 1.75 - share * 1.6) : luck(3) < share));
  return { pins, force };
}
