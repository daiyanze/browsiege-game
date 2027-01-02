// The pinball tables: the rules on their own, then the page with keys, on an emulated phone and with a gamepad.
// Needs `bun build.mjs --pinball` first. `rules`, `keys`, `touch`, `pad` or `words` runs one part.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { build } from 'esbuild';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { plug } from '../../test/gamepad.mjs';

let failures = 0;
const only = process.argv[2], part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };

if (part('rules')) {
  const res = await build({ stdin: { contents: ['sim', 'bot', 'data', 'coins', 'tables', 'words'].map((f) => `export * from './games/pinball/src/${f}'`).join(';'), resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
  const { Sim, Bot, GOOD, idle, table, all, TABLES, ALL, WORTH, HARD, R, EDGE, FLIP } = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].contents).toString('base64'));
  const run = (sim, n, i = {}) => { const got = []; while (n-- > 0) { sim.step({ ...idle(), ...i }); got.push(...sim.events); } return got; };
  /** A table with one ball in play, put where it is needed. */
  const at = (id, x, y, vx = 0, vy = 0, level) => { const sim = new Sim(3, id, level); Object.assign(sim.s.balls[0], { x, y, ox: x, oy: y, vx, vy }); return sim; };
  const tags = (events) => events.filter((e) => e.e === 'hit').map((e) => e.tag);
  {
    // No two tables are built the same: what stands on them, not only where.
    const parts = (t) => [t.h, t.pins.length, t.bumps.length, t.flips.length, t.targets.length, t.lamps.length, t.holes.length, t.rails.length, t.spins.length, t.magnets.length, t.rings.length, t.captives.length, t.beasts.length, t.discs.length, t.arms.length, t.belts.length, t.doors.length, t.decks.length].join();
    check('ten tables, no two built alike', TABLES.length === 10 && new Set(all().map(parts)).size === 10);
    check('three different tasks each, with words and points', all().every((t) => new Set(t.tasks.map((k) => k.tag)).size === 3 && t.tasks.every((k) => WORTH[k.tag] > 0 && Object.values(ALL).every((w) => w.tasks[k.tag]?.(k.n)))));
    check('every table has its words', TABLES.every((id) => Object.values(ALL).every((w) => w.tables[id]?.every(Boolean))));
    const there = { bump: 'bumps', core: 'bumps', ramp: 'rails', up: 'rails', hole: 'holes', port: 'holes', lock: 'holes', multi: 'holes', spin: 'spins', cross: 'spins', magnet: 'magnets', lanes: 'lamps', deck: 'decks', arm: 'arms', eat: 'beasts', captive: 'captives', disc: 'discs', mover: 'targets', cannon: 'holes', brick: 'targets', bank: 'targets', target: 'targets', peg: 'pins' };
    check('and what its tasks ask for stands on it', all().every((t) => t.tasks.every((k) => t[there[k.tag]].length > 0)));
  }
  {
    const a = new Sim(5, 'chat'), b = new Sim(5, 'chat'), p = new Bot(GOOD, 1), q = new Bot(GOOD, 1);
    for (let i = 0; i < 2400; i++) { a.step(p.think(a)); b.step(q.think(b)); }
    check('same seed, same hands, same game', JSON.stringify(a.s) === JSON.stringify(b.s));
    const c = Sim.from(JSON.parse(JSON.stringify(a.s))); run(a, 300, { left: true }); run(c, 300, { left: true });
    check('a kept game goes on the same', JSON.stringify(a.s) === JSON.stringify(c.s));
  }
  {
    // Everywhere: a full shot gets out of the lane, balls never leave the table but at the bottom, and never get too fast.
    const bad = [];
    for (const id of TABLES) {
      const sim = new Sim(2, id); for (let i = 0; i < 54; i++) sim.step({ ...idle(), pull: true }); run(sim, 1); run(sim, 90);
      if (!sim.s.balls.some((b) => b.x < EDGE)) bad.push(`${id}: stays in the lane`);
      const bot = new Bot(GOOD, 9);
      for (let i = 0; i < 5400 && sim.s.phase === 'play'; i++) { sim.step(bot.think(sim)); for (const b of sim.s.balls) if (!(b.x > 2 && b.x < 98 && b.y > 1.5) || !Number.isFinite(b.vx + b.vy)) { bad.push(`${id}: ball at ${b.x.toFixed(1)}, ${b.y.toFixed(1)}`); i = 1e9; } }
    }
    check('balls get out of the lane and stay inside the walls', !bad.length, bad.join(' | '));
  }
  {
    const soft = new Sim(1, 'home'); run(soft, 6, { pull: true }); run(soft, 1); run(soft, 260); check('a weak shot rolls back to the plunger', soft.ready && soft.s.left === 3);
    // A flipper throws the ball up, and holds it while it is up.
    const up = at('home', 34, 208); let high = 240; for (let i = 0; i < 90; i++) { up.step({ ...idle(), left: up.s.balls[0].y > 214 || up.s.held[0] && i % 9 }); high = Math.min(high, up.s.balls[0].y); }
    check('a flipper shoots the ball up the table', high < 120, high.toFixed(0));
    const hold = at('home', 27, 208); run(hold, 400, { left: true }); check('and holds it while it is up', hold.s.balls.length === 1 && hold.s.balls[0].y < 217, hold.s.balls[0]?.y.toFixed(0));
    const no = at('home', 46.5, 210, 0, 50); no.s.save = 0; const e = run(no, 90); check('down the middle it is gone, and the next one waits', e.some((q) => q.e === 'lost') && no.s.left === 2 && no.ready);
    const back = at('home', 46.5, 210, 0, 50); back.s.save = 5; check('unless it was only just shot', run(back, 90).some((q) => q.e === 'saved') && back.s.left === 3);
  }
  {
    // Each thing does what it is there for.
    const bump = at('home', 33, 34, 0, 60), e = run(bump, 20); check('a bumper kicks and pays', tags(e).includes('bump') && bump.s.score >= WORTH.bump);
    const bank = new Sim(1, 'home'); bank.s.hp.fill(0, 4, 6); Object.assign(bank.s.balls[0], { x: 12, y: 73, vx: -80 }); const b = tags(run(bank, 20)); check('the last target of a row brings it down', b.includes('target') && b.includes('bank') && bank.s.hp[3] === 0); Object.assign(bank.s.balls[0], { x: 40, y: 160, vx: 0, vy: 0 }); run(bank, 130, { left: true, right: true }); check('and it comes up again', bank.s.hp[3] === 1);
    const ramp = at('servers', 22, 132, 0, -290), r = tags(run(ramp, 240)); check('a ramp leads over the other one to the far side', r.includes('ramp') && ramp.s.balls[0].x > 46, `${r}`);
    const weak = at('servers', 22, 129, 0, -70); let on = false; for (let i = 0; i < 150; i++) { weak.step(idle()); on ||= weak.s.balls[0].rail >= 0; } check('too slow, it rolls back out', on && !tags(weak.events).includes('ramp') && weak.s.balls[0].rail < 0);
    const port = at('router', 15, 44), o = tags(run(port, 50)); check('a portal leads to another one', o.includes('port') && port.s.balls[0].x > 60);
    const wall = new Sim(1, 'firewall'); wall.s.hp.fill(0); wall.s.hp[20] = 1; Object.assign(wall.s.balls[0], { x: 73.7, y: 88, vy: -120 }); const w = tags(run(wall, 30)); check('the last brick opens the wall', w.includes('brick') && w.includes('wall'));
    const ring = at('loading', 46.5, 88, 0, -150); ring.s.turn[0] = Math.PI / 2 + 0.6; const shut = run(ring, 30); const open = at('loading', 46.5, 88, 0, -170); open.s.turn[0] = Math.PI / 2 - 0.62; const got = run(open, 30); check('the ring lets a ball in only through its gap', !tags(shut).some((k) => k === 'core' || k === 'bump') && tags(got).some((k) => k === 'core' || k === 'bump'), `${tags(got)}`);
    const pull = at('feed', 34, 58), free = at('feed', 34, 58); pull.s.tick = 0; free.s.tick = 60 * 2; run(pull, 20); run(free, 20); check('a magnet bends the way', pull.s.balls[0].x < free.s.balls[0].x - 1, `${pull.s.balls[0].x.toFixed(1)} ${free.s.balls[0].x.toFixed(1)}`);
    const door = at('split', 40, 106, 150, -20); check('the door leads to the other half', tags(run(door, 5)).includes('cross') && door.s.balls[0].x > 46.5);
    const lift = at('scroll', 76, 330, 0, -300), l = []; for (let i = 0; i < 260 && !l.includes('up'); i++) l.push(...tags(run(lift, 1))); check('a lift leads one floor up', l.includes('up') && lift.s.balls[0].y < 232, `${lift.s.balls[0].y.toFixed(0)}`);
    const chat = at('chat', 46.5, 84); for (const n of [1, 2]) { run(chat, 3); check(`ball ${n} stays in the room, another one comes`, chat.s.locked === n && chat.ready && chat.s.left === 3); Object.assign(chat.s.balls[0], { x: 46.5, y: 84 }); } const m = tags(run(chat, 150)); check('and the third lets all three out', m.includes('multi') && chat.s.balls.length + chat.s.feed >= 3 && !chat.s.locked, `${chat.s.balls.length}`);
    const lit = at('home', 37.5, 24); lit.s.lit = [false, false, false, false, false, true, true]; const x = run(lit, 2); check('all letters make everything worth more', tags(x).includes('lanes') && lit.s.mult === 2 && !lit.s.lit.some(Boolean));
    const move = at('home', 50, 150); move.s.lit = [false, false, false, false, true, false, false]; run(move, 1, { right: true }); check('a flip moves the letters along', !move.s.lit[4] && move.s.lit.filter(Boolean).length === 1);
  }
  {
    // What was added later: at least five of these kinds on every table.
    const kinds = (t) => [t.rails.length, t.rails.some((r) => r.fork !== undefined), t.captives.length, t.beasts.length, t.discs.length, t.holes.some((h) => h.gun), t.targets.some((k) => k.move), t.bumps.some((b) => b.turn), t.kicks, t.posts.length, t.arrows.length, t.arms.length, t.belts.length, t.doors.length, t.decks.length].filter(Boolean).length;
    check('every table has at least eleven kinds of moving things', all().every((t) => kinds(t) >= 11), all().map(kinds).join());
    const beast = at('home', 30, 108, 0, -120), hits = []; for (let i = 0; i < 3; i++) { Object.assign(beast.s.balls[0], { x: 30, y: 106, vx: 0, vy: -120 }); hits.push(...run(beast, 8)); }
    check('three hits open the beast', tags(hits).filter((k) => k === 'beast').length === 3 && hits.some((e) => e.e === 'open') && beast.s.beast[0].open > 0);
    Object.assign(beast.s.balls[0], { x: 30, y: 106, vx: 0, vy: -160 }); const eaten = tags(run(beast, 20)), held = beast.s.balls[0].hole >= 0; run(beast, 80); check('it eats the ball and spits it out', eaten.includes('eat') && held && beast.s.balls[0].hole < 0 && beast.s.balls[0].y > 98, `${eaten}`);
    run(beast, 120, { left: true, right: true }); check('then it shuts again', !beast.s.beast[0].open && beast.s.beast[0].hp === 3);
    const gun = at('servers', 46.5, 104); run(gun, 30); const sits = gun.s.balls[0].hole >= 0, bang = tags(run(gun, 2, { left: true })); check('a cannon holds the ball until a flipper fires it', sits && bang.includes('cannon') && gun.s.balls[0].vy < -200); const late = at('servers', 46.5, 104); check('or goes off by itself', tags(run(late, 180)).includes('cannon'));
    const k = table('home').captives[0], cage = at('home', k.x - k.ux * 9, k.y - k.uy * 9, k.ux * 200, k.uy * 200), c = tags(run(cage, 40)); check('a caged ball is hit to the end, and comes back', c.includes('captive') && (run(cage, 120), cage.s.cage[0].at === 0), `${c}`);
    const disc = at('servers', 46.5, 126); run(disc, 12); check('a plate throws the ball aside', Math.abs(disc.s.balls[0].vx) > 15 && disc.s.hits > 0, disc.s.balls[0].vx.toFixed(0));
    const fork = [0, 1].map((n) => { const sim = at('router', 46.5, 134, 0, -280); sim.s.fork = n; for (let i = 0; i < 300 && sim.s.fork === n; i++) sim.step(idle()); return sim.s.balls[0].x; }); check('a forked track leads left and right in turn', fork[0] < 30 && fork[1] > 60, fork.map(Math.round).join());
    const side = at('home', 6, 220, 0, 40); const up = tags(run(side, 3)); check('a kicker sends a ball back from the outer lane, once', up.includes('kick') && side.s.balls[0].vy < -150 && !side.s.kick[0]); let top = 240; for (let i = 0; i < 90; i++) { run(side, 1); top = Math.min(top, side.s.balls[0]?.y ?? 240); } check('and back into play', top < 186 && side.s.balls.length === 1 && side.s.balls[0].x > 8, `${top.toFixed(0)} ${side.s.balls[0]?.x.toFixed(0)}`);
    const guard = at('home', 13.8, 192), first = guard.t.lamps.findIndex((l) => l.guard); guard.s.kick = [false, false]; for (let i = 0; i < 4; i++) guard.s.lit[first + i] = i !== 1; run(guard, 2); check('BACK makes both kickers and the post ready', guard.s.kick.every(Boolean) && guard.s.post > 10 && guard.s.mult === 1); Object.assign(guard.s.balls[0], { x: 46.5, y: 216, vx: 0, vy: 60 }); run(guard, 20); check('and the post stops a ball in the middle', guard.s.balls.length === 1 && guard.s.balls[0].y < 227, guard.s.balls[0]?.y.toFixed(0));
    const jack = at('home', 50, 150), n = jack.t.arrows.findIndex((a) => a.tag === 'spin'); jack.s.arrow = n; jack.hit('spin', 0, 0, 0); check('the lit shot pays a jackpot, then another one is lit', jack.s.score === WORTH.spin + WORTH.jackpot && jack.s.arrow !== n);
    const slide = new Sim(1, 'spam'), i = slide.t.targets.findIndex((q) => q.move), hit = Object.assign(slide.s.balls[0], { x: 30, y: 131, vx: 0, vy: -150 }); check('a target that moves can be hit again and again', tags(run(slide, 6)).includes('mover') && slide.s.hp[i] === 1 && !!hit);
  }
  {
    // The second floor, doors, windmills and belts.
    const d = table('home').decks[0], up = at('home', 58, 164, 0, -290); up.s.fork = 0; const e = []; for (let i = 0; i < 300 && !up.s.balls[0].deck; i++) e.push(...run(up, 1)); check('a track leads onto the deck', up.s.balls[0].deck && tags(e).includes('deck'));
    const m = (d.x0 + d.x1) / 2, on = at('home', m - 9, d.y1 - 14, 0, 20); on.s.balls[0].deck = true; let high = 240; for (let i = 0; i < 90 && on.s.balls[0].deck; i++) { on.step({ ...idle(), left: i > 12 }); high = Math.min(high, on.s.balls[0].y); } check('the flippers up there throw it', high < d.y1 - 22, high.toFixed(0));
    const off = at('home', m, d.y1 - 8, 0, 40); off.s.balls[0].deck = true; run(off, 40); check('past them it falls to the floor below', !off.s.balls[0].deck && off.s.balls[0].y > d.y1);
    const under = at('home', m, d.y0 + 8, 0, 60); run(under, 45); check('a ball below the deck passes under all of it', !under.s.balls[0].deck && !tags(under.events).length && under.s.balls[0].y > d.y0 + 30, under.s.balls[0].y.toFixed(0));
    const door = [0, 1].map((shut) => { const sim = at('servers', 46.5, 116, 0, -90); while (+sim.shut(0) !== shut) sim.s.tick++; sim.s.arrow = 0; run(sim, 9); return sim.s.balls[0].y; }); check('a door lets the ball through only while it is open', door[0] < 111 && door[1] > 112, door.map(Math.round).join());
    const mill = at('home', 71, 56, 0, 60), a = tags(run(mill, 30)); check('a windmill strikes the ball', a.includes('arm'), `${a}`);
    const belt = [0, 1].map((back) => { const sim = at('home', 85, 78, 0, 0); sim.s.tick = back * 300; run(sim, 12); return sim.s.balls[0].vy; }); check('a belt carries the ball, then the other way', belt[0] < 0 && belt[1] > 30, belt.map(Math.round).join());
  }
  {
    const sim = at('home', 46.5, 150), v = sim.s.balls[0].vy; run(sim, 1, { push: 1 }); check('a push moves the ball', sim.s.balls[0].vx > 30 && sim.s.balls[0].vy < v);
    let e = []; for (let i = 0; i < 4; i++) e = e.concat(run(sim, 3, { push: 0 })); check('too many of them and the flippers are dead', e.some((q) => q.e === 'tilt') && (run(sim, 9, { left: true }), sim.s.angle[0] === FLIP.rest));
    Object.assign(sim.s.balls[0], { x: 46.5, y: 238, vy: 40 }); run(sim, 30); check('until the next ball', !sim.s.tilt && sim.s.left === 2);
  }
  {
    const sim = at('home', 46.5, 150); const need = [0, 1, 2].map((i) => sim.need(i)), hit = (i) => { const n = sim.need(i) - sim.s.done[i]; for (let k = 0; k < n; k++) sim.hit(sim.t.tasks[i].tag, 0, 0); };
    hit(0); check('a task done brings lost balls back', sim.s.save > 10 && sim.s.tasks === 1); hit(1); check('two bring another ball', sim.s.feed === 1); hit(2); check('three clear the table, and the next round asks for more', sim.s.clears === 1 && [0, 1, 2].every((i) => sim.need(i) === need[i] * 2 && !sim.s.done[i]));
    const w = sim.s.score; sim.hit('bump', 0, 0); check('and everything is worth twice as much', sim.s.score - w === WORTH.bump * 2 * sim.s.mult);
  }
  {
    const lie = at('split', 24, 100); Object.assign(lie.s.balls[0], { sx: 24, sy: 100 }); lie.t = { ...lie.t, walls: [{ x1: 10, y1: 104, x2: 38, y2: 104, r: 1, kind: 'wall' }, { x1: 10, y1: 90, x2: 10, y2: 104, r: 1, kind: 'wall' }, { x1: 38, y1: 90, x2: 38, y2: 104, r: 1, kind: 'wall' }] }; let top = 200; for (let i = 0; i < 400; i++) { lie.step(idle()); if (i > 60 && lie.s.balls[0].x < 46) top = Math.min(top, lie.s.balls[0].y); if (top < 99) break; }
    check('a ball that lies still is thrown on', top < 99, top.toFixed(0)); check('easy gives more balls and leans less', HARD.easy.balls > HARD.normal.balls && HARD.easy.pull < HARD.hard.pull && R < 2.7);
  }
}

