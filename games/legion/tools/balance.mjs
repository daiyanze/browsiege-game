// Lets the computer play whole rounds against itself and says how they went.
// bun games/legion/tools/balance.mjs [rounds] [level of team 1] [level of team 2] [squad of all of team 1] [team 1's mind: rich | rush | wall | {"greed":1}]. SIZE=1 to 4 players a team; the squad may be `drawn`.
import { build } from 'esbuild';
import { from, purse, tell } from '../../../tools/auto/tell.mjs';
const res = await build({ stdin: { contents: "export * from './games/legion/src/coins';export * from './games/legion/src/sim';export * from './games/legion/src/bots';export * from './games/legion/src/data';export { Rng } from './shared/engine'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Sim, Bot, MINDS, SQUADS, HZ, aim, worthOf, hostMax, HANDICAP, HIRES, waveOf, drawn: lots, Rng, made, prize } = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].contents).toString('base64'));
const [N = 6, A = 'normal', B = 'normal', squad = '', way = ''] = process.argv.slice(2);
const n = +process.env.SIZE || 4, drawn = (r, i) => lots(new Rng(r * 97 + i));
const wins = [0, 0], ends = [], mins = [], by = Object.fromEntries([...SQUADS, 'drawn'].map((k) => [k, { n: 0, won: 0, leaks: 0, foes: 0 }])), wave = {}, kills = {};
const pay = purse();
let stuck = 0;
for (let r = from; r < from + +N; r++) {
  const squads = Array.from({ length: n * 2 }, (_, i) => (squad && i < n ? squad : SQUADS[(i + r * 5 + (i >= n ? 1 + (r % 3) : 0)) % 3]));
  const sim = new Sim(r * 7919 + 5, squads.map((k, i) => ({ squad: k, kinds: k === 'drawn' ? drawn(r, i) : undefined, human: true, more: HANDICAP[i < n ? A : B] })));
  const mind = (i) => { const m = { ...MINDS[i < n ? A : B] }; if (i < n && way[0] === '{') Object.assign(m, JSON.parse(way)); if (i < n && way === 'rich') { m.save = 0; m.greed = 1.3; m.spare *= 0.9; } if (i < n && way === 'wall') { m.wall = true; m.spare *= 1.1; m.greed = 0.3; } if (i < n && way === 'rush') { m.save = 1; m.greed = 1.2; m.spare *= 0.85; } return m; };
  const bots = squads.map((_, i) => new Bot(i, mind(i), r + 1));
  let had = 0;
  while (sim.s.phase !== 'over' && sim.s.tick < HZ * 5400) {
    bots.forEach((b) => b.act(sim));
    const was = sim.s.phase;
    sim.step();
    for (const e of sim.events) {
      if (e.t === 'wave') had = sim.s.players.map((p) => p.leaks);
      if (e.t === 'break') {
        const w = (wave[e.n] ??= { n: 0, worth: 0, leak: 0, hp: 0, secs: 0, inc: 0, bytes: 0, most: 0, th: 0, bo: 0 });
        w.n++; w.secs += sim.s.since; w.worth += sim.s.players.reduce((n, p) => n + worthOf(p), 0) / (n * 2) / aim(e.n); w.leak += sim.s.players.reduce((n, p, i) => n + p.leaks - had[i], 0) / (n * 2);
        w.hp += sim.s.teams.reduce((n, t) => n + t.hp / hostMax(t), 0) / 2; w.inc += sim.s.players.reduce((n, p) => n + p.income, 0) / (n * 2); w.bytes += sim.s.players.reduce((n, p) => n + p.bytes, 0) / (n * 2);
        w.th += sim.s.players.reduce((n, p) => n + p.threads, 0) / (n * 2); w.bo += sim.s.players.reduce((n, p) => n + p.boost, 0) / (n * 2);
      }
    }
    sim.events.length = 0;
  }
  const { s } = sim;
  if (s.won >= 0) wins[s.won]++; else stuck++;
  s.players.forEach((_, i) => { const own = s.won === (i < n ? 0 : 1); pay.add(own ? 'won' : 'lost', made(s, i) + prize(s, own), s.tick / HZ); });
  ends.push(s.wave); mins.push(+(s.tick / HZ / 60).toFixed(1));
  s.players.forEach((p, i) => { const b = by[p.squad]; b.n++; b.won += +(s.won === (i < n ? 0 : 1)); b.leaks += p.leaks / s.wave; for (const q of p.pets) { const k = (kills[`${q.kind}${q.lv + 1}`] ??= [0, 0]); k[0]++; k[1] += q.kills; } });
}
console.log(`team 1 (${A}${way ? ' ' + way : ''}) ${wins[0]} : ${wins[1]} team 2 (${B}); ended in wave ${ends.join(' ')}; minutes ${mins.join(' ')}`);
for (const [w, o] of Object.entries(wave)) console.log(`wave ${w.padStart(2)} x${o.n}  worth/aim ${(o.worth / o.n).toFixed(2)}  leaks ${(o.leak / o.n).toFixed(1)} of ${waveOf(+w).n}  host ${Math.round((o.hp / o.n) * 100)}%  ${Math.round(o.secs / o.n)} s  income ${Math.round(o.inc / o.n)}  left ${Math.round(o.bytes / o.n)}  threads ${(o.th / o.n).toFixed(1)} boosts ${(o.bo / o.n).toFixed(1)}`);
for (const [k, b] of Object.entries(by)) if (b.n) console.log(k.padEnd(6), `won ${Math.round((b.won / b.n) * 100)}%, leaks a wave ${(b.leaks / b.n).toFixed(2)}`);
console.log(Object.entries(kills).map(([k, v]) => `${k} x${v[0]}`).join(', '));
tell({ pay: pay.sum, rounds: +N, one: wins[0], two: wins[1], stuck, mins: mins.reduce((a, b) => a + b, 0), squads: Object.fromEntries(Object.entries(by).filter(([, b]) => b.n).map(([k, b]) => [k, { n: b.n, won: b.won }])) });
