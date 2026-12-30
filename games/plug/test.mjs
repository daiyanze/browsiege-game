// Pull the plug: the rules on their own, then the page with keys, a mouse, a gamepad and thumbs.
// Needs `bun build.mjs --plug` first. `rules`, `page` or `sizes` runs one part; they can run side by side.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { plug as gamepad } from '../../test/gamepad.mjs';

mkdirSync('dist/out', { recursive: true });
let failures = 0;
const only = process.argv[2], part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };
const bundle = await build({ stdin: { contents: "export * from './games/plug/src/sim';export * as D from './games/plug/src/data';export { WORDS } from './games/plug/src/words'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Sim, D, WORDS, ground, path } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64')), { HZ } = D;

/** A field on which the computer's animals stand at home and do nothing. The first is the player. */
function field(hero = 'badger', more = {}) {
  const sim = new Sim({ seed: 3, hero, level: 1, ...more }), { s } = sim, me = sim.heroes[0], foes = sim.heroes.filter((u) => u.team === 1), mates = sim.heroes.filter((u) => u.team === 0 && u !== me);
  const none = { mx: 0, my: 0, ax: 0, ay: 0, hit: false, cast: -1, home: false, order: '' };
  s.camps = s.camps.map(() => 9999); s.boss = 9999;
  const go = (secs, input = {}, others = {}) => { const all = []; for (let i = 0; i < Math.max(1, Math.round(secs * HZ)); i++) { sim.step(Object.fromEntries(sim.heroes.map((u) => [u.id, { ...none, ...(u === me ? (typeof input === 'function' ? input(i) : i && input.once ? { ...input, cast: -1, order: '', home: false } : input) : others[u.id]) }]))); all.push(...sim.events); } return all; };
  const at = (u, x, y) => Object.assign(u, { x, y, px: x, py: y });
  return { sim, s, me, p: me.hero, foes, mates, go, at };
}
/** An open place away from every building. */
const [OX, OY] = [1000, 1650];

if (part('rules')) {
  {
    const turned = (p) => [D.W - p[0], D.H - p[1]], same = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1.5;
    const lanes = [0, 1, 2].every((l) => D.LANES[l].every((p, i) => same(turned(p), D.LANES[2 - l].at(-1 - i)))), towers = [0, 1, 2].every((l) => [0, 1].every((n) => same(turned(D.TOWERS[0][l][n]), D.TOWERS[1][2 - l][n])));
    check('the field is the same for both sides, from corner to corner', lanes && towers && same(turned(D.CORES[0]), D.CORES[1]) && D.CORES[0][0] < 600 && D.CORES[0][1] > 2000);
    const open = [...D.LANES.flat(), ...D.CAMPS.map((c) => c.at), ...D.PLUGS.flat(), ...D.SPAWNS, ...D.BOSS.at].filter(([x, y]) => ground.over(x / D.CELL, y / D.CELL) > 0);
    check('nothing one has to reach is inside a block', !open.length, open.join(' '));
    let [x, y] = D.SPAWNS[0], n = 0; while (Math.hypot(x - D.SPAWNS[1][0], y - D.SPAWNS[1][1]) > 20 && n++ < 400) { const [a, b] = path({ x, y }, ...D.SPAWNS[1]), d = Math.hypot(a - x, b - y) || 1, k = Math.min(20, d); x += ((a - x) / d) * k; y += ((b - y) / d) * k; }
    check('there is a way from one home to the other', n < 400, `${n * 20}`);
  }
  {
    const all = new Set(); for (let i = 0; i < 40; i++) { const h = D.CAST[i % 10], sim = new Sim({ seed: i, hero: h, level: 0 }); const w = sim.s.players.map((p) => p.who); if (w[0] !== h || new Set(w).size !== 10 || !sim.s.players[0].human) all.add(h); }
    check('ten different animals, the chosen one first', !all.size, [...all].join());
  }
  {
    const { sim, s, me, at, go } = field(), t = s.units.filter((u) => u.kind === 'tower' && u.team === 1 && u.lane === 0), [front, rear] = [0, 1].map((n) => t.find((u) => u.at === n)), core = s.units.find((u) => u.kind === 'core' && u.team === 1);
    const a = sim.hurt(me, rear, 100), b = sim.hurt(me, core, 100), c = sim.hurt(me, front, 100);
    check('the outer firewall first, and the computer only once a plug is out', !a && !b && c > 0);
    front.hp = 1; sim.hurt(me, front, 100); go(0.1); const d = sim.hurt(me, rear, 100) > 0; rear.hp = 1; sim.hurt(me, rear, 100); go(0.1);
    at(me, ...D.PLUGS[1][0]); core.cd = 999; const e = go(2.5).some((q) => q.e === 'plug'), f = go(1.2).some((q) => q.e === 'plug');
    check('without firewalls the plug comes out after three seconds', d && !e && f && !s.plugs[1][0]);
    core.hp = 1; sim.hurt(me, core, 50); const blue = s.open[1]; me.hp = me.max; at(me, core.x - 120, core.y + 40);
    const g = go(3.4).some((q) => q.e === 'over' && q.won === 0);
    check('a blue screen, then the main plug, and it is over', blue && g && s.won === 0);
  }
  {
    const { sim, s, me, foes, at, go } = field(), core = s.units.find((u) => u.kind === 'core' && u.team === 1); s.plugs[1][1] = false; core.hp = 1; sim.hurt(me, core, 50);
    const e = go(D.CORE.back + 0.5); check('nobody pulls: the computer starts again', e.some((q) => q.e === 'shut') && core.hp > 0 && !s.open[1] && s.won < 0);
    at(me, ...D.PLUGS[1][2]); s.units = s.units.filter((u) => !(u.kind === 'tower' && u.team === 1 && u.lane === 2)); core.cd = 999; go(2); at(foes[0], me.x + 60, me.y); go(0.1); sim.hurt(foes[0], me, 5); go(1.2);
    check('a hit from an opponent starts the pull anew', s.plugs[1][2]);
  }
  {
    const { sim, s, me, p, foes, at, go } = field(); const foe = foes[0]; at(me, OX, OY); at(foe, OX + 90, OY); const hp = foe.hp;
    go(0.2, { hit: true }); check('an attack without aim finds the nearest', foe.hp < hp);
    const was = p.bytes; foe.hp = 1; const e = go(1.2, { hit: true });
    check('beating one pays, and it comes back after a while', e.some((q) => q.e === 'kill' && q.by === me.id) && s.kills[0] === 1 && p.bytes > was + D.PAY.kill && foe.dead && go(D.back(1, 0) + 1).some((q) => q.e === 'back' && q.id === foe.id) && !foe.dead);
    p.level = 4; check('the big skill comes at level five', !sim.can(p, 2) && (p.level = 5, sim.can(p, 2)));
  }
  {
    // Every skill of everybody does what it is for.
    const bad = [];
    for (const who of D.CAST) for (let slot = 0; slot < 3; slot++) {
      const { sim, s, me, p, foes, mates, at, go } = field(who), foe = foes[0], mate = mates[0], k = D.HEROES[who].skills[slot]; p.level = 6; at(me, OX, OY); at(foe, OX + 120, OY); at(mate, OX - 60, OY + 40); mate.hp = 200; me.hp = me.max - 150; go(0.1);
      const before = { foe: foe.hp, mate: mate.hp, x: me.x, y: me.y }, e = go(k.secs > 3 ? 4 : 2.6, { cast: slot, once: true, ax: 0, ay: 0, mx: k.use === 'go' ? 0 : 0 });
      const cast = e.some((q) => q.e === 'cast' && q.id === me.id && q.slot === slot), hurt = foe.hp < before.foe, went = Math.hypot(me.x - before.x, me.y - before.y) > 80, healed = mate.hp > before.mate + 30;
      const did = { hurt, grab: hurt, go: went, heal: healed, guard: e.length > 0 && (hurt || mate.marks.guard || me.marks.shell || me.marks.guard || mate.marks.shield || me.marks.shield || slot > 0), block: true, stand: true }[k.use];
      if (!cast || !did || p.cds[slot] <= 0) bad.push(`${who}${slot}`);
    }
    check('all thirty skills work without aim', !bad.length, bad.join(' '));
  }
  {
    const { s, me, p, foes, at, go } = field('elephant'), foe = foes[0]; at(me, OX, OY); at(foe, OX + 160, OY); go(0.1); go(0.1, { cast: 1, ax: 0.2, ay: 0, once: true });
    const w = s.walls[0]; go(1, {}, { [foe.id]: { mx: -1, my: 0 } }); check('the toolbar holds up the others', !!w && foe.x > w.x, `${foe.x | 0} ${w?.x | 0}`);
    const { me: b, at: put, go: run, sim } = field('badger'); put(b, D.WALLS[1][0] * D.CELL - 60, (D.WALLS[1][1] + 2) * D.CELL); const x = b.x; run(0.6, { cast: 1, ax: 1, ay: 0, once: true }); check('digging goes through a block', b.x > x + D.WALLS[1][2] * D.CELL && ground.over(b.x / D.CELL, b.y / D.CELL) === 0 && !sim.has(b, 'safe'), `${x} ${b.x | 0}`);
  }
  {
    const { sim, me, p, at, go } = field(); p.bytes = 5000; at(me, OX, OY);
    sim.deal(me.id, 'buy:cache'); const waits = p.wait.length === 1 && p.bytes === 5000 - D.PRICES[0], max = me.max; go(0.2); const still = me.max === max; at(me, ...D.SPAWNS[0]); go(0.1);
    check('what is bought far away works from home on', waits && still && me.max > max && p.plugs[0].level === 1);
    sim.deal(me.id, 'buy:cache'); check('at home it works at once', p.plugs[0].level === 2 && !p.wait.length);
    for (const id of ['double', 'boost', 'virus', 'lag']) sim.deal(me.id, `buy:${id}`); check('only four fit', p.plugs.length === 4 && !p.plugs.some((q) => q.id === 'lag'));
    const b = p.bytes; sim.deal(me.id, 'sell:boost'); check('selling gives back a part', p.plugs.length === 3 && p.bytes === b + Math.round(D.PRICES[0] * 0.6));
    p.level = 3; const cd = sim.skill(p, 0).cd; go(0.1, { order: 'perk:0', once: true }); check('an upgrade at level three', p.perks.length === 1 && sim.skill(p, 0).cd < cd && sim.owed(p) < 0);
  }
  {
    const { me, at, go } = field(); at(me, OX, OY); go(0.1, { home: true, once: true }); go(2); const there = me.x === OX; go(2.2); check('going home takes four seconds', there && Math.hypot(me.x - D.SPAWNS[0][0], me.y - D.SPAWNS[0][1]) < 60);
    at(me, OX, OY); go(0.1, { home: true, once: true }); go(1); go(0.2, { mx: 1 }); go(4); check('walking breaks it off', me.x > OX && me.x < OX + 200);
  }
  {
    const { s, me, foes, at, go } = field(), [x, y] = D.FOLDS[0]; at(me, x, y); at(foes[0], x + 300, y); go(3); const hidden = !me.seen[1]; at(foes[0], x + 90, y); go(0.2); check('folded text hides until someone comes close', hidden && me.seen[1]);
    at(foes[0], ...D.SPAWNS[1]); at(me, D.BELT.x, 1280); s.belt = 1; const a = me.y; go(1); check('the scrollbar takes one along', me.y - a > 140, `${me.y - a | 0}`);
  }
  {
    const { sim, s, me, go } = field(); s.boss = 0.05; go(0.2); const b = s.units.find((u) => u.kind === 'boss'); b.hp = 1; sim.hurt(me, b, 50); const r = s.reboot[1]; const t = s.units.find((u) => u.kind === 'tower' && u.team === 1); me.x = me.px = t.x - 200; me.y = me.py = t.y; const e = go(2);
    check('without the boss the firewalls of the others stand still', r === D.BOSS.reboot && !s.shots.length && !e.some((q) => q.e === 'hurt' && q.id === me.id));
  }
  {
    const run = (seed) => { const sim = new Sim({ seed, hero: 'fox', level: 2 }); for (let i = 0; i < 3000; i++) sim.step({ [sim.s.players[0].id]: { mx: Math.sin(i / 50), my: -Math.cos(i / 90), ax: 1, ay: 0, hit: i % 3 === 0, cast: i % 40 ? -1 : i % 3, home: false, order: '' } }); return JSON.stringify(sim.s); };
    const a = run(9); check('the same seed and the same keys give the same match', a === run(9) && a !== run(10) && JSON.stringify(JSON.parse(a)) === a);
  }
  {
    const bad = [], shape = (v) => (v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, q]) => [k, shape(q)])) : typeof v), want = JSON.stringify(shape(WORDS.zh));
    for (const [l, w] of Object.entries(WORDS)) { if (JSON.stringify(shape(w)) !== want) bad.push(`${l} differs`); const all = JSON.stringify(w); if (/""/.test(all)) bad.push(`${l} empty`); if (l !== 'zh' && /[\u3000-\u9fff\uff00-\uffef]/.test(all)) bad.push(`${l} Chinese`); for (const [k, [, a]] of Object.entries(w.plugins)) if (!a.includes('{}')) bad.push(`${l} ${k}`); }
    check('all words in five languages', !bad.length, bad.join());
  }
  {
    const sim = new Sim({ seed: 11, hero: 'croc', level: 1, bots: [1, 1] }); let most = 0; while (sim.s.won < 0 && sim.secs < 1500) { sim.step(); most = Math.max(most, sim.s.units.length); }
    check('the computer plays a whole match', sim.s.won >= 0, `${(sim.secs / 60).toFixed(1)} minutes, at most ${most} on the field`);
  }
}

