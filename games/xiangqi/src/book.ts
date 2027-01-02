// Well known ways to begin, so that the computer plays them at once and not every match is the same. Files a to i from red's left, rows 0
// to 9 from red's side, as most programs write it down. Each of them also counts the other way round.
import { CELLS, Game, HOUSE, fromOf, toOf } from './rules';

const PLAIN = HOUSE.setup.join();
const LINES = `h2e2 h9g7 h0g2 i9h9 i0h0 b9c7 c3c4 g6g5 h0h6 h7i7 h6g6 i7i8 b0c2 d9e8
h2e2 h9g7 h0g2 i9h9 i0h0 b9c7 c3c4 g6g5 h0h6 g7f5 b0c2 c9e7
h2e2 b9c7 h0g2 h9g7 i0h0 i9h9 g3g4 c6c5 b0a2 a6a5
h2e2 b9c7 h0g2 h7f7 i0h0 h9g7 g3g4 c6c5 b0a2 c9e7
h2e2 h7e7 h0g2 h9g7 i0h0 i9i8 h0h6 i8d8 b0c2 b9c7
h2e2 h7e7 h0g2 h9g7 i0i1 i9h9 i1d1 h9h3 b0c2 b9c7
h2e2 h9g7 h0g2 b9a7 i0h0 i9h9
c3c4 g6g5 b0c2 h9g7 h2e2 b9c7 h0g2 c9e7
c3c4 b7c7 h2e2 c9e7 h0g2 h9g7 i0h0 i9h9
c3c4 h9g7 b0c2 g6g5 h0i2 c9e7
g0e2 h7e7 h0g2 h9g7 i0h0 i9h9 c3c4 b9c7
g0e2 h7d7 h0g2 h9g7 i0h0 i9h9 c3c4 g6g5
g0e2 g6g5 c3c4 h9g7 b0c2 b9c7
h0g2 g6g5 c3c4 h9g7 b0c2 b9c7 g0e2 c9e7
h2d2 h9g7 h0g2 i9h9 i0h0 b9c7 c3c4 g6g5
h2d2 h7e7 h0g2 h9g7 i0h0 b9c7
h2f2 h9g7 h0g2 i9h9 i0h0 g6g5 c3c4 b9c7`.split('\n').flatMap((l) => {
  const moves = l.split(' ').map((w) => { const at = (i: number) => (9 - +w[i + 1]) * 9 + w.charCodeAt(i) - 97; return at(0) * CELLS + at(2); }), over = (c: number) => c - (c % 9) * 2 + 8;
  return [moves, moves.map((m) => over(fromOf(m)) * CELLS + over(toOf(m)))];
});
/** What comes next in those lines that began like this match, each once for every line. */
export function known(g: Game): number[] {
  const n = g.log.length, may = g.moves();
  if (HOUSE.setup.join() !== PLAIN || HOUSE.swim || HOUSE.retreat || g.end) return [];
  return LINES.filter((l) => l.length > n && g.log.every((m, i) => l[i] === m)).map((l) => l[n]).filter((m) => may.includes(m));
}
/** For the tests: every line, to see that it can be played. */
export const lines = (): readonly number[][] => LINES;
