// The side-scrolling shooter: the rules on their own, then the page with keys and on an emulated phone.
// Needs `bun build.mjs --run` first. `rules`, `keys`, `touch` or `words` runs one part.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

mkdirSync('dist/out', { recursive: true });
let failures = 0;
const only = process.argv[2];
const part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };

if (part('rules')) {
  const res = await build({ stdin: { contents: "export * from './games/run/src/sim';export * from './games/run/src/bot';export * from './games/run/src/data';export * from './games/run/src/level'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
  const { Sim, idle, Bot, GOOD, LEVEL, HEROES, FOES, BOSS } = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].contents).toString('base64'));
  const G = LEVEL.ground;
  const act = (o) => ({ ...idle(), ...o });
  const run = (sim, n, o = {}) => { const all = []; for (let i = 0; i < n; i++) { sim.step(typeof o === 'function' ? act(o(sim.s, i)) : act(o)); all.push(...sim.events); } return all; };
  /** An empty level with the player at `x`. */
  const at = (x, hero = 'badger', level = 'normal') => { const sim = new Sim(3, hero, level); const s = sim.s; s.posted.fill(true); s.fought = LEVEL.fights.length; s.things = []; s.p.x = x; s.cam = Math.max(0, x - 500); s.p.y = G - 200; s.p.safe = 0; s.p.on = -1; run(sim, 60); s.p.safe = 0; return sim; };
  const foe = (sim, kind, x, y = sim.groundAt(x)) => { const f = { id: 900 + sim.s.foes.length, kind, x, y, vx: 0, vy: 0, w: FOES[kind].w, h: FOES[kind].h, on: -1, drop: -1, hp: FOES[kind].hp, face: Math.sign(sim.s.p.x - x), doing: 'walk', t: 0, cd: 99, flash: 0, fight: false, ram: 0, phase: 1 }; sim.s.foes.push(f); return f; };

  {
    const play = (sim, bot, n) => { for (let i = 0; i < n; i++) sim.step(bot.think(sim)); return JSON.stringify(sim.s); };
    const a = new Sim(5); const b = new Sim(5);
    check('same seed, same keys, same run', play(a, new Bot(GOOD, 1), 2400) === play(b, new Bot(GOOD, 1), 2400));
    const c = Sim.from(JSON.parse(JSON.stringify(a.s)));
    run(a, 300, { x: 1, fire: true }); run(c, 300, { x: 1, fire: true });
    check('a kept run goes on the same', JSON.stringify(a.s) === JSON.stringify(c.s));
  }
  for (const hero of HEROES) {
    const sim = at(400, hero);
    let top = G;
    run(sim, 60, (s) => { top = Math.min(top, s.p.y); return { jump: true }; });
    check(`${hero} jumps high enough for every step`, G - top > 155, `${Math.round(G - top)}`);
  }
  {
    // Up the notes onto the ruler, along it, and never down to the keys.
    for (const hero of ['gorilla', 'kangaroo']) {
      const sim = at(LEVEL.fork.x + 20, hero);
      let low = false;
      let up = false;
      run(sim, 60 * 14, (s) => {
        const p = s.p;
        const on = p.on >= 0 ? s.pieces[p.on] : null;
        if (on && on.look !== 'key') up = true; else if (on && up && p.x < 4500) low = true;
        const next = s.pieces.filter((q) => q.look !== 'key' && q.x > (on && on.look !== 'key' ? on.x + 20 : p.x - 40)).sort((a, b) => a.x - b.x)[0];
        if (!next || p.x > 4640) return {};
        if (!on) return { x: Math.sign(next.x + 60 - p.x) * (p.y < next.y + 10 || p.x < next.x - 30 ? 1 : 0), jump: p.vy < 0 };
        const edge = on.look === 'key' ? next.x - 40 : on.x + on.w - 14;
        if (p.x < edge) return { x: 1 };
        return next.y > p.y - 160 && next.x - p.x < 220 ? { x: 1, jump: !p.was.jump } : {};
      });
      check(`the upper way can be walked to its end (${hero})`, up && !low && sim.s.p.x > 4500, `x ${Math.round(sim.s.p.x)}`);
    }
  }
  {
    const shoot = (o) => { const sim = at(880); const f = foe(sim, 'popup', 1200); f.cd = 0; const e = run(sim, 200, o); return e.some((q) => q.e === 'hurt'); };
    check('a shot hits who stands', shoot({}));
    check('and goes over who crouches', !shoot({ y: 1 }));
  }
  {
    const sim = at(1000);
    const f = foe(sim, 'wall', 1450);
    f.face = -1;
    run(sim, 60, { fire: true });
    const kept = f.hp;
    run(sim, 1, { bomb: true });
    run(sim, 90);
    check('a wall stops shots but no bomb', kept === FOES.wall.hp && f.hp < kept, `${kept} -> ${f.hp}`);
    const near = at(1000);
    const g = foe(near, 'popup', 1090);
    const e = run(near, 5, { fire: true });
    check('close by, the same key strikes', e.some((q) => q.e === 'blow') && !e.some((q) => q.e === 'shot') && g.hp <= 0);
  }
  {
    const sim = at(1000);
    const t = foe(sim, 'timer', 1090);
    const e = run(sim, 80);
    check('a timer counts down and goes off', e.some((q) => q.e === 'blast' && !q.good) && e.some((q) => q.e === 'hurt') && t.hp <= 0);
    const away = at(1000);
    foe(away, 'timer', 1090);
    check('one can get away from it', !run(away, 80, { x: -1 }).some((q) => q.e === 'hurt'));
  }
  {
    const gap = 8190;
    const sim = at(gap - 150);
    const e = run(sim, 70, { x: 1 });
    check('a fall costs one heart and ends on a key', e.filter((q) => q.e === 'fell').length === 1 && sim.s.p.hearts === 2 && sim.s.p.y < G + 5, `hearts ${sim.s.p.hearts}`);
    sim.s.p.hearts = 1; sim.s.p.lives = 0; sim.s.saved = ['panda', 'owl']; sim.s.score = 500;
    const over = run(sim, 260, { x: 1 });
    check('the last life ends it and loses one animal', sim.s.phase === 'over' && over.some((q) => q.e === 'over') && sim.s.saved.length === 1);
    sim.again();
    run(sim, 60);
    check('it goes on from here with new lives and no score', sim.s.phase === 'play' && sim.s.p.lives === 2 && sim.s.p.on >= 0 && sim.s.score === 0);
  }
  {
    const sim = at(LEVEL.car.x - 60);
    run(sim, 1, { enter: true });
    check('one can get into the mouse', sim.s.p.car);
    const from = sim.s.car.x;
    const f = foe(sim, 'popup', from + 330);
    const e = run(sim, 60, { x: 1 });
    check('it runs foes over', sim.s.car.x > from + 200 && f.hp <= 0, `${e.filter((q) => q.e === 'dead').length}`);
    run(sim, 60 * 20, (s) => ({ x: 1, jump: Math.abs(s.car.vx) < 20 && s.tick % 10 === 0 }));
    check('it stops before the gap', sim.s.car.there && sim.s.car.y < G + 5 && Math.abs(sim.s.car.x - sim.carEnd()) < 2);
    sim.s.car.hp = 1; sim.s.car.safe = 0;
    const s = sim.s; s.shots.push({ live: true, kind: 'ball', side: 1, dmg: 1, x: s.car.x - 180, y: s.car.y - 60, vx: 300, vy: 0, r: 11, g: 0, t: 5, pierce: false, hit: [] });
    const boom = run(sim, 170);
    check('broken, it throws its driver out unhurt', boom.some((q) => q.e === 'blast') && !s.car.there && !s.p.car && s.p.hearts === 3);
  }
  {
    const hit = (doing, t) => { const sim = at(LEVEL.boss.stop - 900); const b = sim.s.boss; run(sim, 200); b.doing = doing; b.t = 0; sim.s.p.x = sim.mouth().x - 190; const hp = b.hp; for (let i = 0; i < 40; i++) { b.t = t; sim.step(act({ x: 1, y: -1, fire: true, hold: true })); } return hp - b.hp; };
    const [jam, rest] = [hit('jam', 1.4), hit('rest', 0.1)];
    check('the printer comes, and jammed it takes more', jam > rest * 2 && rest > 0, `${Math.round(jam)} against ${Math.round(rest)}`);
    const sim = at(LEVEL.boss.stop - 900);
    run(sim, 200);
    sim.s.boss.hp = 1; sim.s.boss.doing = 'jam'; sim.s.boss.t = 0;
    run(sim, 90, { x: 1, y: -1, fire: true, hold: true });
    check('it can be beaten', sim.s.phase === 'won' && sim.s.boss.hp === 0 && BOSS.hp > 0);
  }
  for (const w of [1385, 1900]) {
    let done = 0;
    for (let i = 0; i < 4; i++) { const sim = new Sim(20 + i, HEROES[i], 'easy', { w, h: 900 }); const bot = new Bot({ ...GOOD, car: i % 2 === 0 }, i); while (sim.s.phase !== 'won' && sim.s.tick < 60 * 400) { sim.step(bot.think(sim)); if (sim.s.phase === 'over') sim.again(); } done += +(sim.s.phase === 'won'); }
    check(`the bot gets through with a view ${w} wide`, done === 4, `${done} of 4`);
  }
}

