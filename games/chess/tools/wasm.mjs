// The chess search as WebAssembly. The language stays TypeScript: AssemblyScript compiles src/mind.ts as it is.
//   bun games/chess/tools/wasm.mjs build   after every change of src/mind.ts: writes src/mind.wasm.ts, which the games are built from
//   bun games/chess/tools/wasm.mjs speed [positions] [nodes] [chrome]   the same moves both ways? how many positions a second?
//   bun games/chess/tools/wasm.mjs match [games] [nodes of one] [nodes of the other]   how much does looking further win?
// bun runs JavaScript as Safari does, `node` or `chrome` as Chrome does. On 2027-01-02, against the search of before, which was plain
// JavaScript: the same moves, 1.85 times as many positions a second in Chrome, 1.3 times in bun. 442000 positions against 250000 won 52, drew 43, lost 19.
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const FILE = 'games/chess/src/mind.wasm.ts';
/** What src/mind.wasm.ts should be. */
export function compiled() {
  const at = mkdtempSync(join(tmpdir(), 'chess-'));
  try {
    writeFileSync(join(at, 'mind.ts'), readFileSync('games/chess/src/mind.ts', 'utf8').replace(' memory,', ''));
    copyFileSync('games/chess/wasm/memory.ts', join(at, 'memory.ts'));
    execFileSync(process.execPath, [join(process.cwd(), 'node_modules/assemblyscript/bin/asc.js'), 'mind.ts', '-O3', '--runtime', 'stub', '--noAssert', '--use', 'abort=', '-o', 'mind.wasm'], { cwd: at, stdio: 'inherit' });
    return `// Made from mind.ts by \`bun games/chess/tools/wasm.mjs build\`. Do not change it by hand.\nexport const WASM = '${readFileSync(join(at, 'mind.wasm')).toString('base64')}';\n`;
  } finally { rmSync(at, { recursive: true, force: true }); }
}
if (import.meta.main ?? process.argv[1]?.endsWith('wasm.mjs')) {
  const [what = 'speed', ...rest] = process.argv.slice(2), [n = 16, one = 250000, two = 250000] = rest.filter((x) => x !== 'chrome').map(Number);
  if (what === 'build') { writeFileSync(FILE, compiled()); console.log(`${FILE}: ${readFileSync(FILE).length} bytes`); } else {
    const { outputFiles: [{ text: code }] } = await build({ stdin: { contents: `
      import { Search, mind } from './games/chess/src/bots'; import { Game } from './games/chess/src/rules';
      // A game that goes on by chance for some moves, without giving much away.
      const early = (seed, moves) => { const g = Game.start(); let d = (seed + 1) * 7919; while (!g.s.end && g.s.moves.length < moves) { d = (Math.imul(d, 1103515245) + 12345) >>> 0; const l = new Search(1500, g.s.past).root(g, 2, 60).filter((x, i, a) => x.v > a[0].v - 50); g.act(g.turn, l[(d >>> 8) % l.length].m); } return g; };
      globalThis.speed = (n, nodes) => {
        const games = Array.from({ length: n }, (_, i) => early(i, 6 + (i * 7) % 60)).filter((g) => !g.s.end), said = [], sum = [];
        for (const no of [true, false]) {
          mind.no = no; new Search(60000, []).root(Game.start(), 40, 0);
          let ms = 0, seen = 0;
          said.push(games.map((g) => { const t = performance.now(), s = new Search(nodes, g.s.past), l = s.root(g, 40, 0); ms += performance.now() - t; seen += s.nodes; return JSON.stringify([s.nodes, s.depth, l]); }));
          sum.push({ wasm: mind.wasm, ms: Math.round(ms / games.length), perSecond: Math.round(seen / ms * 1000) });
        }
        return { positions: games.length, different: said[0].filter((x, i) => x !== said[1][i]).length, sum };
      };
      globalThis.match = (from, n, a, b) => {
        const r = { won: 0, draw: 0, lost: 0 };
        for (let i = from; i < from + n; i++) { const g = early(i >> 1, 8); while (!g.s.end) g.act(g.turn, new Search(g.turn === i % 2 ? a : b, g.s.past).root(g, 40, 0)[0].m); const w = g.s.end.won; r[w < 0 ? 'draw' : w === i % 2 ? 'won' : 'lost']++; }
        return r;
      };`, resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
    if (rest.includes('chrome')) {
      const { chromium } = await import('playwright-core'), b = await chromium.launch(existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {}), p = await b.newPage();
      try { await p.addScriptTag({ content: code, type: 'module' }); await p.waitForFunction(() => globalThis.speed); console.log(await p.evaluate(([n, k]) => globalThis.speed(n, k), [n, one])); } finally { await b.close(); }
    } else {
      await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
      console.log(what === 'match' ? globalThis.match(+(process.env.FROM ?? 0), n, one, two) : globalThis.speed(n, one));
    }
  }
}
