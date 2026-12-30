// Computer players against each other: how often the admin wins, what is bid, how long a hand is, how long the hard one thinks.
// bun games/admin/tools/balance.mjs [hands] [skill of one seat] [skill of the two others] [first deal]   (skills 0, 1, 2)
// Every deal is played three times with the one in each seat, so that luck with the cards evens out. Alike, they get a new deal each time.
import { build } from 'esbuild';
import { from, purse, tell } from '../../../tools/auto/tell.mjs';
const [n = 600, a = 1, b = 1, first = 0] = process.argv.slice(2).map(Number);
const out = await build({ stdin: { contents: "export * from './games/admin/src/rules'; export * from './games/admin/src/bots'; export * from './games/admin/src/coins';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Game, view, decide, SKILLS, made, prize } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'));
const t = { hands: n, stuck: 0, admin: 0, again: 0, bid1: 0, bid2: 0, bid3: 0, won1: 0, won2: 0, won3: 0, spring: 0, bombs: 0, doubled: 0, steps: 0, turns: 0, points: 0, sq: 0, oneAdmin: 0, oneAdminWon: 0, oneGuestWon: 0 };
const pay = purse();
let slowest = 0, time = 0, asked = 0;
for (let h = 0; h < n; h++) {
  const k = from + h, i = first + (a === b ? k : Math.floor(k / 3)), one = k % 3, g = Game.deal(i * 7919 + 1);
  let steps = 0;
  while (!g.s.end && steps++ < 1500) {
    const p = g.s.ask, at = performance.now(), act = decide(view(g, p), SKILLS[p === one ? a : b], i * 1000 + steps), ms = performance.now() - at;
    slowest = Math.max(slowest, ms); time += ms; asked++;
    if (!g.act(p, act)) throw new Error(`hand ${i}: not allowed: ${JSON.stringify(act)} in ${g.s.phase}`);
  }
  if (!g.s.end) { t.stuck++; continue; }
  const s = g.s, e = s.end;
  if (e.points[0] + e.points[1] + e.points[2]) throw new Error('points do not add up');
  if (s.hands.flat().length + s.played.length !== 54) throw new Error('cards are missing');
  t.admin += e.admin; t.again += s.log.filter((x) => x.act === 'again').length; t[`bid${s.bid}`]++; t[`won${s.bid}`] += e.admin; t.spring += e.spring;
  t.bombs += Math.log2(s.times) - e.spring; t.doubled += s.times > 1; t.steps += steps; t.turns += s.log.filter((x) => x.phase === 'play' && x.act === 'play').length;
  t.points += e.points[one]; t.sq += e.points[one] ** 2;
  pay.add(e.points[one] > 0 ? 'won' : 'lost', made(g, one) + (made(g, one) && prize(g, one)), steps * 1.5);
  if (s.admin === one) { t.oneAdmin++; t.oneAdminWon += e.admin; } else t.oneGuestWon += !e.admin;
}
const pct = (x, y) => `${(x / y * 100).toFixed(0)}%`;
console.log(`admin wins ${pct(t.admin, n)}; bids 1/2/3: ${pct(t.bid1, n)} ${pct(t.bid2, n)} ${pct(t.bid3, n)}, won ${pct(t.won1, t.bid1)} ${pct(t.won2, t.bid2)} ${pct(t.won3, t.bid3)}; new deals ${(t.again / n).toFixed(2)}; spring ${pct(t.spring, n)}; bombs ${(t.bombs / n).toFixed(2)}; cards laid ${(t.turns / n).toFixed(1)} times
the one: ${(t.points / n).toFixed(3)} points a hand, give or take ${(Math.sqrt(t.sq) / n).toFixed(3)}; admin in ${pct(t.oneAdmin, n)}, wins ${pct(t.oneAdminWon, t.oneAdmin)} of those and ${pct(t.oneGuestWon, n - t.oneAdmin)} as a guest; slowest choice ${slowest.toFixed(0)} ms, mean ${(time / asked).toFixed(1)}`);
tell({ ...t, pay: pay.sum });
