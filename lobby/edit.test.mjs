// bun lobby/edit.test.mjs, after `bun build.mjs --lobby --edit`: the edit version of the hall, by mouse, keyboard and touch.
// SHOTS=folder also takes pictures.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { extname } from 'node:path';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg' };
let fails = 0;
const check = (name, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || extra === '' ? '' : `  ${extra}`}`); };
const server = createServer((q, r) => { try { const b = readFileSync(`dist/lobby-edit${q.url === '/' ? '/index.html' : q.url.split('?')[0]}`); r.writeHead(200, { 'content-type': TYPES[extname(q.url)] || 'text/html' }).end(b); } catch { r.writeHead(404).end(); } }).listen(0);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
async function open(device) {
  const page = await (await browser.newContext({ ...device, locale: 'zh-CN' })).newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => check('no errors', false, e.stack));
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => window.__hall?.free && document.querySelector('#editCard b'), null, { timeout: 40000 });
  await page.waitForTimeout(700);
  return page;
}
const shot = (page, name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/edit-${name}.png` });
const kept = (page) => page.evaluate(() => JSON.parse(localStorage['hall-layout'] ?? '{}'));
const where = (page, id) => page.evaluate((i) => window.__hall.where(i), id);
/** Where something of a height is in the window. */
const spot = (page, x, z, up = 0) => page.evaluate(([a, b, c]) => window.__hall.spot(a, b, c), [x, z, up]);
async function drag(page, from, to, steps = 6) { await page.mouse.move(...from); await page.mouse.down(); await page.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, { steps }); await page.mouse.move(...to, { steps }); await page.mouse.up(); await page.waitForTimeout(250); }
const near = (a, b, most = 0.6) => Math.abs(a - b) <= most;
const warned = (page) => page.evaluate(() => { const w = document.getElementById('editWarn'); return w.hidden ? '' : w.innerText; });