const open = async (browser, opts, url = pathToFileURL(resolve('dist/run/index.html')).href) => {
  const page = await (await browser.newContext(opts)).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url);
  await page.waitForSelector('#title:not([hidden])');
  return { page, errors };
};
const P = (page) => page.evaluate(() => { const p = run.sim.s.p; return { x: p.x, y: p.y, low: p.low, ax: p.ax, ay: p.ay, bombs: p.bombs, on: p.on, car: p.car, shots: run.sim.s.shots.filter((q) => q.live && !q.side).length }; });

if (part('keys')) {
  const browser = await chromium.launch();
  const { page, errors } = await open(browser, { viewport: { width: 1280, height: 720 } });
  await page.click('#heroes button[data-value=fox]');
  await page.click('#start');
  await page.waitForTimeout(500);
  const a = await P(page);
  await page.keyboard.down('KeyD'); await page.waitForTimeout(500); await page.keyboard.up('KeyD');
  const b = await P(page);
  check('D walks', b.x > a.x + 80, `${Math.round(b.x - a.x)}`);
  await page.keyboard.down('KeyJ'); await page.waitForTimeout(250);
  const c = await P(page);
  await page.keyboard.down('KeyW'); await page.waitForTimeout(100);
  const d = await P(page);
  await page.keyboard.up('KeyW'); await page.keyboard.up('KeyJ');
  check('J shoots, W aims up', c.shots > 0 && c.ax === 1 && d.ay === -1 && d.ax === 0);
  await page.keyboard.down('KeyS'); await page.waitForTimeout(100);
  check('S crouches', (await P(page)).low);
  await page.keyboard.up('KeyS');
  await page.keyboard.press('Space'); await page.waitForTimeout(90);
  check('Space jumps', (await P(page)).on < 0);
  const had = (await P(page)).bombs;
  await page.keyboard.press('KeyK'); await page.waitForTimeout(90);
  check('K throws', (await P(page)).bombs === had - 1);
  await page.keyboard.press('Escape');
  const t = await page.evaluate(() => run.sim.s.tick);
  await page.waitForTimeout(150);
  check('Escape stops the clock', await page.evaluate((k) => run.mode === 'paused' && run.sim.s.tick === k, t));
  await page.click('#on');
  await page.evaluate(() => { const s = run.sim.s; s.p.lives = 0; s.p.hearts = 0; s.p.out = 0.05; });
  await page.waitForSelector('#done:not([hidden])');
  { const r = await page.evaluate(() => JSON.parse(localStorage.getItem('scores'))?.rounds.at(-1)); check('the round is on the scoreboard', r?.g === 'run' && ['won', 'lost', 'draw', 'done'].includes(r.r), JSON.stringify(r)); }
  check('at the end one can go on from here', await page.isVisible('#again') && (await page.locator('#facts dd').count()) === 4);
  await page.click('#again');
  await page.waitForTimeout(100);
  check('and does', await page.evaluate(() => run.mode === 'play' && run.sim.s.phase === 'play' && run.sim.s.p.lives === 2));
  await page.setViewportSize({ width: 900, height: 700 });
  await page.waitForTimeout(100);
  check('a smaller window shows less, not nothing', await page.evaluate(() => { const v = run.sim.s.view; return v.w >= 1050 && v.w < 1300; }));
  check('no errors', !errors.length, errors.join(' | '));
  await browser.close();
}