const URL0 = pathToFileURL(resolve('dist/pinball/index.html')).href;
const browser = only === 'rules' ? null : await chromium.launch();
const open = async (opts, url = URL0, kind) => {
  const page = await (await browser.newContext(opts)).newPage(), errors = [], pad = kind ? await plug(page, kind) : null;
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url);
  await page.waitForSelector('#title:not([hidden])');
  return { page, errors, pad };
};
const s = (page, f) => page.evaluate(`(() => { const { s } = pinball.sim; return ${f}; })()`);
/** A ball that hangs in the air over the flippers, so that nothing ends while the test looks. */
const float = (page) => page.evaluate(() => { const b = pinball.sim.s.balls[0]; Object.assign(b, { x: 40, y: 160, vx: 0, vy: 0, hole: -1, rail: -1 }); pinball.sim.s.save = 99; });
const toEnd = async (page, more = {}) => { await page.evaluate((more) => { const { s } = pinball.sim; Object.assign(s, { left: 1, save: 0, feed: 0 }, more); for (const b of s.balls) { b.rail = b.hole = -1; b.y = 999; } }, more); await page.waitForSelector('#done:not([hidden])'); };
const angles = (page) => s(page, 's.held.slice(0, 2).join()');

if (part('keys')) {
  const { page, errors } = await open({ viewport: { width: 1000, height: 640 } });
  await page.keyboard.press('ArrowDown'); check('ten tables to choose from, all drawn', await page.evaluate(() => [...document.querySelectorAll('#tables canvas')].filter((c) => { const g = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; return new Set(Array.from({ length: 300 }, (_, i) => g[i * 4 * Math.floor(g.length / 1200)])).size > 5; }).length) === 10);
  await page.click('#tables [data-value=servers]'); await page.click('#levels [data-value=hard]'); await page.click('#start');
  check('the chosen table and level', await s(page, 's.table + s.level') === 'servershard');
  check('it says how to shoot', /Space/.test(await page.innerText('#help')));
  await page.keyboard.down('Space'); await page.waitForTimeout(700); const pull = await s(page, 's.pull'); await page.keyboard.up('Space'); await page.waitForTimeout(500);
  check('hold and let go to shoot', pull > 0.4 && !(await page.evaluate(() => pinball.sim.ready)) && await page.isHidden('#help'), pull.toFixed(2));
  for (const [key, want] of [['ArrowLeft', 'true,false'], ['Slash', 'false,true'], ['KeyD', 'false,true'], ['ShiftLeft', 'true,false']]) { await float(page); await page.keyboard.down(key); await page.waitForTimeout(80); check(`${key} flips`, (await angles(page)) === want); await page.keyboard.up(key); }
  await page.waitForTimeout(60); check('and let go it falls', (await angles(page)) === 'false,false');
  await float(page); await page.keyboard.press('ArrowUp'); await page.waitForTimeout(60); check('up pushes the table', (await s(page, 's.heat')) > 0.5);
  await page.keyboard.press('Escape'); const t = await s(page, 's.tick'); await page.waitForTimeout(150); check('Escape stops it', await page.evaluate((k) => pinball.mode === 'paused' && pinball.sim.s.tick === k, t));
  await page.keyboard.press('Enter'); await page.waitForTimeout(80); check('Enter goes on', await page.evaluate(() => pinball.mode === 'play'));
  await page.setViewportSize({ width: 1000, height: 400 }); await page.waitForTimeout(100); const k = await page.evaluate(() => pinball.view.k); await page.keyboard.press('KeyV'); await page.waitForTimeout(100); check('V shows all of a table that does not fit', await page.evaluate((k) => pinball.view.k < k && Math.abs(pinball.view.k * 240 - innerHeight) < 2, k));
  await toEnd(page, { score: 4242, clears: 1, tasks: 3 });
  const r = await page.evaluate(() => JSON.parse(localStorage.getItem('scores'))?.rounds.at(-1)); check('it is on the scoreboard', r?.g === 'pinball' && r.r === 'won' && r.u === 'points' && r.n[0] === 4242, JSON.stringify(r));
  check('a record is told', await page.isVisible('#record') && (await page.innerText('#sum')) === '4,242');
  await page.keyboard.press('Enter'); await page.waitForTimeout(100); check('Enter plays again', await page.evaluate(() => pinball.mode === 'play' && pinball.sim.s.score === 0));
  await page.reload(); await page.waitForSelector('#title:not([hidden])'); check('table, level and record are kept', (await page.locator('#title [aria-pressed=true]').count()) === 2 && /4,242/.test(await page.innerText('#goals')));
  check('no errors', !errors.length, errors.join(' | ')); await page.close();
}
if (part('touch')) for (const [name, device] of [['upright', 'iPhone 13'], ['on its side', 'iPhone SE landscape']]) {
  const { page, errors } = await open({ ...devices[device] });
  await page.tap('#tables [data-value=router]'); await page.tap('#start'); await page.waitForTimeout(100);
  const cdp = await page.context().newCDPSession(page), touch = (type, list) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: list.map(([x, y], id) => ({ x, y, id })) });
  check(`${name}: no words about keys`, !(await page.locator('kbd:visible').count()));
  const { width, height } = page.viewportSize(), y = height * 0.6;
  await touch('touchStart', [[width * 0.8, y]]); await page.waitForTimeout(700); const pull = await s(page, 's.pull'); await touch('touchEnd', []); await page.waitForTimeout(500);
  check(`${name}: hold the right half and let go to shoot`, pull > 0.4 && !(await page.evaluate(() => pinball.sim.ready)), pull.toFixed(2));
  await float(page); await touch('touchStart', [[width * 0.2, y]]); await page.waitForTimeout(80); const a = await angles(page); await touch('touchMove', [[width * 0.2, y]]); await touch('touchStart', [[width * 0.2, y], [width * 0.8, y]]); await page.waitForTimeout(80); const b = await angles(page); await touch('touchEnd', []); await page.waitForTimeout(80);
  check(`${name}: each half has its flipper, both at once too`, a === 'true,false' && b === 'true,true' && (await angles(page)) === 'false,false', `${a} ${b}`);
  await float(page); await page.tap('#push'); await page.waitForTimeout(60); check(`${name}: the button pushes, and does not flip`, (await s(page, 's.heat')) > 0.5 && (await angles(page)) === 'false,false');
  const small = await page.evaluate(() => { const all = [...document.querySelectorAll('button')].filter((e) => e.checkVisibility()).map((e) => [e.id, e.getBoundingClientRect()]), score = document.querySelector('#side').getBoundingClientRect(); return all.filter(([, r], i) => r.width < 42 || r.height < 42 || r.left < 0 || r.right > innerWidth || r.bottom > innerHeight || all.some(([, q], j) => i !== j && r.left < q.right && q.left < r.right && r.top < q.bottom && q.top < r.bottom)).map(([id]) => id).concat(innerWidth > innerHeight && pinball.view.left < score.right ? ['score'] : []); });
  check(`${name}: the buttons are big enough and not over each other`, !small.length, small.join());
  await page.tap('#pause'); check(`${name}: the button pauses`, await page.evaluate(() => pinball.mode === 'paused')); await page.tap('#on');
  await toEnd(page); await page.tap('#again'); await page.waitForTimeout(100); check(`${name}: and again`, await page.evaluate(() => pinball.mode === 'play'));
  await page.evaluate(() => document.querySelector('#leave').click()); await page.tap('#tables [data-value=scroll]'); await page.tap('#start'); await page.waitForTimeout(200);
  check(`${name}: the long table begins at its lower end and follows the ball`, await page.evaluate(async () => { const { view, sim } = pinball, low = view.cam + (innerHeight - view.room.top) / view.k; const b = sim.s.balls[0]; Object.assign(b, { x: 46, y: 40, vx: 0, vy: 0 }); await new Promise((r) => setTimeout(r, 900)); return low > 320 && view.cam < 60; }));
  check(`${name}: no errors`, !errors.length, errors.join(' | ')); await page.close();
}
if (part('pad')) {
  const { page, errors, pad } = await open({ viewport: { width: 1000, height: 640 } }, URL0, 'playstation');
  await pad.press('right'); const first = await page.evaluate(() => document.activeElement.id || document.activeElement.dataset.value); await pad.press('menu'); await page.waitForTimeout(80);
  check('the menu button starts', await page.evaluate(() => pinball.mode === 'play'), first);
  const said = await page.innerText('#help'); check('the hint has its own names', !/Space|[{}]/.test(said), said);
  await pad.hold('south'); await page.waitForTimeout(700); const pull = await s(page, 's.pull'); await pad.hold('south', false); await page.waitForTimeout(400); check('south shoots', pull > 0.4 && !(await page.evaluate(() => pinball.sim.ready)));
  for (const [b, want] of [['l1', 'true,false'], ['r2', 'false,true']]) { await float(page); await pad.hold(b); await page.waitForTimeout(60); check(`${b} flips`, (await angles(page)) === want); await pad.hold(b, false); }
  await float(page); await pad.press('west'); await page.waitForTimeout(60); check('west pushes', (await s(page, 's.heat')) > 0.5);
  await pad.press('menu'); check('the menu button pauses', await page.evaluate(() => pinball.mode === 'paused')); await pad.press('south'); await page.waitForTimeout(60); check('the yes button goes on', await page.evaluate(() => pinball.mode === 'play'));
  await toEnd(page); await pad.press('south'); await page.waitForTimeout(100); check('and it starts again', await page.evaluate(() => pinball.mode === 'play'));
  await page.evaluate(() => document.querySelector('#leave').click()); await page.waitForTimeout(80); await pad.press('up', 'right'); check('a table is chosen with the cross', await page.evaluate(() => document.activeElement.dataset.value && document.activeElement.getAttribute('aria-pressed') === 'true'), await pad.focus());
  await pad.press('menu'); await pad.unplug(); check('pulled out, it waits', await page.evaluate(() => pinball.mode === 'paused'));
  check('no errors', !errors.length, errors.join(' | ')); await page.close();
}
if (part('words')) {
  const html = readFileSync('dist/pinball/index.html', 'utf8');
  const tight = (page) => page.evaluate(() => [...document.querySelectorAll('.mn-panel:not([hidden]),.mn-panel:not([hidden]) :is(.mn-page,button,a,h1,h2),#tables b,.ingame .aim,.ingame #side,#push,#help')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1 || e.scrollWidth > e.clientWidth + 1 || (e.matches('.mn-panel,.mn-page,.aim') && e.scrollHeight > e.clientHeight + 1)); }).map((e) => `${e.id || e.textContent} ${e.scrollWidth - e.clientWidth},${e.scrollHeight - e.clientHeight}`));
  await Promise.all(['zh', 'en', 'fr', 'de', 'pt'].map(async (lang) => {
    const file = resolve(`dist/pinball/words-${lang}.html`), bad = [];
    writeFileSync(file, html.replace('lang="zh-CN"', `lang="${lang}" data-hall="games.html"`));
    for (const [kind, opts] of [['pc', { viewport: { width: 1000, height: 640 } }], ['upright', { ...devices['iPhone SE'], deviceScaleFactor: 1 }], ['side', { ...devices['iPhone SE landscape'], deviceScaleFactor: 1 }]]) {
      const { page, errors } = await open(opts, pathToFileURL(file).href), look = async (at) => { for (const w of await tight(page)) bad.push(`${kind} ${at}: ${w}`); };
      if (await page.getAttribute('#title a.hall', 'href') !== 'games.html') bad.push('no way back');
      if (kind !== 'pc') await page.tap('#name');
      for (const id of await page.evaluate(() => [...document.querySelectorAll('#tables [data-value]')].map((e) => e.dataset.value))) {
        await page.evaluate((id) => { document.querySelector(`#tables [data-value=${id}]`).click(); }, id); await look(`title ${id}`);
        if (id === 'chat' && process.env.PICS) await page.screenshot({ path: `${process.env.PICS}/${lang}-${kind}-title.png` });
        await page.evaluate(() => document.querySelector('#start').click()); await page.waitForTimeout(60); await look(`play ${id}`);
        if (id === 'chat' && process.env.PICS) await page.screenshot({ path: `${process.env.PICS}/${lang}-${kind}-play.png` });
        await page.evaluate(() => document.querySelector('#pause').click()); if (id === 'home') await look('paused'); if (id !== 'chat') await page.evaluate(() => document.querySelector('#leave').click()); else await page.evaluate(() => document.querySelector('#on').click());
      }
      await page.evaluate(() => { const { s } = pinball.sim; s.mult = 5; s.clears = 9; s.done = [999, 0, 11]; s.save = 9; }); await page.waitForTimeout(80); await look('full');
      await toEnd(page, { score: 98765432 }); await look('done');
      if (lang !== 'zh' && /[\u4e00-\u9fff]/.test(await page.evaluate(() => document.body.textContent))) bad.push('Chinese left over');
      bad.push(...errors); await page.close();
    }
    rmSync(file); check(`${lang}: everything is said and fits`, !bad.length, [...new Set(bad)].slice(0, 12).join(' | '));
  }));
}
await browser?.close();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
