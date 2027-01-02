// Hearts: the rules and the computer players on their own, then the page with the mouse, keys, a gamepad and fingers, then every language on every screen.
// Needs `bun build.mjs --hearts` first. `rules`, `wasm`, `bots`, `page`, `keys`, `pad`, `touch` or `words` runs one part.
import { spawnSync } from 'node:child_process';
import { rules, shut } from '../../test/menu-way.mjs';
import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { carpetSeen } from '../../test/carpet.mjs';
import { steadyWrong, uprightWrong } from '../../test/upright.mjs';

mkdirSync('dist/out', { recursive: true });
let failures = 0;
const only = process.argv[2], part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };
const bundle = await build({ stdin: { contents: "export * from './games/hearts/src/rules'; export * from './games/hearts/src/bots';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Game, view, decide, hint, score, legal, giving, SKILLS, SIGNS, QUEEN, mind } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
/** "10h Qs": hearts, diamonds, spades, clubs. */
const cards = (t) => (t ? t.split(' ').map((x) => 'hdsc'.indexOf(x.slice(-1)) * 13 + SIGNS.indexOf(x.slice(0, -1))) : []);
const same = (a, t) => [...a].sort((x, y) => x - y).join() === cards(t).sort((x, y) => x - y).join();
const lay = (g, p, t) => g.act(p, { do: 'play', card: cards(t)[0] });
/** Plays a whole game between computers. */
function whole(seed, skills, limit = 50) {
  const g = Game.start(seed, limit);
  for (let n = 0; g.s.phase !== 'over' && n < 4000; n++) {
    if (g.s.phase === 'scored') { g.deal(); continue; }
    const p = g.s.phase === 'pass' ? g.s.given.findIndex((x) => !x) : g.s.ask;
    if (!g.act(p, decide(view(g, p), SKILLS[skills[p]], seed * 999 + n))) return null;
  }
  return g;
}

if (part('rules')) {
  const g = Game.start(5);
  check('52 cards, 13 each', new Set(g.s.hands.flat()).size === 52 && g.s.hands.every((h) => h.length === 13));
  check('first three cards are passed, to the left', g.s.phase === 'pass' && g.to(0) === 3 && !g.moves(0).length);
  check('three different cards of my own', !g.act(0, { do: 'pass', cards: g.s.hands[0].slice(0, 2) }) && !g.act(0, { do: 'pass', cards: [g.s.hands[0][0], g.s.hands[0][0], g.s.hands[0][1]] }) && !g.act(0, { do: 'pass', cards: g.s.hands[1].slice(0, 3) }));
  const before = g.s.hands.map((h) => [...h]);
  for (const p of [2, 0, 1]) g.act(p, { do: 'pass', cards: before[p].slice(0, 3) });
  check('nobody gets any before all have chosen', g.s.phase === 'pass' && g.s.hands[3].length === 13 && !view(g, 3).got.length && !g.act(0, { do: 'pass', cards: before[0].slice(3, 6) }));
  g.act(3, { do: 'pass', cards: before[3].slice(0, 3) });
  check('then the left one has mine', before[0].slice(0, 3).every((c) => g.s.hands[3].includes(c)) && g.s.hands.every((h) => h.length === 13) && new Set(g.s.hands.flat()).size === 52);
  check('the two of clubs leads', g.s.hands[g.s.ask].includes(cards('2c')[0]) && g.moves(g.s.ask).join() === String(cards('2c')[0]));
  check('left, right, across, none', [0, 1, 2, 3, 4].map((r) => Game.of([[0], [1], [2], [39]], r).to(0)).join() === '3,1,2,0,3');

  const t = Game.of(['2c 5d Ah', '9c Kh 3d', '8d Qs 4h', 'Ac 2d 3h'].map(cards));
  check('play goes on to the left', lay(t, 0, '2c') && t.s.ask === 3);
  check('a suit must be followed', !lay(t, 3, '2d') && lay(t, 3, 'Ac'));
  check('no likes in the first trick', same(t.moves(2), '8d') && lay(t, 2, '8d') && lay(t, 1, '9c'));
  check('the highest of the suit takes it and leads', t.s.ask === 3 && t.s.tricks.length === 1 && t.s.tricks[0].winner === 3);
  check('hearts cannot be led yet', same(t.moves(3), '2d') && lay(t, 3, '2d'));
  check('who cannot follow may throw anything', same(t.moves(2), 'Qs 4h') && lay(t, 2, 'Qs') && !t.s.broken);
  lay(t, 1, '3d'); lay(t, 0, '5d');
  check('a card of another suit never wins, however high', t.s.ask === 0 && t.s.tricks[1].winner === 0);
  check('only hearts left: they may be led', same(t.moves(0), 'Ah'));
  check('nothing but likes in the first trick: they may fall', same(legal(cards('Qs 4h'), [{ seat: 0, card: cards('2c')[0] }], true, false), 'Qs 4h'));
  check('once a heart has fallen they may be led', same(legal(cards('2h 3c'), [], false, true), '2h 3c') && same(legal(cards('2h 3c'), [], false, false), '3c'));
  check('26 likes turn round', score([0, 26, 0, 0]).points.join() === '26,0,26,26' && score([0, 26, 0, 0]).viral === 1 && score([1, 25, 0, 0]).points.join() === '1,25,0,0');
  const w = Game.start(1); w.s.total = [51, 20, 20, 33];
  check('level at the end: they share it', w.winners().join() === '1,2');
  const v = view(t, 1);
  check('a seat sees its own hand only', !('hands' in v) && !('seed' in v) && same(v.hand, 'Kh') && v.counts.join() === '1,1,1,1');
}
if (part('wasm')) {
  check('mind.wasm.ts is made from mind.ts as it is now (else: bunx syndroo wasm games/hearts/src/mind.ts)', spawnSync('bunx', ['syndroo', 'wasm', 'games/hearts/src/mind.ts', '--check'], { stdio: 'inherit' }).status === 0);
  check('the computer thinks in WebAssembly', mind.fast);
  let same = 0, all = 0;
  for (let i = 0; i < 3; i++) {
    const g = Game.start(i + 1); for (let n = 0; g.s.phase === 'pass' || g.s.phase === 'play'; n++) { const p = g.s.phase === 'pass' ? g.s.given.findIndex((c) => !c) : g.s.ask, v = view(g, p), [x, y] = [true, false].map((plainly) => { mind.plainly = plainly; return decide(v, SKILLS[2], i * 100 + n); }); all++; if (JSON.stringify(x) === JSON.stringify(y)) same++; g.act(p, y); }
  }
  check('without WebAssembly it does the same', all > 60 && same === all, `${same} of ${all}`);
}

if (part('bots')) {
  let whole1 = true, viral = 0, rounds = 0, first = null;
  for (let i = 1; i <= 120; i++) {
    const g = whole(i, [i % 2, 1, 0, 1], i % 9 ? 50 : 100);
    if (!g || g.s.phase !== 'over' || Math.max(...g.s.total) < g.s.limit || g.s.rounds.some((r) => r.took.reduce((a, b) => a + b) !== 26 || r.points.reduce((a, b) => a + b) !== (r.viral < 0 ? 26 : 78))) whole1 = false; else { rounds += g.s.rounds.length; viral += g.s.rounds.filter((r) => r.viral >= 0).length; first ??= JSON.stringify(g.s); }
  }
  check('120 games end, with 26 likes a round', whole1 && rounds > 400, `${rounds} rounds, ${viral} viral`);
  check('the same seed plays the same game', JSON.stringify(whole(1, [1, 1, 0, 1]).s) === first);
  check('the queen goes under the king', same([decide({ ...view(Game.of([cards('Qs 5s 2h'), [], [], []]), 0), trick: [{ seat: 1, card: cards('Ks')[0] }], tricks: [{ plays: [], winner: 1 }], counts: [3, 2, 3, 3] }, SKILLS[1], 7).card], 'Qs'));
  check('dangerous cards are passed on', giving(cards('2c 3c 4c 5c 2d 3d 4d 5d 6d 3s Qs Ks 2h')).includes(QUEEN));
  // Whatever the others hold, the same view gives the same answer.
  let peeks = 0;
  for (let i = 1; i < 25; i++) {
    const g = Game.start(i);
    for (let p = 0; p < 4; p++) g.act(p, { do: 'pass', cards: giving(g.s.hands[p]) });
    for (let n = 0; n < i; n++) g.act(g.s.ask, decide(view(g, g.s.ask), SKILLS[1], n));
    const p = g.s.ask, h = structuredClone(g.s), a = (p + 1) % 4, b = (p + 2) % 4;
    if (h.hands[a].length === h.hands[b].length) [h.hands[a], h.hands[b]] = [h.hands[b], h.hands[a]];
    if (JSON.stringify(decide(view(g, p), SKILLS[2], 3)) !== JSON.stringify(decide(view(new Game(h), p), SKILLS[2], 3))) peeks++;
  }
  check('nobody looks into the hands of others', !peeks);
  const g = Game.start(3), hi = hint(view(g, 0));
  check('a hint while passing gives three', hi.cards.length === 3 && g.act(0, { do: 'pass', cards: hi.cards }));
}

const pages = ['page', 'keys', 'pad', 'touch', 'words'].filter(part);
if (pages.length) {
  const { chromium, devices } = createRequire('/')('playwright');
  const browser = await chromium.launch(), url = pathToFileURL('dist/hearts/index.html').href;
  const open = async (opts = {}, to = url) => { const page = await (await browser.newContext({ viewport: { width: 1280, height: 760 }, locale: 'zh-CN', ...opts })).newPage(); page.wrong = []; page.on('pageerror', (e) => page.wrong.push(e.message)); await page.goto(to); return page; };
  const turn = (f) => f.waitForFunction(() => hearts.mine && !document.querySelector('#hand.dealt') || !document.getElementById('done').hidden, null, { timeout: 20000 });
  /** Known hands with me to play: spades were led, and the owl's king is on the table. */
  const queen = (f) => f.evaluate(() => {
    const c = (t) => t.split(' ').map((x) => 'hdsc'.indexOf(x.slice(-1)) * 13 + ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'].indexOf(x.slice(0, -1)));
    const g = hearts.Game.of([c('8s Qs 3h 10h'), c('4s 5h 6h 7d'), c('Ks 2d 3d 4d'), c('9s 5d 6d 8d')], 3, [21, 18, 25, 14]), pad = c('2c 3c 4c 5c 6c 7c 8c 9c 10c Jc Qc Kc Ac 2s 3s 5s 6s 7s 10s Js As 2h 4h 7h 8h 9h Jh Qh Kh Ah 9d 10d Jd Qd Kd Ad 3d').slice(0, 36);
    for (let i = 0; i < 9; i++) g.s.tricks.push({ plays: pad.slice(i * 4, i * 4 + 4).map((card, seat) => ({ seat, card })), winner: 3 - (i % 4) });
    g.s.ask = 3; for (const [p, t] of [[3, '9s'], [2, 'Ks'], [1, '4s']]) g.act(p, { do: 'play', card: c(t)[0] });
    hearts.set(g, ['badger', 'opossum', 'owl', 'fox']);
  });
  const QS = 36, S8 = 32, H3 = 1, laid = (f) => f.evaluate(() => { const s = hearts.game.s, t = s.trick.length ? s.trick : s.tricks[s.tricks.length - 1].plays; return t.find((x) => x.seat === 0)?.card; });
  const picked = (f) => f.evaluate(() => hearts.picked.join());
  const jobs = {
    async page() {
      const page = await open();
      await page.click('#start'); await turn(page);
      check('the carpet of the hall lies under it', await carpetSeen(page));
      await page.click('#hand .card >> nth=0'); await page.click('#hand .card >> nth=3');
      check('two cards are not enough to pass on', await page.isDisabled('#acts .go'));
      await page.click('#hand .card >> nth=5'); await page.click('#hand .card >> nth=7');
      check('and a fourth is not taken', (await page.locator('#hand .up').count()) === 3 && await page.isEnabled('#acts .go'));
      await page.click('#hand .card >> nth=0'); check('a second press puts one back', (await page.locator('#hand .up').count()) === 2);
      await page.click('#acts button >> nth=0'); await page.click('#acts .go');
      await page.waitForFunction(() => hearts.stage === 'got', null, { timeout: 9000 });
      check('the three I got are shown', (await page.locator('.mid .card').count()) === 3 && (await page.locator('#hand .got').count()) === 3);
      await queen(page); await turn(page);
      check('what cannot be played is dark', (await page.locator('#hand .dim').count()) === 2 && /猫头鹰/.test(await page.textContent('#say')), await page.textContent('#say'));
      await page.click(`[data-c="${H3}"]`, { force: true }); check('and is not picked', !(await picked(page)));
      await page.click(`[data-c="${QS}"]`); await page.waitForTimeout(350); await page.click(`[data-c="${QS}"]`);
      check('a second press plays the card', (await laid(page)) === QS);
      await page.waitForFunction(() => hearts.stage === 'full'); await page.waitForTimeout(350); await page.screenshot({ path: 'dist/out/hearts-queen.png' });
      await page.waitForFunction(() => hearts.stage === 'idle');
      check('the owl gets thirteen likes', await page.evaluate(() => /1[3-9]|2\d/.test(document.querySelector('#s2 .like').textContent)));
      const deep = [];
      for (const tilt of [false, true]) deep.push(...(await page.evaluate((tilt) => { hearts.dress({ tilt }); for (let i = 0; i < 12; i++) hearts.scene.tick(0.05); return hearts.scene.inside; }, tilt)));
      check('nobody sits in the frame of the table', Math.max(...deep) <= 5);
      // Left in the middle, a game goes on where it was, even after the page was closed.
      const hand = await page.evaluate(() => hearts.game.s.hands[0].join());
      await page.reload(); await page.click('#resume');
      check('a game that was left goes on', (await page.evaluate(() => hearts.game.s.hands[0].join())) === hand);
      // Byte coins for a round are paid once, also to somebody who leaves after it and comes back.
      const purse = () => page.evaluate(() => JSON.parse(localStorage.getItem('byte-purse') ?? '{"n":30}').n);
      const before = await purse(), paid = await page.evaluate(() => {
        hearts.film(); hearts.begin(5);
        for (let i = 0; i < 20000 && hearts.game.s.phase !== 'scored'; i++) { if (hearts.mine) { document.querySelector('#acts button').click(); document.querySelector('#acts .go').click(); } hearts.frame(0.1); }
        return 4 + Math.max(0, 13 - hearts.game.s.rounds[0].points[0]);
      });
      check('a round pays byte coins', await purse() === before + paid, `${await purse()} ${before} ${paid}`);
      await page.reload(); await page.click('#resume'); await page.waitForSelector('#done:not([hidden])');
      check('and is not paid again after a break', await purse() === before + paid);
      // A whole game by the hints, as fast as it goes.
      const end = await page.evaluate(() => {
        hearts.film(); hearts.begin(77); let viral = 0, rounds = 0;
        for (let i = 0; i < 60000; i++) { if (!document.getElementById('done').hidden) { rounds++; if (hearts.game.s.phase === 'over') break; document.getElementById('again').click(); } if (hearts.mine) { document.querySelector('#acts button').click(); document.querySelector('#acts .go').click(); } hearts.frame(0.1); }
        return { over: hearts.game.s.phase, rounds, win: document.querySelectorAll('.score.win').length, saved: !!JSON.parse(JSON.stringify(localStorage)) };
      });
      check('a whole game can be played with the hints', end.over === 'over' && end.win >= 1 && end.rounds === (await page.evaluate(() => hearts.game.s.rounds.length)), JSON.stringify(end));
      { const r = await page.evaluate(() => JSON.parse(localStorage.getItem('scores'))?.rounds.at(-1)); check('the round is on the scoreboard', r?.g === 'hearts' && ['won', 'lost', 'draw'].includes(r.r) && !!r.n?.length, JSON.stringify(r)); }
      await page.screenshot({ path: 'dist/out/hearts-end.png' });
      await page.click('#home'); check('a game that is over is not offered again', await page.isHidden('#resume'));
      check('page: nothing went wrong', !page.wrong.length, page.wrong.join());
    },
    async keys() {
      const page = await open(), key = (...k) => k.reduce((p, x) => p.then(() => page.keyboard.press(x)), Promise.resolve());
      await page.focus('#start'); await key('Enter'); await turn(page);
      await key('ArrowRight', 'ArrowUp', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowUp');
      check('keys: three cards are picked', (await picked(page)).split(',').length === 3, await picked(page));
      await key('Enter'); check('keys: Enter passes them on', await page.evaluate(() => !!hearts.game.s.given[0]));
      await queen(page); await turn(page); await page.focus(`[data-c="${QS}"]`); await key('Enter', 'Enter');
      check('keys: Enter picks and plays', (await laid(page)) === QS);
      await queen(page); await turn(page); await key('h'); check('keys: H gives a hint', !!(await picked(page)) && (await page.textContent('#say')).length > 3);
      await key('Escape'); check('keys: Escape pauses', await page.isVisible('#paused')); await key('i'); check('keys: the rules open', await page.isVisible('.mn-rules')); await key('Escape'); check('keys: and close', await page.isHidden('.mn-rules')); await key('Escape'); check('keys: and it goes on', await page.isHidden('#paused'));
      check('keys: nothing went wrong', !page.wrong.length, page.wrong.join());
    },
    async pad() {
      const { plug } = await import(pathToFileURL('test/gamepad.mjs').href);
      const page = await (await browser.newContext({ viewport: { width: 1280, height: 760 }, locale: 'zh-CN' })).newPage(); page.wrong = []; page.on('pageerror', (e) => page.wrong.push(e.message));
      const pad = await plug(page, 'xbox'); await page.goto(url);
      await pad.press('up'); check('pad: its own names are shown', /^[XY]$/.test(await page.getAttribute('#title [data-opens=guide]', 'data-mn-hint')));
      await pad.press('menu'); check('pad: the menu button begins', await page.isVisible('#game')); await turn(page); await pad.frames(3);
      for (const b of ['south', 'right', 'south', 'right', 'up']) await pad.press(b);
      check('pad: three cards are picked', (await picked(page)).split(',').length === 3, await picked(page));
      await page.screenshot({ path: 'dist/out/hearts-pad.png' });
      await pad.press('north'); check('pad: the upper button passes them on', await page.evaluate(() => !!hearts.game.s.given[0]));
      await queen(page); await turn(page); await pad.frames(3); await pad.press('west'); check('pad: the left one gives a hint', !!(await picked(page)));
      await pad.press('east'); check('pad: the right one puts it back', !(await picked(page)));
      await page.focus(`[data-c="${QS}"]`); await pad.press('south'); await pad.press('north'); check('pad: and a card is played', (await laid(page)) === QS);
      await pad.press('menu'); await pad.frames(3); await page.focus('#paused [data-opens=rules]'); await pad.press('south'); check('pad: the rules from the pause', await page.isVisible('.mn-rules')); await pad.press('east'); await pad.frames(3); await pad.press('east'); check('pad: and on', await page.isHidden('#paused'));
      await page.evaluate(() => { const g = hearts.game; g.s.phase = 'scored'; while (g.s.tricks.length < 13) g.s.tricks.push(g.s.tricks[0]); g.s.trick = []; g.s.rounds.push({ took: [26, 0, 0, 0], points: [0, 26, 26, 26], viral: 0 }); g.s.total = [21, 44, 40, 40]; g.s.ask = -1; hearts.set(g, ['badger', 'opossum', 'owl', 'fox']); });
      await page.waitForSelector('#done:not([hidden])'); await page.screenshot({ path: 'dist/out/hearts-viral.png' }); await pad.frames(3); await pad.press('south'); check('pad: the next round begins', await page.isHidden('#done') && await page.evaluate(() => hearts.game.s.phase !== 'scored'));
      check('pad: nothing went wrong', !page.wrong.length, page.wrong.join());
    },
    // Real touches, with the game inside a frame as on a shared page.
    touch: () => Promise.all(['iPhone SE', 'iPhone SE landscape', 'iPhone 13'].map(async (name) => {
      const { viewport } = devices[name], page = await (await browser.newContext(devices[name])).newPage(), file = `dist/out/hearts-frame-${viewport.width}.html`;
      writeFileSync(file, `<meta name="viewport" content="width=device-width"><body style="margin:0"><iframe src="${url}" style="border:0;display:block;width:${viewport.width}px;height:${viewport.height}px"></iframe>`);
      await page.goto(pathToFileURL(file).href);
      const f = page.frames()[1]; await f.waitForSelector('#start');
      const cdp = await page.context().newCDPSession(page), touch = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at[0], y: at[1] }] : [] });
      const tap = async (at) => { await touch('touchStart', at); await touch('touchEnd'); }, spot = async (sel) => { const l = f.locator(sel); await l.scrollIntoViewIfNeeded(); const b = await l.boundingBox(); return [b.x + Math.min(b.width / 2, 9), b.y + Math.min(b.height / 2, 11)]; };
      await tap(await spot('#start')); await turn(f);
      const [a, b] = [await spot('#hand .card >> nth=0'), await spot('#hand .card >> nth=4')];
      await touch('touchStart', a); for (let i = 1; i <= 10; i++) await touch('touchMove', [a[0] + (b[0] - a[0]) * i / 10, a[1]]); await touch('touchEnd');
      check(`${name}: a finger drawn over the hand picks three`, (await picked(f)).split(',').length === 3, await picked(f));
      await tap(await spot('#acts .go')); check(`${name}: a touch passes them on`, await f.evaluate(() => !!hearts.game.s.given[0]));
      await queen(f); await turn(f); await page.waitForTimeout(100);
      await tap(await spot(`[data-c="${S8}"]`)); await tap(await spot(`[data-c="${QS}"]`)); check(`${name}: another card takes the place of the first`, (await picked(f)) === String(QS), await picked(f));
      await tap(await spot(`[data-c="${QS}"]`)); check(`${name}: touched again it is played`, (await laid(f)) === QS);
      rmSync(file);
    })),
    // Every language on every screen: nothing cut off, nothing over something else.
    async words() {
      const screens = { desk: [1280, 760], small: [1024, 600], tablet: [820, 1180], up: [390, 664], tiny: [320, 568], tall: [412, 915], lie: [750, 342], low: [568, 320] };
      await Promise.all(['zh-CN', 'en', 'fr', 'de', 'pt'].filter((l) => !process.argv[3] || l.startsWith(process.argv[3])).map(async (lang) => {
        const file = `dist/hearts/test-${lang}.html`, bad = [];
        writeFileSync(file, readFileSync('dist/hearts/index.html', 'utf8').replace('<html lang="zh-CN">', `<html lang="${lang}" data-hall="games.html">`));
        const page = await open({ locale: 'ja-JP', reducedMotion: 'reduce' }, pathToFileURL(file).href);
        if (!(await page.evaluate(() => document.querySelector('a.hall').getAttribute('href') === 'games.html' && !document.getElementById('lang').checkVisibility() && !document.body.innerText.includes('undefined')))) bad.push('not its own page');
        for (const [name, [width, height]] of Object.entries(screens)) {
          await page.setViewportSize({ width, height });
          const look = async (what) => {
            await page.waitForTimeout(60);
            bad.push(...(await page.evaluate(() => {
              const out = [], box = (e) => e.getBoundingClientRect(), seen = (q) => [...document.querySelectorAll(q)].filter((e) => { const r = box(e); return r.width && r.height && getComputedStyle(e).visibility !== 'hidden'; }), say = (e) => `${e.id || e.className} "${e.textContent.slice(0, 24)}"`;
              const page = [...document.querySelectorAll('.mn-panel,.mn-sheet')].filter((e) => e.checkVisibility()).at(-1);
              if (page) { if (page.scrollWidth > page.clientWidth + 1) out.push('scrolls sideways'); for (const e of page.querySelectorAll('button, h1, h2, h3, p, b, i')) if (e.textContent && e.scrollWidth > e.clientWidth + 1 && e.clientWidth && getComputedStyle(e).display !== 'inline') out.push(`cut: ${say(e)}`); return out; }
              for (const e of seen('#bar > *, #info > *, .who, .trick .card, .mid, .note, #hand .card, #acts button, #say')) { const r = box(e); if (e.textContent && (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)) out.push(`outside: ${say(e)}`); }
              for (const e of seen('#acts button, .who, #info > span')) if (e.scrollWidth > e.clientWidth + 1) out.push(`cut: ${say(e)}`);
              const hit = (qa, qb, d = 2) => { for (const a of seen(qa)) for (const b of seen(qb)) { if (a === b || a.contains(b) || b.contains(a) || !a.textContent || !b.textContent) continue; const p = box(a), q = box(b); if (p.left < q.right - d && p.right > q.left + d && p.top < q.bottom - d && p.bottom > q.top + d) out.push(`${say(a)} over ${say(b)}`); } };
              hit('.trick .card, .mid', '.who, #say, #hand .card'); hit('.who', '#say, #hand .card'); hit('#info > *', '#bar > button, #bar > b'); hit('.seat .who', '.seat .who'); hit('#say', '#hand .card, #acts button', 3);
              return [...new Set(out)];
            })).map((x) => `${name} ${what}: ${x}`));
            if (['pass', 'got', 'play', 'full'].includes(what)) bad.push(...(await uprightWrong(page, 'hearts')).map((x) => `${name} ${what}: ${x}`));
            if (name === 'tiny' && what === 'play') bad.push(...await steadyWrong(page, 'hearts', lang));
            if (process.env.SHOTS || name === 'tiny') await page.screenshot({ path: `dist/out/hearts-${lang}-${name}-${what}.png` });
          };
          await page.reload();
          // The title, the rules and the pause on phones: test/menus.mjs, with a finger.
          if (width > 800) { await look('title'); await rules(page); await look('rules'); await shut(page); }
          await page.evaluate(() => { hearts.film(); hearts.begin(5); for (let i = 0; i < 9; i++) hearts.frame(0.1); hearts.set(hearts.game, ['badger', 'chameleon', 'kangaroo', 'rooster']); hearts.frame(0.1); });
          await page.evaluate(() => { document.querySelector('#hand').classList.remove('dealt'); hearts.frame(0.1); }); await look('pass');
          await page.evaluate(() => { document.querySelector('#acts button').click(); document.querySelector('#acts .go').click(); for (let i = 0; i < 60 && hearts.stage !== 'got'; i++) hearts.frame(0.1); }); await look('got');
          await queen(page); await page.evaluate(() => { hearts.game.s.total = [121, 118, 125, 114]; hearts.set(hearts.game, ['badger', 'chameleon', 'kangaroo', 'rooster']); hearts.frame(0.1); }); await look('play');
          await page.evaluate((c) => hearts.play(0, c), QS); await look('full');
          await page.evaluate(() => { const g = hearts.game; g.s.phase = 'over'; while (g.s.tricks.length < 13) g.s.tricks.push(g.s.tricks[0]); g.s.trick = []; g.s.rounds.push({ took: [0, 0, 26, 0], points: [26, 26, 0, 26], viral: 2 }); g.s.ask = -1; hearts.set(g, ['badger', 'chameleon', 'kangaroo', 'rooster']); hearts.frame(1); hearts.frame(1); }); await look('end');
        }
        check(`${lang}: fits on all screens`, !bad.length && !page.wrong.length, [...bad.slice(0, 14), ...page.wrong].join('\n      '));
        rmSync(file);
      }));
    },
  };
  await Promise.all(pages.map((p) => jobs[p]().catch((e) => check(p, false, e.stack))));
  await browser.close();
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
