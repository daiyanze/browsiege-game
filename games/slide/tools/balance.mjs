// Lets the computer play the game many times: bun games/slide/tools/balance.mjs [rounds] [level or `ways`, `ups`, `walls`, `arms`]
import { build } from 'esbuild';
import { mkdirSync, rmSync } from 'node:fs';
import { from, kitOf, purse, tell } from '../../../tools/auto/tell.mjs';
const out = `dist/out/slide-sim-${process.pid}.mjs`;
mkdirSync('dist/out', { recursive: true });
await build({ stdin: { contents: "export * from './games/slide/src/coins';export * from './games/slide/src/sim';export * from './games/slide/src/bot';export * from './games/slide/src/data';export { boosts } from './games/slide/src/boosts';export { GOODS } from './shared/content/kit';", resolveDir: '.' }, bundle: true, format: 'esm', outfile: out });
const { made, prize, Sim, Bot, AVERAGE, GOOD, STILL, PLAYED, UPS, ARMS, boosts, GOODS } = await import(new URL('../../../' + out, import.meta.url));
rmSync(out);
// Things brought along from the lobby: see kitOf. `WHO=average` leaves out the good player.
const kit = kitOf(boosts, GOODS);
const runs = +(process.argv[2] ?? 20), only = process.argv[3];
const pay = purse(), cells = {}, heroes = {}, ups = {}, guns = {}, arms = {};
let stuck = 0;
function play(level, skill, seed, likes = [], gun = null) {
  const hero = PLAYED[seed % PLAYED.length], sim = new Sim(seed, hero, level, { ...kit }), bot = new Bot(skill, seed + 7, likes);
  const by = {};
  let most = 0, finds = 0;
  for (let n = 0; n < 60 * 60 * 9 && sim.s.phase !== 'won' && sim.s.phase !== 'lost'; n++) { if (gun) sim.s.arms = [{ gun, lv: Math.min(8, 1 + sim.s.walls), cd: sim.s.arms[0].cd, n: sim.s.arms[0].n }]; sim.step(bot.think(sim)); most = Math.max(most, sim.s.foes.length); for (const e of sim.events) if (e.e === 'find') finds++; else if (e.e === 'hurt') by[e.by] = (by[e.by] ?? 0) + 1; }
  const { s } = sim;
  if (s.phase !== 'won' && s.phase !== 'lost') stuck++;
  return { hero, won: s.phase === 'won', secs: s.tick / 60, part: s.boss ? 5 : s.part, team: s.team.length, opened: s.opened, guns: Math.max(...s.arms.map((a) => a.lv)), arms: s.arms.map((a) => a.gun), lead: s.team[0].lv, finds, kills: s.kills, coins: made(s) + prize(s), by, most, ups: s.ups };
}
function cell(name, level, skill, likes) {
  const all = Array.from({ length: runs }, (_, i) => play(level, skill, i + from + 1, likes));
  const c = (cells[name] = { n: runs, won: 0, secs: 0, wonSecs: 0, boss: 0 });
  for (const a of all) { c.won += +a.won; c.secs += a.secs; if (a.won) c.wonSecs += a.secs; c.boss += +(a.part === 5); }
  const mean = (k) => (all.reduce((n, a) => n + a[k], 0) / runs).toFixed(1), by = {};
  for (const a of all) for (const k in a.by) by[k] = (by[k] ?? 0) + a.by[k];
  console.log(name.padEnd(16), `won ${c.won}/${runs}, at the boss ${c.boss}, secs ${mean('secs')}, team ${mean('team')}, opened ${mean('opened')}, gun level ${mean('guns')}, hero level ${mean('lead')}, finds ${mean('finds')}, kills ${mean('kills')}, coins ${mean('coins')}, most foes ${Math.max(...all.map((a) => a.most))}, lost in part ${[0, 1, 2, 3, 4, 5].map((p) => all.filter((a) => !a.won && a.part === p).length).join(' ')}, hurt by ${Object.entries(by).map(([k, v]) => `${k} ${(v / runs).toFixed(1)}`).join(', ')}`);
  return all;
}
if (!only || ['easy', 'normal', 'hard'].includes(only)) for (const level of ['easy', 'normal', 'hard'].filter((l) => !only || l === only)) for (const [w, skill] of [['average', AVERAGE], ['good', GOOD]].filter(([w]) => !process.env.WHO || process.env.WHO === w)) {
  for (const a of cell(`${level} ${w}`, level, skill)) {
    if (level !== 'normal') continue;
    if (w === 'average') pay.add(a.won ? 'won' : 'lost', a.coins, a.secs);
    const h = (heroes[a.hero] ??= { n: 0, won: 0 }), won = +a.won;
    h.n++; h.won += +a.won; for (const k of a.arms) { const g = (guns[k] ??= { n: 0, won: 0 }); g.n++; g.won += won; }
  }
}
if (!only || only === 'ways') for (const way of ['still', 'left', 'right', 'middle']) cell(way, 'normal', way === 'still' ? STILL : { ...GOOD, way });
if (only === 'walls') for (const wall of [0, 20, 40, 80]) cell(`wall ${wall}`, 'normal', { ...GOOD, wall });
if (!only || only === 'ups') for (const u of Object.keys(UPS)) { let won = 0; for (let i = 0; i < runs; i++) won += +play('normal', AVERAGE, i + from + 1, [u]).won; ups[u] = { n: runs, won }; }
/** One gun alone from start to end, in every hand. */
if (only === 'arms') for (const g of ARMS) { const all = Array.from({ length: runs }, (_, i) => play('normal', AVERAGE, i + from + 1, [], g)); arms[g] = { n: runs, won: all.filter((a) => a.won).length, far: +(all.reduce((n, a) => n + a.part, 0) / runs).toFixed(1), secs: Math.round(all.reduce((n, a) => n + a.secs, 0) / runs) }; }
if (only === 'arms') console.log(Object.entries(arms).map(([k, v]) => `${k} won ${v.won}/${v.n} part ${v.far} secs ${v.secs}`).join('\n'));
console.log('heroes', heroes, 'last gun', guns, 'upgrades', ups);
tell({ pay: pay.sum, cells, heroes, ups, arms, stuck });
