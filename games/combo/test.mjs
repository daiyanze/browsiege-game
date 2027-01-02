// The combo game: the rules on their own, then the page with a keyboard and on an emulated phone.
// Needs `bun build.mjs --combo` first. `rules`, `keys`, `touch` or `words` runs one part.
import { rules, shut } from '../../test/menu-way.mjs';
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

mkdirSync('dist/out', { recursive: true });
let failures = 0;
const only = process.argv[2];
const part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };
const bundle = await build({ stdin: { contents: "export * from './games/combo/src/sim'; export * from './games/combo/src/data'; export * from './games/combo/src/maps';", resolveDir: '.' }, bundle: true, format: 'esm', write: false });
const { Sim, idle, gapAt, comboOf, COMBOS, KEYS, HP, BOSS, SLOTS, LEVELS, BOSSES, RUNS, Ways, levelOf, mapOf, trapAt, bossAt, oddTile, inLane } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));

/** A round without teammates' help: everybody is played by nobody, with one foe or the boss. */
const quiet = (skill, level = 1) => {
  const sim = new Sim(5, [0, 1, 2, 3], { 0: 'badger' }, 1);
  sim.s.phase = 'wave'; sim.s.caps = [];
  sim.s.people.forEach((p, i) => { p.x = p.ox = 300 + i * 60; p.y = p.oy = 400; p.cool = 1e9; });
  if (skill) sim.s.people[0].skills = [{ id: skill, level, cd: 0 }];
  return sim;
};
const foe = (sim, x, y, kind = 'popup', hp = 5000) => { const f = sim.addFoe(kind, x, y); f.hp = f.max = hp; return f; };
const use = (sim, secs = 0.1) => { sim.step({ 0: { ...idle(), cast: 0 } }); const e = sim.events; for (let i = 0; i < secs * 60; i++) sim.step({}); return e; };

/** The skills with current or a wall in them. */
function more(id, sim, near) {
  const [p, q, r] = sim.s.people;
  const lost = (f = near) => f.max - f.hp;
  const run = (secs) => { for (let i = 0; i < secs * 60; i++) sim.step({}); };
  const far = foe(sim, 440, 300);
  switch (id) {
    case 'HHE': use(sim, 0); return [lost() > 60 && lost(far) > 20];
    case 'HEE': use(sim, 1); return [lost() > 40 && lost(far) > 40 && sim.s.fires.length === 1];
    case 'FEE': use(sim, 0); return [near.freeze > 1 && far.freeze > 1];
    case 'EEE': use(sim, 0); return [lost() + lost(far) > 300, String(Math.round(lost() + lost(far)))];
    case 'HHW': use(sim, 2); return [sim.s.fires.length === 5 && lost() > 15];
    case 'FFE': { use(sim, 0); const before = near.hp; sim.strike(near, 100, 1); return [Math.round(before - near.hp) === 135]; }
    case 'FFW': sim.s.shots = [{ x: near.x, y: near.y, vx: 0, vy: 0, dmg: 9, t: 9 }]; use(sim, 1); return [near.chill > 0 && !sim.s.shots.length && lost() > 0];
    case 'RRE': r.hp = 0; r.down = true; r.x = 1000; use(sim, 0); return [!r.down && r.haste > 0];
    case 'RRW': { q.hp = 50; use(sim, 1); const had = q.hp; sim.hit(q, 20); return [had > 52 && had - q.hp === 10]; }
    case 'REE': use(sim, 0); return [q.haste > 0 && p.haste > 0];
    case 'EEW': near.x = p.x; near.y = p.y - 60; use(sim, 1); return [lost() > 30 && near.chill > 0];
    case 'WWW': { use(sim, 0); const had = q.hp; sim.hit(q, 20); return [q.hp === had && q.shield > 0]; }
    case 'HWW': use(sim, 0); sim.hit(p, 10, near); return [lost() > 20 && p.taunt > 5 && sim.prey(far) === p];
    case 'FWW': near.x = p.x + 50; near.y = p.y; use(sim, 0); sim.hit(p, 500); return [near.freeze > 1 && lost() > 40];
    case 'RWW': use(sim, 0); return [q.hp > 45 && q.shield > 20];
    case 'EWW': { const y = p.y; use(sim, 0); return [p.y < y && lost() > 50 && p.shield > 0]; }
    case 'HFE': far.hp = far.max = 9000; use(sim, 0); return [lost(far) > 180 && !lost()];
    case 'HFW': { const d = Math.hypot(near.x - p.x, near.y - p.y); use(sim, 0); return [Math.hypot(near.x - p.x, near.y - p.y) > d + 120 && p.shield > 0]; }
    case 'HRE': p.skills[1] = { id: 'HHH', level: 1, cd: 10 }; use(sim, 1); return [Math.abs(p.skills[1].cd - 8) < 0.2];
    case 'HRW': use(sim, 2); return [lost() + lost(far) > 40];
    case 'HEW': near.freeze = 9; use(sim, 1.5); return [lost() > 60];
    case 'FRE': near.x = p.x + 50; near.y = p.y; use(sim, 0); return [near.x < 5 || near.y > 755 || near.x > 1095 || near.y < 5];
    case 'FRW': { use(sim, 0); const had = q.hp; sim.hit(q, 90); return [q.hp === had]; }
    case 'FEW': sim.s.shots = [{ x: 330, y: 380, vx: 0, vy: 0, dmg: 9, t: 9 }]; use(sim, 0); return [near.freeze > 1 && !sim.s.shots.length];
    case 'REW': use(sim, 0); sim.strike(near, 50, 0); return [q.hp > 35];
    default: return [false, 'no test'];
  }
}

