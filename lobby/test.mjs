// node lobby/test.mjs, after `node build.mjs --lobby`: the lobby by touch, keyboard and gamepad, and every game from it and
// back. `look`, `hands` or `games` runs one part, `games 0 5` only some of the games, so that several can run side by side.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { plug } from '../test/gamepad.mjs';
import { listGames } from './build.mjs';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml' };
const GAMES = listGames(), [only, from = 0, to = 99] = process.argv.slice(2);
let fails = 0;
const check = (name, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || extra === '' ? '' : `  ${extra}`}`); };
const part = (name) => !only || only === name;
const server = createServer((q, r) => {
  const p = q.url === '/' ? '/index.html' : q.url.split('?')[0];
  try { const b = readFileSync(`dist-lobby${p}`); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }).end(b); } catch { r.writeHead(404).end(); }
}).listen(0);
const URL = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const PHONE = 'iPhone 13', WIDE = 'iPhone 13 landscape', DESK = { viewport: { width: 1366, height: 768 } };
async function open(device, locale = 'en-US', before = async () => {}) {
  const page = await (await browser.newContext({ ...(devices[device] ?? device), locale })).newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => check(`${page.url()} has no errors`, false, e.message));
  const more = await before(page);
  await page.goto(URL);
  await page.waitForSelector('#hall:not([hidden])');
  return { page, more };
}
const focus = (page) => page.evaluate(() => document.activeElement.id || document.activeElement.dataset.hero || document.activeElement.textContent);
const inGame = (page, id) => page.waitForFunction((i) => { const f = document.querySelector('iframe'); return f?.contentWindow?.location.pathname.endsWith(`/${i}.html`) && document.getElementById('wait').hidden; }, id);
const inHall = (page) => page.waitForFunction(() => !document.querySelector('iframe') && !document.getElementById('hall').inert);

if (part('look')) await Promise.all([['iPhone 13', 'zh-CN'], ['iPhone SE', 'de-DE'], ['iPhone 13', 'fr-FR'], ['iPhone SE', 'pt-BR'], [WIDE, 'en-US'], [WIDE, 'de-DE'], [DESK, 'fr-FR']].map(async ([device, locale]) => {
  const { page } = await open(device, locale), name = `${locale} ${device.viewport ? 'computer' : device}`;
  /** Words that are cut off, and buttons that are small, covered or outside of the screen. */
  const wrong = () => page.evaluate(() => {
    const out = [], root = document.getElementById('cast').hidden ? document.getElementById('hall') : document.getElementById('cast');
    for (const e of root.querySelectorAll('b,h1,h2,span,button')) if (e.getClientRects().length && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') out.push(`cut: ${e.textContent}`);
    for (const e of root.querySelectorAll('header select, footer button, #shut, #kinds button')) {
      if (!e.getClientRects().length) continue;
      const r = e.getBoundingClientRect();
      if (r.width < 42 || r.height < 42) out.push(`small: ${e.id || e.textContent}`);
      if (e.parentElement.id !== 'kinds' && (r.left < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5)) out.push(`outside: ${e.id}`);
    }
    const bar = [...document.querySelectorAll('footer button')].filter((b) => b.getClientRects().length).map((b) => b.getBoundingClientRect());
    bar.forEach((r, i) => { if (i && r.left < bar[i - 1].right - 0.5) out.push('the bottom row overlaps'); });
    return out;
  });
  check(`${name}: everything fits`, !(await wrong()).length, (await wrong()).join(' | '));
  // The longest thing in the bottom row is the game played last.
  const bad = [];
  for (const g of GAMES) {
    await page.evaluate((id) => localStorage.setItem('lobby', JSON.stringify({ hero: 'platypus', last: id })), g.id);
    await page.reload();
    for (const w of await wrong()) bad.push(`${g.id} ${w}`);
  }
  check(`${name}: also after every game`, !bad.length, bad.join(' | '));
  await page.click('#swap');
  check(`${name}: the animals fit`, !(await wrong()).length && await page.locator('#list button').count() === 72, (await wrong()).join(' | '));
  await page.context().close();
}));

if (part('hands')) {
  { // Touch.
    const { page } = await open(PHONE, 'zh-CN');
    check('phone: no word of keys', await page.locator('#hint').innerText() === '' || !(await page.locator('#hint').isVisible()));
    await page.tap('#kinds button:nth-child(4)');
    check('phone: a category shows its games only', (await page.locator('#games a:visible').count()) === GAMES.filter((g) => g.kind === 'table').length);
    await page.tap('#go-poker');
    await inGame(page, 'poker');
    check('a game is in the lobby’s language', await page.evaluate(() => document.querySelector('iframe').contentDocument.documentElement.lang) === 'zh-CN');
    await page.frameLocator('iframe').locator('a.hall:visible').first().tap();
    await inHall(page);
    check('phone: its own link comes back, to its card', (await focus(page)) === 'go-poker' && page.url() === URL, `${await focus(page)} ${page.url()}`);
    check('phone: it can be played again', await page.locator('#which').innerText() === '全选');
    await page.tap('#swap');
    await page.locator('[data-hero=frog]').tap();
    const kept = await page.evaluate(() => [JSON.parse(localStorage.poker ?? '{}').hero, JSON.parse(localStorage.unpack).hero, localStorage['combo-hero'] ?? '', JSON.parse(localStorage.fighter).team.join(), localStorage.closeall ?? '']);
    check('the animal goes into the games that have it, and no others', kept.join('|') === 'frog|27||frog,kangaroo,badger|', kept.join('|'));
    await page.tap('#more');
    await inGame(page, 'poker');
    check('and is sitting there', await page.evaluate(() => JSON.parse(localStorage.poker).hero) === 'frog');
    await page.goBack();
    await inHall(page);
    await page.tap('#random');
    await page.waitForSelector('iframe');
    check('phone: a random one is another one of the category', GAMES.find((g) => page.url().endsWith(`#${g.id}`))?.kind === 'table' && !page.url().endsWith('#poker'), page.url());
    await page.context().close();
  }
  { // Keys.
    const { page } = await open(DESK);
    await page.keyboard.press('ArrowDown');
    check('keyboard: the first arrow shows where one is', (await focus(page)) === `go-${GAMES[0].id}`, await focus(page));
    await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowDown');
    const at = await focus(page), stands = () => page.evaluate(() => { const m = document.getElementById('me').getBoundingClientRect(), c = document.activeElement.getBoundingClientRect(); return Math.abs(m.bottom - 3 - c.top) < 2 && m.left > c.left && m.right <= c.right; });
    check('keyboard: the arrows go from card to card', at === `go-${GAMES[5].id}`, at);
    await page.waitForTimeout(500);
    check('the animal stands on that card', await stands());
    await page.keyboard.press('c');
    check('keyboard: C opens the animals, at the one there is', (await focus(page)) === 'badger', await focus(page));
    await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter');
    check('keyboard: Enter takes one', await page.locator('#name').innerText() === 'Fox' && await page.locator('#cast').isHidden());
    check('and Key Combo gets who it has', await page.evaluate(() => localStorage['combo-hero']) === 'fox');
    await page.keyboard.press('c'); await page.keyboard.press('Escape');
    check('keyboard: Escape closes them', await page.locator('#cast').isHidden());
    await page.locator('#go-hoops').focus();
    await page.keyboard.press('Enter');
    await inGame(page, 'hoops');
    check('keyboard: the keys are the game’s at once', await page.evaluate(() => document.activeElement.tagName === 'IFRAME' && document.querySelector('iframe').contentDocument.hasFocus()));
    // One step back of the browser pauses, the next one leaves.
    await page.frameLocator('iframe').locator('#start').click();
    await page.waitForFunction(() => document.querySelector('iframe').contentDocument.body.classList.contains('playing'));
    await page.evaluate(() => history.back());
    await page.waitForFunction(() => !document.querySelector('iframe').contentDocument.getElementById('pause').hidden);
    check('one step back only pauses', page.url().endsWith('#hoops'));
    await page.evaluate(() => history.back());
    await inHall(page);
    check('the next one leaves', page.url() === URL && (await focus(page)) === 'go-hoops', page.url());
    await page.selectOption('#lang', 'de');
    check('the language changes at once', await page.locator('h1').innerText() === 'Spielhalle' && await page.evaluate(() => document.documentElement.lang) === 'de');
    await page.goto(`${URL}#climb`); await page.reload();
    await inGame(page, 'climb');
    await page.frameLocator('iframe').locator('a.hall:visible').first().click();
    await inHall(page);
    check('an address with a game in it opens it, and closing it stays here', page.url() === URL, page.url());
    // Whoever has the address of the game’s own file.
    await page.goto(`${URL}games/pool.html`);
    await inGame(page, 'pool');
    check('a game’s own file leads into the lobby', page.url() === `${URL}index.html#pool`, page.url());
    await page.route('**/games/run.html', (r) => r.fulfill({ status: 500, body: 'no' }));
    await page.goto(`${URL}#run`); await page.reload();
    await page.waitForSelector('#again:not([hidden])');
    await page.unroute('**/games/run.html');
    await page.keyboard.press('Enter');
    await inGame(page, 'run');
    check('a game that does not open can be tried again', true);
    await page.context().close();
  }
  for (const kind of ['xbox', 'switch']) { // Gamepads.
    const { page, more: pad } = await open(DESK, 'en-US', (p) => plug(p, kind)), [yes, no] = kind === 'switch' ? ['east', 'south'] : ['south', 'east'];
    await pad.press('down');
    check(`${kind}: the first press shows where one is, and the names of the buttons`, (await focus(page)) !== '' && (await page.locator('#hint').innerText()).startsWith(kind === 'switch' ? 'A play, L R' : 'A play, LB RB'), await page.locator('#hint').innerText());
    await pad.press('r1', 'r1', 'r1');
    check(`${kind}: the shoulders change the category`, await page.evaluate(() => document.querySelector('[aria-pressed=true]').textContent) === 'Cards & pool' && (await focus(page)) === 'go-partners', await focus(page));
    await pad.press('north');
    await pad.press('right', yes);
    check(`${kind}: another animal`, await page.locator('#name').innerText() === 'Crocodile', await page.locator('#name').innerText());
    await pad.press('north', no);
    check(`${kind}: one button goes back`, await page.locator('#cast').isHidden());
    await page.locator('#go-partners').focus();
    await pad.press(yes);
    await inGame(page, 'partners');
    // The gamepad of the frame is one of its own here, so it is handed over.
    await page.evaluate(() => { document.querySelector('iframe').contentWindow.navigator.getGamepads = () => [globalThis.gamepad]; });
    await page.frameLocator('iframe').locator('a.hall:visible').first().focus();
    await pad.press('up').catch(() => {});
    await page.frameLocator('iframe').locator('a.hall:visible').first().focus();
    await pad.hold(yes, true, 6);
    await inHall(page);
    await pad.frames(6);
    check(`${kind}: the button that closed a game opens none`, !(await page.evaluate(() => document.querySelector('iframe'))) && (await focus(page)) === 'go-partners');
    await pad.hold(yes, false);
    await page.context().close();
  }
}

