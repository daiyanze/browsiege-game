// Is the chess search better as WebAssembly? The language stays TypeScript: wasm/search.ts is compiled by AssemblyScript, and runs as
// plain JavaScript as well. Run it with node for the engine of Chrome, with bun for that of Safari, or with `chrome` in a real one.
// On 2027-01-02, from the same position the same moves, 1.85 times as many positions a second in Chrome, 1.3 times in bun. 442000 positions
// against 250000, which is what Chrome does in the same time, won 52 games, drew 43 and lost 19.
//   node games/chess/tools/wasm.mjs speed [positions] [nodes]   the same moves? how many positions a second?
//   node games/chess/tools/wasm.mjs match [games] [nodes of one] [nodes of the other]   how much does looking further win?
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const [what = 'speed', ...rest] = process.argv.slice(2), [n = 24, one = 250000, two = 250000] = rest.filter((x) => x !== 'chrome').map(Number);
mkdirSync('dist', { recursive: true });
execFileSync('node', ['node_modules/assemblyscript/bin/asc.js', 'games/chess/wasm/search.ts', '-O3', '--runtime', 'stub', '--noAssert', '-o', 'dist/chess-search.wasm'], { stdio: 'inherit' });
const wasm = readFileSync('dist/chess-search.wasm');
const plain = { name: 'plain', setup(b) { b.onResolve({ filter: /^\.\/memory$/ }, () => ({ path: process.cwd() + '/games/chess/wasm/memory.js.ts' })); } };
const text = async (contents, more = {}) => (await build({ stdin: { contents, resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false, minify: true, ...more })).outputFiles[0].text;
const code = await text(`
  import * as flat from './games/chess/wasm/search'; import { FlatSearch, ready } from './games/chess/wasm/flat';
  import { Search } from './games/chess/src/bots'; import { Game } from './games/chess/src/rules';
  const bytes = Uint8Array.from(atob('${wasm.toString('base64')}'), (c) => c.charCodeAt(0));
  const js = ready(flat), wasm = ready(new WebAssembly.Instance(new WebAssembly.Module(bytes), { env: { abort() { throw new Error('abort'); } } }).exports);
  const kinds = { now: (k, p) => new Search(k, p), flat: (k, p) => new FlatSearch(js, k, p), wasm: (k, p) => new FlatSearch(wasm, k, p) };
  // A game that goes on by chance for some moves, without giving much away.
  const early = (seed, moves) => { const g = Game.start(); let d = (seed + 1) * 7919; while (!g.s.end && g.s.moves.length < moves) { d = (Math.imul(d, 1103515245) + 12345) >>> 0; const l = kinds.wasm(1500, g.s.past).root(g, 2, 60).filter((x, i, a) => x.v > a[0].v - 50); g.act(g.turn, l[(d >>> 8) % l.length].m); } return g; };
  globalThis.speed = (n, nodes) => {
    const sum = {}, games = Array.from({ length: n }, (_, i) => early(i, 6 + (i * 7) % 60)).filter((g) => !g.s.end), odd = [];
    for (const k in kinds) { sum[k] = { ms: 0, nodes: 0, depth: 0 }; kinds[k](60000, []).root(Game.start(), 40, 0); }
    for (const g of games) {
      const said = [];
      for (const k in kinds) { const t = performance.now(), s = kinds[k](nodes, g.s.past), l = s.root(g, 40, 0); sum[k].ms += performance.now() - t; sum[k].nodes += s.nodes; sum[k].depth += s.depth; said.push(JSON.stringify([s.nodes, s.depth, l])); }
      if (new Set(said).size > 1) odd.push(g.s.now + ' ' + said.map((x) => x.slice(0, 60)).join(' | '));
    }
    return { positions: games.length, odd, ...Object.fromEntries(Object.entries(sum).map(([k, s]) => [k, { ms: Math.round(s.ms / games.length), perSecond: Math.round(s.nodes / s.ms * 1000), depth: +(s.depth / games.length).toFixed(2) }])) };
  };
  globalThis.match = (from, n, a, b) => {
    const r = { won: 0, draw: 0, lost: 0 };
    for (let i = from; i < from + n; i++) { const g = early(i >> 1, 8); while (!g.s.end) g.act(g.turn, kinds.wasm(g.turn === i % 2 ? a : b, g.s.past).root(g, 40, 0)[0].m); const w = g.s.end.won; r[w < 0 ? 'draw' : w === i % 2 ? 'won' : 'lost']++; }
    return r;
  };
`, { plugins: [plain], inject: ['games/chess/wasm/memory.js.ts'] });
const print = (r) => console.log(JSON.stringify(r, null, 1));
if (what === 'match') { await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64')); print(globalThis.match(Number(process.env.FROM ?? 0), n, one, two)); }
else if (rest.includes('chrome')) {
  const { chromium } = await import(process.env.PLAYWRIGHT ?? '/opt/node22/lib/node_modules/playwright/index.mjs'), b = await chromium.launch(), p = await b.newPage();
  try { await p.addScriptTag({ content: code, type: 'module' }); await p.waitForFunction(() => globalThis.speed); print(await p.evaluate(([n, k]) => globalThis.speed(n, k), [n, one])); } finally { await b.close(); }
} else {
  await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64')); print(globalThis.speed(n, one));
  console.log(`wasm ${wasm.length} bytes, packed ${gzipSync(wasm).length}`);
}