if (part('rules')) {
  {
    const a = new Sim(7, []), b = new Sim(7, []);
    for (let i = 0; i < 100 * 60; i++) { a.step({}); b.step({}); }
    check('the same seed plays the same round', a.save() === b.save());
    const c = Sim.load(a.save());
    for (let i = 0; i < 60 * 60; i++) { a.step({}); c.step({}); }
    check('a round goes on from its saved text', a.save() === c.save(), `${a.save().length} bytes`);
  }
  {
    const all = new Set();
    for (const a of KEYS) for (const b of KEYS) for (const c of KEYS) all.add(comboOf([a, b, c]));
    check('any three keys make one of 35 skills, in any order', all.size === 35 && COMBOS.every((c) => all.has(c)));
    const sim = quiet();
    const p = sim.s.people[0];
    const eat = (keys) => { for (const k of keys) { sim.addCap(k, p.x, p.y); for (let i = 0; i < 40; i++) sim.step({}); } };
    foe(sim, 1090, 750, 'popup', 1e9);
    eat('RHH');
    check('the third key makes the skill', p.skills.length === 1 && p.skills[0].id === 'HHR' && !p.keys.length);
    eat('HRH');
    check('the same three again raise it', p.skills.length === 1 && p.skills[0].level === 2);
    eat('HHHFFFRRR');
    eat('HFR');
    check('a fifth skill takes the place of the lowest', p.skills.length === SLOTS && p.skills[1].id === 'HFR' && p.skills[0].id === 'HHR', p.skills.map((k) => k.id + k.level).join(' '));
    eat('HF');
    sim.step({ 0: { ...idle(), drop: true } });
    for (let i = 0; i < 60; i++) sim.step({});
    check('keys can be let go of, and are not taken back at once', !p.keys.length && sim.s.caps.length === 2);
  }
  for (const id of COMBOS) {
    const sim = quiet(id);
    const [p, q, r] = sim.s.people;
    const near = foe(sim, 360, 330);
    q.hp = 30; p.hp = 60;
    let ok, how = '';
    if (id === 'HRR') { use(sim); ok = q.hp > 60 && q.haste > 0; }
    else if (id === 'RRR') { r.hp = 0; r.down = true; use(sim); ok = q.hp > 60 && p.hp > 90 && !r.down; }
    else if (id === 'FRR') { q.hp = 80; use(sim); q.hp = 20; for (let i = 0; i < 6 * 60; i++) { near.x = 900; sim.step({}); } ok = q.hp > 75; how = q.hp.toFixed(0); }
    else if (id === 'FFF') { use(sim); ok = near.freeze > 1; }
    else if (id === 'FFR') { q.skills = [{ id: 'HHH', level: 1, cd: 10 }]; use(sim); ok = near.chill > 3 && q.skills[0].cd < 7.2; }
    else if (id === 'HFR') { q.lock = 5; sim.s.shots = [{ x: 900, y: 100, vx: 0, vy: 0, dmg: 9, t: 5 }]; use(sim, 0); ok = !q.lock && !sim.s.shots.length && near.hp < 5000; }
    else if (id === 'HHR') { use(sim, 2); ok = near.hp < 5000 && p.healed > 0; }
    else if (id === 'HHF') { use(sim, 0); const plain = 5000 - near.hp; p.skills[0].cd = 0; near.hp = 5000; near.chill = 5; use(sim, 0); ok = plain > 50 && 5000 - near.hp > plain * 1.9; }
    else if (id === 'HFF') { const far = foe(sim, 420, 260); use(sim, 0); ok = near.hp < 5000 && far.hp < 5000 && far.chill > 0; }
    else if (id !== 'HHH') { [ok, how] = more(id, sim, near); }
    else { use(sim, 3); ok = near.hp < 5000 - 130 - 40 && sim.s.fires.length === 1; }
    check(`${id} does what it says`, ok && p.skills[0].cd > 0, how);
  }
  {
    const sim = quiet('HHH');
    const e = use(sim, 0);
    check('a blow with nobody to hit is not spent', sim.s.people[0].skills[0].cd === 0 && e.some((x) => x.t === 'no'));
    const q = sim.s.people[1];
    foe(sim, 1090, 750, 'popup', 1e9);
    sim.s.people.forEach((p, i) => { p.x = 200 + i * 200; });
    q.hp = 0; q.down = true;
    for (let i = 0; i < 4 * 60; i++) sim.step({});
    check('a fallen one does not rise alone', q.down);
    sim.s.people[0].x = q.x - 30;
    for (let i = 0; i < 3.2 * 60; i++) sim.step({});
    check('but does with somebody next to them', !q.down && q.hp > 0);
    q.lock = 7; q.x = 500;
    for (let i = 0; i < 60; i++) sim.step({ 1: { ...idle(), mx: 1 } });
    check('who is locked cannot walk', q.x === 500 && q.lock > 0);
    sim.s.people[0].x = 470;
    for (let i = 0; i < 1.3 * 60; i++) sim.step({});
    check('and is freed by whoever comes near', !q.lock);
  }
  {
    const sim = quiet();
    sim.startBoss();
    const boss = sim.bossFoe();
    const b = sim.s.boss;
    b.next = 1e9;
    b.spin = { from: 1, turn: 2, t: 0, of: 3 };
    sim.s.people.forEach((p, i) => { const a = i < 2 ? 3 : 0; p.x = boss.x + Math.cos(a) * (150 + i * 20); p.y = boss.y + Math.sin(a) * 150; });
    while (b.spin) sim.step({});
    const [p, q, r] = sim.s.people;
    check('the turning gap spares those who stand in it, and nobody else', p.hp === HP && q.hp === HP && r.hp === HP - BOSS.spin.dmg, gapAt({ from: 1, turn: 2, t: 3, of: 3 }).toFixed(1));
    boss.hp = boss.max * 0.5;
    b.next = 0;
    sim.s.people.forEach((o) => { o.hp = HP; });
    sim.step({});
    const before = boss.hp;
    check('at half its health it gets stuck behind a shield', b.stuck > 0 && b.shield > 0);
    sim.strike(boss, 100, 0);
    check('the shield takes the blows', boss.hp === before && b.shield < BOSS.stuck.shield * boss.max);
    const other = Sim.load(sim.save(), 1);
    sim.strike(boss, 1e4, 0);
    sim.strike(boss, 100, 0);
    check('broken in time, it lies open', b.stuck === 0 && b.stun > 0 && before - boss.hp === 100 * BOSS.stuck.open);
    for (let i = 0; i < BOSS.stuck.t * 60 + 5; i++) other.step({});
    check('otherwise it hurts everybody', other.s.people.every((o) => o.hp === HP - BOSS.stuck.dmg));
    boss.hp = 0;
    sim.step({});
    check('without the boss the round is won', sim.s.phase === 'won');
    const end = quiet();
    for (const o of end.s.people) { o.hp = 0; o.down = true; }
    end.step({});
    check('with everybody down it is lost', end.s.phase === 'lost');
  }
  {
    // The maps.
    const on = (level) => { const sim = quiet(); sim.s.level = level; sim.s.walls = LEVELS[level].walls.map((w) => ({ ...w })); return sim; };
    const go = (sim, n, input = {}) => { for (let i = 0; i < n; i++) sim.step(input); };
    let sim = on(0);
    let [p, q] = sim.s.people;
    const w = sim.s.walls[0];
    sim.s.people.forEach((o, i) => { o.x = 1000; o.y = 300 + i * 60; });
    p.x = w.x + 80; p.y = w.y + w.h + 40;
    go(sim, 60, { 0: { ...idle(), my: -1 } });
    check('a wall stops people', p.y >= w.y + w.h + 13.9 && p.y < w.y + w.h + 20, p.y.toFixed(0));
    const f = foe(sim, w.x + 80, w.y - 40, 'popup', 5000);
    p.cool = 0;
    go(sim, 2);
    check('and shots, but not skills', f.hp === 5000 && (() => { p.skills = [{ id: 'HFE', level: 1, cd: 0 }]; sim.step({ 0: { ...idle(), cast: 0 } }); return f.hp < 5000; })());
    p.hp = HP; f.act = 1e9;
    sim.s.shots = [{ x: p.x, y: w.y - 60, vx: 0, vy: 200, dmg: 9, t: 5 }];
    go(sim, 60);
    check('and bullets', p.hp === HP && !sim.s.shots.length);
    go(sim, 200);
    check('foes find a way round it', Math.hypot(f.x - p.x, f.y - p.y) < 45, `${f.x.toFixed(0)} ${f.y.toFixed(0)}`);

    sim = on(2);
    [p, q] = sim.s.people;
    foe(sim, 1090, 750, 'popup', 1e9).act = 1e9;
    const [mud, belt] = [LEVELS[2].slow[0], LEVELS[2].belts[0]];
    p.x = mud.x + 10; p.y = mud.y + 60; q.x = 550; q.y = 330;
    go(sim, 20, { 0: { ...idle(), mx: 1 }, 1: { ...idle(), mx: 1 } });
    check('mud slows', (p.x - mud.x - 10) / (q.x - 550) < 0.6);
    p.x = belt.x + 50; p.y = 400;
    go(sim, 30);
    check('a belt carries along', Math.abs(p.y - 400 - belt.vy / 2) < 2);

    sim = on(5);
    [p, q] = sim.s.people;
    const [hot, other] = LEVELS[5].traps;
    const far = foe(sim, 1090, 750, 'popup', 1e9);
    far.act = 1e9;
    sim.s.tick = 0;
    sim.s.people.forEach((o) => { o.x = 60; o.y = 700; });
    p.x = hot.x + 50; p.y = hot.y + 50; q.x = other.x + 50; q.y = other.y + 50;
    let early = false;
    const when = [];
    for (let i = 0; i < 6 * 60; i++) { const [a, b] = [p.hp, q.hp]; sim.step({}); if (p.hp < a && !trapAt(hot, sim.s.tick).on || q.hp < b && !trapAt(other, sim.s.tick).on) early = true; if (p.hp < a) when.push('p'); if (q.hp < b) when.push('q'); }
    check('a trap burns in its turn, and only when it is full', !early && when.join('') === 'qqpp', when.join(''));

    const boss = on(0);
    boss.startBoss();
    boss.s.boss.next = 1e9;
    const b = boss.bossFoe();
    b.x = 380; b.y = 250;
    boss.step({});
    check('the boss breaks walls', boss.s.walls.length === 3 && boss.events.some((e) => e.t === 'smash'));
    const a = new Sim(11, [], {}, undefined, 10);
    go(a, 170 * 60);
    const c = Sim.load(a.save());
    go(a, 20 * 60); go(c, 20 * 60);
    check('a round on a map goes on from its saved text', a.save() === c.save());
  }
  {
    // Every page of the longest run, and the bosses on them.
    const from = [[-0, 380], [1099, 380], [550, 5], [550, 755], [5, 5], [1095, 755]];
    const shut = [];
    for (let n = 0; n < 30; n++) {
      const { walls } = levelOf(mapOf(n));
      const ways = new Ways(walls);
      for (const [x, y] of from) { const p = { x, y }; for (let i = 0; i < 400 && Math.hypot(p.x - 550, p.y - 320) > 30; i++) { const [dx, dy] = ways.to(p, { x: 550, y: 320 }); p.x += dx * 6; p.y += dy * 6; } if (Math.hypot(p.x - 550, p.y - 320) > 30) shut.push(n + 1); }
      for (const a of walls) for (const b of walls) if (a !== b) { const gx = Math.max(a.x - b.x - b.w, b.x - a.x - a.w), gy = Math.max(a.y - b.y - b.h, b.y - a.y - a.h); const gap = Math.hypot(Math.max(0, gx), Math.max(0, gy)); if (gap > 0 && gap < 44) shut.push(`${n + 1} gap ${gap}`); }
    }
    check('there is a way in from every side of all 30 pages', !shut.length, shut.join(' '));
    check('and no two of them are the same', new Set(Array.from({ length: 30 }, (_, n) => mapOf(n))).size === 30);
    const sim = quiet();
    sim.s.run = 10;
    sim.jump(3);
    sim.s.phase = 'wave'; sim.s.queue = []; sim.s.foes = [];
    sim.step({});
    check('after a level the next page opens', sim.s.stage === 4 && sim.s.phase === 'rest' && bossAt(4));
    for (let i = 0; i < 7.1 * 60; i++) sim.step({});
    check('the fifth is a boss', sim.s.phase === 'boss' && sim.s.boss.kind === 0);
    sim.bossFoe().hp = 0; sim.step({});
    check('and the run goes on after it', sim.s.phase === 'rest' && sim.s.stage === 5 && !sim.s.boss && !sim.s.foes.length);
    const bout = (what) => {
      const m = quiet();
      m.startBoss(Math.max(0, BOSSES.findIndex((b) => b.moves.includes(what))));
      const b = m.s.boss;
      b.n = BOSSES[b.kind].moves.indexOf(what); b.next = 0; b.called = 2; m.s.capIn = 1e9;
      m.bossFoe().hp *= 0.9;
      m.s.people.forEach((p, i) => { p.x = 330 + i * 150; p.y = 560; });
      return [m, b, m.s.people];
    };
    { const [m, b, ps] = bout('tiles'); m.step({}); const odd = b.tiles.odd; b.next = 1e9; const where = ps.map(oddTile); for (let i = 0; i < BOSS.tiles.t * 60 + 2; i++) m.step({}); check('squares burn those who stand on them, and nobody else', where.includes(0) && where.includes(1) && ps.every((p, i) => (p.hp < HP) === (where[i] === odd)) && b.tiles.odd === 1 - odd); }
    { const [m, b, ps] = bout('rush'); m.step({}); b.next = 1e9; const lane = ps.map((p) => inLane(b.rush, p)); for (let i = 0; i < 2.2 * 60; i++) m.step({}); check('a dash hits only in its lane', lane.includes(true) && ps.every((p, i) => lane[i] || p.hp === HP) && ps.some((p) => p.hp < HP) && !b.rush); }
    { const [m, b, ps] = bout('rain'); m.step({}); m.step({}); b.next = 1e9; b.rain = 0; b.marks.length = 4; ps[0].y = 700; for (let i = 0; i < 1.4 * 60; i++) m.step({}); check('round marks spare those who leave them', ps[0].hp === HP && ps.slice(1).every((p) => p.hp < HP)); }
    { const [m, b, ps] = bout('pull'); const at = ps[1].y; m.step({}); b.next = 1e9; ps[0].x = 40; ps[0].y = 720; for (let i = 0; i < BOSS.pull.t * 60 + 2; i++) m.step({}); check('it draws everybody in, and bursts', ps[1].y < at - 40 && ps[1].hp < HP && ps[0].hp === HP); }
    { const [m, b] = bout('spiral'); m.step({}); b.next = 1e9; for (let i = 0; i < 120; i++) m.step({}); check('and bullets come round in rings', m.s.shots.length > 25); }
  }
  {
    // Rounds by bots, looked over at every step.
    let whole = true, ended = 0, keys = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const sim = new Sim(seed * 31, [], {}, undefined, RUNS[seed % 3]);
      if (seed > 2) sim.jump(seed * 4);
      const inside = (o, by) => sim.s.walls.some((w) => o.x > w.x - by && o.x < w.x + w.w + by && o.y > w.y - by && o.y < w.y + w.h + by);
      while (!['won', 'lost'].includes(sim.s.phase) && sim.s.tick < 2400 * 60) {
        sim.step({});
        if (sim.s.people.some((p) => !(p.hp >= 0 && p.hp <= HP && p.x >= 18 && p.x <= 1082 && p.y >= 34 && p.y <= 748) || inside(p, 5) || p.keys.length > 2 || p.skills.length > SLOTS) || sim.s.caps.some((c) => inside(c, 5))) { if (whole) console.log('  at', seed, sim.s.stage, sim.s.phase, JSON.stringify(sim.s.people.map((p) => [p.x | 0, p.y | 0, p.hp, inside(p, 5)])), JSON.stringify(sim.s.caps.filter((c) => inside(c, 5)))); whole = false; }
        if (sim.events.some((e) => e.t === 'rest')) keys = Math.max(keys, sim.s.owed);
      }
      if (/null,"?y|NaN/.test(sim.save())) whole = false;
      if (['won', 'lost'].includes(sim.s.phase)) ended++;
    }
    check('rounds end, and the numbers stay whole', whole && ended === 6);
    check('every wave leaves all its keys behind', keys === 0, String(keys));
  }
}

