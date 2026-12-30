// Plays whole matches of "占线" among the computer's players and says how they went.
//   bun games/busyline/tools/balance.mjs [matches] [people per team] [short|middle|long] [above|eyes] [walk]
//   FROM=10 starts with the tenth match, to play several lots at once
import { build } from 'esbuild';
import { from, purse, tell } from '../../../tools/auto/tell.mjs';

const res = await build({ stdin: { contents: "export * from './games/busyline/src/coins';export * from './games/busyline/src/sim'; export * from './games/busyline/src/bots'; export * from './games/busyline/src/world'; export * from './games/busyline/src/data';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Sim, Bots, HZ, SIGHT, HOME, inside, FLOOR, GUNS, made, prize } = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].contents).toString('base64'));
const [n = 6, size = 32, length = 'middle', look, walks] = process.argv.slice(2), add = (o, k, v = 1) => { o[k] = (o[k] ?? 0) + v; };
const score = [], tops = {}, gains = {}; let assists = 0;
const wins = [0, 0], guns = {}, held = {}, times = [], kills = [], rows = [], rangeSum = {}, deaths = {};
const pay = purse();
const stood = [], up = {};
const used = { unloaded: 0, up: 0, box: 0, built: 0, boost: 0, marked: 0, tow: 0, pick: 0 };
let endless = 0, secs = 0, empty = 0, low = 0, afoot = 0;
// Where they are on foot: under a roof, in the ring of a flag, and how many of their own stand next to them there.
const jobsAt = {}, blows = {};
let roof = 0, ring = 0, around = 0, crowd = 0, rings = {}, climbers = new Set(), lives = 0;
let at, back = {}, steps = 0, busy = 0, taken = 0, first = [], stuck = 0, seen = 0, aliens = 0, walk = [], cars = {}, rides = {}, high = 0, fell = 0, houses = 0, crashed = {}, jobs = {};
for (let m = 0; m < n; m++) {
  const sim = new Sim(1000 + (m + from) * 7, +size, length, 0, 36, walks !== 'walk'), bots = new Bots(sim, 77 + (m + from) * 13), last = sim.s.people.map(() => [0, 0]), born = {};
  if (look === 'above') bots.sight = SIGHT.above;
  let got = false;
  for (; sim.s.over === null && sim.s.tick < HZ * 3600;) {
    const t = performance.now();
    const all = bots.think(); sim.step(all);
    const ms = performance.now() - t; steps++; busy += ms; if (steps % 7 === 0) times.push(ms);
    for (const e of sim.events) {
      if (e.t === 'score') gains[e.why] = (gains[e.why] ?? 0) + e.n;
      if (e.t === 'kill') { if (e.by >= 0 && e.by !== e.id) { const g = sim.s.people[e.by].kit.main; add(guns, e.gun); const a = sim.s.people[e.by], b = sim.s.people[e.id]; add(rangeSum, e.gun, Math.hypot(a.x - b.x, a.z - b.z)); add(deaths, g); add(jobs, a.kit.job); if (born[e.id]) walk.push((sim.s.tick - born[e.id]) / HZ); } else { aliens++; add(crashed, e.gun); } }
      if (e.t in used) used[e.t]++;
      if (e.t === 'deployed') up[e.car] = sim.s.tick;
      if (e.t === 'burst' && sim.s.cars[e.car].kind === 'station') { stood.push(Math.round((sim.s.tick - up[e.car]) / HZ)); delete up[e.car]; }
      if (e.t === 'burst') { add(cars, sim.s.cars[e.car].kind); add(blows, e.gun); }
      if (e.t === 'back') lives++;
      if (e.t === 'back' && (at = sim.s.people[e.id])) { const home = HOME.some((h) => inside(h, at.x, at.z)); add(back, home ? 'start' : 'point'); born[e.id] = sim.s.tick; }
      if (e.t === 'taken') { taken++; if (!got) { got = true; first.push(sim.s.tick / HZ); } }
    }
    if (sim.s.tick % 120 === 0) {
      const on = sim.s.people.filter((p) => p.hp > 0 && p.car < 0);
      for (const p of on) {
        const w = (jobsAt[p.kit.job] ??= { n: 0, in: 0, up: 0, ring: 0, run: 0 }), at = sim.ground.houseAt(p.x, p.z);
        w.n++; if (at) w.in++; if (at && p.y > at.base + FLOOR * 0.9) w.up++; if (sim.flagAt(p) >= 0) w.ring++; if (Math.hypot(p.vx, p.vz) > 1) w.run++;
        if (sim.ground.houseAt(p.x, p.z)) { roof++; climbers.add(`${m}/${p.id}/${p.deaths}`); }
        const f = sim.ground.flags.reduce((a, q) => Math.min(a, Math.hypot(q.x - p.x, q.z - p.z)), 99);
        if (f > 18) continue;
        around++;
        crowd += on.filter((o) => o !== p && o.team === p.team && Math.abs(o.y - p.y) < 1.5 && Math.hypot(o.x - p.x, o.z - p.z) < 2.5).length;
        if (f <= 5) ring++;
      }
      for (const q of sim.s.posts) for (const k of q.here) if (k) add(rings, k > 9 ? '10+' : k > 6 ? '7-9' : k > 3 ? '4-6' : '1-3', k);
    }
    if (sim.s.tick % 120 === 0) for (const p of sim.s.people) {
      if (p.hp > 0) { if (p.car >= 0) add(rides, sim.s.cars[p.car].kind); else { const h = sim.ground.houseAt(p.x, p.z); if (h && p.y > h.base + FLOOR * 0.9) high++; }
        if (p.car < 0) { afoot++; const g = p.ammo[p.kit.main]; if (!(g.mag + g.spare)) empty++; else if (g.mag + g.spare < GUNS[p.kit.main].mag / 2) low++; }
        seen++; add(held, p.kit.main); if (all[p.id] && Math.hypot(all[p.id].mx, all[p.id].mz) > 0.5 && p.car < 0 && Math.hypot(p.x - last[p.id][0], p.z - last[p.id][1]) < 0.3) stuck++; }
      last[p.id] = [p.x, p.z];
    }
  }
  for (const [id, t] of Object.entries(up)) { stood.push(`${Math.round((sim.s.tick - t) / HZ)}+`); delete up[id]; }
  if (sim.s.over === null) endless++; else wins[sim.s.over]++; secs += sim.s.tick / HZ;
  houses += sim.ground.houses.length; fell += sim.ground.houses.filter((h) => h.floors < h.had.filter(Boolean).length - 1 || !h.had[0]).length;
  if (sim.s.over !== null) sim.s.people.forEach((p) => pay.add(sim.s.over === p.team ? 'won' : 'lost', made(sim.s, p.id) + prize(sim.s, p.id), sim.s.tick / HZ));
  kills.push(sim.s.people.reduce((a, p) => a + p.kills, 0));
  for (const p of sim.s.people) { score.push(p.score); assists += p.assists; const best = (tops[p.kit.job] ??= [0, 0]); best[0] += p.score; best[1]++; }
  rows.push(`${sim.s.over ? 'red ' : 'blue'} ${(sim.s.tick / HZ / 60).toFixed(1)} min  ${sim.s.traffic.map(Math.round)}  points ${sim.s.posts.map((q) => q.team ?? '-').join('')}`);
}
times.sort((a, b) => a - b); walk.sort((a, b) => a - b);
console.log(rows.join('\n'));
console.log(`blue ${wins[0]} red ${wins[1]}; kills ${kills}; points taken ${(taken / n).toFixed(0)} a match, the first after ${first.map((v) => v.toFixed(0))} s; aliens ${aliens}; came back ${JSON.stringify(back)}`);
console.log(`a life lasts ${[0.1, 0.25, 0.5, 0.75, 0.9].map((q) => walk[Math.floor(walk.length * q)]?.toFixed(0)).join(' ')} s (a tenth, a quarter, half, three quarters, nine tenths); stuck ${((stuck / seen) * 100).toFixed(2)}%`);
console.log(`a step takes ${(busy / steps).toFixed(3)} ms, 99% under ${times[Math.floor(times.length * 0.99)].toFixed(2)}, most ${times.at(-1).toFixed(1)}`);
console.log(Object.entries(guns).sort((a, b) => b[1] - a[1]).map(([g, k]) => `${g} ${k} at ${(rangeSum[g] / k).toFixed(0)}${held[g] ? ` ${((deaths[g] / held[g]) * 30).toFixed(2)}/min` : ''}`).join('  '));

const share = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${((v / seen) * 100).toFixed(1)}%`).join('  ');
console.log(`in cars: ${share(rides)}; upstairs ${((high / seen) * 100).toFixed(1)}%`);
console.log(`on foot: under a roof ${((roof / afoot) * 100).toFixed(1)}%, in some house during ${((climbers.size / lives) * 100).toFixed(0)}% of all lives; within 18 of a flag ${((around / afoot) * 100).toFixed(0)}%, ${((ring / around) * 100).toFixed(0)}% of those in its ring, ${(crowd / around).toFixed(2)} of their own next to each; in rings with so many of one team ${JSON.stringify(rings)}`);
console.log(`where each job is, on foot: ${Object.entries(jobsAt).map(([k, w]) => `${k} in a house ${((w.in / w.n) * 100).toFixed(0)}% upstairs ${((w.up / w.n) * 100).toFixed(0)}% ring ${((w.ring / w.n) * 100).toFixed(0)}% moving ${((w.run / w.n) * 100).toFixed(0)}%`).join('; ')}`);
console.log(`what broke cars: ${Object.entries(blows).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(v / n).toFixed(1)}`).join('  ')}`);
console.log(`cars broken a match: ${Object.entries(cars).map(([k, v]) => `${k} ${(v / n).toFixed(1)}`).join('  ')}; fell or crashed ${JSON.stringify(crashed)}; houses that came down ${fell} of ${houses}`);
console.log(`a match: ${Object.entries(used).map(([k, v]) => `${k} ${(v / n).toFixed(0)}`).join('  ')}; without a shot left ${((empty / afoot) * 100).toFixed(1)}%, less than half a magazine ${((low / afoot) * 100).toFixed(1)}%`);
console.log(`stations stood for ${stood.join(' ')} s (+ is to the end)`);
score.sort((a, b) => a - b);
console.log(`score: ${[0.1, 0.5, 0.9].map((q) => score[Math.floor(q * score.length)]).join(' ')} (a tenth, half, nine tenths); assists ${(assists / n).toFixed(0)} a match; by job ${Object.entries(tops).map(([k, [v, c]]) => `${k} ${(v / c).toFixed(0)}`).join('  ')}; for ${Object.entries(gains).map(([k, v]) => `${k} ${((v / score.reduce((x, y) => x + y, 0)) * 100).toFixed(0)}%`).join('  ')}`);
console.log('by job', JSON.stringify(jobs));
tell({ pay: pay.sum, matches: +n, blue: wins[0], red: wins[1], endless, secs, stuck, seen });
