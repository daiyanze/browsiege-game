// bun app/test/home.mjs, after `bun build.mjs --app`: the app's pages in a browser of a phone's size. That nothing in them
// tells of other games, the title, the hall by touch, gamepad and keyboard, and for every game that it opens, starts, stops
// on a step back and goes back to the hall on the next. `files`, `title`, `hands` or `games` runs one part, and
// `games 0 5` some of the games, so that several can run side by side. The hall itself is tested by lobby/test.mjs.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { createServer } from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { extname } from 'node:path';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png', '.mp4': 'video/mp4' };
const json = (f) => JSON.parse(readFileSync(f, 'utf8'));
const GAMES = json('app/games.json'), [only, from = 0, to = 99] = process.argv.slice(2), part = (n) => !only || only === n;
let fails = 0;
const check = (name, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || extra === '' ? '' : `  ${extra}`}`); };

if (part('files')) {
  const has = GAMES.map((g) => g.id), others = [...json('lobby/games.json').filter((g) => !has.includes(g.id)), { id: 'city', name: {}, line: {} }], files = readdirSync('app/www', { recursive: true }).map(String);
  const named = files.filter((f) => others.some((g) => new RegExp(`(^|/)${g.id}([-.]|$)`).test(f)));
  check('no file of a game that the app does not have', !named.length, named.join());
  // Scripts have what is not Latin as \uXXXX.
  const text = ['index.html', 'lobby.js', 'hall.js', 'games/inside.js'].map((f) => readFileSync(`app/www/${f}`, 'utf8').replace(/\\u([0-9a-f]{4})/gi, (_, x) => String.fromCharCode(parseInt(x, 16)))).join('\n');
  // This one is a crown too.
  const told = others.flatMap((g) => [...new Set([...Object.values(g.name), ...Object.values(g.line)])]).filter((w) => text.replace('管理员王冠', '').includes(w));
  const how = readFileSync('lobby/src/facts.ts', 'utf8'), lines = others.filter((g) => g.id !== 'city').map((g) => new RegExp(`^  ${g.id}: '([^|]+)`, 'm').exec(how)?.[1]);
  check('and no word about one', !told.length && lines.every((l) => l && !text.includes(l)), told.join());
  check('there is one about each that it has', GAMES.every((g) => text.includes(new RegExp(`^  ${g.id}: '([^|]+)`, 'm').exec(how)[1])));
  check('and its picture and its film', has.every((id) => ['zh', 'en', 'fr', 'de', 'pt'].every((l) => files.includes(`art/${id}-${l}.webp`)) && files.includes(`film/${id}-en.mp4`)));
}

const server = createServer((q, r) => {
  const p = q.url === '/' ? '/index.html' : q.url.split('?')[0];
  try { const b = readFileSync(`app/www${p}`); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }).end(b); } catch { check(`${p} is there`, p === '/favicon.ico'); r.writeHead(404).end(); }
}).listen(0);
const URL = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
async function open(device, locale, before = async () => {}) {
  const page = await (await browser.newContext({ ...devices[device], locale })).newPage();
  page.setDefaultTimeout(20000);
  page.on('pageerror', (e) => check(`${page.url()} has no errors`, false, e.message));
  page.on('request', (q) => { if (!/^(http:\/\/localhost|data:|blob:)/.test(q.url())) check('nothing comes from outside', false, q.url()); });
  await before(page);
  await page.goto(URL);
  await page.waitForSelector('html.up', { state: 'attached' });
  return page;
}
const screen = (page) => page.evaluate(() => (document.documentElement.dataset.game || [...document.querySelectorAll('.screen')].find((e) => !e.hidden).id));
const until = async (page, what) => { for (let i = 0; i < 60; i++) { if (await screen(page) === what) return true; await page.waitForTimeout(100); } return false; };
/** The game that is open, once the curtain is up. */
async function playing(page) {
  await page.waitForFunction(() => document.querySelector('#stage iframe')?.contentWindow.lobbyBack && document.getElementById('wait').hidden);
  return (await page.locator('#stage iframe').elementHandle()).contentFrame();
}
const field = (page) => page.waitForFunction(() => document.querySelector('#stage iframe').contentDocument.querySelector('iframe')?.contentWindow.__browsiege?.debug().tide?.phase === 'pick');
const fill = (page) => page.evaluate(() => { const r = document.querySelector('#stage iframe').getBoundingClientRect(); return [r.left, r.top, innerWidth - r.right, innerHeight - r.bottom].map(Math.round).join(); });

