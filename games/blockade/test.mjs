// The sea battle: the rules on their own, then the page with keys and mouse.
// Needs `bun build.mjs --blockade` first. `rules`, `page`, `bridge`, `touch`, `pad` or `words` runs one part.
import { pick, settings, shut } from '../../test/menu-way.mjs';
import { chromium } from '../../shared/tools/browser.mjs';
import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { plug } from '../../test/gamepad.mjs';

mkdirSync('dist/out', { recursive: true });
let failures = 0;
const only = process.argv[2];
const part = (name) => !only || only === name;
/** Playwright does not wait until the page has heard of it. */
const wheel = async (page, x, y) => { await page.evaluate(() => { globalThis.turned = new Promise((f) => addEventListener('wheel', () => setTimeout(f), { once: true, capture: true })); }); await page.mouse.wheel(x, y); await page.evaluate(() => globalThis.turned); };
// `run(n)` is n pictures of 1/30 s, of which only the last is drawn: where a processor draws, that is nearly all the time it takes.
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };

if (part('rules')) {
  const bundle = await build({ stdin: { contents: "export * from './games/blockade/src/sim';export * from './games/blockade/src/data';export * from './games/blockade/src/chart';export { glide } from './games/blockade/src/air'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
  const air = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
  const { Sim, idle, HULL, KNOT, KINDS, CHARTS, DUELS, FEWS, FULL, STOP, HZ, KM, EDGE, ROUND, SKILL } = air;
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
      for (const k of it.skills) k.left = 0;
      for (let i = 0; i < HZ * 36; i++) {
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
      check(`${what}: takes off, attacks, hits and comes home`, a.all.filter((e) => e.e === 'takeoff').length === 1 && a.all.some((e) => e.e === 'drop' && e.what === what) && a.hits > 0 && a.it.hp < a.it.max && !a.sim.air.squads.length && h.ready[what] === SQUAD.hangar, `${a.hits} hits, ${Math.round(a.it.max - a.it.hp)} damage, ${JSON.stringify([h.ready, a.sim.air.squads.length, a.lost, a.all.filter((e) => e.e === 'drop').length])}`);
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
      while (!sim.over && sim.tick < (ROUND + 5) * HZ) { sim.step({}); for (const s of sim.ships) if (![s.x, s.z, s.yaw, s.hp, s.speed].every(Number.isFinite) || Math.max(Math.abs(s.x), Math.abs(s.z)) > EDGE || s.hp > s.max + 1) bad ||= `${s.id} at ${sim.tick}`; }
      check(`${mode}: ends by itself with a winner`, sim.over && !bad && (!sim.alive(0).length || !sim.alive(1).length || sim.left <= 0), `${(sim.tick / HZ / 60).toFixed(1)} min ${bad}`);
    }
  }
  check('ranges make sense', KINDS.every((k) => k === 'cv' || HULL[k].seen < HULL[k].guns.range && HULL[k].guns.range < 20 * KM));
}

if (part('page')) {
  const url = pathToFileURL('dist/blockade/index.html').href, wrong = [];
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
  page.on('pageerror', (e) => wrong.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') wrong.push(m.text()); });
  await page.goto(url); await page.waitForFunction(() => globalThis.ready);
  {
    // By keyboard alone: another flag, another coat, and back.
    await page.keyboard.press('e'); await page.keyboard.press('e');
    await page.focus('#flags button:nth-child(21)'); await page.keyboard.press('ArrowRight');
    await page.keyboard.press('e'); await page.focus('#paints button:nth-child(23)'); await page.keyboard.press('ArrowRight');
    await page.screenshot({ path: 'dist/out/blockade-dress.png' });
    await page.keyboard.press('q'); await page.keyboard.press('q'); await page.keyboard.press('q');
    check('a flag and a coat can be picked, and are kept', await page.evaluate(() => { const k = JSON.stringify({ ...localStorage }); return blockade.mode === 'title' && k.includes('shark') && k.includes('squirrel'); }));
  }
  await pick(page, '#kinds button:nth-child(1)'); await pick(page, '#modes [data-value=few]'); await pick(page, '#sizes button:nth-child(1)');
  await page.click('#start');
  await page.waitForFunction(() => blockade.mode === 'play');
  check('the round is what was picked', await page.evaluate(() => { const { sim } = blockade; return sim.ships[0].kind === 'dd' && sim.alive(0).length === 1 && sim.alive(1).length === 4; }));
  // From here the clock is ours, so that a slow computer makes no difference.
  await page.evaluate(() => { blockade.stop(); globalThis.run = (n) => { const { stage } = blockade.view, draw = stage.render; stage.render = () => {}; for (let i = 0; i < n; i++) { if (i === n - 1) stage.render = draw; blockade.frame(1 / 30); } stage.render = draw; }; });
  const run = (n) => page.evaluate((k) => run(k), n), at = () => page.evaluate(() => { const s = blockade.sim.ships[0]; return { yaw: s.yaw, speed: s.speed, bell: blockade.want.bell, u: blockade.cam.u, v: blockade.cam.v, far: blockade.cam.far, ammo: blockade.want.ammo, torp: blockade.want.torp, shots: s.did.shots, mode: blockade.mode }; });
  await run(60); await page.keyboard.press('s'); await page.keyboard.press('s');
  const slow = await at(); await page.keyboard.down('d'); await run(60); await page.keyboard.up('d');
  const turned = await at();
  check('S takes the bell down and D turns right', slow.bell === 3 && turned.yaw > slow.yaw + 0.05, `${turned.yaw.toFixed(2)}`);
  {
    // The picture never turns: north is up, the tilt stays, whatever the ship and the mouse do.
    const seen = () => page.evaluate(() => { const V = blockade.view, h = innerWidth / innerHeight, [a, b] = [V.under(-0.5, 0, h), V.under(0.5, 0, h)], [c, d] = [V.under(0, -0.5, h), V.under(0, 0.5, h)]; return { across: [b[0] - a[0], b[1] - a[1]], up: [d[0] - c[0], d[1] - c[1]], aim: blockade.aim && [blockade.aim.x, blockade.aim.z], u: V.under(blockade.cam.u, blockade.cam.v, h), ship: [blockade.view.poses[0].x, blockade.view.poses[0].z] }; });
    const flat = (q) => q.across[0] > 50 && Math.abs(q.across[1]) < 0.5 && q.up[1] < -50 && Math.abs(q.up[0]) < 0.5;
    await page.mouse.move(700, 200); await run(40); const right = await seen(); await page.mouse.move(250, 450); await run(40); const left = await seen();
    check('the picture is fixed: north stays up however one steers and points', flat(right) && flat(left) && (await page.evaluate(() => document.pointerLockElement)) === null);
    check('the guns aim at the place on the sea under the mouse', [right, left].every((q) => q.aim && Math.hypot(q.aim[0] - q.u[0], q.aim[1] - q.u[1]) < 12) && right.aim[0] > right.ship[0] + 30 && left.aim[0] < left.ship[0] - 30 && right.aim[1] < left.aim[1] - 60, JSON.stringify([right.aim, left.aim]));
  }
  const before = await at(); await wheel(page, 0, 100); await page.waitForFunction(() => blockade.cam.zoom > 1); await run(40); const wider = await at(); await wheel(page, 0, -100); await page.waitForFunction(() => blockade.cam.zoom === 1); await run(40);
  await page.keyboard.press('2'); await run(1); const armour = await at();
  check('the wheel shows more, 2 is armour piercing', wider.far > before.far * 1.2 && armour.ammo === 'ap', JSON.stringify([before, wider, armour]));
  {
    // A foe that steams across: near the mark in front of it the guns take exactly that, and X keeps them on it.
    const got = await page.evaluate(() => {
      const { sim, view, cam } = blockade, f = sim.ships.find((s) => s.team), s = sim.ships[0], was = sim.chart.height; sim.chart.height = () => -30;
      const put = () => { Object.assign(f, { x: s.x + 40, z: s.z - 150, yaw: Math.PI / 2, speed: 6, seen: 30, alive: true, hp: f.max }); s.hp = s.max; };
      put(); run(1);
      const far = () => Math.hypot(blockade.aim.x - blockade.aim.lead.x, blockade.aim.z - blockade.aim.lead.z);
      // Where on the screen the mark is.
      const find = () => { let best = [9e9]; for (let u = -1; u <= 1; u += 0.02) for (let v = -1; v <= 1; v += 0.02) { const [x, z] = view.under(u, v, innerWidth / innerHeight), d = Math.hypot(x - blockade.aim.lead.x, z - blockade.aim.lead.z); if (d < best[0]) best = [d, u, v]; } return best; };
      const [x, z] = [f.x, f.z]; for (let i = 0; i < 12; i++) { let best = [9e9]; for (let u = -1; u <= 1; u += 0.04) for (let v = -1; v <= 1; v += 0.04) { const p = view.under(u, v, innerWidth / innerHeight), d = Math.hypot(p[0] - x - 8, p[1] - z); if (d < best[0]) best = [d, u, v]; } cam.u = best[1]; cam.v = best[2]; put(); run(1); if (blockade.aim.lead) break; }
      const seen = !!blockade.aim.lead; for (let i = 0; i < 8; i++) { const [, u, v] = find(); cam.u = u; cam.v = v; put(); run(1); }
      const snap = seen && blockade.aim.auto && far() < 0.01, ahead = blockade.aim.lead.x > f.x + 3; dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyX' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyX' })); cam.u = -0.9; cam.v = -0.5; put(); run(1);
      const held = blockade.aim.foe === f && blockade.aim.auto; dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyX' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyX' })); sim.chart.height = was; return { seen, snap, ahead, held };
    });
    check('the mark in front of a moving foe takes the guns, and X keeps them there', got.seen && got.snap && got.ahead && got.held, JSON.stringify(got));
  }
  await run(150);
  await page.mouse.down(); await run(2); await page.mouse.up(); const single = await at();
  check('a click fires', single.shots > armour.shots, `${single.shots}`);
  {
    // What is heard: the real recordings, near ones at once and clear, far ones late and dull.
    const heard = await page.evaluate(() => {
      const { sound, sim } = blockade, s = sim.ships[0], q = sim.ships.find((o) => o.kind === 'bb'), all = [], was = sound.hear;
      sound.hear = (name, how) => { all.push({ name, ...how }); };
      const shoot = (o, far) => { all.length = 0; sim.tick += 150; const at = blockade.view.poses[0]; const step = sim.step; sim.step = () => { sim.events = [{ e: 'shot', id: o.id, turret: 0, small: false, x: at.x + far, y: 2, z: at.z, yaw: 0 }]; }; run(1); sim.step = step; return all.filter((a) => ['dd', 'ca', 'bb', 'far'].includes(a.name)).map((a) => ({ ...a })); };
      const own = shoot(s, 0), near = shoot(q, 100), far = shoot(q, 700); sound.hear = was;
      return { own, near, far };
    });
    check('each calibre has its own gun, far ones are late, dull and quiet', heard.own[0].name === 'dd' && heard.own[0].wait < 0.05 && heard.near[0].name === 'bb' && heard.far.length === 1 && heard.far[0].name === 'far' && heard.far[0].wait > heard.near[0].wait + 1 && heard.far[0].dull < heard.near[0].dull / 4, JSON.stringify(heard.far));
  }
  {
    const trail = await page.evaluate(() => {
      const V = blockade.view, { sim } = blockade, s = sim.ships[0], HULL_KNOTS = 10, look = (speed) => { sim.chart.height = () => -30; for (let i = 0; i < 180; i++) { Object.assign(s, { yaw: 0, speed, x: 0 }); if (!i) { s.z = 200; run(1); V.smokes = []; } s.hp = s.max; s.alive = true; run(1); } const p = V.poses[0], m = V.smokes.filter((q) => q.id === 0 && q.t > 4); return m.reduce((a, q) => [a[0] + (q.x - p.x) / m.length, a[1] + (q.z - p.z) / m.length], [0, 0]); };
      const top = HULL_KNOTS, fast = look(top), slow = look(top * 0.4); return { fast, slow };
    });
    check('smoke lies astern, and the farther the faster the ship', trail.fast[1] > 25 && Math.abs(trail.fast[0]) < 3 && trail.slow[1] > 5 && trail.slow[1] < trail.fast[1] * 0.7, JSON.stringify(trail));
  }
  await page.keyboard.press('3'); await run(2); const fish = await at();
  await page.screenshot({ path: 'dist/out/blockade-torps.png' });
  await page.mouse.down(); await run(3); await page.mouse.up();
  check('3 is torpedoes, and a click launches them', fish.torp && await page.evaluate(() => blockade.sim.torps.some((t) => t.by === 0)));
  /* A warning of torpedoes would stand in place of the course. */ await page.evaluate(() => { blockade.sim.torps.length = 0; }); await page.keyboard.press('m'); await run(4); await page.mouse.click(480, 200); await page.keyboard.press('m'); await run(4);
  check('the large chart sets a course', (await page.textContent('#warn')).includes('自动航行'));
  await page.keyboard.press('Escape'); await page.waitForFunction(() => blockade.mode === 'paused');
  await page.click('#on'); check('Escape stops and the button goes on', (await at()).mode === 'play');
  await page.evaluate(() => { const { sim } = blockade; for (const s of sim.ships) if (s.team) sim.hurt(s, 1e9, 0); run(200); });
  check('all sunk is a win with three stars at most', (await at()).mode === 'done' && (await page.textContent('#result')) === '胜利' && /★/.test(await page.textContent('#stars')));
  await page.click('#again'); await page.evaluate(() => { blockade.stop(); blockade.sim.hurt(blockade.sim.ships[0], 1e9, 1); run(200); });
  check('the player alone and sunk is a loss', (await page.textContent('#result')) === '失败');
  await page.click('#other'); check('back to the settings', (await at()).mode === 'title');
  {
    // The carrier: 2 launches, the mouse steers, a click begins the run and the next lets go, F calls them back.
    await pick(page, '#kinds button:nth-child(4)'); await pick(page, '#modes [data-value=duel]'); await pick(page, '#sizes button:nth-child(1)'); await page.click('#start');
    await page.waitForFunction(() => blockade.mode === 'play'); await page.evaluate(() => { blockade.stop(); blockade.sim.chart.height = () => -30; globalThis.wing = () => { const q = blockade.sim.air.squads.find((s) => s.by === 0); return q && { what: q.what, planes: q.planes, run: q.run, home: q.home, yaw: q.yaw, speed: q.speed, x: q.x, z: q.z }; }; });
    const wing = () => page.evaluate(() => wing());
    check('five a side with a carrier when one is picked', await page.evaluate(() => [0, 1].every((t) => blockade.sim.alive(t).filter((s) => s.kind === 'cv').length === 1 && blockade.sim.alive(t).length === 5)));
    await page.keyboard.press('2'); await run(60); const up = await wing();
    await page.mouse.move(480, 300); await page.mouse.move(900, 330); await run(40); const right = await wing();
    await page.keyboard.down('a'); await run(40); await page.keyboard.up('a'); const back = await wing();
    await page.keyboard.down('w'); await run(20); await page.keyboard.up('w'); const fast = await wing();
    check('2 sends torpedo planes, the mouse and A turn them, W is faster', up.what === 'torp' && up.planes === 9 && right.yaw > up.yaw + 0.2 && back.yaw < right.yaw - 0.2 && fast.speed > back.speed + 3 && await page.evaluate(() => blockade.want.bell === 5));
    await run(20); await page.mouse.down(); await page.mouse.up(); await run(30); const going = await wing(); await page.screenshot({ path: 'dist/out/blockade-planes.png' });
    await page.mouse.down(); await page.mouse.up(); await run(3); const let3 = await wing();
    check('a click begins the run, the next one lets three go', going.run > 0 && let3.planes === 6 && !let3.run && await page.evaluate(() => blockade.sim.torps.filter((t) => t.by === 0).length === 3), JSON.stringify([going, let3]));
    await page.keyboard.press('f'); await run(3); await page.mouse.move(480, 300); await run(60); const eye = await page.evaluate(() => { const e = blockade.view.focus, s = blockade.sim.ships[0]; return Math.hypot(e.x - s.x, e.z - s.z); });
    check('F calls them home and the view goes back to the ship', !(await wing())?.run && eye < 60, eye.toFixed(0));
    await page.keyboard.press('Escape'); await page.click('#quit'); await pick(page, '#modes [data-value=few]'); await pick(page, '#sizes button:nth-child(1)');
  }
  {
    const over = [];
    for (const [width, height] of [[1024, 600], [1280, 720], [1920, 1080]]) {
      await page.setViewportSize({ width, height }); await page.evaluate(() => { blockade.start(1); blockade.stop(); run(2); });
      over.push(...await page.evaluate(() => { const box = (id) => document.getElementById(id).getBoundingClientRect(), all = ['me', 'belt', 'mini', 'top', 'side'].map((i) => [i, box(i)]), bad = []; for (const [a, r] of all) { if (r.left < 0 || r.right > innerWidth || r.bottom > innerHeight) bad.push(`${innerWidth}: ${a} off`); for (const [b, q] of all) if (a < b && r.left < q.right && q.left < r.right && r.top < q.bottom && q.top < r.bottom) bad.push(`${innerWidth}: ${a} over ${b}`); } return bad; }));
    }
    check('nothing on the screen covers anything else', !over.length, over.join(', '));
  }
  {
    // Nothing blinks: not the picture when it gets less sharp on a slow computer, and not the hint to send planes.
    const got = await page.evaluate(() => {
      const { view, sim } = (blockade.set.kind = 'cv', blockade.start(4), blockade.stop(), blockade), canvas = document.getElementById('stage'), gl = canvas.getContext('webgl2'), draw = view.draw, was = CanvasRenderingContext2D.prototype.fillText, px = new Uint8Array(4), empty = []; let wide = canvas.width, eased = 0, hints = 0, said = false;
      // What went before was slow too, so the engine may have found that less sharp does not help and leave it alone for a while. Another sharpness makes it begin anew.
      view.stage.sharp = 0.9; view.stage.ease(1); view.stage.sharp = 1; view.stage.resize(innerWidth, innerHeight); wide = canvas.width; run(1);
      CanvasRenderingContext2D.prototype.fillText = function (t, ...at) { if (this.canvas.id === 'marks' && /[123]/.test(t) && t.length > 6 && !/km/.test(t)) said = true; return was.call(this, t, ...at); };
      // Mostly without the drawing, which takes long here.
      for (let i = 0; i < 260; i++) { view.draw = i % 60 < 57 ? () => view.stage.look(view.eye) : draw; said = false; sim.ships[0].hp = sim.ships[0].max; run(1); hints += +said; if (canvas.width !== wide) { wide = canvas.width; eased++; gl.readPixels(gl.drawingBufferWidth >> 1, gl.drawingBufferHeight >> 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); empty.push(px[3] === 0); } }
      view.draw = draw; CanvasRenderingContext2D.prototype.fillText = was; return { eased, empty, hints };
    });
    check('nothing blinks', got.eased > 0 && !got.empty.includes(true) && got.hints === 260, JSON.stringify(got));
  }
  {
    // A big battle stays a few clear sounds at a time, and each of the player's own turrets is among them.
    const got = await page.evaluate(() => {
      blockade.set.kind = 'ca'; blockade.set.mode = 'duel'; blockade.start(7); blockade.stop();
      const { sound, sim, view } = blockade, s = sim.ships[0], hear = sound.hear, draw = view.draw, step = sim.step, at = []; let f = 0, shots = 0, own = 0, most = 0;
      view.draw = () => view.stage.look(view.eye); sound.hear = (name, how) => { if ((how?.loud ?? 1) >= 0.03) at.push(f / 30 + (how?.wait ?? 0)); if (name === 'ca' && how.loud > 0.9) own++; };
      sim.step = function (...a) { step.apply(this, a); shots += this.events.filter((e) => e.e === 'shot' && e.id === 0 && !e.small).length; };
      for (; f < 2100 && !sim.over; f++) { s.hp = s.max; blockade.want.fire = 2; run(1); }
      view.draw = draw; sound.hear = hear; sim.step = step;
      for (let t = 0; t < f / 30; t += 0.25) most = Math.max(most, at.filter((x) => x >= t && x < t + 1).length);
      return { shots, own, most, all: at.length };
    });
    check('in a big battle only a few sounds are heard at a time, the own guns always', got.shots > 5 && got.own === got.shots && got.all > 60 && got.most <= 12, JSON.stringify(got));
  }
  check('nothing went wrong', !wrong.length, wrong.join(' | '));
  await browser.close();
}

