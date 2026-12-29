// The sea battle: the rules on their own, then the page with keys and mouse.
// Needs `node build.mjs --blockade` first. `rules` or `page` runs one part.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

mkdirSync('test/out', { recursive: true });
let failures = 0;
const only = process.argv[2];
const part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };

if (part('rules')) {
  const bundle = await build({ stdin: { contents: "export * from './src/blockade/sim';export * from './src/blockade/data';export * from './src/blockade/chart';export { glide } from './src/blockade/air'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
  const air = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
  const { Sim, idle, HULL, KNOT, KINDS, CHARTS, DUELS, FEWS, FULL, STOP, HZ, KM, ROUND, SKILL } = air;
  /** The player and one foe on open water, everybody else gone, and the foe doing nothing. */
  const two = (kind, foe, far, more = {}) => {
    const sim = new Sim({ seed: 5, mode: 'duel', size: 9, chart: 'strip', kind, hero: 'badger', level: 1, ...more });
    sim.chart.height = () => -30;
    const me = sim.ships[0], it = sim.ships.find((s) => s.team && s.kind === foe);
    // The others are sunk already.
    for (const s of sim.ships) if (s !== me && s !== it) { s.alive = false; s.hp = 0; s.sunk = 1e5; }
    // The foe lies there with empty guns.
    for (const t of it.turrets) t.load = 1e9;
    it.tubes.fill(1e9); it.second = 1e9;
    Object.assign(me, { x: 0, z: 200, yaw: 0, speed: 0, bell: STOP });
    Object.assign(it, { x: 0, z: 200 - far, yaw: Math.PI / 2, speed: 0, bell: STOP });
    return { sim, me, it };
  };
  const go = (sim, order, ticks, keep = () => {}) => { const all = []; for (let i = 0; i < ticks; i++) { keep(); sim.step({ 0: { ...idle(), bell: STOP, ...(typeof order === 'function' ? order(i) : order) } }); all.push(...sim.events); } return all; };
  const hold = (s) => { const at = [s.x, s.z, s.yaw]; return () => { [s.x, s.z, s.yaw] = at; s.speed = 0; s.safe = 0; }; };

  for (const kind of KINDS) {
    const { sim, me } = two(kind, 'dd', 700);
    go(sim, { bell: FULL }, HZ * 60);
    const v = me.speed / KNOT;
    check(`${kind}: full ahead reaches its speed`, Math.abs(v - HULL[kind].knots) < 1, `${v.toFixed(1)} knots`);
    Object.assign(me, { x: 0, z: 200, yaw: 0 });
    go(sim, { bell: FULL, helm: 1 }, HZ * 12);
    check(`${kind}: the helm turns it right`, me.yaw > 0.2 && me.x > 0, `${(me.yaw * 57.3).toFixed(0)} degrees in 12 s`);
  }
  {
    const { sim, me, it } = two('bb', 'ca', 200), still = hold(it);
    const hp = it.hp, ev = go(sim, { aim: { x: it.x, z: it.z, y: 0.7 }, fire: 0, ammo: 'ap' }, HZ * 25, still);
    check('nobody fires without being told', !ev.some((e) => e.e === 'shot' && e.id === 0 && !e.small));
    const shots = go(sim, (i) => ({ aim: { x: it.x, z: it.z, y: 0.7 }, fire: i ? 0 : 2, ammo: 'ap' }), HZ * 6, still), n = shots.filter((e) => e.e === 'shot' && e.id === 0 && !e.small).length;
    check('a salvo fires each turret that bears, and broadside armour lets it in', n === 2 && it.hp < hp && shots.some((e) => e.e === 'hit' && e.by === 0 && ['deep', 'hit'].includes(e.how)), `${n} turrets, ${Math.round(hp - it.hp)} damage`);
    check('the turrets that fired are loading', me.turrets.filter((t) => t.load > 0).length === 2);
  }
  {
    const tally = (yaw) => { let bounced = 0; const { sim, it } = two('ca', 'bb', 180); it.yaw = yaw; const still = hold(it); for (let k = 0; k < 6; k++) bounced += go(sim, (i) => ({ aim: { x: it.x, z: it.z, y: 0.7 }, fire: i ? 0 : 2, ammo: 'ap' }), HZ * 11, still).filter((e) => e.e === 'hit' && e.by === 0 && !e.small && e.how === 'bounce').length; return bounced; };
    const nose = tally(Math.PI), side = tally(Math.PI / 2);
    check('shells bounce off a bow that points at them, and not off the side', nose > side, `${nose} and ${side}`);
  }
  {
    const { sim, me, it } = two('dd', 'bb', 90), still = hold(it), hp = it.hp;
    me.yaw = Math.PI / 2;
    const ev = go(sim, (i) => ({ torp: i ? null : { yaw: 0, wide: false }, aim: null }), HZ * 14, () => { still(); me.x = 0; me.z = 200; });
    check('torpedoes run out and hit', ev.some((e) => e.e === 'launch') && ev.some((e) => e.e === 'hit' && e.how === 'torp') && hp - it.hp > 10000, `${Math.round(hp - it.hp)} damage`);
  }
  {
    const { sim, me } = two('ca', 'dd', 700);
    me.fires.push({ left: HZ * 30, by: 0 }); me.floods.push({ left: HZ * 30, by: 0 });
    const hp = me.hp; go(sim, {}, HZ * 3); const burnt = hp - me.hp;
    go(sim, (i) => ({ control: !i }), HZ);
    check('fire and water cost health until damage control', burnt > 0 && !me.fires.length && !me.floods.length && me.control > 0, `${Math.round(burnt)} in 3 s`);
  }
  {
    const seen = (far, first = {}) => { const { sim, me, it } = two('dd', 'bb', far); const a = hold(me), b = hold(it); go(sim, first, 1, () => { a(); b(); }); go(sim, {}, HZ * 4, () => { a(); b(); }); return me.seen > 0; };
    check('a destroyer is seen from near and not from far', seen(HULL.dd.seen - 20) && !seen(HULL.dd.seen + 40));
    check('smoke hides it', !seen(200, { use: [true, false] }) && HULL.dd.skills[0][0] === 'smoke' && SKILL.smoke.wait > 0);
  }
  {
    // Planes. The carrier lies there, the target steams across, and the pilot flies straight at where it will be.
    const { glide, WING, SQUAD } = air;
    const strike = (what, foe, { yaw = Math.PI / 2, let: go2 = true, turn = 0, flak = false } = {}) => {
      const { sim, me, it } = two('cv', foe, 330), was = HULL[foe].flak; it.yaw = yaw; const still = hold(it), home = hold(me), all = [];
      if (!flak) HULL[foe].flak = { ...was, hit: 0, burst: 0 };
      for (let i = 0; i < HZ * 26; i++) {
        still(); home(); const q = sim.air.of(me), fly = glide();
        if (!i) fly.launch = what;
        if (q) { const d = Math.hypot(it.x - q.x, it.z - q.z), stop = what === 'torp' ? 55 : WING[what].reach; fly.turn = turn || Math.max(-1, Math.min(1, Math.atan2(it.x - q.x, -(it.z - q.z)) - q.yaw)) * 2; if (go2) fly.strike = q.run ? d < stop : !q.wait && d < stop + q.speed * 2.2; if (q.planes < SQUAD.size) fly.home = !flak; }
        sim.step({ 0: { ...idle(), bell: STOP, fly } }); all.push(...sim.events);
      }
      HULL[foe].flak = was;
      return { sim, me, it, all, hits: all.filter((e) => e.e === 'hit' && e.by === 0).length, lost: all.filter((e) => e.e === 'down').length };
    };
    for (const [what, foe, yaw] of [['rocket', 'dd', 0], ['torp', 'bb', Math.PI / 2], ['bomb', 'ca', 0]]) {
      const a = strike(what, foe, { yaw }), h = a.sim.air.hangars.get(0);
      check(`${what}: takes off, attacks, hits and comes home`, a.all.filter((e) => e.e === 'takeoff').length === 1 && a.all.some((e) => e.e === 'drop' && e.what === what) && a.hits > 0 && a.it.hp < a.it.max && !a.sim.air.squads.length && h.ready[what] === SQUAD.hangar, `${a.hits} hits, ${Math.round(a.it.max - a.it.hp)} damage`);
    }
    const near = strike('bomb', 'ca', { let: false, flak: true });
    check('a cruiser shoots planes down', near.lost >= 3 && near.it.did.planes === near.lost && near.all.some((e) => e.e === 'flak'), `${near.lost}`);
    {
      const { sim, it } = two('cv', 'dd', 700), me = sim.ships[0], foe = sim.ships.find((s) => s.team && s.kind === 'cv');
      Object.assign(foe, { alive: true, hp: foe.max, x: 0, z: -200, yaw: Math.PI, sunk: 0 }); sim.minds.delete(foe.id); foe.second = 1e9;
      HULL.cv.flak = { ...HULL.cv.flak, hit: 0, burst: 0 };
      let down = 0; for (let i = 0; i < HZ * 16; i++) { sim.step({ 0: { ...idle(), bell: STOP, use: [!i, false] }, [foe.id]: { ...idle(), bell: STOP, fly: { ...glide(), launch: i ? null : 'torp' } } }); down += sim.events.filter((e) => e.e === 'down' && e.id === foe.id && e.by === 0).length; }
      check('fighters over the carrier go for planes that come', down >= 3, `${down}`);
      check('a carrier that sinks takes its planes with it', (sim.hurt(foe, 1e9, 0), sim.step({}), !sim.air.squads.some((q) => q.by === foe.id)));
    }
  }
  {
    const run = () => { const sim = new Sim({ seed: 9, mode: 'duel', size: 5, chart: 'hero', kind: 'ca', hero: 'badger', level: 1, watch: true }); for (let i = 0; i < HZ * 150; i++) sim.step({}); return sim.ships.map((s) => [s.x, s.z, s.hp, s.did.damage].join()).join('|'); };
    check('the same seed gives the same battle', run() === run());
  }
  for (const chart of CHARTS) {
    const bad = [];
    for (const [mode, sizes] of [['duel', DUELS], ['few', [0, 1, 2]]]) for (const size of sizes) {
      const sim = new Sim({ seed: 3 + size, mode, size, chart, kind: 'dd', hero: 'badger', level: 1 }), us = sim.alive(0).length, them = sim.alive(1).length, few = FEWS[size];
      if (mode === 'duel' ? us !== size || them !== size : us !== few.us || them !== few.them.flat().length) bad.push(`${mode} ${size}: ${us} to ${them}`);
      if (mode === 'duel' && KINDS.some((k) => sim.alive(0).filter((s) => s.kind === k).length !== sim.alive(1).filter((s) => s.kind === k).length)) bad.push(`${size}: not the same kinds`);
      for (const s of sim.ships) if (sim.chart.height(s.x, s.z) > -2) bad.push(`${mode} ${size}: ${s.id} starts on land`);
      for (const s of sim.ships) for (const q of sim.ships) if (s.id < q.id && Math.hypot(s.x - q.x, s.z - q.z) < 14) bad.push(`${mode} ${size}: ${s.id} and ${q.id} start in one place`);
    }
    check(`${chart}: everybody starts afloat, in the right number`, !bad.length, bad.join('; '));
  }
  {
    // One whole round of each mode, with the bounds that must hold at every step.
    for (const mode of ['duel', 'few']) {
      const sim = new Sim({ seed: 21, mode, size: mode === 'duel' ? 5 : 1, chart: 'popups', kind: 'ca', hero: 'badger', level: 1, watch: true });
      let bad = '';
      while (!sim.over && sim.tick < (ROUND + 5) * HZ) { sim.step({}); for (const s of sim.ships) if (![s.x, s.z, s.yaw, s.hp, s.speed].every(Number.isFinite) || Math.max(Math.abs(s.x), Math.abs(s.z)) > 600 || s.hp > s.max + 1) bad ||= `${s.id} at ${sim.tick}`; }
      check(`${mode}: ends by itself with a winner`, sim.over && !bad && (!sim.alive(0).length || !sim.alive(1).length || sim.left <= 0), `${(sim.tick / HZ / 60).toFixed(1)} min ${bad}`);
    }
  }
  check('ranges make sense', KINDS.every((k) => k === 'cv' || HULL[k].seen < HULL[k].guns.range && HULL[k].guns.range < 20 * KM));
}

if (part('page')) {
  const url = pathToFileURL('dist-blockade/index.html').href, wrong = [];
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
  page.on('pageerror', (e) => wrong.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') wrong.push(m.text()); });
  await page.goto(url); await page.waitForFunction(() => globalThis.ready);
  {
    // By keyboard alone: to the closet, another flag, another coat, and back.
    await page.focus('#dress'); await page.keyboard.press('Enter');
    await page.focus('#flags button:nth-child(22)'); await page.keyboard.press('Enter');
    await page.focus('#paints button:nth-child(24)'); await page.keyboard.press('Enter');
    await page.screenshot({ path: 'test/out/blockade-dress.png' });
    await page.keyboard.press('Escape');
    check('a flag and a coat can be picked, and are kept', (await page.textContent('#worn')) === '旗帜 鲨鱼 · 涂漆 蜜蜂' && await page.evaluate(() => { const k = JSON.stringify({ ...localStorage }); return blockade.mode === 'title' && k.includes('shark') && k.includes('bee'); }));
  }
  await page.click('#kinds button:nth-child(1)'); await page.click('[data-mode=few]'); await page.click('#sizes button:nth-child(1)');
  await page.click('#start');
  await page.waitForFunction(() => blockade.mode === 'play');
  check('the round is what was picked', await page.evaluate(() => { const { sim } = blockade; return sim.ships[0].kind === 'dd' && sim.alive(0).length === 1 && sim.alive(1).length === 4; }));
  // From here the clock is ours, so that a slow computer makes no difference.
  await page.evaluate(() => { blockade.stop(); globalThis.run = (n) => { for (let i = 0; i < n; i++) blockade.frame(1 / 30); }; });
  const run = (n) => page.evaluate((k) => run(k), n), at = () => page.evaluate(() => { const s = blockade.sim.ships[0]; return { yaw: s.yaw, speed: s.speed, bell: blockade.want.bell, scope: blockade.cam.scope, look: blockade.cam.yaw, ammo: blockade.want.ammo, torp: blockade.want.torp, shots: s.did.shots, mode: blockade.mode }; });
  await run(60); await page.keyboard.press('s'); await page.keyboard.press('s');
  const slow = await at(); await page.keyboard.down('d'); await run(60); await page.keyboard.up('d');
  const turned = await at();
  check('S takes the bell down and D turns right', slow.bell === 3 && turned.yaw > slow.yaw + 0.05, `${turned.yaw.toFixed(2)}`);
  await page.mouse.move(400, 300); await page.mouse.move(500, 300); const looked = await at();
  check('the mouse turns the view', looked.look > turned.look + 0.05);
  await page.keyboard.press('Shift'); await run(2); const zoomed = await at();
  await page.keyboard.press('2'); await run(1); const armour = await at();
  check('Shift is the spyglass, 2 armour piercing', zoomed.scope && armour.ammo === 'ap');
  await run(150);
  await page.mouse.down(); await run(2); await page.mouse.up(); const single = await at();
  check('a click fires', single.shots > armour.shots, `${single.shots}`);
  {
    // What is heard: the real recordings, near ones at once and clear, far ones late and dull.
    const heard = await page.evaluate(() => {
      const { sound, sim } = blockade, s = sim.ships[0], q = sim.ships.find((o) => o.kind === 'bb'), all = [], was = sound.hear;
      sound.hear = (name, how) => { all.push({ name, ...how }); };
      const shoot = (o, far) => { all.length = 0; const at = blockade.view.poses[0]; const step = sim.step; sim.step = () => { sim.events = [{ e: 'shot', id: o.id, turret: 0, small: false, x: at.x + far, y: 2, z: at.z, yaw: 0 }]; }; run(1); sim.step = step; return all.filter((a) => ['dd', 'ca', 'bb', 'far'].includes(a.name)).map((a) => ({ ...a })); };
      const own = shoot(s, 0), near = shoot(q, 100), far = shoot(q, 700); sound.hear = was;
      return { own, near, far };
    });
    check('each calibre has its own gun, far ones are late, dull and quiet', heard.own[0].name === 'dd' && heard.own[0].wait < 0.05 && heard.near[0].name === 'bb' && heard.far.length === 1 && heard.far[0].name === 'far' && heard.far[0].wait > heard.near[0].wait + 1 && heard.far[0].dull < heard.near[0].dull / 4, JSON.stringify(heard.far));
  }
  {
    const trail = await page.evaluate(() => {
      const V = blockade.view, { sim } = blockade, s = sim.ships[0], look = (speed) => { sim.chart.height = () => -30; for (let i = 0; i < 180; i++) { Object.assign(s, { yaw: 0, speed, x: 0 }); if (!i) { s.z = 200; run(1); V.smokes = []; } s.hp = s.max; s.alive = true; run(1); } const p = V.poses[0], m = V.smokes.filter((q) => q.id === 0 && q.t > 4); return m.reduce((a, q) => [a[0] + (q.x - p.x) / m.length, a[1] + (q.z - p.z) / m.length], [0, 0]); };
      const fast = look(7), slow = look(3); return { fast, slow };
    });
    check('smoke lies astern, and the farther the faster the ship', trail.fast[1] > 25 && Math.abs(trail.fast[0]) < 3 && trail.slow[1] > 5 && trail.slow[1] < trail.fast[1] * 0.7, JSON.stringify(trail));
  }
  await page.keyboard.press('3'); await run(2); const fish = await at();
  await page.screenshot({ path: 'test/out/blockade-torps.png' });
  await page.mouse.down(); await run(3); await page.mouse.up();
  check('3 is torpedoes, out of the spyglass', fish.torp && !fish.scope);
  await page.keyboard.press('m'); await run(4); await page.mouse.click(480, 200); await page.keyboard.press('m'); await run(4);
  check('the large chart sets a course', (await page.textContent('#warn')).includes('自动航行'));
  await page.keyboard.press('Escape'); await page.waitForFunction(() => blockade.mode === 'pause');
  await page.click('#on'); check('Escape stops and the button goes on', (await at()).mode === 'play');
  await page.evaluate(() => { const { sim } = blockade; for (const s of sim.ships) if (s.team) sim.hurt(s, 1e9, 0); run(200); });
  check('all sunk is a win with three stars at most', (await at()).mode === 'done' && (await page.textContent('#result')) === '胜利' && /★/.test(await page.textContent('#stars')));
  await page.click('#again'); await page.evaluate(() => { blockade.stop(); blockade.sim.hurt(blockade.sim.ships[0], 1e9, 1); run(200); });
  check('the player alone and sunk is a loss', (await page.textContent('#result')) === '失败');
  await page.click('#other'); check('back to the settings', (await at()).mode === 'title');
  {
    // The carrier: 2 launches, the mouse steers, a click begins the run and the next lets go, F calls them back.
    await page.click('#kinds button:nth-child(4)'); await page.click('[data-mode=duel]'); await page.click('#sizes button:nth-child(1)'); await page.click('#start');
    await page.waitForFunction(() => blockade.mode === 'play'); await page.evaluate(() => { blockade.stop(); globalThis.wing = () => { const q = blockade.sim.air.squads.find((s) => s.by === 0); return q && { what: q.what, planes: q.planes, run: q.run, home: q.home, yaw: q.yaw, speed: q.speed, x: q.x, z: q.z }; }; });
    const wing = () => page.evaluate(() => wing());
    check('five a side with a carrier when one is picked', await page.evaluate(() => [0, 1].every((t) => blockade.sim.alive(t).filter((s) => s.kind === 'cv').length === 1 && blockade.sim.alive(t).length === 5)));
    await page.keyboard.press('2'); await run(60); const up = await wing();
    await page.mouse.move(400, 300); await page.mouse.move(700, 300); await run(40); const right = await wing();
    await page.keyboard.down('a'); await run(40); await page.keyboard.up('a'); const back = await wing();
    await page.keyboard.down('w'); await run(20); await page.keyboard.up('w'); const fast = await wing();
    check('2 sends torpedo planes, the mouse and A turn them, W is faster', up.what === 'torp' && up.planes === 9 && right.yaw > up.yaw + 0.2 && back.yaw < right.yaw - 0.2 && fast.speed > back.speed + 3 && await page.evaluate(() => blockade.want.bell === 5));
    await run(20); await page.mouse.down(); await page.mouse.up(); await run(30); const going = await wing(); await page.screenshot({ path: 'test/out/blockade-planes.png' });
    await page.mouse.down(); await page.mouse.up(); await run(3); const let3 = await wing();
    check('a click begins the run, the next one lets three go', going.run > 0 && let3.planes === 6 && !let3.run && await page.evaluate(() => blockade.sim.torps.filter((t) => t.by === 0).length === 3));
    await page.keyboard.press('f'); await run(3); const eye = await page.evaluate(() => { const e = blockade.view.eye, s = blockade.sim.ships[0]; return Math.hypot(e.x - s.x, e.z - s.z); });
    check('F calls them home and the view goes back to the ship', !(await wing())?.run && eye < 60, eye.toFixed(0));
    await page.keyboard.press('Escape'); await page.click('#quit'); await page.click('[data-mode=few]'); await page.click('#sizes button:nth-child(1)');
  }
  {
    const over = [];
    for (const [width, height] of [[1024, 600], [1280, 720], [1920, 1080]]) {
      await page.setViewportSize({ width, height }); await page.evaluate(() => { blockade.start(1); blockade.stop(); run(2); });
      over.push(...await page.evaluate(() => { const box = (id) => document.getElementById(id).getBoundingClientRect(), all = ['me', 'belt', 'mini', 'top', 'side'].map((i) => [i, box(i)]), bad = []; for (const [a, r] of all) { if (r.left < 0 || r.right > innerWidth || r.bottom > innerHeight) bad.push(`${innerWidth}: ${a} off`); for (const [b, q] of all) if (a < b && r.left < q.right && q.left < r.right && r.top < q.bottom && q.top < r.bottom) bad.push(`${innerWidth}: ${a} over ${b}`); } return bad; }));
    }
    check('nothing on the screen covers anything else', !over.length, over.join(', '));
  }
  const phone = await browser.newPage({ ...devices['iPhone 13'], defaultBrowserType: undefined });
  await phone.goto(url); check('a phone is told to use a computer', (await phone.textContent('#title')).includes('请在电脑上玩'));
  check('nothing went wrong', !wrong.length, wrong.join(' | '));
  await browser.close();
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
