// "占线": its rules, its computer's players, and the page in a real browser.
//   bun games/busyline/test.mjs [rules|page|desk|phone|pages [fr,de]]     (all but the rules need dist/busyline: bun build.mjs --busyline)
import { controls, pick } from '../../test/menu-way.mjs';
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';

let failures = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${extra !== '' ? `  (${extra})` : ''}`); if (!ok) failures++; };
const only = process.argv[2];

if (!['page', 'desk', 'phone', 'pages'].includes(only)) {
  const res = await build({ stdin: { contents: "export * from './games/busyline/src/sim'; export * from './games/busyline/src/bots'; export * from './games/busyline/src/world'; export * from './games/busyline/src/data';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
  const { Sim, Bots, World, idle, HOME, W, H, RULES, HZ, GUNS, MAINS, PISTOLS, TOSSES, KIT, TRAFFIC, JOBS, SHELF, CAR, CARS, FLOOR, FLOORS, GARAGE, inside, ITEM, ITEMS, DOWN, FALL, HAUL, spareOf, dents } = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].contents).toString('base64'));
  /** A match in which nobody acts but those the test moves. */
  const quiet = (size = 8) => { const sim = new Sim(3, size, 'short'); const run = (secs, f = () => ({})) => { const all = []; for (let i = 0; i < secs * HZ; i++) { sim.step(f(i)); all.push(...sim.events); } return all; }; return { sim, run, p: sim.s.people }; };
  const enter = (sim, id, x, z, yaw = 0, kit = KIT) => { sim.step({ [id]: { ...idle(yaw), back: { at: -1, kit } } }); Object.assign(sim.s.people[id], { x, z, y: sim.ground.ground(x, z), yaw, vy: 0, safe: 0, cd: 0, vx: 0, vz: 0 }); return sim.s.people[id]; };

  /** An open and level strip, to the right. */
  const X = 3.5, Z = 97.5, Q = Math.PI / 2, FLAGS = quiet().sim.ground.flags;
  /** The yaw and pitch from one place to another. */
  const aim = (a, b) => ({ yaw: Math.atan2(b[0] - a[0], a[2] - b[2]), pitch: Math.atan2(b[1] - a[1], Math.hypot(b[0] - a[0], b[2] - a[2])) });

  {
    // The map is another one in every match.
    const worlds = [1, 2, 3, 4, 5, 6].map((n) => new World(n));
    let odd = 0;
    for (const g of worlds) for (let z = 0.5; z < H; z += 1) for (let x = 0.5; x < W; x += 1) if (Math.abs(g.ground(x, z) - g.ground(W - x, H - z)) > 0.35 || !g.houseAt(x, z) !== !g.houseAt(W - x, H - z)) odd++;
    check('both halves of every map are the same', odd === 0 && worlds.every((g) => g.flags.every((f) => g.flags.some((o) => Math.hypot(W - f.x - o.x, H - f.z - o.z) < 1.5))), `${odd} cells differ`);
    const floors = worlds.map((g) => g.houses.map((h) => h.floors)), high = worlds.map((g) => { let a = 9, b = -9; for (let z = 1; z < H; z += 3) for (let x = 1; x < W; x += 3) { const y = g.ground(x, z); a = Math.min(a, y); b = Math.max(b, y); } return b - a; });
    check('houses have one to five floors, and the land goes up and down', floors.every((f) => Math.max(...f) === FLOORS && Math.min(...f) >= 1 && new Set(f).size >= 4 && f.length > 25) && FLOORS === 5 && high.every((h) => h > 3.5), `${floors.map((f) => f.length).join()} houses, ${high.map((h) => h.toFixed(1)).join()} high`);
    check('no two maps are alike', new Set(worlds.map((g) => JSON.stringify(g.houses.map((h) => [h.x, h.z, h.floors])))).size === worlds.length);
    // As many cars as a mod may ask for.
    const own = { ...GARAGE[8] }; for (const k in own) GARAGE[8][k] = 4;
    const { cars } = new Sim(1, 8, 'short', 0, 1, true).s; Object.assign(GARAGE[8], own);
    check('every car has its own place at home', cars.length > 50 && cars.every((c, i) => cars.every((o, n) => n === i || Math.hypot(c.x - o.x, c.z - o.z) > 3)), cars.filter((c) => !(Math.abs(c.z) < 200)).length);
    const lost = [];
    worlds.forEach((g, n) => g.flags.forEach((f, i) => { for (const [name, grid] of [['on foot', g.walk], ['by car', g.drive]]) { const w = grid.way(f.x, f.z); grid.work(); if (HOME.some((h) => w.far[Math.floor(h.z + 25) * W + Math.floor(h.x + 9)] === 65535)) lost.push(`${n}: ${i} ${name}`); } }));
    check('every point can be reached from both starts, on foot and by car', !lost.length, lost.join(' '));
  }
  {
    // In through the door, up all the stairs, and out of a window.
    const { sim, run, p } = quiet(), g = sim.ground, bots = new Bots(sim, 1), h = g.houses.find((o) => o.floors === 5);
    const q = enter(sim, 0, h.x + h.w / 2, h.z + h.d / 2);
    check('there is a floor above one in a house', g.floor(q.x, q.z, 0.3, h.base + FLOOR * 2 + 0.3) - h.base > FLOOR * 1.9 && g.cast(q.x, h.base + 1, q.z, 0, 1, 0, 9) < FLOOR);
    Object.assign(q, { y: h.base + FLOOR * 4 }); run(0.5);
    check('and one can stand on the fifth', Math.abs(q.y - h.base - FLOOR * 4) < 0.05 && q.ground, q.y - h.base);
    g.houses.length && g.blast(h.x + h.w / 2, h.base + 1, h.z + h.d, 1.4, 999);
    const left = h.left[0];
    check('a blast makes a hole in the wall, and the house stands', left < h.had[0] && h.floors === 5, `${left} of ${h.had[0]}`);
    for (let i = 0; i <= h.w; i++) for (const z of [0, h.d]) g.blast(h.x + i, h.base + 1, h.z + z, 2, 999);
    run(3);
    check('without its walls it comes down, and with it who is on top', h.floors === 0 && q.y < h.base + FLOOR && q.hp < 100, `${h.floors} floors, ${q.hp}`);
    void bots; void p;
  }
  {
    const { sim, run, p } = quiet();
    check('all are down at first and wait for nobody', p.every((o) => o.hp === 0 && o.back === 0));
    enter(sim, 0, FLAGS[2].x + 1, FLAGS[2].z + 2);
    const one = run(RULES.take ? 1 / RULES.take + 0.5 : 0);
    check('one alone takes a point in twenty seconds', sim.s.posts[2].team === 0 && one.filter((e) => e.t === 'taken').length === 1 && p[0].taken === 1);
    const was = sim.s.traffic[1]; run(4);
    check('then the others lose traffic', Math.abs(was - sim.s.traffic[1] - RULES.bleed * 4) < 0.05 && sim.s.traffic[0] === sim.full, sim.s.traffic.join());
    enter(sim, 8, FLAGS[2].x - 2, FLAGS[2].z - 2); const own = sim.s.posts[2].own; run(1);
    check('as many on both sides stand still', sim.s.posts[2].own === own && !sim.open(0, 2) && sim.open(0, -1));
    p[0].x = 5; run(1 / RULES.take + 0.5);
    check('one of the others takes it down', sim.s.posts[2].team === null && sim.s.posts[2].own < 0.05, sim.s.posts[2].own);
    run(1 / RULES.take + 0.5);
    check('and then has it', sim.s.posts[2].team === 1);
  }
  {
    const { sim, run, p } = quiet();
    enter(sim, 0, X, Z, Q, { ...KIT, main: 'loadBeam' }); enter(sim, 8, X + 2.5, Z); enter(sim, 1, X + 1.4, Z);
    p[8].armor = 0;
    const ev = run(1, () => ({ 0: { ...idle(Math.PI / 2), pitch: -0.12, zoom: true, fire: true } }));
    check('a shot goes through the own team and hits', p[8].hp === 0 && p[1].hp === 100 && ev.some((e) => e.t === 'kill' && e.by === 0) && p[0].kills === 1);
    const wait = p[8].back; sim.step({ 8: { ...idle(), back: { at: -1 } } });
    check('whoever is down waits', p[8].hp === 0 && wait > RULES.back - 1.1);
    run(RULES.back); const had = sim.s.traffic[1];
    sim.step({ 8: { ...idle(), back: { at: 2 } } });
    check('and cannot come back at a point of nobody', p[8].hp === 0);
    sim.step({ 8: { ...idle(), back: { at: -1 } } });
    check('coming back costs one', p[8].hp === 100 && sim.s.traffic[1] === had - 1);
    const hp = p[8].hp; Object.assign(p[8], { x: X + 2.5, z: Z });
    run(1, () => ({ 0: { ...idle(Math.PI / 2), pitch: -0.12, zoom: true, fire: true } }));
    check('nobody is hurt right after that', p[8].hp === hp);
    p[1].hp = 40; run(RULES.rest + 6);
    check('strength comes back by itself', p[1].hp === 100, p[1].hp);
  }
  {
    const { sim, run, p } = quiet();
    enter(sim, 0, HOME[1].x + 4, HOME[1].z + 25); run(4);
    check('nobody stays at the start of the others', p[0].hp === 0);
    enter(sim, 1, X, Z, Q);
    run(1, () => ({ 1: { ...idle(Math.PI / 2), mx: 1, run: true, fire: true } }));
    check('whoever runs is faster and does not shoot', p[1].x > X + 3.5 && p[1].ammo.patcher.mag === GUNS.patcher.mag, p[1].x);
  }
  {
    // Every weapon and every thing to throw does something.
    const dead = [];
    for (const main of [...MAINS, ...PISTOLS]) {
      const { sim, run, p } = quiet(), slot = GUNS[main].slot;
      enter(sim, 0, X, Z, Q, { ...KIT, [slot === 1 ? 'main' : 'pistol']: main }); enter(sim, 8, X + 2, Z); p[8].armor = 0;
      run(3, (i) => ({ 0: { ...idle(Math.PI / 2), pitch: -0.15, slot, zoom: !!GUNS[main].blind, fire: i % 20 < 14 } }));
      if (p[8].hp === 100 || p[0].ammo[main].mag === GUNS[main].mag) dead.push(main);
    }
    const shelves = JOBS.map((j) => MAINS.filter((g) => GUNS[g].shelf === SHELF[j]).length);
    check('every job has at least four guns of its own', shelves.every((n) => n >= 4), shelves.join(' '));
    check('every gun shoots', !dead.length && MAINS.length + PISTOLS.length === 27, dead.join(' ') || MAINS.length + PISTOLS.length);
    const seen = {};
    for (const toss of TOSSES) {
      const { sim, run, p } = quiet();
      enter(sim, 0, X, Z, Q, { ...KIT, toss }); const o = enter(sim, 8, X + (toss === 'errorNade' ? 11 : 8), Z, -Q);
      if (toss === 'pinMine') o.x = X + 3.5;
      const ev = run(4, (i) => ({ 0: { ...idle(Math.PI / 2), pitch: toss === 'pinMine' ? -0.5 : -0.05, slot: 4, fire: i === 30 }, 8: { ...idle(-Math.PI / 2), mx: toss === 'pinMine' && i > 100 ? -0.6 : 0 } }));
      seen[toss] = `${o.hp}/${o.white > 0 || ev.some((e) => e.t === 'white')}/${sim.s.clouds.length}`;
    }
    check('and everything that can be thrown works', +seen.errorNade.split('/')[0] < 100 && seen.whitePage.includes('true') && seen.mosaic.endsWith('1') && +seen.pinMine.split('/')[0] < 100, JSON.stringify(seen));
  }
  {
    // Nothing on a car may flicker: no two colours in one plane, and nothing that jumps from one end to the other.
    const made = await build({ stdin: { contents: "export * from './games/busyline/src/models';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false, banner: { js: "globalThis.document ??= { documentElement: { lang: 'en', dataset: {} } }; globalThis.location ??= { hash: '' };" } });
    const { drawCar } = await import('data:text/javascript;base64,' + Buffer.from(made.outputFiles[0].contents).toString('base64'));
    const parts = (c, dt) => { const out = []; drawCar({ frame() {}, put(x, y, z, w, h, d, color, turn = 0) { if (!turn) out.push({ at: [x, y, z], size: [w, h, d], color }); } }, c, 1, dt, { x: 0, y: 0, z: 0 }); return out; };
    const car = (kind, pace = 0) => ({ id: Object.keys(CAR).indexOf(kind), kind, team: 0, hp: CAR[kind].hp * 0.7, seats: [0, -1, -1, -1, -1, -1], ground: true, pace, load: 99, yaw: 0, pitch: 0, roll: 0 }), bad = [];
    for (const kind of Object.keys(CAR)) {
      const all = parts(car(kind), 0);
      all.forEach((p, i) => all.slice(i + 1).forEach((q) => { if (p.color !== q.color) for (const n of [0, 1, 2]) for (const e of [-0.5, 0.5]) {
        if (Math.abs(p.at[n] + e * p.size[n] - q.at[n] - e * q.size[n]) > 0.008) continue;
        const low = [0, 1, 2].map((m) => Math.max(p.at[m] - p.size[m] / 2, q.at[m] - q.size[m] / 2)), high = [0, 1, 2].map((m) => Math.min(p.at[m] + p.size[m] / 2, q.at[m] + q.size[m] / 2));
        if ([0, 1, 2].some((m) => m !== n && high[m] - low[m] < 0.02)) continue;
        // Where another part lies over it, nobody sees it.
        const mid = [0, 1, 2].map((m) => (m === n ? p.at[n] + e * p.size[n] + Math.sign(e) * 0.02 : (low[m] + high[m]) / 2));
        if (!all.some((r) => mid.every((v, m) => Math.abs(v - r.at[m]) < r.size[m] / 2))) bad.push(`${kind} ${'xyz'[n]} ${p.color} ${q.color}`);
      } }));
    }
    check('no two parts of a car lie in the same plane', !bad.length, bad.join('; '));
    let was = null, jump = 0, out = 0;
    for (let i = 0; i < 400; i++) { const plates = parts(car('tank', 6), 1 / 60).filter((p) => p.size[0] === 0.52), long = plates.reduce((a, p) => a + p.size[2], 0); if (was !== null) jump = Math.max(jump, Math.abs(long - was)); was = long; for (const p of plates) out = Math.max(out, Math.abs(p.at[2]) + p.size[2] / 2); }
    check('the plates of a track stay on it and come and go bit by bit', was > 1 && jump < 0.15 && out <= 1.65, `${jump} ${out}`);
  }
  {
    // Common guns do nothing to steel or to what flies, machine guns do to the latter, and what bursts to all.
    const small = [...MAINS, ...PISTOLS], can = (kind) => small.filter((g) => dents(g, kind) > 0);
    check('no gun that one carries gets through steel', ['tank', 'apc', 'base', 'station'].every((k) => !can(k).length && !dents('topGun', k) && dents('autoGun', k) > 0) && can('jeep').length === small.length);
    check('only machine guns hurt what flies', ['plane', 'heli'].every((k) => can(k).length >= 4 && can(k).every((g) => GUNS[g].shelf === 'machine') && dents('topGun', k) > 0));
    const { sim, p } = quiet(), tank = sim.s.cars.find((c) => c.kind === 'tank' && c.team === 1); enter(sim, 0, X, Z); Object.assign(tank, { x: X, z: Z - 6, y: p[0].y }); const full = tank.hp; let said = 0;
    p[0].ammo.patcher = { mag: 9, spare: 0 }; sim.events = []; sim.send(p[0], 'patcher', p[0].x, p[0].y + 0.8, p[0].z, 0, 0, null); said = sim.events.filter((e) => e.t === 'scratch').length;
    check('a rifle at a tank does nothing and says so', tank.hp === full && said === 1, `${full - tank.hp} ${said}`);
    sim.explode(tank.x, tank.y + 0.8, tank.z + 1.4, 'rocket', 0, true, tank); check('a rocket does', tank.hp < full - 200, full - tank.hp);
    enter(sim, 1, X, Z, { job: 'engineer', main: 'spread' }); sim.take(p[1], 'rocket'); for (let n = 0; n < 60; n++) sim.step({ 1: { mx: 0, mz: 0, yaw: 0, pitch: 0, zoom: true } }); check('the launcher has a sight', p[1].hand === 'rocket' && p[1].zoom && GUNS.rocket.zoom > 20);
  }
  {
    // Points: who did most of it, who finished it and who showed them get their share, and nobody for their own.
    const { sim, p } = quiet(); for (const id of [0, 1, 2, 8]) enter(sim, id, X + id, Z); p[8].armor = 0; p[8].marked = 5; p[8].spotter = 2;
    sim.hurt(p[8], 60, 0, 'patcher', false); sim.hurt(p[8], 10, 3, 'patcher', false); sim.hurt(p[8], 99, 1, 'patcher', true);
    check('the kill, the shot to the head, the assist and the spotting give points', p[1].score === 125 && p[1].kills === 1 && p[0].score === 50 && p[0].assists === 1 && p[2].score === 25 && p[3].assists === 0, [0, 1, 2, 3].map((n) => p[n].score).join(' '));
    sim.hurt(p[2], 99, 1, 'errorNade', false); sim.hurt(p[2], 99, 1, 'errorNade', false); check('hurting the own team gives none', p[1].score === 125 && p[1].kills === 1);
  }
  {
    // The five jobs.
    const secs = (job, main) => { const { sim, run, p } = quiet(); enter(sim, 0, X, Z, Q, { ...KIT, job, main }); Object.assign(enter(sim, 8, X + 3, Z), { armor: 0, hp: 5000 }); let hurt = 0; run(0.4, () => ({ 0: { ...idle(Q), pitch: -0.1, fire: true, zoom: !!GUNS[main].blind } })); hurt = 5000 - p[8].hp; run(2); p[0].ammo[main].mag = 1; let n = 0, s0 = 0; run(9, () => { if (p[0].reload > 0) n++; return { 0: { ...idle(Q), pitch: 1, fire: n === 0 && s0++ % 2 === 0, zoom: !!GUNS[main].blind } }; }); return [hurt, n / HZ]; };
    const own = JOBS.map((job) => { const main = MAINS.find((g) => GUNS[g].shelf === SHELF[job] && !GUNS[g].blind) ?? MAINS.find((g) => GUNS[g].shelf === SHELF[job]), a = secs(job, main), b = secs(job === 'medic' ? 'assault' : 'medic', main); return [job, a, b]; });
    check('with the guns of the own job one reloads faster and hurts more', own.length === 5 && own.every(([, a, b]) => a[1] < b[1] * 0.8 && a[0] > b[0] * 1.1), JSON.stringify(own));
    const { sim, run, p } = quiet();
    enter(sim, 0, X, Z, Q, { ...KIT, job: 'medic' }); enter(sim, 1, X + 2, Z); enter(sim, 2, X + 12, Z); p[1].hp = p[2].hp = 30; p[1].calm = p[2].calm = 2; run(3);
    check('a medic heals those around', p[1].hp > p[2].hp + 10, `${p[1].hp} ${p[2].hp}`);
    const all = JOBS.map((job, n) => enter(sim, 3 + n, X, Z + 20, Q, { ...KIT, job, main: job === 'support' ? MAINS.find((g) => GUNS[g].shelf === 'machine') : 'patcher' }));
    check('nobody carries much', all.every((o) => o.bag === +(o.kit.job === 'assault') && o.ammo[o.kit.pistol].spare === 0 && o.ammo[o.kit.main].spare === Math.ceil(GUNS[o.kit.main].mag * (o.kit.job === 'support' ? 0.5 : 1)) && o.item === ITEM[ITEMS[o.kit.job]].n) && all[3].ammo.rocket.spare === 1, all.map((o) => `${o.bag}/${o.item}/${o.ammo[o.kit.main].spare}/${o.ammo[o.kit.pistol].spare}`).join());
  }
  {
    // What each job has for itself. An open place that is level, away from the start.
    const flat = (g) => { for (let z = 10.5; z < H - 10; z++) for (let x = 24.5; x < W / 2; x++) { let ok = true; for (let b = -3; b <= 3 && ok; b++) for (let a = -2; a <= 12 && ok; a++) if (g.houseAt(x + a, z + b) || g.walk.over(x + a, z + b) || Math.abs(g.ground(x + a, z + b) - g.ground(x, z)) > 0.45 || g.wet(x + a, z + b) || g.flags.some((f) => Math.hypot(f.x - x - a, f.z - z - b) < 7)) ok = false; if (ok) return [x, z]; } throw new Error('nowhere level'); };
    const kit = (job) => ({ ...KIT, job }), tap = (id, more = {}) => (i) => ({ [id]: { ...idle(Q), ...more, item: i === 1 } });
    { const { sim, run, p } = quiet(), [x, z] = flat(sim.ground); enter(sim, 0, x, z, Q, kit('assault')); enter(sim, 1, x, z + 2, Q, kit('assault'));
      run(2, (i) => ({ 0: { ...idle(Q), mx: 1, item: i === 1 }, 1: { ...idle(Q), mx: 1 } })); const a = (p[0].x - x) / (p[1].x - x); run(0.1, tap(0)); const left = p[0].item; run(8.5); run(0.2, tap(0));
      check('a boost makes an assault a seventh faster for ten seconds, one at a time', a > 1.11 && a < 1.17 && left === 1 && p[0].item === 0 && p[0].rush > 9, `${a.toFixed(3)} ${left} ${p[0].item} ${p[0].rush}`); }
    { const { sim, run, p } = quiet(), [x, z] = flat(sim.ground); enter(sim, 0, x, z, Q, kit('medic')); enter(sim, 1, x + 1.5, z); enter(sim, 2, x - 1.5, z); enter(sim, 8, x, z + 1);
      for (const o of [1, 2, 8]) sim.hurt(p[o], 999, -1, 'errorNade', false);
      const traffic = sim.s.traffic[0], hold = () => ({ 0: { ...idle(Q), item: true, mx: 1, fire: true } }), at = p[0].x, mag = p[0].ammo[p[0].kit.main].mag, wait = p[1].down;
      run(ITEM.shock.secs - 0.3, hold); const busy = p[0].build > 0 && p[1].hp + p[2].hp === 0 && Math.abs(p[0].x - at) < 0.1 && p[0].ammo[p[0].kit.main].mag === mag && Math.max(p[1].down, p[2].down) > wait - 0.1;
      run(0.1); const broke = p[0].build === 0; run(0.5, hold); check('it takes a medic two seconds, standing still and not shooting, and letting go breaks it off', busy && broke && p[1].hp + p[2].hp === 0 && p[0].item === 3, JSON.stringify([busy, broke, p[0].build, p[0].x - at, wait, p[1].down, p[2].down]));
      run(0.1); const ev = run(ITEM.shock.secs + 0.2, () => ({ 0: { ...idle(Q), item: true } }));
      check('then a medic gets one team-mate up, and it costs nothing', p.slice(1, 3).filter((o) => o.hp === ITEM.shock.hp).length === 1 && p[8].hp === 0 && p[0].item === 2 && sim.s.traffic[0] === traffic && ev.filter((e) => e.t === 'up').length === 1, `${p[1].hp} ${p[2].hp} ${p[0].item}`);
      run(9, () => ({ 0: { ...idle(Q), item: true } })); const early = p[0].item; run(1.2 + ITEM.shock.secs, () => ({ 0: { ...idle(Q), item: true } }));
      check('the next one ten seconds later', early === 2 && p[0].item === 1 && p[1].hp > 0 && p[2].hp > 0);
      run(1); sim.hurt(p[1], 999, -1, 'errorNade', false); run(DOWN.secs + 0.1); run(ITEM.shock.secs + 0.2, () => ({ 0: { ...idle(Q), item: true } })); check('after half a minute it is too late', p[1].hp === 0 && p[0].item === 1);
      sim.hurt(p[2], 999, -1, 'rubble', false); run(ITEM.shock.secs + 0.2, () => ({ 0: { ...idle(Q), item: true } })); check('and nobody comes out from under a house', p[2].hp === 0 && p[2].down === 0); }
    { const { sim, run, p } = quiet(), [x, z] = flat(sim.ground), pull = (more = {}) => () => ({ 0: { ...idle(Q), mx: 1, run: true, use: true, ...more }, 2: { ...idle(Q), mx: 1 } });
      enter(sim, 0, x, z); enter(sim, 1, x - 1, z); enter(sim, 2, x, z + 2); enter(sim, 8, x - 1, z + 1); for (const o of [1, 8]) sim.hurt(p[o], 999, -1, 'errorNade', false);
      const mag = p[0].ammo[p[0].kit.main].mag, ev = run(2, pull({ fire: true, jump: true })), far = p[0].x - x;
      check('holding the key drags a team-mate along, slowly and without shooting', p[0].tow === 1 && p[1].towed === 0 && Math.abs(Math.hypot(p[1].x - p[0].x, p[1].z - p[0].z) - 0.75) < 0.05 && far > 1.5 && far / (p[2].x - x) < 0.62 && p[0].ammo[p[0].kit.main].mag === mag && ev.filter((e) => e.t === 'tow').length === 1 && !ev.some((e) => e.t === 'jump'), `${far} ${p[2].x - x}`);
      check('but never an enemy', p[8].x === x - 1 && p[8].towed < 0);
      const at = p[1].x; run(1, pull({ use: false })); check('let go, they stay there', p[0].tow < 0 && p[1].towed < 0 && p[1].x === at);
      p[0].x = p[1].x + 1; p[0].kit = kit('medic'); p[0].item = 1; run(0.5, pull()); run(0.1); run(ITEM.shock.secs + 0.2, () => ({ 0: { ...idle(Q), item: true } })); run(0.1, pull());
      check('and it ends when they are up again', p[1].hp > 0 && p[0].tow < 0 && p[1].towed < 0);
      p[1].safe = 0; sim.hurt(p[1], 999, -1, 'errorNade', false); p[0].x = p[1].x + 1; p[0].safe = 0; run(0.1, pull()); const had = p[0].tow; sim.hurt(p[0], 999, -1, 'errorNade', false); check('or when who drags goes down', had === 1 && p[1].towed < 0 && p[0].tow < 0); }
    { const { sim, run, p } = quiet(), [x, z] = flat(sim.ground); enter(sim, 0, x, z, Q, { ...kit('sniper'), main: 'popGun' }); enter(sim, 8, x + 1, z, Q, { ...kit('engineer'), main: 'patcher', toss: 'mosaic' });
      p[8].ammo.patcher.mag = 1; p[8].ammo.patcher.spare = 7; p[8].item = 1; p[8].armor = 40; p[0].armor = 90; sim.hurt(p[8], 999, -1, 'errorNade', false); const { packs } = sim.s, one = packs.length === 1 && packs[0].by === 8 && Math.hypot(packs[0].x - p[8].x, packs[0].z - p[8].z) < 0.8;
      run(0.1, (i) => ({ 0: { ...idle(Q), pick: i === 1 } })); const o = p[0];
      check('whoever goes down leaves a pack, and anybody gets all that was in it', one && !sim.s.packs.length && o.kit.job === 'engineer' && o.kit.main === 'patcher' && o.kit.toss === 'mosaic' && o.hand === 'patcher' && !o.ammo.popGun && !!o.ammo.rocket && o.item === 1 && o.ammo.patcher.mag === GUNS.patcher.mag && o.ammo.patcher.spare === 7 && o.armor === 90, JSON.stringify([one, sim.s.packs.length, o.kit, o.ammo, o.item, o.armor]));
      enter(sim, 1, x + 3, z); sim.hurt(p[1], 999, -1, 'errorNade', false); run(29.5); const still = sim.s.packs.length; run(1); check('after half a minute it is gone', still === 1 && !sim.s.packs.length, still);
      enter(sim, 2, x, z + 1.5, Q, kit('medic')); enter(sim, 3, x + 1, z + 1.5); sim.hurt(p[3], 999, -1, 'errorNade', false); const left = sim.s.packs.length; run(ITEM.shock.secs + 0.2, () => ({ 2: { ...idle(Q), item: true } })); check('who is helped up has their own things back', left === 1 && p[3].hp > 0 && !sim.s.packs.length && !!p[3].ammo[p[3].kit.main]); }
    { const { sim, run, p } = quiet(), [x, z] = flat(sim.ground); enter(sim, 0, x, z, Q, kit('support')); enter(sim, 1, x + 3, z, Q, kit('engineer')); enter(sim, 2, x + 9, z);
      for (const o of [1, 2]) { p[o].ammo.patcher.spare = 0; p[o].bag = 0; p[o].item = 0; } p[1].ammo.rocket.spare = 0; run(0.2, tap(0)); run(12);
      const [b] = sim.s.boxes; check('a box gives all that is lacking to those near it', p[1].ammo.patcher.spare === GUNS.patcher.mag && p[1].bag === 1 && p[1].item === 2 && p[1].ammo.rocket.spare === 1 && p[2].bag === 0 && b.left === 40 - 1 - 3 - 10 - 4 - 3 && p[0].item === 0, JSON.stringify([b, p[1].bag, p[1].item]));
      run(4, () => { p[1].item = 0; return {}; }); run(12, () => { p[1].item = 0; return {}; }); check('until it is empty', sim.s.boxes.length === 0 || sim.s.boxes[0].left < 5); }
    { const { sim, run, p } = quiet(), g = sim.ground, [x, z] = flat(g); enter(sim, 0, x, z, Q, kit('engineer')); enter(sim, 8, x + 5, z, -Q, { ...KIT, main: 'loadBeam' }); p[0].armor = 0;
      run(2.5, () => ({ 0: { ...idle(Q), item: true, mx: 1 } })); const early = sim.s.covers.length, stood = p[0].x; run(1, () => ({ 0: { ...idle(Q), item: true } }));
      check('an engineer builds a cover in three seconds', !early && Math.abs(stood - x) < 0.1 && sim.s.covers.length === 1 && p[0].item === 1, sim.s.covers.length);
      const at = [p[8].x, p[8].y + 1.05, p[8].z]; run(3, (i) => ({ 0: { ...idle(Q), duck: true }, 8: { ...idle(), ...aim(at, [p[0].x, p[0].y + 0.4, p[0].z]), fire: i % 9 < 5 } }));
      const safe = p[0].hp, whole = g.left(sim.s.covers[0].piece); run(2, (i) => ({ 8: { ...idle(), ...aim(at, [p[0].x, p[0].y + 1.1, p[0].z]), fire: i % 9 < 5 } }));
      check('no bullet gets through it to who ducks, but over it', safe === 100 && whole === 1 && p[0].hp < 100, `${safe} ${whole} ${p[0].hp}`);
      p[0].hp = 100; p[8].hp = 0; g.mendPiece(sim.s.covers[0].piece, -150); run(1, () => ({ 0: { ...idle(Q), use: true } })); check('it can be mended', g.left(sim.s.covers[0].piece) > 0.6, g.left(sim.s.covers[0].piece));
      sim.explode(x + 2, p[0].y + 0.3, z, 'rocket', 8, false); run(0.5); check('and a rocket breaks it', sim.s.covers.length === 0);
      p[0].hp = 100; p[0].item = 9; const start = [p[0].x, p[0].z]; let n = 0; for (let k = 0; k < 6; k++) { Object.assign(p[0], { x: start[0] + (k % 3) * 4, z: start[1] + (k > 2 ? 2.4 : -2.4), hp: 100 }); run(3.2, () => ({ 0: { ...idle(Q), item: true } })); run(0.1); n = Math.max(n, sim.s.covers.length); }
      check('of one engineer four stand at most', n === ITEM.cover.most, n);
      Object.assign(p[0], { x: g.flags[2].x - 1.2, z: g.flags[2].z, y: g.ground(g.flags[2].x, g.flags[2].z) }); const had = sim.s.covers.length, item = p[0].item; run(3.5, () => ({ 0: { ...idle(Q), item: true } })); Object.assign(p[0], { x: 8, z: 60.5, y: g.ground(8, 60.5) }); run(3.5, () => ({ 0: { ...idle(Q), item: true } }));
      check('none on a flag or at the start', p[0].item === item && sim.s.covers.length === had); }
    { const { sim, run, p } = quiet(), [x, z] = flat(sim.ground); enter(sim, 0, x, z, Q, kit('sniper')); enter(sim, 8, x + 12, z); const see = () => ({ 0: { ...idle(), ...aim([p[0].x, p[0].y + 1.05, p[0].z], [p[8].x, p[8].y + 0.6, p[8].z]), item: true, fire: true } });
      run(0.3, see); const early = p[8].marked; const ev = run(0.5, see); check('half a second through the glass makes an enemy known', !early && p[8].marked > 9 && ev.some((e) => e.t === 'marked' && e.id === 8 && e.by === 0) && p[8].hp === 100);
      run(ITEM.glass.shows + 0.2); check('for ten seconds', p[8].marked === 0); sim.s.clouds.push({ id: 1, x: x + 6, y: p[0].y, z, t: 9 }); run(1.5, see); check('and not through smoke', p[8].marked === 0); }
    // Jumping off something high.
    const fall = (high, f) => { const { sim, run, p } = quiet(), [x, z] = flat(sim.ground); enter(sim, 0, x, z); Object.assign(p[0], { y: p[0].y + high, ground: false, top: p[0].y + high }); let open = false; run(6, (i) => { open ||= p[0].chute; return { 0: { ...idle(Q), jump: f?.(p[0], i) } }; }); return [p[0].hp, open]; };
    const with5 = fall(11), cut = [4.4, 6.6, 11, 14].map((h) => { let done = false; return fall(h, (o) => { if (done || !o.chute) return false; done = true; return true; })[0]; }), low = fall(2.2);
    check('a parachute opens by itself from high up, and one lands unhurt', with5[1] && with5[0] === 100 && !low[1] && low[0] === 100, JSON.stringify([with5, low]));
    check('jumping again lets go of it, and the height is what hurts', cut[0] > 75 && cut[0] < 95 && cut[1] < 70 && cut[1] > 45 && cut[2] > 0 && cut[2] < 25 && cut[3] === 0, cut.join());
  }
  {
    // Cars and what flies: everybody gets in, there is only so much room, it moves, and one gets out again.
    const bad = [];
    for (const kind of CARS) {
      const { sim, run, p, } = quiet(), c = sim.s.cars.find((o) => o.team === 0 && o.kind === kind), seats = CAR[kind].seats.length;
      for (let i = 0; i <= Math.min(seats, 6); i++) { enter(sim, i, c.x - 2, c.z); sim.cars.enter(p[i], c); }
      const inside = p.filter((o) => o.car === c.id).length; if (inside !== seats) bad.push(`${kind} holds ${inside}`);
      const at = [c.x, c.z], fly = CAR[kind].air;
      run(kind === 'plane' ? 6 : 4, (i) => ({ 0: { ...idle(fly === 'plane' ? 0 : c.yaw), pitch: fly === 'plane' && i > 150 ? 0.25 : 0, drive: { go: kind === 'heli' && i < 120 ? 0 : 1, turn: 0 }, up: kind === 'heli' && i < 150 ? 1 : 0 } }));
      if (Math.hypot(c.x - at[0], c.z - at[1]) < 8 && c.hp > 0) bad.push(`${kind} does not move`);
      if (fly && c.y - sim.ground.ground(c.x, c.z) < 4) bad.push(`${kind} does not fly`);
      sim.step({ 0: { ...idle(), enter: true } });
      if (p[0].car >= 0) bad.push(`${kind} keeps its driver`);
      run(8); if (fly && p[0].hp <= 0) bad.push(`out of the ${kind} without a parachute`);
    }
    check('six kinds of cars take as many as they have seats, and move', !bad.length && CARS.length === 6, bad.join(', '));
    check('and both teams have as many', Object.values(GARAGE).every((g) => CARS.every((k) => g[k] > 0)) && [0, 1].map((t) => quiet(32).sim.s.cars.filter((c) => c.team === t).length).every((n, _, a) => n === a[0]));
    const { sim, run, p } = quiet(), tank = sim.s.cars.find((c) => c.team === 1 && c.kind === 'tank');
    enter(sim, 0, X, Z, Q, { ...KIT, job: 'engineer' }); Object.assign(tank, { x: X + 11, z: Z, y: sim.ground.ground(X + 11, Z) });
    const ev = run(14, (i) => ({ 0: { ...idle(Q), pitch: 0, slot: 5, fire: i % 10 === 5 } }));
    check('two rockets of an engineer leave more than half of a tank', tank.hp > CAR.tank.hp / 2 && tank.hp < CAR.tank.hp * 0.7 && p[0].ammo.rocket.spare === 0 && !p[0].ammo.rocket.mag && ev.length > 0, tank.hp);
    const takes = (kind) => { const c = sim.s.cars.find((o) => o.team === 1 && o.kind === kind); Object.assign(c, { hp: CAR[kind].hp, x: X + 30, z: Z }); let n = 0; while (c.hp > 0 && n < 20) { n++; sim.cars.blast(c.x, c.y, c.z, 'rocket', 0, 0, c); } return n; };
    const many = Object.fromEntries(['bike', 'jeep', 'plane', 'truck', 'heli', 'apc', 'tank', 'base'].map((k) => [k, takes(k)])); check('only a bike breaks from one rocket', JSON.stringify(many) === '{"bike":1,"jeep":2,"plane":2,"truck":3,"heli":3,"apc":4,"tank":5,"base":5}', JSON.stringify(many));
    const mine = sim.s.cars.find((c) => c.team === 0 && c.kind === 'tank'); Object.assign(p[0], { x: mine.x, z: mine.z + 2.2, y: 0, hp: 100 }); mine.hp = 300; mine.calm = 0; run(1, () => ({ 0: { ...idle(), use: true } }));
    check('and mend their own', mine.hp > 360, mine.hp);
  }
  {
    // The base of a team becomes its station, once in a match, and a truck fills that up.
    const { sim, run, p } = quiet(), g = sim.ground, f = g.flags[0], own = (kind) => sim.s.cars.find((c) => c.team === 0 && c.kind === kind), base = own('base'), truck = own('truck'), hold = (...ids) => () => Object.fromEntries(ids.map((id) => [id, { ...idle(), use: true }]));
    let at = null;
    for (let r = 7; r < 11 && !at; r += 0.5) for (let a = 0; a < 6.3 && !at; a += 0.2) { const x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r; let ok = !g.wet(x, z); for (let u = -4; u <= 4; u++) for (let v = -4; v <= 4; v++) if (g.walk.over(x + u, z + v)) ok = false; if (ok) at = [x, z]; }
    const put = (o, x, z) => Object.assign(o, { x, z, y: g.ground(x, z), vx: 0, vz: 0, pace: 0 });
    enter(sim, 0, 5, 45, Q, { ...KIT, job: 'engineer' }); enter(sim, 1, 5, 47, Q, { ...KIT, job: 'support' }); enter(sim, 2, 5, 49, Q, { ...KIT, job: 'medic' });
    put(base, ...at); put(p[0], at[0] - 2.2, at[1]); put(p[2], at[0] + 2.2, at[1]);
    run(HAUL.secs + 0.5, hold(0)); const early = base.kind;
    sim.s.posts[0].team = 0; sim.s.posts[0].own = 1;
    run(HAUL.secs + 0.5, hold(2)); const medic = base.kind;
    run(HAUL.secs - 0.5, hold(0)); run(0.1); run(HAUL.secs - 0.5, hold(0)); const broke = base.kind;
    run(0.1); sim.cars.enter(p[2], base); run(HAUL.secs + 0.1, hold(0));
    check('an engineer turns the base into a station next to a point of their own, in one go', early === 'base' && medic === 'base' && broke === 'base' && base.kind === 'station' && base.load > HAUL.first - 12 && base.hp === CAR.station.hp && p[2].car < 0 && sim.cars.station(0) === base, [early, medic, broke, base.kind, base.load].join());
    const from = [base.x, base.z]; put(truck, at[0] + 1, at[1]); run(1);
    check('it stays where it is', base.x === from[0] && base.z === from[1] && sim.cars.gap(base, truck.x, truck.z) > 0);
    // Handing out: magazines from what is in store, and nothing at a point.
    put(p[0], at[0] - 3, at[1]); p[0].ammo[p[0].kit.main].spare = 0; const had = base.load; run(1.6);
    check('it hands out from its store', p[0].ammo[p[0].kit.main].spare === spareOf(p[0].kit.main) && base.load < had, `${had} ${base.load}`);
    put(p[2], ...[0, 1, 2, 3].map((n) => [g.flags[2].x + n * 0.5, g.flags[2].z]).find(([x, z]) => !g.walk.over(x, z))); sim.s.posts[2].team = 0; sim.s.posts[2].own = 1; p[2].ammo[p[2].kit.main].spare = 0; run(4);
    check('a point alone hands out nothing', p[2].ammo[p[2].kit.main].spare === 0);
    // The truck: only a supporter drives and loads it.
    const home = sim.cars.stand(truck); put(truck, home.x, home.z); put(p[0], home.x, home.z + 1.6); put(p[1], home.x, home.z - 1.6);
    const seat = sim.cars.enter(p[0], truck) && p[0].seat; run(HAUL.secs + 0.2, hold(0)); const engineer = truck.load; sim.cars.leave(p[0]);
    sim.cars.enter(p[1], truck); run(HAUL.secs + 0.2, hold(1));
    check('only a supporter drives and loads a truck', seat === 1 && engineer === 0 && p[1].seat === 0 && truck.load === HAUL.load, [seat, engineer, p[1].seat, truck.load].join());
    put(truck, at[0] + 5, at[1]); base.load = 150; run(HAUL.secs + 0.2, hold(1));
    check('and brings things to the station until that is full', base.load === HAUL.most && truck.load === HAUL.load - 50, `${base.load} ${truck.load}`);
    sim.cars.hurt(truck, 9999, 8, 'cannon'); put(p[0], at[0] - 6, at[1]); run(CAR.truck.back + 0.5);
    check('a truck comes back empty', truck.hp === CAR.truck.hp && truck.load === 0);
    base.hp = 500; base.calm = 0; put(p[0], at[0] - 2.2, at[1]); p[0].hp = 100; run(1, hold(0)); const mended = base.hp;
    sim.s.posts[0].team = 1; run(1); const stays = base.hp > 0;
    sim.cars.hurt(base, 9999, 8, 'cannon'); run(90);
    check('an engineer mends the station, and a broken one never comes back', mended > 560 && stays && base.hp <= 0 && !sim.cars.station(0), mended);
  }
  {
    // From a tank at a house of five floors.
    const { sim, run, p } = quiet(), g = sim.ground, h = g.houses.find((o) => o.floors === 5), tank = sim.s.cars.find((c) => c.team === 0 && c.kind === 'tank'), x = h.x + h.w / 2, z = h.z + h.d + 9;
    Object.assign(tank, { x, z, yaw: 0, y: g.ground(x, z) }); enter(sim, 0, x, z + 3); sim.cars.enter(p[0], tank);
    let when = 0;
    run(60, (i) => { if (h.floors < 5 && !when) when = i / HZ; return { 0: { ...idle(), ...aim(sim.cars.muzzle(tank, 0), [h.x + 1 + ((Math.floor(i / 200) % 5) * (h.w - 2)) / 4, h.base + 1, h.z + h.d]), fire: i % 2 === 0 } }; });
    check('a tank alone brings a house down, but not at once', when > 10 && when < 60, `${when.toFixed(0)} s`);
  }
  {
    const play = (seed, secs) => { const sim = new Sim(seed, 32, 'middle'), bots = new Bots(sim, seed + 1); const t = performance.now(); for (let i = 0; i < secs * HZ; i++) sim.step(bots.think()); return { sim, ms: (performance.now() - t) / (secs * HZ) }; };
    const a = play(9, 60), b = play(9, 60), { s } = a.sim;
    check('the same seed gives the same match', JSON.stringify(a.sim.s) === JSON.stringify(b.sim.s));
    check('sixty-four fight for the points', s.people.length === 64 && s.people.filter((p) => p.kills).length > 20 && s.posts.filter((q) => q.team !== null).length >= 3 && new Set(s.people.slice(0, 32).map((p) => p.hero)).size === 32, `${s.people.reduce((n, p) => n + p.kills, 0)} went down`);
    check('a step stays far below a sixtieth of a second', a.ms < 4, `${a.ms.toFixed(2)} ms`);
    check('they use cars and houses', s.people.some((p) => p.car >= 0), `${s.people.filter((p) => p.car >= 0).length} in cars`);
    { const b = new Sim(1021, 8, 'short', 0, 36, true), minds = new Bots(b, 116), at = {}; let raids = 0;
      for (let n = 0; n < HZ * 300 && b.s.over === null; n++) { b.step(minds.think()); if (n % 60 || n < HZ * 40) continue; for (const q of b.s.people) { if (q.hp <= 0 || q.car >= 0) continue; const o = (at[q.kit.job] ??= [0, 0, 0]), h = b.ground.houseAt(q.x, q.z), m = minds.minds[q.id]; o[0]++; if (h && q.y > h.base + FLOOR * 0.9) o[1]++; if (b.flagAt(q) >= 0) o[2]++; if (q.kit.job === 'assault' && m.perch?.house && minds.loud[q.team].has(m.perch.house)) raids++; } }
      const up = (j) => at[j][1] / at[j][0], ring = (j) => at[j][2] / at[j][0]; check('snipers are upstairs most and leave the flag to the others, assaults are at it most and go up to whoever shoots from a window', up('sniper') > 0.35 && ring('sniper') < 0.12 && ring('assault') > ring('sniper') && raids > 0, `${JSON.stringify(at)} ${raids}`); check('the others go up into houses on their way, too', ['medic', 'support', 'engineer'].every((j) => up(j) > 0.15), ['medic', 'support', 'engineer'].map((j) => up(j).toFixed(2)).join()); }
    check('everybody stays on the map and out of walls', s.people.every((p) => (p.car >= 0 || (p.x > 0.2 && p.z > 0.2 && p.x < W - 0.2 && p.z < H - 0.2)) && (p.hp <= 0 || p.car >= 0 || p.y > a.sim.ground.ground(p.x, p.z) - 0.3)));
    const sim = new Sim(4, 8, 'short'), bots = new Bots(sim, 5);
    while (sim.s.over === null && sim.s.tick < HZ * 2400) sim.step(bots.think());
    const foot = new Sim(4, 8, 'short', 0, 36, false), minds = new Bots(foot, 5), odd = [];
    while (foot.s.over === null && foot.s.tick < HZ * 2400) { foot.step(minds.think()); for (const e of foot.events) if (e.t === 'kill' && ['topGun', 'cannon', 'autoGun', 'missile'].includes(e.gun)) odd.push(e.gun); }
    check('without vehicles there are only the bases and the trucks, and a match still comes to an end', foot.s.cars.every((c) => ['base', 'station', 'truck'].includes(c.kind)) && !odd.length && foot.s.over !== null, `${(foot.s.tick / HZ / 60).toFixed(1)} min`);
    check('a match comes to an end', sim.s.over !== null && sim.s.traffic[1 - sim.s.over] === 0 && TRAFFIC.short === sim.full, `${(sim.s.tick / HZ / 60).toFixed(1)} min`);
  }
}

// The pages before one comes in, in every language and on small screens: nothing scrolls, sticks out or lacks a letter.
if (!only || only === 'pages') {
  const { chromium } = createRequire(import.meta.url)('playwright'), here = new URL('../../dist/busyline/', import.meta.url), letters = new Set(readFileSync(new URL('../../shared/assets/fonts/menu.txt', import.meta.url), 'utf8'));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const FINGER = [[667, 325], [844, 340], [375, 547], [390, 664], [360, 560], [1024, 698]], MOUSE = [[1280, 760], [1366, 650], [900, 600]];
  await Promise.all((process.argv[3]?.split(',') ?? ['zh-CN', 'en', 'fr', 'de', 'pt']).map(async (lang) => {
    const own = new URL(`deploy-${lang}.html`, here), bad = [];
    writeFileSync(own, readFileSync(new URL('index.html', here), 'utf8').replace('<html lang="zh-CN"', `<html lang="${lang}"`));
    for (const touch of [true, false]) {
      const sizes = touch ? FINGER : MOUSE, view = ([width, height]) => ({ width, height });
      const context = await browser.newContext({ viewport: view(sizes[0]), hasTouch: touch, isMobile: touch }), page = await context.newPage();
      await page.addInitScript(() => { Element.prototype.requestFullscreen = undefined; });
      await page.goto(own.href); await page.waitForFunction(() => window.busyline?.view, null, { timeout: 25000 });
      await page.evaluate(() => { document.querySelector('#set-size button').click(); document.getElementById('start').click(); });
      await page.waitForSelector('#deploy:not([hidden])', { timeout: 30000 });
      for (const size of sizes) {
        await page.setViewportSize(view(size)); await page.waitForTimeout(150);
        for (let n = 0; n < 5; n++) {
          const found = await page.evaluate(async (n) => {
            const $ = (s) => [...document.querySelectorAll(s)], out = new Set(), next = () => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f)));
            const see = () => { for (const e of $('#deploy *')) {
              const r = e.getBoundingClientRect(); if (!r.width || e.closest('#where')) continue;
              if (r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.left < -1 || r.top < -1 || (e.matches('.mn-page,button,.tell,.mn-deck,.mn-top,h2') && (e.scrollHeight > e.clientHeight + 2 || e.scrollWidth > e.clientWidth + 2))) out.add(`${e.id || e.className || e.tagName}: ${e.textContent.trim().slice(0, 24)} ${e.scrollWidth - e.clientWidth},${e.scrollHeight - e.clientHeight}`);
            } const map = $('#where')[0].getBoundingClientRect(); if (map.width && map.width < 150) out.add(`map ${map.width}`);
              const [a, b, c] = ['#deploy h2', '#tally', '.mn-tabs'].map((s) => $(s.startsWith('#d') || s === '#tally' ? s : `#deploy ${s}`)[0].getBoundingClientRect()); if ((b.width && (a.right > b.left || b.right > c.left)) || (a.bottom > c.top + 2 && a.right > c.left)) out.add('the heading'); };
            if (n === 4) { document.getElementById('deploy-list').click(); await next(); await next(); see(); document.getElementById('deploy-list').click(); await next(); return [...out]; }
            $('#deploy-tabs button')[n].click();
            if (n === 0) { const T = $('#kit-job button')[3].textContent; $('#fell')[0].textContent = `${T} ${$('#kit-main button')[3].textContent} ${$('#about')[0].textContent.slice(0, 30)}`; $('#rescue')[0].hidden = false; $('#rescue')[0].textContent = $('#about')[0].textContent.slice(0, document.documentElement.lang === 'zh-CN' ? 28 : 68); see(); }
            const each = { 1: '#kit-job button', 2: '#kit-shelf button', 3: '#kit-pistol button,#kit-toss button,#kit-gear button' }[n];
            for (const b of each ? $(each) : []) { b.click(); see(); if (n === 2) for (const g of $('#kit-main button:not([hidden])')) { g.click(); see(); } }
            return [...out];
          }, n);
          bad.push(...found.map((f) => `${size.join('x')} page ${n} ${f}`));
          if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/deploy-${lang}-${size.join('x')}-${n}.png` });
        }
      }
      const lacks = await page.evaluate(() => [...document.querySelectorAll('#deploy h2,#deploy h3,#deploy-tabs button,#kit-job button,#enter')].map((e) => e.textContent).join('')); for (const c of lacks) if (c > '\u2e80' && !letters.has(c)) bad.push(`the letter ${c}`);
      await context.close();
    }
    check(`${lang}: every page before one comes in fits without scrolling`, !bad.length, [...new Set(bad)].slice(0, 14).join(' | '));
    rmSync(own);
  }));
  await browser.close();
}

if (only !== 'rules' && only !== 'pages') {
  const { chromium } = await (async () => { try { return createRequire(import.meta.url)('playwright'); } catch { return import('/opt/node22/lib/node_modules/playwright/index.mjs'); } })();
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const errors = [], asked = [];
  if (only !== 'phone') {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => { if (/^https?:/.test(r.url())) asked.push(r.url()); });
  await page.goto(new URL('../../dist/busyline/index.html', import.meta.url).href);
  await page.waitForFunction(() => window.busyline?.view, null, { timeout: 25000 });
  const get = (f, a) => page.evaluate(f, a), until = (f) => page.waitForFunction(f, null, { timeout: 20000 });
  // Vehicles are there unless one says otherwise, and that is remembered.
  const shown = () => get(() => ({ on: document.querySelector('#set-vehicles [aria-pressed=true]').dataset.value, list: document.getElementById('garage').children.length, said: /~/.test(document.getElementById('start').textContent), cars: /飞机|直升/.test(document.getElementById('about').textContent + (busyline.guide.open(), busyline.guide.front.textContent)), closed: busyline.guide.close() }));
  const had = await shown();
  await pick(page, '#set-vehicles [data-value=false]'); const none = await shown();
  await page.reload(); await page.waitForFunction(() => window.busyline?.view, null, { timeout: 25000 });
  const again = await shown(); await get(() => window.busyline.begin('eyes', 5));
  check('one can choose a match without vehicles', had.on === 'true' && had.list === 8 && had.cars && [none, again].every((s) => s.on === 'false' && s.list === 2 && !s.cars && !s.said) && !had.said && await get(() => window.busyline.sim.s.cars.every((c) => c.kind === 'base' || c.kind === 'truck')), JSON.stringify([had, none, again]));
  await page.reload(); await page.waitForFunction(() => window.busyline?.view, null, { timeout: 25000 });
  await pick(page, '#set-vehicles [data-value=true]');
  await pick(page, '#set-view [data-value=eyes]'); await page.click('#start');
  await until(() => !document.getElementById('enter').disabled);
  // Four pages: of the place, the class, the gun and the rest. Keys do all of it: Q and E turn, arrows choose, numbers too.
  const on = () => get(() => ({ page: document.querySelector('[data-deploy]:not([hidden])')?.dataset.deploy, job: document.querySelector('#kit-job [aria-pressed=true]').textContent, main: document.querySelector('#kit-main [aria-pressed=true]').textContent, guns: document.querySelectorAll('#kit-main button:not([hidden])').length, pistol: [...document.querySelectorAll('#kit-pistol button')].findIndex((b) => b.ariaPressed === 'true') }));
  const o1 = await on(); await page.keyboard.press('Digit2'); const o2 = await on(); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); const o3 = await on();
  check('a match begins with the page of classes, a number and the arrows choose one', o1.page === 'job' && o2.job === '医疗兵' && o3.job === '工程兵' && o3.main !== o1.main, JSON.stringify([o1, o2, o3]));
  await page.keyboard.press('KeyE'); const o4 = await on(); await page.keyboard.press('ArrowRight'); const o5 = await on();
  check('E turns to the guns, of the kind the class is best with, and the arrows choose there', o4.page === 'main' && o4.guns >= 4 && /★/.test(await page.textContent('#about-main')) && o5.main !== o4.main && /★/.test(await page.textContent('#kit-shelf [aria-pressed=true]')), JSON.stringify([o4, o5]));
  await page.keyboard.press('KeyE'); await page.keyboard.press('Digit6'); const o6 = await on(); await page.keyboard.press('KeyE'); const o7 = await on(); await page.keyboard.press('KeyQ'); const o8 = await on();
  check('then the rest and around to the places, and Q turns back', o6.page === 'gear' && o6.pistol === 5 && o7.page === 'spawn' && o8.page === 'gear', JSON.stringify([o6, o7, o8]));
  check('the keys that turn and begin are written there', await get(() => ['deploy-prev', 'deploy-next', 'deploy-list', 'deploy-flip', 'enter'].map((i) => document.getElementById(i).dataset.mnHint).join()) === 'Q,E,,,空格');
  const tab = (n) => page.click(`#deploy-tabs button:nth-child(${n})`);
  await tab(2); await page.click('#kit-job button:nth-child(4)'); await tab(3); await page.click('#kit-shelf button:nth-child(2)'); await page.locator('#kit-main button:visible').filter({ hasText: '刷新冲锋枪' }).click(); await page.click('#kit-now button:nth-child(3)'); await page.click('#kit-toss button:nth-child(4)'); await tab(1);
  await page.waitForSelector('#deploy', { state: 'visible' }); await page.click('#deploy-list'); const listed = await page.waitForSelector('#ranks table', { timeout: 5000 }).then(() => true, () => false); if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/deploy-list.png` });
  check('while choosing one can read the ranking', listed && await page.isHidden('#where')); await page.click('#deploy-list'); await page.waitForTimeout(200); check('and go back to the map', await page.isVisible('#where') && await page.isHidden('#ranks'));
  await page.keyboard.down('Tab'); await page.waitForTimeout(250); const tabbed = await page.isVisible('#ranks'); await page.keyboard.up('Tab'); await page.waitForTimeout(250); check('Tab shows it as long as it is down', tabbed && await page.isHidden('#ranks'));
  check('the panel to choose from is there', await page.isVisible('#deploy') && await page.locator('.kit button').count() === 51 && await page.locator('#kit-job button').count() === 5, await page.locator('.kit button').count());
  // The page of controls, before the fight: every key is on it, and the round waits.
  const sheet = () => get(() => { const g = document.querySelector('[data-guide]'); return { open: !g.hidden, text: g.textContent, state: busyline.state, tick: busyline.sim.s.tick, rows: Object.fromEntries([...g.querySelectorAll('[data-ask]')].map((b) => [b.dataset.ask, b.textContent])) }; });
  await page.keyboard.press('KeyO'); const g0 = await sheet(); await page.waitForTimeout(300); const g1 = await sheet();
  check('O shows what every key does, and the round waits', g0.open && g0.state === 'paused' && g0.tick === g1.tick && ['W', 'A', 'S', 'D', 'Shift', '左键', '右键', 'E', '空格', 'C', '1', '5', 'F', 'R', 'N', 'V', 'Tab', 'K', 'M', 'P'].every((k) => Object.values(g0.rows).includes(k)), JSON.stringify([g0.state, g0.rows]));
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/guide.png` });
  await page.keyboard.press('KeyO'); const g2 = await sheet(); check('O closes it again, and one is where one was', !g2.open && g2.state === 'play' && await page.isVisible('#deploy'), JSON.stringify(g2.state));
  await page.keyboard.press('Space');
  await until(() => window.busyline.sim.s.people[0].hp > 0);
  check('one comes in with what was chosen', await get(() => { const { kit } = window.busyline.sim.s.people[0]; return kit.main === 'refresher' && kit.toss === 'pinMine'; }) && !await page.isVisible('#deploy'));
  const x = await get(() => window.busyline.sim.s.people[0].x);
  await page.keyboard.down('KeyW'); await page.waitForTimeout(1500); await page.keyboard.up('KeyW');
  check('W walks ahead', await get(() => window.busyline.sim.s.people[0].x) > x + 0.5);
  await page.mouse.move(480, 270); await page.mouse.down(); await page.waitForTimeout(700); await page.mouse.up();
  check('the mouse shoots', await get(() => { const p = window.busyline.sim.s.people[0]; return p.ammo.refresher.mag < 32; }));
  // Down, helped up, and the key of the own job.
  await get(() => { const { sim, bots } = window.busyline, [p, q] = sim.s.people; bots.think = () => ({}); if (q.car >= 0) sim.cars.leave(q); q.hp = q.back = 0; sim.step({ 1: { mx: 0, mz: 0, yaw: 0, pitch: 0, back: { at: -1, kit: { ...p.kit, job: 'medic' } } } }); Object.assign(q, { x: p.x + 1, z: p.z, y: p.y }); p.safe = 0; sim.hurt(p, 999, -1, 'errorNade', false); });
  await until(() => !document.getElementById('rescue').hidden && /\d+ 秒.*医疗兵/.test(document.getElementById('rescue').textContent));
  await get(() => { window.busyline.bots.think = () => ({ 1: { mx: 0, mz: 0, yaw: 0, pitch: 0, item: true } }); });
  check('it says who is at it', await until(() => /正在救你/.test(document.getElementById('rescue').textContent)).then(() => true, () => false));
  check('a medic gets the player up, and the panel goes away', await until(() => window.busyline.sim.s.people[0].hp > 0 && document.getElementById('deploy').hidden).then(() => true, () => false) && /救起来了/.test(await page.textContent('#big')));
  // One key: a tap takes the pack, holding it drags whoever lies there.
  await get(() => { const { sim, bots } = window.busyline, [p, q] = sim.s.people; bots.think = () => ({}); p.safe = 0; sim.s.packs = []; for (const c of sim.s.cars) if (Math.hypot(c.x - p.x, c.z - p.z) < 8) c.z += c.z > 60 ? -20 : 20; if (q.car >= 0) sim.cars.leave(q); Object.assign(q, { x: p.x + 0.9, z: p.z, y: p.y, safe: 0 }); q.kit = { ...q.kit, job: 'medic', main: 'spread' }; q.ammo = { ...q.ammo, spread: { mag: 1, spare: 2 } }; sim.hurt(q, 999, -1, 'errorNade', false); });
  check('it says what one can take, and whom one can drag', await until(() => /捡起装备包.*医疗兵.*拖走/.test(document.getElementById('tip').textContent)).then(() => true, () => false), await page.textContent('#tip'));
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/pack.png` });
  await page.keyboard.down('KeyE'); const towed = await until(() => window.busyline.sim.s.people[0].tow === 1 && /松开/.test(document.getElementById('tip').textContent)).then(() => true, () => false); await page.waitForTimeout(300);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/tow.png` });
  await page.keyboard.up('KeyE'); check('holding E drags, letting go stops it', towed && await until(() => window.busyline.sim.s.people[0].tow < 0).then(() => true, () => false) && await get(() => window.busyline.sim.s.packs.filter((o) => o.by === 1).length === 1));
  await page.keyboard.press('KeyE'); check('a tap takes the pack', await until(() => window.busyline.sim.s.people[0].kit.main === 'spread' && !window.busyline.sim.s.packs.some((o) => o.by === 1) && /换成了医疗兵/.test(document.getElementById('big').textContent)).then(() => true, () => false));
  // What one gets for a kill stands under the cross, and the table goes by it.
  await get(() => { const { sim, bots } = window.busyline, foes = sim.s.people.filter((o) => o.team && o.car < 0).slice(0, 2); foes.forEach((o) => Object.assign(o, { hp: 10, back: 0, safe: 0, armor: 0 })); let once = true; const f = sim.step; sim.step = function (all) { f.call(this, all); if (once) { once = false; foes.forEach((o, n) => this.hurt(o, 99, 0, 'patcher', n === 1)); } }; });
  check('a kill shows under the cross, a shot to the head with a skull', await until(() => !document.getElementById('gains').hidden && document.querySelectorAll('#gain canvas').length === 2 && /爆头.*\+225/.test(document.getElementById('gained').textContent)).then(() => true, () => false), await page.textContent('#gained'));
  await get(() => { const { sim } = window.busyline, o = sim.s.people.find((q) => q.team && q.hp > 0 && q.car < 0), f = sim.step; Object.assign(o, { hp: 100, safe: 0, armor: 0, back: 0 }); let once = true; sim.step = function (all) { f.call(this, all); if (once) { once = false; this.hurt(o, 60, 0, 'patcher', false); this.hurt(o, 99, 9, 'patcher', false); } }; });
  check('an assist shows there, too', await until(() => /助攻 .*\+/.test(document.getElementById('gained').textContent)).then(() => true, () => false), await page.textContent('#gained'));
  const low = await get(() => { const a = document.getElementById('gains').getBoundingClientRect(); return [a.top - innerHeight / 2, a.height, a.width]; }); check('and keeps out of the way', low[0] > 20 && low[1] < 50 && low[2] < 260, low.join(' '));
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/gains.png` });
  await page.keyboard.down('Tab'); await page.waitForTimeout(300); if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/table.png` });
  check('the table goes by points', await get(() => { const all = [...document.querySelectorAll('#score tr')].slice(1).map((r) => +r.children[1].textContent); return all.length > 2 && all[0] >= 225 && all.every((n, i) => !i || n <= all[i - 1]); })); await page.keyboard.up('Tab');
  // Shadows of the whole map cost more than a picture, so a wall that loses a piece must not draw them anew each time.
  const redrawn = await get(async () => { const { sim, view } = window.busyline, h = sim.ground.houses.findIndex((q) => q.floors > 1), map = view.stage.painter.gl.shadowMap, r = view.stage.render; let n = 0, k = 0; view.stage.render = function () { k++; if (map.needsUpdate) n++; return r.call(this); }; for (let i = 0; i < 8; i++) { sim.ground.dirty.add(h); await new Promise((f) => setTimeout(f, 150)); } view.stage.render = r; return [n, k, sim.ground.dirty.has(h)]; });
  check('pieces out of a wall do not draw all shadows again', redrawn[0] <= 1 && redrawn[1] > 5 && !redrawn[2], redrawn.join(' '));
  // Down and dragged, one reads by whom.
  await get(() => { const { sim, bots } = window.busyline, [p, q] = sim.s.people; q.hp = 100; q.down = 0; p.safe = 0; sim.hurt(p, 999, -1, 'errorNade', false); bots.think = () => ({ 1: { mx: 0, mz: 0, yaw: 0, pitch: 0, use: true } }); });
  check('dragged, one reads by whom', await until(() => /正在把你拖走/.test(document.getElementById('rescue').textContent)).then(() => true, () => false));
  await get(() => { const { sim, bots } = window.busyline, [p, q] = sim.s.people; bots.think = () => ({}); q.kit = { ...q.kit, job: 'medic' }; q.item = 3; q.cool = 0; bots.think = () => ({ 1: { mx: 0, mz: 0, yaw: 0, pitch: 0, item: true } }); });
  await until(() => window.busyline.sim.s.people[0].hp > 0 && document.getElementById('deploy').hidden);
  await get(() => { const { sim, bots } = window.busyline, [p, q] = sim.s.people; bots.think = () => ({}); Object.assign(p, { hp: 100, build: 0, cool: 0, item: 2, reload: 0 }); p.kit = { ...p.kit, job: 'medic' }; if (q.car >= 0) sim.cars.leave(q); for (const o of [...sim.s.people, ...sim.s.cars]) if (o !== p && o !== q && Math.hypot(o.x - p.x, o.z - p.z) < 10) o.z += o.z > 60 ? -30 : 30; Object.assign(q, { hp: 100, down: 0, safe: 0, x: p.x + 1, z: p.z, y: p.y }); sim.hurt(q, 999, -1, 'errorNade', false); });
  check('a medic reads which key to hold', await until(() => /按住 \[?F\]? 救起/.test(document.getElementById('tip').textContent)).then(() => true, () => false), await page.textContent('#tip'));
  await page.keyboard.press('KeyF'); await page.waitForTimeout(300); const only = await get(() => window.busyline.sim.s.people[1].hp);
  await page.keyboard.down('KeyF'); const saves = await until(() => /正在救.*松开就中断/.test(document.getElementById('tip').textContent) && !document.getElementById('work').hidden).then(() => true, () => false);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/revive.png` });
  check('holding F gets somebody up, a tap does not', await until(() => window.busyline.sim.s.people[1].hp > 0).then(() => true, () => false) && only === 0 && saves, `${only} ${saves}`); await page.keyboard.up('KeyF');
  await get(() => { const { sim } = window.busyline, [p] = sim.s.people; window.busyline.bots.think = () => ({}); p.kit = { ...p.kit, job: 'support' }; p.item = 1; p.cool = 0; });
  await page.keyboard.press('KeyF');
  check('F puts a box down', await until(() => window.busyline.sim.s.boxes.some((b) => b.by === 0) && /弹药箱/.test(document.getElementById('belt').textContent)).then(() => true, () => false), JSON.stringify(await get(() => { const { sim } = window.busyline, [p] = sim.s.people; return [sim.s.boxes.map((b) => b.by), p.item, p.car, p.hp, p.cool, p.kit.job, document.getElementById('belt').textContent]; })));
  // A tap that comes and goes between two pictures still counts.
  const quick = await get(async () => {
    const { sim } = window.busyline, [p] = sim.s.people, frame = () => new Promise((f) => requestAnimationFrame(() => setTimeout(f))), key = (code) => { for (const t of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(t, { code, bubbles: true })); };
    const seen = async (go, done) => { go(); for (let i = 0; i < 40; i++) { await frame(); if (done()) return true; } return false; };
    p.kit.job = 'support'; p.item = 1; p.hand = p.kit.main; p.reload = 0; p.cd = 0; const a = p.ammo[p.hand]; a.mag = 5; a.spare = 60; sim.s.boxes = [];
    const box = await seen(() => key('KeyF'), () => sim.s.boxes.some((b) => b.by === 0)), load = await seen(() => key('KeyR'), () => p.reload > 0);
    p.reload = 0; p.cd = 0; p.load = 0; a.mag = 5; const had = a.mag, shot = await seen(() => { for (const t of ['mousedown', 'mouseup']) document.querySelector('canvas').dispatchEvent(new MouseEvent(t, { button: 0, bubbles: true })); }, () => a.mag < had);
    return { box, load, shot };
  });
  check('a tap between two pictures is not lost', quick.box && quick.load && quick.shot, JSON.stringify(quick));
  // Without a station the map shows nobody of the others, unless a sniper found them.
  await get(() => { const { sim } = window.busyline, [p] = sim.s.people, o = sim.s.people[sim.size], b = sim.s.cars.find((c) => c.team === 0 && (c.kind === 'base' || c.kind === 'station')) /* the others may have built it already */, g = sim.ground, f = g.flags[0]; for (const c of sim.s.cars) for (const id of c.seats) if (id >= 0) sim.cars.leave(sim.s.people[id]); window.had = { ...p, kit: { ...p.kit } }; sim.s.posts[0].team = 0; sim.s.posts[0].own = 1;
    let at; for (let r = 7; r < 11 && !at; r += 0.5) for (let a = 0; a < 6.3 && !at; a += 0.2) { const x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r; let ok = !g.wet(x, z); for (let u = -4; u <= 7; u++) for (let v = -3; v <= 3; v++) if (g.walk.over(x + u, z + v)) ok = false; if (ok) at = [x, z]; }
    Object.assign(b, { kind: 'base', hp: 1200, x: at[0], z: at[1], y: g.ground(...at), vx: 0, vz: 0, pace: 0 }); Object.assign(p, { x: at[0], z: at[1] + 1.9, y: g.ground(at[0], at[1] + 1.9), safe: 99 }); p.kit.job = 'engineer';
    Object.assign(o, { hp: 100, back: 0, x: at[0] + 1.5, z: at[1] + 2.4, y: g.ground(at[0] + 1.5, at[1] + 2.4), car: -1 }); Object.assign(sim.s.people[1], { hp: 100, car: -1, x: at[0] - 2.5, z: at[1] + 1.9, y: g.ground(at[0] - 2.5, at[1] + 1.9) }); for (const c of sim.s.cars) if (c !== b && Math.hypot(c.x - at[0], c.z - at[1]) < 14) c.x += at[0] > 60 ? -40 : 40; window.busyline.bots.think = () => ({ 1: { mx: 0, mz: 0, yaw: Math.PI / 2, pitch: 0 }, [o.id]: { mx: 0, mz: 0, yaw: 0, pitch: 0 } }); });
  await page.waitForTimeout(700);
  const blind = await get(() => window.busyline.spots.length);
  // Another message can take its place soon after, so all of them are kept.
  await get(() => { const e = document.getElementById('big'); window.said = []; new MutationObserver(() => window.said.push(e.textContent)).observe(e, { childList: true, characterData: true, subtree: true }); });
  await page.keyboard.down('KeyE');
  check('holding E turns the base into a station, with a word on it', await until(() => window.busyline.sim.cars.station(0) && /通信基站还有/.test(document.getElementById('tip').textContent)).then(() => true, () => false) && await get(() => window.said.some((t) => /基站建好了/.test(t))), JSON.stringify(await get(() => [window.said, document.getElementById('tip').textContent, !!window.busyline.sim.cars.station(0)])));
  await page.keyboard.up('KeyE');
  check('only then the map shows others', await until(() => window.busyline.spots.includes(window.busyline.sim.size)).then(() => true, () => false) && blind === 0, await get((n) => { const { sim, spots } = window.busyline, [p, q] = sim.s.people, o = sim.s.people[sim.size]; return JSON.stringify([n, spots, sim.size, window.busyline.state, sim.s.over, [o.x, o.z, o.y, o.hp, o.car], [q.x, q.z, q.y, q.hp, q.car, q.yaw], sim.ground.clear(q.x, sim.eye(q), q.z, o.x, o.y + 1, o.z)]); }, blind));
  await get(() => { const { sim } = window.busyline, [p] = sim.s.people; const { cars } = sim, go = cars.step.bind(cars); cars.step = (i) => { cars.step = go; cars.hurt(cars.station(0), 1e5, -1, 'cannon'); go(i); Object.assign(p, window.had, { hp: 100, safe: 0, down: 0 }); }; sim.s.people[sim.size].hp = 0; window.busyline.bots.think = () => ({}); });
  check('and no longer once it is gone', await until(() => !window.busyline.spots.length && /基站被毁了/.test(document.getElementById('big').textContent)).then(() => true, () => false));
  // Into a car with one key, away with it, to another seat, and out.
  await get(() => { const { sim } = window.busyline, [p] = sim.s.people, c = sim.s.cars.find((o) => o.team === 0 && o.kind === 'jeep'); window.busyline.bots.think = () => ({}); for (const id of c.seats) if (id >= 0) sim.cars.leave(sim.s.people[id]); Object.assign(c, { x: 5, z: 97.5, y: sim.ground.ground(5, 97.5), yaw: Math.PI / 2, pace: 0, vx: 0, vz: 0 }); Object.assign(p, { x: 5, z: 99.2, y: sim.ground.ground(5, 99.2), hp: 100 }); window.ours = c.id; });
  await until(() => /上书签吉普/.test(document.getElementById('tip').textContent));
  await page.keyboard.press('KeyE');
  check('E gets into a car', await until(() => window.busyline.sim.s.people[0].car === window.ours && !document.getElementById('car').hidden).then(() => true, () => false));
  await page.keyboard.down('KeyW'); await page.waitForTimeout(1500); await page.keyboard.up('KeyW');
  check('W drives it', await get(() => window.busyline.sim.s.cars[window.ours].x) > 7);
  await page.keyboard.press('Digit2');
  check('a number changes the seat', await until(() => window.busyline.sim.s.people[0].seat === 1).then(() => true, () => false));
  await page.mouse.down(); await page.waitForTimeout(700); await page.mouse.up();
  check('the gun on it shoots', await get(() => window.busyline.sim.s.cars[window.ours].mounts[1].guns[0].mag) < 60);
  await page.keyboard.press('KeyE');
  check('and E gets out', await until(() => window.busyline.sim.s.people[0].car < 0).then(() => true, () => false));
  await get(() => { delete window.busyline.bots.think; });
  const cost = {};
  for (const look of ['eyes', 'above']) {
    if (look === 'above') await page.keyboard.press('KeyV');
    // Into the middle of it.
    await get(() => { const g = window.busyline; for (let i = 0; i < 900; i++) { const all = g.bots.think([0]); g.sim.step(all); g.view.tell(g.sim.events, g.sim, 0); } });
    await page.waitForTimeout(500);
    cost[look] = await get(() => window.busyline.view.stage.cost.calls);
  }
  check('few pictures for the graphics card, in both views', cost.eyes > 5 && cost.above > 5 && cost.eyes < 140 && cost.above < 80, JSON.stringify(cost));
  check('V changes the view', await get(() => window.busyline.look) === 'above');
  check('there is room for every animal in both teams', await get(() => {
    const { sim, view } = window.busyline, was = sim.s.people.map((p) => p.hero);
    try { for (const k of [0, 32]) { sim.s.people.forEach((p, i) => { p.hero = (i % sim.size + k) % 36; }); view.cast(sim); } return view.strips.size === 72; } catch (e) { return String(e); }
    finally { sim.s.people.forEach((p, i) => { p.hero = was[i]; }); }
  }) === true);
  await page.keyboard.press('Escape');
  check('Escape stops the game', await page.isVisible('#paused') && await get(() => window.busyline.state) === 'paused');
  // Another key for reloading, from the pause page: at work at once, in the hints, and still there after a reload.
  check('the pause page has a button for the controls, and no key on it', await get(() => document.querySelector('#paused [data-opens=guide]').dataset.mnHint ?? 'none') === 'none');
  await controls(page);
  await page.click('[data-ask=reload]'); await page.keyboard.press('Escape'); check('Escape keeps the key', (await sheet()).open && (await sheet()).rows.reload === 'R');
  await page.click('[data-ask=reload]'); await page.keyboard.press('KeyG'); await page.click('[data-ask=use]'); await page.keyboard.press('KeyT'); await page.click('[data-ask=item]'); await page.keyboard.press('KeyE');
  const g3 = await sheet(); check('a click and a key change it', g3.rows.reload === 'G' && g3.rows.use === 'T' && g3.rows.item === 'E' && g3.state === 'paused', JSON.stringify(g3.rows));
  await page.keyboard.press('Escape'); check('Escape goes back to the pause page and no further', !(await sheet()).open && await page.isVisible('#paused'));
  await page.click('#resume');
  await get(() => { const { sim } = busyline, p = sim.s.people[0]; if (p.hp <= 0) return; window.stepped = sim.step; window.seen = {}; sim.step = function (all) { for (const k of ['use', 'item', 'reload']) if (all[0]?.[k]) window.seen[k] = true; this.s.people[0].hp &&= 100; return window.stepped.call(this, { 0: all[0] }); }; });
  if (await get(() => busyline.sim.s.people[0].hp > 0)) {
    await page.waitForTimeout(400); const belt = await get(() => [busyline.sim.s.people[0].car, document.querySelector('#belt .own b')?.textContent]); check('the belt names the new key', belt[0] >= 0 || belt[1] === 'E', belt.join());
    for (const k of ['KeyG', 'KeyT']) { await page.keyboard.down(k); await page.waitForTimeout(250); await page.keyboard.up(k); }
    await page.keyboard.down('KeyR'); await page.keyboard.down('KeyF'); await page.waitForTimeout(250); await page.keyboard.up('KeyR'); await page.keyboard.up('KeyF');
    const did = await get(() => window.seen); check('the new keys work and the old ones do nothing', did.reload && did.use && !did.item, JSON.stringify(did));
  }
  await get(() => { busyline.sim.step = window.stepped; });
  check('and they are kept', await get(() => JSON.parse(localStorage.getItem('busyline-keys'))?.reload?.keys[0]) === 'KeyG');
  await page.keyboard.press('KeyO'); await page.click('[data-guide-foot] button:first-child'); check('one button brings all of them back', (await sheet()).rows.reload === 'R' && (await sheet()).rows.item === 'F'); await page.keyboard.press('KeyO');
  await page.keyboard.press('Escape');
  await page.click('#resume');
  await get(() => { const p = window.busyline.sim.s.people[0]; if (p.hp > 0) window.busyline.sim.quit(0); });
  await until(() => !document.getElementById('deploy').hidden);
  check('whoever wants other things chooses again', await page.isVisible('#kit-job') && /秒后|上场/.test(await page.textContent('#enter')));
  await get(() => { window.busyline.sim.s.traffic[1] = 0.001; window.busyline.sim.s.posts.forEach((q) => { q.team = 0; q.own = 1; }); });
  await until(() => !document.getElementById('done').hidden);
  { const r = await page.evaluate(() => JSON.parse(localStorage.getItem('scores'))?.rounds.at(-1)); check('the round is on the scoreboard', r?.g === 'busyline' && ['won', 'lost', 'draw', 'done'].includes(r.r), JSON.stringify(r)); }
  check('the end says who won', await page.textContent('#done h2') === '你们赢了' && await page.locator('#table td.me').count() === 1);
  await page.close();
  }
  if (only !== 'desk') {

  // The same with two thumbs, on a phone lying on its side and then upright.
  const phone = await (await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })).newPage();
  phone.on('pageerror', (e) => errors.push(e.message));
  await phone.addInitScript(() => { Element.prototype.requestFullscreen = undefined; }); // a full screen cannot be given another size
  await phone.goto(new URL('../../dist/busyline/index.html', import.meta.url).href);
  await phone.waitForFunction(() => window.busyline?.view, null, { timeout: 25000 });
  const ask = (f, a) => phone.evaluate(f, a), wait = (f) => phone.waitForFunction(f, null, { timeout: 20000 }).then(() => true, () => false), my = () => ask(() => { const p = window.busyline.sim.s.people[0]; return { ...p, mag: p.ammo[p.hand]?.mag }; });
  const cdp = await phone.context().newCDPSession(phone), down = new Map();
  const send = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...down].map(([id, [x, y]]) => ({ id, x, y })) });
  const put = async (id, x, y) => { const was = down.has(id); down.set(id, [x, y]); await send(was ? 'touchMove' : 'touchStart'); }, lift = async (id) => { down.delete(id); await send('touchEnd'); };
  const spot = async (b) => { const r = await phone.locator(`[data-b=${b}]`).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const tap = async (b) => { await put(9, ...await spot(b)); await lift(9); await phone.waitForTimeout(150); };
  // The page of controls for fingers: a button leads there, it speaks of thumbs and round buttons and of no key.
  const told = () => ask(() => { const g = document.querySelector('[data-guide]'); return { open: !g.hidden, text: g.innerText, asks: g.querySelectorAll('[data-ask]').length, wide: g.scrollWidth <= g.clientWidth }; });
  await controls(phone); const said = await told(); if (process.env.SHOTS) await phone.screenshot({ path: `${process.env.SHOTS}/phone-guide.png` });
  check('a phone explains thumbs and buttons, and no key', said.open && said.wide && !said.asks && /左手/.test(said.text) && /蹲/.test(said.text) && /暂停/.test(said.text) && !/Shift|空格|WASD|Tab|Esc/.test(said.text), said.text);
  await phone.tap('[data-guide-foot] button:last-child'); check('and a button leads back', !(await told()).open && await phone.isVisible('#start'));
  await pick(phone, '#set-view [data-value=eyes]'); await phone.tap('#start'); await phone.waitForTimeout(100);
  check('a phone starts with half the people and says nothing of keys', await ask(() => window.busyline.sim.s.people.length) === 32 && !/右键|空格/.test(await phone.innerText('#deploy')) && await phone.locator('#deploy [data-mn-hint]').count() === 0);
  await phone.tap('#deploy-tabs button:nth-child(3)'); await phone.tap('#kit-shelf button:nth-child(5)'); await phone.locator('#kit-main button:visible').first().tap();
  check('a finger turns the pages and takes a gun of another kind', await ask(() => !document.querySelector('[data-deploy=main]').hidden && document.querySelector('#kit-main [aria-pressed=true]:not([hidden])') !== null)); await phone.tap('#kit-shelf button:nth-child(1)'); await phone.locator('#kit-main button:visible').nth(1).tap(); await phone.tap('#deploy-tabs button:nth-child(1)');
  await wait(() => !document.getElementById('enter').disabled); await phone.tap('#enter');
  await wait(() => window.busyline.sim.s.people[0].hp > 0 && document.body.classList.contains('fighting'));
  await ask(() => { const g = window.busyline; g.bots.think = () => ({}); });
  const places = () => {
      const all = [...document.querySelectorAll('#pad [data-b], #stick, #radar, #top, #life, #ammo, #car')].map((e) => [e.dataset.b ?? e.id, e.getBoundingClientRect()]).filter(([, r]) => r.width), out = [];
      all.forEach(([n, r], i) => {
        if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) out.push(`${n} outside`);
        if (document.querySelector(`[data-b=${n}]`) && Math.min(r.width, r.height) < 42) out.push(`${n} small`);
        const round = (q) => Math.abs(q.width - q.height) < 1 && q.width > 45;
        for (const [m, q] of all.slice(i + 1)) if (round(r) && round(q) ? Math.hypot(r.left + r.width / 2 - q.left - q.width / 2, r.top + r.height / 2 - q.top - q.height / 2) < (r.width + q.width) / 2 : r.left < q.right && q.left < r.right && r.top < q.bottom && q.top < r.bottom) out.push(`${n}+${m}`);
      });
      return out.filter((o) => !/^(top\+score|score\+top)$/.test(o)); // the button for the ranking is the score itself
  };
  for (const [w, h] of [[844, 390], [667, 375], [390, 844], [360, 640]]) {
    await phone.setViewportSize({ width: w, height: h }); await phone.waitForTimeout(150);
    const bad = await ask(places);
    await put(9, ...await spot('score')); await phone.waitForTimeout(250); const ranks = await ask(() => { const e = document.getElementById('score'), r = e.getBoundingClientRect(); return !e.hidden && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && e.scrollWidth <= e.clientWidth; }); if (process.env.SHOTS) await phone.screenshot({ path: `${process.env.SHOTS}/phone-table-${w}.png` }); await lift(9); await phone.waitForTimeout(150);
    check(`a finger on the score shows the ranking until it lets go, at ${w} by ${h}`, ranks && await phone.isHidden('#score'));
    check(`everything has its place at ${w} by ${h}`, !bad.length, bad.join(' '));
  }
  await phone.setViewportSize({ width: 844, height: 390 }); await phone.waitForTimeout(150);
  // From open ground, or it may stand right before a wall.
  await ask(() => { const { sim } = window.busyline, [p] = sim.s.people; Object.assign(p, { x: 3.5, z: 97.5, y: sim.ground.ground(3.5, 97.5), vx: 0, vz: 0 }); for (const o of [...sim.s.people, ...sim.s.cars]) if (o !== p && Math.hypot(o.x - 3.5, o.z - 97.5) < 12) o.z -= 40; });
  let a = await my();
  await put(1, 120, 260); await put(1, 120, 235); await phone.waitForTimeout(700); let c = await my();
  for (let i = 0; i < 20 && Math.hypot(c.x - a.x, c.z - a.z) <= 0.5; i++) { await phone.waitForTimeout(200); c = await my(); } // a busy machine draws few pictures
  check('the left thumb walks', Math.hypot(c.x - a.x, c.z - a.z) > 0.5 && !c.run, JSON.stringify([a, c].map((o) => [o.x, o.z, o.run])));
  await put(1, 120, 200); await phone.waitForTimeout(300); check('and runs when pushed all the way', (await my()).run);
  await put(2, 560, 200); await put(2, 640, 200); await phone.waitForTimeout(200); c = await my();
  check('the right thumb turns at the same time', c.yaw - a.yaw > 0.2, c.yaw - a.yaw);
  await lift(2); await lift(1);
  a = await my(); const [fx, fy] = await spot('fire'); await put(1, fx, fy); await phone.waitForTimeout(400); await put(1, fx - 60, fy); await phone.waitForTimeout(400); await lift(1); c = await my();
  check('the button shoots and turns too', c.mag < a.mag && c.yaw < a.yaw - 0.1, `${a.mag} ${c.mag}`);
  await phone.waitForTimeout(300); a = await my(); await phone.waitForTimeout(400); check('and stops when let go', (await my()).mag === a.mag);
  await ask(() => { const [p] = window.busyline.sim.s.people; p.kit = { ...p.kit, job: 'assault' }; p.item = 2; }); await tap('item'); check('a round button uses what the job has', await wait(() => window.busyline.sim.s.people[0].rush > 0));
  await tap('duck'); check('ducking stays on', await wait(() => window.busyline.sim.s.people[0].duck)); await tap('duck');
  await tap('slot2'); check('a tap changes the weapon', await wait(() => window.busyline.sim.s.people[0].hand === window.busyline.sim.s.people[0].kit.pistol));
  await tap('slot1'); await phone.waitForTimeout(900);
  const duel = (dx) => ask((dx) => { const g = window.busyline, [p] = g.sim.s.people, o = g.sim.s.people[g.sim.size]; for (const q of g.sim.s.people) { if (q.car >= 0) g.sim.cars.leave(q); if (q !== p && q !== o) q.hp = 0; } const w = g.sim.ground, open = (x, z) => { for (let d = -1; d <= 8; d++) if (Math.abs(w.ground(x + d, z) - w.ground(x, z)) > 0.15 || w.houseAt(x + d, z) || w.walk.over(x + d, z) > 0) return false; return w.clear(x, w.ground(x, z) + 1, z, x + 8, w.ground(x, z) + 1, z); };
    // Every match has another map: somewhere level with nothing in between.
    let x0 = 0, z0 = 0; for (let z = 5.5; z < 120 && !x0; z++) for (let x = 24.5; x < 90 && !x0; x++) if (open(x, z)) { x0 = x; z0 = z; }
    for (const c of g.sim.s.cars) if (Math.hypot(c.x - x0 - 4, c.z - z0) < 12) c.x = 170;
    const at = (d) => ({ x: x0 + d, z: z0, y: w.ground(x0 + d, z0) }); Object.assign(p, { ...at(0), vx: 0, vz: 0 }); Object.assign(o, { ...at(dx), hp: 100, armor: 0, safe: 0, vx: 0, vz: 0, duck: false }); g.face(Math.PI / 2, -0.05); }, dx);
  await duel(5); check('it shoots by itself at whom the cross is on', await wait(() => window.busyline.sim.s.people[window.busyline.sim.size].hp < 100));
  await tap('flip'); check('a button changes the view', await ask(() => window.busyline.look) === 'above');
  await duel(6); await put(2, 640, 200); await put(2, 684, 206);
  check('from above the right thumb points and shoots', await wait(() => window.busyline.sim.s.people[window.busyline.sim.size].hp < 100)); await lift(2);
  await tap('slot4'); await phone.waitForTimeout(900); a = await my();
  await put(2, 640, 200); await put(2, 680, 200); await phone.waitForTimeout(400); const kept = (await my()).bag; await lift(2);
  check('what is thrown leaves when the thumb does', kept === a.bag && await wait(() => window.busyline.sim.s.flying.length > 0));
  await tap('flip');
  await ask(() => { const { sim, bots } = window.busyline, [p, q] = sim.s.people; window.thinks = bots.think; bots.think = () => ({}); p.hp = 100; for (const o of sim.s.people) if (o.team && o.car < 0) o.x = 150; for (const c of sim.s.cars) if (Math.hypot(c.x - p.x, c.z - p.z) < 6) c.z += 12; if (q.car >= 0) sim.cars.leave(q); sim.s.packs = []; Object.assign(q, { hp: 100, down: 0, safe: 0, x: p.x + 0.9, z: p.z, y: p.y }); q.kit = { ...q.kit, job: 'medic', main: 'spread' }; q.ammo = { ...q.ammo, spread: { mag: 1, spare: 2 } }; sim.hurt(q, 999, -1, 'errorNade', false); });
  await phone.waitForTimeout(300); check('the button says that one can take a pack', await phone.textContent('#pad [data-b="use"]') === '捡包', await phone.textContent('#pad [data-b="use"]'));
  await ask(() => { const { sim } = window.busyline, o = sim.s.people.find((q) => q.team && q.car < 0), f = sim.step; Object.assign(o, { hp: 10, back: 0, safe: 0, armor: 0 }); let once = true; sim.step = function (all) { f.call(this, all); if (once) { once = false; this.hurt(o, 99, 0, 'patcher', true); } }; });
  check('what a kill gives shows under the cross on a phone, clear of the buttons', await wait(() => !document.getElementById('gains').hidden) && await ask(() => { const a = document.getElementById('gains').getBoundingClientRect(); return a.top > innerHeight / 2 + 10 && a.left > 0 && a.right < innerWidth && [...document.querySelectorAll('#pad [data-b]')].every((b) => { const r = b.getBoundingClientRect(); return !r.width || r.right < a.left || r.left > a.right || r.bottom < a.top || r.top > a.bottom; }); }));
  const [ux, uy] = await spot('use'); await put(4, ux, uy); check('held, it drags', await wait(() => window.busyline.sim.s.people[0].tow === 1)); if (process.env.SHOTS) await phone.screenshot({ path: `${process.env.SHOTS}/phone-tow.png` }); await phone.waitForTimeout(300); await lift(4);
  check('and lets go with the thumb', await wait(() => window.busyline.sim.s.people[0].tow < 0) && await ask(() => window.busyline.sim.s.packs.filter((q) => q.by === 1).length === 1), await ask(() => JSON.stringify([window.busyline.sim.s.packs.map((q) => [q.by, q.t]), window.busyline.sim.s.people[0].tow, window.busyline.sim.s.people[0].hp])));
  await tap('use'); check('tapped, it takes the pack', await wait(() => window.busyline.sim.s.people[0].kit.main === 'spread' && !window.busyline.sim.s.packs.some((q) => q.by === 1)));
  await ask(() => { const { sim } = window.busyline, [p, q] = sim.s.people; Object.assign(p, { hp: 100, build: 0, cool: 0, item: 2, reload: 0 }); p.kit = { ...p.kit, job: 'medic' }; if (q.car >= 0) sim.cars.leave(q); for (const o of [...sim.s.people, ...sim.s.cars]) if (o !== p && o !== q && Math.hypot(o.x - p.x, o.z - p.z) < 10) o.z += o.z > 60 ? -30 : 30; Object.assign(q, { hp: 100, down: 0, safe: 0, x: p.x + 1, z: p.z, y: p.y }); sim.hurt(q, 999, -1, 'errorNade', false); });
  const says = await wait(() => /按住“急救”/.test(document.getElementById('tip').textContent)), [ix, iy] = await spot('item'); if (process.env.SHOTS) await phone.screenshot({ path: `${process.env.SHOTS}/phone-revive.png` });
  await put(3, ix, iy); check('a medic holds the round button to get somebody up', await wait(() => window.busyline.sim.s.people[1].hp > 0) && says, await phone.textContent('#tip')); await lift(3);
  await ask(() => { window.busyline.bots.think = window.thinks; });
  await ask(() => { const { sim } = window.busyline, [p] = sim.s.people, c = sim.s.cars.find((o) => o.team === 0 && o.kind === 'heli'); for (const id of c.seats) if (id >= 0) sim.cars.leave(sim.s.people[id]); c.hp = 520; Object.assign(p, { x: c.x + 1.6, z: c.z, y: c.y, vx: 0, vz: 0 }); window.ours = c.id; });
  await phone.waitForTimeout(200); await tap('use');
  check('a button gets into a helicopter', await wait(() => window.busyline.sim.s.people[0].car === window.ours));
  const [jx, jy] = await spot('jump'); await put(3, jx, jy); await phone.waitForTimeout(1300); await lift(3);
  check('another one takes it up', await ask(() => window.busyline.sim.s.cars[window.ours].y - window.busyline.sim.ground.ground(...['x', 'z'].map((k) => window.busyline.sim.s.cars[window.ours][k]))) > 1.5);
  if (process.env.SHOTS) await phone.screenshot({ path: `${process.env.SHOTS}/phone-heli.png` });
  for (const [w, h] of [[844, 390], [390, 844], [667, 375]]) { await phone.setViewportSize({ width: w, height: h }); await phone.waitForTimeout(150); const bad = await ask(places); check(`and in it everything has its place at ${w} by ${h}`, !bad.length, bad.join(' ')); if (process.env.SHOTS) await phone.screenshot({ path: `${process.env.SHOTS}/phone-heli-${w}.png` }); }
  await phone.setViewportSize({ width: 844, height: 390 }); await phone.waitForTimeout(150);
  await tap('pause'); check('there is a button to stop', await phone.isVisible('#paused'));
  await controls(phone); const mid = (await told()).open; await phone.tap('[data-guide-foot] button:last-child'); check('and there too one can read about the buttons', mid && !(await told()).open && await phone.isVisible('#paused'));
  await phone.tap('#quit-life'); check('and one to choose other weapons', await wait(() => !document.getElementById('deploy').hidden));
  // The other languages, as on the website.
  const { readFileSync } = await import('node:fs'), html = readFileSync(new URL('../../dist/busyline/index.html', import.meta.url), 'utf8');
  { // Inside of the lobby, with other keys to walk chosen there.
    const hall = await browser.newPage({ viewport: { width: 480, height: 300 } });
    hall.on('pageerror', (e) => errors.push(e.message));
    await hall.addInitScript(() => { window.lobbyTuned = { keys: { up: 'KeyI' } }; });
    await hall.route('**/hall.html', (r) => r.fulfill({ contentType: 'text/html', body: html.replace('lang="zh-CN"', 'lang="zh-CN" data-hall="lobby:"') }));
    await hall.goto(new URL('../../dist/busyline/hall.html', import.meta.url).href);
    await hall.waitForFunction(() => window.busyline?.view, null, { timeout: 25000 });
    await hall.keyboard.press('KeyO'); const up = await hall.textContent('[data-ask=up]'); check('the keys to walk with come from the lobby', up === 'I', up);
    await hall.close();
  }
  for (const lang of ['en', 'fr', 'de', 'pt-BR']) {
    const other = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    other.on('pageerror', (e) => errors.push(e.message));
    await other.route('**/other.html', (r) => r.fulfill({ contentType: 'text/html', body: html.replace('lang="zh-CN"', `lang="${lang}" data-hall="games.html"`) }));
    await other.goto(new URL('../../dist/busyline/other.html', import.meta.url).href);
    await other.waitForFunction(() => window.busyline?.view, null, { timeout: 25000 });
    const left = await other.evaluate(() => {
      busyline.guide.open(); window.guided = busyline.guide.front.textContent; busyline.guide.close();
      window.busyline.begin('eyes', 5); window.busyline.sim.s.traffic[1] = 0.001;
      return [...document.querySelectorAll('body *')].filter((e) => !['SCRIPT', 'STYLE'].includes(e.tagName)).flatMap((e) => [...e.childNodes].filter((n) => n.nodeType === 3 && /\p{Script=Han}|undefined/u.test(n.data)).map((n) => n.data)).concat([...document.querySelectorAll('[data-t]')].filter((e) => !e.textContent).map((e) => `${e.dataset.t} is empty`));
    });
    check(`nothing is left untranslated in ${lang}`, !left.length, left.slice(0, 8).join(' | '));
    const guided = await other.evaluate(() => window.guided); check('nor on the page of controls', { en: /Pick a key.*walk/, fr: /Choisissez.*marcher/, de: /Wähle.*gehen/, 'pt-BR': /Escolha.*andar/ }[lang].test(guided) && !/\p{Script=Han}|undefined|[{}~=]/u.test(guided), guided);
    const hall = await other.evaluate(() => [...document.querySelectorAll('a.hall')].map((a) => a.getAttribute('href') + a.hidden));
    check('and there is a way back to the list', hall.length === 3 && hall.every((h) => h === 'games.htmlfalse') && !await other.isVisible('#fps'), hall.join());
    await other.close();
  }
  }
  check('no errors and nothing asked from elsewhere', !errors.length && !asked.length, [...errors, ...asked].join(' | '));
  await browser.close();
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
