// bun lobby/edit.test.mjs, after `bun build.mjs --lobby --edit`: the edit version of the hall, by mouse, keyboard and touch.
// `quick`, `drag`, `add`, `walls`, `turn` or `touch` runs one part, so that several can run side by side. SHOTS=folder also takes pictures.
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

/** How many plants and the like there are to begin with. */
const PLANTS = await (async () => { const p = await import('./src/hall/plan.ts'); return p.DECOR.length; })();
const DESK = { viewport: { width: 1200, height: 720 } };
/** Loads a layout. */
const load = (page, o) => page.evaluate((t) => { document.getElementById('editCopy').click(); document.querySelector('#editText textarea').value = t; document.getElementById('editLoad').click(); }, JSON.stringify(o));
/** Whether one can walk there from the door. */
const walks = (page, id) => page.evaluate((i) => { const h = window.__hall; h.stand('exit'); h.go(...h.where(i), i); for (let n = 0; n < 2500; n++) if (h.walk(0.02, 0, 0) === i) return true; return false; }, id);
const parts = { quick: async () => {
  const page = await open({ viewport: { width: 700, height: 460 } });
  const calm = () => page.waitForFunction(() => !window.__hall.stale.size);
  await page.evaluate(() => { const h = window.__hall, swap = h.tiles[0].atlas.constructor.prototype.swap; window.laid = 0; for (const t of h.tiles) t.atlas.swap = function (...a) { window.laid++; return swap.apply(this, a); }; });
  const laid = async (does) => { await page.evaluate(() => { window.laid = 0; }); await does(); await page.waitForTimeout(80); await calm(); return page.evaluate(() => window.laid); };
  /** How many pixels of the floor are another colour than if all of it is painted anew. */
  const off = () => page.evaluate(() => {
    const h = window.__hall, read = () => h.tiles.map((t) => { const c = t.atlas.canvas; return c.getContext('2d').getImageData(0, 0, c.width, c.height).data; }), old = read(); h.lay(); const now = read(); let n = 0;
    old.forEach((a, i) => { for (let k = 0; k < a.length; k += 4) if (Math.abs(a[k] - now[i][k]) + Math.abs(a[k + 1] - now[i][k + 1]) > 24) n++; }); return n;
  });
  const all = await page.evaluate(() => window.__hall.tiles.length);
  await page.click('#editPlus');
  let n = await laid(() => page.locator('#editAdd').getByText('仙人掌').click()); check('only the floor around something new is painted', n > 0 && n <= 4, n); 
  n = await laid(() => page.keyboard.press('r')); check('and around what is turned', n > 0 && n <= 4, n);
  n = await laid(() => page.keyboard.press('Delete')); check('and where something was', n > 0 && n <= 4, n);
  await laid(() => load(page, { move: { gifts: [40, 58], poker: [30, 4.5] } })); check('the floor is as if all of it were painted anew', (await off()) < 40, await off());
  await laid(() => load(page, { gone: ['sofa2'], move: { tide: [30, 45, 1] }, pillars: [[30, 30]] })); n = await off(); check('also after much has changed', n < 40, n);
  n = await laid(async () => { await page.mouse.move(350, 250); await page.mouse.wheel(0, -200); await page.waitForTimeout(300); }); check('and nothing for another view', !n && all > 4, n);
  const at = () => page.evaluate(() => window.__hall.floor(350, 250, 0)), was = await at(); for (let i = 0; i < 4; i++) await page.mouse.wheel(0, -80); await page.waitForTimeout(500); const is = await at();
  check('what is under the mouse stays there while one zooms', near(was[0], is[0], 0.2) && near(was[1], is[1], 0.2), `${was} ${is}`);
  await page.context().close();
}, drag: async () => {
  const page = await open(DESK);
  check('the layouts of the first version still work', await page.evaluate(() => { localStorage['hall-layout'] = '{"plants":[[30,60,1.5]]}'; return true; })); await page.reload(); await page.waitForFunction(() => window.__hall?.free, null, { timeout: 40000 }); await page.waitForTimeout(600);
  await page.click('#editPlus'); await page.locator('#editAdd').getByText('仙人掌').click(); { const k = await kept(page); check('and are written the new way', !k.plants && k.decor?.length === 2 && k.decor[0][0] === 'palm', JSON.stringify(k)); } await page.click('#editReset');
  await shot(page, 'all');
  check('nothing is wrong with the hall as it is', !(await warned(page)), await warned(page));
  const [x, z] = await where(page, 'gifts'), mid = z - 3.5;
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
  check('what overlaps is said', /礼品服装店.*叠在一起|叠在一起/.test(await warned(page)), await warned(page)); await shot(page, 'bad');
  await page.click('#editUndo'); check('and no longer when it is undone', !(await warned(page)));
  // From a gallery down into the hall.
  const [px, pz] = await where(page, 'brawl');
  await drag(page, await spot(page, px, pz - 2), await spot(page, 62.5, 58)); l = await kept(page);
  check('from a gallery down into the hall', near(l.move?.brawl?.[1], 58, 1.5) && near(l.move.brawl[0], 62.5, 1.5), JSON.stringify(l.move)); await page.click('#editUndo');
  // Plants.
  await page.click('#editPlus'); await page.locator('#editAdd').getByText('棕榈盆栽').click(); l = await kept(page); const n = l.decor.length;
  check('a plant is added', n === PLANTS + 1 && await page.locator('#editCard b').innerText() === '棕榈盆栽', `${n}`);
  const [, ax, az] = l.decor[n - 1];
  await drag(page, await spot(page, ax, az, 1), await spot(page, ax + 5, az + 4, 1)); l = await kept(page);
  check('and dragged', near(l.decor[n - 1][1], ax + 5) && near(l.decor[n - 1][2], az + 4), JSON.stringify(l.decor[n - 1]));
  await page.getByText('大一点').click(); check('and grows', (await kept(page)).decor[n - 1][4] === 1.7);
  await page.keyboard.press('Delete'); check('and goes', (await kept(page)).decor.length === PLANTS);
  // Panning, zooming.
  const cam = () => page.evaluate(() => window.__hall.free), c0 = await cam();
  const bare = await spot(page, 62.5, 60); await page.mouse.move(...bare); await page.mouse.wheel(0, -400); await page.waitForTimeout(200); const c1 = await cam(); check('the wheel zooms', c1.d < c0.d * 0.95);
  for (let i = 0; i < 7; i++) await page.mouse.wheel(0, -400); await page.waitForTimeout(200); await shot(page, 'near');
  const free = await spot(page, 62.5, 60); if (free[0] > 0 && free[0] < 1200 && free[1] > 80 && free[1] < 580) { const c = await cam(); await drag(page, free, [free[0] + 150, free[1]]); const d = await cam(); check('empty floor drags the picture', d.x < c.x - 1 && !(await page.evaluate(() => document.querySelector('#editCard div'))), JSON.stringify([c, d])); } else check('the free floor is in the picture', false, String(free));
  await page.click('#editAll');
  await page.waitForTimeout(200);
  // Handing it over and taking it back.
  await drag(page, await spot(page, x, mid), await spot(page, x, mid + 6));
  await page.click('#editCopy'); const text = await page.locator('#editText textarea').inputValue();
  check('the layout is text that says what has moved', /礼品服装店（gifts）：.* → /.test(text) && text.includes('"gifts":['), text); await shot(page, 'text');
  await page.click('#editShut'); await page.click('#editReset'); check('all as it was', !(await kept(page)).move);
  await page.click('#editCopy'); await page.locator('#editText textarea').fill('nothing'); await page.click('#editLoad'); check('what is no layout is refused', (await page.locator('#editText p').innerText()).includes('没有找到'));
  await page.locator('#editText textarea').fill(text); await page.click('#editLoad'); check('and text is a layout again', near((await kept(page)).move?.gifts?.[1], mid + 6));
  // Walking about in it, and it is still there after loading the page again.
  await page.click('#editWalk'); await page.waitForTimeout(400); await shot(page, 'walk');
  check('one walks about in it', await page.evaluate(() => { const h = window.__hall; if (h.free) return false; h.go(...h.where('gifts'), 'gifts'); for (let i = 0; i < 1500; i++) if (h.walk(0.02, 0, 0) === 'gifts') return true; return false; }) && await page.locator('#hud').isVisible() && !(await page.locator('#editUndo').isVisible()));
  await page.click('#editWalk'); await page.waitForTimeout(200); check('and goes on', await page.evaluate(() => !!window.__hall.free) && await page.locator('#editUndo').isVisible());
  await page.reload(); await page.waitForFunction(() => window.__hall?.free, null, { timeout: 40000 }); check('it is still there after loading the page again', near((await where(page, 'gifts'))[1], z + 6));
}, add: async () => { // More of everything, turned and copied.
  const page = await open(DESK);
  const add = async (name) => { await page.click('#editPlus'); await page.locator('#editAdd').getByText(name, { exact: true }).click(); await page.waitForTimeout(120); };
  const names = await page.locator('#editAdd button').allTextContents(); for (const name of names) await add(name);
  let l = await kept(page);
  check('everything in the menu can be added, where there is room', names.length === 19 && l.more.length === 3 && l.decor.length === PLANTS + 15 && !(await warned(page)), `${names.length} ${JSON.stringify(l.more)} ${l.decor.length} ${await warned(page)}`);
  await shot(page, 'added');
  // Every place turned all the way round: it goes with what one can bump into, and one can still get there.
  const [x, z] = await where(page, 'bank');
  await page.mouse.click(...await spot(page, x, z - 2)); check('the desk is taken hold of', await page.locator('#editCard b').innerText() === '服务台');
  await page.keyboard.press('r'); check('R turns it', (await kept(page)).move.bank[2] === 1); await page.waitForTimeout(100);
  const at = await where(page, 'bank'); check('and one stands at its new front', near(at[0], x + 2.5, 0.1) && near(at[1], z - 2.5, 0.1), String(at));
  await page.click('#editTurn'); await page.click('#editTurn'); await page.click('#editTurn'); check('four turns are none', !(await kept(page)).move.bank[2]);
  // The bar is turned to begin with.
  const [bx, bz] = await where(page, 'bar'); await page.mouse.click(...await spot(page, bx - 1, bz)); const ways = [];
  for (let i = 0; i < 4; i++) { await page.keyboard.press('r'); ways.push((await kept(page)).move.bar[2] ?? 0); } check('and so does the bar, from the way it looks', ways.join() === '2,3,0,1', ways.join());
  const all = await page.evaluate(() => { const l = JSON.parse(localStorage['hall-layout']); return l.more.length; }); check('nothing else has changed', all === 3);
  await page.click('#editCopy'); const base = JSON.parse((await page.locator('#editText textarea').inputValue()).split('\n').pop());
  await page.click('#editShut');
  // Copy and paste, with keys and with buttons.
  const [gx, gz] = await where(page, 'hoops'); await page.mouse.click(...await spot(page, gx, gz - 1)); await page.keyboard.press('Control+c');
  await page.mouse.move(...await spot(page, 42, 66)); await page.keyboard.press('Control+v'); await page.waitForTimeout(150); l = await kept(page);
  check('a game is copied to where the mouse is', l.more.length === 4 && l.more[3][0] === 'hoops', JSON.stringify(l.more)); check('and one can walk there', await walks(page, 'hoops~3'));
  await page.evaluate(() => { window.__hall.stand('exit'); });
  await page.click('#editTwice'); await page.click('#editTake1'); await page.click('#editPaste'); check('and with the buttons', (await kept(page)).more.length === 6);
  await page.keyboard.press('Delete'); check('a copy can go', (await kept(page)).more.length === 5);
  const [wx, wz] = await where(page, 'poker'); await page.mouse.click(...await spot(page, wx, wz - 2)); check('the only one cannot', await page.locator('#editDrop').count() === 0);
  await load(page, {}); await page.waitForTimeout(200); await load(page, base); check('a layout with everything in it is taken back', (await kept(page)).more.length === 3 && (await kept(page)).decor.length === PLANTS + 15);
}, walls: async () => { // A larger house.
  const page = await open(DESK);
  const made = () => page.evaluate(() => { const h = window.__hall; window.__old = h; }), anew = () => page.waitForFunction(() => window.__hall && window.__hall !== window.__old && window.__hall.free, null, { timeout: 30000 }).then(() => page.waitForTimeout(500));
  // Seen from the middle of a wall, as high as its foot is.
  const wall = async (from, to, up = 5.2) => { await made(); const at = (p) => page.evaluate(([[a, b], c]) => window.__hall.stage.spot(a, c, b), [p, up]); await drag(page, await at(from), await at(to)); await anew(); await page.click('#editAll'); await page.waitForTimeout(200); };
  const poker = await where(page, 'poker'), climb = await where(page, 'climb');
  await wall([124, 44.5], [128, 44.5]); let h = (await kept(page)).house; check('the right wall is dragged, and the hall stays the same on both sides', near(h?.w, 133, 1.5), JSON.stringify(h)); await shot(page, 'wide');
  const by = (h.w - 125) / 2; check('what is on the floor stays where it was, and the galleries go with the wall', near((await where(page, 'poker'))[0], poker[0] + by, 0.1) && near((await where(page, 'climb'))[0], climb[0], 0.1), `${by} ${await where(page, 'poker')} ${await where(page, 'climb')}`);
  await wall([h.w / 2, h.d - 0.6], [h.w / 2, h.d + 4.4], 0); const d = h.d; h = (await kept(page)).house; check('the wall with the door is dragged', near(h.d, d + 5, 1.5), JSON.stringify(h)); check('nothing is wrong afterwards', !(await warned(page)), await warned(page));
  await wall([h.w / 2, 1.5], [h.w / 2, -2.5]); const d2 = h.d; h = (await kept(page)).house; check('the far wall is dragged', near(h.d, d2 + 4, 1.5), JSON.stringify(h)); await shot(page, 'large');
  const lost = []; for (const id of ['siege', 'poker', 'gifts', 'blockade', 'wheel']) if (!(await walks(page, id))) lost.push(id); check('one can walk everywhere in the larger house', !lost.length, lost.join());
  await page.click('#editWalk'); await page.waitForTimeout(500); await shot(page, 'walk2'); await page.click('#editWalk');
  await made(); await page.click('#editReset'); await anew(); check('and it is as it was', !(await kept(page)).house && near((await where(page, 'poker'))[0], poker[0], 0.1));
}, turn: async () => { // All that has a front looks another way.
  const page = await open(DESK);
  for (const turn of [1, 2, 3]) {
    const ids = ['siege', 'escape', 'tide', 'combo', 'closeall', 'run', 'climb', 'history', 'patch', 'fighter', 'brawl', 'bubbles', 'legion', 'unpack', 'busyline', 'hoops', 'football', 'plug', 'blockade', 'pinball', 'pairs', 'cache', 'xiangqi', 'chess', 'gomoku', 'mahjong', 'hearts', 'maximize', 'partners', 'poker', 'wheel', 'pool', 'patience', 'blackjack', 'admin', 'sofa', 'sofa2', 'bank', 'scores', 'mirror', 'free0'];
    const move = await page.evaluate((all) => { const h = window.__hall; return Object.fromEntries(all.filter((i) => i !== 'free0').map((i) => [i, h.where(i)])); }, ids), out = {};
    for (const [i, [a, b]] of Object.entries(move)) out[i] = [a, b - 2.7, turn];
    out.free0 = [16.6, 68, turn]; await load(page, { move: out }); await page.waitForTimeout(300); await shot(page, `turn${turn}`);
    const bad = await page.evaluate((all) => all.filter((i) => { const h = window.__hall, [a, b] = h.where(i); h.stand(i); h.walk(0.02, 0, 0); return Math.hypot(h.me.x - a, h.me.z - b) > 0.9; }), ids.slice(0, -1)); check(`turned by ${turn}: one stands in front of everything`, !bad.length, bad.join());
    await load(page, {}); await page.waitForTimeout(200);
  }
}, touch: async () => {
  const page = await open(devices['iPhone 13']), touch = await page.context().newCDPSession(page);
  const send = (type, ...at) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: at.map(([x, y], id) => ({ x, y, id })) });
  await shot(page, 'phone');
  const [x, z] = await where(page, 'bank'), a = await spot(page, x, z - 2), b = await spot(page, x, z + 4);
  await send('touchStart', a); for (let i = 1; i <= 6; i++) await send('touchMove', [a[0] + ((b[0] - a[0]) * i) / 6, a[1] + ((b[1] - a[1]) * i) / 6]); await send('touchEnd'); await page.waitForTimeout(300);
  check('touch: a finger drags a place', near((await kept(page)).move?.bank?.[1], z + 4, 1), JSON.stringify(await kept(page)));
  const d = await page.evaluate(() => window.__hall.free.d);
  await send('touchStart', [150, 400], [240, 400]); for (let i = 1; i <= 6; i++) await send('touchMove', [150 - i * 12, 400], [240 + i * 12, 400]); await send('touchEnd'); await page.waitForTimeout(300);
  check('touch: two fingers zoom', await page.evaluate(() => window.__hall.free.d) < d * 0.6);
  const wide = await page.evaluate(() => [...document.querySelectorAll('#editBar button, #editCard button')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.left < 0 || r.right > innerWidth || r.height < 40); }).map((e) => e.textContent)); check('touch: all buttons are there', !wide.length, wide.join());
} };
const only = process.argv.slice(2);
for (const [name, f] of Object.entries(parts)) if (!only.length || only.includes(name)) await f().catch((e) => check(`${name} goes through`, false, e.stack));
await browser.close(); server.close();
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(+!!fails);
