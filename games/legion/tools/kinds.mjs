// How strong is every animal for its price? An army of it, half of it pigs if it fights from afar, meets
// waves of all sorts; what is told is the worth of the wave it can just stop, 100 being its own.
// bun games/legion/tools/kinds.mjs [worth of the army]
import { build } from 'esbuild';
const res = await build({ stdin: { contents: "export * from './games/legion/src/sim';export * from './games/legion/src/data'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Sim, SQUADS, KINDS, ANIMALS, SQUAD, foeStat, YARD } = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].contents).toString('base64'));
const V = +process.argv[2] || 1600;
const SORTS = [['popup', 12], ['timer', 10], ['cookie', 8], ['captcha', 8], ['update', 10], ['note', 12], ['full', 1]];
function stops(kind, lv, foe, n, v) {
  const sim = new Sim(3, Array.from({ length: 8 }, () => ({ squad: SQUADS[0], human: true })));
  const p = sim.s.players[0], far = ANIMALS[kind].lv[lv].range > 2;
  let id = 1e6; const put = (k, l, m, cols) => { for (let i = 0, c = 0; i < m; c++) { for (let y = 0; y < YARD.h && i < m; y++, i++) p.pets.push({ id: id++, kind: k, lv: l, x: cols + c, y: (3 + (y % 2 ? 1 : -1) * ((y + 1) >> 1)), paid: 0, fresh: false, kills: 0 }); } };
  const paid = (k, l) => ANIMALS[k].cost + ANIMALS[k].ups.slice(0, l).reduce((a, b) => a + b, 0), each = paid(kind, lv);
  put(kind, lv, Math.round((far ? V / 2 : V) / each), far ? 5 : 1);
  if (far) put('pig', 1, Math.round(V / 2 / 90), 1);
  const real = p.pets.reduce((s, q) => s + paid(q.kind, q.lv), 0);
  sim.begin();
  const zone = sim.s.zones[0].filter((b) => !b.foe), st = foeStat(foe, (v * real) / 100, n);
  for (let k = 0; k < n; k++) zone.push(sim.body(st, { foe: true, kind: foe, own: 0, dir: 1, x: 0.8 - Math.floor(k / 5) * 1.1, y: ((k % 5) + 0.5) * 1.4 }));
  sim.s.zones.forEach((z, i) => { sim.s.zones[i] = i ? [] : zone; });
  while (sim.s.phase === 'fight' && sim.s.since < 120 && !sim.s.players[0].leaks) { sim.step(); sim.events.length = 0; }
  return !sim.s.players[0].leaks;
}
const limit = (k, lv, f, n) => { let a = 20, b = 260; while (b - a > 6) { const m = (a + b) / 2; if (stops(k, lv, f, n, m)) a = m; else b = m; } return Math.round(a); };
for (const q of SQUADS) for (const k of SQUAD[q]) console.log(q.padEnd(6), k.padEnd(9), ANIMALS[k].lv.map((_, lv) => { const r = SORTS.map(([f, n]) => limit(k, lv, f, n)); return `lv${lv + 1} ${String(Math.round(r.reduce((a, b) => a + b) / r.length)).padStart(4)}  (${r.join(' ')})`; }).join('   '));