await Promise.all([async () => {
  const page = await open({ viewport: { width: 1440, height: 860 } });
  await shot(page, 'all');
  check('nothing is wrong with the hall as it is', !(await warned(page)), await warned(page));
  const [x, z] = await where(page, 'gifts'), mid = z - 2;
  await drag(page, await spot(page, x, mid), await spot(page, x, mid + 6));
  let l = await kept(page);
  check('mouse: a place is dragged', near(l.move?.gifts?.[1], mid + 6) && near(l.move.gifts[0], x), JSON.stringify(l));
  check('and one is sent to where it is now', near((await where(page, 'gifts'))[1], z + 6));
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
  check('keyboard: the arrows nudge it', near((await kept(page)).move.gifts[0], l.move.gifts[0] + 1, 0.01));
  await page.keyboard.press('Control+z'); check('two nudges in a row are undone at once', near((await kept(page)).move.gifts[0], l.move.gifts[0], 0.01));
  await page.keyboard.press('Control+z'); check('and then the drag', !(await kept(page)).move?.gifts, JSON.stringify(await kept(page)));
  await page.keyboard.press('Control+Shift+z'); check('and done again', near((await kept(page)).move?.gifts?.[1], mid + 6));
  await page.click('#editUndo');
  // On top of the sofa.
  const [sx, sz] = await where(page, 'sofa2');
  await drag(page, await spot(page, x, mid), await spot(page, sx, sz - 2.7));
  check('what overlaps is said', /礼品店.*叠在一起|叠在一起/.test(await warned(page)), await warned(page)); await shot(page, 'bad');
  await page.click('#editUndo'); check('and no longer when it is undone', !(await warned(page)));
  // From the terrace down into the hall.
  const [px, pz] = await where(page, 'poker');
  await drag(page, await spot(page, px, pz - 2), await spot(page, 30, 46)); l = await kept(page);
  check('from the terrace down into the hall', l.move?.poker && l.move.poker[1] > 40, JSON.stringify(l.move)); await page.click('#editUndo');
  // Plants.
  await page.click('#editPlant'); l = await kept(page); const n = l.plants.length;
  check('a plant is added', n === 15 && await page.locator('#editCard b').innerText() === '盆栽', `${n}`);
  const [ax, az] = l.plants[n - 1];
  await drag(page, await spot(page, ax, az, 1), await spot(page, ax + 5, az + 4, 1)); l = await kept(page);
  check('and dragged', near(l.plants[n - 1][0], ax + 5) && near(l.plants[n - 1][1], az + 4), JSON.stringify(l.plants[n - 1]));
  await page.getByText('大一点').click(); check('and grows', (await kept(page)).plants[n - 1][2] === 1.7);
  await page.keyboard.press('Delete'); check('and goes', (await kept(page)).plants.length === 14);
  // Panning, zooming.
  const cam = () => page.evaluate(() => window.__hall.free), c0 = await cam();
  await page.mouse.move(700, 450); await page.mouse.wheel(0, -400); await page.waitForTimeout(200); const c1 = await cam(); check('the wheel zooms', c1.d < c0.d * 0.95);
  for (let i = 0; i < 7; i++) await page.mouse.wheel(0, -400); await page.waitForTimeout(200); await shot(page, 'near');
  const free = await spot(page, 42, 48); if (free[0] > 0 && free[0] < 1440 && free[1] > 80 && free[1] < 700) { const c = await cam(); await drag(page, free, [free[0] + 150, free[1]]); const d = await cam(); check('empty floor drags the picture', d.x < c.x - 1 && !(await page.evaluate(() => document.querySelector('#editCard div'))), JSON.stringify([c, d])); } else check('the free floor is in the picture', false, String(free));
  await page.click('#editAll');
  await page.waitForTimeout(200);
  // Handing it over and taking it back.
  await drag(page, await spot(page, x, mid), await spot(page, x, mid + 6));
  await page.click('#editCopy'); const text = await page.locator('#editText textarea').inputValue();
  check('the layout is text that says what has moved', /礼品店（gifts）：.* → /.test(text) && text.includes('"gifts":['), text); await shot(page, 'text');
  await page.click('#editShut'); await page.click('#editReset'); check('all as it was', !(await kept(page)).move);
  await page.click('#editCopy'); await page.locator('#editText textarea').fill('nothing'); await page.click('#editLoad'); check('what is no layout is refused', (await page.locator('#editText p').innerText()).includes('没有找到'));
  await page.locator('#editText textarea').fill(text); await page.click('#editLoad'); check('and text is a layout again', near((await kept(page)).move?.gifts?.[1], mid + 6));
  // Walking about in it, and it is still there after loading the page again.
  await page.click('#editWalk'); await page.waitForTimeout(400); await shot(page, 'walk');
  check('one walks about in it', await page.evaluate(() => { const h = window.__hall; if (h.free) return false; h.go(...h.where('gifts'), 'gifts'); for (let i = 0; i < 1500; i++) if (h.walk(0.02, 0, 0) === 'gifts') return true; return false; }) && await page.locator('#hud').isVisible() && !(await page.locator('#editUndo').isVisible()));
  await page.click('#editWalk'); await page.waitForTimeout(200); check('and goes on', await page.evaluate(() => !!window.__hall.free) && await page.locator('#editUndo').isVisible());
  await page.reload(); await page.waitForFunction(() => window.__hall?.free, null, { timeout: 40000 }); check('it is still there after loading the page again', near((await where(page, 'gifts'))[1], z + 6));
}, async () => {
  const page = await open(devices['iPhone 13']), touch = await page.context().newCDPSession(page);
  const send = (type, ...at) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: at.map(([x, y], id) => ({ x, y, id })) });
  await shot(page, 'phone');
  const [x, z] = await where(page, 'bar'), a = await spot(page, x, z - 2), b = await spot(page, x, z + 4);
  await send('touchStart', a); for (let i = 1; i <= 6; i++) await send('touchMove', [a[0] + ((b[0] - a[0]) * i) / 6, a[1] + ((b[1] - a[1]) * i) / 6]); await send('touchEnd'); await page.waitForTimeout(300);
  check('touch: a finger drags a place', near((await kept(page)).move?.bar?.[1], z + 4, 1), JSON.stringify(await kept(page)));
  const d = await page.evaluate(() => window.__hall.free.d);
  await send('touchStart', [150, 400], [240, 400]); for (let i = 1; i <= 6; i++) await send('touchMove', [150 - i * 12, 400], [240 + i * 12, 400]); await send('touchEnd'); await page.waitForTimeout(300);
  check('touch: two fingers zoom', await page.evaluate(() => window.__hall.free.d) < d * 0.6);
  const wide = await page.evaluate(() => [...document.querySelectorAll('#editBar button, #editCard button')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.left < 0 || r.right > innerWidth || r.height < 40); }).map((e) => e.textContent)); check('touch: all buttons are there', !wide.length, wide.join());
}].map((f) => f().catch((e) => check('it goes through', false, e.stack))));
await browser.close(); server.close();
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(+!!fails);
