// Finds new numbers for src/weights.ts from matches against itself: see shared/board/tune.mjs.
// bun games/xiangqi/tools/tune.mjs [matches on each core] [positions per move] [file]   An existing file of positions is used and added to.
import { build } from 'esbuild';
import { fit, matches, play, write } from '../../../shared/board/tune.mjs';
const job = process.argv[2] === 'match', [n = 300, nodes = 2500, file = '/tmp/xiangqi-positions.txt'] = job ? [+process.argv[4], +process.argv[5], process.argv[3]] : [+(process.argv[2] ?? 300), +(process.argv[3] ?? 2500), process.argv[4]];
const out = await build({ stdin: { contents: "export * from './games/xiangqi/src/rules'; export * from './games/xiangqi/src/search'; export * from './games/xiangqi/src/weights';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Game, best, set, think, PLACES, W, PHASE } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'));
if (job) {
  matches((seed) => {
    const g = new Game(); let won = null;
    for (let i = 0; i < 8 && !g.end; i++) g.play(think(g, 0, seed + i, 1));
    return {
      done: () => !!g.end, winner: () => won ?? g.end?.winner ?? -1, give: (w) => { won = w; }, quiet: () => g.checked() < 0, cells: () => [...g.board.b], turn: () => g.turn,
      go() { const { m, v } = best(g, g.moves(), nodes, 24, () => 0), loud = g.at(m % 90) !== 0; g.play(m); return { v, loud }; },
    };
  }, file, n, +process.argv[6] + 1);
} else {
  if (n) await play(process.argv[1], file, n, nodes);
  const was = [...PLACES, ...W];
  // What stands where is added up here, so `sum` is to give the rest alone.
  const f = set(new Game()), SIZE = W.length / 2;
  PLACES.forEach((_, i) => f.places(i, 0)); W.forEach((_, i) => f.weigh(i, 0)); f.values();
  const now = fit(file, (cells, turn) => {
    f.clear(); const early = [], late = [];
    let phase = 0;
    cells.forEach((p, c) => { if (!p) return; f.put(c, p); const a = Math.abs(p), z = p < 0 ? 89 - c : c, x = z % 9, i = a * 50 + Math.floor(z / 9) * 5 + Math.min(x, 8 - x), k = Math.sign(p); phase += PHASE[a]; early.push([i, k]); late.push([400 + i, k]); });
    early.push([800, turn ? -1 : 1]); late.push([800, turn ? -1 : 1]);
    for (let i = 1; i < SIZE; i++) { f.weigh(i, 1); f.weigh(i + SIZE, 1); f.sum(); f.weigh(i, 0); f.weigh(i + SIZE, 0); const e = f.part(0), l = f.part(1); if (e) early.push([800 + i, e]); if (l) late.push([800 + SIZE + i, l]); }
    return { early, late, open: Math.min(16, phase) / 16 };
  }, was);
  write('games/xiangqi/src/weights.ts', { PLACES: [now.slice(0, 800), 5], W: [now.slice(800), 16] });
}
