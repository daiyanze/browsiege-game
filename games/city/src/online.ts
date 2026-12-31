// The popup tide with friends: the same waves for everybody, each on their own page, and whoever holds out the longest has won.
// Not one field for all: what stands on the page is part of the game, and no two windows lay it out alike.
import type { RaceGame } from '../../../shared/online';
import { one } from '../../../shared/online/check';
import { HEROES, type HeroId } from './tide/data';

export const online: RaceGame<HeroId, null> = {
  race: true,
  most: true,
  top: 999,
  seats: [1, 8],
  pick: (raw) => one(raw, Object.keys(HEROES) as HeroId[]) ?? 'badger',
  opts: () => null,
};
