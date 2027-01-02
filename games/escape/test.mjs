// The zombie escape: the rules on their own, then the page with a keyboard and on an emulated
// phone. Needs `bun build.mjs --escape` first. `rules`, `guns`, `shop`, `keys`, `touch`, `maps`, `looks`, `looks2` or `deep` runs one part.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { build } from 'esbuild';
import { createServer } from 'node:http';
import { mkdirSync, readFileSync } from 'node:fs';

mkdirSync('dist/out', { recursive: true });
let failures = 0;
const only = process.argv[2];
const part = (name) => !only || only === name;
const check = (name, ok, extra = '') => {
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`);
};
const load = async (f) => import('data:text/javascript;base64,' + Buffer.from((await build({ entryPoints: [f], bundle: true, format: 'esm', write: false })).outputFiles[0].contents).toString('base64'));
const { Sim: Whole, HZ, idle, grounded, PIT } = await load('games/escape/src/sim.ts');
// Without the time to get ready, which has its own part.
const Sim = class extends Whole { constructor(seed, live, heroes, tide) { super(seed, live, heroes, tide, {}, 0); } };
const { CAST, HEROES } = await load('games/escape/src/heroes.ts');
const { STAGES, PAD, STEP, MAP_IDS, BARRED, STAND, SLIT } = await load('games/escape/src/map.ts');
const { mapOf, WAY_COUNT, LENGTH } = await load('games/escape/src/maps.ts');

// ---- rules ----
if (part('rules')) {
check('the numbers of the heroes are in the order of the sheet', Object.keys(HEROES).join() === CAST.join());
{
  const a = new Sim(5, []);
  const b = new Sim(5, []);
  for (let i = 0; i < 40 * HZ; i++) { a.step({}); b.step({}); }
  check('the same seed plays the same round', a.save() === b.save());
  // Scents are laid every twelfth step, so a copy taken right before one goes on exactly alike.
  while (a.s.tick % 12) a.step({});
  const c = Sim.load(a.save());
  for (let i = 0; i < 40 * HZ; i++) { a.step({}); c.step({}); }
  check('a round goes on from its saved text', a.save() === c.save(), `${a.save().length} bytes`);
}
{ // What is brought along from the lobby.
  const made = (kit) => new Whole(5, [0], { 0: 'shark' }, undefined, {}, 0, 'page', 0, 1, kit), plain = made(), bare = made({ 0: {} }), some = made({ 0: { speed: 0.04, damage: 0.02, again: 1 } });
  for (let i = 0; i < 20 * HZ; i++) { plain.step({}); bare.step({}); }
  check('kit: with nothing everything is as before', plain.save() === bare.save());
  check('kit: only for the one who has it', some.s.people.filter((p) => p.boosts).length === 1 && some.power(some.s.people[0]) / made().power(made().s.people[0]) > 1.019);
  const walk = (sim) => { const p = sim.s.people[0], y = p.y; for (let i = 0; i < 20; i++) sim.step({ 0: { ...idle(), my: -1 } }); return y - p.y; };
  const a = walk(made()), b = walk(some); check('kit: a little faster', b / a > 1.03 && b / a < 1.05, `${a.toFixed(1)} ${b.toFixed(1)}`);
  const wait = (kit) => { const sim = made({ 0: kit }), p = sim.s.people[0], waits = [], used = []; for (let i = 0, was = 0; i < 90 * HZ && waits.length < 2; i++) { p.hp = 1; if (!sim.s.popups.length || i % 60 === 0) { sim.popup?.(p.x + 90, p.y); } sim.step({}); used.push(...sim.events.filter((e) => e.t === 'used')); if (p.gift > was + 1) waits.push(p.gift); was = p.gift; p.human = true; p.turn = 0; } return { waits, used: used.length }; };
  const w = wait({}), x = wait({ again: 1 }); check('kit: the first gift comes back in half the time, once', x.used === 1 && w.used === 0 && Math.abs(x.waits[0] / w.waits[0] - 0.5) < 0.03 && Math.abs(x.waits[1] / w.waits[1] - 1) < 0.03, JSON.stringify([w, x]));
}
{
  const sim = new Sim(9, [0, 3]);
  const [p, q] = [sim.s.people[0], sim.s.people[3]];
  const [x, y] = [p.x, q.x];
  for (let i = 0; i < 20; i++) sim.step({ 0: { ...idle(), mx: 1 }, 3: { ...idle(), mx: -1 } });
  check('two people can play in one round', p.x > x + 20 && q.x < y - 20);
}
{
  const sim = new Sim(3, [0], { 0: 'badger' });
  for (const o of sim.s.people) o.hero = 'badger';
  let first = null;
  while (!sim.s.first) { sim.step({}); first = sim.events.find((e) => e.t === 'turned') || first; }
  check('the first to turn is never the player', first && first.id !== 0, `at ${sim.s.tick / HZ} s`);
  // A popup next to somebody who stands still.
  const p = sim.s.people[0];
  sim.s.people.forEach((o) => { if (o !== p) { o.x = 600; o.y = 5000; } });
  sim.s.popups = [{ id: 500, kind: 0, face: 1, x: p.x + 30, y: p.y, ox: p.x, oy: p.y, kx: 0, ky: 0, hp: 42, slow: 0, ice: 0, daze: 0, mire: 0, mark: 0, claw: 0, clawCd: 0, walk: 0, ...grounded(p.x + 30, p.y) }];
  for (let i = 0; i < HZ; i++) sim.step({});
  check('a claw turns a human into a zombie', !p.human);
  const h = sim.humans()[0];
  for (const o of sim.s.people) if (o !== p && o !== h) { o.human = false; o.down = 99; }
  p.turn = 0; h.live = true;
  p.x = h.x + 60; p.y = h.y; h.ice = 0;
  for (let i = 0; i < HZ && h.human; i++) { h.x = 600; h.y = 5000; sim.step({ 0: { ...idle(), mx: (h.x - p.x) / 40, my: (h.y - p.y) / 40 } }); }
  check('a player who has turned can turn others', p.bites > 0 || !h.human);
  for (const o of sim.humans()) o.human = false;
  sim.step({});
  check('the round is over when everybody has turned', sim.s.phase === 'over' && sim.s.escaped === 0);
}
{
  const sim = new Sim(4, [0]);
  const p = sim.s.people[0];
  sim.s.stage = 3; sim.s.phase = 'board'; sim.s.board = 0.05; sim.s.first = true;
  p.x = PAD.x; p.y = PAD.y;
  for (let i = 0; i < 10; i++) sim.step({});
  check('only those on the button get away', p.escaped && sim.s.escaped === 1 && sim.s.phase === 'over');
}
{
  // Every hero among the others, for long enough to meet zombies. A gift may not break the numbers.
  let whole = true, same = true;
  const used = new Set();
  for (const [n, h] of CAST.entries()) {
    const sim = new Sim(20 + n, [], { 0: h });
    if (sim.s.people[0].hero !== h || new Set(sim.s.people.map((p) => p.hero)).size !== 12) same = false;
    for (let i = 0; i < 50 * HZ; i++) { sim.step({}); for (const e of sim.events) if (e.t === 'gift') used.add(sim.s.people[e.id].hero); }
    if (/null|NaN/.test(JSON.stringify(sim.s.people.map(({ item, ...p }) => p)) + JSON.stringify([sim.s.popups, sim.s.pals, sim.s.slime]))) whole = false;
  }
  check('the chosen hero plays, among eleven others', same);
  check('gifts keep the numbers whole', whole);
  // These have gifts that are always on and say nothing, or that answer a bite.
  const quiet = ['badger', 'armadillo', 'lemur', 'pig', 'squirrel', 'opossum', 'rabbit', 'goat'];
  const idle = CAST.filter((h) => !used.has(h) && !quiet.includes(h));
  check('gifts go off by themselves', !idle.length, idle.join(' '));
}
{
  // Alone with one popup that is about to claw.
  const meet = (h, steps, input = idle()) => {
    const sim = new Sim(3, [0], { 0: h });
    const s = sim.s;
    s.first = true;
    for (const o of s.people) if (o.id) { o.human = false; o.down = 99; }
    const p = s.people[0];
    p.x = 600; p.y = 6200;
    s.popups = [{ id: 500, kind: 2, face: 1, x: 630, y: 6200, ox: 630, oy: 6200, kx: 0, ky: 0, hp: 5000, slow: 0, ice: 0, daze: 0, mire: 0, mark: 0, claw: 0.1, clawCd: 0, walk: 0, ...grounded(630, 6200) }];
    for (let i = 0; i < steps; i++) { sim.step({ 0: input }); s.people.forEach((o) => { if (o.id) o.down = 99; }); }
    return [sim, p];
  };
  check('a claw gets the badger', !meet('badger', 12)[1].human);
  check('the opossum and the rabbit get away once', ['opossum', 'rabbit'].every((h) => { const [, p] = meet(h, 12); return p.human && p.gift > 30; }));
  const [fox] = meet('fox', 5);
  const [run] = meet('goat', 0);
  run.s.popups[0].x = 900; run.s.popups[0].claw = 0;
  let rammed = false;
  for (let i = 0; i < 1.5 * HZ; i++) { run.step({ 0: { ...idle(), mx: 1 } }); rammed ||= run.events.some((e) => e.t === 'gift'); }
  check('the goat rams once it is running', rammed);
  check('the fox leaves a bait', fox.s.pals.some((q) => q.kind === 'mail'));
}
{
  // Jumping: over a hole, onto a box, and what comes after.
  const alone = (x, y, hero = 'badger') => {
    const sim = new Sim(3, [0], { 0: hero });
    sim.s.first = true;
    sim.s.lurked = 9;
    sim.direct = () => {};
    for (const o of sim.s.people) if (o.id) { o.human = false; o.down = 1e9; o.x = 60; o.y = 60; }
    const p = sim.s.people[0];
    [p.x, p.y] = [x, y];
    return [sim, p];
  };
  const go = (sim, secs, input) => { for (let i = 0; i < secs * HZ; i++) sim.step({ 0: { ...idle(), ...(typeof input === 'function' ? input() : input) } }); };
  const foe = (kind, x, y, hp = 1e6) => ({ id: 500, kind, face: 1, x, y, ox: x, oy: y, kx: 0, ky: 0, hp, slow: 0, ice: 0, daze: 0, mire: 0, mark: 0, claw: 0, clawCd: 0, walk: 0, ...grounded(x, y) });
  let [sim, p] = alone(600, 150 * 40);
  go(sim, 1.5, { my: -1 });
  check('nobody walks into a hole', p.y > 149 * 40 && !p.pit, p.y.toFixed(0));
  go(sim, 1, () => ({ my: -1, jump: sim.ahead(p, 0, -1) === 'gap' }));
  check('a jump gets over it', p.y < 148 * 40 && !p.pit && !p.off, p.y.toFixed(0));
  // The wide hole, for the slowest.
  const slow = [...CAST].sort((a, b) => HEROES[a].speed - HEROES[b].speed)[0];
  [sim, p] = alone(22 * 40, 97 * 40, slow);
  go(sim, 2.5, () => ({ my: -1, jump: sim.ahead(p, 0, -1) === 'gap' }));
  check('even the slowest gets over the widest hole', p.y < 94 * 40 && !p.pit, `${slow} ${p.y.toFixed(0)}`);
  [sim, p] = alone(600, 149 * 40 + 20);
  sim.step({ 0: { ...idle(), jump: true } });
  p.y = p.oy = 148 * 40 + 20;
  go(sim, 0.7, {});
  const fell = p.pit > 0 && !p.human;
  go(sim, PIT, {});
  check('who falls in turns, and climbs out where they were', fell && !p.pit && p.y > 149 * 40, `${fell} ${p.y.toFixed(0)}`);
  go(sim, 1, {});
  const dug = p.y;
  go(sim, 0.5, { my: 1 });
  check('and then is up and about', !p.turn && p.y > dug + 20);
  // Before the first one turns by themselves it is no different, and the last one down ends the round.
  const [early, e] = alone(600, 148 * 40 + 20);
  early.s.first = false;
  delete early.direct;
  for (const o of early.s.people) o.human = o === e;
  early.s.fuse = 0.5;
  early.step({});
  const how = early.events.find((q) => q.t === 'turned')?.how;
  go(early, 1, {});
  check('falling in before the first one turns ends well too', how === 'pit' && !e.human && early.s.phase === 'over', `${how} ${early.s.phase}`);
  // Playing dead halfway over still ends on the other side, and no gift dashes off during a jump.
  const [over, o] = alone(600, 149 * 40 + 6, 'opossum');
  go(over, 0.5, () => ({ my: -1, jump: over.ahead(o, 0, -1) === 'gap' }));
  const air = o.off;
  o.busy = o.hid = 1.3;
  go(over, 0.6, { my: -1 });
  check('dropping dead in a jump is no way into a hole', air && o.human && !o.off && o.y < 148 * 40, `${air} ${o.y.toFixed(0)}`);
  [sim, p] = alone(440, 127 * 40);
  go(sim, 1, { my: -1 });
  const below = p.y;
  go(sim, 1, () => ({ my: -1, jump: sim.ahead(p, 0, -1) === 'up' && p.y > 126 * 40 }));
  check('a jump gets onto a box, feet do not', below > 126 * 40 && Math.abs(sim.level(440, 5000) - STEP) < 0.1 && p.y < below - 40, `${below.toFixed(0)} ${p.y.toFixed(0)}`);
  // Up there a zombie has to climb before it can bite, but bite it will, every kind of it.
  const last = [0, 1, 2].map((kind) => {
    const [sim, p] = alone(440, 5000);
    p.up = STEP;
    sim.s.popups = [foe(kind, 440, 5000 + 90)];
    let t = 0;
    while (p.human && t < 15 * HZ) { sim.step({}); t++; }
    return t / HZ;
  });
  check('nobody is safe on a box', last.every((t) => t > 0.8 && t < 15), last.map((t) => t.toFixed(1)).join(' '));
  // On two boxes as well, and jumping on the spot does not help.
  const [high, q] = alone(420, 63 * 40 + 20);
  q.up = 2 * STEP;
  high.s.popups = [foe(0, 420, 67 * 40)];
  go(high, 15, {});
  check('nor on two of them', !q.human);
  const [hops, r] = alone(600, 131.5 * 40 - 120);
  [r.x, r.y] = [600, 126.8 * 40];
  hops.s.popups = [foe(0, 600, 126.8 * 40 - 100)];
  go(hops, 6, { jump: true });
  check('nor by jumping on the spot', !r.human);
  // Zombies follow over holes.
  const [far, v] = alone(600, 151 * 40);
  far.s.popups = [foe(0, 600, 146 * 40)];
  go(far, 10, {});
  check('zombies jump over holes', !v.human);
}
{
  // Wings carry over a block and no further than they should.
  const fly = (h) => {
    const sim = new Sim(3, [0], { 0: h });
    const p = sim.s.people[0];
    [p.x, p.y] = [6 * 40 + 60, 139 * 40];
    let top = p.y, over = 0;
    for (let i = 0; i < 150; i++) { sim.step({ 0: { ...idle(), my: -1 } }); top = Math.min(top, p.y); over += sim.over(p.x, p.y); }
    // And then they may not perch up there.
    const at = [p.x, 136 * 40 + 20];
    [p.x, p.y] = at;
    for (let i = 0; i < 180; i++) sim.step({ 0: idle() });
    return [top, over, sim.over(p.x, p.y)];
  };
  const [a, b] = [fly('badger'), fly('bat')];
  check('wings carry over a block, feet do not', a[0] > 138 * 40 && b[0] < 135 * 40 && b[1] > 20, `${a[0].toFixed(0)} ${b[0].toFixed(0)}`);
  check('nobody can stay up there', !b[2]);
  // With every block taken away, the gates still shut the way.
  const sim = new Sim(1, []);
  sim.props.forEach((v, i) => { if (v) sim.grid[i] = 0; });
  sim.goal.fill(sim.grid, [Math.floor((STAGES[1].post.r + 2) * 30 + 15)]);
  check('no way around a gate by air', sim.goal.at(600, 6300) >= 1e8);
}
{
  // From one goal to the next there must be a way once the gate is open, and none before.
  const sim = new Sim(1, []);
  const mid = (s) => [(s.post.c + s.post.w / 2) * 40, (s.post.r + s.post.h / 2) * 40];
  let shut = true, open = true;
  for (let n = 1; n < 4; n++) {
    const before = JSON.parse(sim.save());
    const to = mid(STAGES[n]);
    const from = mid(STAGES[n - 1]);
    before.stage = n; before.bridge = n > 2 ? 12 : 0;
    if (Sim.load(JSON.stringify(before)).goal.at(...from) >= 1e8) open = false;
    before.stage = n - 1; before.bridge = 0;
    if (Sim.load(JSON.stringify(before)).goal.at(...to) < 1e8) shut = false;
  }
  check('every gate shuts the way, and opens it', shut && open);
}
}

// ---- guns ----
if (part('guns')) {
  const { GUNS, KINDS, FOUND, PIN } = await load('games/escape/src/guns.ts');
  const lie = (seed) => new Sim(seed, []).s.pickups.map((k) => k.kind).filter((k) => FOUND.includes(k));
  check('ten different guns lie about, others in each round', new Set(lie(1)).size === 10 && lie(1).length === 10 && lie(1).join() !== lie(2).join());
  const foe = (id, x, y, hp = 1e5) => ({ id, kind: 0, face: 1, x, y, ox: x, oy: y, kx: 0, ky: 0, hp, slow: 0, ice: 0, daze: 0, mire: 0, mark: 0, claw: 0, clawCd: 9, walk: 0, ...grounded(x, y) });
  const range = (gun, foes, secs, fire = true) => {
    const sim = new Sim(3, [0], { 0: 'badger' });
    sim.s.first = true;
    sim.s.pickups = [];
    sim.direct = () => {};
    for (const o of sim.s.people) if (o.id) { o.human = false; o.down = 1e9; o.x = 60; o.y = 60; }
    const p = sim.s.people[0];
    Object.assign(p, { x: 600, y: 6100, gun, ammo: GUNS[gun].mag });
    sim.s.popups = foes.map(([x, y], n) => foe(500 + n, 600 + x, 6100 + y));
    const all = [...sim.s.popups];
    // They are to stand still.
    for (let i = 0; i < secs * HZ; i++) { all.forEach((z) => (z.ice = 9)); sim.step({ 0: { ...idle(), aim: 0, fire } }); }
    return { sim, p, lost: all.map((z) => 1e5 - z.hp), all };
  };
  for (const k of KINDS) {
    const { sim, lost } = range(k, [[GUNS[k].near || k === 'pinMine' ? 48 : 95, 0]], 2.2);
    check(`${k} hurts what is in front`, lost[0] > 0 && !/NaN/.test(JSON.stringify(sim.s)) && Sim.load(sim.save()).save() === sim.save(), lost[0].toFixed(0));
  }
  check('the beam goes through', range('loadBeam', [[60, 0], [120, 0], [180, 0]], 0.1).lost.every((v) => v > 30));
  check('the dart comes back', range('dart', [[110, 0]], 1.1).lost[0] > 2 * 0.9 * GUNS.dart.dmg);
  check('a rocket takes those around with it', range('rocket', [[120, 0], [130, 45]], 0.5).lost.every((v) => v > 20));
  check('hammer and router reach behind', ['hammer', 'wifiRouter'].every((k) => range(k, [[-50, 0]], 0.3).lost[0] > 0));
  check('the saw does not', range('scrollSaw', [[-50, 0]], 0.5).lost[0] === 0);
  check('the lag gun slows', range('lagGun', [[100, 0]], 0.3).all[0].mire > 1);
  const pins = range('pinMine', [], 12).sim.s.bolts.filter((b) => b.kind === 'pin').length;
  check('no more pins than allowed', pins === PIN.most, pins);
}

// ---- bytes and the shop ----
if (part('shop')) {
  const { PRICES, SHELVES, PREP, DROPS } = await load('games/escape/src/shop.ts');
  const { GUNS } = await load('games/escape/src/guns.ts');
  const make = (bytes, seed = 3) => new Whole(seed, [0], { 0: 'badger' }, undefined, { 0: bytes });
  const run = (sim, n, more = {}) => { for (let i = 0; i < n; i++) sim.step({ 0: { ...idle(), ...more } }); };
  let sim = make(50);
  let p = sim.s.people[0];
  run(sim, 5 * HZ, { my: -1 });
  check('nobody gets out before the door opens', p.y > 152 * 40 && sim.s.prep > 14 && !sim.s.first, `${p.y.toFixed(0)}`);
  run(sim, 1, { buy: 'smg' });
  check('buying costs bytes', p.gun === 'smg' && p.ammo === GUNS.smg.mag && p.bytes === 50 - PRICES.smg);
  run(sim, 1, { buy: 'endless' });
  check('changing one\u2019s mind gives the price back', p.gun === 'endless' && p.bytes === 50 - PRICES.endless);
  run(sim, 1, { buy: 'flooder' });
  check('nothing without the bytes for it', p.gun === 'endless' && p.bytes === 50 - PRICES.endless);
  const twin = Whole.load(sim.save());
  while (sim.s.prep) { sim.step({}); twin.step({}); }
  check(`the door opens after ${PREP} seconds`, Math.abs(sim.s.tick / HZ - PREP) < 0.1 && sim.save() === twin.save(), (sim.s.tick / HZ).toFixed(2));
  run(sim, 1, { buy: 'pinMine' });
  check('and the shop shuts', p.gun === 'endless');
  run(sim, 13 * HZ, { mx: 0, my: -1 });
  check('the first one turns some time after that', !sim.s.first);
  run(sim, 1.2 * HZ);
  check('and not later', sim.s.first);
  sim = make(9999);
  p = sim.s.people[0];
  for (const k of SHELVES) { run(sim, 1, { buy: k }); if (p.gun !== k && p.item !== k) check(`${k} can be bought`, false); }
  check('everything on the shelves can be bought', p.bytes === 9999 - p.paid[0] - p.paid[1]);
  run(sim, 1, { ready: true });
  check('being ready opens the door at once', !sim.s.prep && sim.s.tick < HZ);
  const mates = [1, 2, 3, 4, 5].flatMap((n) => { const q = make(0, n); run(q, PREP * HZ + 5); return q.s.people.slice(1); });
  const with2 = mates.filter((q) => q.gun !== 'rifle').length;
  check('some teammates buy as well, for close up none', with2 > 10 && with2 < 50 && !mates.some((q) => GUNS[q.gun].near || q.bytes < 0), `${with2} of 55`);
  // A popup goes down some way off; walking there picks the bytes up.
  sim = new Sim(3, [0], { 0: 'badger' });
  p = sim.s.people[0];
  for (const o of sim.s.people) if (o.id) { o.x = 60; o.y = 60; o.human = false; o.down = 1e9; }
  sim.direct = () => {};
  Object.assign(p, { x: 600, y: 6100 });
  const z = { id: 500, kind: 2, face: 1, x: 600, y: 5900, ox: 600, oy: 5900, kx: 0, ky: 0, hp: 1, slow: 0, ice: 9, daze: 0, mire: 0, mark: 0, claw: 0, clawCd: 9, walk: 0, ...grounded(600, 5900) };
  sim.s.popups = [z];
  sim.hurt(z, 5, 0, 0, p);
  run(sim, HZ);
  check('a zombie leaves bytes behind', sim.s.bytes.length === 1 && p.bytes === 0);
  p.y = 5990;
  run(sim, HZ);
  check('coming close picks them up', !sim.s.bytes.length && p.bytes === 2 && p.got === 2 && Math.abs(sim.s.crumbs - (DROPS[2] - 2)) < 1e-6);
  // A grenade goes off among some of them.
  p.item = 'nade';
  sim.s.popups = [0, 1, 2].map((n) => ({ ...z, id: 600 + n, hp: 80, kind: 0, x: 690 + n * 20, y: 5990, ox: 690, oy: 5990, ...grounded(690, 5990) }));
  run(sim, 1, { aim: 0, use: true });
  run(sim, HZ);
  check('the grenade blows up a crowd', !p.item && sim.s.popups.length === 0, sim.s.popups.length);
}

// ---- the maps ----
if (part('maps')) {
  const on = (map, way, seed = 1, live = []) => new Whole(seed, live, {}, undefined, {}, 0, map, way);
  const inside = (q, x, y) => x >= q.c * 40 && x < (q.c + q.w) * 40 && y >= q.r * 40 && y < (q.r + q.h) * 40;
  const at = (q) => [(q.c + q.w / 2) * 40, (q.r + q.h / 2) * 40];
  const put = (o, [x, y]) => Object.assign(o, { x, y, ox: x, oy: y, ...grounded(x, y) });
  const all = MAP_IDS.flatMap((id) => (id === 'jump' ? Array.from({ length: WAY_COUNT }, (_, w) => [id, w]) : [[id, 0]]));
  for (const [id, way] of all) {
    const name = `${id}${id === 'jump' ? way : ''}`, { plan, last } = mapOf(id, way), sim = on(id, way);
    const spots = [...plan.pickups.map(([, c, r]) => [c, r]), ...plan.lurkers.flat(), ...plan.stages.flatMap((s) => s.vents.map(([c, r]) => [c, r]))];
    const bad = spots.filter(([c, r]) => mapOf(id, way).grid()[r * 30 + c] !== 0);
    check(`${name}: things lie and zombies come up on free ground`, !bad.length, bad.join(' '));
    // From one hold to the next there is a way once the gate is open, and none before.
    let shut = true, open = true;
    const spot = (n) => { const st = plan.stages[n]; return st.rooms && st.kind !== 'plates' ? at(st.rooms[1]) : at(st.zone).map((v, i) => (i ? (st.zone.r + st.zone.h - 1) * 40 + 20 : v)); };
    for (let n = 0; n <= last; n++) {
      const s = JSON.parse(sim.save()), from = n ? spot(n - 1) : at(plan.start);
      if (Whole.load(JSON.stringify({ ...s, stage: n })).goal.at(...from) >= 1e8) open = false;
      if (n && Whole.load(JSON.stringify({ ...s, stage: n - 1 })).goal.at(...at((plan.stages[n].kind !== 'plates' && plan.stages[n].rooms?.[1]) || plan.stages[n].post)) < 1e8) shut = false;
    }
    check(`${name}: every gate shuts the way, and opens it`, shut && open, `${shut} ${open}`);
    let ended = 0, out = 0;
    const rounds = LENGTH[id].mins > 6 ? 2 : 4;
    for (let seed = 1; seed <= rounds; seed++) { const r = new Whole(seed * 7919, [], {}, undefined, undefined, undefined, id, way, 1); while (r.s.phase !== 'over' && r.s.tick < 4800 * HZ) r.step({}); ended += r.s.phase === 'over'; out += r.s.escaped; }
    check(`${name}: bots bring every round to an end, and some get away`, ended === rounds && out > 0, `${out} of ${12 * rounds}`);
  }
  check('long maps take longer than short ones', MAP_IDS.every((id) => mapOf(id).stand || LENGTH[id].long === mapOf(id).plan.stages.reduce((n, s) => n + s.time, 0) > 150));
  {
    // Switches: each needs somebody, it runs down when left, and stays once it is full.
    const sim = on('offline', 0, 5, [0, 1, 2]), { rooms } = sim.stage, n = sim.s.people.length;
    check('the first hold there is for switches', sim.stage.kind === 'plates' && rooms.length === 3);
    sim.s.first = true; sim.s.fuse = 0; sim.turn = () => {};
    const stand = (where) => { sim.s.popups = []; sim.s.people.forEach((p, i) => { p.live = true; put(p, at(rooms[where[i % where.length]])); }); sim.step({}); };
    for (let i = 0; i < 4 * HZ; i++) stand([0, 1]);
    const [a, , c] = sim.s.plates;
    check('a switch fills under somebody, and one with nobody on it does not', a > 0.05 && c === 0 && sim.s.phase === 'hold', sim.s.plates.join(' '));
    for (let i = 0; i < HZ; i++) stand([1, 2]);
    check('left alone it runs down again', sim.s.plates[0] < a);
    sim.s.plates = [0.9999, 0.5, 0.5]; stand([0, 1, 2]);
    const rang = sim.events.some((e) => e.t === 'plate' && e.n === 0);
    for (let i = 0; i < HZ; i++) stand([1, 2]);
    check('a full one stays down', rang && sim.s.plates[0] === 1);
    const copy = Whole.load(sim.save());
    check('and a copy of the round knows of it', copy.s.plates.join() === sim.s.plates.join());
    sim.s.plates = [1, 0.9999, 0.9999]; stand([1, 2]); stand([1, 2]);
    check('with all of them full the gate opens', sim.s.stage === 1 && n === 12);
    // Up on the crates: the floor does not count.
    const { zone, post } = sim.stage;
    check('then one has to stand high', sim.stage.kind === 'perch');
    const low = []; for (let r = zone.r; r < zone.r + zone.h; r++) for (let q = zone.c; q < zone.c + zone.w; q++) low.push([q * 40 + 20, r * 40 + 20]);
    const [flat, high] = [low.find(([x, y]) => sim.cell(x, y) === 0 && !grounded(x, y).up && sim.lie?.(x, y) !== 1 && mapOf('offline').tops[((y / 40) | 0) * 30 + ((x / 40) | 0)] === 0), low.find(([x, y]) => mapOf('offline').tops[((y / 40) | 0) * 30 + ((x / 40) | 0)] > 0 && mapOf('offline').tops[((y / 40) | 0) * 30 + ((x / 40) | 0)] < 60)];
    const wait = (spot, up) => { for (let i = 0; i < 2 * HZ; i++) { sim.s.popups = []; sim.s.owed = 0; sim.s.people.forEach((p) => { put(p, spot); p.up = up; }); sim.step({}); } return sim.s.done; };
    sim.s.phase = 'hold';
    const down = wait(flat, 0), top = wait(high, mapOf('offline').tops[((high[1] / 40) | 0) * 30 + ((high[0] / 40) | 0)]);
    check('and only that counts', down === 0 && top > 0.02, `${down} ${top.toFixed(3)} ${post}`);
  }
  {
    // A tram throws whoever stands on its rails aside, and takes zombies with it.
    const sim = on('offline', 0, 5, [0]), q = sim.plan.trams[0], y = (q.r + q.h / 2) * 40;
    sim.s.first = true;
    while (sim.tram(q) !== null) sim.s.tick++;
    while (sim.tram(q) === null) sim.s.tick++;
    const front = () => sim.tram(q) + (q.dir > 0 ? 440 : 20);
    while (front() < 200 || front() > 1000) sim.s.tick++;
    const p = sim.s.people[0]; put(p, [front(), y - 10]);
    sim.s.popups = [{ id: 500, kind: 0, face: 1, x: front(), y, ox: front(), oy: y, kx: 0, ky: 0, hp: 9999, lunge: 0, leap: 0, slow: 0, ice: 0, daze: 0, mire: 0, mark: 0, claw: 0, clawCd: 0, walk: 0, ...grounded(front(), y) }];
    sim.step({});
    check('a tram hits people and zombies on its rails', sim.events.some((e) => e.t === 'ram' && e.id === 0) && !sim.s.popups.some((z) => z.id === 500) && p.human && p.daze > 0.5);
    for (let i = 0; i < HZ; i++) sim.step({});
    check('and throws people off them', Math.abs(p.y - y) > (q.h * 40) / 2, (p.y - y).toFixed(0));
  }
  {
    // Chapters: everybody is human again at the next one, and one that is lost begins again as often as there are tries.
    const sim = on('offline', 0, 5, [0]), { chapters } = sim;
    check('long ones come in chapters', chapters.length === 2 && mapOf('metro').plan.stages.filter((q) => q.rest).length === 2 && mapOf('cloud').plan.stages.filter((q) => q.rest).length === 3);
    const next = chapters[1], last = sim.plan.stages[next - 1];
    Object.assign(sim.s, { stage: next - 1, phase: 'hold', done: 0.99999, first: true, fuse: 0 });
    sim.s.popups = []; sim.s.people.forEach((p, i) => { p.live = true; put(p, at(last.zone)); if (i > 5) { p.human = false; p.down = 99; } });
    let said = false;
    for (let i = 0; i < 5 && !said; i++) { sim.step({}); said = sim.events.some((e) => e.t === 'chapter' && e.n === 1); }
    check('at a new chapter all are human again and get ready', said && sim.humans().length === 12 && sim.s.prep > 10 && sim.s.stage === next);
    const copy = Whole.load(sim.save());
    check('a copy taken then has the gate shut too', copy.cell(...at(last.gate)) === 3 && sim.cell(...at(last.gate)) === 3);
    while (sim.s.prep) sim.step({ 0: { ...idle(), ready: true } });
    check('and then it opens', sim.cell(...at(last.gate)) === 0);
    const tries = sim.s.tries, lose = () => { while (sim.s.prep) sim.step({ 0: { ...idle(), ready: true } }); sim.s.first = true; sim.s.fuse = 0; for (const p of sim.s.people) p.human = false; let again = false; for (let i = 0; i < 6 * HZ && !again && sim.s.phase !== 'over'; i++) { sim.step({}); again = sim.events.some((e) => e.t === 'again'); } return again; };
    check('with nobody left the chapter begins again', tries > 0 && lose() && sim.humans().length === 12 && sim.s.stage === next && sim.s.tries === tries - 1, tries);
    for (let i = 1; i < tries; i++) lose();
    check('until there is no try left', !lose() && sim.s.phase === 'over' && !sim.s.escaped);
  }
  {
    const hard = (level) => new Whole(3, [], {}, undefined, {}, 0, 'page', 0, level);
      {
      // One who has turned, with only three left to shoot: a player takes more than a teammate, and is up again sooner.
      const sim = hard(1), [a, b, c] = sim.s.people; sim.s.first = true; sim.s.people.forEach((p, i) => { if (i > 5) p.human = false, p.down = 99; });
      a.live = true; b.live = false; for (const p of [a, b]) { p.human = false; p.down = 0.001; } sim.step({});
      check('a player who has turned takes more than a teammate', a.hp > b.hp * 1.9 && a.hp > 15 * 11, `${a.hp.toFixed(0)} ${b.hp.toFixed(0)}`);
      const was = a.hp; a.leap = 0.3; sim.hurt(a, 40, 100, 0, c); a.leap = 0;
      check('and in a leap less than half of a shot gets through', was - a.hp < 20 && was > a.hp);
      for (const p of [a, b]) sim.hurt(p, 1e5, 0, 0, c);
      check('they are not on the floor for long', a.down <= 6 && b.down > a.down, `${a.down} ${b.down}`);
    }
  check('zombies take more from step to step, and come up on crates sooner', [0, 1].every((l) => hard(l).hard.hp < hard(l + 1).hard.hp && hard(l).hard.climb > hard(l + 1).hard.climb) && !hard(0).hard.lunge && hard(2).hard.lunge < hard(1).hard.lunge);
    check('a copy has the same level', Whole.load(hard(2).save()).s.level === 2);
    // One on a crate, a popup next to it: on the easy level it stays below for longer.
    const up = (level) => {
      const sim = hard(level); sim.s.first = true; sim.s.fuse = 0; sim.turn = () => { sim.bit = true; };
      const tops = sim.map.tops, k = tops.findIndex((t, i) => t === 26 && tops[i + 30] === 0 && sim.map.grid()[i + 30] === 0), [x, y] = [(k % 30) * 40 + 20, ((k / 30) | 0) * 40 + 24];
      const p = sim.s.people[0]; p.live = true; sim.s.people.forEach((o) => { o.live = true; if (o !== p) { o.escaped = true; } });
      sim.s.popups = [{ id: 500, kind: 0, face: 1, x, y: y + 60, ox: x, oy: y + 60, kx: 0, ky: 0, hp: 9999, lunge: 0, leap: 0, slow: 0, ice: 0, daze: 0, mire: 0, mark: 0, claw: 0, clawCd: 0, walk: 0, ...grounded(x, y + 60) }];
      let t = 0; for (; t < 8 * HZ && !sim.bit; t++) { put(p, [x, y]); p.up = 26; sim.s.owed = 0; sim.step({}); }
      return t / HZ;
    };
    const [easy, normal] = [up(0), up(1)];
    check('a zombie jumps onto the crate after people', normal < 4 && normal < easy, `${normal.toFixed(1)} s, on the easy level ${easy.toFixed(1)} s`);
  }
  {
    const seen = new Set(Array.from({ length: 60 }, (_, n) => on('jump', undefined, n * 7919 + 3).s.way));
    check('after the redirect it goes on in one of four ways', seen.size === WAY_COUNT);
  }
  {
    const sim = on('power', 0, 5, [0]);
    let first = [];
    while (!sim.s.first) { sim.step({}); first = sim.events.filter((e) => e.t === 'turned'); }
    check('where there is nothing but holding, three turn at first, and never the player', first.length === 3 && first.every((e) => e.how === 'first' && e.id), first.map((e) => e.id).join());
    const few = on('power', 0, 5, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    while (!few.s.first) few.step({});
    check('with friends at the table they come out of the bots first, as far as there are any', !few.s.people[11].human);
    Object.assign(sim.s, { stage: 2, phase: 'hold', done: 0.9999 }); sim.s.popups = [];
    const n = sim.humans().length;
    for (let i = 0; i < 9 && sim.s.phase !== 'over'; i++) sim.step({});
    check('whoever is still human when it is charged has won', sim.s.phase === 'over' && sim.s.escaped === n, sim.s.escaped);
  }
  {
    // The cabin: it waits for everybody, and leaves without whoever the crash has caught up with.
    const make = () => { const s = on('lift', 0, 3, [0, 1]); const o = JSON.parse(s.save()); Object.assign(o, { stage: 1, first: true }); const sim = Whole.load(JSON.stringify(o)); sim.s.people.forEach((p, i) => { p.live = true; put(p, at(sim.stage.post)); }); return sim; };
    let sim = make();
    const { stage } = sim, behind = sim.plan.stages[0].gate, late = sim.s.people[1];
    put(late, [600, (stage.zone.r + stage.zone.h + 9) * 40]);
    sim.s.crash = sim.s.crashTo + 9000; sim.s.crashIn = 9;
    sim.step({});
    check('the cabin waits for the last one', sim.s.phase === 'run');
    sim.s.crashIn = 0; sim.s.crash = sim.s.crashTo;
    sim.step({});
    check('and leaves without them once the page behind has crashed', sim.s.phase === 'hold' && !late.human && sim.cell(...at(behind)) === 3);
    const copy = Whole.load(sim.save());
    check('a copy of the round has the door shut as well', copy.cell(...at(behind)) === 3);
    sim = make(); sim.step({});
    check('with everybody in it goes at once', sim.s.phase === 'hold');
    for (let i = 0; i < 6 * HZ; i++) sim.step({});
    check('zombies get in from the shafts', sim.s.popups.length > 0 && sim.s.popups.some((z) => inside({ c: 7, r: stage.zone.r, w: 16, h: stage.zone.h }, z.x, z.y)));
    sim.s.done = 0.9999; sim.step({});
    check('and then the door opens', sim.s.stage === 2 && sim.cell(...at(sim.plan.stages[1].gate)) === 0);
  }
  {
    const sim = on('tabs', 0, 3, [0]), { rooms, bars } = sim.stage, p = sim.s.people[0];
    sim.s.first = true; sim.s.people.forEach((o) => { o.live = true; put(o, at(rooms[2])); });
    sim.step({});
    check('one in any of the rooms starts the hold', sim.s.phase === 'hold');
    while (!sim.s.bars.length) { sim.s.popups = []; sim.step({}); }
    check('a little later every door is barred', Math.abs(sim.s.done * sim.stage.time - BARRED.after) < 0.1 && bars.every((q) => sim.cell(...at(q)) === 5));
    const [x, y] = at(bars[0]);
    put(p, [x, y + 60]);
    for (let i = 0; i < 2 * HZ; i++) { sim.s.popups = []; sim.s.owed = 0; sim.step({ 0: { ...idle(), my: -1, jump: true } }); }
    check('a jump takes people over it', p.y < y - 30, `${p.y.toFixed(0)} ${y}`);
    put(p, at(rooms[0]));
    sim.s.popups = [{ id: 500, kind: 0, face: 1, x, y: y + 60, ox: x, oy: y + 60, kx: 0, ky: 0, hp: 1e6, slow: 0, ice: 0, daze: 0, mire: 0, mark: 0, claw: 0, clawCd: 0, walk: 0, ...grounded(x, y + 60) }];
    const z = sim.s.popups[0], calm = () => { sim.s.owed = 0; for (const o of sim.s.people) { o.ammo = 0; o.reload = 9; } };
    for (let i = 0; i < 3 * HZ; i++) { calm(); sim.step({}); }
    check('a zombie has to claw at it', z.y > y && sim.s.bars[0] < BARRED.hp && sim.s.bars[1] === BARRED.hp, `${sim.s.bars}`);
    const copy = Whole.load(sim.save());
    check('a copy of the round has the bars as well', copy.cell(x, y) === 5 && copy.s.bars[0] === sim.s.bars[0]);
    sim.s.bars[0] = 1;
    for (let i = 0; i < 2 * HZ; i++) { calm(); sim.step({}); }
    check('until it is down and the way is free', sim.cell(x, y) === 0 && z.y < y, `${z.y.toFixed(0)}`);
    check('the copy takes the bar away too', (copy.take(JSON.parse(sim.save())), copy.cell(x, y) === 0));
  }
  {
    // Maps to hold out in: nothing to reach, the time has to go by.
    for (const id of MAP_IDS.filter((id) => mapOf(id).stand)) {
      const sim = on(id, 0, 9), { rooms, vents, time } = sim.stage;
      check(`${id}: every good place can be got to, and stood on`, sim.rooms.length === rooms.length && sim.rooms.every((f) => vents.every(([c, r]) => f.at(c * 40 + 20, r * 40 + 20) < 1e8)), sim.rooms.map((f) => vents.map(([c, r]) => f.at(c * 40 + 20, r * 40 + 20)).join('/')).join(' '));
      check(`${id}: nobody begins inside of something`, sim.s.people.every((p) => sim.free(p.x, p.y, 13)));
      check(`${id}: it takes four minutes, and the last one brings more ways in`, time === 240 && vents.some((v) => v[2] === 0.75) && vents.some((v) => !v[2]));
    }
    const sim = on('rack', 0, 5, [0, 1]), p = sim.s.people[0], { bars } = sim.stage;
    while (sim.s.prep) sim.step({ 0: { ...idle(), ready: true }, 1: { ...idle(), ready: true } });
    const fuse = sim.s.fuse;
    sim.s.people.forEach((o, i) => { o.live = true; if (i) put(o, at(sim.stage.rooms[5])); });
    const [x, y] = at(bars[0]), held = (n, on) => { for (let i = 0; i < n * HZ; i++) { sim.s.popups = []; sim.s.owed = 0; sim.step(on ? { 0: { ...idle(), use: true } } : {}); } };
    put(p, [x, y - 50]); p.item = 'wall';
    held(STAND.build * 0.6, true); held(0.3, false);
    check('a door is not barred by half the time at it', fuse > 19 && sim.s.bars[0] === 0 && sim.s.built[0] > 0 && sim.cell(x, y) === 0);
    held(STAND.build + 0.1, true);
    check('holding on bars it, and keeps what is in the pocket', sim.s.bars[0] === STAND.hp && sim.cell(x, y) === 5 && p.item === 'wall', `${sim.s.bars}`);
    const copy = Whole.load(sim.save());
    check('a friend has the same bar', copy.cell(x, y) === 5);
    sim.s.bars[0] = 1; sim.s.first = true; sim.step({});
    check('once somebody has turned the time runs', sim.s.phase === 'hold');
    const z = sim.s.people[1]; Object.assign(z, { human: false, live: false, hp: 1e6, turn: 0, down: 0 }); put(z, [x, y + 34]);
    for (let i = 0; i < 3 * HZ && sim.s.bars[0]; i++) { sim.s.popups = []; p.ammo = 0; p.reload = 9; sim.step({}); }
    check('clawed down it cannot be put up again at once', sim.s.bars[0] === 0 && sim.s.rest[0] > STAND.rest - 1 && sim.cell(x, y) === 0 && sim.door(p) !== 0, `${sim.s.bars[0]} ${sim.s.rest[0]}`);
    put(z, [20 * 40, 12 * 40]); z.down = 99; sim.s.rest[0] = 0.01; put(p, [x, y - 50]); p.human = true; held(STAND.build + 0.2, true);
    check('a while later it can', sim.s.bars[0] === STAND.hp);
    // A slit.
    const slit = sim.plan.props.find((q) => q.kind === 'slit' && q.w > q.h), [sx, sy] = at(slit);
    put(p, [sx, sy - 60]);
    check('shots and looks go through a slit, people do not', sim.cell(sx, sy) === SLIT && sim.sees(p, { x: sx, y: sy + 60 }) && !sim.clear(sx, sy, 13, 0, true));
    // Nobody is saved by the others.
    sim.s.people.forEach((o, i) => { o.live = true; o.human = i < 3; o.escaped = false; if (i > 2) o.down = 99; });
    sim.s.done = 0.99999; held(0.1, false);
    check('when the time is up whoever is still human has won, and nobody else', sim.s.phase === 'over' && sim.s.escaped === 3 && sim.s.people.every((o, i) => o.escaped === i < 3), `${sim.s.escaped}`);
    const lost = on('desk', 0, 5, [0]); lost.s.prep = 0; lost.s.first = true; lost.s.people.forEach((o) => { o.human = false; }); lost.step({});
    check('with everybody infected it ends before that', lost.s.phase === 'over' && lost.s.escaped === 0);
  }
}

// ---- the page, in a frame as strict as any it will be shown in ----
const server = createServer((q, r) => {
  const f = q.url.split('?')[0];
  if (f === '/') return r.writeHead(200, { 'content-type': 'text/html' }).end('<!DOCTYPE html><meta name="viewport" content="width=device-width"><body style="margin:0"><iframe sandbox="allow-scripts" src="/index.html" style="position:fixed;inset:0;width:100%;height:100%;border:0"></iframe>');
  try { r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html' }).end(readFileSync('dist/escape' + f)); } catch { r.writeHead(404).end(); }
}).listen(0);
// The three-dimensional view needs a graphics card, or one made of software.
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function open(options) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.on('pageerror', (e) => check('no page errors', false, e.message));
  await page.goto(`http://localhost:${server.address().port}/`);
  const game = page.frames().find((f) => f.url().includes('index.html'));
  await game.waitForFunction(() => window.__escape);
  return { page, game, context, me: () => game.evaluate(() => { const { sim, mode } = window.__escape; const p = sim.s.people[0]; return { mode, x: p.x, y: p.y, ammo: p.ammo, aim: p.aim, item: p.item, human: p.human, leapCd: p.leapCd, walls: sim.s.walls.length, tick: sim.s.tick }; }) };
}
try {
  // Not in the strict frame, where nothing is kept: the coins that all games share.
  if (part('purse')) {
    const context = await browser.newContext(), at = `http://localhost:${server.address().port}/index.html`;
    const page = await context.newPage(), other = await context.newPage();
    page.setDefaultTimeout(5000);
    await other.goto(at);
    await other.evaluate(() => { localStorage.clear(); localStorage.setItem('exit404-bytes', '1000'); });
    await page.goto(at);
    await page.bringToFront(); await page.click('#start');
    const kept = () => page.evaluate(() => JSON.parse(localStorage.getItem('byte-purse')).n);
    const mine = () => page.evaluate(() => window.__escape.sim.s.people[0].bytes);
    check('old bytes are coins now', (await mine()) === 100 && (await kept()) === 100);
    await other.evaluate(() => { const p = JSON.parse(localStorage.getItem('byte-purse')); p.n += 77; localStorage.setItem('byte-purse', JSON.stringify(p)); });
    await page.click('#shelves button:nth-child(3)'); await page.click('#buy'); await sleep(80);
    check('a purchase costs nothing before the door opens', (await mine()) === 80 && (await kept()) === 177);
    await page.click('#ready'); await sleep(120);
    check('then it does, and coins from elsewhere stay', (await kept()) === 157, await kept());
    await page.evaluate(() => { const { s } = window.__escape.sim, p = s.people[0]; s.bytes.push({ id: 9999, x: p.x, y: p.y, ox: p.x, oy: p.y, n: 25, t: 9 }); });
    await sleep(150);
    check('what is picked up is kept at once', (await kept()) === 182, await kept());
    await context.close();
  }
  if (part('keys')) {
    const { page, game, me, context } = await open({ viewport: { width: 1200, height: 750 } });
    check('one picture for every hero', (await game.locator('#grid button').count()) === CAST.length);
    await game.click('#title h1');
    for (const key of ['ArrowRight', 'ArrowRight', 'ArrowDown']) await page.keyboard.press(key);
    check('arrows move the choice', (await game.getAttribute('#grid [aria-pressed=true]', 'aria-label')) === '负鼠');
    await page.screenshot({ path: 'dist/out/89-escape-pick.png' });
    await game.click('#grid button:nth-child(8)');
    check('a click chooses, and the words follow', (await game.textContent('#name')) === '企鹅');
    await game.click('#start');
    check('the round has the chosen hero', (await game.evaluate(() => window.__escape.sim.s.people[0].hero)) === 'penguin');
    let a = await me();
    check('the button starts a round', a.mode === 'play' && a.tick < 60);
    const till = () => game.evaluate(() => { const p = window.__escape.sim.s.people[0]; return { gun: p.gun, bytes: p.bytes, prep: window.__escape.sim.s.prep, open: !document.getElementById('shop').hidden, saved: window.__escape.purse }; });
    let t = await till();
    check('the shop is open, with something to spend', t.open && t.bytes === 30 && t.prep > 18);
    await page.keyboard.press('d');
    await page.keyboard.press('e');
    await sleep(80);
    t = await till();
    check('keys choose and buy', t.gun === 'copyPaste' && t.bytes === 5, `${t.gun} ${t.bytes}`);
    await page.screenshot({ path: 'dist/out/89-escape-shop.png' });
    await game.click('#shelves button:nth-child(3)');
    await game.click('#buy');
    await sleep(80);
    t = await till();
    check('so do clicks, with the first gun going back', t.gun === 'shotgun' && t.bytes === 10 && t.saved === 30, `${t.gun} ${t.bytes}`);
    await page.keyboard.press('b');
    await sleep(60);
    check('B shuts the shop', !(await till()).open);
    await page.keyboard.press('b');
    await sleep(60);
    check('and opens it', (await till()).open);
    await game.click('#ready');
    await sleep(100);
    t = await till();
    check('being ready starts the round, and only now the bytes are spent', !t.open && t.prep === 0 && t.saved === 10, t.saved);
    await game.evaluate(() => { const p = window.__escape.sim.s.people[0]; p.gun = 'rifle'; p.ammo = 30; });
    await page.keyboard.down('d');
    await sleep(400);
    await page.keyboard.up('d');
    let b = await me();
    check('D walks right', b.x > a.x + 25 && Math.abs(b.y - a.y) < 20, (b.x - a.x).toFixed(0));
    await page.mouse.move(1100, 375);
    await page.mouse.down();
    await sleep(500);
    await page.mouse.up();
    b = await me();
    check('the mouse aims and fires', b.ammo < 30 && Math.abs(b.aim) < 0.5, `ammo ${b.ammo}`);
    await game.evaluate(() => (window.__escape.sim.s.people[0].item = 'wall'));
    await page.keyboard.press('KeyE', { delay: 80 });
    await sleep(80);
    b = await me();
    check('E uses the item', b.item === null && b.walls === 1);
    await page.keyboard.press('Space', { delay: 60 });
    check('space jumps', (await game.evaluate(() => window.__escape.sim.s.people[0].up)) > 5);
    await page.screenshot({ path: 'dist/out/90-escape-play.png' });
    // The first hole on the way comes with a warning.
    await game.evaluate(() => Object.assign(window.__escape.sim.s.people[0], { x: 600, ox: 600, y: 149 * 40 + 20, oy: 149 * 40 + 20, up: 0, vup: 0, off: false }));
    await page.keyboard.down('w');
    await sleep(250);
    await page.keyboard.up('w');
    const said = await game.evaluate(() => [document.getElementById('big').textContent, document.getElementById('small').textContent].join(' '));
    check('a notice stays out of the way ahead', await game.evaluate(() => { const b = document.getElementById('banner').getBoundingClientRect(); return b.bottom < innerHeight * 0.3 && b.height < 60 && b.width < innerWidth * 0.5; }));
    check('the first hole says what falling in does', said === '按空格跳 掉进缺口会直接变成丧尸', said);
    await page.keyboard.press('Escape');
    a = await me();
    await sleep(250);
    b = await me();
    check('escape pauses', b.mode === 'paused' && b.tick === a.tick);
    await game.click('#resume');
    await sleep(150);
    check('and the button goes on', (await me()).tick > b.tick);
    await game.evaluate(() => { const s = window.__escape.sim; s.s.first = true; s.turn(s.s.people[0], 3, 'claw'); s.s.people[0].turn = 0.1; s.s.people[0].leapCd = 0; for (const p of s.s.people) if (p.id) p.y -= 900; });
    await sleep(400);
    await page.keyboard.press('KeyE', { delay: 80 });
    await sleep(60);
    b = await me();
    check('a zombie leaps with E', !b.human && b.leapCd > 3);
    await page.screenshot({ path: 'dist/out/91-escape-zombie.png' });
    await game.evaluate(() => { for (const p of window.__escape.sim.s.people) p.human = false; });
    await game.waitForSelector('#done:not([hidden])', { timeout: 5000 });
    check('losing says so', (await game.textContent('#verdict')) === '全员感染');
    await page.screenshot({ path: 'dist/out/92-escape-lost.png' });
    await game.click('#again');
    await game.click('#ready');
    await game.evaluate(() => { const { sim } = window.__escape; const s = sim.s; s.first = true; s.stage = 3; s.phase = 'board'; s.board = 0.4; for (const p of s.people.slice(0, 5)) { p.x = 600; p.y = 340; } });
    await game.waitForSelector('#done:not([hidden])', { timeout: 6000 });
    check('getting away says so', (await game.textContent('#verdict')) === '撤离成功');
    await page.screenshot({ path: 'dist/out/93-escape-won.png' });
    await context.close();
  }
  if (part('touch')) for (const [name, turn] of [['iPhone 13', false], ['iPhone 13 landscape', true]]) {
    const { page, game, me, context } = await open(devices[name]);
    const cdp = await context.newCDPSession(page);
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) });
    await page.screenshot({ path: `dist/out/94-escape-title${turn ? '-wide' : ''}.png` });
    const r = await game.evaluate(() => { const q = document.getElementById('start').getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2, q.bottom <= innerHeight]; });
    check(`${name}: the start button is in view`, r[2]);
    const fits = await game.evaluate(() => { const c = document.querySelector('#title [data-page=hero]'); return c.scrollHeight <= c.clientHeight + 1; });
    check(`${name}: the whole cast fits on the screen`, fits);
    await page.screenshot({ path: `dist/out/94-escape-pick${turn ? '-wide' : ''}.png` });
    const tap = async (q) => { const [x, y] = await game.evaluate((q) => { const b = document.querySelector(q).getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }, q); await page.touchscreen.tap(x, y); await sleep(100); };
    await tap('#grid button:nth-child(2)');
    check(`${name}: a tap chooses`, (await game.textContent('#name')) === '鳄鱼');
    await tap('#grid button:nth-child(1)');
    await tap('#start');
    let a = await me();
    check(`${name}: the button starts a round`, a.mode === 'play');
    check(`${name}: the whole shop fits on the screen`, await game.evaluate(() => { const c = document.getElementById('shop'); return !c.hidden && c.scrollHeight <= c.clientHeight + 1; }));
    await tap('#shelves button:nth-child(3)');
    await tap('#buy');
    await page.screenshot({ path: `dist/out/94-escape-shop${turn ? '-wide' : ''}.png` });
    check(`${name}: taps buy`, await game.evaluate(() => window.__escape.sim.s.people[0].gun === 'shotgun'));
    await tap('#ready');
    await game.evaluate(() => { const p = window.__escape.sim.s.people[0]; p.gun = 'rifle'; p.ammo = 30; });
    await touch('touchStart', [[120, 280, 1]]);
    await touch('touchMove', [[170, 280, 1]]);
    await sleep(400);
    let b = await me();
    check(`${name}: dragging walks`, b.x > a.x + 25, (b.x - a.x).toFixed(0));
    // Second finger on the item while the first still steers.
    await game.evaluate(() => (window.__escape.sim.s.people[0].item = 'freeze'));
    const u = await game.evaluate(() => { const q = document.getElementById('use').getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; });
    await touch('touchStart', [[170, 280, 1], [...u, 2]]);
    await sleep(120);
    a = await me();
    await sleep(200);
    b = await me();
    check(`${name}: the other thumb uses the item`, a.item === null && b.x > a.x + 8);
    // A popup in front of the gun, which has to find it alone.
    await game.evaluate(() => { const { sim } = window.__escape; const p = sim.s.people[0]; p.ammo = 30; for (const o of sim.s.people) if (o !== p) o.y -= 900; sim.s.popups.push({ id: 900, kind: 2, face: 1, x: p.x, y: p.y + 110, ox: p.x, oy: p.y, kx: 0, ky: 0, hp: 900, slow: 0, ice: 0, daze: 0, mire: 0, mark: 0, claw: 0, clawCd: 0, walk: 0, up: 0, vup: 0, off: false, hopCd: 0, hx: 0, hy: 0, climb: 0, pit: 0, bx: p.x, by: p.y + 110 }); });
    await sleep(500);
    b = await me();
    check(`${name}: the gun fires by itself`, b.ammo < 30 && Math.sin(b.aim) > 0.7, `ammo ${b.ammo}, aim ${b.aim.toFixed(2)}`);
    await page.screenshot({ path: `dist/out/95-escape-touch${turn ? '-wide' : ''}.png` });
    await touch('touchEnd', []);
    // Thumbs have no key to jump: walking on does it.
    const jumped = (x, y) => game.evaluate(([x, y]) => { const { sim } = window.__escape; const p = sim.s.people[0]; sim.s.popups = []; Object.assign(p, { x, y, ox: x, oy: y, up: 0, vup: 0, off: false, pit: 0, human: true, turn: 0 }); }, [x, y]);
    // Whatever was said since, as the next hold may begin at any time and say something else.
    await game.evaluate(() => { const q = document.getElementById('big'); window.said = []; new MutationObserver(() => window.said.push(q.textContent)).observe(q, { childList: true, characterData: true, subtree: true }); });
    await jumped(600, 149 * 40 + 30);
    await touch('touchStart', [[150, 300, 3]]);
    await touch('touchMove', [[150, 240, 3]]);
    await sleep(1100);
    b = await me();
    check(`${name}: walking on jumps over a hole`, b.y < 148 * 40, b.y.toFixed(0));
    const said = await game.evaluate(() => window.said);
    check(`${name}: and says what falling in does`, said.includes('掉进缺口会直接变成丧尸'), said.join(' '));
    await jumped(440, 126 * 40 + 24);
    await sleep(450);
    check(`${name}: walking against a box jumps onto it`, (await game.evaluate(() => window.__escape.sim.s.people[0].up)) > 20);
    await touch('touchEnd', []);
    check(`${name}: nothing scrolls`, await game.evaluate(() => scrollY === 0 && document.documentElement.scrollWidth <= innerWidth));
    await context.close();
  }
  if (part('maps')) {
    const { page, game, me, context } = await open({ viewport: { width: 1200, height: 750 } });
    const on = () => game.evaluate(() => ({ mode: window.__escape.mode, name: document.querySelector('#plans [aria-pressed=true] b')?.textContent, map: window.__escape.sim.s.map, goal: document.getElementById('goal').textContent }));
    await game.click('#title h1');
    await page.keyboard.press('2');
    await page.keyboard.press('e');
    check('E opens the maps', (await game.isVisible('#plans')) && (await game.locator('#plans button').count()) === MAP_IDS.length);
    for (const key of ['ArrowRight', 'ArrowDown', 'ArrowRight']) await page.keyboard.press(key);
    const hard = await game.evaluate(() => document.querySelector('#levels [aria-pressed=true]').textContent);
    await page.screenshot({ path: 'dist/out/90-escape-maps.png' });
    check('arrows choose one', (await on()).name === '滚动条电梯', (await on()).name);
    await page.keyboard.press('f');
    check('the round is on that map', (await on()).mode === 'play' && (await on()).map === 'lift');
    check('2 chose the hardest level, and the round has it', hard === '噩梦' && (await game.evaluate(() => window.__escape.sim.s.level)) === 2, hard);
    await page.keyboard.press('Enter'); await sleep(150);
    check('and says where to go there', /秒后有人变异/.test((await on()).goal), (await on()).goal);
    await context.close();
    for (const name of ['iPhone 13', 'iPhone 13 landscape']) {
      const { page, game, context } = await open(devices[name]);
      const tap = async (q) => { const [x, y] = await game.evaluate((q) => { const b = document.querySelector(q).getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }, q); await page.touchscreen.tap(x, y); await sleep(120); };
      await tap('#title [data-tab=map]');
      check(`${name}: all maps fit on the screen`, await game.evaluate(() => { const c = document.querySelector('#title [data-page=map]'); return !c.hidden && c.scrollHeight <= c.clientHeight + 1 && document.documentElement.scrollWidth <= innerWidth; }));
      check(`${name}: and there is no word of keys`, await game.evaluate(() => /none|normal/.test(getComputedStyle(document.getElementById('start'), '::before').content)));
      await tap('#plans button:nth-child(3)'); await page.screenshot({ path: `dist/out/90-escape-maps-${name.length > 9 ? 'wide' : 'tall'}.png` });
      await tap('#title [data-tab=hero]'); await tap('#levels button:nth-child(1)'); await tap('#start');
      check(`${name}: taps choose a map`, (await game.evaluate(() => window.__escape.sim.s.map)) === 'power');
      check(`${name}: and a level`, (await game.evaluate(() => window.__escape.sim.s.level)) === 0);
      await context.close();
    }
  }
  if (part('maps')) for (const [name, options] of [['keys', { viewport: { width: 1200, height: 750 } }], ['iPhone 13', devices['iPhone 13']]]) {
    // Barring a door with the key, and with the button under the thumb.
    const { page, game, context } = await open(options), phone = name !== 'keys';
    const [dx, dy] = await game.evaluate(() => {
      const e = window.__escape; e.go('rack', 'above'); document.querySelector('#ready').click();
      const s = e.sim; for (let i = 0; i < 5; i++) s.step({ 0: { mx: 0, my: 0, aim: 0, ready: true } }); s.turn = () => {};
      const q = s.stage.bars[0], p = s.s.people[0]; for (const o of s.s.people) if (o !== p) o.live = true;
      Object.assign(p, { x: (q.c + 1.5) * 40, y: q.r * 40 - 30 }); p.ox = p.x; p.oy = p.y;
      return [p.x, p.y];
    });
    await sleep(250);
    const now = () => game.evaluate(() => ({ what: document.getElementById('what').textContent, hp: window.__escape.sim.s.bars[0], said: ['big', 'small'].map((k) => document.getElementById(k).textContent).join(' ') }));
    const a = await now();
    check(`${name}: next to a door the button says what it does, and a line how`, a.what === '架路障' && a.hp === 0 && (phone ? !/\[|按住/.test(a.said) : /按住.*架路障/.test(a.said)), JSON.stringify(a));
    await page.screenshot({ path: `dist/out/90-escape-door-${phone ? 'phone' : 'keys'}.png` });
    if (phone) {
      const [x, y] = await game.evaluate(() => { const b = document.getElementById('use').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
      const cdp = await context.newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await sleep(2600); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else { await page.keyboard.down('e'); await sleep(2600); await page.keyboard.up('e'); }
    check(`${name}: held down it bars the door`, (await now()).hp > 0, JSON.stringify([await now(), dx, dy]));
    await context.close();
  }
  // Two parts, as it takes a while: the first five maps, and the rest.
  for (const [name, ids] of [['looks', MAP_IDS.slice(0, 5)], ['looks2', MAP_IDS.slice(5)]]) if (part(name)) {
    const { page, game, context } = await open({ viewport: { width: 1200, height: 750 } });
    // A look at each of them in the middle of a hold, from above and in depth.
    const seen = [];
    for (const id of ids) for (const v of ['above', 'behind']) {
      await game.evaluate(([id, v]) => { const e = window.__escape; e.go(id, v); document.querySelector('#ready').click(); const s = e.sim.s; s.people[0].live = false; for (let i = 0; i < 20000 && !(s.phase === 'hold' && s.done > 0.3) && s.phase !== 'over'; i++) e.sim.step({}); }, [id, v]);
      await sleep(v === 'above' ? 200 : 900);
      if (v !== 'above' && !(await game.evaluate(() => window.__escape.deep))) seen.push(false);
      seen.push(await game.evaluate(() => { const { sim, art } = window.__escape; return sim.s.map && art.map === sim.map; }));
      await page.screenshot({ path: `dist/out/90-escape-${id}-${v}.png` });
    }
    check(`${name}: every map can be drawn, one after the other`, seen.every(Boolean) && seen.length === ids.length * 2);
    await context.close();
  }
  if (part('deep')) {
    // With the clock turned by hand: a graphics card of software is slow.
    const start = async (options, view) => {
      const o = await open(options);
      await o.game.click(`[data-view=${view}]`);
      await o.game.click('#start');
      await o.game.click('#ready');
      return o;
    };
    const run = (game, n) => game.evaluate((n) => { for (let i = 0; i < n; i++) window.__escape.tick(1 / 60); const { sim, deep, mode, input } = window.__escape; const p = sim.s.people[0]; return { x: p.x, y: p.y, up: p.up, yaw: deep?.yaw, pitch: deep?.pitch, aim: p.aim, ammo: p.ammo, mode, mx: input.mx, my: input.my }; }, n);
    for (const view of ['behind', 'eyes']) {
      const { page, game, context } = await start({ viewport: { width: 900, height: 600 } }, view);
      let a = await run(game, 1);
      check(`${view}: a round starts in depth`, a.mode === 'play' && a.yaw !== undefined && await game.evaluate(() => getComputedStyle(document.getElementById('deep')).display === 'block'));
      await page.mouse.move(450, 300);
      a = await run(game, 1);
      await page.mouse.move(570, 300, { steps: 6 });
      let b = await run(game, 1);
      check(`${view}: the mouse turns the view`, b.yaw > a.yaw + 0.15 && b.yaw < a.yaw + 0.6, (b.yaw - a.yaw).toFixed(2));
      await page.keyboard.down('w');
      a = await run(game, 1);
      b = await run(game, 14);
      await page.keyboard.up('w');
      const way = Math.atan2(b.my, b.mx);
      check(`${view}: W walks where one looks`, Math.abs(way - b.yaw) < 0.05 && b.y < a.y, `${way.toFixed(2)} ${b.yaw.toFixed(2)}`);
      await page.mouse.down();
      b = await run(game, 20);
      await page.mouse.up();
      check(`${view}: and shoots there`, b.ammo < 30 && Math.abs(b.aim - b.yaw) < 0.45, `${b.aim.toFixed(2)} ${b.yaw.toFixed(2)}`);
      // The whole way with everything there is, for errors and for the time it takes.
      const spent = await game.evaluate(() => {
        const { sim, tick } = window.__escape;
        sim.s.people[0].live = false;
        let most = 0;
        for (let i = 0; i < 24 && sim.s.phase !== 'over'; i++) { for (let k = 0; k < 420; k++) sim.step({}); tick(1 / 60); most = Math.max(most, sim.s.popups.length); }
        return [sim.s.stage, most];
      });
      check(`${view}: a whole round goes by`, spent[0] > 0, spent.join(' '));
      await context.close();
    }
    const { page, game, context } = await start(devices['iPhone 13'], 'behind');
    const cdp = await context.newCDPSession(page);
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) });
    let a = await run(game, 1);
    await touch('touchStart', [[300, 400, 1]]);
    await touch('touchMove', [[340, 400, 1]]);
    let b = await run(game, 1);
    check('touch: the right thumb looks around', b.yaw > a.yaw + 0.2 && Math.hypot(b.mx, b.my) < 0.01, (b.yaw - a.yaw).toFixed(2));
    await touch('touchEnd', []);
    await touch('touchStart', [[90, 420, 2]]);
    await touch('touchMove', [[90, 370, 2]]);
    a = await run(game, 1);
    b = await run(game, 12);
    check('touch: the left one walks', Math.hypot(b.x - a.x, b.y - a.y) > 15 && Math.abs(Math.atan2(b.my, b.mx) - b.yaw) < 0.05);
    await game.evaluate(() => { const { sim } = window.__escape; const hop = sim.hop.bind(sim); window.hops = 0; sim.hop = (p, ...a) => { if (p.id === 0) window.hops++; return hop(p, ...a); }; });
    await touch('touchStart', [[90, 370, 2], [310, 420, 3]]);
    await touch('touchEnd', []);
    await run(game, 5);
    const hops = await game.evaluate(() => window.hops);
    check('touch: a tap jumps', hops > 0, hops);
    await page.screenshot({ path: 'dist/out/96-escape-deep-touch.png' });
    await context.close();
  }
} finally {
  await browser.close();
  server.close();
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
