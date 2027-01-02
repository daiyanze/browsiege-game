// Cutting banners: the rules on their own, then the page with keys and mouse, on an emulated phone, with a gamepad and with
// phones as blades. Needs `bun build.mjs --slash` first. `rules`, `mods`, `keys`, `touch`, `pad`, `phone` or `words` runs one part.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { build } from 'esbuild';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { plug } from '../../test/gamepad.mjs';

let failures = 0;
const only = process.argv[2], part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || extra === '' ? '' : `  ${extra}`}`); };

if (part('rules')) {
  const res = await build({ stdin: { contents: "export * from './games/slash/src/sim';export * from './games/slash/src/bot';export * from './games/slash/src/data';export * from './games/slash/src/coins'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
  const { Sim, seen, Bot, GOOD, AVERAGE, chart, made, RULES, LEVELS, TO, AGAINST, HEALTH, WAVES, SHOWN } = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].contents).toString('base64'));
  const seeds = Array.from({ length: 60 }, (_, i) => i + 1);
  {
    const a = new Sim(5), b = new Sim(5), p = new Bot(AVERAGE, 1), q = new Bot(AVERAGE, 1);
    for (let i = 0; i < 2000; i++) { a.step(p.think(a)); b.step(q.think(b)); }
    const c = Sim.from(JSON.parse(JSON.stringify(a.s)));
    for (let i = 0; i < 300; i++) { a.step(); c.step(); }
    check('the same seed and cuts give the same round, also from a kept state', JSON.stringify(a.s) === JSON.stringify(c.s) && b.s.tick === 2000);
  }
  {
    // What an arm can do: never the same way twice in a row without a rest, and nothing beside a letter.
    let twice = 0, near = 0, close = 0, few = 0; const kinds = {};
    for (const level of LEVELS) for (const seed of seeds) {
      const { notes } = chart(seed, level), beat = RULES[level].beat[1];
      notes.forEach((n, i) => {
        kinds[n.kind] = (kinds[n.kind] ?? 0) + 1;
        const o = notes[i - 1];
        if (!o) return;
        const gap = n.due - (o.due + (o.ways.length - 1) * o.gap);
        if (gap < beat - 1) close++;
        if ((n.kind === 'letter' || o.kind === 'letter') && gap < 2 * beat - 2) near++;
        if (![n, o].some((q) => ['letter', 'gift', 'shield'].includes(q.kind)) && o.ways.at(-1) === n.ways[0] && gap < 1.9 * beat) twice++;
      });
      if (notes.length < 40 || notes.at(-1).kind !== 'boss' || notes.at(-1).ways.length !== RULES[level].boss) few++;
      for (const n of notes) for (let i = 1; i < n.ways.length; i++) if (n.ways[i] === n.ways[i - 1]) twice++;
    }
    check('an arm can follow', !twice && !near && !close && !few, JSON.stringify({ twice, near, close, few }));
    check('there is something of everything', ['ad', 'thick', 'turn', 'load', 'letter', 'gift', 'shield', 'boss'].every((k) => kinds[k] >= 180), JSON.stringify(kinds));
    check('the first wave only goes to the sides', seeds.every((s) => chart(s, 'normal').notes.filter((n) => !n.wave && n.kind === 'ad').every((n) => ['left', 'right'].includes(n.ways[0]))) && WAVES.length === 5);
  }
  /** One banner alone, `t` steps before it is due. */
  const one = (kind = 'ad', ways = ['left'], t = 0) => { const sim = new Sim(1); Object.assign(sim.s, { sent: sim.chart.notes.length, tick: 199 - t, notes: [{ id: 0, kind, due: 200, gap: 40, ways, done: 0, lane: 0, text: 0, wave: 0 }] }); return sim; };
  const run = (sim, n, cuts) => { const all = []; for (let i = 0; i < n; i++) { sim.step(i ? [] : cuts); all.push(...sim.events); } return all; };
  const cut = (way, ago = 0) => ({ x: TO[way][0], y: TO[way][1], ago }), { good, perfect } = RULES.normal;
  {
    const hit = one(), e = run(hit, 1, [cut('left')])[0];
    check('a cut in time and along the arrow is perfect', e.e === 'cut' && e.perfect && hit.s.score === 100 && !hit.s.notes.length);
    const late = one('ad', ['left'], -(good - 1)), l = run(late, 1, [cut('left')])[0]; check('a little off it still counts', l.e === 'cut' && !l.perfect && late.s.score === 50);
    const slow = one('ad', ['left'], -(good + 6)), s = run(slow, 1, [cut('left', good + 6 - perfect)])[0]; check('a swing that arrives late is judged by when it was', s.e === 'cut' && s.perfect, JSON.stringify(s));
    const lean = one(), q = run(lean, 1, [{ x: -0.7, y: 0.7, ago: 0 }])[0]; check('it need not be quite straight', q.e === 'cut');
    const bad = one(), w = run(bad, 1, [cut('up')])[0]; check('the wrong way hurts', w.e === 'hurt' && w.why === 'wrong' && bad.s.hp < HEALTH && !bad.s.notes.length);
    const back = one('ad', ['left'], good - 2), d = run(back, 1, [cut('right')])[0]; check('but drawing back before it does not', d.e === 'air' && back.s.hp === HEALTH && back.s.notes.length === 1);
    const none = one(), m = run(none, 40, []); check('one that gets through hurts, once', m.filter((x) => x.e === 'hurt').length === 1 && none.s.missed === 1);
    const far = one('ad', ['left'], 60); check('a cut at nothing does nothing', run(far, 1, [cut('left')])[0].e === 'air' && far.s.hp === HEALTH);
  }
  {
    const two = one('thick', ['left', 'right']), a = run(two, 40, [cut('left')]), b = run(two, 1, [cut('right')]);
    check('a thick one takes two cuts', a[0].e === 'cut' && !a[0].last && b[0].e === 'cut' && b[0].last && b[0].perfect && !two.s.notes.length, JSON.stringify([a[0], b[0]]));
    const kept = one('letter'), k = run(kept, 40, []); check('a letter that is left alone arrives', k.some((e) => e.e === 'kept') && kept.s.hp === HEALTH && kept.s.score > 0);
    const torn = one('letter'), t = run(torn, 1, [cut('left')]); check('one that is cut hurts', t[0].e === 'hurt' && t[0].why === 'letter');
    const gift = one('gift'); gift.s.hp = 50; check('a gift may be cut any way, and heals', run(gift, 1, [cut('down')])[0].e === 'cut' && gift.s.hp > 50);
    const turn = one('turn').s.notes[0], load = one('load').s.notes[0], at = RULES.normal.flight * SHOWN, look = (n, left) => { const q = seen(n, left, RULES.normal.flight); return q.kind + q.ways; };
    check('one that turns lies until it has turned, one that loads says nothing', look(turn, at + 1) === 'turnright' && look(turn, at) === 'adleft' && look(load, at + 1) === 'load' && look(load, at) === 'adleft');
    check('and there is time to see it', LEVELS.every((l) => RULES[l].flight * SHOWN - RULES[l].good > 28));
    const real = one('turn'), fooled = one('turn'); check('it wants the way it shows in the end', run(real, 1, [cut('left')])[0].e === 'cut' && run(fooled, 1, [cut('right')])[0].e === 'hurt');
    for (const [why, kind, does] of [['missed', 'ad', []], ['wrong', 'ad', [cut('up')]], ['letter', 'letter', [cut('left')]]]) { const s = one(kind); Object.assign(s.s, { shield: true, row: 5 }); const e = run(s, 40, does); check(`a shield takes one that is ${why}`, e.some((x) => x.e === 'blocked' && x.why === why) && !e.some((x) => x.e === 'hurt') && s.s.hp === HEALTH && s.s.row === 5 && !s.s.shield && !s.s.notes.length); }
    const plate = one('shield'); run(plate, 1, [cut('up')]); check('cut any way it is on', plate.s.shield && plate.s.cuts === 1);
    const boss = one('boss', ['left', 'right', 'up']), h = run(boss, 60, []); check('the last one stays when a cut is missed', h.some((e) => e.e === 'hurt') && boss.s.notes[0]?.done === 1);
  }
  {
    const sim = one(); sim.s.row = 9; sim.s.hp = 50; const e = run(sim, 1, [cut('left')]);
    check('ten in a row heal, and count more from then on', e.some((x) => x.e === 'row' && x.n === 10) && sim.s.hp > 50 && sim.times === 2);
    const out = one(); out.s.hp = 1; const l = run(out, 40, []); check('without health it is lost', l.some((x) => x.e === 'lost') && out.s.phase === 'lost');
    const duel = new Sim(3, 'normal', false); for (let i = 0; i < 60 * 200 && duel.s.phase === 'run'; i++) duel.step(); check('but nobody is out when two play for points', duel.s.phase === 'won' && duel.s.hp === 0 && duel.s.score > 0);
    const full = new Sim(8, 'easy'), bot = new Bot(GOOD, 8); for (let i = 0; i < 60 * 200 && full.s.phase === 'run'; i++) full.step(bot.think(full)); check('a whole round can be won, and pays', full.s.phase === 'won' && made(full.s) > 100, JSON.stringify(full.s));
    check('every way has its opposite', Object.entries(AGAINST).every(([a, b]) => TO[a][0] === -TO[b][0] && TO[a][1] === -TO[b][1]));
  }
}

if (part('mods')) {
  // Numbers are changed for good, so this is a copy of its own.
  const res = await build({ stdin: { contents: "export * from './games/slash/src/sim';export * from './games/slash/src/mods';export { HEALTH, WAVES } from './games/slash/src/data'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
  const { chart, apply, KIND, RULES, Sim, ...now } = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].contents).toString('base64'));
  const tricky = () => { let n = 0; for (let s = 1; s < 40; s++) n += chart(s, 'normal').notes.filter((q) => ['turn', 'load'].includes(q.kind)).length; return n; }, was = tricky(), m = { ...JSON.parse(readFileSync('games/slash/mods/dizzy.json', 'utf8')), health: 40, waves: [4, 4, 30, 30, 30] };
  check('mods: these numbers may be changed', !KIND.check(m).length && KIND.check({ ...m, health: 0 }).length === 1 && KIND.check({ ...m, waves: [4] }).length === 1);
  apply(m); check('mods: and the game goes by them', tricky() > was * 2 && now.WAVES[2] === 30 && new Sim(1).s.hp === 40 && chart(1, 'normal').waves.length === 6, `${was} ${tricky()}`);
  const sim = new Sim(1), game = RULES.game(sim); game.heal(-15); game.points(70); game.guard(); const a = [game.health, game.score, game.shield].join(); game.heal(999); game.points(NaN); check('mods: rules read and change a round, within limits', a === '25,70,true' && game.health === 40 && game.score === 70 && Array.isArray(game.banners), a);
}

const file = pathToFileURL(resolve('dist/slash/index.html')).href;
const browser = only === 'rules' || only === 'mods' ? null : await chromium.launch();
const open = async (opts, url = file, kind) => {
  const page = await (await browser.newContext(opts)).newPage(), errors = [], pad = kind ? await plug(page, kind) : null;
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url);
  await page.waitForSelector('#title:not([hidden])');
  return { page, errors, pad };
};
/** One banner in the frame for each player, that waits there for a cut. */
const hang = (page, way, n = 1) => page.evaluate(([way, n]) => { for (const { s, chart } of slash.sims.slice(0, n)) { s.sent = chart.notes.length; s.notes = [{ id: 0, kind: 'ad', due: s.tick + 6, gap: 0, ways: [way], done: 0, lane: 0, text: 1, wave: 0 }]; } }, [way, n]);
const cuts = (page) => page.evaluate(() => slash.sims.map(({ s }) => `${s.cuts}/${s.wrong}`).join(' '));
const settle = (page) => page.waitForTimeout(120);
const end = async (page) => { await page.evaluate(() => { for (const { s, chart } of slash.sims) { s.notes = []; s.sent = chart.notes.length; s.tick = chart.end - 2; } }); await page.waitForSelector('#done:not([hidden])'); };
const mode = (page) => page.evaluate(() => slash.mode);

async function keys() {
  const { page, errors } = await open({ viewport: { width: 960, height: 600 } });
  check('keys: no phones where they cannot connect', !(await page.isVisible('#phone-in')));
  await page.keyboard.press('Enter'); check('keys: Enter starts', (await mode(page)) === 'play');
  const drawn = await page.evaluate(() => { const { s } = slash.sims[0], keep = structuredClone(s); let n = 0; for (const kind of ['ad', 'thick', 'turn', 'load', 'letter', 'gift', 'shield', 'boss']) for (const left of [90, 40, 3]) { s.notes = [{ id: 0, kind, due: s.tick + left, gap: 30, ways: ['up', 'down'].slice(0, kind === 'thick' || kind === 'boss' ? 2 : 1), done: 0, lane: 0, text: 1, wave: 0 }]; slash.view.draw(slash.sims, 0.01); n++; } Object.assign(s, keep); return n; }); check('keys: every banner can be drawn from afar and near', drawn === 24);
  let n = 0;
  for (const [key, way] of [['KeyA', 'left'], ['KeyD', 'right'], ['KeyW', 'up'], ['KeyS', 'down'], ['ArrowLeft', 'left'], ['ArrowUp', 'up']]) { await hang(page, way); await page.keyboard.press(key); await settle(page); n++; const got = await cuts(page); if (got !== `${n}/0`) check(`keys: ${key} cuts`, false, got); }
  check('keys: all of them cut their way', (await cuts(page)) === '6/0', await cuts(page));
  await hang(page, 'right'); await page.mouse.move(300, 300); await page.mouse.down(); await page.mouse.move(380, 305, { steps: 3 }); await page.mouse.up(); await settle(page);
  check('keys: so does dragging the mouse', (await cuts(page)) === '7/0', await cuts(page));
  const coins = await page.evaluate(() => JSON.parse(localStorage.getItem('byte-coins')).n); check('keys: cuts are paid', coins === 314, String(coins));
  await page.keyboard.press('Escape'); const t = await page.evaluate(() => slash.sims[0].s.tick); await page.waitForTimeout(150);
  check('keys: Escape stops the clock', (await mode(page)) === 'paused' && (await page.evaluate(() => slash.sims[0].s.tick)) === t);
  await page.keyboard.press('Enter'); check('keys: Enter goes on', (await mode(page)) === 'play');
  await end(page); const r = await page.evaluate(() => JSON.parse(localStorage.getItem('scores'))?.rounds.at(-1)); check('keys: the round is on the scoreboard', r?.g === 'slash' && r.r === 'won' && r.n[0] > 0, JSON.stringify(r));
  await page.keyboard.press('Escape'); check('keys: Escape goes back to the start', (await mode(page)) === 'title');
  const sky = () => page.evaluate(() => { slash.view.draw([], 0, 1, false); return [...document.querySelector('#stage').getContext('2d').getImageData(2, 2, 1, 1).data].slice(0, 3).reduce((a, b) => a + b); }), day = await sky();
  await page.focus('[data-look="light"]'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter'); const night = await sky(); check('keys: the background can be dark', day > 500 && night < 150 && (await page.getAttribute('[data-look="dark"]', 'aria-pressed')) === 'true', `${day} ${night}`);
  await page.reload(); await page.waitForSelector('#title:not([hidden])'); check('keys: and stays so', (await sky()) === night && (await page.evaluate(() => document.body.classList.contains('dark'))));
  await page.click('[data-n="2"]'); await page.click('#start'); await hang(page, 'up', 2); await page.keyboard.press('KeyW'); await settle(page); const left = await cuts(page); await hang(page, 'down', 2); await page.keyboard.press('ArrowDown'); await settle(page);
  check('keys: two have a side each', left === '1/0 0/0' && (await cuts(page)) === '1/0 1/0', `${left}, ${await cuts(page)}`);
  await end(page); check('keys: and the end compares them', (await page.locator('#facts tr').count()) === 7 && (await page.innerText('#result')).length > 1);
  check('keys: no errors', !errors.length, errors.join(' | ')); await page.close();
}
const touch = () => Promise.all([['upright', 'iPhone 13'], ['on its side', 'iPhone SE landscape']].map(async ([name, device]) => {
  const { page, errors } = await open({ ...devices[device] });
  check(`${name}: no words about keys`, !(await page.locator('kbd:visible').count()) && !(await page.isVisible('#players')));
  await page.tap('#start');
  const cdp = await page.context().newCDPSession(page), finger = (type, list) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: list.map(([x, y], id) => ({ x, y, id })) });
  const { width, height } = page.viewportSize(), x = width / 2, y = height / 2;
  await hang(page, 'up'); await finger('touchStart', [[x, y]]); await finger('touchMove', [[x, y - 25]]); await finger('touchMove', [[x + 4, y - 70]]); await settle(page); const a = await cuts(page);
  await hang(page, 'down'); await finger('touchMove', [[x, y]]); await finger('touchEnd', []); await settle(page);
  check(`${name}: a finger cuts, and again when it turns`, a === '1/0' && (await cuts(page)) === '2/0', `${a}, ${await cuts(page)}`);
  await page.tap('#pause'); check(`${name}: the button pauses`, (await mode(page)) === 'paused'); await page.tap('#look'); check(`${name}: and there the background changes`, await page.evaluate(() => slash.view.look === 'dark' && slash.mode === 'paused')); await page.tap('#on'); await end(page); await page.tap('#again'); check(`${name}: and again`, (await mode(page)) === 'play');
  check(`${name}: no errors`, !errors.length, errors.join(' | ')); await page.close();
}));
async function gamepad() {
  const { page, errors, pad } = await open({ viewport: { width: 960, height: 600 } }, file, 'playstation');
  await pad.press('right'); await pad.press('menu'); let n = 0;
  for (const [b, way] of [['left', 'left'], ['up', 'up'], ['east', 'right'], ['south', 'down']]) { await hang(page, way); await pad.press(b); await settle(page); n++; }
  await hang(page, 'right'); await pad.stick(1, 0); await settle(page); await pad.stick(0, 0); await hang(page, 'up'); await pad.stick(0, -1, true); await settle(page); await pad.stick(0, 0, true);
  check('gamepad: cross, buttons and both sticks cut', (await cuts(page)) === '6/0', await cuts(page));
  await pad.press('menu'); const said = await page.locator('#paused .gp').innerText(); check('gamepad: the menu button pauses, in its own words', (await mode(page)) === 'paused' && !/[{}[\]]/.test(said) && !(await page.locator('#paused .pc').isVisible()), said);
  await pad.press('right'); await pad.press('right'); await pad.press('south'); check('gamepad: the background changes too', (await page.evaluate(() => slash.view.look)) === 'dark', await page.evaluate(() => document.activeElement.id)); await page.focus('#on');
  await pad.press('south'); check('gamepad: the yes button goes on', (await mode(page)) === 'play'); await end(page); await pad.press('south'); check('gamepad: and it starts again', (await mode(page)) === 'play');
  await pad.unplug(); check('gamepad: pulled out, it waits', (await mode(page)) === 'paused'); check('gamepad: no errors', !errors.length, errors.join(' | ')); await page.close();
}
/** Phones as blades: tabs of one browser, with sensors made of numbers. */
async function blades() {
  const server = createServer((q, r) => { const js = q.url.startsWith('/slash.js'); r.setHeader('content-type', js ? 'text/javascript' : 'text/html; charset=utf-8'); r.end(readFileSync(js ? 'dist/slash/slash.js' : 'dist/slash/index.html')); }).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const at = `http://localhost:${server.address().port}/?meet=tabs`, errors = [], context = await browser.newContext({ viewport: { width: 1200, height: 700 }, permissions: ['accelerometer', 'gyroscope'] });
  await context.addInitScript(() => {
    window.lean = (beta, alpha) => dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha, beta, gamma: 0 }));
    const rest = (ms) => new Promise((f) => setTimeout(f, ms));
    // From one angle to another in so many milliseconds, slow at both ends.
    window.swing = async (from, to, ms = 170) => { const t = performance.now(); for (let k = 0; k < 1;) { await rest(8); k = Math.min(1, (performance.now() - t) / ms); const s = (1 - Math.cos(k * Math.PI)) / 2; lean(from[0] + (to[0] - from[0]) * s, from[1] + (to[1] - from[1]) * s); } for (let i = 0; i < 4; i++) { await rest(20); lean(...to); } };
    // Only one tab of a test is in front.
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    addEventListener('blur', (e) => e.stopImmediatePropagation(), true);
  });
  const tab = async (url) => { const p = await context.newPage(); p.on('pageerror', (e) => errors.push(e.message)); await p.goto(url); return p; };
  const tv = await tab(at); await tv.click('#phone-in'); await tv.waitForSelector('#qr svg'); const code = await tv.innerText('#code');
  const join = async () => { const p = await tab(`${at}#${code}`); await p.click('#p-join'); await p.waitForTimeout(60); await p.evaluate(() => lean(0, 90)); await p.waitForSelector('#p-go:not([hidden])', { timeout: 8000 }); return p; };
  const a = await join(); await tv.waitForFunction(() => slash.mode === 'title' && document.querySelector('#phone-on').textContent, null, { timeout: 5000 });
  check('phone: it connects and the computer says so', (await a.isVisible('#p-level')) && !(await a.isVisible('#title')));
  await a.click('#p-go'); await tv.waitForFunction(() => slash.mode === 'play', null, { timeout: 3000 }); check('phone: its button starts', true);
  for (const [way, to] of [['left', [0, 170]], ['up', [70, 90]], ['right', [0, 10]], ['down', [-60, 90]]]) {
    await a.evaluate(async () => { lean(0, 90); await new Promise((r) => setTimeout(r, 850)); lean(0, 90); document.querySelector('#p-level').click(); });
    const swing = a.evaluate((to) => swing([0, 90], to), to); await tv.waitForTimeout(60); await hang(tv, way); await swing; await settle(tv);
  }
  check('phone: swings to all four sides cut', (await cuts(tv)) === '4/0', await cuts(tv));
  check('phone: and it hears what came of it', ['cut', 'perfect'].includes(await a.getAttribute('#handset', 'data-last')), await a.getAttribute('#handset', 'data-last'));
  await a.click('#p-go'); await tv.waitForFunction(() => slash.mode === 'paused', null, { timeout: 3000 }); check('phone: the button also pauses', true);
  await tv.click('#leave'); const b = await join(); await tv.waitForFunction(() => document.querySelector('[data-n="2"]').getAttribute('aria-pressed') === 'true', null, { timeout: 4000 }).catch(() => {});
  const sides = [await a.innerText('#p-side'), await b.innerText('#p-side')]; check('phone: a second one makes it two players, each with a side', sides[0] && sides[1] && sides[0] !== sides[1], sides.join());
  await b.click('#p-go'); await tv.waitForFunction(() => slash.mode === 'play'); await b.evaluate(async () => { await new Promise((r) => setTimeout(r, 850)); lean(0, 90); });
  const swing = b.evaluate(() => swing([0, 90], [0, 170])); await tv.waitForTimeout(60); await hang(tv, 'left', 2); await swing; await settle(tv);
  check('phone: it cuts on its own side only', (await cuts(tv)) === '0/0 1/0', await cuts(tv));
  await b.close(); await tv.waitForFunction(() => slash.mode === 'paused' && document.querySelector('#why').textContent, null, { timeout: 5000 }).catch(() => {}); check('phone: when one is gone, the game waits and says why', (await mode(tv)) === 'paused' && (await tv.innerText('#why')).length > 3, `${await mode(tv)} ${await tv.innerText('#why').catch(() => '')} ${await tv.evaluate(() => slash.remotes.all.map((r) => r.away).join())}`);
  check('phone: no errors', !errors.length, errors.join(' | ')); await context.close(); server.close();
}
async function words() {
  const html = readFileSync('dist/slash/index.html', 'utf8');
  const tight = (page) => page.evaluate(() => [...document.querySelectorAll('.panel:not([hidden]),.panel:not([hidden]) :is(button,a,h1,h2,p,table),#handset:not([hidden]) :is(button,p,h1),.hud > *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1 || (e.matches('.panel') ? e.scrollHeight > e.clientHeight + 1 : r.bottom > innerHeight + 1 || r.top < -1) || (e.scrollWidth > e.clientWidth + 1 && !e.matches('h1'))); }).map((e) => e.id || e.className || e.textContent));
  await Promise.all(['zh', 'en', 'fr', 'de', 'pt'].map(async (lang) => {
    const own = resolve(`dist/slash/words-${lang}.html`), bad = [];
    writeFileSync(own, html.replace('lang="zh-CN"', `lang="${lang}" data-hall="games.html"`));
    for (const [kind, opts] of [['pc', { viewport: { width: 1000, height: 640 } }], ['upright', { ...devices['iPhone SE'], deviceScaleFactor: 1 }], ['side', { ...devices['iPhone SE landscape'], deviceScaleFactor: 1 }]]) {
      const url = pathToFileURL(own).href, { page, errors } = await open(opts, url), look = async (at) => { for (const w of await tight(page)) bad.push(`${kind} ${at}: ${w}`); };
      await look('title'); if (await page.getAttribute('#title a.hall', 'href') !== 'games.html') bad.push('no way back');
      if (kind === 'pc') { await page.click('[data-n="2"]'); await look('title for two'); }
      await page.evaluate(() => document.querySelector('#start').click()); await page.waitForTimeout(80); await page.evaluate(() => { for (const { s } of slash.sims) Object.assign(s, { score: 45600, row: 88, shield: true, best: 88, cuts: 120, perfect: 99 }); }); await page.waitForTimeout(80); await look('play');
      await page.evaluate(() => { document.querySelector('#pause').click(); document.querySelector('#why').textContent = slash.words.away; }); await look('paused'); await page.evaluate(() => document.querySelector('#on').click());
      await end(page); await look('done');
      if (lang !== 'zh' && /[\u4e00-\u9fff]/.test(await page.evaluate(() => document.body.textContent))) bad.push('Chinese left over');
      bad.push(...errors);
      if (kind !== 'pc') { const phone = await page.context().newPage(); await phone.goto(`${url}#ABCDE`); await phone.waitForSelector('#handset:not([hidden])'); await phone.evaluate(() => { for (const id of ['p-level', 'p-go', 'p-side']) document.getElementById(id).hidden = false; }); for (const w of await tight(phone)) bad.push(`${kind} handset: ${w}`); }
      await page.context().close();
    }
    rmSync(own); check(`${lang}: everything is said and fits`, !bad.length, bad.join(' | '));
  }));
}
await Promise.all([['keys', keys], ['touch', touch], ['pad', gamepad], ['phone', blades], ['words', words]].filter(([n]) => part(n)).map(([n, f]) => f().catch((e) => check(`${n}: to the end`, false, e.message))));
await browser?.close();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
