// Lets the computer play whole games against itself, to set the levels. It says nothing about people.
// bun games/gomoku/tools/balance.mjs [free|renju] [games] [level] [level|still]   The first one has the dark plugs in every other game.
import { build } from 'esbuild';
import { from, purse, tell } from '../../../tools/auto/tell.mjs';
const [, , rule = 'free', n = '10', a = '1', b = '1'] = process.argv;
const out = await build({ stdin: { contents: "export * from './games/gomoku/src/coins';export * from './games/gomoku/src/game';export {Match} from './shared/board/game';export {made,prize} from './shared/board/coins';export {Rng} from './shared/engine'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { game, worth, Match, Rng, made, prize } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'));
const wins = { a: 0, b: 0 }, begins = { first: 0, second: 0 }, pay = purse();
let moves = 0, slow = 0, stuck = 0, draws = 0;
for (let f = 0; f < +n; f++) {
  const seed = (f + from) * 7717 + 11, rng = new Rng(seed), m = new Match(game, rule), dark = (f + from) % 2, mid = Math.floor(game.cols / 2) - 2;
  const any = (all) => all[rng.int(all.length)], go = (to) => m.act(m.mover, { do: 'move', m: to });
  // Three plugs near the middle, so that no two games are the same.
  while (m.count < 3) go((mid + rng.int(5)) * game.cols + mid + rng.int(5));
  while (!m.end) {
    const level = [a, b][m.mover ^ dark], t0 = performance.now(), to = level === 'still' ? any(m.p.moves()) : game.think(m.p, +level, seed, 1);
    slow = Math.max(slow, performance.now() - t0);
    if (!go(to)) { stuck++; break; }
  }
  const winner = m.end?.winner ?? -1;
  moves += m.count;
  if (winner < 0) draws++; else { wins[winner ^ dark ? 'b' : 'a']++; begins[winner ? 'second' : 'first']++; }
  // A player takes about six seconds for a move, the computer one.
  pay.add(winner < 0 ? 'draw' : winner === dark ? 'won' : 'lost', made(m, dark, worth) + prize(m, dark, worth), m.count * 3.5);
}
console.log(rule, 'levels', a, b, 'wins', `${wins.a}:${wins.b}`, 'draws', draws, 'by who began', `${begins.first}:${begins.second}`, 'stuck', stuck, 'moves a game', (moves / +n).toFixed(1), 'longest thought', slow.toFixed(0), 'ms');
tell({ pay: pay.sum, games: +n, wins, begins, draws, stuck, moves });