const url = pathToFileURL('dist/combo/index.html').href;
async function page(browser, options, at = url) {
  const p = await (await browser.newContext(options)).newPage();
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(String(e)));
  p.on('console', (m) => m.type() === 'error' && p.errors.push(m.text()));
  await p.goto(at);
  await p.waitForFunction(() => window.__combo);
  return p;
}
if (part('keys') || part('touch')) {
  const browser = await chromium.launch();
  if (part('keys')) {
    const p = await page(browser, { viewport: { width: 1280, height: 760 } });
    await p.click('#cast button:nth-child(3)');
    await p.click('#start');
    check('the chosen hero plays', (await p.evaluate(() => __combo.sim.s.people[0].hero)) === 'capybara');
    const x = await p.evaluate(() => __combo.sim.s.people[0].x);
    await p.keyboard.down('KeyD'); await p.waitForTimeout(400); await p.keyboard.up('KeyD');
    check('D walks to the right', (await p.evaluate(() => __combo.sim.s.people[0].x)) > x + 25);
    await p.evaluate(() => { const s = __combo.sim.s; s.people[0].skills = [{ id: 'HRR', level: 1, cd: 0 }, { id: 'RRR', level: 2, cd: 0 }]; s.people[0].keys = ['H']; s.caps = []; });
    await p.keyboard.press('Digit2'); await p.waitForTimeout(150);
    check('2 uses the second skill', await p.evaluate(() => __combo.sim.s.people[0].skills[1].cd > 0 && __combo.sim.s.people[0].skills[0].cd === 0));
    await p.keyboard.press('KeyQ'); await p.waitForTimeout(150);
    check('Q lets go of the keys', await p.evaluate(() => !__combo.sim.s.people[0].keys.length));
    await p.keyboard.press('Escape');
    const t = await p.evaluate(() => __combo.sim.s.tick); await p.waitForTimeout(200);
    check('Escape stops the clock', (await p.evaluate(() => __combo.sim.s.tick)) === t && await p.isVisible('#paused'));
    await p.waitForTimeout(150);
    const films = await p.evaluate(() => {
      const { on, ids } = __combo.demos;
      const one = [...on.values()][0];
      const bad = [];
      for (const id of new Set(ids.values())) {
        const c = document.createElement('canvas');
        const d = new one.constructor(id, c, one.art.sheet, one.art.shared);
        let used = false;
        for (let i = 0; i < 60; i++) { d.step(); if (d.sim.events.some((e) => e.t === 'cast' && e.combo === id && e.id === 0)) used = true; }
        d.still();
        if (!used) bad.push(id);
      }
      return { running: on.size, all: ids.size, bad };
    });
    check('the list of skills shows each of them at work', films.all === 70 && !films.bad.length, films.bad.join(' '));
    check('only the films in sight are running', films.running > 0 && films.running < 30, String(films.running));
    await p.keyboard.press('Escape'); await p.waitForTimeout(150);
    check('and none once the list is closed', (await p.evaluate(() => __combo.demos.on.size)) === 0);
    await p.evaluate(() => { __combo.sim.jump(9); __combo.sim.startBoss(); __combo.sim.bossFoe().hp = 1; for (const q of __combo.sim.s.people) q.x = 400; });
    await p.waitForFunction(() => __combo.mode === 'done', null, { timeout: 15000 });
    { const r = await p.evaluate(() => JSON.parse(localStorage.getItem('scores'))?.rounds.at(-1)); check('the round is on the scoreboard', r?.g === 'combo' && ['won', 'lost', 'draw', 'done'].includes(r.r), JSON.stringify(r)); }
    check('a win is shown with what each has done', (await p.textContent('#verdict')) === '加载完成' && (await p.locator('#score tr').count()) === 5);
    check('there is nothing to go back to after a win', !(await p.isVisible('#retry')));
    await p.click('#again');
    check('and another round begins', await p.evaluate(() => __combo.mode === 'play' && __combo.sim.s.phase === 'prep'));
    await p.evaluate(() => { __combo.sim.jump(5); __combo.sim.s.stage = 5; __combo.sim.s.phase = 'wave'; __combo.sim.s.queue = []; __combo.sim.s.foes = []; });
    await p.waitForFunction(() => __combo.sim.s.stage === 6, null, { timeout: 5000 });
    await p.evaluate(() => { __combo.sim.s.people.forEach((q) => { q.hp = 0; q.down = true; }); });
    await p.waitForFunction(() => __combo.mode === 'done', null, { timeout: 15000 });
    check('after a loss one can go back to the level', (await p.textContent('#retry')) === '从第 7 关重来');
    await p.click('#retry');
    check('and it starts there, with everybody up', await p.evaluate(() => __combo.mode === 'play' && __combo.sim.s.stage === 6 && __combo.sim.s.people.every((q) => q.hp >= 80 && !q.down)));
    await p.reload(); await p.waitForFunction(() => window.__combo && __combo.mode === 'title');
    check('a run left off can be gone on with later', (await p.textContent('#goon')) === '接着玩：第 7 关，共 10 关');
    await p.click('#goon');
    check('from the same level', await p.evaluate(() => __combo.mode === 'play' && __combo.sim.s.stage === 6 && __combo.sim.s.people[0].hero === 'capybara'));
    await p.keyboard.press('Escape'); await p.click('#leave');
    await p.click('#runs button:nth-child(3)'); await p.click('#start');
    check('a run can have thirty levels', await p.evaluate(() => __combo.sim.s.run === 30 && __combo.sim.s.stage === 0));
    check('no errors on the page', !p.errors.length, p.errors.join(' '));
  }
  if (part('touch')) for (const [name, options] of [['upright', devices['iPhone 13']], ['on its side', devices['iPhone 13 landscape']], ['small', { ...devices['iPhone SE'] }]]) {
    const p = await page(browser, options);
    await p.locator('#start').scrollIntoViewIfNeeded();
    await p.tap('#start');
    await p.evaluate(() => { const s = __combo.sim.s; s.people[0].skills = ['HRR', 'RRR', 'HHF', 'FFF'].map((id) => ({ id, level: 3, cd: 0 })); s.caps = []; });
    await p.waitForTimeout(150);
    const cdp = await p.context().newCDPSession(p);
    const before = await p.evaluate(() => [__combo.sim.s.people[0].x, __combo.sim.s.people[0].y]);
    const { width, height } = p.viewportSize();
    const at = { x: width * 0.3, y: height * 0.5, id: 1 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...at, x: at.x - 50 }] });
    await p.waitForTimeout(250);
    const b = await p.locator('#skills button').nth(1).boundingBox();
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...at, x: at.x - 50 }, { x: b.x + b.width / 2, y: b.y + b.height / 2, id: 2 }] });
    await p.waitForTimeout(200);
    const now = await p.evaluate(() => ({ x: __combo.sim.s.people[0].x, cd: __combo.sim.s.people[0].skills[1].cd }));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    check(`${name}: one finger walks while another uses a skill`, now.x < before[0] - 20 && now.cd > 0);
    const out = await p.evaluate(() => [...document.querySelectorAll('#skills button,#drop,#pause,#team li,#goal')].filter((e) => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth + 0.5 || r.top < 0 || r.bottom > innerHeight; }).length);
    const small = await p.evaluate(() => [...document.querySelectorAll('#skills button,#drop,#pause')].filter((e) => { const r = e.getBoundingClientRect(); return Math.min(r.width, r.height) < 43.5; }).length);
    const wide = await p.evaluate(() => [...document.querySelectorAll('#skills b')].filter((e) => e.scrollWidth > e.parentElement.clientWidth).length);
    check(`${name}: everything is on the screen, and big enough for a finger`, !out && !small && !wide, `${out} ${small} ${wide}`);
    await p.screenshot({ path: `dist/out/combo-${name.replace(/ /g, '-')}.png`, scale: 'css' });
    check(`${name}: no errors on the page`, !p.errors.length, p.errors.join(' '));
  }
  await browser.close();
}
// Every language: nothing is missing, cut off or left in Chinese.
if (part('words')) {
  const browser = await chromium.launch();
  await Promise.all(['zh-CN', 'en', 'fr', 'de', 'pt-BR'].map(async (lang) => {
    const file = resolve(`dist/combo/test-${lang}.html`);
    writeFileSync(file, readFileSync('dist/combo/index.html', 'utf8').replace('lang="zh-CN"', `lang="${lang}" data-hall="games.html"`));
    for (const [size, options] of [['wide', { viewport: { width: 1280, height: 760 } }], ['card', { viewport: { width: 1088, height: 656 } }], ['iPhone-13', devices['iPhone 13']], ['iPhone-SE', devices['iPhone SE']], ['on-its-side', devices['iPhone 13 landscape']]]) {
      const p = await page(browser, options, pathToFileURL(file).href);
      await p.evaluate(() => { __combo.stop(); });
      const bad = [];
      const look = async (what, shot = false) => {
        if (shot) await p.screenshot({ path: `dist/out/combo-${lang}-${size}-${what}.png`, scale: 'css' });
        bad.push(...(await p.evaluate(([what, zh]) => {
          const out = [];
          for (const e of document.querySelectorAll('button,a,b,span,p,h1,h2,th,td,summary,#big,#small,#banner,#goal,#what')) {
            const r = e.getBoundingClientRect(), css = getComputedStyle(e);
            const s = e.textContent.trim().slice(0, 40);
            if (!r.width || css.visibility === 'hidden' || !s) continue;
            const name = `${what}: ${e.id || e.tagName}`;
            if (r.left < -1 || r.right > innerWidth + 1) out.push(`${name} sticks out (${s})`);
            if (css.display !== 'inline' && e.scrollWidth > e.clientWidth + 1) out.push(`${name} is cut off (${s})`);
            const box = e.parentElement.getBoundingClientRect();
            if (e.parentElement.tagName === 'BUTTON' && (r.right > box.right + 1 || r.left < box.left - 1 || r.bottom > box.bottom + 1)) out.push(`${name} leaves its button (${s})`);
            if (!zh && /[\u3000-\u9fff\uff00-\uffef]|undefined/.test(e.textContent)) out.push(`${name} is not translated (${s})`);
          }
          return out;
        }, [what, lang === 'zh-CN'])));
      };
      await look('title', true);
      const links = await p.evaluate(() => [...document.querySelectorAll('a.hall')].filter((a) => !a.hidden && a.getAttribute('href') === 'games.html').length);
      await rules(p); await look('list', true); await shut(p);
      await p.evaluate(() => { document.getElementById('start').click(); });
      const all = COMBOS.slice();
      for (let n = 0; n < all.length; n += 4) {
        await p.evaluate((ids) => { const s = __combo.sim.s; s.people[0].skills = ids.map((id) => ({ id, level: 5, cd: 0 })); s.caps = []; __combo.tick(1 / 50); }, all.slice(n, n + 4));
        await look(`skills ${n}`, n === 12);
      }
      // Whatever can be said in the middle of the page, one after the other.
      const tall = await p.evaluate(() => {
        const { words: T, banner } = __combo, out = [];
        const names = Object.values(T.heroes), skills = Object.values(T.skills);
        const says = [
          ...skills.flatMap(([a, b]) => [[T.got(a, 5), b], [T.got(a, 1), T.first(true)]]), ...skills.map(([a]) => [T.got(a, 1), T.lost(a)]), ...names.flatMap((n) => [[T.locked(n), T.lockedSub], [T.fell(n), T.fellSub]]),
          ...T.bosses.flatMap((b) => [[b.name, b.sub], [T.bossFell(b.name), T.restSub]]), ...Object.values(T.moves), ...T.levels.map(([a, b]) => [`${T.levelN(30)}${T.colon}${a}`, b]), [`${T.levelN(1)}${T.colon}${T.levels[0][0]}`, `${T.prepBig}${T.comma}${T.prepSub}`],
          [T.foesCome, T.stage(30, 30)], [T.rest, T.restSub], [T.spin, T.spinSub], [T.stuck, T.stuckSub], [T.broke, T.brokeSub], [T.late, ''], [T.call, ''], [T.youLocked, T.youLockedSub], [T.youFell, T.youFellSub], [T.third, ''],
        ];
        const el = document.getElementById('banner'), dock = document.getElementById('dock');
        for (const [a, b] of says) {
          banner(a, b, 'good', 9, 99);
          if (el.scrollWidth > el.clientWidth + 1 || el.offsetHeight > Math.max(96, innerHeight * 0.26) || el.offsetTop + el.offsetHeight > dock.offsetTop) out.push(`banner ${el.offsetHeight} (${a} / ${b})`);
        }
        return out;
      });
      bad.push(...tall);
      await look('banner', true);
      for (const kind of [0, 1, 2, 3, 4, 5]) {
        await p.evaluate((kind) => { const { sim } = __combo; sim.s.run = 30; sim.s.stage = 29; sim.startBoss(kind); __combo.tick(1 / 50); }, kind);
        await look(`boss ${kind}`, kind === 1);
      }
      await p.evaluate(() => { document.getElementById('pause').click(); });
      await look('paused', true);
      await p.evaluate(() => { document.getElementById('resume').click(); for (const q of __combo.sim.s.people) { q.hp = 0; q.down = true; } for (let i = 0; i < 200 && __combo.mode === 'play'; i++) __combo.tick(1 / 50); });
      await look('done', true);
      check(`${lang}, ${size}: all words fit`, !bad.length && !p.errors.length && links === 3, [links, ...new Set([...bad, ...p.errors])].slice(0, 14).join(' | '));
      await p.context().close();
    }
    rmSync(file);
  }));
  await browser.close();
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
