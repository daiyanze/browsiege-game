// The basketball: bun games/hoops/test.mjs [rules|keys|touch|words]
// The rules run without a browser. The others need dist/hoops: bun build.mjs --hoops
import { build } from 'esbuild';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';

const only = process.argv[2];
let bad = 0;
const check = (name, ok, more = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${more !== '' ? ` (${more})` : ''}`); };

async function rules() {
  const out = await build({ stdin: { contents: "export * from './games/hoops/src/sim'; export * from './games/hoops/src/data'; export { Rng } from './shared/engine';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
  const { Sim, lineup, Rng, HEROES, HERO_OF, idle, beyond, SHOT_CLOCK, OVERTIME, RIM } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'));
  const still = () => Object.fromEntries([0, 1, 2, 3, 4, 5].map((i) => [i, idle()]));
  /** Blue has the ball behind the arc, the others stand far away and do nothing. */
  const alone = (hero, seed = 7) => {
    const sim = new Sim(seed, lineup(hero, new Rng(seed)));
    sim.s.phase = 'live'; sim.s.wait = 0; sim.s.side = 0; sim.s.clear = true; sim.s.clock = SHOT_CLOCK;
    const me = sim.s.players.findIndex((p) => p.hero === hero);
    sim.s.players.forEach((p, i) => Object.assign(p, { x: i < 3 ? -7 : 7, y: 9 + (i % 3) * 0.9, z: 0 }));
    Object.assign(sim.s.players[me], { x: 0, y: 6 });
    sim.s.ball.held = me;
    return { sim, me, p: sim.s.players[me] };
  };
  const go = (sim, me, n, how) => { const seen = []; for (let i = 0; i < n; i++) { sim.step({ ...still(), [me]: { ...idle(), ...how(i) } }); seen.push(...sim.events); } return seen; };

  for (const h of HEROES) {
    const [a, b] = lineup(h, new Rng(3));
    if (!a.includes(h) || new Set([...a, ...b]).size !== 6 || a.some((x, i) => HERO_OF[x].role !== HERO_OF[b[i]].role)) check(`line-up of ${h}`, false, `${a} ${b}`);
  }
  check('every line-up has six animals, the same positions on both sides', true);

  // The same start gives the same game, also when it was saved half way.
  const one = new Sim(11, lineup('badger', new Rng(1)));
  const two = new Sim(11, lineup('badger', new Rng(1)));
  let half;
  for (let i = 0; i < 6000; i++) { one.step(); two.step(); if (i === 2999) half = Sim.from(one.save()); }
  for (let i = 0; i < 3000; i++) half.step();
  check('the same start gives the same game', one.save() === two.save());
  check('a saved game goes on the same way', one.save() === half.save());

  // Whole games.
  let games = 0, sums = true, inside = true, cleared = true, ended = true;
  for (let g = 0; g < 6; g++) {
    const sim = new Sim(g * 31 + 2, lineup(HEROES[g], new Rng(g)));
    let t = 0;
    for (; t < 60 * 60 * 15 && sim.s.phase !== 'over'; t++) {
      const before = sim.s.clear;
      sim.step();
      for (const q of sim.s.players) if (![q.x, q.y, q.z].every(Number.isFinite) || Math.abs(q.x) > 7.6 || q.y < -0.1 || q.y > 11.1) inside = false;
      if (sim.events.some((e) => e.e === 'shot') && !before) cleared = false;
    }
    ended &&= sim.s.phase === 'over' && sim.s.score[0] !== sim.s.score[1];
    for (const team of [0, 1]) sums &&= sim.s.players.filter((p) => p.team === team).reduce((n, p) => n + p.pts, 0) === sim.s.score[team];
    games++;
  }
  check(`${games} games of the computer end with a winner`, ended);
  check('the points of the players add up to the score', sums);
  check('nobody leaves the court', inside);
  check('nobody shoots before the ball was behind the arc', cleared);

  // Shooting, faking, dribbling.
  {
    const { sim, me, p } = alone('badger');
    const ev = go(sim, me, 60, (i) => ({ shoot: i < 20 }));
    check('holding the button is a jump shot', ev.some((e) => e.e === 'shot' && e.kind === 'jump' && e.pts === 2) && p.tried === 1);
  }
  {
    const { sim, me, p } = alone('badger');
    go(sim, me, 10, () => ({ x: 1 }));
    const ev = go(sim, me, 40, (i) => ({ shoot: i < 3 }));
    const at = p.x;
    const after = go(sim, me, 60, () => ({ x: 1 }));
    check('a tap is a fake and ends the dribble', ev.some((e) => e.e === 'fake') && p.dribble === 2 && sim.s.ball.held === me);
    check('no second dribble', Math.abs(p.x - at) < 0.3 && after.some((e) => e.e === 'stuck'), (p.x - at).toFixed(2));
  }
  {
    const { sim, me } = alone('badger');
    sim.s.players[me].y = 9;
    const ev = go(sim, me, 60, (i) => ({ shoot: i < 20 }));
    check('from behind the arc it is worth three', ev.some((e) => e.e === 'shot' && e.pts === 3));
  }
  for (const [hero, want] of [['rabbit', 'layup'], ['gorilla', 'dunk']]) {
    const { sim, me } = alone(hero);
    sim.s.players[me].y = 5;
    const ev = go(sim, me, 120, (i) => ({ y: -1, shoot: sim.s.players[me].y < RIM.y + 1.6 && i < 100 }));
    const shot = ev.find((e) => e.e === 'shot');
    check(`${hero} on the run: ${want}`, shot?.kind === want, shot?.kind);
  }
  // What is shown is what happens.
  for (const [name, x, y] of [['near', 0.8, 3.2], ['middle', 2, 5.5], ['three', 0, 9]]) {
    let odds = 0, made = 0;
    const n = 400;
    for (let i = 0; i < n; i++) {
      const { sim, me } = alone('badger', i * 13 + 1);
      Object.assign(sim.s.players[me], { x, y });
      const ev = go(sim, me, 170, (t) => ({ shoot: t < 20 }));
      odds += ev.find((e) => e.e === 'shot').pct / n;
      made += ev.some((e) => e.e === 'score') / n;
    }
    check(`shown and real chance agree, ${name}`, Math.abs(odds - made) < 0.08, `${odds.toFixed(2)} shown, ${made.toFixed(2)} real`);
  }
  // Somebody in the way makes it harder.
  {
    const { sim, me } = alone('badger');
    const open = go(sim, me, 40, () => ({ shoot: true })).find((e) => e.e === 'shot').pct;
    const b = alone('badger');
    Object.assign(b.sim.s.players[4], { x: 0, y: 5 });
    const ev = [];
    for (let i = 0; i < 40; i++) { b.sim.step({ ...still(), [b.me]: { ...idle(), shoot: true }, 4: { ...idle(), move: true } }); ev.push(...b.sim.events); }
    const tight = ev.find((e) => e.e === 'shot').pct;
    check('hands in the face lower the chance', tight < open - 0.08, `${open.toFixed(2)} open, ${tight.toFixed(2)} guarded`);
  }
  // Clearing, passing, stealing, blocking.
  {
    const { sim, me } = alone('badger');
    sim.s.clear = false;
    const no = go(sim, me, 30, () => ({ shoot: true }));
    check('no shot before the ball was taken out', no.some((e) => e.e === 'uncleared') && !no.some((e) => e.e === 'shot'));
    const ev = go(sim, me, 120, () => ({ y: 1 }));
    check('behind the arc it counts as taken out', ev.some((e) => e.e === 'cleared') && beyond(sim.s.players[me]) && sim.s.clear);
  }
  {
    const { sim, me } = alone('badger');
    const to = sim.aimPass(sim.s.players[me], { ...idle(), x: -1, y: 1 });
    const ev = go(sim, me, 80, (i) => ({ x: -1, y: 1, pass: i === 0 }));
    check('a pass goes to a friend', ev.some((e) => e.e === 'catch' && e.id === to.id) && sim.s.ball.held === to.id);
  }
  {
    let stolen = 0, blocked = 0;
    for (let i = 0; i < 60; i++) {
      const a = alone('badger', i + 1);
      Object.assign(a.sim.s.players[3], { x: 0, y: 5.1, face: Math.PI / 2 });
      for (let t = 0; t < 20; t++) { a.sim.step({ ...still(), 3: { ...idle(), pass: t === 0 } }); stolen += a.sim.events.some((e) => e.e === 'steal'); }
      const b = alone('badger', i + 1);
      Object.assign(b.sim.s.players[5], { x: 0, y: 5.2 });
      for (let t = 0; t < 40; t++) { b.sim.step({ ...still(), [b.me]: { ...idle(), shoot: true }, 5: { ...idle(), shoot: t === 14 } }); blocked += b.sim.events.some((e) => e.e === 'block'); }
    }
    check('steals work, but not always', stolen > 2 && stolen < 45, `${stolen} of 60`);
    check('blocks work, but not always', blocked > 12 && blocked < 58, `${blocked} of 60`);
  }
  // The clocks.
  {
    const { sim, me } = alone('badger');
    const ev = go(sim, me, SHOT_CLOCK + 90, () => ({}));
    check('twenty seconds without a shot give the ball away', ev.some((e) => e.e === 'late' && e.team === 0) && sim.s.side === 1);
  }
  {
    const { sim, me } = alone('badger');
    sim.s.left = 5; sim.s.score = [4, 4];
    const ev = go(sim, me, 60, () => ({}));
    check('a draw gives one more minute', ev.some((e) => e.e === 'extra') && sim.s.left === OVERTIME && sim.s.phase === 'tip');
    const b = alone('badger');
    b.sim.s.left = 5; b.sim.s.score = [6, 4];
    go(b.sim, b.me, 60, () => ({}));
    check('otherwise the game is over', b.sim.s.phase === 'over' && b.sim.s.winner === 0);
    const c = alone('badger');
    c.sim.s.left = 32; c.sim.s.score = [6, 4];
    const last = go(c.sim, c.me, 60, () => ({ shoot: true }));
    check('a shot in the air at the end still flies', last.some((e) => e.e === 'shot') && c.sim.s.players[c.me].tried === 1);
  }
}

async function page(options, work) {
  const { chromium } = await import('playwright').catch(() => import('/opt/node22/lib/node_modules/playwright/index.mjs'));
  const browser = await chromium.launch();
  const c = await browser.newContext(options);
  const p = await c.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(new URL('../../dist/hoops/index.html', import.meta.url).href);
  await p.waitForSelector('#heroes button');
  await work(p, c);
  check('no errors in the page', !errors.length, errors.join(' '));
  await browser.close();
}
/** Gives the player the ball in an empty corner of the game. */
const ready = (p) => p.evaluate(() => { const s = hoops.sim.s; Object.assign(s, { phase: 'live', wait: 0, side: 0, clear: true, clock: 1200 }); s.players.forEach((q, i) => Object.assign(q, { x: i < 3 ? -7 : 7, y: 10, act: { ...q.act, do: 'free' } })); Object.assign(s.players[hoops.me], { x: 0, y: 7, dribble: 0 }); s.ball.held = hoops.me; });
const mine = (p) => p.evaluate(() => { const q = hoops.sim.s.players[hoops.me]; return { x: q.x, y: q.y, tried: q.tried, act: q.act.do, held: hoops.sim.s.ball.held === hoops.me }; });

async function keys() {
  await page({ viewport: { width: 1000, height: 640 } }, async (p) => {
    check('ten animals to pick from', await p.locator('#heroes button').count() === 10);
    await p.click('[data-hero=fox]');
    await p.click('#start');
    check('the picked animal is on the court', await p.evaluate(() => hoops.sim.s.players[hoops.me].hero === 'fox' && hoops.sim.s.players[hoops.me].team === 0));
    await ready(p);
    await p.keyboard.down('ArrowRight'); await p.waitForTimeout(300); await p.keyboard.up('ArrowRight');
    check('the arrows move', (await mine(p)).x > 0.4);
    await ready(p);
    await p.keyboard.down('d'); await p.waitForTimeout(500); await p.keyboard.up('d');
    check('D shoots', (await mine(p)).tried === 1);
    await ready(p);
    await p.keyboard.press('s'); await p.waitForTimeout(100);
    check('S passes', !(await mine(p)).held);
    await p.keyboard.press('Escape');
    const t = await p.evaluate(() => hoops.sim.s.tick);
    await p.waitForTimeout(150);
    check('Escape stops the game', await p.evaluate(() => hoops.mode === 'pause') && t === await p.evaluate(() => hoops.sim.s.tick));
    await p.click('#pause .keyset');
    await p.click('#on');
    await ready(p);
    await p.keyboard.down('j'); await p.waitForTimeout(500); await p.keyboard.up('j');
    check('the other set of keys works', (await mine(p)).tried === 2 && await p.locator('#keys kbd').first().textContent() === 'J');
    await p.evaluate(() => { const s = hoops.sim.s; Object.assign(s, { phase: 'live', left: 3, score: [9, 3] }); s.ball.held = hoops.me; s.players[hoops.me].act.do = 'free'; });
    await p.waitForSelector('#done:not([hidden])', { timeout: 8000 });
    { const r = await p.evaluate(() => JSON.parse(localStorage.getItem('scores'))?.rounds.at(-1)); check('the round is on the scoreboard', r?.g === 'hoops' && ['won', 'lost', 'draw', 'done'].includes(r.r), JSON.stringify(r)); }
    check('the end shows six players', await p.locator('#table tr').count() === 7 && (await p.textContent('#final')).startsWith('9'));
    await p.click('#again');
    check('and another game starts', await p.evaluate(() => hoops.mode === 'play' && hoops.sim.s.score[0] === 0));
  });
}

async function touch() {
  await page({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }, async (p, c) => {
    check('the whole title fits on a phone', await p.evaluate(() => document.querySelector('#title').scrollHeight <= innerHeight + 1 && document.querySelector('#start').getBoundingClientRect().bottom <= innerHeight));
    await p.tap('#start');
    const cdp = await c.newCDPSession(p);
    const send = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    const mid = async (id) => { const b = await p.locator(id).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
    const [stick, shoot, pass] = [await mid('#stick'), await mid('#b-shoot'), await mid('#b-pass')];
    await ready(p);
    await send('touchStart', { ...stick, id: 1 });
    await send('touchMove', { x: stick.x + 50, y: stick.y, id: 1 });
    await p.waitForTimeout(300);
    check('the stick moves', (await mine(p)).x > 0.4);
    await send('touchStart', { x: stick.x + 50, y: stick.y, id: 1 }, { ...shoot, id: 2 });
    await p.waitForTimeout(500);
    check('the other thumb shoots at the same time', (await mine(p)).tried === 1);
    await send('touchEnd');
    await ready(p);
    await p.waitForTimeout(60);
    await send('touchStart', { ...pass, id: 3 }); await send('touchEnd');
    await p.waitForTimeout(120);
    check('the pass button passes', !(await mine(p)).held);
    await p.waitForTimeout(900);
    check('the buttons say what they do now', (await p.textContent('#b-pass')) !== '传' || (await mine(p)).held, await p.textContent('#b-pass'));
    await p.tap('#hold');
    check('the pause button stops the game', await p.evaluate(() => hoops.mode === 'pause'));
  });
}

/** All five languages, on the smallest phones: nothing left in Chinese, nothing cut off, and a way back to the list of games. */
async function languages() {
  const { chromium } = await import('playwright').catch(() => import('/opt/node22/lib/node_modules/playwright/index.mjs'));
  const browser = await chromium.launch();
  const html = readFileSync('dist/hoops/index.html', 'utf8');
  await Promise.all(['zh-CN', 'en', 'fr', 'de', 'pt-BR'].map(async (lang) => {
    const file = `dist/hoops/test-${lang}.html`;
    writeFileSync(file, html.replace('lang="zh-CN"', `lang="${lang}" data-hall="games.html"`));
    const wrong = new Set();
    for (const viewport of [{ width: 667, height: 320 }, { width: 360, height: 640 }]) {
      const c = await browser.newContext({ viewport, hasTouch: true, isMobile: true });
      const p = await c.newPage();
      p.on('pageerror', (e) => wrong.add(e.message));
      await p.goto(new URL(`../../${file}`, import.meta.url).href);
      await p.waitForSelector('#heroes button');
      const look = async (where) => {
        for (const w of await p.evaluate((zh) => {
          const out = [];
          if (!zh && /[\u3000-\u9fff\uff00-\uffef]/.test(document.body.innerText)) out.push('Chinese');
          const seen = (e) => e.getBoundingClientRect().width > 0;
          for (const e of document.querySelectorAll('.panel :is(h1,h2,p,button,a,td,th,kbd,b), #pad [data-b], #tip')) { const r = e.getBoundingClientRect(); if (seen(e) && (r.left < -1 || r.right > innerWidth + 1)) out.push(`cut: ${e.textContent}`); }
          const panel = document.querySelector('.panel:not([hidden])');
          if (panel && ![...panel.querySelectorAll('a.hall')].some((a) => seen(a) && a.getAttribute('href') === 'games.html')) out.push('no way back');
          return out;
        }, lang === 'zh-CN')) wrong.add(`${where} ${viewport.width}: ${w}`);
      };
      await look('title');
      await p.tap('#start');
      await p.waitForTimeout(100);
      await ready(p);
      await p.waitForTimeout(60);
      await look('game');
      await p.tap('#hold');
      await look('pause');
      await p.tap('#on');
      await p.evaluate(() => { const s = hoops.sim.s; Object.assign(s, { phase: 'live', left: 3, score: [9, 3] }); s.ball.held = hoops.me; s.players[hoops.me].act.do = 'free'; });
      await p.waitForSelector('#done:not([hidden])', { timeout: 8000 });
      await look('end');
      await c.close();
    }
    rmSync(file);
    check(`${lang}: all in its language, all on the screen`, !wrong.size, [...wrong].join(' | '));
  }));
  await browser.close();
}

for (const [name, run] of Object.entries({ rules, keys, touch, words: languages })) if (!only || only === name) await run();
console.log(bad ? `${bad} failed` : 'all good');
process.exit(bad ? 1 : 0);
