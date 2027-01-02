// Finds new numbers for src/weights.ts from matches against itself: see shared/board/tune.mjs.
// bun games/chess/tools/tune.mjs [matches on each core] [positions per move] [file]   An existing file of positions is used and added to.
import { build } from 'esbuild';
import { fit, matches, play, write } from '../../../shared/board/tune.mjs';
const job = process.argv[2] === 'match', [n = 300, nodes = 2500, file = '/tmp/chess-positions.txt'] = job ? [+process.argv[4], +process.argv[5], process.argv[3]] : [+(process.argv[2] ?? 300), +(process.argv[3] ?? 2500), process.argv[4]];
const out = await build({ stdin: { contents: "export * from './games/chess/src/rules'; export * from './games/chess/src/bots'; export * from './games/chess/src/weights';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Board, Game, Search, SKILLS, ahead, decide, put, PLACES, W } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'));
if (job) {
  matches((seed) => {
    const g = Game.start(); let won = null;
    for (let i = 0; i < 6 && !g.s.end; i++) g.act(g.turn, decide(g, { ...SKILLS[0], blur: 70, slip: 0 }, seed + i));
    return {
      done: () => !!g.s.end, winner: () => won ?? g.s.end?.won ?? -1, give: (w) => { won = w; }, quiet: () => !g.checked, cells: () => [...g.board.at], turn: () => g.turn,
      go() { const [{ m, v }] = new Search(nodes, g.s.past).root(g, 24, 0), loud = g.board.at[(m >> 6) & 63] !== 0 || m >> 12 > 0; g.act(g.turn, m); return { v, loud }; },
    };
  }, file, n, +process.argv[6] + 1);
} else {
  if (n) await play(process.argv[1], file, n, nodes);
  // The same value for both halves of the board.
  const half = (p, s) => p * 32 + (s >> 3) * 4 + Math.min(s & 7, 7 - (s & 7)), was = [...PLACES, ...W];
  const f = ahead(), PHASE = [0, 0, 1, 1, 2, 4, 0];
  PLACES.forEach((_, i) => f.places(i, 0)); W.forEach((_, i) => f.weigh(i, 0)); f.squares();
  const now = fit(file, (cells, turn) => {
    const from = new Board(); cells.forEach((p, s) => { if (p) from.set(s, p); }); put(f, from);
    const early = [], late = [];
    let phase = 0;
    cells.forEach((p, s) => { if (!p) return; const a = Math.abs(p), i = half(a, p < 0 ? s ^ 56 : s), k = Math.sign(p); phase += PHASE[a]; early.push([i, k]); late.push([224 + i, k]); });
    early.push([448, turn ? -1 : 1]); late.push([448, turn ? -1 : 1]);
    for (let i = 1; i < 128; i++) { f.weigh(i, 1); f.weigh(i + 128, 1); f.sum(); f.weigh(i, 0); f.weigh(i + 128, 0); const e = f.part(0), l = f.part(1); if (e) early.push([448 + i, e]); if (l) late.push([576 + i, l]); }
    return { early, late, open: Math.min(24, phase) / 24 };
  }, was);
  write('games/chess/src/weights.ts', { PLACES: [now.slice(0, 448), 4], W: [now.slice(448), 16] });
}
