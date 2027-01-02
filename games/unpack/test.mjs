// "拆包": the rules on their own, then the page in each of its two views, and on a phone.
// Needs `bun build.mjs --unpack` first. `rules`, `eyes`, `above`, `touch` or `words` runs one part.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

mkdirSync('dist/out', { recursive: true });
let failures = 0;
const only = process.argv[2];
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${extra ? `  ${extra}` : ''}`); };

if (!only || only === 'rules') {
  const res = await build({ stdin: { contents: ['sim', 'bots', 'data', 'map'].map((f) => `export * from './games/unpack/src/${f}';`).join(''), resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
  const { Sim, Bots, idle, HZ, wayTo, along, coverAt, clear, RULES, PRICES, GUNS, MAINS, PISTOLS, SHELVES, forSide, throwAt, MAPS, loadMap, inside } = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].contents).toString('base64'));
  // Each map: everything can be reached, the computer's players know real places, and it can be played.
  for (const id of Object.keys(MAPS)) {
    const m = MAPS[id], sim = new Sim(5, 'short', 'raid', {}, 36, 16, id), all = sim.s.people, wrong = [];
    const mid = (r) => [r.x + r.w / 2, r.z + r.d / 2], open = ([x, z]) => coverAt(Math.floor(x), Math.floor(z)) === 0;
    const f = wayTo(all[0].x, all[0].z), far = ([x, z]) => along(f, x, z);
    for (let z = 0; z < m.h; z++) for (let x = 0; x < m.w; x++) if (coverAt(x, z) === 0 && !isFinite(along(f, x, z))) wrong.push(`cell ${x},${z} cut off`);
    for (const p of all) if (!isFinite(far([p.x, p.z])) || !sim.shop(p)) wrong.push(`start ${p.x},${p.z}`);
    for (const a of all) for (const b of all) if (a.team < b.team && clear(a.x, 1.2, a.z, b.x, 1.2, b.z)) wrong.push(`start ${a.x},${a.z} sees ${b.x},${b.z}`);
    for (const s of ['A', 'B']) {
      for (const p of [...m.keep[s], ...m.lanes[s].flat(), ...m.hold[s].map((h) => h[0])]) if (!open(p)) wrong.push(`${s} ${p} is not open`);
      for (const [p, look] of [...m.hold[s], ...m.hold.mid]) if (!clear(p[0], 1.05, p[1], look[0], 1.1, look[1])) wrong.push(`${p} does not see ${look}`);
      for (const p of m.hold[s]) if (!inside(m.zone[s], ...p[0])) wrong.push(`${p[0]} outside the zone of ${s}`);
    }
    const secs = (to) => Math.min(...[0.5, 2.5, 4.5].flatMap((x) => [0.5, 2.5, 3.5].map((z) => far([to.x + Math.min(x, to.w - 0.5), to.z + z])))) / 3.5;
    check(`${id}: the ground and what the bots know`, !wrong.length, wrong.slice(0, 12).join('; ') || `A ${secs(m.sites.A).toFixed(0)} s, B ${secs(m.sites.B).toFixed(0)} s from the attackers`);
    const bots = new Bots(sim, 5), least = all.map(() => 0), from = all.map((p) => [p.x, p.z]);
    for (let i = 0; i < 22 * HZ && sim.s.round === 1; i++) { sim.step(bots.think()); all.forEach((p, n) => { least[n] = Math.max(least[n], Math.hypot(p.x - from[n][0], p.z - from[n][1])); }); }
    check(`${id}: everybody gets going`, all.every((p, n) => p.hp <= 0 || least[n] > 1 || sim.s.round > 1), `${least.filter((d) => d < 1).length} stand`);
  }
  {
    const both = await build({ stdin: { contents: "export { NAMES } from './shared/content/cast'; export { HERO_WORDS } from './shared/content/words';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
    const { NAMES, HERO_WORDS } = await import('data:text/javascript;base64,' + Buffer.from(both.outputFiles[0].contents).toString('base64'));
    check('everybody has the same name in every game', Object.keys(NAMES).length === 36 && Object.entries(NAMES).every(([id, n]) => HERO_WORDS.zh[id][0] === n));
  }
  loadMap('shop');
  const { w: W, h: H } = MAPS.shop;
  const run = (sim, secs, inputs = {}) => { const all = []; for (let i = 0; i < secs * HZ; i++) { sim.step(typeof inputs === 'function' ? inputs(i) : inputs); all.push(...sim.events); } return all; };
  /** A match with only two people left standing, in the open, in the middle of a round. */
  const duel = (gun, d = 6) => {
    const sim = new Sim(1), s = sim.s;
    s.phase = 'live'; s.t = 90;
    for (const p of s.people) if (p.id % 5) p.hp = 0;
    const [a, b] = [s.people[0], s.people[5]];
    Object.assign(a, { x: 19.5, z: 25 }); Object.assign(b, { x: 19.5, z: 25 - d, yaw: Math.PI });
    if (GUNS[gun].slot === 1) { a.main = gun; a.ammo[gun] = { mag: GUNS[gun].mag, spare: GUNS[gun].spare }; }
    if (GUNS[gun].slot === 2) { a.pistol = gun; a.ammo = { [gun]: { mag: GUNS[gun].mag, spare: GUNS[gun].spare } }; }
    if (GUNS[gun].slot === 4) a.bag[gun] = 2;
    a.hand = gun;
    return { sim, a, b };
  };
  const at = (a, b, h, more = {}) => ({ ...idle(Math.atan2(b.x - a.x, -(b.z - a.z))), pitch: Math.atan2(h - 1.05, Math.hypot(b.x - a.x, b.z - a.z)), ...more });

  {
    const reach = (from, to) => isFinite(along(wayTo(to.x + to.w / 2, to.z + to.d / 2), from.x + from.w / 2, from.z + from.d / 2));
    check('both sides can walk to both sites', Object.values(MAPS.shop.home).every((h) => Object.values(MAPS.shop.sites).every((s) => reach(h, s))));
    let open = 0, closed = 0;
    const f = wayTo(22, 28);
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (coverAt(x, z) === 0) { open++; if (!isFinite(along(f, x, z))) closed++; }
    check('no open cell is cut off', open > 300 && closed === 0, `${open} cells`);
    check('walls stop the view, the middle does not', !clear(22, 1, 3, 38, 1, 20) && clear(19.5, 1.05, 25, 19.5, 1.05, 14));
    const { people } = new Sim(1, 'short', 'raid', {}, 36, 16).s;
    check('nobody can be seen from the other start', !people.some((a) => people.some((b) => a.team !== b.team && clear(a.x, 1.2, a.z, b.x, 1.2, b.z))));
  }
  {
    const sim = new Sim(3), p = sim.s.people[0];
    check('nobody walks while buying', (run(sim, 1, { 0: { ...idle(), mz: -1 } }), p.z > 28));
    p.money = 3000;
    sim.step({ 0: { ...idle(), buy: 'lagGun' } });
    check('buying takes the money and puts the gun in hand', p.main === 'lagGun' && p.hand === 'lagGun' && p.money === 3000 - PRICES.lagGun);
    sim.step({ 0: { ...idle(), buy: 'armor' } });
    check('nobody buys on credit', p.armor === 0 && p.money === 3000 - PRICES.lagGun);
    run(sim, 10);
    check('then the round begins', sim.s.phase === 'live');
    Object.assign(p, { x: 19.5, z: 25 });
    const z = p.z;
    run(sim, 1, { 0: { ...idle(), mz: -1 } });
    check('and people walk', z - p.z > 2.4 && z - p.z < 3.7, (z - p.z).toFixed(2));
  }
  {
    const { sim, a, b } = duel('pistol');
    run(sim, 0.05, { 0: at(a, b, 1) });
    const ev = run(sim, 0.05, { 0: at(a, b, 1, { fire: true }) });
    check('a shot at the head counts more', ev.some((e) => e.t === 'hit' && e.head && e.dmg > 60), JSON.stringify(ev.find((e) => e.t === 'hit')));
    check('holding the button fires a pistol once', a.ammo.pistol.mag === GUNS.pistol.mag - 1);
  }
  {
    const { sim, a, b } = duel('lagGun');
    run(sim, 0.05, { 0: at(a, b, 0.5) });
    run(sim, 0.12, { 0: at(a, b, 0.5, { fire: true }) });
    check('the lag gun slows whom it hits', b.slow > 0 && b.hp < 100 && b.hp > 0, `${b.hp}`);
    const ev = run(sim, 1.2, () => ({ 0: at(a, b, 0.5, { fire: true }) }));
    check('and fells one who stands still', b.hp === 0 && ev.some((e) => e.t === 'kill' && e.gun === 'lagGun'));
    check('which ends the round and pays', sim.s.phase === 'end' && sim.s.last.why === 'dead' && a.money > 3000);
  }
  {
    // Behind the button at 18,16 only the beam hits a body, over it one still hits a head.
    for (const [gun, dies] of [['pistol', false], ['loadBeam', true]]) {
      const { sim, a, b } = duel(gun);
      Object.assign(a, { x: 19, z: 20 }); Object.assign(b, { x: 19, z: 15.4 });
      run(sim, 0.05, { 0: at(a, b, 0.4) });
      run(sim, 1, { 0: at(a, b, 0.4, { fire: true, zoom: true }) });
      check(`${gun} ${dies ? 'goes' : 'does not go'} through a cover`, (b.hp < 100) === dies, `${b.hp}`);
    }
  }
  {
    const { sim, a, b } = duel('pinMine', 4);
    run(sim, 0.1, { 0: { ...idle(), fire: true } });
    check('a pin lies on the ground', sim.s.pins.length === 1 && a.bag.pinMine === 1);
    run(sim, 1.2);
    Object.assign(b, { x: sim.s.pins[0].x + 0.3, z: sim.s.pins[0].z });
    run(sim, 0.1);
    check('and goes off under an enemy', !sim.s.pins.length && b.hp < 60, `${b.hp}`);
  }
  {
    const { sim, a, b } = duel('pistol');
    const s = sim.s, site = MAPS.shop.sites.A;
    Object.assign(b, { x: 22, z: 3 });
    s.bomb = { state: 'held', by: 0, x: 0, z: 0, t: 0, site: null };
    run(sim, 3.2, { 0: { ...idle(), use: true } });
    check('the bomb cannot be set anywhere', s.bomb.state === 'held');
    Object.assign(a, { x: site.x + 2.5, z: site.z + 2 });
    run(sim, 1, { 0: { ...idle(), use: true } }); run(sim, 0.1);
    check('letting go starts over', a.work === 0);
    run(sim, 3.1, { 0: { ...idle(), use: true } });
    check('it takes three seconds on a site', s.bomb.state === 'set' && s.bomb.site === 'A');
    const copy = JSON.parse(JSON.stringify(s));
    Object.assign(a, { x: 19, z: 25 });
    run(sim, RULES.bomb + 0.2);
    check('and then it goes off', s.bomb.state === 'gone' && s.last.side === 'raid' && s.last.why === 'blast' && s.score[0] === 1);
    sim.s = copy;
    const [c, d] = [copy.people[0], copy.people[5]];
    Object.assign(c, { x: 19, z: 25 }); Object.assign(d, { x: copy.bomb.x, z: copy.bomb.z + 0.5, tool: false });
    run(sim, 7.5, { 5: { ...idle(), use: true } });
    check('unplugging takes eight seconds', copy.bomb.state === 'set');
    run(sim, 0.7, { 5: { ...idle(), use: true } });
    check('and wins the round, from a saved state too', copy.bomb.state === 'safe' && copy.last.why === 'unplugged');
  }
  {
    check('22 guns, as many as in the model, and three things to throw besides our pin', MAINS.length + PISTOLS.length === 22 && SHELVES.at(-1)[1].length === 8);
    check('no shelf has more than nine things or is empty for a side', SHELVES.every(([, all]) => ['raid', 'guard'].every((s) => { const n = all.filter((g) => forSide(g, s)).length; return n > 0 && n < 10; })));
    // Every gun, bought and fired by somebody of the side it is for, hits a body a few steps away.
    const bad = [];
    for (const gun of [...PISTOLS, ...MAINS]) {
      const { sim, a, b } = duel(gun, 5);
      run(sim, 0.05, { 0: at(a, b, 0.5) });
      run(sim, 1, (i) => ({ 0: at(a, b, 0.5, { fire: i % 20 < 10, zoom: !!GUNS[gun].zoom }) }));
      if (b.hp >= 100) bad.push(gun);
    }
    check('every gun fires and hits', !bad.length, bad.join(' '));
    const sim = new Sim(3), p = sim.s.people[0];
    p.money = 16000;
    const buy = (what) => { sim.step({ 0: { ...idle(), buy: what } }); };
    buy('patcher');
    check('a gun of the other side is not for sale', !p.main && p.money === 16000);
    buy('armor'); buy('helmet');
    check('the helmet costs less with armour on', p.helmet && p.money === 16000 - PRICES.armor - 350);
    buy('whitePage'); buy('whitePage'); buy('whitePage');
    check('two white pages at most', p.bag.whitePage === 2);
    buy('capsLock');
    check('a new pistol takes the place of the old', p.pistol === 'capsLock' && Object.keys(p.ammo).length === 1);
  }
  {
    // A head with a helmet, one without, and the silencer and three at a time.
    const shot = (helmet) => { const { sim, a, b } = duel('patcher'); Object.assign(b, { armor: 100, helmet, hp: 500 }); run(sim, 0.05, { 0: at(a, b, 1) }); run(sim, 0.04, { 0: at(a, b, 1, { fire: true }) }); return 500 - b.hp; };
    check('a helmet helps the head', shot(true) < shot(false) && shot(true) > 60, `${shot(true)} and ${shot(false)}`);
    const { sim, a, b } = duel('popGun', 5);
    b.hp = 900;
    run(sim, 0.05, { 0: at(a, b, 0.5, { zoom: true }) }); run(sim, 0.3, { 0: at(a, b, 0.5) });
    run(sim, 0.6, { 0: at(a, b, 0.5, { fire: true }) });
    check('three shots for one press', a.ammo.popGun.mag === GUNS.popGun.mag - 3, `${a.ammo.popGun.mag}`);
    const q = duel('pistol', 5);
    run(q.sim, 0.05, { 0: { ...idle(), zoom: true } });
    check('the right button puts the silencer on', q.a.ammo.pistol.alt && q.sim.quiet(q.a));
  }
  {
    // Things that fly.
    const { sim, a, b } = duel('errorNade', 8);
    const pitch = throwAt(8);
    run(sim, 0.05, { 0: { ...idle(), pitch } });
    run(sim, 0.05, { 0: { ...idle(), pitch, fire: true } });
    check('a grenade flies', sim.s.flying.length === 1 && a.bag.errorNade === 1);
    const ev = run(sim, 1.8);
    const boom = ev.find((e) => e.t === 'boom');
    check('lands about where it was aimed, and hurts', boom && Math.abs(a.z - boom.z - 8) < 2.6 && b.hp < 80, `${(a.z - boom.z).toFixed(1)} cells, ${b.hp} left`);
    const w = duel('whitePage', 8);
    Object.assign(w.b, { yaw: Math.PI });
    run(w.sim, 0.05, { 0: { ...idle(), pitch: throwAt(4) } }); run(w.sim, 0.05, { 0: { ...idle(), pitch: throwAt(4), fire: true } }); run(w.sim, 1.6, { 5: idle(Math.PI) });
    check('a white page blinds who looks at it', w.b.white > 1.5, w.b.white.toFixed(1));
    const m = duel('mosaic', 10);
    check('nothing hides them', !m.sim.smoked(m.a.x, m.a.z, m.b.x, m.b.z));
    run(m.sim, 0.05, { 0: { ...idle(), pitch: throwAt(4) } }); run(m.sim, 0.05, { 0: { ...idle(), pitch: throwAt(4), fire: true } }); run(m.sim, 5);
    check('then smoke does', m.sim.s.clouds.length === 1 && m.sim.smoked(m.a.x, m.a.z, m.b.x, m.b.z));
    run(m.sim, 16);
    check('until it is gone', !m.sim.s.clouds.length);
  }
  {
    // Whole matches: they end, the sides swap, and nothing turns into NaN.
    let whole = true, ended = 0, rounds = 0;
    for (let m = 0; m < 12; m++) {
      const sim = new Sim(m + 50, m % 3 ? 'short' : 'long'), bots = new Bots(sim, m);
      for (let i = 0; i < 60 * 60 * 40 && sim.s.phase !== 'over'; i++) {
        sim.step(bots.think());
        for (const p of sim.s.people) if (!(p.x > 0 && p.x < W && p.z > 0 && p.z < H) || (p.hp > 0 && coverAt(Math.floor(p.x), Math.floor(p.z)) > p.y + 0.06)) whole = false;
      }
      if (/null,"y"|NaN/.test(JSON.stringify(sim.s))) whole = false;
      if (sim.s.phase === 'over' && Math.max(...sim.s.score) === sim.rules.win && sim.s.swapped === sim.s.round > sim.rules.swap) ended++;
      rounds += sim.s.round;
    }
    check('matches run to their end', ended === 12, `${rounds} rounds`);
    check('nobody ends up in a wall', whole);
    {
      const sim = new Sim(4, 'short', 'raid', { 0: 3 }, 36, 16), bots = new Bots(sim, 4), all = sim.s.people;
      let apart = Infinity, far = 0;
      for (const a of all) for (const b of all) if (a !== b) apart = Math.min(apart, Math.hypot(a.x - b.x, a.z - b.z));
      check('32 people start apart, inside their home, each another animal', all.length === 32 && apart > 0.6 && all.every((p) => sim.shop(p)) && new Set(all.map((p) => p.hero)).size === 32, apart.toFixed(2));
      const from = all.map((p) => [p.x, p.z]);
      for (let i = 0; i < 20 * HZ; i++) { sim.step(bots.think()); all.forEach((p, n) => { from[n][2] = Math.max(from[n][2] ?? 0, Math.hypot(p.x - from[n][0], p.z - from[n][1])); }); }
      far = all.filter((p, n) => p.hp > 0 && from[n][2] < 1).length;
      check('and nobody alive is stuck there', far === 0, `${far} of 32`);
    }
    const play = () => { const sim = new Sim(9), bots = new Bots(sim, 9); for (let i = 0; i < 3000; i++) sim.step(bots.think()); return JSON.stringify(sim.s); };
    check('the same seed gives the same match', play() === play());
  }
}

for (const look of ['eyes', 'above']) {
  if (only && only !== look) continue;
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('file://' + resolve('dist/unpack/index.html'));
  const get = (f) => page.evaluate(f);
  const tab = (id) => page.click(`[data-tab=${id}]`);
  if (look === 'eyes') {
    // Everybody is drawn alike wide, and a shot hits what is drawn: 0.0157 cells for a pixel (DOT in shared/content/folk.ts), without the rim of two.
    const half = await get(() => [...document.querySelectorAll('#cast canvas')].map((c) => { const d = c.getContext('2d').getImageData(0, 44, 58, 14).data; let most = 0; for (let y = 0; y < 14; y++) { let l = 58, r = -1; for (let x = 0; x < 58; x++) if (d[(y * 58 + x) * 4 + 3] > 128) { l = Math.min(l, x); r = x; } most = Math.max(most, r - l + 1); } return ((most - 4) / 2) * 0.0157; }));
    const wide = await get(() => unpack.BODY.wide);
    check('the body is as wide as what a shot can hit', half.length === 36 && half.every((h) => Math.abs(h - wide) < 0.03), `drawn ${Math.min(...half).toFixed(2)} to ${Math.max(...half).toFixed(2)}, hit ${wide}`);
  }
  await tab('map'); await page.click('#maps [data-value=shop]');
  await tab('match');
  await page.click(`#set-size [data-value="${look === 'eyes' ? 5 : 16}"]`);
  await tab('view'); await page.click(`#set-view [data-value=${look}]`);
  await page.click('#start');
  await page.waitForFunction(() => unpack.state === 'play' && unpack.sim.tick > 5);
  check(`${look}: the button starts that view`, (await get(() => unpack.look)) === look);
  await get(() => { unpack.sim.s.people[0].money = 5000; });
  await page.keyboard.press('Digit4');
  await page.waitForTimeout(150);
  await page.screenshot({ path: `dist/out/unpack-${look}-shelf.png` });
  await page.keyboard.press('Digit1');
  await page.waitForFunction(() => unpack.sim.s.people[0].main === 'lagGun', null, { timeout: 8000 }).catch(() => {});
  check(`${look}: two number keys buy`, (await get(() => unpack.sim.s.people[0].main)) === 'lagGun');
  await page.screenshot({ path: `dist/out/unpack-${look}-shop.png` });
  // Alone with one enemy that does nothing, straight up the middle.
  await get(() => { const s = unpack.sim.s; s.phase = 'live'; s.t = 60; s.bomb.state = 'safe_'; const n = s.people.length / 2; for (const p of s.people) if (p.id % n) { p.hp = 0; } Object.assign(s.people[0], { x: 19.5, z: 24.5, yaw: 0, hp: 100000 }); Object.assign(s.people[n], { x: 19.5, z: 19.5, hp: 100000 }); });
  // Pinned down, so that a mouse that stays put can hit it.
  await get(() => { setInterval(() => Object.assign(unpack.sim.s.people[unpack.sim.s.people.length / 2], { x: 19.5, z: 19.5 }), 8); });
  if (look === 'above') { const [x, y] = await get(() => { const c = [innerWidth / 2, innerHeight / 2]; return [c[0], c[1] - 120]; }); await page.mouse.move(x, y); } else { await page.mouse.move(480, 270); await page.waitForTimeout(100); await get(() => { setInterval(() => { const a = unpack.sim.s.people[0], b = unpack.sim.s.people[unpack.sim.s.people.length / 2]; unpack.face(Math.atan2(b.x - a.x, a.z - b.z), -0.09 - a.kick * 0.8); }, 16); }); }
  await page.waitForTimeout(400);
  await page.mouse.down();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `dist/out/unpack-${look}-shoot.png` });
  await page.mouse.up();
  check(`${look}: the mouse aims and hits`, (await get(() => unpack.sim.s.people[unpack.sim.s.people.length / 2].hp)) < 100000, `${await get(() => 100000 - unpack.sim.s.people[unpack.sim.s.people.length / 2].hp)}`);
  const before = await get(() => unpack.sim.s.people[0].x);
  await page.keyboard.down('KeyA'); await page.waitForTimeout(700); await page.keyboard.up('KeyA');
  const after = await get(() => unpack.sim.s.people[0].x);
  check(`${look}: A walks to the left`, after < before - 0.3, `${before.toFixed(2)} to ${after.toFixed(2)}`);
  await page.keyboard.press('KeyV');
  check(`${look}: V changes the view`, (await get(() => unpack.look)) !== look);
  await page.keyboard.press('KeyV');
  await page.waitForTimeout(200);
  // Tab shows everybody for as long as it is held, and the game goes on behind it.
  await get(() => { const all = unpack.sim.s.people; Object.assign(all[1], { kills: 9, deaths: 2 }); Object.assign(all[0], { kills: 7, deaths: 1 }); });
  const tick = await get(() => unpack.sim.tick);
  await page.keyboard.down('Tab');
  await page.waitForTimeout(400);
  const rows = await page.$$eval('#board:not([hidden]) table', (all) => all.map((t) => [...t.querySelectorAll('tr:not(:first-child)')].map((r) => [r.className, ...[...r.cells].slice(1).map((c) => c.textContent)].join(' ').trim())));
  const each = look === 'eyes' ? 5 : 16;
  check(`${look}: Tab shows both teams, the best first`, rows.length === 2 && rows.every((r) => r.length === each) && rows[0][0].endsWith('9 2') && /me.*7 1$/.test(rows[0][1]), JSON.stringify(rows[0]?.slice(0, 3)));
  check(`${look}: all of it fits`, await page.$eval('#board', (e) => { const r = e.getBoundingClientRect(); return r.bottom <= innerHeight && r.left >= 0 && e.scrollWidth <= e.clientWidth; }));
  await page.screenshot({ path: `dist/out/unpack-${look}-board.png` });
  check(`${look}: and the game goes on`, (await get(() => unpack.sim.tick)) > tick && (await get(() => unpack.state)) === 'play');
  await page.keyboard.up('Tab');
  await page.waitForTimeout(250);
  check(`${look}: letting go hides it`, !await page.isVisible('#board'));
  await page.keyboard.press('KeyP');
  check(`${look}: P pauses`, (await get(() => unpack.state)) === 'paused' && await page.isVisible('#paused'));
  await page.click('#resume');
  check(`${look}: and goes on`, (await get(() => unpack.state)) === 'play');
  await get(() => { const s = unpack.sim.s; s.score = [4, 1]; s.phase = 'end'; s.t = 0.05; });
  await page.waitForSelector('#done:not([hidden])', { timeout: 10000 });
  { const r = await page.evaluate(() => JSON.parse(localStorage.getItem('scores'))?.rounds.at(-1)); check('the round is on the scoreboard', r?.g === 'unpack' && ['won', 'lost', 'draw', 'done'].includes(r.r), JSON.stringify(r)); }
  await page.screenshot({ path: `dist/out/unpack-${look}-done.png` });
  check(`${look}: no errors`, !errors.length, errors.join(' | '));
  await browser.close();
}
if (!only || only === 'minds') {
  // What the computer's players see is on the small map, but only for whoever asks.
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] }), red = {};
  for (const ask of ['', '?minds']) {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    await page.goto('file://' + resolve('dist/unpack/index.html') + ask);
    red[ask] = await page.evaluate(() => {
      unpack.begin('eyes', 5); unpack.film(60 * 21); for (let i = 0; i < 4; i++) unpack.tick(0.05);
      const d = document.querySelector('#radar').getContext('2d').getImageData(0, 0, 400, 296).data; let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] > d[i + 2] + 10 && d[i + 1] < 110) n++;
      return n;
    });
    await page.close();
  }
  check('the small map shows what the computers see, with ?minds only', red['?minds'] > 1500 && red[''] < 1000, JSON.stringify(red));
  await browser.close();
}

