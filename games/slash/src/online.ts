// The same banners for everybody, each on their own: whoever has the most points once all are through has won. No page in here.
import type { RaceGame } from '../../../shared/online';
import { one } from '../../../shared/online/check';
import { LEVELS, type Level } from './data';

/** More than anybody can score. */
export const TOP = 100000;
/** There is nobody to pick. */
export const online: RaceGame<'blade', { level: Level }> = {
  race: true,
  most: true,
  top: TOP,
  seats: [1, 8],
  pick: () => 'blade',
  opts: (raw) => ({ level: one(raw?.level, LEVELS) ?? 'normal' }),
};
