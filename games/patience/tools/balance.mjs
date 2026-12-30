// Plays the patiences: can every deal that is handed out be won, and how often does a simple player win?
// bun games/patience/tools/balance.mjs [deals of each mode] [game, or all]
// The simple player always makes the move that looks best right now, never takes one back and never
// comes to the same table twice. It is no measure of real people, but it tells easy modes from hard ones.
import { build } from 'esbuild';
import { from, tell } from '../../../tools/auto/tell.mjs';
const res = await build({ stdin: { contents: "export * from './games/patience/src/games';export * from './games/patience/src/kit';export * from './games/patience/src/pool';export { Search } from './games/patience/src/solve';export { Rng } from './shared/engine'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { GAMES, POOL, Search, Rng, copy, tidy } = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].contents).toString('base64'));
const [n = 10, only = 'all'] = process.argv.slice(2);

/** The numbers of the deals that the page hands out, from the first on. */
const dealt = (id, mode) => { const out = []; const bits = POOL[id][mode]; for (let i = 0; i < bits.length * 4; i++) if (parseInt(bits[i >> 2], 16) & (1 << (i & 3))) out.push(i + 1); return out; };
function simple(g, start, mode, rng) {
  let s = copy(start), moves = 0;
  const seen = new Set([g.key(s, mode)]);
  for (; moves < 600 && !g.won(s); moves++) {
    let best = null, low = Infinity;
    for (const m of g.tries(s, mode)) {
      const t = copy(s);
      for (const one of m) g.run(t, one, mode);
      tidy(g, t, mode);
      const v = g.guess(t, mode) + rng.next() * 0.5;
      if (v < low && !seen.has(g.key(t, mode))) { low = v; best = t; }
    }
    if (!best) break;
    s = best;
    seen.add(g.key(s, mode));
  }
  return { won: g.won(s), moves };
}
const told = {};
for (const g of GAMES.filter((g) => only === 'all' || g.id === only)) for (let mode = 0; mode < g.modes; mode++) {
  const all = dealt(g.id, mode), t = (told[`${g.id} ${mode}`] = { n: 0, solved: 0, simple: 0, looked: 0, slow: { max: 0 }, ms: 0 });
  // Spread over the whole pool, not only the first ones.
  for (let i = from; i < from + +n; i++) {
    const no = all[(i * 37 + 11) % all.length], start = g.deal(no, mode), began = performance.now();
    const search = new Search(g, start, mode);
    while (!search.look(50));
    const ms = performance.now() - began;
    t.n++; t.solved += +(search.can === true); t.looked += search.n; t.ms += ms; t.slow.max = Math.max(t.slow.max, ms);
    if (search.can !== true) console.log(`${g.id} mode ${mode}, deal ${no}: not won by the solver`);
    t.simple += +simple(g, start, mode, new Rng(no)).won;
  }
  console.log(`${g.id.padEnd(9)} mode ${mode}  handed out ${all.length}  solver ${t.solved}/${t.n}, ${(t.ms / t.n).toFixed(0)} ms, longest ${t.slow.max.toFixed(0)}  simple player ${Math.round((t.simple / t.n) * 100)}%`);
}
tell({ modes: told });