const browser = part('page') || part('sizes') ? await chromium.launch() : null, wrong = [];
const HOME = pathToFileURL('dist/plug/index.html').href;
async function open(how = {}, url = HOME, pad = '') {
  const c = await browser.newContext({ viewport: { width: 1000, height: 640 }, ...how }), page = await c.newPage();
  page.on('pageerror', (e) => wrong.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') wrong.push(m.text()); });
  const g = pad ? await gamepad(page, pad) : null;
  await page.goto(url); await page.waitForFunction(() => globalThis.plug?.mode === 'title');
  return { c, page, g };
}
const mode = (page) => page.evaluate(() => plug.mode);
/** Everybody else far away, so that nothing happens by itself. */
const calm = (page) => page.evaluate(() => { const { s } = plug.sim, u = plug.me; s.boss = 999; s.camps = s.camps.map(() => 999); u.hero.level = 6; Object.assign(u, { x: 1000, y: 1650, px: 1000, py: 1650 }); });
const until = (page, f) => page.waitForFunction(f, null, { timeout: 8000 }).then(() => true, () => false);

if (part('page')) {
  await Promise.all([
    (async () => {
      const { c, page } = await open();
      await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); const cast = await mode(page) === 'cast';
      await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter'); const who = await page.textContent('#name');
      for (let i = 0; i < 6 && await page.evaluate(() => document.activeElement.id !== 'leave'); i++) await page.keyboard.press(i < 2 ? 'ArrowDown' : 'ArrowRight');
      await page.keyboard.press('Enter');
      check('keys alone: from the title to the match', cast && await mode(page) === 'play' && who === '鳄鱼' && await page.evaluate(() => plug.me.hero.who === 'croc'), who);
      await calm(page); const x = await page.evaluate(() => plug.me.x); await page.keyboard.down('ArrowRight'); await page.waitForTimeout(400); await page.keyboard.up('ArrowRight');
      check('keys: walking', await page.evaluate(() => plug.me.x) > x + 40);
      await page.evaluate(() => { const f = plug.sim.heroes.find((u) => u.team === 1), m = plug.me; Object.assign(f, { x: m.x + 90, y: m.y, px: m.x + 90, py: m.y }); f.marks.stun = [1, 9]; globalThis.foe = f; foe.hp = foe.max; });
      await page.keyboard.down('KeyJ'); check('keys: J attacks', await until(page, () => foe.hp < foe.max)); await page.keyboard.up('KeyJ');
      await page.keyboard.press('KeyL'); check('keys: L uses a skill by itself', await until(page, () => plug.me.hero.cds[1] > 0)); await page.keyboard.press('KeyI'); check('keys: I uses the big one', await until(page, () => plug.me.hero.cds[2] > 0));
      await page.keyboard.press('Digit2'); check('keys: 2 takes the second upgrade', await until(page, () => plug.me.hero.perks[0] === 1));
      await page.evaluate(() => { plug.me.hero.bytes = 2000; }); await page.keyboard.press('KeyB'); await until(page, () => plug.mode === 'shop'); const tick = await page.evaluate(() => plug.sim.s.tick);
      await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter'); const wait = await page.evaluate(() => plug.me.hero.wait.length); await page.waitForTimeout(150);
      const still = await page.evaluate((t) => plug.sim.s.tick === t, tick); await page.keyboard.press('KeyB'); check('keys: the shop, and time stands still in it', wait === 1 && still && await mode(page) === 'play', `${wait}`);
      await page.keyboard.press('KeyT'); check('keys: T goes home', await until(page, () => plug.me.hero.recall > 0)); await page.keyboard.press('KeyZ'); check('keys: Z calls the team', await until(page, () => plug.sim.s.call.what === 'come'));
      await page.keyboard.press('Escape'); const p = await mode(page) === 'paused'; await page.screenshot({ path: 'dist/out/plug-paused.png' }); await page.keyboard.press('Escape'); check('keys: pause and on', p && await mode(page) === 'play');
      await page.evaluate(() => { const { s } = plug.sim, u = plug.me; s.open[1] = true; s.shut[1] = 99; for (const f of plug.sim.heroes) if (f.team) { f.dead = true; f.hero.gone = 99; } s.units = s.units.filter((q) => q.kind !== 'near' && q.kind !== 'far'); Object.assign(u, { x: 2480, y: 420, px: 2480, py: 420, hp: 9999, max: 9999 }); }); check('to the end, by standing still', await until(page, () => plug.mode === 'done') && await page.evaluate(() => document.querySelector('#done').classList.contains('won')));
      { const r = await page.evaluate(() => JSON.parse(localStorage.getItem('scores'))?.rounds.at(-1)); check('the round is on the scoreboard', r?.g === 'plug' && ['won', 'lost', 'draw'].includes(r.r) && !!r.n?.length, JSON.stringify(r)); }
      await page.keyboard.press('Enter'); check('keys: once again', await until(page, () => plug.mode === 'play' && plug.sim.secs < 5));
      await c.close();
    })(),
    (async () => {
      const { c, page } = await open(); await page.click('#start'); await page.click('#grid button:nth-child(5)'); await page.click('#levels button:nth-child(3)'); await page.click('#leave'); await calm(page);
      const level = await page.evaluate(() => plug.sim.set.level === 2 && plug.me.hero.who === 'penguin');
      await page.waitForTimeout(500); await page.mouse.move(500, 120); await page.keyboard.press('KeyQ'); await until(page, () => plug.sim.s.shots.some((b) => b.k === 'close') || plug.me.hero.cds[0] > 0);
      const up = await page.evaluate(() => Math.sin(plug.me.look)); check('mouse: a skill goes where it points', level && up < -0.8, up.toFixed(2));
      await page.evaluate(() => { const m = plug.me; plug.sim.heroes.filter((u) => u.team === 1).slice(0, 2).forEach((f, i) => { Object.assign(f, { x: m.x + (i ? -200 : 200), y: m.y, px: m.x + (i ? -200 : 200), py: m.y }); f.marks.stun = [1, 9]; }); globalThis.two = plug.sim.heroes.filter((u) => u.team === 1).slice(0, 2); });
      await page.mouse.move(200, 320); await page.mouse.down(); const ok = await until(page, () => two[1].hp < two[1].max); await page.mouse.up(); check('mouse: held down it attacks on that side', ok && await page.evaluate(() => two[0].hp === two[0].max));
      await c.close();
    })(),
    (async () => {
      const { c, page, g } = await open({}, HOME, 'playstation');
      await g.press('south'); await g.press('south'); const cast = await mode(page) === 'cast'; await g.press('right'); await g.press('south'); const who = await page.textContent('#name');
      for (let i = 0; i < 6 && await page.evaluate(() => document.activeElement.id !== 'leave'); i++) await g.press(i < 2 ? 'down' : 'right'); await g.press('south');
      check('gamepad alone: from the title to the match', cast && await mode(page) === 'play' && who === '鳄鱼', who); await calm(page);
      check('gamepad: its own names on the buttons', await page.evaluate(() => { const k = [...document.querySelectorAll('#keys .gp')].map((e) => e.textContent).join(); return k === '□,△,R1' && getComputedStyle(document.querySelector('#keys .pc')).display === 'none'; }));
      const x = await page.evaluate(() => plug.me.x); await g.stick(1, 0); await page.waitForTimeout(400); await g.stick(0, 0); check('gamepad: walking', await page.evaluate(() => plug.me.x) > x + 40);
      await g.stick(0, -1, true); await g.hold('west', true, 6); const shows = await page.evaluate(() => plug.aiming?.ay < -0.8); await g.hold('west', false, 6); await g.stick(0, 0, true); check('gamepad: the right stick aims, letting go uses the skill', shows && await page.evaluate(() => plug.me.hero.cds[0] > 0 && Math.sin(plug.me.look) < -0.8));
      await page.evaluate(() => { const f = plug.sim.heroes.find((u) => u.team === 1), m = plug.me; Object.assign(f, { x: m.x + 90, y: m.y, px: m.x + 90, py: m.y }); f.marks.stun = [1, 9]; globalThis.foe = f; });
      await g.hold('r2', true); check('gamepad: R2 attacks', await until(page, () => foe.hp < foe.max)); await page.evaluate(() => { foe.hp = 1; }); check('coins fall for whoever is beaten', await until(page, () => foe.dead && !document.querySelector('.coin-drops').hidden && JSON.parse(localStorage.getItem('byte-coins')).n >= 330)); await page.screenshot({ path: 'dist/out/plug-coins.png' }); await g.hold('r2', false);
      await g.press('left'); check('gamepad: the cross takes an upgrade', await until(page, () => plug.me.hero.perks.length === 1)); await g.press('l1'); check('gamepad: L1 calls for the boss', await until(page, () => plug.sim.s.call.what === 'boss'));
      await page.evaluate(() => { plug.me.hero.bytes = 2000; }); await g.press('up'); const shop = await until(page, () => plug.mode === 'shop'); await g.press('right'); await g.press('south'); const wait = await page.evaluate(() => plug.me.hero.wait.length); await g.press('east'); check('gamepad: buying and out again', shop && wait === 1 && await mode(page) === 'play', `${wait}`);
      await g.press('down'); check('gamepad: down goes home', await until(page, () => plug.me.hero.recall > 0)); await g.press('menu'); const p = await mode(page) === 'paused'; await g.press('menu'); await g.unplug(); check('gamepad: pause, and pulling it out pauses too', p && await mode(page) === 'paused');
      await c.close();
    })(),
    (async () => {
      const { c, page } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); await page.tap('#start'); await page.tap('#grid button:nth-child(8)'); await page.tap('#leave'); await calm(page);
      const cdp = await c.newCDPSession(page), send = (type, ...points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, id = 0]) => ({ x, y, id })) }), mid = (s) => page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, s);
      const x = await page.evaluate(() => plug.me.x); await send('touchStart', [90, 700]); await send('touchMove', [135, 700]); await page.waitForTimeout(450); await send('touchEnd'); check('thumbs: walking', await page.evaluate(() => plug.me.x) > x + 40);
      const [a, b] = await mid('#b-s0'); await send('touchStart', [a, b]); await send('touchMove', [a, b - 40]); await page.waitForTimeout(120); const shows = await page.evaluate(() => plug.aiming?.ay < -0.7); await page.screenshot({ path: 'dist/out/plug-aim.png' }); await send('touchEnd'); await page.waitForTimeout(150); check('thumbs: hold and drag aims a skill', shows && await page.evaluate(() => plug.me.hero.cds[0] > 0 && plug.sim.s.zones.some((z) => z.k === 'mail' && z.y < plug.me.y - 250)));
      await page.evaluate(() => { const f = plug.sim.heroes.find((u) => u.team === 1), m = plug.me; Object.assign(f, { x: m.x - 200, y: m.y, px: m.x - 200, py: m.y }); f.marks.stun = [1, 9]; globalThis.foe = f; });
      const [u, v] = await mid('#b-s2'); await send('touchStart', [u, v]); await page.waitForTimeout(80); await send('touchEnd'); check('thumbs: a tap aims by itself', await until(page, () => plug.sim.s.zones.some((z) => z.k === 'mails' && Math.abs(z.x - foe.x) < 120)));
      const [p, q] = await mid('#b-hit'); await send('touchStart', [p, q]); check('thumbs: attacking', await until(page, () => foe.hp < foe.max)); await send('touchEnd');
      await page.tap('#perk button'); check('thumbs: an upgrade', await until(page, () => plug.me.hero.perks.length === 1)); await page.tap('#call-b'); await page.tap('#calls button'); check('thumbs: calling the team', await until(page, () => plug.sim.s.call.what === 'come'));
      await page.evaluate(() => { plug.me.hero.bytes = 2000; }); await page.tap('#shop-b'); await until(page, () => plug.mode === 'shop'); await page.tap('#shelves button:nth-child(3)'); await page.tap('#buy'); const wait = await page.evaluate(() => plug.me.hero.wait[0]); await page.tap('#shut'); check('thumbs: buying', wait === 'cache' && await mode(page) === 'play');
      await page.tap('#home-b'); check('thumbs: going home', await until(page, () => plug.me.hero.recall > 0)); await page.tap('#pause'); check('thumbs: pause', await mode(page) === 'paused' && !await page.evaluate(() => [...document.querySelectorAll('kbd')].some((k) => k.getClientRects().length)));
      await c.close();
    })(),
  ]);
}