const ARGS = { args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] };
/** What is on the screen just now: nothing off it, nothing over anything else, nothing too small for a thumb. */
const crowded = (page) => page.evaluate(() => {
  const all = [...document.querySelectorAll('#pad [data-b], #stick, #mini, #top, #me, #did')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && e.dataset.b !== 'map').map((e) => [e.dataset.b || e.id, e.getBoundingClientRect(), 'b' in e.dataset]), bad = [];
  for (const [a, r, b] of all) {
    if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) bad.push(`${a} off`);
    if (b && Math.min(r.width, r.height) < 42) bad.push(`${a} small`);
    for (const [c, q] of all) if (a < c && r.left < q.right - 1 && q.left < r.right - 1 && r.top < q.bottom - 1 && q.top < r.bottom - 1) bad.push(`${a} over ${c}`);
  }
  return bad;
});
const own = (page) => page.evaluate(() => { blockade.stop(); globalThis.run = (n) => { const { stage } = blockade.view, draw = stage.render; stage.render = () => {}; for (let i = 0; i < n; i++) { if (i === n - 1) stage.render = draw; blockade.frame(1 / 30); } stage.render = draw; }; globalThis.wing = () => { const q = blockade.sim.air.squads.find((s) => s.by === 0 && !s.home); return q && { what: q.what, planes: q.planes, run: q.run, yaw: q.yaw, speed: q.speed }; }; });

