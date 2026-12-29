// How hard Full Stack is, and what every card and plugin is worth: node tools/stack/balance.mjs [runs] [breadth] [any].
// The computer player goes up again and again. With `any` it takes whatever card is offered, which is
// how cards are compared fairly; without, it takes what the last count found good (tools/stack/taste.json).
import { build } from 'esbuild';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

const RUNS = +process.argv[2] || 200, BREADTH = +process.argv[3] || 4, ANY = process.argv.includes('any');
const TASTE = new URL('./taste.json', import.meta.url);
if (isMainThread) {
  const { outputFiles } = await build({ stdin: { contents: "export * from './src/stack/rules'; export * from './src/stack/bot'; export * from './src/stack/cards'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
  const code = 'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64');
  const n = Math.min(cpus().length, 8), taste = !ANY && existsSync(TASTE) ? JSON.parse(readFileSync(TASTE, 'utf8')) : null;
  const all = (await Promise.all(Array.from({ length: n }, (_, i) => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { argv: process.argv.slice(2), workerData: { code, from: i, by: n, taste } }); w.on('message', ok); w.on('error', no); })))).flat();
  const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1), pct = (x) => `${Math.round(x * 100)}%`;
  const won = all.filter((r) => r.won);
  console.log(`${all.length} runs, won ${pct(won.length / all.length)}, at the boss ${pct(mean(all.map((r) => +(r.row > 8))))}, ${mean(all.map((r) => r.fights)).toFixed(1)} fights, ${mean(all.map((r) => r.acts)).toFixed(0)} acts, health left ${mean(won.map((r) => r.hp)).toFixed(0)}, stuck ${all.filter((r) => r.stuck).length}`);
  const ends = {}; for (const r of all) if (!r.won) { const k = `${r.row} ${r.by}`; ends[k] = (ends[k] ?? 0) + 1; }
  console.log('lost at', Object.entries(ends).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => `${k}: ${v}`).join(', '));
  const cost = {}; for (const r of all) for (const [k, hp, t] of r.log) (cost[k] ??= []).push([hp, t]);
  console.log('health lost and turns:'); for (const [k, v] of Object.entries(cost).sort()) console.log(`  ${k.padEnd(24)} ${mean(v.map((x) => x[0])).toFixed(1).padStart(5)} ${mean(v.map((x) => x[1])).toFixed(1)}  (${v.length})`);
  const table = (key) => { const ids = [...new Set(all.flatMap((r) => r[key]))]; return ids.map((id) => { const w = all.filter((r) => r[key].includes(id)), o = all.filter((r) => !r[key].includes(id)); return [id, mean(w.map((r) => +r.won)) - mean(o.map((r) => +r.won)), w.length]; }).sort((a, b) => b[1] - a[1]); };
  for (const key of ['deck', 'plugs']) console.log(key, table(key).map(([id, d, k]) => `${id} ${d >= 0 ? '+' : ''}${Math.round(d * 100)} (${k})`).join(', '));
  if (ANY) writeFileSync(TASTE, JSON.stringify(Object.fromEntries(table('deck').map(([id, d]) => [id, Math.round(d * 100)])), null, 1) + '\n');
} else {
  const { Game, move, def } = await import(workerData.code), { Rng } = await import('./rng.mjs');
  const { taste } = workerData, out = [];
  for (let i = workerData.from; i < RUNS; i += workerData.by) {
    const g = Game.start(i * 7717 + 1), r = new Rng(i), log = [];
    let acts = 0, was = null, by = '';
    while (!['won', 'lost'].includes(g.s.phase) && acts < 6000) {
      if (g.fight && !was) { by = g.fight.s.foes.map((e) => e.kind).join('+'); was = [g.s.hp]; }
      if (g.fight) was[1] = g.fight.s.turn;
      const w = taste && ((id, x) => (taste[id] ?? 0) + 4 - x.s.deck.length * 0.35);
      if (!g.act(move(g, () => r.next(), w, BREADTH))) { if (g.fight) g.act({ do: 'end' }); else g.act({ do: 'leave' }); }
      if (was && !g.fight) { log.push([by, was[0] - g.s.hp, was[1]]); was = null; }
      acts++;
    }
    out.push({ won: g.s.phase === 'won', row: g.row, by, hp: g.s.hp, fights: g.s.tally.fights, acts, log, stuck: acts >= 6000, deck: [...new Set(g.s.deck.filter((c) => def(c.id).rare).map((c) => c.id))], plugs: g.s.plugs });
  }
  parentPort.postMessage(out);
}
