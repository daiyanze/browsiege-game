// Computer players against each other: who wins, how long a match is, how it ends, how long the hard one thinks.
// bun games/xiangqi/tools/balance.mjs [matches] [skill of one] [skill of the other]   (0, 1, 2; -1 does the first thing it may)
// They change sides after every match, so that moving first helps both as often.
import { build } from 'esbuild';
import { from, purse, tell } from '../../../tools/auto/tell.mjs';
const [n = 40, a = 1, b = 1] = process.argv.slice(2).map(Number);
const out = await build({ stdin: { contents: "export * from './shared/board/game'; export * from './shared/board/coins'; export * from './games/xiangqi/src/game'; export { WORTH } from './games/xiangqi/src/coins';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Match, game, made, prize, WORTH } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'));
/** Seconds from one move of a player to the next, with what the computer takes. Nobody has timed people at it. */
const MOVE = 10;
const sums = { games: n, won: 0, lost: 0, draws: 0, red: 0, black: 0, moves: 0, stuck: 0 }, why = {}, pay = purse();
let slowest = 0;
for (let i = from; i < from + n; i++) {
  const m = new Match(game), one = i % 2;
  while (!m.end && m.count < 800) {
    const side = m.p.turn, level = side === one ? a : b, t = performance.now();
    const move = level < 0 ? m.p.moves()[0] : game.think(m.p, level, i * 1009 + m.count, 1);
    slowest = Math.max(slowest, performance.now() - t);
    if (!m.act(side, { do: 'move', m: move })) throw new Error(`match ${i}: not allowed: ${move}`);
  }
  const e = m.end;
  sums.moves += m.count;
  if (!e) { sums.stuck++; continue; }
  why[e.why] = (why[e.why] ?? 0) + 1;
  if (e.winner < 0) sums.draws++; else { sums[e.winner === one ? 'won' : 'lost']++; sums[e.winner ? 'black' : 'red']++; }
  pay.add(e.winner < 0 ? 'draw' : e.winner === one ? 'won' : 'lost', made(m, one, WORTH) + prize(m, one, WORTH), (m.count / 2) * MOVE);
}
console.log(`${n} matches, ${a} against ${b}: won ${sums.won}, lost ${sums.lost}, drawn ${sums.draws}; red ${sums.red}, black ${sums.black}; ${(sums.moves / n).toFixed(0)} moves; ${Object.entries(why).map(([k, v]) => `${k} ${v}`).join(', ')}; not ended ${sums.stuck}; slowest ${slowest.toFixed(0)} ms`);
tell({ pay: pay.sum, ...sums });
