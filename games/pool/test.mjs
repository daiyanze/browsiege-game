// The billiards: how balls move and the three sets of rules on their own, then the page with a mouse, a gamepad
// and a finger. Needs `bun build.mjs --pool` first. `rules`, `mouse`, `camera`, `games`, `touch`, `pad`
// or `sizes` runs one part, `sizes 1` also leaves pictures of every screen in dist/out.
import { chromium } from '../../shared/tools/browser.mjs';
import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { plug } from '../../test/gamepad.mjs';

mkdirSync('dist/out', { recursive: true });
let failures = 0;
const only = process.argv[2];
const part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };
const bundle = await build({ stdin: { contents: "export * from './games/pool/src/rules';export * from './games/pool/src/physics';export * from './games/pool/src/bots';export * from './games/pool/src/data';export * from './games/pool/src/table'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Match, YELLOW, BLACKBALL, table, KINDS } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));

/** A game after the break with only these balls: { id: [x, y] }, the white one is 0. */
function lay(kind, at, more = {}) {
  const m = Match.start({ kind, race: 1, seed: 3, reds: 15 });
  for (const b of m.s.balls) { const p = at[b.id]; b.on = !!p; if (p) { b.x = p[0]; b.y = p[1]; } }
  Object.assign(m.s, { isBreak: false, hand: null, turn: 0, breaker: 0, canPush: false, ...more });
  return m;
}
/** Aims so that this ball goes to that pocket. */
function at(m, id, hole, force = 0.45, more = {}) {
  const o = m.get(id), h = m.table.holes[hole], c = m.cue, d = Math.hypot(h.x - o.x, h.y - o.y), r = 2 * m.table.r, gx = o.x - ((h.x - o.x) / d) * r, gy = o.y - ((h.y - o.y) / d) * r;
  return { angle: Math.atan2(gy - c.y, gx - c.x), force, side: 0, high: 0, ...more };
}
const news = (m, n) => m.news.find((e) => e.n === n);

if (part('rules')) {
  const holes = table('nine').holes, right = holes.findIndex((h) => h.x > 0 && h.y > 0);
  for (const kind of KINDS) {
    const m = Match.start({ kind, race: 1, seed: 8 }), t = m.table;
    m.play({ angle: Math.atan2(-m.cue.y, t.w / 4 - m.cue.x), force: 1, side: 0, high: 0 });
    check(`${kind}: a break spreads the balls and none leaves the table`, m.physics.still && m.s.balls.every((b) => !b.on || (Math.abs(b.x) < t.w / 2 + 0.02 && Math.abs(b.y) < t.h / 2 + 0.02)) && m.physics.knocks.length > 20, `${m.physics.knocks.length} knocks`);
    const again = Match.start({ kind, race: 1, seed: 8 });
    again.play({ angle: Math.atan2(-again.cue.y, t.w / 4 - again.cue.x), force: 1, side: 0, high: 0 });
    check(`${kind}: the same shot ends the same way`, JSON.stringify(again.s) === JSON.stringify(m.s));
  }
  {
    // Straight into a corner, so that only the white one is left to look at.
    const h = holes[right], ux = Math.SQRT1_2, uy = ux, on = (d) => [h.x - ux * d, h.y - uy * d];
    const run = (high) => { const m = lay('nine', { 0: on(1), 1: on(0.45), 9: [-1, 0.4] }); m.play({ angle: Math.atan2(uy, ux), force: 0.65, side: 0, high }); return m.cue.on && !m.get(1).on ? 1 - Math.hypot(h.x - m.cue.x, h.y - m.cue.y) : NaN; };
    const [draw, stun] = [run(-1), run(-0.35)];
    const m = lay('nine', { 0: [-0.9, 0.1], 1: [-0.4, 0.1], 9: [1, -0.4] }); m.play({ angle: 0, force: 0.4, side: 0, high: 1 });
    check('low comes back, high goes on', draw < 0.4 && stun > draw + 0.1 && m.cue.x > -0.3, `${draw.toFixed(2)} ${stun.toFixed(2)} ${m.cue.x.toFixed(2)} m`);
  }
  {
    // Along the table, struck beside its middle: how far it has gone sideways after 60 cm, and how long the shot lasts.
    const bend = (lift, side, high = 0) => { const m = lay('nine', { 0: [-0.9, 0], 9: [1, 0.5] }), b = m.cue; m.physics.shoot(b, { angle: 0, force: 0.55, side, high, lift }); const v = b.vx; m.physics.run(() => b.x > -0.3 || b.vx < 0); return [b.y, v]; };
    const [level, right, left, middle, more] = [bend(0, 0.8), bend(0.6, 0.8), bend(0.6, -0.8), bend(0.6, 0), bend(1.04, 0.8)];
    check('a raised cue bends the way to the side that is struck, and takes speed', Math.abs(level[0]) < 1e-6 && Math.abs(middle[0]) < 1e-6 && right[0] > 0.02 && Math.abs(right[0] + left[0]) < 1e-6 && more[0] > right[0] * 1.5 && right[1] < level[1] * 0.9, [level, right, left, more].map((a) => a[0].toFixed(3)).join(' '));
  }
  {
    // A ball that rolls square into a cushion comes back with about half its speed, and with less out of a pocket's jaw.
    const back = (v) => { const m = lay('nine', { 0: [0.3, 0], 9: [-1, 0] }), b = m.cue, r = m.table.r; b.vy = v; b.wx = -v / r; m.physics.run(() => m.physics.knocks.length > 0); const was = v; m.physics.run(() => Math.abs(b.vy + r * b.wx) < 1e-3); return Math.abs(b.vy) / was; };
    const all = [1, 2, 3].map(back);
    check('a cushion gives back about half', all.every((k) => k > 0.42 && k < 0.6), all.map((k) => k.toFixed(2)).join(' '));
  }
  // 9-ball
  {
    const spot = { 0: [0.5, 0.05], 1: [0.95, 0.35], 9: [0, -0.3] }, m = lay('nine', spot);
    m.play(at(m, 1, right));
    check('nine: a pot keeps the turn', !m.get(1).on && m.s.turn === 0 && m.s.phase === 'aim');
    const f = lay('nine', { ...spot, 2: [0.7, -0.4] }); f.play(at(f, 2, right));
    check('nine: the lowest must be hit first, else the other one has the white in hand', news(f, 'foul')?.why === 'wrong' && f.s.turn === 1 && f.s.hand === 'any');
    const n = lay('nine', { 0: [0.5, 0.05], 1: [1, -0.5], 9: [0.95, 0.35] }); n.play(at(n, 9, right));
    check('nine: the 9 from a foul comes back', n.get(9).on && n.s.phase === 'aim');
    const w = lay('nine', { 0: [0.5, 0.05], 9: [0.95, 0.35] }); w.play(at(w, 9, right));
    check('nine: the 9 wins', w.s.phase === 'match' && w.s.winner === 0);
    const three = lay('nine', { 0: [0, 0], 1: [1, 0.5], 9: [1, -0.5] }, { fouls: [2, 0] }); three.play({ angle: Math.PI / 2, force: 0.1, side: 0, high: 0 });
    check('nine: three fouls lose', three.s.winner === 1 && news(three, 'frame')?.why === 'fouls');
    const p = lay('nine', { 0: [0, 0], 1: [1, 0.5], 9: [1, -0.5] }, { canPush: true }); p.play({ angle: 1.2, force: 0.2, side: 0, high: 0 }, true);
    check('nine: after a push the other one chooses', !news(p, 'foul') && p.s.phase === 'choose' && p.s.turn === 1 && p.s.options.join() === 'play,back');
  }
  // 8-ball
  {
    const m = lay('eight', { 0: [0.5, 0.05], 3: [0.95, 0.35], 11: [0, -0.3], 8: [-0.5, 0] });
    check('eight: on an open table all but the 8 may be hit', m.legal().join() === '3,11');
    m.play(at(m, 3, right));
    check('eight: the first pot decides who has which', m.s.groups.join() === 'solid,stripe' && m.s.turn === 0 && m.legal().join() === '8');
    const early = lay('eight', { 0: [0.5, 0.05], 8: [0.95, 0.35], 3: [0, 0.3], 11: [0, -0.3] }, { groups: ['solid', 'stripe'] }); early.play(at(early, 8, right));
    check('eight: the 8 too early loses', early.s.winner === 1);
    const end = lay('eight', { 0: [0.5, 0.05], 8: [0.95, 0.35], 11: [0, -0.3] }, { groups: ['solid', 'stripe'] }); end.play(at(end, 8, right));
    check('eight: the 8 after all of one\'s own wins', end.s.winner === 0);
    const soft = Match.start({ kind: 'eight', race: 1, seed: 1 }); soft.play({ angle: 0, force: 0.05, side: 0, high: 0 });
    check('eight: too soft a break lets the other one choose', soft.s.phase === 'choose' && soft.s.turn !== soft.s.breaker);
  }
  // Snooker
  {
    const T = table('snooker'), h = T.holes[right], [x, y] = [h.x - 0.35, h.y - 0.25], red = { 0: [x - 0.5, y - 0.3], 1: [x, y], 2: [-1, 0.5], 21: [1.4, -0.3], 16: [-1.05, -0.3] };
    const m = lay('snooker', red); m.play(at(m, 1, right));
    check('snooker: a red one counts one and a colour is next', m.s.score[0] === 1 && m.s.stage === 'colour' && m.mustCall && m.s.turn === 0, `${m.s.score}`);
    const c = lay('snooker', { ...red, 1: undefined, 21: [x, y] }, { stage: 'colour' }); c.call(BLACKBALL); c.play(at(c, 21, right));
    check('snooker: the black one counts seven and comes back', c.s.score[0] === 7 && c.get(21).on && c.s.stage === 'red');
    const f = lay('snooker', { ...red, 1: [1, 0.5], 21: [x, y] }); f.play(at(f, 21, right));
    check('snooker: black instead of red gives seven away', f.s.score[1] === 7 && f.s.phase === 'choose' && f.s.turn === 1 && f.get(21).on);
    const free = lay('snooker', { 0: [0, 0], 1: [0.8, 0], 21: [0.45, 0], 2: [1, 0.01], 16: [-1.2, 0.5], 20: [0.4, 0.2] }); free.play({ angle: Math.PI, force: 0.3, side: 0, high: 0 });
    check('snooker: air is a foul worth at least four', free.s.score[1] >= 4 && !!news(free, 'foul'));
    const last = lay('snooker', { 0: [x - 0.5, y - 0.3], 21: [x, y] }, { stage: 'clear', score: [10, 5] }); last.play(at(last, 21, right));
    check('snooker: the last black one ends it', last.s.winner === 0 && last.s.score[0] === 17);
    const even = lay('snooker', { 0: [x - 0.5, y - 0.3], 21: [x, y] }, { stage: 'clear', score: [0, 7] }); even.play(at(even, 21, right));
    check('snooker: with equal points the black one is played again', even.s.phase === 'aim' && even.get(21).on && even.s.hand === 'd');
    check('snooker: at the start 147 are left', Match.start({ kind: 'snooker', race: 1, seed: 1 }).remaining === 147 && YELLOW === 16);
  }
}

if (only !== 'rules') {
  const url = pathToFileURL('dist/pool/index.html').href, wrong = [];
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const open = async (options, kept = {}) => {
    const c = await browser.newContext(options), page = await c.newPage();
    page.on('pageerror', (e) => wrong.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') wrong.push(m.text()); });
    page.on('request', (r) => { if (!/^(file|data|blob):/.test(r.url())) wrong.push(`asks for ${r.url()}`); });
    await page.addInitScript((k) => { if (!localStorage.getItem('pool')) localStorage.setItem('pool', JSON.stringify(k)); }, kept);
    return [c, page];
  };
  const start = (page) => page.waitForSelector('#start:not([disabled])', { timeout: 60000 });
  const get = (page) => page.evaluate(() => ({ mode: pool.mode, step: pool.step, pull: pool.pull, shots: pool.match.s.shots, turn: pool.match.s.turn, deep: pool.view.deep, angle: pool.aim.angle, side: pool.aim.side, high: pool.aim.high, lift: pool.aim.lift, x: pool.match.cue.x, y: pool.match.cue.y, white: pool.view.spot(pool.match.cue.x, pool.match.cue.y) }));
  const toStep = (page, s) => page.waitForFunction((s) => s.includes(pool.step), s, { timeout: 60000 });
  if (part('mouse')) {
    // A mouse: choose a game, move the white one, aim, pull back, let go, and in depth.
    const [c, page] = await open({ viewport: { width: 1280, height: 800 } });
    await page.addInitScript(() => { globalThis.heard = []; const s = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { heard.push(this.buffer.duration); return s.apply(this, a); }; });
    await page.goto(url); await start(page);
    await page.click('#kinds [data-value=eight]'); await page.click('[data-tab=hero]'); await page.click('#foe button:nth-child(2)'); await page.click('#start');
    await page.waitForFunction(() => pool.step === 'aim'); await page.waitForTimeout(300);
    let s = await get(page);
    await page.mouse.move(...s.white); await page.mouse.down(); await page.mouse.move(s.white[0] - 60, s.white[1] + 50, { steps: 4 }); await page.mouse.up();
    let n = await get(page);
    check('mouse: the white one is dragged', Math.abs(n.white[0] - s.white[0] + 60) < 4 && Math.abs(n.white[1] - s.white[1] - 50) < 4 && n.shots === 0);
    const aim = await page.evaluate(() => pool.view.spot(pool.match.get(1).x, pool.match.get(1).y));
    await page.mouse.move(...aim); s = await get(page);
    check('mouse: it aims at the pointer', Math.abs(Math.tan(s.angle) - (aim[1] - n.white[1]) / (aim[0] - n.white[0])) < 0.01);
    await page.mouse.down(); await page.mouse.move(aim[0] - 150, aim[1], { steps: 5 }); s = await get(page);
    await page.mouse.move(aim[0], aim[1], { steps: 3 }); await page.mouse.up(); n = await get(page);
    check('mouse: pulling back is power, and going back calls it off', s.pull > 0.4 && n.pull === 0 && n.shots === 0 && Math.abs(n.angle - s.angle) < 1e-9, s.pull.toFixed(2));
    await page.mouse.down(); await page.mouse.move(aim[0] - 240, aim[1], { steps: 5 }); await page.mouse.up();
    await toStep(page, ['roll']); check('mouse: letting go shoots', (await get(page)).shots === 1);
    await page.waitForTimeout(600); const heard = await page.evaluate(() => globalThis.heard); check('and one hears recordings', heard.some((l) => l < 0.13) && heard.length > 1 && new Set(heard).size > 1, heard.map((l) => l.toFixed(2)).join(' '));
    await toStep(page, ['aim', 'choose']); await page.waitForTimeout(900);
    if ((await get(page)).step === 'choose') await page.click('#ask button');
    await page.keyboard.press('v'); await page.waitForTimeout(900);
    await page.mouse.move(600, 300); s = await get(page); await page.mouse.move(700, 300); n = await get(page);
    check('mouse: in depth it turns', n.deep && Math.abs(n.angle - s.angle) > 0.1);
    // A fast computer is back before the page has made its next picture, which is when it looks at the keys.
    const press = async (key) => { await page.keyboard.press(key); await page.evaluate(() => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f)))); };
    s = await get(page); await press('Shift+ArrowRight'); n = await get(page); check('keys: Shift and an arrow turn by a hair', n.angle - s.angle > 1e-4 && n.angle - s.angle < 0.003, (n.angle - s.angle).toFixed(4));
    await press('e'); const one = (await get(page)).lift; await page.keyboard.down('e'); await page.waitForTimeout(700); for (let i = 0; i < 50 && (await get(page)).lift < one + 0.06; i++) await page.waitForTimeout(200); await page.keyboard.up('e'); n = await get(page); await press('q'); s = await get(page);
    check('keys: E raises the cue, Q lowers it', one > 0.01 && one < 0.03 && n.lift > one + 0.05 && s.lift < n.lift, `${one.toFixed(3)} ${n.lift.toFixed(3)} ${s.lift.toFixed(3)}`);
    await page.click('#lift'); { const b = await page.locator('#lift svg').boundingBox(); await page.mouse.move(b.x + b.width * 0.4, b.y + b.height * 0.7); await page.mouse.down(); await page.mouse.move(b.x + b.width * 0.5, b.y + b.height * 0.3, { steps: 3 }); await page.mouse.up(); }
    n = await get(page); check('mouse: the small cue is raised by its back', n.lift > 0.7 && n.lift < 1.05 && n.shots === 1, n.lift.toFixed(2)); await page.keyboard.press('x');
    await page.keyboard.down('d'); await page.waitForTimeout(400); await page.keyboard.up('d'); await page.keyboard.down('Space'); await page.waitForTimeout(400); await page.keyboard.up('Space');
    await toStep(page, ['roll']); n = await get(page); check('keys: spin and a shot', n.side > 0.2 && n.shots === 2, n.side.toFixed(2));
    await page.keyboard.press('Escape'); const paused = (await get(page)).mode; await page.click('#on');
    check('pause and on again', paused === 'paused' && (await get(page)).mode === 'play');
    await page.keyboard.press('Escape'); 
    // A second page, as what a page from a file has kept is sometimes not there yet when it is loaded again at once. Even that may be too early.
    let same = false; for (let i = 0; i < 8 && !same; i++) { if (i) await page.waitForTimeout(300); const next = await c.newPage(); await next.goto(url); await start(next); same = await next.evaluate(() => pool.set.kind === 'eight' && pool.set.two && pool.set.deep); }
    check('what was chosen is kept', same);
    await c.close();
  }
  if (part('camera')) await Promise.all(['roll', 'aim'].map(async (when) => {
    // Changing the view in the middle of a game: the camera gets there and then stands still, both ways.
    const [c, page] = await open({ viewport: { width: 640, height: 400 } }, { kind: 'nine', two: true });
    await page.goto(url); await start(page); await page.evaluate(() => pool.begin(5)); await page.waitForTimeout(300);
    if (when === 'roll') { await page.evaluate(() => pool.strike(0.9)); await toStep(page, ['roll']); }
    const shake = () => page.evaluate(() => new Promise((done) => { const seen = []; const go = () => { const e = pool.view.eye; seen.push([e.x, e.y, e.z, e.yaw, e.pitch, e.fov]); if (seen.length < 20) requestAnimationFrame(go); else done(Math.max(...seen[0].map((_, i) => Math.max(...seen.map((s) => s[i])) - Math.min(...seen.map((s) => s[i]))))); }; go(); }));
    const all = [];
    for (let i = 0; i < 2; i++) { await page.keyboard.press('v'); await page.waitForTimeout(3500); all.push(await shake()); }
    check(`the camera stands still after a change of view (${when})`, all.every((d) => d < 0.002), all.map((d) => d.toFixed(4)).join(' '));
    await c.close();
  }));
  if (part('camera')) {
    // In depth one looks around while the balls roll: with a mouse, with keys and with a finger. The shot stays as it is.
    for (const touch of [false, true]) {
      const [c, page] = await open({ viewport: { width: 640, height: 480 }, hasTouch: touch, isMobile: touch }, { kind: 'nine', two: true, deep: true });
      await page.goto(url); await start(page); await page.evaluate(() => pool.begin(5)); await page.waitForTimeout(400);
      await page.evaluate(() => pool.strike(0.9)); await toStep(page, ['roll']);
      const see = () => page.evaluate(() => ({ yaw: pool.view.eye.yaw, pitch: pool.view.eye.pitch, aim: pool.aim.angle, step: pool.step, y: pool.view.eye.y }));
      const a = await see();
      if (touch) {
        const cdp = await c.newCDPSession(page), send = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y }] : [] });
        await send('touchStart', 200, 250); for (let i = 1; i <= 5; i++) await send('touchMove', 200 + i * 25, 250 + i * 10); await send('touchEnd');
      } else { await page.mouse.move(200, 250); await page.mouse.move(400, 300, { steps: 4 }); }
      await page.waitForTimeout(500); const b = await see();
      check(`${touch ? 'touch' : 'mouse'}: one looks around while they roll`, b.step === 'roll' && Math.abs(b.yaw - a.yaw) > 0.2 && Math.abs(b.pitch - a.pitch) > 0.02 && a.aim === b.aim, `${b.step} ${(b.yaw - a.yaw).toFixed(2)} ${(b.pitch - a.pitch).toFixed(2)}`);
      if (!touch) {
        await page.mouse.wheel(0, 300); await page.keyboard.down('ArrowRight'); await page.waitForTimeout(500); await page.keyboard.up('ArrowRight'); const d = await see();
        check('keys turn it too, and the wheel goes further away', d.yaw - b.yaw > 0.1 && d.y > b.y + 0.2, `${(d.yaw - b.yaw).toFixed(2)} ${(d.y - b.y).toFixed(2)}`);
      }
      await toStep(page, ['aim', 'choose']); await page.evaluate(() => { document.querySelector('#ask button')?.click(); }); await page.waitForTimeout(2500);
      if ((await see()).step === 'choose') { await page.evaluate(() => document.querySelector('#ask button')?.click()); await page.waitForTimeout(1500); }
      const e = await see(); check('and on one\'s own turn one stands behind the cue again', e.step === 'aim' && Math.abs(Math.sin((e.yaw - e.aim - Math.PI / 2) / 2)) < 0.01, `${e.step} ${(e.yaw - e.aim).toFixed(2)}`);
      await c.close();
    }
  }
  if (part('games')) await Promise.all(KINDS.map(async (kind) => {
    // The computer against a player who always hits the ball in front of them, until somebody has won.
    const [c, page] = await open({ viewport: { width: 640, height: 400 } }, { kind, race: { [kind]: 1 }, reds: 6, level: 2 });
    await page.goto(url); await start(page);
    // Without pictures: only the game counts here, and it is much quicker.
    await page.evaluate(() => { pool.view.draw = () => {}; pool.begin(11); });
    if (kind === 'snooker') await page.evaluate(() => { const s = pool.match.s; for (const b of s.balls) if (b.id && b.id < 6) b.on = false; });
    const done = await page.evaluate(async () => {
      const seen = new Set(); let bot = 0, last = -1;
      for (const end = performance.now() + 70000; performance.now() < end && pool.mode !== 'done';) {
        await new Promise((f) => setTimeout(f, 60)); seen.add(pool.step);
        const s = pool.match.s;
        if (s.turn === 1 && s.shots !== last && pool.step === 'roll') { bot++; last = s.shots; }
        if (pool.step === 'aim' && s.turn === 0 && s.shots <= 3) pool.strike(s.isBreak ? 0.9 : 0.35);
        const b = document.querySelector('#ask:not([hidden]) button'); if (b) b.click();
        // Nobody has to watch all of it.
        if (s.shots > 3 && bot && ['aim', 'think'].includes(pool.step)) { document.querySelector('#hold').click(); document.querySelector('#give').click(); document.querySelector('#give').click(); }
      }
      return { mode: pool.mode, bot, text: document.querySelector('#result').textContent, story: document.querySelector('#story').textContent };
    });
    check(`${kind}: a game against the computer comes to its end`, done.mode === 'done' && done.bot > 0 && !!done.text, `${done.bot} shots of the computer, ${done.text} ${done.story}`);
    { const r = await page.evaluate(() => JSON.parse(localStorage.getItem('scores'))?.rounds.at(-1)); check('the round is on the scoreboard', r?.g === 'pool' && ['won', 'lost', 'draw', 'done'].includes(r.r), JSON.stringify(r)); }
    await c.close();
  }));
  if (part('touch')) {
    // A finger: turning the aim, a tap that points, the bar at the side, the large white one.
    const [c, page] = await open({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true }, { kind: 'nine', two: true });
    await page.goto(url); await start(page); await page.tap('#start'); await page.waitForTimeout(500);
    const cdp = await c.newCDPSession(page);
    const drag = async (x, y, X, Y, n = 6, up = true) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); for (let i = 1; i <= n; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + ((X - x) * i) / n, y: y + ((Y - y) * i) / n }] }); if (up) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
    let s = await get(page); await drag(120, 300, 200, 300); let n = await get(page);
    check('touch: a finger on the cloth turns the aim', n.angle !== s.angle && n.shots === 0, (n.angle - s.angle).toFixed(3));
    await page.touchscreen.tap(100, 200); n = await get(page);
    const to = await page.evaluate(() => pool.view.ground(100, 200));
    check('touch: a tap points there', Math.abs(n.angle - Math.atan2(to[1] - n.y, to[0] - n.x)) < 0.01);
    await drag(n.white[0], n.white[1], n.white[0] + 40, n.white[1] + 20); s = await get(page);
    check('touch: the white one goes with the finger', Math.abs(s.white[0] - n.white[0] - 40) < 6);
    {
      // The two buttons for a hair: a tap is one small step, holding goes on, and the other one goes back.
      const box = await page.locator('#fine button:last-child').boundingBox(), hand = async (ms) => { const p = [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }]; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: p }); await page.waitForTimeout(ms); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(80); };
      const a = (await get(page)).angle; await hand(40); const b = (await get(page)).angle; await hand(1200); const d = (await get(page)).angle; await page.waitForTimeout(300); const e = (await get(page)).angle; await page.tap('#fine button:first-child'); const f = (await get(page)).angle;
      check('touch: a tap turns by a hair, holding goes on, letting go stops', b - a > 1e-4 && b - a < 0.0015 && d - b > 0.004 && d - b < 0.08 && e === d && e - f > 1e-4 && e - f < 0.0015, [b - a, d - b, e - f].map((v) => v.toFixed(4)).join(' '));
    }
    {
      await page.tap('#lift'); await page.waitForTimeout(100); const b = await page.locator('#lift svg').boundingBox(), was = await get(page); await drag(b.x + b.width * 0.35, b.y + b.height * 0.7, b.x + b.width * 0.55, b.y + b.height * 0.3); const now = await get(page);
      check('touch: the small cue grows and is raised', b.width > 150 && was.lift === 0 && now.lift > 0.7 && now.lift < 1.05 && now.angle === was.angle, now.lift.toFixed(2));
      // What the line promises is what happens: a curve round a ball.
      const bent = await page.evaluate(() => { const { pool } = globalThis, w = pool.match.cue; pool.aim.side = 0.9; pool.look(); const g = pool.guide, a = pool.aim.angle, far = g.white.map(([x, y]) => (y - w.y) * Math.cos(a) - (x - w.x) * Math.sin(a)); pool.aim.side = pool.aim.lift = 0; return [g.white.length, Math.max(...far.map(Math.abs))]; });
      check('the line is a curve then', bent[0] > 5 && bent[1] > 0.005, bent.map((v) => v.toFixed(3)).join(' '));
    }
    await page.tap('#spin'); await page.waitForTimeout(100); const box = await page.locator('#spin').boundingBox(); await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height * 0.8); n = await get(page);
    check('touch: the white one grows and is hit low', box.width > 150 && n.high < -0.4, n.high.toFixed(2));
    await page.touchscreen.tap(200, 400);
    const bar = await page.locator('#power').boundingBox();
    await drag(bar.x + 15, bar.y + 30, bar.x + 15, bar.y + 250); await toStep(page, ['roll']);
    check('touch: the bar shoots', (await get(page)).shots === 1);
    await page.screenshot({ path: 'dist/out/pool-phone.png' });
    await c.close();
  }
  if (part('pad')) {
    const [c, page] = await open({ viewport: { width: 1000, height: 640 } }, { kind: 'nine', two: true });
    const pad = await plug(page); await page.goto(url); await start(page); await pad.frames(4);
    await pad.press('down'); await page.evaluate(() => document.querySelector('#start').focus()); await pad.press('south'); await page.waitForFunction(() => pool.mode === 'play' && pool.step === 'aim');
    let s = await get(page); await pad.stick(1, 0, false, 10); await pad.stick(0, 0); let n = await get(page);
    check('pad: the left stick turns the aim', Math.abs(n.angle - s.angle) > 0.05);
    s = await get(page); await pad.press('right'); n = await get(page); await pad.hold('left', true, 60); await pad.hold('left', false); const back = await get(page);
    check('pad: the cross turns by a hair, and on while it is held', n.angle - s.angle > 1e-4 && n.angle - s.angle < 0.0015 && n.angle - back.angle > 0.002, `${(n.angle - s.angle).toFixed(4)} ${(n.angle - back.angle).toFixed(4)}`);
    await pad.press('up'); const one = (await get(page)).lift; await pad.hold('up', true, 50); await pad.hold('up', false); const high = (await get(page)).lift; await pad.press('down'); const low = (await get(page)).lift; await pad.hold('down', true, 90); await pad.hold('down', false);
    check('pad: up and down of the cross raise the cue and lower it', one > 0.01 && one < 0.03 && high > one + 0.05 && low < high, `${one.toFixed(3)} ${high.toFixed(3)} ${low.toFixed(3)}`);
    check('pad: the screen says so', await page.evaluate(() => ['#fine button:first-child kbd', '#fine button:last-child kbd', '#lift kbd', '#power kbd', '#spin kbd', '#views kbd'].every((q) => { const e = document.querySelector(q); return e.offsetWidth && e.textContent; })));
    await pad.hold('l2'); await pad.stick(0, 1, false, 10); await pad.stick(0, 0); await pad.hold('l2', false); s = await get(page);
    check('pad: with L2 it moves the white one', Math.hypot(s.x - n.x, s.y - n.y) > 0.02);
    await pad.stick(0, -1, true, 10); await pad.stick(0, 0, true); await pad.press('north'); n = await get(page);
    check('pad: spin and the other view', n.high > 0.1 && n.deep);
    await pad.hold('r2', true, 12); await pad.press('east'); await pad.hold('r2', false); s = await get(page);
    await pad.hold('r2', true, 20); await pad.hold('r2', false); await toStep(page, ['roll']);
    check('pad: R2 shoots, and the button for no calls it off', s.shots === 0 && (await get(page)).shots === 1);
    await pad.press('menu'); const m = (await get(page)).mode; await pad.press('south'); await pad.unplug(); check('pad: pause, on, and a lost pad pauses', m === 'paused' && (await get(page)).mode === 'paused');
    await c.close();
  }
  if (part('sizes')) {
    // Every size in every language: what one needs is on the screen, all of it, and nothing stays in Chinese.
    const html = readFileSync('dist/pool/index.html', 'utf8'), SIZES = [[320, 568], [375, 553], [390, 664], [430, 820], [568, 290], [640, 320], [667, 375], [823, 384], [820, 1106], [1106, 750], [1280, 720], [1440, 900]];
    await Promise.all(['zh-CN', 'en', 'fr', 'de', 'pt-BR'].filter((l) => !process.argv[4] || l === process.argv[4]).map(async (lang) => {
      const file = `dist/pool/test-${lang}.html`, cut = new Set();
      writeFileSync(file, html.replace('lang="zh-CN"', `lang="${lang}" data-hall="games.html"`));
      for (const touch of [true, false]) {
        const sizes = SIZES.filter(([w]) => w < 1200 === touch), [c, page] = await open({ viewport: { width: sizes[0][0], height: sizes[0][1] }, hasTouch: touch, isMobile: touch }, { kind: 'snooker' });
        await page.goto(pathToFileURL(file).href); await start(page);
        // Without pictures it is much quicker, and the bars do not need them.
        await page.evaluate(() => { const { draw } = pool.view; pool.view.draw = (...a) => { if (globalThis.paints > 0) { draw.apply(pool.view, a); globalThis.paints--; } }; });
        for (const [width, height] of sizes) {
          await page.setViewportSize({ width, height }); await page.waitForTimeout(60);
          const see = async (where, what) => { for (const l of await page.evaluate(([where, what]) => [...document.querySelectorAll(what)].filter((e) => e.offsetParent || (getComputedStyle(e).position === 'fixed' && getComputedStyle(e).display !== 'none')).flatMap((e) => { e.scrollIntoView?.({ block: 'nearest' }); const r = e.getBoundingClientRect(); return !r.width || (r.x >= -1 && r.y >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 && e.scrollWidth <= e.clientWidth + 1) ? [] : [`${innerWidth} ${where} ${e.id || e.textContent}`]; }), [where, what])) cut.add(l); };
          const apart = async (where, what) => { for (const l of await page.evaluate(([where, what]) => { const all = [...document.querySelectorAll(what)].map((e) => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width), out = []; for (const [i, [a, p]] of all.entries()) for (const [b, q] of all.slice(i + 1)) if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 3 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1) out.push(`${innerWidth} ${where} ${a.id || a.textContent} on ${b.id || b.textContent}`); return out; }, [where, what])) cut.add(l); };
          await see('title', '#title button,#title a,#title h1'); await apart('title', '#top h1,#top a,#top p');
          for (const kind of ['nine', 'eight', 'snooker']) {
            await page.evaluate((kind) => { pool.set.two = kind === 'eight'; pool.set.kind = kind; pool.begin(4); const s = pool.match.s; if (kind === 'eight') { s.groups = ['solid', 'stripe']; s.isBreak = false; } if (kind === 'snooker') Object.assign(s, { stage: 'colour', called: 21, run: 34, isBreak: false }); s.fouls = [1, 2]; s.canPush = kind !== 'snooker'; pool.ready(); }, kind);
            await see(kind, '#spin,#power,#lift,#views,#fine,#push,#hand,.player,#hold,#mid,#now,#how'); await apart(kind, '#mid,.player,#hold'); await apart(kind, '#spin,#power,#lift,#views,#fine,#push,#hand,#how'); await apart(kind, '#hud,#lift,#foot > *');
            // The same with a gamepad in the hands.
            if (touch) { await page.evaluate(() => document.body.classList.add('gamepad')); await see(`${kind} pad`, '#lift,#fine button,#views,#push,#hand'); await apart(`${kind} pad`, '#spin,#power,#lift,#views,#fine,#push,#hand'); await page.evaluate(() => document.body.classList.remove('gamepad')); }
            await page.evaluate(() => pool.words()); await see(kind, '#news,#news *');
            for (let i = 0; i < 4; i++) { await page.evaluate((i) => pool.words(i), i); await see(`${kind} asks`, '#ask,#ask button'); }
            await page.evaluate(() => { document.querySelector('#ask').hidden = true; });
          }
          await page.evaluate(() => { globalThis.paints = 2; }); await page.waitForFunction(() => !globalThis.paints);
          for (const l of await page.evaluate(() => { const v = pool.view, t = pool.match.table, bars = ['#hud', '#power', '#views', '#fine'].map((q) => document.querySelector(q).getBoundingClientRect()), out = []; for (const h of t.holes) { const [x, y] = v.spot(h.x, h.y); if (bars.some((r) => x > r.left && x < r.right && y > r.top && y < r.bottom) || x < 0 || y < 0 || x > innerWidth || y > innerHeight) out.push(`${innerWidth} a pocket is hidden`); } return out; })) cut.add(l);
          if (process.argv[3]) await page.screenshot({ path: `dist/out/pool-${lang}-${width}-game.png` });
          await page.click('#hold'); await see('pause', '#pause button,#pause a');
          await page.click('#on'); await page.evaluate(() => { pool.match.s.winner = 1; pool.finish(); }); await see('done', '#done button,#done a,#story,#result');
          if (process.argv[3]) await page.screenshot({ path: `dist/out/pool-${lang}-${width}-done.png` });
          await page.click('#other'); if (process.argv[3]) await page.screenshot({ path: `dist/out/pool-${lang}-${width}.png` });
          const found = lang !== 'zh-CN' && await page.evaluate(() => { const e = document.body.cloneNode(true); return (e.textContent + [...e.querySelectorAll('[aria-label]')].map((x) => x.getAttribute('aria-label')).join()).match(/[\u3000-\u9fff\uff00-\uffef]+/)?.[0]; });
          if (found) cut.add(`Chinese: ${found}`);
          if (await page.evaluate(() => [...document.querySelectorAll('a.hall')].some((a) => a.hidden || a.getAttribute('href') !== 'games.html'))) cut.add('no way back');
        }
        await c.close();
      }
      rmSync(file);
      check(`${lang}: all in its language and on the screen, on twelve sizes`, !cut.size, [...cut].join(', '));
    }));
  }
  check('nothing went wrong', !wrong.length, wrong.join(' | '));
  await browser.close();
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
