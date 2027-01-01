// Lets bots play whole games and prints how they went. It says nothing about people.
//   bun games/hoops/tools/balance.mjs [games] [skill of blue] [skill of red] [hero, plays for blue | idle, blue's first player only stands there | -] [half|full] [2|3|4] [minutes] [skill id: only blue has it, the others have none | none]
import { build } from 'esbuild';
import { from, purse, tell } from '../../../tools/auto/tell.mjs';
const out = await build({ stdin: { contents: "export * from './games/hoops/src/coins';export * from './games/hoops/src/sim'; export * from './games/hoops/src/data'; export * from './games/hoops/src/skills'; export { Rng } from './shared/engine';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Sim, lineup, Rng, HEROES, HERO_OF, CLOCK, HZ, SKILLS, idle: still, made, prize } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'));
const [n = 20, a = 0.6, b = 0.6, who = '-', ground = 'half', size = 3, minutes = 4, only = ''] = process.argv.slice(2);
const idle = who === 'idle', hero = idle || who === '-' ? '' : who;
const pay = purse();
let stuck = 0;
const sum = { games: 0, blue: 0, red: 0, wins: 0, overtime: 0, ticks: 0, late: 0, out: 0 };
const early = [0, 0, 0, 0];
/** The last shot before time runs out, by how the one who throws stands: behind by more than a three, by less, level, ahead. */
const ends = [0, 1, 2, 3].map(() => ({ n: 0, threes: 0, buzzer: 0, made: 0, left: 0 }));
const kinds = {}, by = {}, seen = {}, skills = {};
const bearers = only && only !== 'none' ? HEROES.filter((h) => SKILLS[HERO_OF[h].role].includes(only)) : HEROES;
for (let g = 0; g < +n; g++) {
  const at = g + from, teams = lineup(hero || bearers[at % bearers.length], new Rng(at), +size);
  // Everybody plays on both sides, so that who jumps first counts for nobody.
  if (!hero && !idle && !only && at % 2) teams.reverse();
  const kits = only ? teams.flat().map((h, i) => (i < size && only !== 'none' && SKILLS[HERO_OF[h].role].includes(only) ? [only] : [])) : [];
  const sim = new Sim(at * 977 + 5, teams, idle ? [0] : [], [+a, +b], { ground, minutes: +minutes, kits });
  let last = null, final = null;
  for (let t = 0; t < HZ * 60 * 20 && sim.s.phase !== 'over'; t++) {
    sim.step(idle ? { 0: still() } : {});
    for (const e of sim.events) {
      seen[e.e] = (seen[e.e] || 0) + 1;
      if (e.e === 'drive') seen[`> ${e.how}`] = (seen[`> ${e.how}`] || 0) + 1;
      if (e.e === 'skill') skills[e.skill] = (skills[e.skill] || 0) + 1;
      if (e.e === 'shot') { last = e.kind === 'jump' ? (e.pts === 3 ? 'three' : 'middle') : e.kind; const k = (kinds[last] ??= { tried: 0, made: 0, odds: 0 }); k.tried++; k.odds += e.pct; if (e.pts === 3) early[Math.min(3, Math.floor((CLOCK[ground] - sim.s.clock) / (3 * HZ)))]++; }
      if (e.e === 'shot' && !sim.s.extra && sim.s.left < 24 * HZ) { const t = sim.s.players[e.id].team, d = sim.s.score[t] - sim.s.score[1 - t]; final = { how: d < -3 ? 0 : d < 0 ? 1 : d ? 3 : 2, three: e.pts === 3, left: sim.s.left / HZ, made: false }; }
      if (e.e === 'score') { kinds[last].made++; if (final) final.made = true; }
      if (['whistle', 'over', 'extra'].includes(e.e) && final) { const q = ends[final.how]; q.n++; q.threes += final.three; q.buzzer += final.left < 2; q.left += final.left; q.made += final.made; final = null; }
    }
  }
  const s = sim.s;
  if (s.phase !== 'over') stuck++;
  pay.add(s.winner ? 'lost' : 'won', made(s) + prize(s), s.tick / HZ);
  sum.games++; sum.blue += s.score[0]; sum.red += s.score[1]; sum.wins += s.winner === 0; sum.overtime += s.extra; sum.ticks += s.tick;
  for (const p of s.players) { const q = (by[p.hero] ??= { games: 0, wins: 0, pts: 0, reb: 0, ast: 0, stl: 0, blk: 0, made: 0, tried: 0 }); q.games++; q.wins += s.winner === p.team; for (const k of ['pts', 'reb', 'ast', 'stl', 'blk', 'made', 'tried']) q[k] += p[k]; }
}
const per = (v) => (v / sum.games).toFixed(1);
console.log(`${sum.games} games  blue ${per(sum.blue)} : ${per(sum.red)} red  blue wins ${sum.wins}  overtime ${sum.overtime}  minutes ${(sum.ticks / 60 / HZ / sum.games).toFixed(1)}`);
if (!process.env.SHORT) {
  console.log(`threes by how long the attack has lasted: under 3 s ${per(early[0])}, 3 to 6 s ${per(early[1])}, 6 to 9 s ${per(early[2])}, later ${per(early[3])}`);
  console.log('the last shot of the game');
  console.table(Object.fromEntries(ends.map((q, i) => [['behind by 4 or more', 'behind by 1 to 3', 'level', 'ahead'][i], { games: q.n, threes: +(q.threes / q.n).toFixed(2), 'under 2 s left': +(q.buzzer / q.n).toFixed(2), 'seconds left': +(q.left / q.n).toFixed(1), made: +(q.made / q.n).toFixed(2) }])));
  console.log(Object.entries(seen).map(([k, v]) => `${k} ${per(v)}`).join('  '));
  console.log(Object.entries(skills).map(([k, v]) => `${k} ${per(v)}`).join('  '));
  console.table(Object.fromEntries(Object.entries(kinds).map(([k, v]) => [k, { perGame: +per(v.tried), made: +(v.made / v.tried).toFixed(2), expected: +(v.odds / v.tried).toFixed(2) }])));
  console.table(Object.fromEntries(HEROES.filter((h) => by[h]).map((k) => [k, Object.fromEntries(Object.entries(by[k]).map(([i, x]) => [i, i === 'games' ? x : +(x / by[k].games).toFixed(2)]))])));
}
tell({ pay: pay.sum, games: sum.games, wins: sum.wins, blue: sum.blue, red: sum.red, secs: sum.ticks / HZ, stuck, heroes: Object.fromEntries(Object.entries(by).map(([k, v]) => [k, { n: v.games, won: v.wins }])) });
