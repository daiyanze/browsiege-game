// Finds out what the pieces and places of a board game are worth from matches that the computer plays against itself, for the games/<id>/tools/tune.mjs
// of such a game. Every position is judged by how the match ended and by what looking ahead said about it, and the numbers are moved until the
// plain sum of a position says the same. Nothing comes from outside: all matches are played here.
import { spawn } from 'node:child_process';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';

/** Plays `n` matches on every core and writes the positions into `file`, one a line: cells, side to move, value for the first side, result. */
export async function play(script, file, n, skill) {
  await Promise.all(cpus().map((_, i) => new Promise((ok, no) => spawn('bun', [script, 'match', file, n, skill, i], { stdio: 'inherit' }).on('close', (c) => (c ? no(new Error('a match went wrong')) : ok())))));
}
/** One core's part of it. `begin()` gives a match with `done()`, `winner()`, `quiet()`, `cells()`, `turn()` and `go(seed)`, which moves and gives the value for the side to move. */
export function matches(begin, file, n, seed) {
  for (let i = 0; i < n; i++) {
    const m = begin(seed * 1e6 + i), rows = [];
    for (let k = 0; !m.done() && k < 300; k++) {
      const cells = m.cells().join(), turn = m.turn(), calm = m.quiet(), { v, loud } = m.go(seed * 1e6 + i * 977 + k);
      if (k > 7 && calm && !loud && Math.abs(v) < 1500) rows.push(`${cells};${turn};${turn ? -v : v}`);
      if (Math.abs(v) > 2500) { m.give(v > 0 ? turn : 1 - turn); break; }
    }
    const w = m.winner(), r = w < 0 ? 0.5 : 1 - w;
    appendFileSync(file, rows.map((x) => `${x};${r}\n`).join(''));
  }
}
/**
 * `of(cells, turn)` gives what stands in a position as [number of the value, how often] for the opening, the same for the endgame, and how much of the
 * opening is left, from 0 to 1. `was` are the values of today. Gives the better ones, rounded.
 */
export function fit(file, of, was, { trust = 0.15, holds = [1e-5, 5e-5, 2e-4, 1e-3], rounds = 200 } = {}) {
  const lines = [...new Set(readFileSync(file, 'utf8').trim().split('\n'))], n = lines.length, start = new Int32Array(n + 1), v = new Float64Array(n), r = new Float64Array(n);
  const idx = [], val = [];
  lines.forEach((line, i) => {
    const [cells, turn, score, end] = line.split(';'), p = of(cells.split(',').map(Number), +turn);
    for (const [list, part] of [[p.early, p.open], [p.late, 1 - p.open]]) if (part) for (const [j, k] of list) if (k) { idx.push(j); val.push(k * part); }
    start[i + 1] = idx.length; v[i] = +score; r[i] = +end;
  });
  const at = Int32Array.from(idx), k = Float32Array.from(val), say = (x, s) => 1 / (1 + Math.exp(-x / s));
  // How many hundredths of a pawn make a win so much more likely.
  let scale = 100, least = Infinity;
  for (let s = 80; s < 700; s += 10) { let e = 0; for (let i = 0; i < n; i++) e += (say(v[i], s) - r[i]) ** 2; if (e < least) { least = e; scale = s; } }
  const goal = Float64Array.from(v, (x, i) => trust * r[i] + (1 - trust) * say(x, scale)), size = was.length;
  // Every tenth stretch of matches is kept aside to see what holds for others, too.
  const held = (i) => Math.floor(i / 400) % 10 === 0;
  const miss = (w) => { let e = 0, c = 0; for (let i = 0; i < n; i++) if (held(i)) { let x = 0; for (let j = start[i]; j < start[i + 1]; j++) x += w[at[j]] * k[j]; e += (say(x, scale) - goal[i]) ** 2; c++; } return Math.sqrt(e / c); };
  console.log(`${n} positions, scale ${scale}, misses by ${miss(was).toFixed(5)} before`);
  let best = was, short = miss(was);
  // The stronger the hold, the less a number moves for which there is little to go by.
  for (const hold of holds) {
    const w = Float64Array.from(was), m = new Float64Array(size), q = new Float64Array(size), g = new Float64Array(size);
    for (let t = 1; t <= rounds; t++) {
      g.fill(0);
      for (let i = 0; i < n; i++) { if (held(i)) continue; let x = 0; for (let j = start[i]; j < start[i + 1]; j++) x += w[at[j]] * k[j]; const p = say(x, scale), d = ((p - goal[i]) * p * (1 - p)) / n; for (let j = start[i]; j < start[i + 1]; j++) g[at[j]] += d * k[j]; }
      for (let j = 0; j < size; j++) { const d = g[j] * scale + hold * (w[j] - was[j]); m[j] = 0.9 * m[j] + 0.1 * d; q[j] = 0.99 * q[j] + 0.01 * d * d; w[j] -= ((t < rounds * 0.7 ? 1.5 : 0.4) * (m[j] / (1 - 0.9 ** t))) / (Math.sqrt(q[j] / (1 - 0.99 ** t)) + 1e-8); }
    }
    const now = miss(w);
    console.log(`hold ${hold}: by ${now.toFixed(5)}`);
    if (now < short) { short = now; best = w; }
  }
  return [...best].map(Math.round);
}
/** Writes the numbers into the game's src/weights.ts, where they stand between two marks. `parts` are names with how many numbers stand in a row. */
export function write(file, parts) {
  const text = Object.entries(parts).map(([name, [list, wide]]) => `export const ${name} = Int16Array.of(\n${Array.from({ length: Math.ceil(list.length / wide) }, (_, i) => `  ${list.slice(i * wide, (i + 1) * wide).join(', ')},`).join('\n')}\n);\n`).join('');
  writeFileSync(file, readFileSync(file, 'utf8').replace(/(\/\/ ---- found by tools\/tune.mjs ----\n)[^]*/, (_, a) => a + text));
}