if (part('bridge')) {
  // From behind the ship with keys and mouse, and what must not blink.
  const wrong = [], browser = await chromium.launch(ARGS), page = await browser.newPage({ viewport: { width: 960, height: 600 } });
  page.on('pageerror', (e) => wrong.push(e.message));
  await page.goto(pathToFileURL('dist/blockade/index.html').href); await page.waitForFunction(() => globalThis.ready); await own(page);
  const run = (n) => page.evaluate((k) => run(k), n), wing = () => page.evaluate(() => wing());
  {
    // The white water astern and the smoke over the funnels go on evenly, and do not come in puffs that blink.
    const got = await page.evaluate(() => {
      blockade.set.kind = 'ca'; blockade.start(7); blockade.stop();
      const { view, sim, half } = blockade, s = sim.ships[0], render = view.stage.render, sums = { water: [], smoke: [] }, was = {}; sim.chart.height = () => -30;
      for (const q of sim.ships) if (q.id) Object.assign(q, { x: 400, z: 400 });
      Object.assign(s, { x: 0, z: 0, yaw: 0 }); let now = {};
      view.stage.render = () => {}; for (const k of ['water', 'smoke']) { was[k] = view[k].put; view[k].put = function (c) { const o = view.poses[0], at = k === 'water' ? 17.5 : 3.6; if (c.w < 12) now[k] += c.fade * c.w * c.h * Math.max(0, 1 - (Math.hypot(c.x - o.x, c.z - o.z - at) / 5) ** 2); return was[k].call(this, c); }; }
      for (let i = 0; i < 300; i++) { now = { water: 0, smoke: 0 }; s.hp = s.max; blockade.frame(1 / 60); if (i > 180) for (const k in now) sums[k].push(now[k]); }
      view.stage.render = render; for (const k in was) view[k].put = was[k];
      // How far each swings from its own course over half a second, as a share of all there is.
      return Object.fromEntries(Object.entries(sums).map(([k, v]) => { let most = 0; for (let i = 15; i < v.length - 15; i++) { const m = v.slice(i - 15, i + 16).reduce((a, b) => a + b) / 31; most = Math.max(most, Math.abs(v[i] - m) / m); } return [k, +most.toFixed(3)]; }));
    });
    check('the white water and the smoke do not blink', got.water < 0.045 && got.smoke < 0.03, JSON.stringify(got));
    // A number that is none makes a graphics card show a whole puff at once. That was how the end of the smoke blinked, on the title as well.
    const odd = await page.evaluate(() => {
      const { view } = blockade, render = view.stage.render, kinds = ['water', 'smoke', 'air', 'mist'], was = {}, bad = {}, seen = {}; view.stage.render = () => {};
      for (const k of kinds) { was[k] = view[k].put; view[k].put = function (c) { seen[k] = (seen[k] ?? 0) + 1; if (![c.x, c.y, c.z, c.w, c.h, c.fade ?? 1, c.turn ?? 0].every(Number.isFinite) || c.fade < 0 || c.fade > 1.001) bad[k] = (bad[k] ?? 0) + 1; return was[k].call(this, c); }; }
      const all = {}; for (const mode of ['title', 'battle']) { if (mode === 'title') document.querySelector('#quit').click(); else { blockade.start(7); blockade.stop(); } for (let i = 0; i < 900; i++) blockade.frame(1 / 60); all[mode] = [blockade.mode, { ...bad }, { ...seen }]; for (const o of [bad, seen]) for (const k in o) delete o[k]; }
      view.stage.render = render; for (const k in was) view[k].put = was[k]; return all;
    });
    check('no puff is ever without a number for how thick it is', odd.title[0] === 'title' && odd.battle[0] !== 'title' && odd.title[2].smoke > 1000 && odd.battle[2].smoke > 1000 && !Object.keys(odd.title[1]).length && !Object.keys(odd.battle[1]).length, JSON.stringify(odd));
  }
  {
    // V, the mouse turns the view round the ship, the middle of the picture is where the guns point.
    // A browser without windows that holds the mouse reports each move of a test there and back again, so here it is not held, as in a frame that forbids it.
    await page.evaluate(() => { Element.prototype.requestPointerLock = undefined; });
    await page.setViewportSize({ width: 1280, height: 720 }); await page.evaluate(() => { blockade.set.kind = 'ca'; blockade.start(5); blockade.stop(); run(10); });
    const eye = () => page.evaluate(() => { const { view, cam, set, aim, sim, pointed } = blockade, e = view.eye, s = sim.ships[0], p = pointed(); return { eyes: set.eyes, y: e.y, fov: e.fov, yaw: cam.yaw, pitch: cam.pitch, at: Math.atan2(p[0] - s.x, -(p[1] - s.z)), aim: aim && Math.atan2(aim.x - s.x, -(aim.z - s.z)), bell: blockade.want.bell, off: Math.hypot(e.x - s.x, e.z - s.z)  }; });
    const before = await eye(); await page.keyboard.press('v'); await run(3); const on = await eye();
    check('V goes behind the ship and still aims at the same place', before.eyes === 'high' && on.eyes === 'behind' && on.y < 40 && on.off > 35 && on.off < 90 && Math.abs(on.at - before.at) < 0.1, JSON.stringify([before, on]));
    await page.mouse.move(600, 400); await page.mouse.move(800, 400); await run(3); const right = await eye(); check('the mouse turns the view, and the guns are meant for the middle', right.yaw > on.yaw + 0.25 && (Math.abs(right.at - right.yaw) < 0.12), `${on.yaw.toFixed(2)} ${right.yaw.toFixed(2)} ${right.at.toFixed(2)}`);
    {
      // All the way round nothing is locked to a turret: the ship is seen whole, below the middle, and the place in the middle stays free.
      const round = await page.evaluate(() => { const { view, cam, sim } = blockade, out = []; sim.chart.height = () => -30; for (const kind of ['dd', 'ca', 'bb', 'cv']) { blockade.set.kind = kind; blockade.start(5); blockade.stop(); blockade.sim.chart.height = () => -30; for (let a = 0; a < 6.2; a += 0.52) { cam.yaw = blockade.sim.ships[0].yaw + a; cam.pitch = -0.05; run(2); const p = view.poses[0], long = { dd: 12, ca: 19, bb: 26, cv: 28 }[kind] * 0.9, top = { dd: 3, ca: 4.4, bb: 6.3, cv: 5.6 }[kind] * 1.8, at = [-1, 0, 1].map((f) => view.stage.spot(p.x + Math.sin(p.yaw) * long * f, f ? 1 : top, p.z - Math.cos(p.yaw) * long * f)); if (at.some((q) => !q || q[0] < 0 || q[0] > innerWidth || q[1] < innerHeight * 0.5 || q[1] > innerHeight)) out.push([kind, a.toFixed(1), at.map((q) => q?.map(Math.round))]); } } return out; });
      check('all the way round one sees the whole ship below the middle', !round.length, JSON.stringify(round));
      // An island behind the ship lifts the view and does not hide it.
      const hill = await page.evaluate(() => { const { view, sim } = blockade; run(5); const low = view.eye.y; blockade.sim.chart.height = () => 40; for (let i = 0; i < 20; i++) blockade.look(1 / 30); const high = view.eye.y; blockade.sim.chart.height = () => -30; return [low, high]; });
      check('the view goes over an island', hill[0] < 40 && hill[1] > 42, JSON.stringify(hill));
      await page.evaluate(() => { blockade.set.kind = 'ca'; blockade.start(5); blockade.stop(); run(10); });
    }
    await wheel(page, 0, -100); await run(30); const glass = await eye(); await page.keyboard.press('z'); await run(30); const closer = await eye(); check('the wheel and Z enlarge', glass.fov < on.fov / 1.9 && closer.fov < glass.fov / 1.9, `${on.fov} ${glass.fov} ${closer.fov}`);
    const duel = await page.evaluate(() => { const { sim, cam, want, towards } = blockade, s = sim.ships[0], f = sim.ships.find((q) => q.team && q.kind === 'bb'); sim.chart.height = () => -30; cam.glass = 1; const hp = f.hp; for (const q of sim.ships) if (q !== s && q !== f) Object.assign(q, { x: 420, z: 420 });
      const { stage } = blockade.view, draw = stage.render; stage.render = () => {};
      for (let i = 0; i < 260; i++) { Object.assign(f, { x: s.x + 60, z: s.z - 120, yaw: 1.2, speed: 3, seen: 30 }); f.fires = []; s.hp = s.max; const l = sim.lead(s, f, blockade.speed.ca), [yaw, pitch] = towards(l.x, l.z); cam.yaw = yaw + 0.008; cam.pitch = pitch; want.fire = i > 120 ? 2 : 0; run(1); } stage.render = draw; return { auto: blockade.aim.auto, foe: blockade.aim.foe === f, dealt: Math.round(hp - f.hp), hits: s.did.hits }; });
    check('from behind shells hit what the middle is on', duel.auto && duel.foe && duel.hits > 0, JSON.stringify(duel)); await page.screenshot({ path: 'dist/out/blockade-bridge.png' });
    await page.keyboard.press('Escape'); await settings(page); await page.click('[data-eyes=high]'); await shut(page); await page.click('#on'); await run(2); const back = await eye(); await page.keyboard.press('Escape'); await settings(page); await page.click('[data-eyes=behind]'); await shut(page); await page.click('#quit');
    const kept = await page.evaluate(() => [document.querySelector('[data-eyes=behind]').getAttribute('aria-pressed'), blockade.set.eyes]); check('the settings have the choice, too, and it is kept', back.eyes === 'high' && back.y > 200 && kept[0] === 'true' && kept[1] === 'behind', JSON.stringify(kept));
    await page.mouse.move(500, 300); await page.evaluate(() => { blockade.set.kind = 'cv'; blockade.start(3); blockade.stop(); run(10); }); await page.keyboard.press('2'); await run(40); const up = await page.evaluate(() => { const q = blockade.sim.air.squads.find((s) => s.by === 0), e = blockade.view.eye; return { yaw: q.yaw, d: Math.hypot(e.x - q.x, e.z - q.z), over: e.y - q.y }; });
    await page.mouse.move(760, 300); await run(50); const turned = await wing(); await page.mouse.down(); await page.mouse.up(); await run(25); const going = await wing(); await page.mouse.down(); await page.mouse.up(); await run(3); const let3 = await wing(); await page.screenshot({ path: 'dist/out/blockade-cockpit.png' });
    check('one flies from behind the planes: they go where one looks, attack and drop', up.d > 20 && up.d < 50 && up.over > 0 && turned.yaw > up.yaw + 0.25 && going.run > 0 && let3.planes === 6, JSON.stringify([up, turned, going, let3]));
    await page.keyboard.press('f'); await run(5); const home = await eye(); check('F brings one back behind the ship', home.off > 35 && home.off < 100 && home.y < 45, JSON.stringify(home)); await page.keyboard.press('v'); await run(2);
  }
  check('bridge: nothing went wrong', !wrong.length, wrong.join(' | ')); await browser.close();
}

