// Whole matches between computer pilots: how long they take, who wins, and whether every seat is as good.
// bun games/flight/tools/balance.mjs [matches] [levels, such as 0,1,1,2] [planes] [off, such as 56] [play]
// Everybody sits everywhere equally often. With `play` the first one is the player's stand-in: it always sits below, the match is
// over when it is done, as on the page, and its coins are counted.
import { build } from 'esbuild';
import { from, purse, tell } from '../../../tools/auto/tell.mjs';
const [n = 2000, who = '1,1,1,1', planes = 4, off = '56', play] = process.argv.slice(2);
const out = await build({ stdin: { contents: "export * from './games/flight/src/rules'; export * from './games/flight/src/bots'; export * from './games/flight/src/coins'; export { seatsOf } from './games/flight/src/online';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Game, choose, made, prize, seatsOf } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'));
const level = who.split(',').map(Number), k = level.length;
const sum = { matches: 0, stuck: 0, rolls: 0, secs: 0, hits: 0, won: level.map(() => 0), seat: [0, 0, 0, 0], lengths: [] }, pay = purse();
/** How long the page shows it, with somebody at the screen who takes a second and a half to choose. */
const shown = (h, me) => (h.legs
  ? (me ? 0.16 : 0.08) + 0.12 + h.legs.reduce((a, l) => a + { out: 0.45, walk: l.to.length * 0.12, jump: 0.52, fly: 0.96 }[l.how] + (l.hits.length ? 0.5 : 0), 0)
  : (me ? 0.6 + 0.5 : 0.25 + 0.38) + (h.what === 'go' ? (me ? 0.12 : 0.25) : h.what === 'three' ? 1.5 : 0.85));
for (let t = from; t < from + +n; t++) {
  const seats = seatsOf(k, 1 + t % 3), g = Game.start(t * 7919 + 1, { seats, planes: +planes, off: [...off].map(Number) }), at = (i) => (play ? i : (i + t) % k);
  let secs = 0;
  while (!g.over && !(play && g.s.done.includes(0)) && g.s.n < 20000) {
    const s = g.s.turn;
    if (g.s.die) { if (play && s === 0 && g.can.length > 1) secs += 1.5; g.act(s, { do: 'go', i: choose(g, level[at(seats.indexOf(s))]) }); } else g.act(s, { do: 'roll' });
    secs += shown(g.heard, play && s === 0);
  }
  if (!g.s.done.length) { sum.stuck++; continue; }
  const first = seats.indexOf(g.s.done[0]);
  sum.matches++; sum.won[at(first)]++; sum.seat[seats[first]]++; sum.rolls += g.s.n; sum.secs += secs; sum.lengths.push(Math.round(secs)); sum.hits += g.s.hits.reduce((a, b) => a + b);
  if (play) pay.add(first ? 'lost' : 'won', Math.round(made(g, 0) + prize(g, 0)), secs);
}
const lengths = sum.lengths.sort((a, b) => a - b), part = (xs) => xs.map((x) => +(x / sum.matches * 100).toFixed(1));
console.log({ levels: who, 'won %': part(sum.won), 'by seat %': part(sum.seat), rolls: sum.rolls / sum.matches, minutes: [0.1, 0.5, 0.9].map((q) => +(lengths[Math.floor(lengths.length * q)] / 60).toFixed(1)), hits: sum.hits / sum.matches });
if (play) for (const [end, e] of Object.entries(pay.sum)) console.log(end, e.n, `${(e.coins / e.n).toFixed(0)} coins, ${(e.coins / e.secs * 60).toFixed(0)} a minute`);
tell({ ...sum, lengths: undefined, min: lengths[0], ...(play ? { pay: pay.sum } : {}) });
