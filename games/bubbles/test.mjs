// The bubbles: the rules on their own, then the page with keys, a gamepad and thumbs.
// Needs `bun build.mjs --bubbles` first. `rules`, `page` or `sizes` runs one part.
import { pick, to } from '../../test/menu-way.mjs';
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { plug } from '../../test/gamepad.mjs';

mkdirSync('dist/out', { recursive: true });
let failures = 0;
const only = process.argv[2];
const part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };
const bundle = await build({ stdin: { contents: "export * from './games/bubbles/src/sim';export * from './games/bubbles/src/data'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Sim, HZ, COLS, ROWS, FLOOR, BOX, PHOTO, TORN, WALL, FOLD, RIGHT, HOME1, HOME2, FUSE, HANG, MUTE, HAUL, COOL, FIRST, POP, SKILLS, ROUND, WINS, PLANS, CAST, hard, lay } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const secs = (n) => Math.ceil(n * HZ) + 1;

/** An empty field on which nobody does anything by themselves: the first is at 5, 5, the rest far off in the corners. */
function field(more = {}) {
  const sim = new Sim({ seed: 7, mode: 'clear', sides: 'two', map: 0, level: 1, hero: 'badger', skill: '', ...more });
  const { s } = sim;
  s.phase = 'play';
  s.grid = s.grid.map((v) => (v === HOME1 || v === HOME2 ? v : FLOOR));
  s.people.forEach((p, i) => Object.assign(p, { mind: null, tool: '', x: [5.5, 0.5, 14.5, 14.5][i] ?? 14.5, y: [5.5, 0.5, 0.5, 10.5][i] ?? 9.5 }));
  const go = (ticks, ...inputs) => { const all = []; for (let i = 0; i < ticks; i++) { sim.step(Object.fromEntries(inputs.map((v, id) => [id, { x: 0, y: 0, drop: false, use: false, ...v }]))); all.push(...sim.events); } return all; };
  return { sim, s, me: s.people[0], mate: s.people[1], foe: s.people[2], go, put: (p, x, y) => Object.assign(p, { x: x + 0.5, y: y + 0.5 }), set: (x, y, v) => { s.grid[y * COLS + x] = v; } };
}

if (part('rules')) {
  {
    const { s, me, go, put } = field(); me.far = 3;
    go(1, { drop: true }); go(1);
    go(1, { drop: true });
    check('one bubble at a time to begin with', s.bubbles.length === 1);
    put(me, 9, 9);
    const early = go(secs(FUSE) - 6).some((e) => e.e === 'send'), at = go(12).find((e) => e.e === 'send');
    check('it goes out after its three dots, as far as it reaches', !early && at?.arms.join() === '3,3,3,3' && s.flames.length === 13, `${s.flames.length}`);
  }
  {
    const { s, me, go, put, set } = field(); me.far = 4;
    set(6, 5, WALL); set(4, 5, BOX); set(3, 5, BOX); set(5, 4, PHOTO);
    go(1, { drop: true }); put(me, 9, 9); go(secs(FUSE));
    check('a wall stops it, one box goes and the next stays, a picture tears first', s.grid[5 * COLS + 6] === WALL && s.grid[5 * COLS + 4] === FLOOR && s.grid[5 * COLS + 3] === BOX && s.grid[4 * COLS + 5] === TORN);
  }
  {
    const { s, me, foe, go, put } = field(); put(foe, 7, 5);
    go(1, { drop: true }, {}, {}); put(me, 9, 9); go(40); go(1, {}, {}, { drop: true }); put(foe, 14, 0);
    const n = go(secs(FUSE) - 40).filter((e) => e.e === 'send').length;
    check('one sets off the next', n === 2 && !s.bubbles.length);
  }
  {
    const { s, me, mate, go, put } = field();
    go(1, { drop: true }); go(secs(FUSE));
    const hung = me.hang > 0, x = me.x; go(20, { x: 1 });
    check('one is hit by one\'s own and cannot move', hung && me.x === x);
    put(mate, 5, 5); const e = go(1);
    check('a teammate frees by touch, and for a moment nothing harms', !me.hang && me.safe > 1 && mate.helps === 1 && e.some((q) => q.e === 'freed') && s.phase === 'play');
  }
  {
    const { me, foe, go, put } = field(); put(foe, 6, 5);
    go(1, { drop: true }); put(me, 9, 9); go(secs(FUSE)); const hung = foe.hang > 0;
    const { x, y } = foe; Object.assign(me, { x: x + 0.3, y }); go(1);
    check('an opponent knocks out by touch, and it counts', hung && foe.out && me.hits === 1);
  }
  {
    const { me, go } = field(); go(1, { drop: true }); go(secs(FUSE)); go(secs(HANG));
    check('nobody comes: out after five seconds', me.out && me.gone < 0);
  }
  {
    const { me, go } = field(); me.tool = 'redo'; go(1, { drop: true }); go(secs(FUSE)); go(1, { use: true });
    check('"refresh" frees oneself, once', !me.hang && !me.tool);
  }
  {
    const { me, go } = field(); me.tool = 'mute'; go(1, { drop: true }); go(secs(FUSE) - 60); go(1, { use: true }); go(90);
    check('"mute" lets messages through', !me.hang && me.mute > 0 && me.mute < MUTE);
  }
  {
    const { s, me, go, put } = field(); me.tool = 'timer'; go(1, { use: true }); put(me, 9, 9); go(secs(FUSE) + 30);
    const waits = s.bubbles.length === 1; go(1); const e = go(1, { use: true }), f = go(1);
    check('"timed" goes out when one says so', waits && [...e, ...f].some((q) => q.e === 'send'));
  }
  {
    const { s, me, go, put, set } = field(); me.push = true; set(10, 5, WALL); go(1, { drop: true }); put(me, 4, 5); go(50, { x: 1 });
    check('a pushed bubble slides up to the wall', s.bubbles[0] && Math.floor(s.bubbles[0].x) === 9 && me.x > 5, `${s.bubbles[0]?.x}`);
  }
  {
    const { me, go, set } = field(); set(6, 5, WALL); me.y = 5.8; go(40, { x: 1 });
    check('one is led round a corner', me.x > 6 && Math.abs(me.y - 6.5) < 0.01, `${me.x.toFixed(2)} ${me.y.toFixed(2)}`);
    const b = field(); b.set(5, 5, RIGHT); b.go(30);
    check('a scroll bar carries one along', b.me.x > 5.9);
    const c = field(); c.set(5, 5, FOLD); const far = c.sim.hidden(c.me, c.foe); c.put(c.foe, 6, 5);
    check('folded text hides one until somebody is beside it', far && !c.sim.hidden(c.me, c.foe) && !c.sim.hidden(c.me, c.mate));
  }
  {
    const { sim, s, me, go, put } = field({ mode: 'haul', sides: 'four' });
    const cell = (v) => { const i = s.grid.indexOf(v); return [i % COLS, Math.floor(i / COLS)]; };
    put(me, ...cell(HOME2)); go(secs(HAUL.pull)); const got = me.load; go(1, { drop: true });
    const none = !s.bubbles.length; put(me, 5, 5);
    check('a file takes a moment to fetch, and with it one drops nothing', got && none);
    put(me, ...cell(HOME1)); go(1); check('home with it is a point', s.goods[0] === 1 && !me.load);
    me.load = true; put(me, 5, 5); Object.assign(me, { hang: 0.01 }); go(3); check('who is out drops it and comes back', me.out && s.packs.length === 1 && me.gone > 0); go(secs(HAUL.back)); check('back after five seconds', !me.out && me.safe > 1);
    put(me, s.packs[0].cell % COLS, Math.floor(s.packs[0].cell / COLS)); go(1); check('it can be picked up again', me.load && !s.packs.length);
    s.goods[0] = HAUL.goal - 1; put(me, ...cell(HOME1)); go(1); check('five win', sim.s.phase === 'over' && s.won === 0);
  }
  {
    const kit = (skill, sides = 'four', hero = 'badger') => new Sim({ seed: 3, mode: 'clear', sides, map: 0, level: 1, hero, skill }).s.people;
    const plain = CAST.every((hero) => kit('', 'four', hero).every((p) => p.more === 1 && p.far === 2 && !p.fast && !p.push && !p.tool && !p.skill));
    check('who one is makes no difference, and without a skill nobody has one', plain);
    const [m, f, q, u] = ['more', 'far', 'fast', 'push'].map((k) => kit(k)[0]);
    check('one begins with the skill one took, and the others have one too', SKILLS.length === 13 && m.more === 3 && f.far === 5 && q.fast > 0 && u.push && kit('more').every((p) => p.skill));
    check('alone nobody has "refresh"', kit('redo', 'solo').every((p) => !p.skill) && Array.from({ length: 30 }, (_, seed) => new Sim({ seed, mode: 'clear', sides: 'solo', map: 0, level: 1, hero: 'fox', skill: 'far' }).s.people).flat().every((p) => p.skill !== 'redo'));
  }
  {
    // The skills one uses with the button.
    const take = (skill) => { const f = field(); f.me.skill = skill; return f; };
    let f = take('undo'); f.go(1, { drop: true }); f.go(2); f.go(1, { use: true });
    check('"unsend" takes the bubble back', !f.s.bubbles.length && f.me.cool > COOL.undo - 1);
    f.go(1, { drop: true }); f.go(2); f.go(1, { use: true }); check('and not again until it is there again', f.s.bubbles.length === 1);
    f = take('step'); f.go(60); f.go(60, { x: 1 }); const x = f.me.x; f.go(1, { use: true }); check('"back" goes to where one was', x > 8 && Math.abs(f.me.x - 5.5) < 0.1, `${x} ${f.me.x}`);
    f = take('popup'); f.me.dir = 1; f.foe.far = 5; f.put(f.foe, 8, 5); f.go(1, { use: true }, {}, { drop: true }); f.put(f.foe, 12, 9);
    const stood = f.s.grid[5 * COLS + 6] === POP; f.go(secs(FUSE)); check('"pop-up" stands in the way and takes the message', stood && !f.me.hang && f.s.grid[5 * COLS + 6] === FLOOR && !f.s.things.length);
    f = take('popup'); f.me.dir = 1; f.go(1, { use: true }); f.go(secs(4)); check('and goes by itself', f.s.grid[5 * COLS + 6] === FLOOR && !f.s.pops.length);
    f = take('ghost'); f.go(1, { use: true }); const unseen = f.sim.hidden(f.me, f.foe) && !f.sim.hidden(f.me, f.mate); f.go(1, { drop: true }); check('"incognito" until one drops', unseen && !f.sim.hidden(f.me, f.foe));
    f = take('direct'); f.me.dir = 2; f.go(1, { use: true }); f.put(f.me, 9, 9); const e = f.go(secs(FUSE)).find((q) => q.e === 'send'); check('"direct message" goes one way', e?.arms.join() === '5,0,0,0', `${e?.arms}`);
    f = take('jump'); f.me.dir = 1; f.go(1, { use: true }); const not = f.me.x === 5.5 && !f.me.cool; f.set(6, 5, WALL); f.go(1, { use: false }); f.go(1, { use: true }); check('"jump" gets over one wall, and only when there is one', not && f.me.x === 7.5);
    f = take('mute'); f.me.cool = 0; f.go(1, { drop: true }); f.go(secs(FUSE) - 30); f.go(1, { use: true }); f.go(50); check('"do not disturb" as a skill', !f.me.hang);
    f = take('redo'); f.me.cool = FIRST.redo; f.me.hang = 4; f.go(1, { use: true }); const early = f.me.hang > 0; f.me.cool = 0; f.go(1); f.go(1, { use: true }); check('"refresh" as a skill, but not right away', early && !f.me.hang && f.me.cool > 0);
    f = take('undo'); f.me.tool = 'mute'; f.go(1, { drop: true }); f.go(2); f.go(1, { use: true }); check('what one found is used first', f.me.mute > 0 && f.s.bubbles.length === 1);
  }
  {
    const { sim, s, me, go } = field(); s.clock = (ROUND + 40) * HZ; me.hits = 1; const e = go(1);
    check('when the page shuts on all at once, who knocked out more has the round', e.some((q) => q.e === 'round' && q.team === 0) && s.wins[0] === 1);
    s.wins[0] = WINS - 1; s.phase = 'play'; s.people.forEach((p, i) => { p.out = i > 1; p.hang = 0; }); go(1); check('two rounds win', sim.s.phase === 'over' && s.won === 0);
  }
  {
    // Every place that is not wall can be reached once the boxes are gone, and from every start the first bubble can be got away from.
    const bad = [];
    for (const plan of PLANS) {
      const { grid, starts } = lay(plan);
      const flood = (from, open) => { const seen = new Set([from]), todo = [from]; while (todo.length) { const i = todo.pop(), c = i % COLS; for (const [n, ok] of [[i - 1, c > 0], [i + 1, c < COLS - 1], [i - COLS, i >= COLS], [i + COLS, i < COLS * (ROWS - 1)]]) if (ok && !seen.has(n) && open(grid[n])) { seen.add(n); todo.push(n); } } return seen; };
      const all = flood(starts[0][0], (v) => !hard(v));
      if (grid.some((v, i) => !hard(v) && !all.has(i))) bad.push(`${plan.id}: shut in`);
      for (const s of starts.flat()) { const free = flood(s, (v) => v === FLOOR || v > TORN && v !== 12); if (![...free].some((i) => i % COLS !== s % COLS && Math.floor(i / COLS) !== Math.floor(s / COLS))) bad.push(`${plan.id}: no corner from ${s}`); }
      if (grid.some((v, i) => (v === WALL) !== (grid[i - (i % COLS) + COLS - 1 - (i % COLS)] === WALL))) bad.push(`${plan.id}: sides differ`);
    }
    check('four maps, the same for both sides, nobody shut in', PLANS.length === 4 && !bad.length, bad.join(', '));
  }
  {
    const run = () => { const sim = new Sim({ seed: 99, mode: 'clear', sides: 'four', map: -1, level: 1, hero: 'fox', skill: 'push' }, 1); for (let i = 0; i < 60 * HZ; i++) sim.step(); return sim; };
    const a = run(), copy = Sim.from(a.set, JSON.stringify(a.s), 1);
    check('the same seed gives the same game', JSON.stringify(a.s) === JSON.stringify(run().s));
    for (let i = 0; i < 20 * HZ; i++) { a.step(); copy.step(); }
    check('and it goes on the same from its written state', JSON.stringify(a.s) === JSON.stringify(copy.s));
    let bad = 0;
    for (const [mode, sides] of [['clear', 'four'], ['clear', 'two'], ['clear', 'solo'], ['haul', 'four'], ['haul', 'two']]) for (let seed = 1; seed < 4; seed++) {
      const sim = new Sim({ seed, mode, sides, map: -1, level: 1, hero: 'pig', skill: ['', 'more', 'jump'][seed - 1] }, 1);
      while (sim.s.phase !== 'over' && sim.s.tick < 1500 * HZ) { sim.step(); for (const p of sim.s.people) if (!p.out && hard(sim.at(Math.floor(p.x), Math.floor(p.y)))) bad++; }
      if (sim.s.phase !== 'over') bad++;
    }
    check('fifteen whole matches end, and nobody walks into a wall', !bad, `${bad}`);
    check('thirty-six to choose from', CAST.length === 36);
  }
}

const browser = part('page') || part('sizes') ? await chromium.launch() : null;
const url = pathToFileURL('dist/bubbles/index.html').href;
const wrong = [];
const open = async (options) => { const c = await browser.newContext(options); const page = await c.newPage(); page.on('pageerror', (e) => wrong.push(String(e))); return [c, page]; };
const look = (page) => page.evaluate(() => { const { s, set } = bubbles.sim, p = s.people[0]; return { x: p.x, y: p.y, out: p.out, tool: p.tool, hang: p.hang, sent: s.bubbles.filter((b) => b.by === 0).length, phase: s.phase, n: s.people.length, ...set, mode: bubbles.mode, game: set.mode }; });
const ready = (page) => page.waitForFunction(() => globalThis.bubbles?.sim?.s.phase === 'play');
/** Only the player does anything, on the first map. */
const calm = (page) => page.evaluate(() => { for (const p of bubbles.sim.s.people) p.mind = null; });
/** Out, with teammates still standing. */
const lose = (page) => page.evaluate(() => { const { s } = bubbles.sim; s.wins[1] = 1; for (const p of s.people) p.tool = ''; s.people[0].hang = 0.05; });
/** After the skipping: whether time runs faster, then the others are out too. */
const rest = async (page) => { const clock = () => page.evaluate(() => bubbles.sim.s.clock); const a = await clock(), t = Date.now(); await page.waitForTimeout(400); const fast = (await clock() - a) / ((Date.now() - t) / 1000 * HZ); await page.evaluate(() => { for (const p of bubbles.sim.s.people) if (!p.team) p.hang = 0.05; }); await page.waitForFunction(() => bubbles.mode === 'done'); return fast > 2; };

if (part('page')) await Promise.all([
  (async () => {
    // Keys, and nothing else.
    const [c, page] = await open({ viewport: { width: 1280, height: 760 } });
    await page.goto(url); await page.waitForSelector('#start');
    const on = (sel) => page.evaluate((sel) => document.querySelector(sel).getAttribute('aria-pressed') === 'true', sel), push = async (key, sel) => { for (let i = 0; i < 40 && !await on(sel); i++) { await page.keyboard.press(key); await page.waitForTimeout(20); } };
    await push('ArrowRight', '[aria-label="狐狸"]'); await push('Digit1', '#levels button:nth-child(3)'); await page.keyboard.press('KeyE'); await push('ArrowRight', '#skills button:nth-child(4)');
    await page.keyboard.press('Enter'); await push('Digit2', '#sides button:nth-child(2)'); await push('Digit3', '#maps button:nth-child(2)');
    await page.screenshot({ path: 'dist/out/bubbles-title.png' });
    await page.keyboard.press('Enter');
    let s = await look(page);
    check('keys: the settings are what is played', s.n === 4 && s.level === 2 && s.map === 0 && s.hero === 'fox' && s.skill === 'fast' && s.game === 'clear', JSON.stringify(s));
    await ready(page); await calm(page); const at = await look(page);
    await page.keyboard.down('d'); await page.waitForTimeout(350); await page.keyboard.up('d'); s = await look(page);
    await page.keyboard.press('Space'); await page.waitForTimeout(60); const sent = (await look(page)).sent;
    await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(150); await page.keyboard.up('ArrowLeft');
    check('keys: walk and drop', s.x > at.x + 0.7 && sent === 1 && (await look(page)).x < s.x, `${(s.x - at.x).toFixed(2)}`);
    await page.evaluate(() => { bubbles.sim.s.people[0].tool = 'mute'; }); await page.waitForTimeout(50); await page.screenshot({ path: 'dist/out/bubbles-play.png' });
    await page.keyboard.press('e'); await page.waitForTimeout(60); check('keys: use the tool', (await look(page)).tool === '');
    await page.keyboard.press('Escape'); check('Escape pauses', (await look(page)).mode === 'paused' && await page.isVisible('#paused')); await page.keyboard.press('KeyI'); check('the rules show what lies about', await page.locator('#items li').count() === 7 && await page.isVisible('#items')); await page.keyboard.press('Escape');
    await page.screenshot({ path: 'dist/out/bubbles-paused.png' });
    await page.keyboard.press('Escape'); check('and goes on', (await look(page)).mode === 'play');
    await lose(page); await page.waitForSelector('#skip:visible'); await page.screenshot({ path: 'dist/out/bubbles-out.png' }); await page.keyboard.press('Enter');
    await page.keyboard.down('Space');
    check('out, skipped to the end, and the result says so', await rest(page) && /输了/.test(await page.textContent('#result')) && (await page.locator('#list li').count()) === 5, await page.textContent('#result'));
    await page.screenshot({ path: 'dist/out/bubbles-done.png' });
    await page.keyboard.down('Space'); await page.keyboard.up('Space'); check('a key held since the round does not press "once more"', (await look(page)).mode === 'done');
    await page.keyboard.press('Enter'); check('once more with the same key', (await look(page)).mode === 'play');
    await page.reload(); await page.waitForSelector('#start');
    check('the settings are kept', await page.evaluate(() => document.querySelector('#sides button:nth-child(2)').getAttribute('aria-pressed') === 'true' && JSON.parse(localStorage.bubbles).hero === 'fox'));
    await c.close();
  })(),
  (async () => {
    // A gamepad, and nothing else.
    const [c, page] = await open({ viewport: { width: 1280, height: 760 } });
    const pad = await plug(page, 'playstation');
    await page.goto(url); await page.waitForSelector('#start');
    await pad.press('right'); const first = await page.evaluate(() => document.activeElement.ariaLabel); await pad.press('right');
    check('gamepad: its names are on the title, and it moves the choice', await page.evaluate(() => [...document.querySelectorAll('#title [data-mn-hint]')].some((e) => /L1|△|○/.test(e.dataset.mnHint))) && first !== await page.evaluate(() => document.activeElement.ariaLabel), first);
    await pad.press('menu'); await ready(page); await calm(page);
    const at = await look(page); await pad.stick(1, 0, false, 14); await pad.stick(0, 0); const s = await look(page);
    await pad.press('south'); const sent = (await look(page)).sent;
    await pad.hold('left', true, 8); await pad.hold('left', false);
    check('gamepad: stick and cross walk, a button drops', s.mode === 'play' && s.x > at.x + 0.3 && sent === 1 && (await look(page)).x < s.x, `${(s.x - at.x).toFixed(2)} ${sent}`);
    await page.evaluate(() => { bubbles.sim.s.people[0].tool = 'mute'; }); await pad.press('east'); check('gamepad: use the tool', (await look(page)).tool === '');
    await pad.press('menu'); check('gamepad: pauses', (await look(page)).mode === 'paused'); await pad.press('menu');
    await lose(page); await page.waitForSelector('#skip:visible'); check('gamepad: how to skip is written with its name', /✕/.test(await page.locator('#skip').innerText())); await pad.press('south');
    const fast = await rest(page); await pad.press('south'); check('gamepad: to the end and once more', fast && (await look(page)).mode === 'play');
    await pad.unplug(); check('unplugged it pauses', (await look(page)).mode === 'paused');
    await c.close();
  })(),
  ...[['upright', 'iPhone 13'], ['lying', 'iPhone 13 landscape']].map(async ([name, device]) => {
    // Thumbs, and nothing else.
    const [c, page] = await open({ ...devices[device], defaultBrowserType: undefined });
    await page.goto(url); await page.waitForSelector('#start');
    await page.screenshot({ path: `dist/out/bubbles-${name}-title.png` });
    await page.screenshot({ path: `dist/out/bubbles-${name}-choose.png` }); await page.tap('[aria-label="小猪"]'); await pick(page, '#skills button:nth-child(2)'); await page.screenshot({ path: `dist/out/bubbles-${name}-skills.png` }); await pick(page, '#modes button:nth-child(2)'); await pick(page, '#maps button:nth-child(5)'); await page.tap('#start'); await ready(page); await calm(page);
    const cdp = await c.newCDPSession(page);
    const spot = async (b) => { const r = await page.locator(b).boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
    const send = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    const at = await look(page), a = { ...(await spot('#stick')), id: 1 }, b = { ...(await spot('#b-drop')), id: 2 };
    await send('touchStart', a); const on = { ...a, x: a.x + 45 }; await send('touchMove', on); await page.waitForTimeout(350);
    await send('touchStart', on, b); await page.waitForTimeout(80);
    const s = await look(page); await page.screenshot({ path: `dist/out/bubbles-${name}.png` });
    await send('touchEnd');
    check(`${name}: one thumb walks while the other drops`, s.game === 'haul' && s.map === 3 && s.hero === 'pig' && s.skill === 'more' && s.x - at.x > 0.7 && s.sent === 1, `${(s.x - at.x).toFixed(2)} ${s.sent}`);
    await page.evaluate(() => { bubbles.sim.s.people[0].tool = 'mute'; }); await page.waitForTimeout(40);
    await send('touchStart', { ...(await spot('#b-use')), id: 3 }); await page.waitForTimeout(80); await send('touchEnd');
    check(`${name}: and uses the tool`, (await look(page)).tool === '');
    await page.tap('#pause'); const held = (await look(page)).mode; await page.tap('#leave'); await pick(page, '#modes button:nth-child(1)'); await page.tap('#start'); await ready(page); await calm(page);
    await lose(page); await page.waitForSelector('#skip:visible'); await page.waitForTimeout(80); await page.screenshot({ path: `dist/out/bubbles-${name}-out.png` }); await page.tap('#skip'); const fast = await rest(page);
    await page.screenshot({ path: `dist/out/bubbles-${name}-done.png` }); await page.tap('#again');
    check(`${name}: pause, settings, skip and once more by touch`, held === 'paused' && fast && (await look(page)).mode === 'play');
    await c.close();
  }),
]);
if (part('page')) {
  const [c, page] = await open({ ...devices['iPhone 13'], defaultBrowserType: undefined });
  await page.addInitScript(() => { const add = HTMLBodyElement.prototype.addEventListener; window.heard = []; HTMLBodyElement.prototype.addEventListener = function (t, ...a) { if (this === document.body) window.heard.push(t); return add.call(this, t, ...a); }; });
  await page.goto(url); await page.waitForSelector('#start'); await page.tap('#start');
  check('the body listens for touches, without which an iPhone sends none into a frame', await page.evaluate(() => heard.includes('touchstart')));
  const ms = await page.evaluate(() => { const { sim, stage } = bubbles; bubbles.film(); for (let i = 0; i < 20 * 60; i++) sim.step(); const g = document.querySelector('#stage').getContext('2d'); const t = performance.now(); for (let i = 0; i < 120; i++) { stage.remember(sim); sim.step(); stage.events(sim, 0); stage.draw(sim, 0, 1, 1 / 60, true); } g.getImageData(0, 0, 1, 1); return (performance.now() - t) / 120; });
  check('a picture and a step take less than 8 ms here', ms < 8, `${ms.toFixed(2)} ms`);
  await c.close();
}

if (part('sizes')) {
  // Every size on which it is played by touch, in every language: what one needs is on the screen, all of it, and nothing on top of another.
  const html = readFileSync('dist/bubbles/index.html', 'utf8');
  await Promise.all(['zh-CN', 'en', 'fr', 'de', 'pt-BR'].map(async (lang) => {
    const file = `dist/bubbles/test-${lang}.html`;
    writeFileSync(file, html.replace('lang="zh-CN"', `lang="${lang}" data-hall="games.html"`));
    const cut = [];
    for (const [width, height] of [[320, 568], [375, 553], [390, 664], [430, 820], [568, 290], [750, 342], [820, 1106], [1106, 750]]) {
      const [c, page] = await open({ viewport: { width, height }, isMobile: true, hasTouch: true });
      await page.goto(pathToFileURL(file).href); await page.waitForSelector('#start');
      const see = async (where, what) => cut.push(...await page.evaluate(([where, what]) => {
        const list = [...document.querySelectorAll(what)].filter((e) => e.offsetParent || getComputedStyle(e).position === 'fixed' && e.getClientRects().length), out = [];
        const box = (e) => e.getBoundingClientRect(), name = (e) => e.id || e.getAttribute('aria-label') || e.textContent;
        for (const e of list) {
          const r = box(e);
          if (r.left < 0 || r.top < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push(`${innerWidth} ${where}: ${name(e)} is cut`);
          if (/^(A|BUTTON)$/.test(e.tagName) && (r.height < 41.5 || r.width < 27) && !e.classList.contains('link')) out.push(`${innerWidth} ${where}: ${name(e)} is ${Math.round(r.width)}x${Math.round(r.height)}`);
          if (e.scrollWidth > e.clientWidth + 1 && e.tagName === 'BUTTON') out.push(`${innerWidth} ${where}: ${name(e)} overflows`);
          for (const f of list) if (e !== f && !e.contains(f) && !f.contains(e)) { const q = box(f); if (Math.min(r.right, q.right) - Math.max(r.left, q.left) > 1 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 1 && list.indexOf(e) < list.indexOf(f)) out.push(`${innerWidth} ${where}: ${name(e)} on ${name(f)}`); }
        }
        return out;
      }, [where, what]));
      await page.touchscreen.tap(width / 2, 4); await see('title', '#title button,#title a');
      for (const [at, e] of [['skills', '#skills button:nth-child(12)'], ['match', '#modes button']]) { await to(page, e); await see(at, '#title button,#title a,#title [data-line]'); if ([320, 390, 568].includes(width)) await page.screenshot({ path: `dist/out/bubbles-${lang}-${width}-${at}.png` }); await page.tap(e); }
      await page.tap('#start'); await ready(page);
      await page.evaluate(() => { bubbles.film(); const p = bubbles.sim.s.people[0]; p.hang = 9; p.tool = ''; p.push = true; bubbles.hud(3); });
      await see('play', '#b-drop,#b-use,#stick,#pause,#line,#strip,#stats');
      await page.evaluate(() => { document.querySelector('#skip').hidden = false; bubbles.hud(0.1); }); await see('out', '#skip,#pause,#line,#strip,#stats');
      if (width === 390 || width === 568) await page.screenshot({ path: `dist/out/bubbles-${lang}-${width}.png` });
      await page.evaluate(() => { document.querySelector('#pause').click(); }); await see('paused', '#paused button,#paused a');
      if (width === 320 || width === 568) await page.screenshot({ path: `dist/out/bubbles-${lang}-${width}-paused.png` });
      await page.evaluate(() => { const { sim } = bubbles; document.querySelector('#on').click(); for (let i = 0; i < 1e5 && sim.s.phase !== 'over'; i++) { sim.step(); } });
      await page.evaluate(() => { bubbles.sim.events = [{ e: 'over', team: 0 }]; bubbles.end(); }); await see('done', '#done button,#done a,#list .mine');
      { const r = await page.evaluate(() => JSON.parse(localStorage.getItem('scores'))?.rounds.at(-1)); check('the round is on the scoreboard', r?.g === 'bubbles' && ['won', 'lost', 'draw', 'done'].includes(r.r), JSON.stringify(r)); }
      if (width === 320 || width === 750) await page.screenshot({ path: `dist/out/bubbles-${lang}-${width}-done.png` });
      if (lang !== 'zh-CN' && await page.evaluate(() => /[\u3000-\u9fff\uff00-\uffef]/.test(document.body.textContent))) cut.push(`${width}: Chinese`);
      if (await page.evaluate(() => [...document.querySelectorAll('a.hall')].some((a) => a.hidden || a.getAttribute('href') !== 'games.html'))) cut.push('no way back');
      await c.close();
    }
    rmSync(file);
    check(`${lang}: all in its language and on the screen, on eight sizes`, !cut.length, [...new Set(cut)].join(', '));
  }));
}
if (browser) { check('nothing went wrong', !wrong.length, wrong.join(' | ')); await browser.close(); }
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