if (part('title')) await Promise.all([['iPhone 13', 'zh-CN'], ['iPhone SE', 'de-DE'], ['iPhone 13', 'fr-FR'], ['iPhone SE', 'pt-BR'], ['iPhone 13 landscape', 'en-US']].map(async ([device, locale]) => {
  const page = await open(device, locale);
  const crowded = () => page.evaluate(() => {
    const on = [...document.querySelectorAll('.screen')].find((e) => !e.hidden), all = [...on.querySelectorAll('#menu button, #solo, #note, .card, h1')].filter((e) => e.getClientRects().length), at = (e) => e.getBoundingClientRect(), out = [];
    for (const e of all) { const r = at(e); if (r.left < 0 || r.top < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || e.scrollWidth > e.clientWidth + 1 && e.id) out.push(e.id || e.tagName); for (const o of all) { const q = at(o); if (o !== e && !e.contains(o) && !o.contains(e) && r.left < q.right - 1 && q.left < r.right - 1 && r.top < q.bottom - 1 && q.top < r.bottom - 1) out.push(`${e.id || e.tagName} on ${o.id || o.tagName}`); } }
    return out.join();
  });
  check(`${locale}: the title has room`, !(await crowded()), await crowded());
  check(`${locale}: it speaks that language`, (await page.evaluate(() => document.documentElement.lang)) === locale.replace(/^(en|fr|de)-.*/, '$1'));
  check(`${locale}: nothing about mods or friends`, await page.locator('#mods').isHidden());
  await page.tap('#enter'); await until(page, 'modes');
  check(`${locale}: and so has the next page`, !(await crowded()) && await page.locator('#multi').isHidden(), await crowded());
  await page.context().close();
}));

if (part('hands')) await Promise.all([async () => {
  const page = await open('iPhone 13', 'en-US');
  await page.keyboard.press('Enter'); check('keyboard: Enter goes in', await until(page, 'modes'));
  await page.keyboard.press('Enter'); check('keyboard: and into the hall', await until(page, 'hallway'));
  await page.waitForFunction(() => window.__hall);
  await page.evaluate(() => __hall.stand('climb')); await page.waitForFunction(() => __hall.here?.id === 'climb'); await page.waitForTimeout(200);
  await page.keyboard.press('e'); await playing(page); check('keyboard: E opens the game one stands at', await screen(page) === 'climb');
  await page.evaluate(() => appBack()); check('and back one stands in the hall', await until(page, 'hallway'));
  await page.evaluate(() => appBack()); check('a step back from there goes to the title', await until(page, 'title'));
  check('and from there out of the app', await page.evaluate(() => lobbyStep() === false));
  await page.evaluate(() => document.getElementById('settings').click()); await page.evaluate(() => appBack()); check('a step back closes the settings', await page.locator('#set').isHidden());
  await page.context().close();
}, async () => {
  // The app tells of a gamepad as Pads.java does. This is a browser of Android, where only that counts.
  const page = await open('Pixel 7 landscape', 'en-US');
  const set = (p, axes = [0, 0, 0, 0]) => page.evaluate(([p, axes]) => nativePads.set([{ index: 7, id: 'Handheld Controller', axes, buttons: Array.from({ length: 17 }, (_, i) => +(i === p)) }]), [p, axes]);
  const press = async (b) => { await set(b); await page.waitForTimeout(90); await set(-1); await page.waitForTimeout(90); }, [A, B, X] = [0, 1, 2];
  await set(-1); await page.waitForTimeout(100);
  await press(A); if (await screen(page) === 'title') await press(A);
  check('gamepad: a button goes in', await until(page, 'modes'));
  await press(A); check('gamepad: and into the hall', await until(page, 'hallway'));
  await page.waitForFunction(() => window.__hall); await page.waitForTimeout(300);
  const z = await page.evaluate(() => __hall.me.z); await set(-1, [0, -1, 0, 0]); await page.waitForTimeout(900); await set(-1);
  check('gamepad: the stick walks', (await page.evaluate(() => __hall.me.z)) < z - 1);
  await press(X); check('gamepad: the list', await until(page, 'shelf'));
  await press(B); check('gamepad: and back', await until(page, 'hallway'));
  await page.evaluate(() => __hall.stand('tide')); await page.waitForFunction(() => __hall.here?.id === 'tide'); await page.waitForTimeout(200);
  await press(A); await playing(page); await field(page);
  check('gamepad: it opens the game one stands at', await screen(page) === 'tide');
  const inner = page.frames().find((f) => f.url().endsWith('/field.html'));
  const told = await inner.evaluate(() => {
    const p = (v) => [{ index: 7, id: 'Handheld Controller', axes: [0, 0, 0, 0], buttons: [v, ...Array(16).fill(0)] }], see = () => navigator.getGamepads().map((q) => `${q.index} ${q.mapping} ${q.buttons[0].pressed}`).join();
    top.nativePads.set(p(1)); top.nativePads.set(p(0));
    return [see(), see()].join('; ');
  });
  check('a quick press the app tells of is seen once, in the innermost frame too', told === '7 standard true; 7 standard false', told);
  await page.context().close();
}, async () => {
  // Who had the app before the hall: a language of its own, and the results where they always were.
  const page = await open('iPhone 13', 'fr-FR', (p) => p.addInitScript(() => { localStorage['app-lang'] ??= 'de'; localStorage.siege_levels ??= '{"news":117}'; }));
  check('the language chosen in an older version stays', (await page.evaluate(() => document.documentElement.lang)) === 'de');
  await page.evaluate(() => { const s = document.body.style; s.setProperty('--t', '47px'); s.setProperty('--b', '34px'); location.hash = 'siege'; });
  const game = await playing(page);
  check('the results are where they were', await game.evaluate(() => localStorage.siege_levels === '{"news":117}'));
  check('and in that language', (await game.evaluate(() => document.documentElement.lang)) === 'de');
  check('a game keeps clear of the notch', await fill(page) === '0,47,0,34', await fill(page));
  // Newer web views tell the frames of it too.
  await (await page.context().newCDPSession(page)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 47, bottom: 34, left: 20, right: 20 } });
  await page.waitForTimeout(200);
  check('and does so only once', await game.evaluate(() => [...document.querySelectorAll('body, body *')].every((e) => ['--t', '--b', '--l', '--r'].every((k) => ['', '0px'].includes(getComputedStyle(e).getPropertyValue(k).trim())))) && !readdirSync('app/www/games', { recursive: true }).some((f) => /\.(html|js)$/.test(f) && readFileSync(`app/www/games/${f}`, 'utf8').includes('safe-area-inset')));
  check('buzzing goes to the app', await game.evaluate(() => { let n = 0; Object.defineProperty(top.navigator, 'vibrate', { value: (ms) => { n = ms; return true; }, configurable: true }); navigator.vibrate(25); return n === 25; }));
  check('no game asks for the whole screen', await game.evaluate(() => !document.body.requestFullscreen));
  await page.context().close();
}, async () => {
  // A phone that cannot draw the hall.
  const page = await open('iPhone 13', 'zh-CN', (p) => p.addInitScript(() => { const was = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...more) { return /webgl/.test(kind) ? null : was.call(this, kind, ...more); }; }));
  await page.waitForTimeout(1000);
  await page.tap('#enter'); await until(page, 'modes'); await page.tap('#solo');
  check('without the hall there is the list', await until(page, 'shelf'));
  check('with every game', (await page.locator('#games > *').count()) === GAMES.length);
  await page.tap('#go-partners'); await page.waitForSelector('#facts:not([hidden])'); await page.tap('#factGo');
  await playing(page); check('and a game opens from it', await screen(page) === 'partners');
  await page.context().close();
}].map((f) => f()));

