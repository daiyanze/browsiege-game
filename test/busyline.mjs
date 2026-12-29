// "占线": its rules, its computer's players, and the page in a real browser.
//   node test/busyline.mjs [rules|page]     (the page needs dist-busyline: node build.mjs --busyline)
import { build } from 'esbuild';
import { createRequire } from 'node:module';

let failures = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${extra !== '' ? `  (${extra})` : ''}`); if (!ok) failures++; };
const only = process.argv[2];

if (only !== 'page') {
  const res = await build({ stdin: { contents: "export * from './src/busyline/sim'; export * from './src/busyline/bots'; export * from './src/busyline/world'; export * from './src/busyline/data';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
  const { Sim, Bots, World, idle, HOME, W, H, RULES, HZ, GUNS, MAINS, PISTOLS, TOSSES, KIT, TRAFFIC, JOBS, SHELF, CAR, CARS, FLOOR, FLOORS, GARAGE, inside } = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].contents).toString('base64'));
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
    check('every gun of the unpacking shoots', !dead.length && MAINS.length + PISTOLS.length === 22, dead.join(' ') || MAINS.length + PISTOLS.length);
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
    // The five jobs.
    const secs = (job, main) => { const { sim, run, p } = quiet(); enter(sim, 0, X, Z, Q, { ...KIT, job, main }); Object.assign(enter(sim, 8, X + 3, Z), { armor: 0, hp: 5000 }); let hurt = 0; run(0.4, () => ({ 0: { ...idle(Q), pitch: -0.1, fire: true, zoom: !!GUNS[main].blind } })); hurt = 5000 - p[8].hp; run(2); p[0].ammo[main].mag = 1; let n = 0, s0 = 0; run(9, () => { if (p[0].reload > 0) n++; return { 0: { ...idle(Q), pitch: 1, fire: n === 0 && s0++ % 2 === 0, zoom: !!GUNS[main].blind } }; }); return [hurt, n / HZ]; };
    const own = JOBS.map((job) => { const main = MAINS.find((g) => GUNS[g].shelf === SHELF[job] && !GUNS[g].blind) ?? MAINS.find((g) => GUNS[g].shelf === SHELF[job]), a = secs(job, main), b = secs(job === 'medic' ? 'assault' : 'medic', main); return [job, a, b]; });
    check('with the guns of the own job one reloads faster and hurts more', own.length === 5 && own.every(([, a, b]) => a[1] < b[1] * 0.8 && a[0] > b[0] * 1.1), JSON.stringify(own));
    const { sim, run, p } = quiet();
    enter(sim, 0, X, Z, Q, { ...KIT, job: 'medic' }); enter(sim, 1, X + 2, Z); enter(sim, 2, X + 12, Z); p[1].hp = p[2].hp = 30; p[1].calm = p[2].calm = 2; run(3);
    check('a medic heals those around', p[1].hp > p[2].hp + 10, `${p[1].hp} ${p[2].hp}`);
    p[0].kit = { ...KIT, job: 'support' }; p[1].ammo.patcher.spare = 0; p[1].bag = 0; run(26);
    check('a supporter hands out magazines and things to throw', p[1].ammo.patcher.spare > 0 && p[1].bag === 1);
    check('nobody carries much', p[1].ammo.patcher.mag + p[1].ammo.patcher.spare <= GUNS.patcher.mag * 3 && enter(quiet().sim, 0, X, Z, Q, { ...KIT, job: 'medic' }).bag === 1);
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
    check('three rockets of an engineer break a tank', ev.some((e) => e.t === 'burst' && e.car === tank.id) && p[0].ammo.rocket.spare === 0, tank.hp);
    const mine = sim.s.cars.find((c) => c.team === 0 && c.kind === 'tank'); Object.assign(p[0], { x: mine.x, z: mine.z + 2.2, y: 0, hp: 100 }); mine.hp = 300; mine.calm = 0; run(1, () => ({ 0: { ...idle(), use: true } }));
    check('and mend their own', mine.hp > 360, mine.hp);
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
    check('everybody stays on the map and out of walls', s.people.every((p) => (p.car >= 0 || (p.x > 0.2 && p.z > 0.2 && p.x < W - 0.2 && p.z < H - 0.2)) && (p.hp <= 0 || p.car >= 0 || p.y > a.sim.ground.ground(p.x, p.z) - 0.3)));
    const sim = new Sim(4, 8, 'short'), bots = new Bots(sim, 5);
    while (sim.s.over === null && sim.s.tick < HZ * 2400) sim.step(bots.think());
    const foot = new Sim(4, 8, 'short', 0, 36, false), minds = new Bots(foot, 5), odd = [];
    while (foot.s.over === null && foot.s.tick < HZ * 2400) { foot.step(minds.think()); for (const e of foot.events) if (e.t === 'kill' && ['ram', 'wreck', 'topGun', 'cannon'].includes(e.gun)) odd.push(e.gun); }
    check('without vehicles there are none, and a match still comes to an end', !foot.s.cars.length && !odd.length && foot.s.over !== null && foot.s.people.every((p) => p.car < 0), `${(foot.s.tick / HZ / 60).toFixed(1)} min`);
    check('a match comes to an end', sim.s.over !== null && sim.s.traffic[1 - sim.s.over] === 0 && TRAFFIC.short === sim.full, `${(sim.s.tick / HZ / 60).toFixed(1)} min`);
  }
}

if (only !== 'rules') {
  const { chromium } = await (async () => { try { return createRequire(import.meta.url)('playwright'); } catch { return import('/opt/node22/lib/node_modules/playwright/index.mjs'); } })();
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } }), errors = [], asked = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => { if (/^https?:/.test(r.url())) asked.push(r.url()); });
  await page.goto(new URL('../dist-busyline/index.html', import.meta.url).href);
  await page.waitForFunction(() => window.busyline?.view, null, { timeout: 25000 });
  const get = (f, a) => page.evaluate(f, a), until = (f) => page.waitForFunction(f, null, { timeout: 20000 });
  // Vehicles are there unless one says otherwise, and that is remembered.
  const shown = () => get(() => ({ on: document.querySelector('#set-vehicles [aria-pressed=true]').dataset.v, list: !document.getElementById('garage').hidden, said: /~/.test(document.getElementById('start').textContent), cars: /车|载具|飞/.test(['intro', 'keys', 'hands', 'about'].map((id) => document.getElementById(id).textContent).join()) }));
  const had = await shown();
  await page.click('#set-vehicles [data-v=off]'); const none = await shown();
  await page.reload(); await page.waitForFunction(() => window.busyline?.view, null, { timeout: 25000 });
  const again = await shown(); await get(() => window.busyline.begin('eyes', 5));
  check('one can choose a match without vehicles', had.on === 'on' && had.list && had.cars && [none, again].every((s) => s.on === 'off' && !s.list && !s.cars && !s.said) && !had.said && await get(() => window.busyline.sim.s.cars.length) === 0, JSON.stringify([had, none, again]));
  await page.reload(); await page.waitForFunction(() => window.busyline?.view, null, { timeout: 25000 });
  await page.click('#set-vehicles [data-v=on]');
  await page.click('[data-look=eyes]');
  await until(() => !document.getElementById('enter').disabled);
  await page.click('#kit-job button:nth-child(4)'); await page.click('#kit-main button:nth-child(5)'); await page.click('#kit-more button:nth-child(4)');
  check('the panel to choose from is there', await page.isVisible('#deploy') && await page.locator('.kit button').count() === 35 && await page.locator('#kit-job button').count() === 5, await page.locator('.kit button').count());
  await page.keyboard.press('Space');
  await until(() => window.busyline.sim.s.people[0].hp > 0);
  check('one comes in with what was chosen', await get(() => { const { kit } = window.busyline.sim.s.people[0]; return kit.main === 'refresher' && kit.toss === 'pinMine'; }) && !await page.isVisible('#deploy'));
  const x = await get(() => window.busyline.sim.s.people[0].x);
  await page.keyboard.down('KeyW'); await page.waitForTimeout(1500); await page.keyboard.up('KeyW');
  check('W walks ahead', await get(() => window.busyline.sim.s.people[0].x) > x + 0.5);
  await page.mouse.move(480, 270); await page.mouse.down(); await page.waitForTimeout(700); await page.mouse.up();
  check('the mouse shoots', await get(() => { const p = window.busyline.sim.s.people[0]; return p.ammo.refresher.mag < 32; }));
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
  await page.click('#resume');
  await get(() => { const p = window.busyline.sim.s.people[0]; if (p.hp > 0) window.busyline.sim.quit(0); });
  await until(() => !document.getElementById('deploy').hidden);
  check('whoever is down chooses again', await page.isVisible('#where') && /秒后|上场/.test(await page.textContent('#enter')));
  await get(() => { window.busyline.sim.s.traffic[1] = 0.001; window.busyline.sim.s.posts.forEach((q) => { q.team = 0; q.own = 1; }); });
  await until(() => !document.getElementById('done').hidden);
  check('the end says who won', await page.textContent('#done h2') === '你们赢了' && await page.locator('#table td.me').count() === 1);
  await page.close();

  // The same with two thumbs, on a phone lying on its side and then upright.
  const phone = await (await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })).newPage();
  phone.on('pageerror', (e) => errors.push(e.message));
  await phone.addInitScript(() => { Element.prototype.requestFullscreen = undefined; }); // a full screen cannot be given another size
  await phone.goto(new URL('../dist-busyline/index.html', import.meta.url).href);
  await phone.waitForFunction(() => window.busyline?.view, null, { timeout: 25000 });
  const ask = (f, a) => phone.evaluate(f, a), wait = (f) => phone.waitForFunction(f, null, { timeout: 20000 }).then(() => true, () => false), my = () => ask(() => { const p = window.busyline.sim.s.people[0]; return { ...p, mag: p.ammo[p.hand]?.mag }; });
  const cdp = await phone.context().newCDPSession(phone), down = new Map();
  const send = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...down].map(([id, [x, y]]) => ({ id, x, y })) });
  const put = async (id, x, y) => { const was = down.has(id); down.set(id, [x, y]); await send(was ? 'touchMove' : 'touchStart'); }, lift = async (id) => { down.delete(id); await send('touchEnd'); };
  const spot = async (b) => { const r = await phone.locator(`[data-b=${b}]`).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const tap = async (b) => { await put(9, ...await spot(b)); await lift(9); await phone.waitForTimeout(150); };
  await phone.tap('[data-look=eyes]'); await phone.waitForTimeout(100);
  check('a phone starts with half the people and says nothing of keys', await ask(() => window.busyline.sim.s.people.length) === 32 && !/右键|空格/.test(await phone.innerText('#deploy')));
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
      return out;
  };
  for (const [w, h] of [[844, 390], [667, 375], [390, 844], [360, 640]]) {
    await phone.setViewportSize({ width: w, height: h }); await phone.waitForTimeout(150);
    const bad = await ask(places);
    check(`everything has its place at ${w} by ${h}`, !bad.length, bad.join(' '));
  }
  await phone.setViewportSize({ width: 844, height: 390 }); await phone.waitForTimeout(150);
  let a = await my();
  await put(1, 120, 260); await put(1, 120, 235); await phone.waitForTimeout(700); let c = await my();
  check('the left thumb walks', Math.hypot(c.x - a.x, c.z - a.z) > 0.5 && !c.run);
  await put(1, 120, 200); await phone.waitForTimeout(300); check('and runs when pushed all the way', (await my()).run);
  await put(2, 560, 200); await put(2, 640, 200); await phone.waitForTimeout(200); c = await my();
  check('the right thumb turns at the same time', c.yaw - a.yaw > 0.2, c.yaw - a.yaw);
  await lift(2); await lift(1);
  a = await my(); const [fx, fy] = await spot('fire'); await put(1, fx, fy); await phone.waitForTimeout(400); await put(1, fx - 60, fy); await phone.waitForTimeout(400); await lift(1); c = await my();
  check('the button shoots and turns too', c.mag < a.mag && c.yaw < a.yaw - 0.1, `${a.mag} ${c.mag}`);
  await phone.waitForTimeout(300); a = await my(); await phone.waitForTimeout(400); check('and stops when let go', (await my()).mag === a.mag);
  await tap('duck'); check('ducking stays on', await wait(() => window.busyline.sim.s.people[0].duck)); await tap('duck');
  await tap('slot2'); check('a tap changes the weapon', await wait(() => window.busyline.sim.s.people[0].hand === window.busyline.sim.s.people[0].kit.pistol));
  await tap('slot1'); await phone.waitForTimeout(900);
  const duel = (dx) => ask((dx) => { const g = window.busyline, [p] = g.sim.s.people, o = g.sim.s.people[g.sim.size]; for (const q of g.sim.s.people) if (q !== p && q !== o) q.hp = 0; const w = g.sim.ground, open = (x, z) => { for (let d = -1; d <= 8; d++) if (Math.abs(w.ground(x + d, z) - w.ground(x, z)) > 0.15 || w.houseAt(x + d, z) || w.walk.over(x + d, z) > 0) return false; return w.clear(x, w.ground(x, z) + 1, z, x + 8, w.ground(x, z) + 1, z); };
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
  await ask(() => { const { sim } = window.busyline, [p] = sim.s.people, c = sim.s.cars.find((o) => o.team === 0 && o.kind === 'heli'); for (const id of c.seats) if (id >= 0) sim.cars.leave(sim.s.people[id]); c.hp = 520; Object.assign(p, { x: c.x + 1.6, z: c.z, y: c.y, vx: 0, vz: 0 }); window.ours = c.id; });
  await phone.waitForTimeout(200); await tap('use');
  check('a button gets into a helicopter', await wait(() => window.busyline.sim.s.people[0].car === window.ours));
  const [jx, jy] = await spot('jump'); await put(3, jx, jy); await phone.waitForTimeout(1300); await lift(3);
  check('another one takes it up', await ask(() => window.busyline.sim.s.cars[window.ours].y - window.busyline.sim.ground.ground(...['x', 'z'].map((k) => window.busyline.sim.s.cars[window.ours][k]))) > 1.5);
  if (process.env.SHOTS) await phone.screenshot({ path: `${process.env.SHOTS}/phone-heli.png` });
  for (const [w, h] of [[844, 390], [390, 844], [667, 375]]) { await phone.setViewportSize({ width: w, height: h }); await phone.waitForTimeout(150); const bad = await ask(places); check(`and in it everything has its place at ${w} by ${h}`, !bad.length, bad.join(' ')); if (process.env.SHOTS) await phone.screenshot({ path: `${process.env.SHOTS}/phone-heli-${w}.png` }); }
  await phone.setViewportSize({ width: 844, height: 390 }); await phone.waitForTimeout(150);
  await tap('pause'); check('there is a button to stop', await phone.isVisible('#paused'));
  await phone.tap('#quit-life'); check('and one to choose other weapons', await wait(() => !document.getElementById('deploy').hidden));
  // The other languages, as on the website.
  const { readFileSync } = await import('node:fs'), html = readFileSync(new URL('../dist-busyline/index.html', import.meta.url), 'utf8');
  for (const lang of ['en', 'fr', 'de', 'pt-BR']) {
    const other = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    other.on('pageerror', (e) => errors.push(e.message));
    await other.route('**/other.html', (r) => r.fulfill({ contentType: 'text/html', body: html.replace('lang="zh-CN"', `lang="${lang}" data-hall="games.html"`) }));
    await other.goto(new URL('../dist-busyline/other.html', import.meta.url).href);
    await other.waitForFunction(() => window.busyline?.view, null, { timeout: 25000 });
    const left = await other.evaluate(() => {
      window.busyline.begin('eyes', 5); window.busyline.sim.s.traffic[1] = 0.001;
      return [...document.querySelectorAll('body *')].filter((e) => !['SCRIPT', 'STYLE'].includes(e.tagName)).flatMap((e) => [...e.childNodes].filter((n) => n.nodeType === 3 && /\p{Script=Han}|undefined/u.test(n.data)).map((n) => n.data)).concat([...document.querySelectorAll('[data-t]')].filter((e) => !e.textContent).map((e) => `${e.dataset.t} is empty`));
    });
    check(`nothing is left untranslated in ${lang}`, !left.length, left.slice(0, 8).join(' | '));
    const hall = await other.evaluate(() => [...document.querySelectorAll('a.hall')].map((a) => a.getAttribute('href') + a.hidden));
    check('and there is a way back to the list', hall.length === 3 && hall.every((h) => h === 'games.htmlfalse') && !await other.isVisible('#fps'), hall.join());
    await other.close();
  }
  check('no errors and nothing asked from elsewhere', !errors.length && !asked.length, [...errors, ...asked].join(' | '));
  await browser.close();
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
