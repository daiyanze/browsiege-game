// bun lobby/maker.test.mjs, after `bun build.mjs --lobby --edit`: arranging one's own hall, by mouse, keyboard, touch and gamepad.
// `quick`, `drag`, `add`, `walls`, `turn`, `keys`, `pad`, `touch`, `saves`, `seeds`, `fits` or `room` runs one part, so that several can
// run side by side. SHOTS=folder also takes pictures. Seeds alone, without a page: seed.test.mjs.
import { chromium, devices } from '../shared/tools/browser.mjs';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { plug } from '../test/gamepad.mjs';
import { DECOR, PILLARS, arrange } from './src/hall/plan.ts';
import { readSeed, seedOf } from './src/hall/seed.ts';
import OWN from './src/hall/layout.json';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg' };
let fails = 0;
const check = (name, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || extra === '' ? '' : `  ${extra}`}`); };
const server = createServer((q, r) => { try { const b = readFileSync(`dist/lobby-edit${q.url === '/' ? '/index.html' : q.url.split('?')[0]}`); r.writeHead(200, { 'content-type': TYPES[extname(q.url)] || 'text/html' }).end(b); } catch { r.writeHead(404).end(); } }).listen(0);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const near = (a, b, most = 0.6) => Math.abs(a - b) <= most;
/** The seed of a layout, and what is in a seed. */
const seed = (l = OWN) => { arrange(l); return seedOf(); };
const inside = (s) => { const g = readSeed(s); return typeof g === 'string' ? null : g.layout; };
arrange(OWN); const PLANTS = DECOR.length, COLUMNS = PILLARS.length, USUAL = inside(seed());
const DESK = { viewport: { width: 1200, height: 720 } };

/** Opens the lobby and goes to arrange the hall. `first` is what is in the first slot. */
async function open(device, { locale = 'zh-CN', first, before = async () => {}, go = true } = {}) {
  const page = await (await browser.newContext({ ...device, locale })).newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => check('no errors', false, e.stack));
  const more = await before(page);
  if (first) await page.addInitScript((s) => { localStorage.halls ??= JSON.stringify({ slots: [{ name: 'Test', seed: s }], mine: '', of: -1, at: 0 }); }, first);
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => !!window.__hall, null, { timeout: 40000 });
  if (go) { await page.click('#arrange'); await there(page); }
  return Object.assign(page, { more });
}
const there = async (page) => { await page.waitForFunction(() => window.__hall?.free && !document.getElementById('make').hidden, null, { timeout: 40000 }); await page.waitForTimeout(350); };
const shot = (page, name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/maker-${name}.png` });
const halls = (page) => page.evaluate(() => JSON.parse(localStorage.halls ?? '{}'));
/** The layout that is kept in a slot. */
const kept = async (page, slot = 0) => { const s = (await halls(page)).slots?.[slot]; return s ? inside(s.seed) : USUAL; };
const where = (page, id) => page.evaluate((i) => window.__hall.where(i), id);
/** Where something of a height is in the window. */
const spot = (page, x, z, up = 0) => page.evaluate(([a, b, c]) => window.__hall.spot(a, b, c), [x, z, up]);
const held = (page) => page.evaluate(() => window.__maker.box()?.id ?? '');
const cam = (page) => page.evaluate(() => window.__hall.free);
async function drag(page, from, to, steps = 6) { await page.mouse.move(...from); await page.mouse.down(); await page.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, { steps }); await page.mouse.move(...to, { steps }); await page.mouse.up(); await page.waitForTimeout(250); }
const warned = (page) => page.evaluate(() => (document.getElementById('makeSaid').hidden ? '' : document.getElementById('makeSaid').innerText));
const tab = (page, n) => page.evaluate((i) => document.getElementById('makeTabs').children[i].click(), n);
/** Puts one more of it there, whichever page of the tray it is on. */
const add = async (page, id) => { await page.evaluate((i) => document.querySelector(`[data-make="${i}"]`).click(), id); await page.waitForTimeout(150); };
const does = (page, what) => page.evaluate((w) => [...document.querySelectorAll(`[data-makes=${w}]`)].at(-1).click(), what);
// It goes after three seconds, which can be over on GitHub before one has asked. What it said is still in it then.
const toast = (page) => page.evaluate((late) => { const t = document.getElementById('toast'); return t && (late || !t.hidden) ? t.textContent : ''; }, !!process.env.CI);
/** Whether one can walk there from the door. */
const walks = (page, id) => page.evaluate((i) => { const h = window.__hall; h.stand('exit'); h.go(...h.where(i), i); for (let n = 0; n < 2500; n++) if (h.walk(0.02, 0, 0) === i) return true; return false; }, id);
/** Takes another seed in, as somebody else would. */
const take = async (page, text) => { await does(page, 'seeds'); await page.evaluate(() => document.getElementById('keepTabs').children[2].click()); await page.fill('#seedIn', text); await page.waitForTimeout(150); };
const wear = async (page) => { await page.evaluate(() => { window.__old = window.__hall; }); await page.click('#seedWear'); await page.waitForFunction(() => window.__hall && window.__hall !== window.__old && window.__hall.free, null, { timeout: 30000 }); await page.waitForTimeout(500); };