if (part('touch')) {
  // From the title to the end with two thumbs alone.
  const wrong = [], browser = await chromium.launch(ARGS), context = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }), page = await context.newPage(), cdp = await context.newCDPSession(page), down = new Map();
  page.on('pageerror', (e) => wrong.push(e.message));
  await page.goto(pathToFileURL('dist/blockade/index.html').href); await page.waitForFunction(() => globalThis.ready);
  const send = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...down].map(([id, [x, y]]) => ({ id, x, y })) });
  const put = async (id, x, y) => { const was = down.has(id); down.set(id, [x, y]); await send(was ? 'touchMove' : 'touchStart'); }, lift = async (id) => { down.delete(id); await send('touchEnd'); };
  const run = (n) => page.evaluate((k) => run(k), n), at = () => page.evaluate(() => { const s = blockade.sim.ships[0]; return { yaw: s.yaw, u: blockade.cam.u, v: blockade.cam.v, zoom: blockade.cam.zoom, far: blockade.cam.far, bell: blockade.want.bell, ammo: blockade.want.ammo, torp: blockade.want.torp, wide: blockade.want.wide, shots: s.did.shots, mode: blockade.mode, control: s.control, used: s.skills.map((k) => k.on > 0) }; });
  const tap = async (b) => { await page.tap(`#pad [data-b=${b}]`); await run(2); };
  await pick(page, '#flags button:nth-child(5)');
  await pick(page, '#kinds button:nth-child(2)'); await pick(page, '#modes [data-value=few]'); await pick(page, '#sizes button:nth-child(1)'); await page.tap('#start'); await page.waitForFunction(() => blockade.mode === 'play'); await own(page);
  await run(20); const first = await at();
  await put(1, 90, 300); await put(1, 134, 300); await run(70); const turned = await at();
  await put(2, 560, 200); await put(2, 640, 200); await run(2); const looked = await at(); await lift(1); await lift(2);
  check('touch: the left thumb steers while the right one aims', turned.yaw > first.yaw + 0.05 && looked.u > first.u + 0.1, `${turned.yaw.toFixed(2)}`);
  await tap('less'); await tap('less'); const slow = await at(); await tap('more'); const faster = await at();
  check('touch: two buttons for the bells', slow.bell === 3 && faster.bell === 4);
  const near = await at(); await tap('zoom'); const nearer = await at();
  check('touch: one button shows more or less', nearer.zoom !== near.zoom && !(await crowded(page)).length, (await crowded(page)).join(', '));
  {
    // A tap on a foe locks it, wherever the thumb goes on to.
    const spot = await page.evaluate(() => { const { sim, view } = blockade, f = sim.ships.find((s) => s.team), s = sim.ships[0]; sim.chart.height = () => -30; globalThis.still = () => { Object.assign(f, { x: s.x + 30, z: s.z - 90, yaw: Math.PI / 2, speed: 0, seen: 30 }); s.hp = s.max; }; blockade.cam.u = blockade.cam.v = 0; for (let i = 0; i < 40; i++) { still(); run(1); } let best = [9e9]; for (let u = -1; u <= 1; u += 0.02) for (let v = -1; v <= 1; v += 0.02) { const p = view.under(u, v, innerWidth / innerHeight), d = Math.hypot(p[0] - f.x, p[1] - f.z); if (d < best[0]) best = [d, u, v]; } return [(best[1] + 1) / 2 * innerWidth, (1 - best[2]) / 2 * innerHeight]; });
    await page.touchscreen.tap(...spot); await page.evaluate(() => { still(); run(2); }); const foe = await page.evaluate(() => { const { sim, aim } = blockade; return !!aim.foe && aim.auto && aim.foe === sim.ships.find((s) => s.team) || JSON.stringify([aim, sim.ships[0].alive, sim.ships.filter((s) => s.team).map((s) => [s.x, s.z, s.seen, s.alive])]); });
    check('touch: a tap on a ship locks it', foe === true, JSON.stringify(spot) + foe); await tap('lock');
  }
  await page.evaluate(() => { for (const t of blockade.sim.ships[0].turrets) t.load = 0; }); await run(120);
  await tap('fire'); await run(3); const salvo = await at(); check('touch: the button fires all that bear', salvo.shots - nearer.shots >= 3, `${salvo.shots - nearer.shots}`);
  await tap('k1'); const armour = await at(); await tap('k2'); const fish = await at(); await tap('k2'); const wide = await at();
  check('touch: the icons pick shells and torpedoes', armour.ammo === 'ap' && fish.torp && wide.wide !== fish.wide);
  await tap('k3'); await tap('k4'); const calls = await at(); check('touch: damage control and abilities', calls.control > 0 && calls.used[0]);
  await tap('map'); const open = await page.isVisible('#chart'); await page.evaluate(() => { blockade.sim.torps.length = 0; }); await page.tap('#chart canvas', { position: { x: 150, y: 120 } }); await run(2);
  check('touch: the small map opens, and a tap sets a course', open && !(await page.isVisible('#chart')) && (await page.textContent('#warn')).includes('自动航行') && !/[A-Z]/.test(await page.textContent('#warn')), await page.textContent('#warn') + (await at()).mode);
  await page.screenshot({ path: 'dist/out/blockade-phone.png' });
  await tap('pause'); check('touch: pause, without a word about keys', (await at()).mode === 'paused' && !/单击|Shift|Esc/.test(await page.innerText('#paused')));
  await page.tap('#quit'); await pick(page, '#kinds button:nth-child(4)'); await page.tap('#start'); await page.waitForFunction(() => blockade.mode === 'play'); await own(page);
  await run(5); await tap('k1'); await run(50); const up = await page.evaluate(() => wing());
  await put(1, 90, 300); await put(1, 136, 300); await run(40); await lift(1); const right = await page.evaluate(() => wing());
  await tap('fire'); await run(25); const going = await page.evaluate(() => wing()), crowd = await crowded(page); await tap('fire'); const dropped = await page.evaluate(() => wing());
  await page.screenshot({ path: 'dist/out/blockade-phone-planes.png' }); await tap('home'); const back = await page.evaluate(() => wing());
  check('touch: planes take off, turn, attack, drop and come back', up?.what === 'torp' && right.yaw > up.yaw + 0.2 && going.run > 0 && dropped.planes === up.planes - 3 && !back && !crowd.length, JSON.stringify([up, right, going, dropped, back, crowd]));
  {
    // The same from behind the ship and the planes.
    const see = () => page.evaluate(() => ({ eyes: blockade.set.eyes, yaw: blockade.cam.yaw, fov: blockade.view.eye.fov, ship: blockade.sim.ships[0].yaw, lock: blockade.aim?.foe?.team === 1 && blockade.aim.auto, shots: blockade.sim.ships[0].did.shots }));
    await tap('eyes'); await tap('k2'); await run(45); const a = await page.evaluate(() => wing()); await put(1, 90, 300); await put(1, 136, 300); await run(35); await lift(1); const b = await page.evaluate(() => wing()), v = await see(), over = await crowded(page); await tap('fire'); await run(25); await tap('fire'); const c = await page.evaluate(() => wing());
    check('touch: from behind, planes follow the left thumb and the view follows them', v.eyes === 'behind' && b.yaw > a.yaw + 0.2 && Math.abs(v.yaw - b.yaw) < 0.4 && c.planes === a.planes - 3 && !over.length, JSON.stringify([a, b, v, c, over]));
    await page.evaluate(() => { blockade.set.kind = 'ca'; blockade.start(2); blockade.stop(); run(10); }); const one = await see();
    await put(2, 560, 200); await put(2, 640, 200); await run(2); await lift(2); const two = await see(); await tap('zoom'); await run(30); const three = await see(); for (let i = 0; i < 3; i++) await tap('zoom'); await run(30);
    const at = await page.evaluate(() => { const { sim, view, cam } = blockade, s = sim.ships[0], f = sim.ships.find((q) => q.team); sim.chart.height = () => -30; globalThis.still = () => { Object.assign(f, { x: s.x + 40, z: s.z - 110, yaw: 1.5, speed: 0, seen: 30 }); s.hp = s.max; for (const q of sim.ships) if (q !== s && q !== f) Object.assign(q, { x: 420, z: 420 }); }; cam.yaw = 0.15; cam.pitch = -0.05; for (let i = 0; i < 4; i++) { still(); run(1); } return view.stage.spot(f.x, 2, f.z); });
    await page.touchscreen.tap(...at); await page.evaluate(() => { for (const t of blockade.sim.ships[0].turrets) t.load = 0; for (let i = 0; i < 150; i++) { still(); run(1); } }); const four = await see(); await tap('fire'); await run(3); const five = await see(); await page.screenshot({ path: 'dist/out/blockade-phone-bridge.png' });
    check('touch: from behind, the right thumb looks round, a tap locks, the button fires', two.yaw > one.yaw + 0.15 && three.fov < one.fov / 1.9 && four.lock && five.shots > four.shots, JSON.stringify([one, two, three, four, five]));
    await tap('eyes'); check('touch: and back again', (await see()).eyes === 'high');
  }
  await page.evaluate(() => { const { sim } = blockade; for (const s of sim.ships) if (s.team) sim.hurt(s, 1e9, 0); run(200); });
  await page.tap('#again'); await page.waitForFunction(() => blockade.mode === 'play'); check('touch: on to another round', (await at()).mode === 'play');
  const bad = [];
  for (const [width, height] of [[667, 375], [844, 390], [360, 640], [390, 844], [820, 1180]]) for (const kind of ['bb', 'dd', 'cv']) { await page.setViewportSize({ width, height }); await page.evaluate((k) => { blockade.set.kind = k; blockade.start(1); blockade.stop(); run(2); }, kind); bad.push(...(await crowded(page)).map((b) => `${width}x${height} ${kind}: ${b}`)); }
  check('touch: nothing overlaps, sticks out or is too small, upright or on its side', !bad.length, bad.slice(0, 6).join(', '));
  check('touch: nothing went wrong', !wrong.length, wrong.join(' | ')); await browser.close();
}

