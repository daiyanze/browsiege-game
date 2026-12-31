// The same road for everybody, each on their own: whoever gets past the boss first has won, or else whoever has got the furthest. No page in here.
import type { RaceGame } from '../../../shared/online';
import { one } from '../../../shared/online/check';
import { LEVELS, PART, PARTS, PLAYED, type Hero, type Level } from './data';
import type { State } from './sim';

export const online: RaceGame<Hero, { level: Level }> = {
  race: true,
  most: true,
  seats: [1, 8],
  pick: (raw) => one(raw, PLAYED as readonly Hero[]) ?? 'croc',
  opts: (raw) => ({ level: one(raw?.level, LEVELS) ?? 'normal' }),
};
/** How far one is, in percent. The boss is the last tenth. */
export const far = (s: State): number => (s.phase === 'won' ? 100 : s.boss ? Math.floor(90 + 9.9 * (1 - s.boss.hp / s.boss.max)) : Math.floor(Math.min(1, s.at / (PART * PARTS)) * 90));
