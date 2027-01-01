// What a mod may change in chess. No page in here: the tests look at mods with it too.
import { ModKind, flag, group, list, num, pick, type ModOf, type Shape } from '../../../shared/engine/mods';
import { boardHooks } from '../../../shared/board/mods';
import { BISHOP, Board, KNIGHT, QUEEN, ROOK, tune, wrong } from './rules';

/** The eight rows from black's side to white's, as in rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR. */
const rows: Shape<string> = {
  check(v, at, faults) {
    const say = (text: string) => faults.push({ at, text });
    if (typeof v !== 'string' || v.length > 80 || v.split('/').length !== 8 || !v.split('/').every((r) => /^[1-8pnbrqk]+$/i.test(r) && [...r].reduce((n, c) => n + (+c || 1), 0) === 8)) { say('should be eight rows with eight squares each, such as "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR"'); return; }
    const b = Board.read(`${v} w - -`), bad = wrong(b);
    if (bad) say(bad);
  },
};
const PIECES = { queen: QUEEN, rook: ROOK, bishop: BISHOP, knight: KNIGHT } as const;

export const KIND = new ModKind({
  call: 'Chess', api: 1,
  parts: {
    /**
     * How the pieces stand at first. After how many moves without a pawn or a loss it is a draw, and the how manieth time of the same
     * position. Whether one may castle, whether pawns may start with two steps, and what they turn into, the best first. `hill`: a king
     * in the middle wins. `checks`: so many checks win, 0 is never.
     */
    house: group({}, { setup: rows, fifty: num(5, 100, true), repeat: num(2, 10, true), castle: flag(), double: flag(), promote: list(pick(['queen', 'rook', 'bishop', 'knight'] as const), 1, 4), hill: flag(), checks: num(0, 9, true) }),
    on: boardHooks(),
  },
});
export function apply(m: ModOf<typeof KIND>): void { if (m.house) tune({ ...m.house, promote: m.house.promote && [...new Set(m.house.promote)].map((n) => PIECES[n]) }); }