if (part('touch')) {
  const browser = await chromium.launch();
  const { page, errors } = await open(browser, { ...devices['iPhone 13 landscape'] });
  check('the first screen fits a phone', await page.evaluate(() => { const r = document.querySelector('#start').getBoundingClientRect(); const e = document.querySelector('#title'); return r.bottom <= innerHeight && e.scrollHeight <= e.clientHeight + 1; }));
  await page.tap('#start');
  await page.waitForTimeout(400);
  const cdp = await page.context().newCDPSession(page);
  const fingers = (type, list) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: list.map(([x, y], id) => ({ x, y, id })) });
  const mid = (id) => page.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, id);
  const fire = await mid('#b-fire');
  const a = await P(page);
  await fingers('touchStart', [[150, 250]]);
  await fingers('touchMove', [[195, 250]]);
  await page.waitForTimeout(350);
  await fingers('touchStart', [[195, 250], fire]);
  await page.waitForTimeout(250);
  const b = await P(page);
  check('left thumb walks while the right one shoots', b.x > a.x + 80 && b.shots > 0, `${Math.round(b.x - a.x)}`);
  await fingers('touchMove', [[185, 215], fire]);
  await page.waitForTimeout(60);
  await fingers('touchMove', [[166, 234], fire]);
  await page.waitForTimeout(250);
  const c = await P(page);
  await page.waitForTimeout(200);
  const d = await P(page);
  check('a light push only aims', Math.abs(d.x - c.x) < 3 && d.ay < -0.5, `${Math.round(d.x - c.x)}, ${d.ay.toFixed(2)}`);
  await fingers('touchEnd', []);
  await fingers('touchStart', [await mid('#b-jump')]); await page.waitForTimeout(80);
  check('the jump button jumps', (await P(page)).on < 0);
  await fingers('touchEnd', []);
  await page.evaluate(() => { const s = run.sim.s; s.p.x = s.car.x - 60; s.p.y = s.car.y - 5; s.cam = s.p.x - 400; s.posted.fill(true); });
  await page.waitForTimeout(150);
  const shown = await page.evaluate(() => !document.querySelector('#b-enter').classList.contains('off'));
  await fingers('touchStart', [await mid('#b-enter')]); await page.waitForTimeout(80); await fingers('touchEnd', []);
  check('the button for the mouse comes up beside it and works', shown && (await P(page)).car);
  check('buttons do not lie on each other', await page.evaluate(() => { const q = [...document.querySelectorAll('#pad [data-b]')].map((e) => e.getBoundingClientRect()); return q.every((m, i) => q.every((n, j) => i >= j || Math.hypot(m.x + m.width / 2 - n.x - n.width / 2, m.y + m.height / 2 - n.y - n.height / 2) >= (m.width + n.width) / 2)); }));
  await page.setViewportSize({ width: 390, height: 664 });
  await page.waitForTimeout(80);
  const t = await page.evaluate(() => run.sim.s.tick);
  await page.waitForTimeout(150);
  check('held upright it waits and says so', await page.isVisible('#turn') && await page.evaluate((k) => run.sim.s.tick === k, t));
  await page.setViewportSize({ width: 667, height: 331 });
  await page.waitForTimeout(80);
  check('a small phone shows all buttons', await page.evaluate(() => [...document.querySelectorAll('#pad [data-b],#hold')].every((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; })));
  check('no errors', !errors.length, errors.join(' | '));
  await browser.close();
}
if (part('words')) {
  const browser = await chromium.launch();
  const html = readFileSync('dist/run/index.html', 'utf8');
  /** What does not fit where it stands. */
  const tight = (page) => page.evaluate(() => {
    const out = [];
    for (const e of document.querySelectorAll('.panel:not([hidden]),.panel:not([hidden]) :is(button,a,h1,h2),#pad [data-b]')) {
      const r = e.getBoundingClientRect();
      if (!r.width) continue;
      const q = document.createRange(); q.selectNodeContents(e);
      if (r.right > innerWidth + 1 || r.left < -1 || e.scrollWidth > e.clientWidth + 1 || (e.matches('.panel') && e.scrollHeight > e.clientHeight + 1) || (e.matches('[data-b]') && q.getBoundingClientRect().width > r.width * 0.92)) out.push(e.id || e.textContent);
    }
    return out;
  });
  for (const lang of ['zh', 'en', 'fr', 'de', 'pt']) {
    const file = resolve(`dist/run/words-${lang}.html`);
    writeFileSync(file, html.replace('lang="zh-CN"', `lang="${lang}" data-hall="games.html"`));
    const bad = [];
    for (const [kind, opts] of [['pc', { viewport: { width: 1000, height: 640 } }], ['phone', { ...devices['iPhone SE landscape'] }]]) {
      const { page, errors } = await open(browser, opts, pathToFileURL(file).href);
      const look = async (at) => { for (const w of await tight(page)) bad.push(`${kind} ${at}: ${w}`); };
      await look('title');
      if (await page.getAttribute('#title a.hall', 'href') !== 'games.html' || !(await page.isVisible('#title a.hall'))) bad.push('no way back');
      await page.evaluate(() => document.querySelector('#start').click());
      await page.waitForTimeout(120);
      await look('play');
      await page.evaluate(() => document.querySelector('#hold').click());
      await look('pause');
      await page.evaluate(() => { document.querySelector('#on').click(); const s = run.sim.s; s.saved = ['panda', 'frog', 'rabbit', 'owl']; s.p.lives = 0; s.p.hearts = 0; s.p.out = 0.05; });
      await page.waitForSelector('#done:not([hidden])');
      await look('done');
      if (lang !== 'zh' && /[\u4e00-\u9fff]/.test(await page.evaluate(() => document.body.textContent))) bad.push('Chinese left over');
      bad.push(...errors);
      await page.close();
    }
    rmSync(file);
    check(`${lang}: everything is said and fits`, !bad.length, bad.join(' | '));
  }
  await browser.close();
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
