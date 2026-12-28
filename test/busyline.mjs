// "占线": its rules, its computer's players, and the page in a real browser.
//   node test/busyline.mjs [rules|page]     (the page needs dist-busyline: node build.mjs --busyline)
import { build } from 'esbuild';
import { createRequire } from 'node:module';

let failures = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${extra !== '' ? `  (${extra})` : ''}`); if (!ok) failures++; };
const only = process.argv[2];

if (only !== 'page') {
  const res = await build({ stdin: { contents: "export * from './src/busyline/sim'; export * from './src/busyline/bots'; export * from './src/busyline/map'; export * from './src/busyline/data';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
  const { Sim, Bots, idle, FLAGS, HOME, W, H, NODES, RULES, HZ, GUNS, MAINS, PISTOLS, TOSSES, KIT, PIECES, TRAFFIC } = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].contents).toString('base64'));
  /** A match in which nobody acts but those the test moves. */
  const quiet = (size = 8) => { const sim = new Sim(3, size, 'short'); const run = (secs, f = () => ({})) => { const all = []; for (let i = 0; i < secs * HZ; i++) { sim.step(f(i)); all.push(...sim.events); } return all; }; return { sim, run, p: sim.s.people }; };
  const enter = (sim, id, x, z, yaw = 0, kit = KIT) => { sim.step({ [id]: { ...idle(yaw), back: { at: -1, kit } } }); Object.assign(sim.s.people[id], { x, z, yaw, safe: 0, cd: 0, vx: 0, vz: 0 }); return sim.s.people[id]; };

  {
    const { sim } = quiet(), g = sim.ground;
    let odd = 0;
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (g.at(x, z) !== g.at(W - 1 - x, H - 1 - z)) odd++;
    check('both halves of the map are the same', odd === 0 && FLAGS.every((f) => FLAGS.some((o) => Math.hypot(W - f.x - o.x, H - f.z - o.z) < 1.5)), `${odd} cells differ`);
    const clash = PIECES.flatMap((a, i) => PIECES.slice(i + 1).filter((b) => a.x < b.x + b.w && b.x < a.x + a.w && a.z < b.z + b.d && b.z < a.z + a.d).map((b) => `${a.kind} ${a.x},${a.z} + ${b.kind} ${b.x},${b.z}`));
    check('nothing stands inside something else', !clash.length, clash.join('; '));
    const lost = [];
    for (const [name, [x, z]] of [...FLAGS.map((f, i) => [`flag ${i}`, [f.x, f.z]]), ...NODES.map((n, i) => [`node ${i}`, n])]) { const w = g.way(x, z); g.work(); if (g.over(x, z) > 0 || HOME.some((h) => w.far[Math.floor(h.z + 9) * W + Math.floor(h.x + 5)] === 65535)) lost.push(name); }
    check('every point can be reached from both starts', !lost.length, lost.join(' '));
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
    enter(sim, 0, 30, 41.5, Math.PI / 2, { ...KIT, main: 'loadBeam' }); enter(sim, 8, 32.5, 41.5); enter(sim, 1, 31.4, 41.5);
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
    const hp = p[8].hp; Object.assign(p[8], { x: 32.5, z: 41.5 });
    run(1, () => ({ 0: { ...idle(Math.PI / 2), pitch: -0.12, zoom: true, fire: true } }));
    check('nobody is hurt right after that', p[8].hp === hp);
    p[1].hp = 40; run(RULES.rest + 6);
    check('strength comes back by itself', p[1].hp === 100, p[1].hp);
  }
  {
    const { sim, run, p } = quiet();
    enter(sim, 0, HOME[1].x + 4, HOME[1].z + 9); run(4);
    check('nobody stays at the start of the others', p[0].hp === 0);
    enter(sim, 1, 30, 41.5, Math.PI / 2);
    run(1, () => ({ 1: { ...idle(Math.PI / 2), mx: 1, run: true, fire: true } }));
    check('whoever runs is faster and does not shoot', p[1].x > 33.5 && p[1].ammo.patcher.mag === GUNS.patcher.mag, p[1].x);
  }
  {
    // Every weapon and every thing to throw does something.
    const dead = [];
    for (const main of [...MAINS, ...PISTOLS]) {
      const { sim, run, p } = quiet(), slot = GUNS[main].slot;
      enter(sim, 0, 30, 41.5, Math.PI / 2, { ...KIT, [slot === 1 ? 'main' : 'pistol']: main }); enter(sim, 8, 32, 41.5); p[8].armor = 0;
      run(3, (i) => ({ 0: { ...idle(Math.PI / 2), pitch: -0.15, slot, zoom: !!GUNS[main].blind, fire: i % 20 < 14 } }));
      if (p[8].hp === 100 || p[0].ammo[main].mag === GUNS[main].mag) dead.push(main);
    }
    check('every gun of the unpacking shoots', !dead.length && MAINS.length + PISTOLS.length === 22, dead.join(' ') || MAINS.length + PISTOLS.length);
    const seen = {};
    for (const toss of TOSSES) {
      const { sim, run, p } = quiet();
      enter(sim, 0, 30, 41.5, Math.PI / 2, { ...KIT, toss }); const o = enter(sim, 8, 38, 41.5, -Math.PI / 2);
      if (toss === 'pinMine') o.x = 33.5;
      const ev = run(4, (i) => ({ 0: { ...idle(Math.PI / 2), pitch: toss === 'pinMine' ? -0.5 : -0.05, slot: 4, fire: i === 30 }, 8: { ...idle(-Math.PI / 2), mx: toss === 'pinMine' && i > 100 ? -0.6 : 0 } }));
      seen[toss] = `${o.hp}/${o.white > 0 || ev.some((e) => e.t === 'white')}/${sim.s.clouds.length}`;
    }
    check('and everything that can be thrown works', +seen.errorNade.split('/')[0] < 100 && seen.whitePage.includes('true') && seen.mosaic.endsWith('1') && +seen.pinMine.split('/')[0] < 100, JSON.stringify(seen));
  }
  {
    const play = (seed, secs) => { const sim = new Sim(seed, 32, 'middle'), bots = new Bots(sim, seed + 1); const t = performance.now(); for (let i = 0; i < secs * HZ; i++) sim.step(bots.think()); return { sim, ms: (performance.now() - t) / (secs * HZ) }; };
    const a = play(9, 60), b = play(9, 60), { s } = a.sim;
    check('the same seed gives the same match', JSON.stringify(a.sim.s) === JSON.stringify(b.sim.s));
    check('sixty-four fight for the points', s.people.length === 64 && s.people.filter((p) => p.kills).length > 20 && s.posts.filter((q) => q.team !== null).length >= 3 && new Set(s.people.slice(0, 32).map((p) => p.hero)).size === 32, `${s.people.reduce((n, p) => n + p.kills, 0)} went down`);
    check('a step stays far below a sixtieth of a second', a.ms < 4, `${a.ms.toFixed(2)} ms`);
    check('everybody stays on the map and out of walls', s.people.every((p) => p.x > 1 && p.z > 1 && p.x < W - 1 && p.z < H - 1 && (p.hp <= 0 || a.sim.ground.over(p.x, p.z) <= p.y + 0.06)));
    const sim = new Sim(4, 8, 'short'), bots = new Bots(sim, 5);
    while (sim.s.over === null && sim.s.tick < HZ * 2400) sim.step(bots.think());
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
  await page.click('[data-look=eyes]');
  await until(() => !document.getElementById('enter').disabled);
  await page.click('#kit-main button:nth-child(5)'); await page.click('#kit-more button:nth-child(4)');
  check('the panel to choose from is there', await page.isVisible('#deploy') && await page.locator('.kit button').count() === 30, await page.locator('.kit button').count());
  await page.keyboard.press('Space');
  await until(() => window.busyline.sim.s.people[0].hp > 0);
  check('one comes in with what was chosen', await get(() => { const { kit } = window.busyline.sim.s.people[0]; return kit.main === 'refresher' && kit.toss === 'pinMine'; }) && !await page.isVisible('#deploy'));
  const x = await get(() => window.busyline.sim.s.people[0].x);
  await page.keyboard.down('KeyW'); await page.waitForTimeout(1500); await page.keyboard.up('KeyW');
  check('W walks ahead', await get(() => window.busyline.sim.s.people[0].x) > x + 0.5);
  await page.mouse.move(480, 270); await page.mouse.down(); await page.waitForTimeout(700); await page.mouse.up();
  check('the mouse shoots', await get(() => { const p = window.busyline.sim.s.people[0]; return p.ammo.refresher.mag < 32; }));
  const cost = {};
  for (const look of ['eyes', 'above']) {
    if (look === 'above') await page.keyboard.press('KeyV');
    // Into the middle of it.
    await get(() => { const g = window.busyline; for (let i = 0; i < 900; i++) { const all = g.bots.think([0]); g.sim.step(all); g.view.tell(g.sim.events, g.sim, 0); } });
    await page.waitForTimeout(500);
    cost[look] = await get(() => window.busyline.view.stage.cost.calls);
  }
  check('few pictures for the graphics card, in both views', cost.eyes > 5 && cost.above > 5 && cost.eyes < 80 && cost.above < 80, JSON.stringify(cost));
  check('V changes the view', await get(() => window.busyline.look) === 'above');
  await page.keyboard.press('Escape');
  check('Escape stops the game', await page.isVisible('#paused') && await get(() => window.busyline.state) === 'paused');
  await page.click('#resume');
  await get(() => { const p = window.busyline.sim.s.people[0]; if (p.hp > 0) window.busyline.sim.quit(0); });
  await until(() => !document.getElementById('deploy').hidden);
  check('whoever is down chooses again', await page.isVisible('#where') && /秒后|上场/.test(await page.textContent('#enter')));
  await get(() => { window.busyline.sim.s.traffic[1] = 0.001; window.busyline.sim.s.posts.forEach((q) => { q.team = 0; q.own = 1; }); });
  await until(() => !document.getElementById('done').hidden);
  check('the end says who won', await page.textContent('#done h2') === '你们赢了' && await page.locator('#table td.me').count() === 1);
  check('no errors and nothing asked from elsewhere', !errors.length && !asked.length, [...errors, ...asked].join(' | '));
  await browser.close();
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
