// What a mod may change about the patiences. No page in here: the tests look at mods with it too.
import { ModKind, flag, group, list, num, type ModOf } from '../../../shared/engine/mods';
import { change } from '../../../shared/mods/like';
import { callIn, sayLine } from '../../../shared/mods/frame';
import { Rules, hooks } from '../../../shared/mods/rules';
import { HOUSE } from './kit';

export const KIND = new ModKind({
  call: 'Patience', api: 1,
  parts: {
    /** What each of these is, stands in kit.ts. The most spare places there is room for are four. */
    house: group({}, { turn: list(num(1, 8, true), 2, 2), canfield: num(1, 8, true), anyEmpty: flag(), spare: list(num(1, 4, true), 3, 3), golfRound: flag(), peaksRound: flag(), pyramid: list(num(1, 20, true), 2, 2) }),
    on: hooks('start', 'move', 'home', 'stock', 'won'),
  },
});
export function apply(m: ModOf<typeof KIND>): void { change(HOUSE, m.house); }

/** What a mod's rules get to see. They can watch and speak, and nothing else: every table is made again from the steps when one goes back. */
export interface Seen { readonly id: string; readonly mode: number; readonly steps: number; readonly secs: number; readonly home: number }
export function watching(mod: ModOf<typeof KIND> | undefined, seen: Seen) {
  const rules = new Rules(mod?.on, callIn(mod)), game = Object.defineProperties({ say: sayLine }, Object.getOwnPropertyDescriptors(seen));
  return { start: () => rules.start(game), tell: (name: string, ...more: unknown[]) => rules.tell(name, game, ...more) };
}