if (part('games')) {
  const page = await open('iPhone 13', 'zh-CN'), upright = devices['iPhone 13'].viewport, wide = devices['iPhone 13 landscape'].viewport;
  await page.tap('#all'); await until(page, 'shelf');
  for (const { id, way } of GAMES.slice(+from, +to)) {
    await page.setViewportSize(way === 'landscape' ? wide : upright);
    await page.evaluate((i) => { location.hash = i; }, id);
    const game = await playing(page);
    if (id === 'tide') await field(page);
    else {
      // The patiences ask first which one.
      if (id === 'patience') { await game.waitForSelector('#games button'); await game.click('#games button'); }
      // With too few coins for a seat, a card game offers its practice table instead. The levels of these two are only chosen.
      const start = ['slide', 'pinball', 'pairs', 'cache'].includes(id) ? '#start' : 'button#start:enabled:not([hidden]),#start [data-look],[data-level],#practice';
      await game.waitForFunction((s) => document.querySelector(s)?.getClientRects().length, start);
      await page.waitForTimeout(500);
      await game.evaluate((s) => document.querySelector(s).click(), start);
      await page.waitForTimeout(id === 'busyline' ? 1500 : 600);
      await game.evaluate((b) => b && document.getElementById(b).click(), { siege: 'go', escape: 'leave', busyline: 'enter', plug: 'leave' }[id]);
      await page.waitForTimeout(800);
      const stopped = () => game.evaluate(() => [document.getElementById('paused'), document.querySelector('section#pause')].some((e) => e && !e.hidden && e.getClientRects().length));
      check(`${id} runs`, await game.evaluate((i) => (['partners', 'hearts', 'maximize', 'mahjong'].includes(i) ? !document.getElementById('game').hidden : ['playing', 'on'].some((c) => document.body.classList.contains(c))), id) && !(await stopped()));
      const touch = () => game.evaluate(() => document.body.classList.contains('touch')), fingers = await touch();
      // These keep every card that is played, so there is nothing to stop.
      const keeps = ['hearts', 'maximize', 'mahjong'].includes(id);
      if (!keeps) await page.evaluate(() => appBack());
      await page.waitForTimeout(400);
      if (!keeps) check(`${id}: a step back stops it first`, id === 'partners' ? await game.locator('[role=status][style*=fixed]').count() === 1 : await stopped());
      check(`${id}: and leaves the touch controls on`, (await touch()) === fingers);
    }
    await page.evaluate(() => appBack());
    check(`${id}: and the next one leaves it`, await until(page, 'shelf') && !(await page.locator('#stage iframe').count()));
  }
  await page.context().close();
}
await browser.close();
server.close();
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);