const parts = { quick: async () => {
  const page = await open({ viewport: { width: 700, height: 500 } });
  const calm = () => page.waitForFunction(() => !window.__hall.stale.size);
  await page.evaluate(() => { const h = window.__hall, swap = h.tiles[0].atlas.constructor.prototype.swap; window.laid = 0; for (const t of h.tiles) t.atlas.swap = function (...a) { window.laid++; return swap.apply(this, a); }; });
  const laid = async (f) => { await page.evaluate(() => { window.laid = 0; }); await f(); await page.waitForTimeout(80); await calm(); return page.evaluate(() => window.laid); };
  /** How many pixels of the floor are another colour than if all of it is painted anew. */
  const off = () => page.evaluate(() => {
    const h = window.__hall, read = () => h.tiles.map((t) => { const c = t.atlas.canvas; return c.getContext('2d').getImageData(0, 0, c.width, c.height).data; }), old = read(); h.lay(); const now = read(); let n = 0;
    old.forEach((a, i) => { for (let k = 0; k < a.length; k += 4) if (Math.abs(a[k] - now[i][k]) + Math.abs(a[k + 1] - now[i][k + 1]) > 24) n++; }); return n;
  });
  const all = await page.evaluate(() => window.__hall.tiles.length);
  let n = await laid(() => add(page, 'cactus')); check('only the floor around something new is painted', n > 0 && n <= 4, n);
  n = await laid(() => page.keyboard.press('r')); check('and around what is turned', n > 0 && n <= 4, n);
  n = await laid(() => page.keyboard.press('Delete')); check('and where something was', n > 0 && n <= 4, n);
  n = await off(); check('the floor is as if all of it were painted anew', n < 40, n);
  n = await laid(async () => { await page.mouse.move(350, 200); await page.mouse.wheel(0, -200); await page.waitForTimeout(300); }); check('nothing for another view', !n && all > 4, n);
  n = await laid(() => add(page, 'carpet1')); check('another carpet is another floor', n === all, `${n} of ${all}`); n = await off(); check('all of it', n < 40, n); await shot(page, 'carpet');
  n = await laid(() => add(page, 'light3')); check('another light is not', n === 0, n);
  const l = await kept(page); check('and both are kept', l.carpet === 1 && l.light === 3, JSON.stringify([l.carpet, l.light])); await shot(page, 'night');
  const at = () => page.evaluate(() => window.__hall.floor(350, 200, 0)), was = await at(); for (let i = 0; i < 4; i++) await page.mouse.wheel(0, -80); await page.waitForTimeout(500); const is = await at();
  check('what is under the mouse stays there while one zooms', near(was[0], is[0], 0.2) && near(was[1], is[1], 0.2), `${was} ${is}`);
  await page.context().close();
}, drag: async () => {
  const page = await open(DESK); await shot(page, 'all');
  check('nothing is wrong with the hall as it is', !(await warned(page)), await warned(page));
  check('and looking at it takes no slot', !(await halls(page)).slots?.[0]);
  const [x, z] = await where(page, 'gifts'), mid = z - 3.5;
  await drag(page, await spot(page, x, mid), await spot(page, x, mid + 6));
  let l = await kept(page);
  check('mouse: a place is dragged', near(l.move.gifts[1], mid + 6) && near(l.move.gifts[0], x), JSON.stringify(l.move.gifts));
  check('and one is sent to where it is now', near((await where(page, 'gifts'))[1], z + 6));
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
  check('keyboard: the arrows nudge it', near((await kept(page)).move.gifts[0], l.move.gifts[0] + 1, 0.01));
  await page.keyboard.press('Control+z'); check('two nudges in a row are undone at once', near((await kept(page)).move.gifts[0], l.move.gifts[0], 0.01));
  await page.keyboard.press('z'); check('and then the drag', near((await kept(page)).move.gifts[1], mid), JSON.stringify((await kept(page)).move.gifts));
  await page.keyboard.press('x'); check('and done again', near((await kept(page)).move.gifts[1], mid + 6));
  await does(page, 'undo');
  const [sx, sz] = await where(page, 'sofa2');
  await drag(page, await spot(page, x, mid), await spot(page, sx, sz - 2.7));
  check('what overlaps is said', /叠在一起/.test(await warned(page)), await warned(page)); await shot(page, 'bad');
  await does(page, 'undo'); check('and no longer when it is undone', !(await warned(page)));
  const [px, pz] = await where(page, 'brawl');
  await drag(page, await spot(page, px, pz - 2), await spot(page, 62.5, 58)); l = await kept(page);
  check('from a gallery down into the hall', near(l.move.brawl[1], 58, 1.5) && near(l.move.brawl[0], 62.5, 1.5), JSON.stringify(l.move.brawl)); await does(page, 'undo');
  // Plants.
  await add(page, 'palm'); l = await kept(page); let n = l.decor.length;
  check('a plant is added, and one has hold of it', n === PLANTS + 1 && (await held(page)) === `decor${n - 1}`, `${n} ${await held(page)}`);
  const [, ax, az] = l.decor[n - 1];
  await drag(page, await spot(page, ax, az, 1), await spot(page, ax + 5, az + 4, 1)); l = await kept(page);
  check('and dragged', near(l.decor[n - 1][1], ax + 5) && near(l.decor[n - 1][2], az + 4), JSON.stringify(l.decor[n - 1]));
  await page.click('[data-makes=bigger]'); check('and grows', (await kept(page)).decor[n - 1][4] === 1.7);
  await page.click('[data-makes=drop]'); check('and goes', (await kept(page)).decor.length === PLANTS);
  check('with nothing in hand there is nothing to do with it', !(await page.locator('#makeSide').isVisible()));
  // Panning, zooming.
  const c0 = await cam(page); await page.mouse.move(...await spot(page, 62.5, 60)); await page.mouse.wheel(0, -400); await page.waitForTimeout(300); const c1 = await cam(page); check('the wheel zooms', c1.d < c0.d * 0.95);
  for (let i = 0; i < 7; i++) await page.mouse.wheel(0, -400); await page.waitForTimeout(400); await shot(page, 'near');
  const free = await spot(page, 62.5, 60), c = await cam(page); await drag(page, free, [free[0] + 150, free[1]]); const d = await cam(page); check('empty floor drags the picture', d.x < c.x - 1 && !(await held(page)), JSON.stringify([c, d]));
  // Somebody cannot get to the desk.
  await page.context().close();
}, add: async () => { // More of everything, turned and copied.
  const page = await open(DESK);
  const ids = await page.evaluate(() => [...document.querySelectorAll('#makeTabs button')].filter((b) => !b.hidden).flatMap((b) => { b.click(); return [...document.querySelectorAll('[data-make]')].filter((t) => !t.hidden).map((t) => t.dataset.make); }).filter((i) => !/^(carpet|light)/.test(i))); for (const i of ids) await add(page, i);
  const pics = await page.evaluate(async () => { const i = new Image(); i.src = 'art/decor.webp'; await i.decode(); return [i.width, i.height]; }); check('everything in the tray has its picture', pics[0] === ids.length * 192 && pics[1] === 128, pics.join());
  const base = await kept(page);
  check('everything in the tray can be added, where there is room', ids.length === 19 && base.more.length === 3 && base.decor.length === PLANTS + 15 && base.pillars.length === COLUMNS + 1 && !(await warned(page)), `${ids.length} ${JSON.stringify(base.more)} ${base.decor.length} ${await warned(page)}`);
  await shot(page, 'added');
  const [x, z] = await where(page, 'bank');
  await page.mouse.click(...await spot(page, x, z - 2)); check('the desk is taken hold of', (await held(page)) === 'bank', await held(page));
  await page.keyboard.press('r'); check('R turns it', (await kept(page)).move.bank[2] === 1); await page.waitForTimeout(100);
  const at = await where(page, 'bank'); check('and one stands at its new front', near(at[0], x + 2.5, 0.1) && near(at[1], z - 2.5, 0.1), String(at));
  for (let i = 0; i < 3; i++) await page.click('#makeSide [data-makes=turn]'); check('four turns are none', !(await kept(page)).move.bank[2]);
  const [bx, bz] = await where(page, 'bar'); await page.mouse.click(...await spot(page, bx - 1, bz)); const ways = [];
  for (let i = 0; i < 4; i++) { await page.keyboard.press('r'); ways.push((await kept(page)).move.bar[2]); } check('and so does the bar, from the way it looks', ways.join() === '2,3,0,1', ways.join());
  check('nothing else has changed', (await kept(page)).more.length === 3);
  const [gx, gz] = await where(page, 'hoops'); await page.mouse.click(...await spot(page, gx, gz - 1)); await page.keyboard.press('Control+c');
  await page.mouse.move(...await spot(page, 42, 66)); await page.keyboard.press('Control+v'); await page.waitForTimeout(150); let l = await kept(page);
  check('a game is copied to where the mouse is', l.more.length === 4 && l.more.some((m) => m[0] === 'hoops'), JSON.stringify(l.more)); check('and one can walk there', await walks(page, 'hoops~3'));
  await page.evaluate(() => { window.__hall.stand('exit'); });
  await page.click('[data-makes=twice]'); check('another one with the button', (await kept(page)).more.length === 5);
  await page.keyboard.press('Delete'); check('a copy can go', (await kept(page)).more.length === 4);
  const [wx, wz] = await where(page, 'poker'); await page.mouse.click(...await spot(page, wx, wz - 2)); check('the only one cannot', (await held(page)) === 'poker' && !(await page.locator('[data-makes=drop]').isVisible())); await page.keyboard.press('Delete'); check('nor with the key', !!(await kept(page)).move.poker);
  await page.context().close();
  // As much as there may be.
  const many = await open(DESK, { first: seed({ decor: Array.from({ length: 300 }, (_, i) => ['rug', 20 + (i % 30) * 2.8, 48 + Math.floor(i / 30) * 2.5, 0, 0.5]), pillars: [] }) });
  await add(many, 'palm'); const told = await toast(many); check('there is an end to it, and one is told', (await kept(many)).decor.length === 300 && told.includes('300'), told); await shot(many, 'many'); await many.context().close();
}, walls: async () => { // A larger house.
  const page = await open(DESK);
  const made = () => page.evaluate(() => { window.__old = window.__hall; }), anew = () => page.waitForFunction(() => window.__hall && window.__hall !== window.__old && window.__hall.free, null, { timeout: 30000 }).then(() => page.waitForTimeout(500));
  // Seen from the middle of a wall, as high as its foot is.
  const wall = async (from, to, up = 1.3) => { await made(); const at = (p) => page.evaluate(([[a, b], c]) => window.__hall.stage.spot(a, c, b), [p, up]); await drag(page, await at(from), await at(to)); await anew(); };
  const poker = await where(page, 'poker'), tide = await where(page, 'tide');
  await wall([124, 44.5], [128, 44.5]); let h = (await kept(page)).house; check('the right wall is dragged, and the hall stays the same on both sides', near(h?.w, 133, 1.5), JSON.stringify(h)); await shot(page, 'wide');
  const by = (h.w - 125) / 2; check('what is on the floor stays where it was, and the galleries go with the wall', near((await where(page, 'poker'))[0], poker[0] + by, 0.1) && near((await where(page, 'tide'))[0], tide[0], 0.1), `${by} ${await where(page, 'poker')} ${await where(page, 'tide')}`);
  await wall([h.w / 2, h.d - 0.6], [h.w / 2, h.d + 4.4], 0); const d = h.d; h = (await kept(page)).house; check('the wall with the door is dragged', near(h.d, d + 5, 1.5), JSON.stringify(h)); check('nothing is wrong afterwards', !(await warned(page)), await warned(page));
  const lost = []; for (const id of ['siege', 'poker', 'gifts', 'blockade', 'wheel']) if (!(await walks(page, id))) lost.push(id); check('one can walk everywhere in the larger house', !lost.length, lost.join());
  await made(); await page.keyboard.press('z'); await anew(); await made(); await page.keyboard.press('z'); await anew(); check('and it is as it was', near((await kept(page)).house.w, 125, 0.01) && near((await where(page, 'poker'))[0], poker[0], 0.1));
  await page.context().close();
}, turn: async () => { // All that has a front looks another way.
  const page = await open(DESK);
  for (const turn of [1, 2, 3]) {
    const ids = ['siege', 'escape', 'tide', 'combo', 'closeall', 'run', 'climb', 'history', 'patch', 'fighter', 'brawl', 'bubbles', 'legion', 'unpack', 'busyline', 'hoops', 'football', 'plug', 'blockade', 'pinball', 'pairs', 'cache', 'xiangqi', 'chess', 'gomoku', 'mahjong', 'hearts', 'maximize', 'partners', 'poker', 'wheel', 'pool', 'patience', 'blackjack', 'admin', 'sofa', 'sofa2', 'bank', 'scores', 'mirror'];
    const at = await page.evaluate((all) => Object.fromEntries(all.map((i) => [i, window.__hall.where(i)])), ids), move = {};
    for (const [i, [a, b]] of Object.entries(at)) move[i] = [a, b - 2.7, turn];
    await take(page, seed({ move })); await wear(page); await shot(page, `turn${turn}`);
    const bad = await page.evaluate((all) => all.filter((i) => { const h = window.__hall, [a, b] = h.where(i); h.stand(i); h.walk(0.02, 0, 0); return Math.hypot(h.me.x - a, h.me.z - b) > 0.9; }), ids); check(`turned by ${turn}: one stands in front of everything`, !bad.length, bad.join());
    await take(page, seed()); await wear(page);
  }
  await page.context().close();
}, keys: async () => {
  const page = await open(DESK), key = (...all) => all.reduce((p, k) => p.then(() => page.keyboard.press(k)).then(() => page.waitForTimeout(60)), Promise.resolve());
  const c0 = await cam(page); await key('ArrowRight', 'ArrowRight'); await page.waitForFunction((x) => window.__hall.free.x > x + 2, c0.x, { timeout: 2000 }).catch(() => {}); check('the arrows look around while one holds nothing', (await cam(page)).x > c0.x + 2 || (await cam(page)).x === 125, JSON.stringify([c0, await cam(page)]));
  await key('Equal', 'Equal', 'Minus'); check('+ and - zoom', (await cam(page)).d < c0.d);
  await key('Tab'); const first = await held(page); await key('Tab'); check('Tab goes from one to the next', !!first && (await held(page)) !== first, first); await key('Shift+Tab'); check('and back', (await held(page)) === first);
  await key('Enter'); check('Enter puts it down', !(await held(page))); await key('Enter'); check('and takes hold of what is in the middle', (await held(page)) === first, `${first} ${await held(page)}`);
  await key('Escape'); check('Esc lets go first', !(await held(page)) && await page.locator('#make').isVisible());
  await key('e'); check('E turns to the next page of the tray, and one is in it', await page.evaluate(() => document.getElementById('makeTiles').contains(document.activeElement)) && await page.locator('#makeTabs [aria-pressed=true]').innerText() === '装饰');
  await key('ArrowRight', 'Enter'); let l = await kept(page); check('an arrow and Enter put it up', l.decor.length === PLANTS + 1 && l.decor.at(-1)[0] === 'lamp', JSON.stringify(l.decor.at(-1)));
  const [, x, z] = l.decor.at(-1); await key('ArrowLeft', 'w'); l = await kept(page); check('which moves with the arrows, and with WASD', near(l.decor.at(-1)[1], x - 0.5, 0.01) && near(l.decor.at(-1)[2], z - 0.5, 0.01));
  await key('BracketRight', 'BracketLeft', 'BracketLeft'); check('[ and ] make it smaller and larger', (await kept(page)).decor.at(-1)[4] === 0.8);
  await key('c'); check('C makes another', (await kept(page)).decor.length === PLANTS + 2); await key('Backspace'); check('which Backspace removes', (await kept(page)).decor.length === PLANTS + 1);
  await key('5'); check('a digit puts up what has that number', (await kept(page)).decor.at(-1)[0] === 'tank'); await key('z'); await key('Escape');
  await key('t'); await page.waitForTimeout(300); check('T: a walk through it', await page.locator('#hallway').isVisible() && await page.locator('#trying').isVisible() && !(await cam(page))); await shot(page, 'walk');
  check('and one gets everywhere', await walks(page, 'gifts')); await key('Escape'); await page.waitForTimeout(200); check('Esc goes on arranging', await page.locator('#make').isVisible() && !!(await cam(page)));
  check('without a change', (await kept(page)).decor.length === PLANTS + 1);
  await key('g'); check('G: the saves', await page.locator('#keeps').isVisible()); await key('Escape'); check('and back', !(await page.locator('#keeps').isVisible()) && await page.locator('#make').isVisible());
  await key('f'); check('F opens it', (await toast(page)).includes('开门') && (await halls(page)).mine === (await halls(page)).slots[0].seed, await toast(page));
  await key('Escape'); check('Esc leaves', await page.locator('#title').isVisible());
  await page.context().close();
}, pad: async () => {
  for (const kind of ['xbox', 'switch']) {
    const page = await open(DESK, { before: (p) => plug(p, kind), go: false }), pad = page.more, [yes, no] = kind === 'switch' ? ['east', 'south'] : ['south', 'east'], tell = (w) => `${kind}: ${w}`;
    for (let i = 0; i < 9 && (await pad.focus()) !== 'arrange'; i++) await pad.press('down'); await pad.press(yes); await there(page);
    check(tell('the gamepad gets there from the title'), await page.locator('#make').isVisible());
    const c0 = await cam(page); await pad.stick(1, 0, true, 12); await pad.stick(0, 0, true); check(tell('the right stick looks around'), (await cam(page)).x > c0.x, JSON.stringify([c0.x, (await cam(page)).x]));
    await pad.hold('r2', true, 12); await pad.hold('r2', false); check(tell('a trigger zooms'), (await cam(page)).d < c0.d * 0.98);
    await pad.press('r1', 'right', yes); let l = await kept(page); const i = l.decor.length - 1; check(tell('a shoulder, a direction and yes put something up'), i === PLANTS && l.decor[i][0] === 'lamp', JSON.stringify(l.decor[i]));
    const [, x] = l.decor[i]; await pad.stick(1, 0, false, 20); await pad.stick(0, 0); await page.waitForTimeout(500); l = await kept(page); check(tell('the left stick carries it'), l.decor[i][1] > x + 0.4, `${x} ${l.decor[i][1]}`);
    await pad.press('left'); check(tell('left undoes'), near((await kept(page)).decor[i][1], x, 0.01)); await pad.press('right'); check(tell('right does it again'), (await kept(page)).decor[i][1] > x + 0.4);
    await pad.press('up'); check(tell('up makes it bigger'), (await kept(page)).decor[i][4] === 1.2); await pad.press('west'); check(tell('and west turns it'), (await kept(page)).decor[i][3] === 1);
    await pad.press('north'); check(tell('north makes another'), (await kept(page)).decor.length === PLANTS + 2); await pad.press('l3'); check(tell('the left stick pressed removes it'), (await kept(page)).decor.length === PLANTS + 1);
    await shot(page, `pad-${kind}`); const caps = await page.locator('#makeTray [data-mk], #makeSide [data-mk]').allTextContents(); check(tell('the page shows its buttons'), !caps.some((t) => !t || /^(Esc|Del|[RCZXGTF])$/.test(t) && kind === 'xbox' && !/^[XYAB]$/.test(t)), caps.join());
    await pad.press('r3'); await page.waitForTimeout(300); check(tell('the right stick pressed: a walk'), await page.locator('#trying').isVisible()); await pad.press(no); await page.waitForTimeout(200); check(tell('and back'), await page.locator('#make').isVisible());
    await pad.press('view'); check(tell('view: the saves'), await page.locator('#keeps').isVisible()); await pad.press('r1'); check(tell('a shoulder turns the page'), await page.locator('#keep_send').isVisible()); await pad.press(no);
    await pad.press('menu'); check(tell('menu opens it'), !!(await halls(page)).mine); await pad.press(no); check(tell('no leaves'), await page.locator('#title').isVisible());
    await page.context().close();
  }
}, touch: async () => {
  const page = await open(devices['iPhone 13']), touch = await page.context().newCDPSession(page);
  const send = (type, ...at) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: at.map(([x, y], id) => ({ x, y, id })) });
  await shot(page, 'phone');
  const [x, z] = await where(page, 'bank'), a = await spot(page, x, z - 2), b = await spot(page, x, z + 4);
  await send('touchStart', a); for (let i = 1; i <= 6; i++) await send('touchMove', [a[0] + ((b[0] - a[0]) * i) / 6, a[1] + ((b[1] - a[1]) * i) / 6]); await send('touchEnd'); await page.waitForTimeout(300);
  check('touch: a finger drags a place', near((await kept(page)).move.bank[1], USUAL.move.bank[1] + 6, 1), JSON.stringify((await kept(page)).move.bank));
  const d = (await cam(page)).d;
  await send('touchStart', [150, 300], [240, 300]); for (let i = 1; i <= 6; i++) await send('touchMove', [150 - i * 12, 300], [240 + i * 12, 300]); await send('touchEnd'); await page.waitForTimeout(300);
  check('touch: two fingers zoom', (await cam(page)).d < d * 0.6);
  await page.tap('[data-make=fern]'); await page.waitForTimeout(200); check('touch: a tap puts something up', (await kept(page)).decor.at(-1)[0] === 'fern');
  await page.tap('[data-makes=turn]'); await page.tap('[data-makes=undo]'); await page.tap('#makeSide [data-makes=drop]'); check('touch: and the buttons work', (await kept(page)).decor.length === PLANTS);
  await page.tap('[data-makes=walk]'); await page.waitForTimeout(300); await page.tap('#trying'); await page.waitForTimeout(300); check('touch: a walk and back', await page.locator('#make').isVisible());
  await page.tap('[data-makes=open]'); await page.tap('#makeBack'); check('touch: open and out', await page.locator('#title').isVisible() && !!(await halls(page)).mine);
  await page.context().close();
}, saves: async () => {
  const page = await open(DESK);
  await add(page, 'statue'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  check('what is not open yet is only kept, and one is told', await page.locator('#title').isVisible() && (await toast(page)).includes('还没开门') && !(await halls(page)).mine, await toast(page));
  const plants = () => page.evaluate(() => JSON.stringify(window.__hall.where('bank')));
  await page.waitForFunction(() => window.__hall && !window.__hall.free); await page.click('#arrange'); await there(page); check('it is still there', (await kept(page)).decor.length === PLANTS + 1 && await page.locator('#makeCount').innerText() === `${PLANTS + COLUMNS + 1} / 300`, await page.locator('#makeCount').innerText());
  const [x, z] = await where(page, 'bank'); await page.mouse.click(...await spot(page, x, z - 2)); await page.keyboard.press('ArrowDown'); await page.keyboard.press('f'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  await page.reload(); await page.waitForFunction(() => !!window.__hall); check('after loading the page again the hall is the one that was opened', near((await where(page, 'bank'))[1], z + 0.5, 0.01), await plants());
  await page.click('#enter'); await page.click('#solo'); await page.waitForSelector('#hallway:not([hidden])'); check('and one walks about in it', near((await where(page, 'bank'))[1], z + 0.5, 0.01) && await walks(page, 'bank'));
  // From the desk, and what is changed there shows at once.
  await page.evaluate(() => document.getElementById('helpMake').click()); await there(page); await page.mouse.click(...await spot(page, x, z - 1.5)); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  check('from the desk one comes back into the hall', await page.locator('#hallway').isVisible()); await page.waitForFunction(() => window.__hall && !window.__hall.free); check('which has changed with it, as it was open', near((await where(page, 'bank'))[1], z + 1, 0.01), await plants());
  // A place nobody gets to.
  await page.evaluate(() => document.getElementById('helpMake').click()); await there(page); const open0 = (await halls(page)).mine;
  await page.evaluate(() => { const m = window.__maker; m.change(() => { const [x, z] = m.layout.move?.poker ?? window.__hall.where('poker'); const l = m.pillars(); for (let i = -7; i <= 7; i++) for (const j of [-7, 7]) l.push([x + i, z + j], [x + j, z + i]); }); }); await page.waitForTimeout(200); await shot(page, 'stuck');
  await page.keyboard.press('f'); await page.waitForTimeout(150); check('it does not open while somebody could not get to a place', (await halls(page)).mine === open0 && (await toast(page)).includes('走不到'), `${await toast(page)} ${await warned(page)}`);
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.waitForTimeout(300); check('and the hall stays as it was', (await halls(page)).mine === open0);
  await page.evaluate(() => document.getElementById('helpMake').click()); await there(page);
  // The page with all of them.
  await page.keyboard.press('g'); await page.waitForTimeout(150); await shot(page, 'keeps'); await page.keyboard.press('r'); await page.fill('#keepWrite', '我的小店'); await page.keyboard.press('Enter'); check('a name of one’s own', (await halls(page)).slots[0].name === '我的小店' && (await page.locator('#keepList button').nth(1).innerText()).includes('我的小店'));
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter'); await there(page); check('another slot begins with the usual hall', await page.locator('#makeSlot').innerText() === '存档 2' && await page.locator('#makeCount').innerText() === `${PLANTS + COLUMNS} / 300`, await page.locator('#makeSlot').innerText());
  await add(page, 'palm'); check('and has its own', (await halls(page)).slots.filter(Boolean).length === 2 && await page.locator('#makeSlot').innerText() === '海边度假');
  await page.keyboard.press('g'); await page.keyboard.press('Delete'); check('clearing asks once more', (await halls(page)).slots[1] && (await toast(page)).includes('再按一次')); await page.keyboard.press('Delete'); await page.waitForTimeout(300); check('and then does it', !(await halls(page)).slots[1]);
  await page.evaluate(() => { document.querySelector('[data-makes=seeds]').click(); document.querySelector('#keepList button').click(); document.getElementById('keepUse').click(); }); check('the usual hall is there again at any time', !(await halls(page)).mine && (await halls(page)).slots[0]);
  await page.context().close();
  // What is kept may be anything.
  const odd = await open(DESK, { go: false, before: (p) => p.addInitScript(() => { localStorage.halls = '{"slots":[{"seed":"x"},5,null,{"name":7}],"mine":"BH1-zzz","of":99,"at":"a"}'; }) }); await odd.click('#arrange'); await there(odd); await add(odd, 'palm'); check('nonsense in the browser is left out', (await kept(odd)).decor.length === PLANTS + 1); await odd.context().close();
}, seeds: async () => {
  const page = await open(DESK), other = { ...OWN, carpet: 1, light: 4, move: { bank: [66, 44, 1] } }, sent = seed(other);
  await add(page, 'tank'); await does(page, 'seeds'); await page.keyboard.press('e'); await page.waitForTimeout(150); await shot(page, 'send');
  const mine = (await halls(page)).slots[0].seed; check('the seed of this hall is there to be sent', await page.inputValue('#seedOut') === mine && (await page.locator('#sendLine').innerText()).includes(`${mine.length}`));
  await page.evaluate(() => { document.execCommand = (c) => { window.copied = c === 'copy' ? getSelection().toString() || document.activeElement.value : ''; return true; }; }); await page.keyboard.press('f'); check('F copies it', await page.evaluate(() => window.copied) === mine && (await toast(page)).includes('已复制'), await toast(page));
  const [file] = await Promise.all([page.waitForEvent('download'), page.click('#seedSave')]); const path = await file.path(); check('and it can be a file', readFileSync(path, 'utf8') === mine && /^browsiege-.*\.txt$/.test(file.suggestedFilename()), file.suggestedFilename());
  await page.keyboard.press('e'); await page.waitForTimeout(100);
  for (const [text, says] of [['hello', 'BH2-'], [sent.slice(0, -2), '不完整'], ['BH3-abc', '更新'], ['BH2-', '不完整'], ['BH1-', '不完整']]) { await page.fill('#seedIn', text); check(`“${text.slice(0, 8)}” is refused, and one is told why`, (await page.locator('#takeSaid').innerText()).includes(says) && await page.locator('#seedWear').isDisabled(), await page.locator('#takeSaid').innerText()); }
  await page.fill('#seedIn', `试试这个：${sent}`); await page.waitForTimeout(200); await shot(page, 'take'); check('a good one shows what is in it', (await page.locator('#takeSaid').innerText()).includes('完整') && await page.locator('#takePic').isVisible());
  check('and changes nothing yet', (await halls(page)).slots.filter(Boolean).length === 1);
  await page.evaluate(() => { window.__old = window.__hall; }); await page.click('#seedLook'); await page.waitForFunction(() => window.__hall && window.__hall !== window.__old && window.__hall.free); await page.waitForTimeout(400); let h = await halls(page);
  check('one can look first: it is in a slot of its own, and not open', h.slots[1].seed === sent && h.slots[0].seed === mine && !h.mine && near((await where(page, 'bank'))[0], 66 + 2.5, 1), JSON.stringify(await where(page, 'bank'))); await shot(page, 'theirs');
  await take(page, sent); await wear(page); h = await halls(page); check('or use it at once', h.mine === sent && h.of === 2);
  check('a file works as well', await (async () => { await does(page, 'seeds'); await page.evaluate(() => document.getElementById('keepTabs').children[2].click()); await page.setInputFiles('#seedFile', { name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from(sent) }); await page.waitForTimeout(300); return !(await page.locator('#seedWear').isDisabled()); })());
  await page.fill('#seedIn', 'x\n{"plants":[[30,60,1.5]]}'); await page.waitForTimeout(150); check('and what the first editor wrote', !(await page.locator('#seedWear').isDisabled()));
  // All six are taken.
  await page.evaluate((s) => { localStorage.halls = JSON.stringify({ slots: Array.from({ length: 6 }, (_, i) => ({ name: `n${i}`, seed: s })), mine: '', of: -1, at: 0 }); }, sent); await page.reload(); await page.waitForFunction(() => !!window.__hall); await page.click('#arrange'); await there(page); await take(page, sent); check('without an empty slot nothing is overwritten', await page.locator('#seedWear').isDisabled() && (await page.locator('#takeSaid').innerText()).length > 20, await page.locator('#takeSaid').innerText());
  await page.context().close();
}, fits: async () => {
  const wrong = (page) => page.evaluate(() => { const out = []; for (const e of document.querySelectorAll('#make:not([hidden]) :is(button,span,b,p,h2), #keeps:not([hidden]) :is(button,span,b,small,p,h2,textarea)')) { const r = e.getBoundingClientRect(); if (!r.width || !r.height || e.closest('.cap')) continue; const name = `${e.id || e.dataset.makes || e.className || e.textContent.slice(0, 20)}`; if (document.querySelector('#keeps:not([hidden])') && !e.closest('#keeps')) continue; if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) out.push(`${name} is outside`); if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline' && !e.matches('textarea')) out.push(`${name} is cut: ${e.textContent.slice(0, 24)}`); if (e.matches('button') && document.body.classList.contains('finger') && (r.height < 40 || r.width < 30)) out.push(`${name} is small: ${Math.round(r.width)}x${Math.round(r.height)}`); }
    const box = (s) => document.querySelector(s)?.getBoundingClientRect(), rows = [...document.querySelectorAll('.deck .does, .sorts nav')].filter((e) => e.getClientRects().length && (document.getElementById('keeps').hidden || e.closest('#keeps'))); for (const r of rows) { const b = [...r.children].map((e) => e.getBoundingClientRect()).filter((e) => e.width); for (let i = 1; i < b.length; i++) if (b[i].left < b[i - 1].right - 1 && b[i].top < b[i - 1].bottom - 1) out.push('buttons overlap'); }
    const keep = document.querySelector('#keeps:not([hidden]) .keep:not([hidden])'); if (keep) { const k = keep.getBoundingClientRect(), from = Math.max(k.top, document.querySelector('#keeps .sorts').getBoundingClientRect().bottom), to = Math.min(k.bottom, document.querySelector('#keeps .deck').getBoundingClientRect().top); for (const e of keep.querySelectorAll('button, textarea, canvas, h2, p')) { const r = e.getBoundingClientRect(); if (r.height && (r.top < from - 1 || r.bottom > to + 1)) out.push(`${e.id || e.tagName} reaches over the edge by ${Math.round(Math.max(from - r.top, r.bottom - to))}`); } }
    const side = box('#makeSide'), top = box('#makeTop'); if (document.getElementById('keeps').hidden && side?.height && side.top < top.bottom - 1) out.push(`the buttons at the side reach ${Math.round(top.bottom - side.top)} into the top`); return [...new Set(out)]; });
  const all = [[devices['iPhone 13'], 'zh-CN'], [devices['iPhone SE'], 'de-DE'], [devices['iPhone SE'], 'pt-BR'], [devices['iPhone 13 landscape'], 'fr-FR'], [devices['iPhone 13 landscape'], 'de-DE'], [DESK, 'fr-FR'], [devices['iPad Mini'], 'en-US'], [{ viewport: { width: 1000, height: 640 } }, 'de-DE']];
  // Three at a time: more of them make one wait for the other.
  let next = 0; await Promise.all([0, 1, 2].map(async () => { for (let i; (i = next++) < all.length;) {
    const [device, locale] = all[i];
    const page = await open(device, { locale }), name = `${device.viewport.width}x${device.viewport.height} ${locale}`, bad = [], look = async (what) => { await page.waitForTimeout(120); for (const w of await wrong(page)) bad.push(`${what}: ${w}`); await shot(page, `fits-${i}-${what}`); };
    for (const n of [0, 1, 2, 3]) { await tab(page, n); await look(`tray ${n}`); } await add(page, 'bench'); await look('held');
    await page.evaluate(() => { const m = window.__maker; m.change(() => { const l = m.decor(); for (let i = 0; i < 4; i++) l.push([...l.at(-1)]); }); }); await look('wrong');
    await does(page, 'seeds'); await look('keeps'); await page.evaluate(() => document.getElementById('keepTabs').children[1].click()); await look('send'); await page.evaluate(() => document.getElementById('keepTabs').children[2].click()); await look('take'); await page.fill('#seedIn', 'BH1-abc'); await look('refused');
    const less = inside(seed()); await page.fill('#seedIn', seed(less)); await look('taken');
    check(`${name}: everything fits`, !bad.length, bad.slice(0, 10).join(' | ')); await page.context().close();
  } }));
}, room: async () => { // Two windows that find each other. In a room everybody is in the usual hall.
  const mine = seed({ ...OWN, move: { bank: [66, 44, 1] } }), context = await browser.newContext({ ...DESK, locale: 'zh-CN' });
  await context.addInitScript((s) => { window.lobbyMeet = 'tabs'; localStorage.halls ??= JSON.stringify({ slots: [{ name: 'Test', seed: s }], mine: s, of: 0, at: 0 }); }, mine);
  const page = await context.newPage(); page.on('pageerror', (e) => check('no errors', false, e.stack)); await page.goto(`http://localhost:${server.address().port}/`); await page.waitForFunction(() => !!window.__hall);
  const own = await where(page, 'bank'); await page.evaluate(() => { window.__old = window.__hall; }); await page.click('#together'); await page.click('#host'); await page.waitForSelector('#den:not([hidden])'); await page.waitForFunction(() => window.__hall && window.__hall !== window.__old, null, { timeout: 30000 });
  const there2 = await where(page, 'bank'); check('with friends the hall is the usual one', Math.hypot(own[0] - there2[0], own[1] - there2[1]) > 1, `${own} ${there2}`);
  await page.evaluate(() => { window.__old = window.__hall; document.getElementById('arrange').click(); }); check('and one does not arrange it meanwhile', !(await page.locator('#make').isVisible()) && (await toast(page)).includes('离开房间'), await toast(page));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); if (await page.locator('#den').isVisible()) await page.evaluate(() => document.querySelector('#den .no')?.click());
  await page.waitForFunction(() => window.__hall && window.__hall !== window.__old, null, { timeout: 15000 }).catch(() => {}); const back = await where(page, 'bank'); check('afterwards one’s own is back', near(back[0], own[0], 0.01) && near(back[1], own[1], 0.01), `${own} ${back}`);
  await context.close();
} };
const only = process.argv.slice(2);
for (const [name, f] of Object.entries(parts)) if (!only.length || only.includes(name)) await f().catch((e) => check(`${name} goes through`, false, e.stack));
await browser.close(); server.close();
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(+!!fails);
