// bun app/test/home.mjs, after `bun build.mjs --app`: the app's pages in a browser of a phone's size. The list by touch,
// gamepad and keyboard, and for every game that it opens, starts, stops on a step back and leaves on the next.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { plug } from '../../test/gamepad.mjs';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const GAMES = JSON.parse(readFileSync('app/games.json', 'utf8'));
let fails = 0;
const check = (name, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || extra === '' ? '' : `  ${extra}`}`); };
const server = createServer((q, r) => {
  const p = q.url === '/' ? '/index.html' : q.url.split('?')[0];
  try { const b = readFileSync(`app/www${p}`); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }).end(b); } catch { r.writeHead(404).end(); }
}).listen(8099);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
async function open(device, locale) {
  const page = await (await browser.newContext({ ...devices[device], locale })).newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => check(`${page.url()} has no errors`, false, e.message));
  await page.goto('http://localhost:8099/');
  await page.waitForSelector('.up');
  return page;
}

for (const [device, locale] of [['iPhone 13', 'zh-CN'], ['iPhone SE', 'de-DE'], ['iPhone 13', 'fr-FR'], ['iPhone SE', 'pt-BR'], ['iPhone 13 landscape', 'en-US']]) {
  const page = await open(device, locale);
  const out = await page.evaluate(() => [...document.querySelectorAll('main a')].filter((a) => { const r = a.getBoundingClientRect(); return !a.textContent || [...a.querySelectorAll('b,span')].some((e) => { const q = e.getBoundingClientRect(); return e.scrollWidth > e.clientWidth + 1 || q.bottom > r.bottom || q.right > r.right; }); }).map((a) => a.id));
  check(`${locale}: all the words fit`, !out.length, out.join());
  await page.context().close();
}

{
  const page = await open('iPhone 13', 'en-US');
  const at = () => page.evaluate(() => document.activeElement.id);
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
  check('keyboard: Tab goes down the list', (await at()) === 'escape', await at());
  await page.keyboard.press('Enter');
  await page.waitForURL('**/escape.html');
  await page.context().close();
}
{
  const page = await (await browser.newContext({ ...devices['iPhone 13 landscape'], locale: 'en-US' })).newPage();
  const pad = await plug(page, 'xbox');
  await page.goto('http://localhost:8099/');
  await page.waitForSelector('.up');
  const at = () => page.evaluate(() => document.activeElement.id);
  await pad.press('down');
  check('gamepad: the first press shows where one is', (await at()) === 'tide', await at());
  for (const b of ['right', 'down', 'down', 'down', 'down']) await pad.press(b);
  const r = await page.evaluate(() => { const q = document.activeElement.getBoundingClientRect(); return { id: document.activeElement.id, seen: q.top >= 0 && q.bottom <= document.querySelector('footer').getBoundingClientRect().top + 1 }; });
  check('gamepad: the cross goes through the list, which follows', r.id === GAMES[9].id && r.seen, JSON.stringify(r));
  // The page is left while the button is still down.
  await pad.press('south').catch(() => {});
  await page.waitForURL(`**/${GAMES[9].id}.html`).catch(() => {});
  check('gamepad: a button opens the game', page.url().endsWith(`${GAMES[9].id}.html`), page.url());
  await page.context().close();
}
{
  // What Android's browser says of nearly every gamepad.
  const page = await (await browser.newContext({ ...devices['Pixel 7'], locale: 'en-US' })).newPage();
  const pad = await plug(page, 'xbox');
  await page.addInitScript(() => { gamepad.id = 'Handheld Controller (Vendor: 7777 Product: 0001)'; gamepad.mapping = ''; });
  await page.goto('http://localhost:8099/');
  await page.waitForSelector('.up');
  await pad.press('down');
  check('a gamepad Android does not know works in the list', (await page.evaluate(() => document.activeElement.id)) === 'tide');
  await page.goto('http://localhost:8099/tide.html');
  const inside = () => page.frames().find((f) => f.url().includes('field.html'));
  await page.waitForFunction(() => document.querySelector('iframe').contentWindow.__browsiege?.debug().tide?.phase === 'pick');
  check('and in the frame of Popup Tide', await inside().evaluate(() => navigator.getGamepads()[0].mapping === 'standard'));
  // And what the app itself tells of a press that is already over.
  const told = await inside().evaluate(() => {
    const p = (v) => [{ index: 7, id: 'Handheld Controller', axes: [0, 0, 0, 0], buttons: [v, ...Array(16).fill(0)] }], see = () => navigator.getGamepads().map((q) => `${q.index} ${q.buttons[0].pressed}`).join();
    top.nativePads.set(p(1)); top.nativePads.set(p(0));
    return [see(), see()].join('; ');
  });
  check('a quick press the app tells of is seen once, in the frame too', told === '7 true; 7 false', told);
  await page.context().close();
}

const page = await open('iPhone 13', 'zh-CN'), upright = devices['iPhone 13'].viewport, wide = devices['iPhone 13 landscape'].viewport;
for (const { id, way } of GAMES) {
  await page.locator(`#${id}`).scrollIntoViewIfNeeded();
  await page.tap(`#${id}`);
  await page.waitForURL(`**/${id}.html`);
  await page.setViewportSize(way === 'landscape' ? wide : upright);
  if (id === 'tide') await page.waitForFunction(() => document.querySelector('iframe').contentWindow.__browsiege?.debug().tide?.phase === 'pick');
  else {
    // The patiences ask first which one.
    if (id === 'patience') { await page.waitForSelector('#games button'); await page.tap('#games button'); }
    const start = 'button#start:enabled,#start [data-look],[data-level]';
    await page.waitForFunction((s) => document.querySelector(s)?.getClientRects().length, start);
    await page.waitForTimeout(500);
    await page.evaluate((s) => document.querySelector(s).click(), start);
    await page.waitForTimeout(id === 'busyline' ? 1500 : 600);
    await page.evaluate((b) => b && document.getElementById(b).click(), { siege: 'go', escape: 'leave', busyline: 'enter' }[id]);
    await page.waitForTimeout(800);
    const stopped = () => page.evaluate(() => [document.getElementById('paused'), document.querySelector('section#pause')].some((e) => e && !e.hidden && e.getClientRects().length));
    check(`${id} runs`, await page.evaluate((i) => (i === 'partners' ? !document.getElementById('game').hidden : ['playing', 'on'].some((c) => document.body.classList.contains(c))), id) && !(await stopped()));
    const touch = () => page.evaluate(() => document.body.classList.contains('touch')), fingers = await touch();
    await page.evaluate(() => appBack());
    await page.waitForTimeout(400);
    check(`${id}: a step back stops it first`, id === 'partners' ? await page.locator('[role=status][style*=fixed]').count() === 1 : await stopped());
    check(`${id}: and leaves the touch controls on`, (await touch()) === fingers);
  }
  await page.evaluate(() => appBack());
  await page.waitForSelector('.up');
  await page.setViewportSize(upright);
  await page.waitForTimeout(100);
  check(`${id}: the list shows it again`, await page.evaluate((i) => { const r = document.getElementById(i).getBoundingClientRect(); return r.top >= -1 && r.bottom <= document.querySelector('footer').getBoundingClientRect().top + 1; }, id));
}
await browser.close();
server.close();
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);
