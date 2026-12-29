// The climb with a deck of cards: the rules on their own, then the page with mouse, finger, keys and gamepad.
// Needs `node build.mjs --stack` first. `rules`, `page` or `pad` runs one part.
import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

mkdirSync('test/out', { recursive: true });
let failures = 0;
const only = process.argv[2];
const part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };

if (part('rules')) {
  await build({ stdin: { contents: "export * from './src/stack/rules'; export * from './src/stack/fight'; export * from './src/stack/cards'; export * from './src/stack/map'; export * from './src/stack/foes'; export * from './src/stack/words'; export { move } from './src/stack/bot';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', outfile: 'test/out/stack-rules.mjs' });
  const { Game, Fight, CARDS, POOL, PLUGS, COOKIES, EVENTS, FOES, CARD_TEXT, BETTER, PLUG_TEXT, COOKIE_TEXT, FOE_TEXT, EVENT_TEXT, ROWS, RAGE, move } = await import(pathToFileURL('test/out/stack-rules.mjs').href);
  let uid = 500;
  /** A fight against these, with these cards in hand, at the player's turn. */
  const fight = (kinds, hand, more = {}) => {
    const g = Game.start(1);
    g.s.fight = Fight.start(g, kinds, 1); g.fight = new Fight(g, g.s.fight); g.s.phase = 'fight';
    g.s.fight.hand = hand.map((id) => ({ n: uid++, id: id.replace('+', ''), up: id.endsWith('+') }));
    Object.assign(g.s.fight, more);
    return g;
  };
  const foes = (g) => { g.act({ do: 'end' }); while (g.fight && g.fight.s.at >= 0) g.act({ do: 'step' }); };

  { // Everything there is has its words, and all words belong to something.
    const same = (a, b) => JSON.stringify(Object.keys(a).sort()) === JSON.stringify(Object.keys(b).sort());
    check('cards, plugins, cookies and foes have their words', same(CARDS, CARD_TEXT) && same(PLUGS, PLUG_TEXT) && same(COOKIES, COOKIE_TEXT) && same(FOES, FOE_TEXT) && EVENTS.every((e) => EVENT_TEXT[e.id ?? e]) && Object.keys(BETTER).every((c) => c in CARDS), `${POOL.flat().length} cards to win, ${Object.keys(PLUGS).length} plugins, ${Object.keys(FOES).length} foes`);
  }
  {
    let ok = true, dead = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const m = Game.start(seed).s.map;
      ok &&= m.length === ROWS && m[0].every((a) => a.kind === 'fight') && m.every((row, y) => row.every((a) => a.to.length > 0 && a.to.every((j) => y === ROWS - 1 || !!m[y + 1][j])));
      m.forEach((row, y) => { if (y) row.forEach((_, i) => { if (!m[y - 1].some((a) => a.to.includes(i))) dead++; }); });
    }
    check('every stop on 300 maps can be reached and leads on', ok && !dead, `${dead}`);
    check('the same number gives the same game', JSON.stringify(Game.start(77).s) === JSON.stringify(Game.start(77).s) && JSON.stringify(Game.start(77).s.map) !== JSON.stringify(Game.start(78).s.map));
  }
  {
    const g = fight(['noImage'], ['tap', 'wall']), e = g.fight.s.foes[0], hp = e.hp;
    check('a turn begins with three bars of power', g.fight.s.power === 3);
    g.act({ do: 'play', i: 0, t: 0 });
    check('an attack hurts and costs', hp - e.hp === 6 && g.fight.s.power === 2, `${hp} ${e.hp}`);
    g.act({ do: 'play', i: 0, t: 0 });
    check('a guard gives a shield', g.fight.s.block === 6);
    check('a card that is not there cannot be played', !g.act({ do: 'play', i: 0, t: 0 }));
  }
  {
    const g = fight(['noImage'], ['tap', 'wall', 'slam'], { rage: 0 }), f = g.fight;
    g.act({ do: 'cut', i: 2 });
    check('one card a turn can be put on the clipboard for nothing', f.s.clip.id === 'slam' && f.s.power === 3 && f.s.hand.length === 2 && !g.act({ do: 'cut', i: 0 }));
    foes(g);
    check('it stays there when the turn is over', f.s.clip?.id === 'slam' && f.s.hand.every((c) => c.n !== f.s.clip.n));
    const e = f.s.foes[0]; e.block = 0; const hp = e.hp;
    check('and is played from there', g.act({ do: 'play', i: -1, t: 0 }) && e.hp < hp && !f.s.clip);
  }
  {
    const g = fight(['noImage'], ['tap', 'tap'], { rage: RAGE }), e = g.fight.s.foes[0]; e.block = 0;
    const hp = e.hp; g.act({ do: 'play', i: 0, t: 0 }); const a = hp - e.hp; g.act({ do: 'play', i: 0, t: 0 });
    check('a full rage doubles one attack and is gone', a === 12 && hp - e.hp === 18 && g.fight.s.rage < RAGE, `${a}`);
  }
  {
    const g = fight(['popup'], []), hp = g.s.hp, t = g.fight.threat(g.fight.s.foes[0]);
    foes(g);
    check('a foe does what it showed', t && hp - g.s.hp === t.n * t.times, `${t?.n}×${t?.times} ${hp - g.s.hp}`);
  }
  { // Kept in the middle of a fight, it goes on the same way.
    const a = fight(['floatBall', 'popup'], ['tap', 'wall', 'slam']), b = new Game(JSON.parse(JSON.stringify(a.s)));
    for (const g of [a, b]) { g.act({ do: 'play', i: 0, t: 0 }); foes(g); g.act({ do: 'play', i: 0, t: 0 }); foes(g); }
    check('a kept game goes on the same way', JSON.stringify(a.s) === JSON.stringify(b.s));
  }
  { // Whole games.
    let n = 0, won = 0, wrong = '';
    const dice = ((s) => () => ((s = (s * 16807) % 2147483647) / 2147483647))(5);
    for (let seed = 1; seed <= 40; seed++) {
      const g = Game.start(seed);
      for (n = 0; n < 4000 && !['won', 'lost'].includes(g.s.phase); n++) {
        if (!g.act(move(g, dice))) { wrong ||= `${seed}: refused in ${g.s.phase}`; break; }
        if (g.s.hp > g.s.max || g.s.gold < 0 || g.s.cookies.length > g.room || new Set(g.s.deck.map((c) => c.n)).size !== g.s.deck.length || (g.fight && (g.fight.s.hand.length > 9 || g.fight.s.power < 0))) { wrong ||= `${seed}: ${g.s.phase} ${g.s.hp}/${g.s.max} ${g.s.gold}`; break; }
      }
      if (n >= 4000) wrong ||= `${seed}: no end`;
      if (g.s.phase === 'won') won++;
    }
    check('40 whole games come to an end, some won and some lost', !wrong && won > 3 && won < 37, wrong || `${won} won`);
  }
}

const url = pathToFileURL('dist-stack/index.html').href;
if (part('page')) {
  const { chromium, devices } = await import('/opt/node22/lib/node_modules/playwright/index.mjs');
  const browser = await chromium.launch();
  const views = { desk: { viewport: { width: 1280, height: 720 } }, upright: devices['iPhone 13'], lying: devices['iPhone 13 landscape'] };
  await Promise.all(Object.entries(views).map(async ([name, opts]) => {
    const say = (what, ok, extra) => check(`${name}: ${what}`, ok, extra);
    const page = await (await browser.newContext({ ...opts, locale: 'zh-CN' })).newPage(), touch = !!opts.hasTouch;
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(url);
    const press = (sel) => (touch ? page.tap(sel, { timeout: 5000 }) : page.click(sel, { timeout: 5000 }));
    const now = () => page.evaluate(() => { const g = stack.game, f = g?.fight?.s; return { phase: g?.s.phase, row: g?.row, hp: g?.s.hp, hand: f?.hand.length, clip: !!f?.clip, busy: stack.still || (f && f.at >= 0), deck: g?.s.deck.length }; });
    const quiet = () => page.waitForFunction(() => !stack.still && !(stack.game?.fight && stack.game.fight.s.at >= 0), null, { timeout: 20000 });
    await press('#how'); say('how to play opens and closes', await page.isVisible('#sheet')); await press('#sheet .big');
    await page.fill('#seed', '12');
    await press('#start');
    say('the number is taken', (await page.evaluate(() => stack.game.s.seed)) === 12);
    /** Moves the mouse or one finger. */
    const cdp = touch ? await page.context().newCDPSession(page) : null;
    const drag = async (from, to) => {
      const a = await page.locator(from).boundingBox(), b = await page.locator(to).boundingBox();
      const p = [a.x + Math.min(16, a.width / 2), a.y + a.height / 2], q = [b.x + b.width / 2, b.y + b.height / 2];
      const at = (n) => ({ x: p[0] + ((q[0] - p[0]) * n) / 4, y: p[1] + ((q[1] - p[1]) * n) / 4 });
      if (touch) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at(0)] }); for (let i = 1; i <= 4; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [at(i)] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); } else { await page.mouse.move(at(0).x, at(0).y); await page.mouse.down(); for (let i = 1; i <= 4; i++) await page.mouse.move(at(i).x, at(i).y); await page.mouse.up(); }
    };
    let refused = '', plays = 0, kept = false;
    const until = Date.now() + 38000;
    for (let n = 0; n < 400 && Date.now() < until; n++) {
      await quiet();
      const s = await now();
      if (['won', 'lost'].includes(s.phase)) break;
      if (s.phase === 'fight') {
        if (!kept && s.hand === 3) {
          // Left in the middle and taken up again.
          kept = true;
          const was = await page.evaluate(() => JSON.stringify(stack.game.s));
          await page.reload();
          await press('#resume');
          say('a fight is taken up where it was left', (await page.evaluate(() => JSON.stringify(stack.game.s))) === was);
          continue;
        }
        const m = await page.evaluate(() => stack.fightMove(stack.game));
        const was = await page.evaluate(() => JSON.stringify(stack.game.s));
        if (m.do === 'end') await press('#end');
        else if (m.do === 'eat') { await press(`#cookies button:nth-of-type(${m.i + 1})`); await press('#pop button'); if (await page.evaluate(() => /扔出去/.test(document.querySelector('#hint')?.textContent ?? ''))) await press(`.foe:nth-child(${m.t + 1})`); } else if (m.do === 'cut') { await page.waitForTimeout(320); await drag(`#hand .key:nth-child(${m.i + 1})`, '#clip'); } else {
          const card = m.i < 0 ? '#clip .key' : `#hand .key:nth-child(${m.i + 1})`, foe = `.foe:nth-child(${m.t + 1})`;
          await page.waitForTimeout(320);
          const aims = await page.evaluate((m) => { const f = stack.game.fight.s, c = m.i < 0 ? f.clip : f.hand[m.i]; return stack.aims(c.id); }, m);
          if (plays++ % 2) await drag(card, aims ? foe : '#stage');
          else { const b = await page.locator(card).boundingBox(), x = b.x + Math.min(16, b.width / 2), y = b.y + b.height / 2; const tap = () => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y)); await tap(); if (aims) await press(foe); else await tap(); }
        }
        if ((await page.evaluate(() => (stack.game ? JSON.stringify(stack.game.s) : ''))) === was) refused ||= `${JSON.stringify(m)} at ${s.row}`;
        if (refused) break;
      } else if (s.phase === 'map') await press(s.row === 8 ? '#boss' : '.stop.may');
      else if (s.phase === 'loot') await press((await page.$('#loot .gift')) && !(await page.$('#loot .key')) ? '#loot button.gift' : (await page.$('#loot .key')) ? '#loot .key' : '#loot .foot button');
      else if (s.phase === 'rest') await press('#rest .take');
      else if (s.phase === 'shop') await press('#shop .foot button:last-child');
      else if (s.phase === 'event') await press((await page.$('#event .take:not(:disabled)')) ? '#event .take:not(:disabled)' : '#event .foot button');
      else if (s.phase === 'pick') { await press('#pick .key'); await press('#pick .foot .big'); }
    }
    const s = await now();
    say('everything on the way can be done by hand', !refused && plays > 8, refused || `${plays} cards, station ${s.row}, ${s.phase}`);
    // The end, both ways.
    await page.evaluate(() => { const g = stack.Game.start(3); while (g.row < 8) g.s.path.push(g.ways()[0]); stack.set(g.s); });
    await press('#boss');
    await page.evaluate(() => { const f = stack.game.fight.s; f.foes[0].hp = 1; f.foes[0].block = 0; f.hand[0].id = 'tap'; stack.enter(false); });
    await page.waitForTimeout(500);
    await drag('#hand .key:nth-child(1)', '.foe');
    await page.waitForSelector('#over', { timeout: 5000 });
    say('the boss falls and the layer is won', (await now()).phase === 'won');
    await page.waitForTimeout(500);
    await page.screenshot({ path: `test/out/stack-${name}-won.png` });
    await press('#over .big');
    await press('.stop.may');
    await page.evaluate(() => { stack.game.s.hp = 1; stack.game.fight.s.foes[0].move = { id: stack.game.fight.s.foes[0].move.id, hit: 5 }; });
    await press('#end');
    await page.waitForSelector('#over', { timeout: 9000 });
    say('and it can be lost', (await now()).phase === 'lost');
    await page.waitForTimeout(500);
    await page.screenshot({ path: `test/out/stack-${name}-lost.png` });
    await page.reload();
    say('nothing is left to take up after that', !(await page.isVisible('#resume')));
    say('nothing went wrong', !errors.length, errors.join(' | '));
  }));
  await browser.close();
}

