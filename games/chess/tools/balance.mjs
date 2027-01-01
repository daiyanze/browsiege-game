// Computer players against each other: how often each side wins, how long a game is, how it ends, how long the hard one thinks.
// bun games/chess/tools/balance.mjs [games] [skill of one] [skill of the other]   (skills 0, 1, 2; -1 plays anything it may)
// The first one has white in every other game.
import { build } from 'esbuild';
import { from, purse, tell } from '../../../tools/auto/tell.mjs';
const [n = 40, a = 1, b = 1] = process.argv.slice(2).map(Number);
const out = await build({ stdin: { contents: "export * from './games/chess/src/rules'; export * from './games/chess/src/bots'; export * from './games/chess/src/coins'; export * from './shared/board/coins';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Game, decide, SKILLS, worth, made, prize } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'));
const sums = { games: n, first: 0, firstDraw: 0, white: 0, black: 0, draws: 0, moves: 0, mate: 0, stuck: 0, repeat: 0, fifty: 0, bare: 0, long: 0 };
const pay = purse(), MOVE = 9;
let slowest = 0;
for (let i = from; i < from + n; i++) {
  const g = Game.start(); let dice = i * 7919 + 1;
  while (!g.s.end) {
    // Fifty quiet moves end every game, and pawns and pieces run out: nothing should come near this.
    if (g.s.moves.length > 1500) throw new Error(`game ${i} never ends`);
    const k = g.turn === i % 2 ? a : b, t = performance.now(), may = g.moves();
    dice = (Math.imul(dice, 1103515245) + 12345) >>> 0;
    const m = k < 0 ? may[(dice >>> 8) % may.length] : decide(g, SKILLS[k], i * 1000 + g.s.moves.length);
    slowest = Math.max(slowest, performance.now() - t);
    if (!g.act(g.turn, m)) throw new Error(`game ${i}: not allowed: ${m} in ${g.s.now}`);
  }
  const { why, won } = g.s.end;
  { const me = i % 2, m = { count: g.s.moves.length, end: { winner: won } }; pay.add(won < 0 ? 'draw' : won === me ? 'won' : 'lost', made(m, me, worth) + prize(m, me, worth), (m.count / 2) * MOVE); }
  sums[why]++;
  sums.moves += g.s.moves.length / 2;
  if (g.s.moves.length > 300) sums.long++;
  if (won < 0) { sums.draws++; sums.firstDraw++; } else { sums[won ? 'black' : 'white']++; if (won === i % 2) sums.first++; }
}
const pc = (x) => `${((x / n) * 100).toFixed(1)}%`;
console.log(`${n} games: the first one wins ${pc(sums.first)}, draws ${pc(sums.draws)}; white wins ${pc(sums.white)}, black ${pc(sums.black)}; ${(sums.moves / n).toFixed(1)} moves each; ends: ${['mate', 'stuck', 'repeat', 'fifty', 'bare'].map((w) => `${w} ${sums[w]}`).join(', ')}; slowest choice ${slowest.toFixed(0)} ms`);
tell({ pay: pay.sum, ...sums });
