// Lets the computer play whole matches against itself, to set the levels. It says nothing about people.
// bun games/pool/tools/balance.mjs [nine|eight|snooker|snooker6] [frames] [level] [level]
import { build } from 'esbuild';
import { from, purse, tell } from '../../../tools/auto/tell.mjs';
const [, , kind = 'nine', n = '10', a = '1', b = '1'] = process.argv;
const out = await build({ stdin: { contents: "export * from './games/pool/src/coins';export * from './games/pool/src/rules';export * from './games/pool/src/bots';export {Rng} from './shared/engine'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Match, think, pick, Rng, made, prize } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'));
const levels = [+a, +b], wins = [0, 0], count = {}, best = [0, 0], visits = [0, 0], pots = [0, 0], tried = [0, 0];
const pay = purse();
let shots = 0, longest = 0, slow = 0, stuck = 0, table = 0;
const add = (k) => { count[k] = (count[k] ?? 0) + 1; };
const began = performance.now();
for (let f = 0; f < +n; f++) {
  const m = Match.start({ kind: kind.startsWith('snooker') ? 'snooker' : kind, race: 1, seed: 100 + f + from, reds: kind === 'snooker6' ? 6 : 15 }), rng = new Rng((f + from) * 77 + 5);
  const began0 = table;
  let turns = 0;
  while (m.s.phase !== 'match' && turns < 400) {
    const me = m.s.turn;
    if (m.s.phase === 'choose') { const o = pick(m, levels[me]); add('choose ' + o); m.choose(o); continue; }
    turns++;
    const g = think(m, levels[me], rng);
    let r, total = 0; const t0 = performance.now();
    do { const t = performance.now(); r = g.next(); longest = Math.max(longest, performance.now() - t); } while (!r.done);
    total = performance.now() - t0; slow = Math.max(slow, total);
    const p = r.value, isBreak = m.s.isBreak;
    if (p.at && !m.place(...p.at)) add('could not place');
    if (p.call) m.call(p.call);
    if (p.push) add('push');
    const before = m.s.shots;
    m.play(p.shot, p.push);
    table += m.physics.t;
    const potted = m.physics.knocks.some((k) => k.e === 'pot' && k.a);
    if (!isBreak) { tried[me]++; if (m.s.turn === me && m.s.phase !== 'choose' || m.s.winner === me) pots[me]++; }
    if (isBreak) { add('breaks'); if (potted) add('breaks with a pot'); }
    for (const e of m.news) { add(e.n === 'foul' ? 'foul ' + e.why : e.n === 'frame' ? 'won by ' + e.why : e.n); if (e.n === 'frame') wins[e.who]++; }
    shots++;
  }
  if (turns >= 400) stuck++;
  pay.add(m.s.winner === 0 ? 'won' : 'lost', made(m.s) + prize(m.s), table - began0 + turns * 6);
  best.forEach((v, i) => { best[i] = Math.max(v, m.s.best[i]); });
}
console.log(kind, 'levels', a, b, 'wins', wins.join(':'), 'stuck', stuck, 'shots a frame', (shots / +n).toFixed(1), 'minutes of rolling', (table / 60 / +n).toFixed(1), 'kept the table', pots.map((p, i) => Math.round((p / tried[i]) * 100) + '%').join(' '), kind.startsWith('snooker') ? 'best run ' + best.join(' ') : '');
console.log('  thinking: longest piece', longest.toFixed(0), 'ms, longest shot', slow.toFixed(0), 'ms, all', ((performance.now() - began) / 1000).toFixed(0), 's');
console.log('  ', Object.entries(count).sort().map(([k, v]) => `${k} ${v}`).join(', '));
tell({ pay: pay.sum, frames: +n, wins: { a: wins[0], b: wins[1] }, stuck, shots, secs: table });
