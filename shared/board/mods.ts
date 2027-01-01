// What the rules of a mod can see and do in every board game. No page in here.
import type { Ruling } from '../mods/ruled';
import { hooks } from '../mods/rules';
import { Match, type BoardGame } from './game';

/** `on: boardHooks()` of a game's src/mods.ts. start(game), move(game, side, from, to, code), take(game, side, to, code), over(game, winner). */
export const boardHooks = () => hooks('start', 'move', 'take', 'over');
/** `ruled(mod, Match, boardRules(game))` is done by the page. */
export const boardRules = (game: BoardGame): Ruling<Match, never, object> => ({
  hz: Infinity, step: 'act',
  before: (m) => ({ n: m.s.log.length, side: m.p.turn, over: !!m.end, had: Array.from({ length: game.cols * game.rows }, (_, c) => m.p.at(c)) }),
  after(m, was: { n: number; side: number; over: boolean; had: number[] }) {
    const out: [string, ...unknown[]][] = [], move = m.s.log[was.n];
    if (m.s.log.length > was.n && move >= 0) {
      const from = game.from(move), to = game.to(move);
      if (was.had[to]) out.push(['take', was.side, to, was.had[to]]);
      out.push(['move', was.side, from, to, m.p.at(to)]);
    }
    if (m.end && !was.over) out.push(['over', m.end.winner]);
    return out;
  },
  game: (m) => ({
    cols: game.cols, rows: game.rows,
    get turn() { return m.p.turn; }, get count() { return m.count; },
    at: (cell: number) => (Number.isInteger(cell) && cell >= 0 && cell < game.cols * game.rows ? m.p.at(cell) : 0),
    /** Puts a piece there, or takes away what is there with 0. False where that cannot be. */
    put: (cell: number, code: number) => Number.isInteger(cell) && cell >= 0 && cell < game.cols * game.rows && Number.isInteger(code) && Math.abs(code) < 32 && m.put(cell, code),
  }),
});
