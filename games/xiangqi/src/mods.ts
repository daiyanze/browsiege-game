// What a mod may change in Chinese chess. No page in here: the tests look at mods with it too.
import { boardHooks } from '../../../shared/board/mods';
import { ModKind, flag, group, list, num, text, type ModOf } from '../../../shared/engine/mods';
import { HOUSE, table } from './rules';

export const KIND = new ModKind({
  call: 'Xiangqi', api: 1,
  parts: {
    /**
     * How it begins, as ten rows of nine from black's side down: K king, A guard, B elephant, N horse, R chariot, C cannon, P soldier, small
     * letters for black and a dot for nothing. Whether elephants cross the river and soldiers step back, and after how many moves without a capture it is a draw.
     */
    house: group({}, { setup: list(text(9), 10, 10), swim: flag(), retreat: flag(), slow: num(20, 400, true) }),
    on: boardHooks(),
  },
});
/** One king each, inside of its palace, and only what there is. */
export function fits(rows: readonly string[]): boolean {
  const all = rows.join('');
  return rows.length === 10 && rows.every((r) => /^[KABNRCPkabnrcp.]{9}$/.test(r)) && all.split('K').length === 2 && all.split('k').length === 2
    && rows.slice(7).some((r) => r.slice(3, 6).includes('K')) && rows.slice(0, 3).some((r) => r.slice(3, 6).includes('k'));
}
export function apply(m: ModOf<typeof KIND>): void {
  const { setup, ...rest } = m.house ?? {};
  Object.assign(HOUSE, rest);
  // A beginning that is none is left out, as the shape cannot say what is wrong with it.
  if (setup && fits(setup)) HOUSE.setup = [...setup];
  table();
}