if (part('pad')) {
  const { chromium } = await import('/opt/node22/lib/node_modules/playwright/index.mjs');
  const { plug } = await import('./gamepad.mjs');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const pad = await plug(page, 'switch');
  await page.goto(url);
  await page.waitForTimeout(300);
  const now = () => page.evaluate(() => { const g = stack.game, f = g?.fight?.s; return { phase: g?.s.phase, hand: f?.hand.length, clip: f?.clip?.id, sel: stack.sel, turn: f?.turn, at: f?.at, power: f?.power }; });
  const say = (what, ok, extra) => check(`gamepad: ${what}`, ok, extra);
  await pad.press('up');
  await pad.press('east');
  say('the right button starts', (await now()).phase === 'map');
  await pad.press('right'); await pad.press('east'); await pad.frames(4);
  say('a stop is chosen on the map', (await now()).phase === 'fight');
  await page.evaluate(() => { const g = stack.Game.start(5); stack.set(g.s); stack.fightWith(['floatBall', 'popup']); const f = stack.game.fight.s; ['tap', 'wall', 'tap', 'wall', 'slam'].forEach((id, i) => { f.hand[i].id = id; f.hand[i].up = false; }); stack.enter(false); });
  await pad.frames(4);
  const a = await now(); await pad.press('right'); const b = await now();
  say('the cross goes along the hand', a.sel === 0 && b.sel === 1, `${a.sel} ${b.sel}`);
  await pad.press('left', 'left'); say('and round to its end', (await now()).sel === 4);
  await page.screenshot({ path: 'test/out/stack-pad.png' });
  await pad.press('west'); await pad.frames(3); say('the left button cuts', (await now()).clip === 'slam' && (await now()).hand === 4);
  await pad.press('east'); await pad.frames(2);
  const hp = () => page.evaluate(() => stack.game.fight.s.foes.map((e) => e.hp));
  const h = await hp(); await pad.press('right'); await pad.press('east'); await pad.frames(3);
  const k = await hp();
  say('an attack asks for a foe first', k[0] === h[0] && k[1] < h[1], `${h} ${k}`);
  await pad.press('north'); await pad.frames(2); say('the upper button ends the turn', (await now()).at >= 0 || (await now()).turn === 2);
  await page.waitForFunction(() => stack.game.fight.s.at < 0, null, { timeout: 8000 });
  await pad.press('menu'); await pad.frames(2); say('the menu opens', await page.isVisible('#sheet')); await pad.press('south'); await pad.frames(2); say('and closes', !(await page.isVisible('#sheet')));
  await pad.press('l1'); await pad.frames(2); say('L shows the deck', (await page.locator('#sheet .key').count()) === 10); await pad.press('south'); await pad.frames(2);
  await pad.press('r1'); await pad.frames(2); say('R goes to the bar', await page.evaluate(() => document.querySelector('#bar').contains(document.activeElement)), await pad.focus());
  say('nothing went wrong', !errors.length, errors.join(' | '));
  await browser.close();
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