if (!only || only === 'touch') {
  // With two thumbs, on a phone lying on its side and then upright.
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  const phone = await (await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })).newPage(), errors = [];
  phone.on('pageerror', (e) => errors.push(e.message));
  await phone.addInitScript(() => { Element.prototype.requestFullscreen = undefined; }); // a full screen cannot be given another size
  await phone.goto('file://' + resolve('dist/unpack/index.html'));
  await phone.waitForSelector('#cast button', { state: 'attached' });
  const ask = (f, a) => phone.evaluate(f, a), wait = (f) => phone.waitForFunction(f, null, { timeout: 15000 }).then(() => true, () => false), rest = (ms) => phone.waitForTimeout(ms);
  const my = () => ask(() => { const p = unpack.sim.s.people[0]; return { ...p, mag: p.ammo[p.hand]?.mag, yaw: unpack.yaw, look: unpack.look }; });
  const shot = async (n) => { if (process.env.SHOTS) await phone.screenshot({ path: `${process.env.SHOTS}/unpack-${n}.png` }); };
  const cdp = await phone.context().newCDPSession(phone), down = new Map();
  const send = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...down].map(([id, [x, y]]) => ({ id, x, y })) });
  const put = async (id, x, y) => { const had = down.has(id); down.set(id, [x, y]); await send(had ? 'touchMove' : 'touchStart'); }, lift = async (id) => { down.delete(id); await send('touchEnd'); };
  const spot = async (b) => { const r = await phone.locator(`[data-b=${b}]`).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const tap = async (b) => { await put(9, ...await spot(b)); await rest(60); await lift(9); await rest(150); };
  await shot('start');
  // What fits is checked for every game in test/menus.mjs.
  await phone.tap('[data-tab=map]'); await phone.tap('#maps [data-value=shop]'); await phone.tap('#start');
  await wait(() => unpack.state === 'play' && unpack.sim.tick > 5);
  await ask(() => { unpack.sim.s.people[0].money = 9000; unpack.sim.s.t = 60; });
  check('touch: a tap starts, and the shop is open', await phone.isVisible('#goods') && !await phone.isVisible('#stick'));
  await rest(200); await shot('shop');
  await phone.tap('#goods button >> nth=3'); await rest(200); await shot('shelf'); await phone.tap('#goods button >> nth=0');
  check('touch: two taps buy', await wait(() => unpack.sim.s.people[0].main === 'lagGun'));
  await rest(150); await phone.tap('#goods button >> nth=6'); await rest(150); await phone.tap('#goods button:has-text("报错手雷")'); await rest(200);
  check('touch: and something to throw', await ask(() => unpack.sim.s.people[0].bag.errorNade) === 1);
  await phone.tap('#shut'); await rest(150);
  check('touch: the shop closes, and a button opens it again', !await phone.isVisible('#goods') && await phone.isVisible('[data-b=buy]'));
  await tap('buy'); check('touch: like this', await phone.isVisible('#goods')); await phone.tap('#shut');
  await ask(() => {
    const { sim } = unpack, s = sim.s, n = s.people.length / 2; s.phase = 'live'; s.t = 1e4; s.bomb.state = 'safe_';
    for (const p of s.people) if (p.id % n) p.hp = 0;
    Object.assign(s.people[0], { night: true }); window.foe = s.people[n];
    // The enemy only stands there.
    sim.step = ((f) => function (all) { for (const k of Object.keys(all)) if (+k) all[k] = { ...all[k], mx: 0, mz: 0, fire: false }; return f.call(this, all); })(sim.step);
    window.duel = (far) => { Object.assign(s.people[0], { x: 19.5, z: 24.5, vx: 0, vz: 0, hp: 1e5 }); Object.assign(foe, { x: 19.5, z: 24.5 - far, y: 0, vx: 0, vz: 0, hp: 1e5 }); };
    duel(5); foe.x = 25; foe.z = 40; s.drops.push({ id: 9999, gun: 'refresher', ammo: { mag: 32, spare: 90 }, x: 19.5, z: 24.5 });
  });
  await ask(() => { Object.assign(unpack.sim.s.people[0], { hp: 100, armor: 100, helmet: true, money: 16000 }); });
  await rest(300);
  const places = () => {
    const all = [...document.querySelectorAll('#pad [data-b], #stick, #radar, #top, #life, #ammo, #tip')].map((e) => [e.dataset.b ?? e.id, e.getBoundingClientRect()]).filter(([, r]) => r.width), out = [];
    all.forEach(([n, r], i) => {
      if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) out.push(`${n} outside`);
      if (document.querySelector(`[data-b=${n}]`) && Math.min(r.width, r.height) < 42) out.push(`${n} small`);
      const round = (q) => Math.abs(q.width - q.height) < 1 && q.width > 45;
      for (const [m, q] of all.slice(i + 1)) if (round(r) && round(q) ? Math.hypot(r.left + r.width / 2 - q.left - q.width / 2, r.top + r.height / 2 - q.top - q.height / 2) < (r.width + q.width) / 2 : r.left < q.right && q.left < r.right && r.top < q.bottom && q.top < r.bottom) out.push(`${n}+${m}`);
    });
    // The button for the board is the score itself.
    return out.filter((o) => o !== 'top+score');
  };
  for (const [w, h] of [[844, 390], [667, 375], [390, 844], [360, 640]]) {
    await phone.setViewportSize({ width: w, height: h }); await rest(200);
    const bad = await ask(places); await shot(w);
    check(`touch: everything has its place at ${w} by ${h}`, !bad.length, bad.join(' '));
  }
  await phone.setViewportSize({ width: 844, height: 390 }); await rest(200);
  await tap('use'); check('touch: a button takes the gun from the ground', await wait(() => unpack.sim.s.people[0].main === 'refresher'));
  let a = await my();
  await put(1, 120, 260); await put(1, 120, 215); await rest(600); let c = await my();
  check('touch: the left thumb walks', Math.hypot(c.x - a.x, c.z - a.z) > 0.5, `${a.x},${a.z} ${c.x},${c.z}`);
  await put(2, 560, 200); await put(2, 640, 200); await rest(200); c = await my();
  check('touch: the right thumb turns at the same time', c.yaw - a.yaw > 0.2, c.yaw - a.yaw);
  await lift(2); await lift(1); await rest(900);
  a = await my(); const [fx, fy] = await spot('fire'); await put(1, fx, fy); await rest(400); await put(1, fx - 60, fy); await rest(300); await lift(1); await rest(100); c = await my();
  check('touch: the button shoots and turns too', c.mag < a.mag && c.yaw < a.yaw - 0.1, `${a.mag} ${c.mag}`);
  await rest(400); check('touch: and stops when let go', (await my()).mag === c.mag);
  await tap('duck'); check('touch: ducking stays on', (await my()).duck); await tap('duck');
  await tap('slot2'); check('touch: a tap changes the weapon', (await my()).hand === a.pistol);
  await rest(900); await ask(() => { duel(5); unpack.face(0, -0.06); });
  check('touch: even a pistol shoots by itself at whom the cross is on', await wait(() => foe.hp < 1e5 - 40));
  await tap('slot1'); await rest(900); await tap('flip'); check('touch: a button changes the view', (await my()).look === 'above');
  await ask(() => { duel(5); }); await put(2, 640, 200); await put(2, 646, 156);
  check('touch: from above the right thumb points and shoots', await wait(() => foe.hp < 1e5)); await shot('above'); await lift(2);
  await tap('slot4'); await rest(1000); await put(2, 640, 200); await put(2, 680, 200); await rest(400);
  const kept = (await my()).bag.errorNade; await lift(2);
  check('touch: what is thrown leaves when the thumb does', kept === 1 && await wait(() => !unpack.sim.s.people[0].bag.errorNade));
  await put(9, ...await spot('score')); await rest(300); const seen = await phone.isVisible('#board'); await shot('board'); await lift(9); await rest(250);
  check('touch: a finger on the score shows everybody until it lets go', seen && !await phone.isVisible('#board'));
  await tap('pause'); check('touch: there is a button to stop', await phone.isVisible('#paused')); await shot('pause');
  await phone.tap('#paused [data-opens=settings]'); await phone.tap('#auto [data-value=false]'); await phone.tap('#settings [data-do=close]'); check('touch: shooting by itself can be turned off', await ask(() => JSON.parse(Object.entries(localStorage).find(([k]) => k.includes('unpack'))[1]).auto) === false);
  await phone.tap('#resume'); await ask(() => { const s = unpack.sim.s; s.people[1].hp = 100; s.people[2].hp = 100; s.people[0].hp = 0; }); await rest(1600);
  const watched = await phone.textContent('#tip'); await tap('next'); await rest(200);
  check('touch: whoever is down watches the others', (await phone.textContent('#tip')) !== watched && await phone.isVisible('[data-b=fast]'), watched); await shot('down');
  await ask(() => { const s = unpack.sim.s; s.score = [4, 1]; s.phase = 'end'; s.t = 0.05; });
  await phone.waitForSelector('#done:not([hidden])', { timeout: 10000 }); await shot('done');
  await phone.tap('#again'); check('touch: and plays again', await wait(() => unpack.state === 'play'));
  check('touch: no errors', !errors.length, errors.join(' | '));
  await browser.close();
}
if (!only || only === 'words') {
  // The five languages, as the website puts them: with their own `lang` and a list of games to go back to.
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  await Promise.all(['zh', 'en', 'fr', 'de', 'pt'].map(async (lang) => {
    const file = resolve(`dist/unpack/test-${lang}.html`), url = 'file://' + file, bad = [];
    writeFileSync(file, readFileSync('dist/unpack/index.html', 'utf8').replace('lang="zh-CN"', `lang="${lang}" data-hall="games.html"`));
    const page = await browser.newPage({ viewport: { width: 1088, height: 656 } });
    page.on('pageerror', (e) => bad.push(e.message));
    await page.goto(url);
    await page.waitForSelector('#cast button', { state: 'attached' });
    // Words that stick out of their box, words left out, and Chinese where it does not belong.
    const look = async (where) => bad.push(...await page.evaluate(([where, lang]) => {
      const seen = [...document.querySelectorAll('body *')].filter((e) => e.offsetParent !== null || e.closest('.mn-panel:not([hidden])')), out = [];
      for (const e of seen) if (e.matches('button,.box,#tip,.mn-side p,.mn-panel h2,#shop,#belt div') && (e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > innerWidth + 1)) out.push(`${where}: ${e.textContent.slice(0, 30)} sticks out`);
      for (const e of seen) if (e.dataset.t && !e.textContent) out.push(`${where}: ${e.dataset.t} is empty`);
      const text = document.body.innerText;
      if (/undefined|null|NaN/.test(text)) out.push(`${where}: a word is missing`);
      if (lang !== 'zh' && /[\u3400-\u9fff]/.test(text)) out.push(`${where}: ${text.match(/.*[\u3400-\u9fff].*/)[0]}`);
      return out;
    }, [where, lang]));
    const back = (id) => page.$eval(`${id} a.hall`, (a) => !a.hidden && a.getAttribute('href') === 'games.html' && a.offsetWidth > 0);
    for (const id of ['hero', 'map', 'match', 'view']) { await page.click(`[data-tab=${id}]`); await look(id); }
    if (!await back('#title')) bad.push('no way back from the start');
    await page.click('#start');
    await page.waitForFunction(() => unpack.state === 'play' && unpack.sim.tick > 2);
    await page.evaluate(() => { unpack.sim.s.people[0].money = 16000; });
    for (const n of ['1', '2', '3', '4', '5', '6', '7']) {
      await page.keyboard.press(`Digit${n}`);
      await page.waitForTimeout(150);
      await look(`shelf ${n}`);
      await page.keyboard.press('Digit0');
      await page.waitForTimeout(60);
    }
    await page.evaluate(() => { const { s } = unpack.sim, p = s.people[0]; s.phase = 'live'; s.t = 60; Object.assign(p, { tool: true, night: true, helmet: true, armor: 100, main: 'searchBox', hp: 1e5 }); Object.assign(s.bomb, { state: 'set', site: 'A', t: 33 }); });
    await page.waitForTimeout(300);
    await look('play');
    await page.keyboard.down('Tab');
    await page.waitForSelector('#board', { timeout: 10000 }).catch(() => bad.push('no board'));
    await look('board');
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/board-${lang}.png` });
    await page.keyboard.up('Tab');
    // The time of the bomb is longer than that of the round, in some languages much longer.
    if (await page.evaluate(() => { const at = (q) => document.querySelector(q).getBoundingClientRect(); const r = document.createRange(); r.selectNodeContents(document.querySelector('#clock')); const c = r.getBoundingClientRect(); return !(c.width > 20) || c.left < at('#ours b').right || c.right > at('#theirs b').left; })) bad.push('the clock runs into the score');
    await page.keyboard.press('KeyP');
    await look('pause');
    if (!await back('#paused')) bad.push('no way back from the pause');
    await page.click('#resume');
    await page.evaluate(() => { const { s } = unpack.sim; s.score = [4, 1]; s.phase = 'end'; s.t = 0.05; });
    await page.waitForSelector('#done:not([hidden])', { timeout: 20000 });
    await look('done');
    if (!await back('#done')) bad.push('no way back from the end');
    await page.close();
    const phone = await browser.newContext({ viewport: { width: 390, height: 740 }, isMobile: true, hasTouch: true });
    const small = await phone.newPage();
    await small.goto(url);
    await small.waitForSelector('#cast button', { state: 'attached' });
    await small.waitForTimeout(100);
    // Nothing on a phone speaks of keys or a mouse, and no word leaves its round button.
    bad.push(...await small.evaluate((lang) => {
      const out = [], text = document.body.innerText;
      if (/\[|WASD|Shift|undefined/.test(text) || (lang !== 'zh' && /[\u3400-\u9fff]/.test(text))) out.push('phone: words for a keyboard, or none');
      if (document.documentElement.scrollWidth > innerWidth) out.push('phone: the start is too wide');
      unpack.begin('eyes', 5);
      const { s } = unpack.sim, p = s.people[0];
      p.night = true; p.main = 'searchBox'; p.ammo.searchBox = { mag: 9, spare: 9 };
      return out;
    }, lang));
    await small.waitForTimeout(400);
    bad.push(...await small.evaluate(() => { const g = document.querySelector('#shop'); return g.scrollWidth > g.clientWidth + 1 ? ['phone: the shop is too wide'] : []; }));
    await small.tap('#shut'); await small.waitForTimeout(300);
    bad.push(...await small.evaluate(() => [...document.querySelectorAll('#pad [data-b], #aim')].filter((e) => { const r = document.createRange(); r.selectNodeContents(e); return e.offsetWidth && r.getBoundingClientRect().width > e.offsetWidth + 1; }).map((e) => `phone: ${e.textContent} leaves its button`)));
    if (process.env.SHOTS) await small.screenshot({ path: `${process.env.SHOTS}/unpack-${lang}.png` });
    await phone.close();
    rmSync(file);
    check(`${lang}: every page has its words, in their boxes, and a way back`, !bad.length, bad.join(' | '));
  }));
  await browser.close();
}
console.log(failures ? `${failures} failed` : 'all good');
process.exit(failures ? 1 : 0);