if (part('games')) {
  const { page } = await open(PHONE, 'zh-CN'), upright = devices[PHONE].viewport, wide = devices[WIDE].viewport;
  // Everybody is somewhere, and a game that did not know its hero would write down another one when it starts.
  await page.tap('#swap'); await page.locator('[data-hero=kangaroo]').tap();
  const HERO = { unpack: '3', busyline: '3', tide: '', siege: '', legion: '', football: '', patience: '', combo: '' };
  for (const { id, way } of GAMES.slice(+from, +to)) {
    const $ = (fn, arg) => page.evaluate(`(${fn})(document.querySelector('iframe').contentDocument, ${JSON.stringify(arg)})`), until = (fn, arg) => page.waitForFunction(`(${fn})(document.querySelector('iframe').contentDocument, ${JSON.stringify(arg)})`);
    await page.locator(`#go-${id}`).tap();
    await inGame(page, id);
    await page.setViewportSize(way === 'landscape' ? wide : upright);
    if (id === 'tide') {
      await until((d) => d.querySelector('iframe').contentWindow.__browsiege?.debug().tide?.phase === 'pick');
      check('tide: its field is in the right language', (await $((d) => d.querySelector('iframe').contentWindow.location.pathname)).includes('/tide/zh/tide-field.html'));
      // Its own way back, two frames deep.
      await $((d) => d.querySelector('iframe').contentWindow.focus());
      await page.keyboard.press('Escape');
      await inHall(page);
      check('tide: its own key comes back', page.url() === URL, page.url());
      await page.locator('#go-tide').tap();
      await inGame(page, id);
      await until((d) => d.querySelector('iframe').contentWindow.__browsiege?.debug().tide?.phase === 'pick');
    } else {
      if (id === 'patience') { await until((d) => d.querySelector('#games button')?.getClientRects().length); await $((d) => d.querySelector('#games button').click()); }
      const start = 'button#start:enabled,#start [data-look],[data-level]';
      await until((d, s) => d.querySelector(s)?.getClientRects().length, start);
      await page.waitForTimeout(500);
      await $((d, s) => d.querySelector(s).click(), start);
      await page.waitForTimeout(id === 'busyline' ? 1500 : 600);
      await $((d, b) => { if (b) d.getElementById(b).click(); }, { siege: 'go', escape: 'leave', busyline: 'enter' }[id] ?? '');
      await page.waitForTimeout(800);
      const stopped = () => $((d) => [d.getElementById('paused'), d.querySelector('section#pause')].some((e) => e && !e.hidden && e.getClientRects().length));
      check(`${id} runs`, await $((d, i) => (i === 'partners' ? !d.getElementById('game').hidden : ['playing', 'on'].some((c) => d.body.classList.contains(c))), id) && !(await stopped()));
      const hero = await page.evaluate((i) => { const v = localStorage[{ escape: 'exit404-hero', combo: 'combo-hero' }[i] ?? i]; try { const o = JSON.parse(v); return String(o.hero ?? o.team[0]); } catch { return v ?? ''; } }, id);
      if (!(id in HERO) || HERO[id]) check(`${id}: with the animal of the lobby`, hero === (HERO[id] ?? 'kangaroo'), hero);
      await page.evaluate(() => history.back());
      await page.waitForTimeout(400);
      check(`${id}: a step back stops it first`, id === 'partners' ? await $((d) => d.querySelectorAll('[role=status][style*=fixed]').length) === 1 : await stopped());
    }
    await page.evaluate(() => history.back());
    await inHall(page).catch(() => {});
    check(`${id}: the next one closes it`, page.url() === URL, page.url());
    await page.setViewportSize(upright);
  }
}
await browser.close();
server.close();
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);
