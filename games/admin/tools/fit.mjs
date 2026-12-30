// How likely a hand wins as the admin, from hands the computer plays with itself: gives FIT in games/admin/src/bots.ts.
// bun games/admin/tools/fit.mjs [hands] [skill]. Run it again when the way the computer plays has changed.
import { build } from 'esbuild';
const from = +process.env.FROM || 0, [n = 6000, skill = 1] = process.argv.slice(2).map(Number);
const out = await build({ stdin: { contents: "export * from './games/admin/src/rules'; export * from './games/admin/src/bots';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Game, view, decide, SKILLS, rounds, high, chance } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'));
const rows = [];
for (let i = from; i < from + n; i++) {
  const g = Game.deal(i * 7919 + 3, 0), p = i % 3;
  g.s.ask = p;
  const x = [1, rounds(g.s.hands[p]), high(g.s.hands[p])];
  const said = chance(g.s.hands[p]);
  g.act(p, { do: 'bid', n: 3 });
  for (let k = 0; !g.s.end; k++) g.act(g.s.ask, decide(view(g, g.s.ask), SKILLS[skill], i * 1000 + k));
  rows.push([x, +g.s.end.admin, said]);
}
console.log(`said ${(rows.reduce((s, r) => s + r[2], 0) / n).toFixed(3)}, won ${(rows.reduce((s, r) => s + r[1], 0) / n).toFixed(3)}`);
const w = [0, 0, 0], p = (x) => 1 / (1 + Math.exp(-x.reduce((s, v, i) => s + v * w[i], 0)));
for (let k = 0; k < 6000; k++) { const d = [0, 0, 0]; for (const [x, y] of rows) { const e = y - p(x); x.forEach((v, i) => { d[i] += e * v; }); } d.forEach((v, i) => { w[i] += (v / n) * [0.3, 0.05, 0.05][i]; }); }
console.log('FIT', w.map((v) => +v.toFixed(3)), 'admin wins', (rows.reduce((s, r) => s + r[1], 0) / n).toFixed(3));
for (let k = 0; k < 10; k++) { const b = rows.filter(([x]) => (p(x) * 10 | 0) === k); if (b.length) console.log(`said ${k * 10}-${k * 10 + 10}%: ${b.length} hands, won ${(b.reduce((s, r) => s + r[1], 0) / b.length * 100).toFixed(0)}%`); }
