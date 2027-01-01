// What a mod may change in five in a row. No page in here: the tests look at mods with it too.
import { ModKind, num, type ModOf } from '../../../shared/engine/mods';
import { boardHooks } from '../../../shared/board/mods';
import { change, like } from '../../../shared/mods/like';
import { LEVELS, tune } from './data';
import { game } from './game';

export const KIND = new ModKind({
  call: 'Gomoku', api: 1,
  parts: {
    /** Lines on the board each way, and how many in a row win. */
    size: num(9, 19, true), need: num(4, 6, true),
    /** How well the computer plays, see `Mind` in data.ts. */
    minds: like(LEVELS, (k, v) => (typeof v !== 'number' ? undefined : k === 'nodes' ? num(50, 100000, true) : k === 'depth' ? num(1, 12, true) : k === 'width' ? num(2, 20, true) : k === 'fours' ? num(0, 20, true) : k === 'slip' ? num(0, 1) : num(0, 5))),
    on: boardHooks(),
  },
});
export function apply(m: ModOf<typeof KIND>): void {
  tune(m);
  game.cols = m.size ?? game.cols; game.rows = m.size ?? game.rows;
  change(LEVELS, m.minds);
}
