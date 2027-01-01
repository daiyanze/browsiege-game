// The same tabs for everybody, each on their own: whoever has closed them all first has won, or else whoever has closed the most. No page in here.
import type { RaceGame } from '../../../shared/online';
import { one, whole } from '../../../shared/online/check';
import { HARDS, LEVELS, type Hard } from './data';
import type { State } from './sim';

export interface Opts { level: number; hard: Hard }
export const online: RaceGame<null, Opts> = {
  race: true,
  most: true,
  seats: [1, 8],
  pick: () => null,
  opts: (raw) => ({ level: whole(raw?.level, 1, LEVELS.length) ?? 1, hard: one(raw?.hard, HARDS) ?? 'normal' }),
};
/** How far one is, in percent. */
export const far = (s: State): number => (s.phase === 'won' ? 100 : Math.floor((1 - s.left / s.all) * 100));
