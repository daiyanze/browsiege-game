// Whole matches among the computer's animals: bun games/plug/tools/balance.mjs [matches] [level of blue] [level of orange]
// In place of the level of blue: `play` is the game as it is played, a middling stand-in for the player and the level
// that the player chooses in place of the level of orange. `still` is the same with a player who never moves.
import { build } from 'esbuild';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { from, purse, tell } from '../../../tools/auto/tell.mjs';
const [n = 24, a = 1, b = 1] = process.argv.slice(2).map((v) => (/^\d+$/.test(v) ? +v : v));
if (isMainThread) {
  const { outputFiles } = await build({ stdin: { contents: "export * from './games/plug/src/sim';export * as D from './games/plug/src/data';export * from './games/plug/src/coins'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
  const code = Buffer.from(outputFiles[0].contents).toString('base64'), all = [], cores = process.env.TELL ? 1 : Math.min(8, availableParallelism());
  await Promise.all(Array.from({ length: cores }, (_, k) => new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { code, k, cores, n, a, b, from } }); w.on('message', (m) => all.push(m)); w.on('error', no); w.on('exit', ok); })));
  const avg = (f) => (all.reduce((s, m) => s + f(m), 0) / all.length).toFixed(1), who = {};
  console.log(`${all.length} matches: blue ${all.filter((m) => m.won === 0).length}, orange ${all.filter((m) => m.won === 1).length}, none ${all.filter((m) => m.won < 0).length}`);
  const t = all.map((m) => m.secs / 60).sort((x, y) => x - y);
  console.log(`minutes ${t[0].toFixed(1)} / ${t[t.length >> 1].toFixed(1)} / ${t.at(-1).toFixed(1)}  kills ${avg((m) => m.kills[0])}:${avg((m) => m.kills[1])}  towers lost ${avg((m) => m.towers[0])}:${avg((m) => m.towers[1])}  bosses ${avg((m) => m.bosses)}  first tower ${avg((m) => m.first / 60)}  ms a step ${avg((m) => m.ms * 100) / 100}`);
  for (const m of all) for (const p of m.people) { const w = (who[p.who] ??= { n: 0, won: 0, k: 0, d: 0, h: 0, dealt: 0, healed: 0, earned: 0, level: 0, casts: [0, 0, 0] }); w.n++; w.won += p.won; w.k += p.kills; w.d += p.deaths; w.h += p.helps; w.dealt += p.dealt; w.healed += p.healed; w.earned += p.earned; w.level += p.level; p.casts.forEach((c, i) => (w.casts[i] += c)); }
  for (const [id, w] of Object.entries(who).sort((x, y) => y[1].won / y[1].n - x[1].won / x[1].n)) console.log(`${id.padEnd(9)} ${String(w.n).padStart(3)}  won ${((w.won / w.n) * 100).toFixed(0).padStart(3)}%  ${[w.k, w.d, w.h].map((v) => (v / w.n).toFixed(1)).join('/')}  dealt ${(w.dealt / w.n / 1000).toFixed(1)}k healed ${(w.healed / w.n / 1000).toFixed(1)}k earned ${(w.earned / w.n / 1000).toFixed(1)}k level ${(w.level / w.n).toFixed(1)}  casts ${w.casts.map((c) => (c / w.n).toFixed(0)).join(' ')}`);
  const each = (key) => Object.fromEntries(Object.entries(all.flatMap((m) => m.people).reduce((o, p) => { for (const k of key(p)) { const q = (o[k] ??= { n: 0, won: 0 }); q.n++; q.won += p.won; } return o; }, {})));
  const count = (f) => all.reduce((s, m) => s + +f(m), 0);
  // Only with a stand-in for the player.
  const pay = purse();
  if (typeof a === 'string') for (const m of all) pay.add(m.won < 0 ? 'draw' : m.won ? 'lost' : 'won', m.coins, m.secs);
  if (pay.sum.won) console.log('coins ' + Object.entries(pay.sum).map(([k, e]) => `${k} ${Math.round(e.coins / e.n)}, ${Math.round(e.coins / e.secs * 60)} a minute`).join('; '));
  tell({ pay: pay.sum, matches: all.length, blue: count((m) => m.won === 0), orange: count((m) => m.won === 1), stuck: count((m) => m.won < 0), secs: count((m) => m.secs), kills: count((m) => m.kills[0] + m.kills[1]), first: count((m) => m.first), length: { min: t[0], max: t.at(-1) },
    heroes: each((p) => [p.who]), plugs: each((p) => p.plugs), idle: Object.values(who).reduce((s, w) => s + w.casts.filter((c) => !c).length, 0) });
} else {
  const { code, k, cores, n, a, b, from } = workerData, { Sim, D, idle, made, prize } = await import('data:text/javascript;base64,' + code);
  for (let seed = from + k; seed < from + n; seed += cores) {
    const real = typeof a === 'string', sim = new Sim({ seed: seed * 7919 + 5, hero: D.CAST[seed % 10], level: real ? b : 1, ...(real ? {} : { bots: [a, b] }) }), given = a === 'still' ? { [sim.heroes.find((u) => u.hero.human).id]: idle() } : {}, casts = {}, towers = [0, 0]; let bosses = 0, first = 0; const t0 = performance.now();
    while (sim.s.won < 0 && sim.secs < 1800) { sim.step(given); for (const e of sim.events) { if (e.e === 'cast') (casts[e.id] ??= [0, 0, 0])[e.slot]++; if (e.e === 'tower') { towers[e.team]++; first ||= sim.secs; } if (e.e === 'reboot') bosses++; } }
    parentPort.postMessage({ coins: made(sim.s) + prize(sim.s), won: sim.s.won, secs: sim.secs, kills: sim.s.kills, towers, bosses, first, ms: (performance.now() - t0) / sim.s.tick, people: sim.s.players.map((p) => ({ who: p.who, won: +(sim.teamOf(p) === sim.s.won), kills: p.kills, deaths: p.deaths, helps: p.helps, dealt: p.dealt, healed: p.healed, earned: p.earned, level: p.level, plugs: p.plugs.map((q) => q.id), casts: casts[p.id] ?? [0, 0, 0] })) });
  }
}