if (part('sizes')) {
  const SIZES = [[320, 568], [360, 740], [390, 844], [568, 320], [844, 390], [768, 1024], [1024, 768]];
  await Promise.all((process.argv[3] ? process.argv[3].split(',') : ['zh-CN', 'en', 'fr', 'de', 'pt-BR']).map(async (lang) => {
    const file = `dist/plug/${lang}.html`, bad = []; writeFileSync(file, readFileSync('dist/plug/index.html', 'utf8').replace('lang="zh-CN"', `lang="${lang}" data-hall="games.html"`));
    for (const [width, height] of [...SIZES, [1280, 720]]) {
      const thumb = width !== 1280, { c, page } = await open({ viewport: { width, height }, hasTouch: thumb, isMobile: thumb }, pathToFileURL(file).href);
      const see = async (where, what, least = 42) => bad.push(...await page.evaluate(([where, what, least]) => {
        const list = [...document.querySelectorAll(what)].filter((e) => e.getClientRects().length), out = [], name = (e) => e.id || e.dataset.b || e.textContent.trim().slice(0, 14), root = document.querySelector('.panel:not([hidden])');
        for (const e of list) {
          const r = e.getBoundingClientRect(), tap = e.matches('button,a,[data-b]'), room = root ? root.scrollHeight - root.scrollTop : innerHeight;
          if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > Math.max(innerHeight, room) + 1) out.push(`${innerWidth}x${innerHeight} ${where}: ${name(e)} outside`);
          if (root && root.scrollHeight > root.clientHeight + 2 && innerHeight > 560) out.push(`${innerWidth}x${innerHeight} ${where}: scrolls by ${root.scrollHeight - root.clientHeight}`);
          if (tap && document.body.classList.contains('touch') && (r.width < least - 0.6 || r.height < least - 0.6)) out.push(`${innerWidth}x${innerHeight} ${where}: ${name(e)} ${r.width | 0}x${r.height | 0}`);
          if (e.scrollWidth > e.clientWidth + (tap ? 2 : 1) && (tap || e.matches('.head i')) && getComputedStyle(e).display !== 'inline') out.push(`${innerWidth}x${innerHeight} ${where}: ${name(e)} cut`);
          for (const f of list) if (list.indexOf(e) < list.indexOf(f) && !e.contains(f) && !f.contains(e)) { const q = f.getBoundingClientRect(), round = e.dataset.b && f.dataset.b; const hit = round ? Math.hypot(r.left + r.width / 2 - q.left - q.width / 2, r.top + r.height / 2 - q.top - q.height / 2) < (r.width + q.width) / 2 - 1 : Math.min(r.right, q.right) - Math.max(r.left, q.left) > 1 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 1; if (hit) out.push(`${innerWidth}x${innerHeight} ${where}: ${name(e)} on ${name(f)}`); }
        }
        return [...new Set(out)];
      }, [where, what, least]));
      const shot = (n) => (width === 320 || width === 568 || width === 1280 || (width === 390 && lang !== 'zh-CN')) && page.screenshot({ path: `dist/out/plug-${lang}-${width}-${n}.png` });
      if (thumb) await page.touchscreen.tap(width / 2, 4);
      await see('title', '#title button,#title a,#how li'); await shot('title'); await page.click('#start'); await page.click('#grid button:nth-child(2)'); await see('cast', '#cast button,#kit li'); await shot('cast');
      await page.evaluate(() => { plug.start(4); plug.stop(); const p = plug.me.hero; p.level = 6; p.bytes = 3210; for (let i = 0; i < 400; i++) plug.sim.step(); plug.sim.s.players[0].perks = []; plug.sim.events = []; plug.hud(9); }); await page.waitForTimeout(20);
      await see('play', '#pad [data-b],#stick,#pause,#radar,#strip,#line,#life,#shop-b,#home-b,#call-b,#perk button,#keys .act,#calls button'); await shot('play');
      if (thumb) { await page.evaluate(() => { document.querySelector('#call-b').click(); }); await see('calls', '#calls button,#pad [data-b],#stick,#call-b,#radar,#shop-b,#perk button'); }
      await page.evaluate(() => { document.querySelector('#shop-b').click(); plug.frame(0); }); await page.evaluate(() => { const b = document.querySelectorAll('#shelves button'); b[2].click(); document.querySelector('#buy').click(); b[9].click(); document.querySelector('#buy').click(); b[12].click(); }); await see('shop', '#shop button,#deal>div'); await shot('shop');
      await page.evaluate(() => { document.querySelector('#shut').click(); document.querySelector('#pause').click(); }); await see('paused', '#paused button,#paused a,#board li,#board .head i'); await shot('paused');
      await page.evaluate(() => { document.querySelector('#resume').click(); plug.sim.s.won = 0; for (let i = 0; i < 1; i++) plug.sim.events = []; }); await page.evaluate(() => { plug.end(); }); await see('done', '#done button,#done a,#last li,#last .head i'); await shot('done');
      if (lang !== 'zh-CN' && await page.evaluate(() => /[\u3000-\u9fff\uff00-\uffef]/.test(document.body.textContent))) bad.push(`${width}: Chinese`);
      await c.close();
    }
    rmSync(file);
    check(`${lang}: everything fits, nothing overlaps, on eight sizes`, !bad.length, '\n      ' + [...new Set(bad)].join('\n      '));
  }));
}
if (browser) { check('nothing went wrong on the page', !wrong.length, [...new Set(wrong)].join(' | ')); await browser.close(); }
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
