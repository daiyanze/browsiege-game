// The same table for everybody, each on their own: whoever has the most points once all balls are gone has won. No page in here.
import type { RaceGame } from '../../../shared/online';
import { one } from '../../../shared/online/check';
import { LEVELS, TABLES, type Level, type TableId } from './data';

export interface Opts { table: TableId; level: Level }
export const online: RaceGame<number, Opts> = {
  race: true, most: true, top: 1e9, seats: [1, 8],
  // There is nothing for one alone to choose.
  pick: () => 0,
  opts: (raw) => ({ table: one(raw?.table, TABLES) ?? 'home', level: one(raw?.level, LEVELS) ?? 'normal' }),
};