if (part('pad')) {
  // From the title to the end with a gamepad alone.
  const wrong = [], browser = await chromium.launch(ARGS), page = await browser.newPage({ viewport: { width: 960, height: 600 } });
  page.on('pageerror', (e) => wrong.push(e.message));
  const pad = await plug(page, 'playstation');
  await page.goto(pathToFileURL('dist/blockade/index.html').href); await page.waitForFunction(() => globalThis.ready); await own(page);
  // Every step of the clock is ours here, too.
  pad.frames = null; const step = (n = 2) => page.evaluate((k) => run(k), n), ORDER = ['south', 'east', 'west', 'north', 'l1', 'r1', 'l2', 'r2', 'view', 'menu', 'l3', 'r3', 'up', 'down', 'left', 'right'];
  const hold = async (b, on = true) => { await page.evaluate(([i, v]) => { gamepad.buttons[i] = { pressed: v, value: +v }; }, [ORDER.indexOf(b), on]); await step(1); }, press = async (...all) => { for (const b of all) { await hold(b); await hold(b, false); } }, stick = async (x, y, right = false, n = 2) => { await page.evaluate(([x, y, at]) => { gamepad.axes[at] = x; gamepad.axes[at + 1] = y; }, [x, y, right ? 2 : 0]); await step(n); };
  const at = () => page.evaluate(() => { const s = blockade.sim.ships[0]; return { yaw: s.yaw, u: blockade.cam.u, v: blockade.cam.v, zoom: blockade.cam.zoom, far: blockade.cam.far, bell: blockade.want.bell, ammo: blockade.want.ammo, torp: blockade.want.torp, wide: blockade.want.wide, shots: s.did.shots, mode: blockade.mode, control: s.control, used: s.skills.map((k) => k.on > 0) }; });
  await page.evaluate(() => document.querySelector('#kinds button:nth-child(1)').focus()); await press('right'); await press('menu'); await page.evaluate(() => blockade.stop());
  check('pad: the cross picks a ship, and the menu button begins', (await at()).mode === 'play' && await page.evaluate(() => blockade.sim.ships[0].kind === 'ca'));
  await step(20); const a = await at(); await stick(1, 0, false, 70); const b = await at(); await stick(0, 0); await stick(0.8, 0, true, 15); const c = await at(); await stick(0, 0, true);
  check('pad: the left stick steers, the right one aims', b.yaw > a.yaw + 0.05 && c.u > b.u + 0.1);
  await press('down', 'down'); const slow = await at(); await press('up'); const up1 = await at(); check('pad: up and down are the bells', slow.bell === 3 && up1.bell === 4);
  const near = await at(); await press('l2'); const nearer = await at(); check('pad: one shoulder shows more or less', nearer.zoom !== near.zoom);
  await page.evaluate(() => { for (const t of blockade.sim.ships[0].turrets) t.load = 0; }); await step(120); await press('r2'); await step(3); const shot = await at();
  check('pad: the trigger fires all that bear', shot.shots - nearer.shots >= 3, `${shot.shots - nearer.shots}`);
  {
    const held = await page.evaluate(() => { const { sim, cam } = blockade, f = sim.ships.find((s) => s.team), s = sim.ships[0]; sim.chart.height = () => -30; globalThis.still = () => { Object.assign(f, { x: s.x + 10, z: s.z - 110, yaw: Math.PI / 2, speed: 0, seen: 30 }); s.hp = s.max; }; cam.u = 0; cam.v = 0.35; for (let i = 0; i < 40; i++) { still(); run(1); } return true; });
    await page.evaluate(() => still()); await press('r1'); await page.evaluate(() => { still(); run(2); }); const foe = await page.evaluate(() => blockade.aim.foe?.team === 1 && blockade.aim.auto); await press('r1');
    check('pad: the other shoulder locks the nearest foe', held && foe);
  }
  await press('right'); const armour = await at(); await press('right'); const fish = await at(); await press('right'); const wide = await at(); check('pad: left and right pick shells and torpedoes', armour.ammo === 'ap' && fish.torp && !fish.wide && wide.wide);
  await press('west', 'north'); const calls = await at(); check('pad: damage control and abilities', calls.control > 0 && calls.used[0]);
  check('pad: the belt shows its buttons', (await page.innerText('#belt')).includes('□') && !(await page.innerText('#belt')).includes('R\n'));
  await press('view'); const open = await page.isVisible('#chart'); await stick(0.7, -0.7, false, 14); await stick(0, 0); await page.screenshot({ path: 'dist/out/blockade-pad-chart.png' }); await page.evaluate(() => { blockade.sim.torps.length = 0; }); await press('south'); await step(2);
  check('pad: a course is set on the chart', open && !(await page.isVisible('#chart')) && (await page.textContent('#warn')).includes('Ⓛ'), await page.textContent('#warn'));
  await press('menu'); const stopped = await at(); await press('east'); check('pad: pause and back', stopped.mode === 'paused' && (await at()).mode === 'play');
  await page.evaluate(() => { blockade.set.kind = 'cv'; blockade.start(3); blockade.stop(); run(10); }); await press('right'); await press('r2'); await step(50); const up = await page.evaluate(() => wing());
  await stick(1, 0, false, 30); const right = await page.evaluate(() => wing()); await stick(0, 0); await hold('up'); await step(25); const fast = await page.evaluate(() => wing()); await hold('up', false); await step(20);
  await press('r2'); await step(25); const going = await page.evaluate(() => wing()); await press('r2'); await step(1); const dropped = await page.evaluate(() => wing()); await press('east'); await step(2); const back = await page.evaluate(() => wing());
  check('pad: planes take off, turn, speed up, attack, drop and come back', up?.what === 'torp' && right.yaw > up.yaw + 0.2 && fast.speed > up.speed + 3 && going.run > 0 && dropped.planes === up.planes - 3 && !back, JSON.stringify([up, right, fast, going, dropped, back]));
  {
    // Pressing the right stick goes behind the ship.
    const see = () => page.evaluate(() => { const { set, cam, sim, view } = blockade; return { eyes: set.eyes, yaw: cam.yaw, fov: view.eye.fov, ship: sim.ships[0].yaw, shots: sim.ships[0].did.shots }; });
    await press('r3'); await press('left'); await press('r2'); await step(50); const a = await page.evaluate(() => wing()); await stick(1, 0, false, 30); await stick(0, 0); const b = await page.evaluate(() => wing()), v = await see();
    check('pad: from behind, the left stick turns the planes and the view goes with them', v.eyes === 'behind' && !!a && b.yaw > a.yaw + 0.2 && Math.abs(v.yaw - b.yaw) < 0.4, JSON.stringify([a, b, v]));
    await page.evaluate(() => { blockade.set.kind = 'ca'; blockade.start(3); blockade.stop(); run(10); }); const one = await see(); await stick(0.8, 0, true, 15); await stick(0, 0, true); const two = await see(); await stick(0, -1, false, 60); await stick(0, 0); const three = await see(); await press('l2'); await step(30); const four = await see(); await page.evaluate(() => { for (const t of blockade.sim.ships[0].turrets) t.load = 0; }); await step(60); await press('r2'); await step(3); const five = await see(); await press('r3'); const six = await see();
    check('pad: from behind, look round, steer to where one looks, enlarge, fire, and back', two.yaw > one.yaw + 0.2 && three.ship > two.ship + 0.05 && four.fov < one.fov / 1.9 && five.shots > four.shots && six.eyes === 'high', JSON.stringify([one, two, three, four, five, six]));
  }
  await page.evaluate(() => { globalThis.gamepad = null; run(1); }); check('pad: unplugged, it pauses', (await at()).mode === 'paused');
  check('pad: nothing went wrong', !wrong.length, wrong.join(' | ')); await browser.close();
}

if (part('words')) {
  const browser = await chromium.launch(ARGS), html = readFileSync('dist/blockade/index.html', 'utf8');
  await Promise.all(['en', 'fr', 'de', 'pt-BR'].map(async (lang) => {
    const file = `dist/blockade/test-${lang}.html`, bad = [], wrong = []; writeFileSync(file, html.replace('lang="zh-CN"', `lang="${lang}" data-hall="games.html"`));
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } }), page = await context.newPage(); page.on('pageerror', (e) => wrong.push(e.message));
    await page.goto(pathToFileURL(file).href); await page.waitForFunction(() => globalThis.ready); await own(page);
    const look = async (name) => bad.push(...(await page.evaluate(() => {
      const out = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n; (n = walk.nextNode());) if (/[\u4e00-\u9fff]/.test(n.data) && !/SCRIPT|STYLE/.test(n.parentElement.tagName)) out.push(n.data.slice(0, 20));
      for (const e of document.querySelectorAll('button, .cell span, .plain')) if (e.getClientRects().length && e.scrollWidth > e.clientWidth + 1) out.push(`too long: ${e.textContent}`);
      return out;
    })).map((t) => `${name}: ${t}`));
    await look('title'); check(`words: ${lang} has a way back to the list`, await page.isVisible('#title .hall'));
    for (const kind of ['dd', 'ca', 'bb', 'cv']) { await page.evaluate((k) => { blockade.set.kind = k; blockade.start(2); blockade.stop(); run(10); }, kind); await look(kind); }
    await page.evaluate(() => { document.body.dispatchEvent(new TouchEvent('touchstart', { bubbles: true })); run(1); });
    for (const kind of ['dd', 'ca', 'bb', 'cv']) { await page.setViewportSize({ width: 667, height: 375 }); await page.evaluate((k) => { blockade.set.kind = k; blockade.start(2); blockade.stop(); run(3); }, kind); await look(`phone ${kind}`); bad.push(...await crowded(page)); }
    await page.evaluate(() => { blockade.show('paused'); }); await look('pause');
    await page.evaluate(() => { blockade.show('play'); const { sim } = blockade; for (const s of sim.ships) if (s.team) sim.hurt(s, 1e9, 0); run(200); }); await look('end');
    { const r = await page.evaluate(() => JSON.parse(localStorage.getItem('scores'))?.rounds.at(-1)); if (r?.g !== 'blockade' || r.r !== 'won' || r.u !== 'score' || !(r.n[0] > 0) || r.n[1] !== 0 || !r.h) bad.push(`end: not on the scoreboard: ${JSON.stringify(r)}`); }
    { const s = await page.evaluate(() => { const e = document.querySelector('#done .coins-got'), r = e?.getBoundingClientRect(), q = document.getElementById('again').getBoundingClientRect(); return { ok: !!r && r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth && r.left >= 0 && q.bottom <= innerHeight, text: e?.textContent }; }); if (!s.ok || !/\d/.test(s.text)) bad.push(`end: the coins do not fit: ${JSON.stringify(s)}`); }
    check(`words: ${lang} is translated and fits`, !bad.length && !wrong.length, [...new Set([...bad, ...wrong])].slice(0, 8).join(' | ')); await context.close(); rmSync(file);
  }));
  await browser.close();
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
