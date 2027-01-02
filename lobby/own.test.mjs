// bun lobby/own.test.mjs, after `bun build.mjs --lobby --edit`: the main line, an arcade of one's own, by mouse, keyboard, touch and
// gamepad. `rules` (without a page), `keys`, `pad`, `touch`, `real`, `buy`, `mods`, `large` or `fits` runs one part, so that several can run side by
// side. SHOTS=folder also takes pictures. Whether its numbers are fair: `bun run auto lobby`.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { plug } from '../test/gamepad.mjs';
import { ROOM, arrange, cut, clear, survey, part, indoors, PLACES } from './src/hall/plan.ts';
import OWN from './src/hall/layout.json';
import { DAY, MATCH, GAME, GOODS, STAGES, ZONES, close, mostOf, open as begin, roomOf, spent, step, taken } from './src/own/sim.ts';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg' };
let fails = 0;
const check = (name, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || extra === '' ? '' : `  ${extra}`}`); };
const server = createServer((q, r) => { try { const b = readFileSync(`dist/lobby-edit${q.url === '/' ? '/index.html' : q.url.split('?')[0]}`); r.writeHead(200, { 'content-type': TYPES[extname(q.url)] || 'text/html' }).end(b); } catch { r.writeHead(404).end(); } }).listen(0);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const DESK = { viewport: { width: 1100, height: 680 } };
const bill = (day) => ({ day, play: 81, snack: 14, rent: 9, power: 3, wages: 5, repair: 5, guests: 52, why: { glad: 22, full: 16, taste: 6, thirst: 5, crowd: 2, broken: 1, dull: 2 }, mood: 57, fame: 1.4, by: { poker: 40, siege: 41 } });
/** A small shop that runs, and a larger one. */
const NOOK = { stage: 0, fund: 412, fame: 41, day: 9, clerk: false, how: 'fast', today: null, since: 0, seen: 0, bills: [bill(7), bill(8)], drew: { day: '', n: 0 }, layout: { house: { w: 25, d: 19, near: 9.5, room: true }, more: [['till', 4, 3, 0], ['poker', 12.5, 4.5, 0], ['siege', 20.5, 4.5, 0], ['snack', 3.4, 9.5, 1], ['sofa', 20, 13, 3]], decor: [['palm', 1.2, 13, 0, 1.5]], pillars: [] } };
const FRONT = { ...NOOK, stage: 1, clerk: true, layout: { house: { w: 40, d: 27, near: 13.5, room: true }, more: [['till', 4, 3, 0], ['poker', 13, 5, 0], ['siege', 21.5, 5, 0], ['chess', 13, 14, 0], ['bar', 35, 14, 3], ['snack', 33, 23, 0], ['sofa', 14, 22, 0]], decor: [], pillars: [] } };

/** The words alone: their file wants the settings, and those a page. */
const ALL = new Function(`return ${/const WORDS = (\{[^]*?\n\}) satisfies/.exec(readFileSync(new URL('./src/own/words.ts', import.meta.url), 'utf8'))[1]}`)();
/** Everything a larger shop may have: games in rows, the stands on the left and the fountain in the middle of the front. */
const GAMES = JSON.parse(readFileSync(new URL('./games.json', import.meta.url), 'utf8')).map((g) => g.id);
function full(stage) {
  const { w, d, games } = STAGES[stage], more = [['till', 4, 3, 0]], cols = Math.floor((w - 12) / 9.4);
  for (let i = 0; i < games; i++) more.push([GAMES[i], 16 + (i % cols) * 9.4, 5 + Math.floor(i / cols) * 8.6, 0]);
  more.push(['gifts', 5.5, d - 12, 1], ['spring', w / 2, d - 8.5, 0], ['bar', 4.5, 14, 1]);
  return { ...FRONT, stage, fund: 900, fame: 70, day: 30, cup: 20, layout: { house: { w, d, near: d / 2, room: true }, more, decor: [], pillars: [] } };
}

/** Every button of the books has a key of its own, and says which. */
const keyed = (page) => page.evaluate(() => { const on = [...document.querySelectorAll('#books .does button')].filter((b) => b.checkVisibility()), caps = on.map((b) => b.querySelector('.cap')?.textContent ?? ''); return { ok: on.length > 1 && caps.every(Boolean) && new Set(caps).size === caps.length, caps }; });
async function open(device, { locale = 'zh-CN', coins = 500, shop = null, before = async () => {} } = {}) {
  const page = await (await browser.newContext({ ...device, locale })).newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => check('no errors', false, e.stack));
  const more = await before(page);
  await page.addInitScript(([n, s]) => { if (window.top !== window) return; localStorage['byte-purse'] ??= JSON.stringify({ n }); if (s) localStorage['own-shop'] ??= JSON.stringify(s); }, [coins, shop]);
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => !!window.__hall, null, { timeout: 40000 });
  return Object.assign(page, { more });
}
/** One is in the shop, and it stands. */
const inside = async (page) => { await page.waitForFunction(() => document.body.classList.contains('shopkeeps') && window.__hall?.mob && !window.__hall.free && !document.getElementById('shopHud').hidden && document.getElementById('veil').hidden && document.getElementById('make').hidden); await page.waitForTimeout(150); };
const making = async (page) => { await page.waitForFunction(() => window.__hall?.free && !document.getElementById('make').hidden); await page.waitForTimeout(250); };
const shot = (page, name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/own-${name}.png` });
const kept = (page) => page.evaluate(() => JSON.parse(localStorage['own-shop'] ?? 'null'));
const coins = (page) => page.evaluate(() => JSON.parse(localStorage['byte-purse']).n);
const click = (page, id) => page.evaluate((i) => document.getElementById(i).click(), id);
const text = (page, id) => page.evaluate((i) => { const e = document.getElementById(i); return e && !e.hidden ? e.innerText : ''; }, id);
const up = (page, id) => page.locator(`#${id}`).isVisible();
/** Makes a fast day go by at once: the time that one picture takes is what it is told. */
const pass = async (page, secs) => { await page.evaluate((s) => { window.__arcade.go(s, 1); }, secs); await page.waitForTimeout(450); };
const buy = async (page, id) => { await page.evaluate((i) => document.querySelector(`[data-make="${i}"]`).click(), id); await page.waitForTimeout(200); };

const parts = { rules: async () => {
  const zones = { poker: 'table', siege: 'adventure', hoops: 'sport' }, shop = (more, decor = []) => roomOf(0, { more, decor, pillars: [] }, false, zones);
  const day = (r, seed, fame = 40) => { const d = begin(1, seed); while (d.t < DAY) step(d, r, fame, d.t / 60); const f = close(d, fame); return { b: d.bill, f }; };
  const two = shop([['till', 4, 3, 0], ['poker', 1, 1, 0], ['siege', 1, 1, 0]]), a = day(two, 5), b = day(two, 5), c = day(two, 6);
  check('the same day goes the same way', JSON.stringify(a) === JSON.stringify(b) && JSON.stringify(a) !== JSON.stringify(c));
  check('whoever came has left for some reason', Object.values(a.b.why).reduce((x, y) => x + y, 0) === a.b.guests, JSON.stringify(a.b));
  check('rent and power are as they are said to be', a.b.rent === STAGES[0].rent && a.b.power === Math.round(GAME.table.power + GAME.adventure.power), JSON.stringify(a.b));
  const empty = day(shop([['till', 4, 3, 0]]), 5); check('nobody comes to a shop without games', empty.b.guests === 0 && taken(empty.b) === 0);
  const many = (r) => Array.from({ length: 12 }, (_, i) => day(r, i + 1).b), sum = (l, f) => l.reduce((n, x) => n + f(x), 0);
  const bare = many(two), snack = many(shop([['till', 4, 3, 0], ['poker', 1, 1, 0], ['siege', 1, 1, 0], ['snack', 1, 1, 0]]));
  check('with snacks nobody is thirsty', sum(snack, (x) => x.why.thirst) < sum(bare, (x) => x.why.thirst) && sum(snack, (x) => x.snack) > 0);
  const nice = many(shop([['till', 4, 3, 0], ['poker', 1, 1, 0], ['siege', 1, 1, 0]], [['palm', 1, 1, 0, 1], ['lamp', 1, 1, 0, 1], ['tank', 1, 1, 0, 1], ['flowers', 1, 1, 0, 1]])); check('where it looks good they are happier', sum(nice, (x) => x.mood) > sum(bare, (x) => x.mood));
  // The larger ones.
  const big = (more, match) => Array.from({ length: 4 }, (_, i) => { const r = roomOf(3, { more: [['till', 1, 1, 0], ...['poker', 'siege', 'hoops', 'chess', 'tide', 'pool'].map((g) => [g, 1, 1, 0]), ...more] }, true, { ...zones, chess: 'puzzle', tide: 'adventure', pool: 'sport' }), d = begin(1, i + 1); if (match) { d.match = 'poker'; d.bill.match = MATCH.cost; } while (d.t < DAY) step(d, r, 60, d.t / 60); close(d, 60); return d.bill; });
  const plain = big([]), gifts = big([['gifts', 1, 1, 0]]), spring = big([['spring', 1, 1, 0]]), cup = big([], true);
  check('a gift shop sells to those who liked it', sum(gifts, (x) => x.snack) > 0 && sum(plain, (x) => x.snack) === 0); check('a fountain makes them happier', sum(spring, (x) => x.mood) > sum(plain, (x) => x.mood));
  check('on a cup day more come, and its game takes more', sum(cup, (x) => x.guests) > sum(plain, (x) => x.guests) && sum(cup, (x) => x.by.poker) > sum(plain, (x) => x.by.poker) * 1.3 && spent(cup[0]) > MATCH.cost);
  check('from the fourth shop on there may be one more of what sells', mostOf('bar', 2) === 1 && mostOf('bar', 3) === 2 && mostOf('spring', 4) === 1 && mostOf('palm', 0) === Infinity);
  check('every shop is larger and asks for more than the one before', STAGES.every((s, i) => !i || ['w', 'd', 'games', 'rent', 'cost', 'fame', 'passers'].every((k) => s[k] > STAGES[i - 1][k])));
  check('the last one has room for all games', STAGES.at(-1).games >= GAMES.length, GAMES.length);
  check('every word is there in five languages, with the same gaps', Object.values(ALL).every((w) => w.length === 5 && w.every((t) => t && (t.match(/\{\w+\}/g) ?? []).sort().join() === (w[0].match(/\{\w+\}/g) ?? []).sort().join())));
  check('everything there is to buy has a price', ZONES.every((z) => GAME[z].price > 0) && Object.values(GOODS).every((g) => g.price > 0));
  // The house.
  for (const s of [NOOK, FRONT, full(2), full(3), full(4)]) { arrange(s.layout); clear(); survey(); check(`${STAGES[s.stage].id}: a room with four walls`, ROOM && part(1, 1) === 0 && indoors(1, 1) && !indoors(-1, 1) && !indoors(5, s.layout.house.d)); check(`${STAGES[s.stage].id}: one gets everywhere`, !cut().length, cut().map((p) => p.id).join()); check(`${STAGES[s.stage].id}: nothing of the large hall is in it`, PLACES.length === s.layout.more.length + 1); }
  arrange(OWN); clear(); check('and the large hall is as it was', !ROOM && PLACES.length > 40);
}, keys: async () => {
  const page = await open(DESK, { coins: 250 });
  for (let i = 0; i < 9 && (await page.evaluate(() => document.activeElement.id)) !== 'ownShop'; i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter'); check('keys: the title leads to what it takes', await up(page, 'books') && (await text(page, 'bookBody')).includes('300')); await shot(page, 'intro');
  await page.keyboard.press('f'); check('with too little one hears how much is missing', (await text(page, 'toast')).includes('50') && !(await kept(page)), await text(page, 'toast'));
  await page.keyboard.press('Escape'); check('Escape leads back to the title', await up(page, 'title') && !(await up(page, 'books')));
  await page.evaluate(() => { localStorage['byte-purse'] = JSON.stringify({ n: 330 }); }); await click(page, 'ownShop'); await page.keyboard.press('f'); await inside(page);
  let s = await kept(page); check('the shop costs its price, and a part of it stays there', (await coins(page)) === 30 && s.fund === 200, `${await coins(page)} ${s.fund}`); await shot(page, 'empty');
  await page.keyboard.press('t'); check('without a game the doors stay shut', (await text(page, 'toast')).includes('还没有游戏') && !(await kept(page)).today);
  await page.keyboard.press('v'); await making(page); check('V arranges', await up(page, 'make')); await page.keyboard.press('1'); await page.waitForTimeout(200);
  s = await kept(page); check('1 buys the first game', s.layout.more.length === 2 && s.fund === 120, JSON.stringify(s.layout.more)); await page.keyboard.press('z'); s = await kept(page); check('Z gives all of the money back', s.layout.more.length === 1 && s.fund === 200, s.fund);
  await page.keyboard.press('x'); await page.keyboard.press('f'); await inside(page); check('F is done, and it is kept', (await kept(page)).layout.more.length === 2);
  await page.keyboard.press('t'); await page.waitForTimeout(500); check('T opens the doors', !!(await kept(page)).today && (await text(page, 'shopPace')).includes('1×'));
  await page.keyboard.press('t'); const two = await text(page, 'shopPace'); await page.keyboard.press('t'); await page.keyboard.press('t'); const none = await text(page, 'shopPace'), t0 = await page.evaluate(() => window.__arcade.today.t); await page.waitForTimeout(500); const t1 = await page.evaluate(() => window.__arcade.today.t); check('and goes faster, and stops', two.includes('2×') && none.includes('暂停') && t0 === t1, `${two} ${none} ${t0} ${t1}`);
  await page.keyboard.press('t'); await page.waitForTimeout(500); check('and goes on', (await page.evaluate(() => window.__arcade.today.t)) > t1);
  await pass(page, 60); check('guests are there', (await page.evaluate(() => window.__hall.mob.length)) > 0); await shot(page, 'open');
  await page.evaluate(() => { const a = window.__arcade; a.today.down[a.layout.more[1][0] + '~1'] = a.today.t + 600; window.__hall.stand(a.layout.more[1][0] + '~1'); }); await page.waitForTimeout(500); check('a broken game says so', (await text(page, 'sign')).includes('修好它'), await text(page, 'sign'));
  await page.keyboard.press('e'); await page.waitForTimeout(400); check('E fixes it', !(await page.evaluate(() => Object.keys(window.__arcade.today.down).length)) && !(await text(page, 'sign')).includes('修好它'));
  await page.keyboard.press('l'); check('L opens the books', await up(page, 'books') && (await text(page, 'bookBody')).includes('营业中')); const t2 = await page.evaluate(() => window.__arcade.today.t); await page.waitForTimeout(600); check('and a fast day waits meanwhile', (await page.evaluate(() => window.__arcade.today.t)) === t2);
  await page.keyboard.press('Escape'); await pass(page, 200); check('at closing time there is the bill', await up(page, 'books') && (await text(page, 'bookBody')).includes('为什么离开'), await text(page, 'bookBody')); await shot(page, 'bill');
  s = await kept(page); check('the day is over and counted', !s.today && s.day === 2 && s.bills.length === 1); const b = s.bills[0]; check('what is left went into the shop', Math.abs(s.fund - (120 + taken(b) - spent(b))) < 1.5, `${s.fund} ${120 + taken(b) - spent(b)}`);
  await page.keyboard.press('q'); check('Q goes to the page before', (await text(page, 'bookBody')).includes('还没开门')); await page.keyboard.press('r'); check('R changes how a day goes', (await kept(page)).how === 'real'); await page.keyboard.press('r');
  for (let i = 0; i < 3; i++) await page.keyboard.press('e'); await page.keyboard.press('f'); check('F puts money in', (await coins(page)) === 20 && (await kept(page)).fund === s.fund + 10); await page.keyboard.press('r'); check('and R takes some out', (await coins(page)) === 30);
  await page.keyboard.press('x'); await page.keyboard.press('x'); await page.keyboard.press('r'); const most = await coins(page); await page.keyboard.press('r'); check('at most so much in a day', most <= 130 && (await coins(page)) <= 130, `${most} ${await coins(page)}`);
  await page.keyboard.press('Escape'); await inside(page); await page.evaluate(() => window.__hall.stand('exit')); await page.waitForTimeout(150); await page.keyboard.press('e'); await page.waitForFunction(() => !document.getElementById('title').hidden && !document.body.classList.contains('shopkeeps') && !window.__hall.mob, null, { timeout: 15000 }); await page.waitForTimeout(300);
  check('out of the door is the title, and behind it the large hall', (await page.evaluate(() => { try { return !!window.__hall.where('bank'); } catch { return false; } })));
  await page.reload(); await page.waitForFunction(() => !!window.__hall); await click(page, 'ownShop'); await inside(page); check('after a visit elsewhere it is all still there', (await kept(page)).layout.more.length === 2); await page.context().close();
}, buy: async () => {
  const page = await open(DESK, { shop: { ...NOOK, fund: 500, fame: 41 } }); await click(page, 'ownShop'); await inside(page); await page.keyboard.press('v'); await making(page);
  await buy(page, 'chess'); let s = await kept(page); check('a third game does not fit into the small shop', s.fund === 500 && (await text(page, 'toast')).includes('2'), await text(page, 'toast'));
  await buy(page, 'bar'); check('and the bar comes later', (await text(page, 'toast')).includes('门面') && (await kept(page)).fund === 500);
  await buy(page, 'tank'); s = await kept(page); check('a fish tank costs what it says', s.fund === 500 - GOODS.tank.price && s.layout.decor.length === 2); await page.keyboard.press('Delete'); s = await kept(page); check('sold again it gives 70 %', s.fund === 500 - Math.round(GOODS.tank.price * 0.3), s.fund);
  await buy(page, 'carpet1'); s = await kept(page); check('another carpet is paid once', s.fund === 471 && s.layout.carpet === 1, s.fund); await buy(page, 'carpet1'); check('and not again for the same', (await kept(page)).fund === 471);
  const till = await page.evaluate(() => { const m = window.__maker; m.at = 'till~0'; m.show(); return [...document.querySelectorAll('#makeSide button')].filter((b) => !b.hidden).map((b) => b.dataset.makes); }); check('the counter is turned, not sold', till.includes('turn') && !till.includes('drop') && !till.includes('twice'), till.join()); await page.keyboard.press('Delete'); check('not by a key either', (await kept(page)).layout.more[0][0] === 'till');
  const [x, y] = await page.evaluate(() => window.__hall.spot(12.5, 0.1)); await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x, y - 60, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(200); check('the walls stay where they are', (await kept(page)).layout.house.d === 19);
  await page.evaluate(() => { const a = window.__arcade; a.s.fund = 5; window.__maker.show(); }); await buy(page, 'sofa'); check('without the money there is none', (await text(page, 'toast')).includes('37'), await text(page, 'toast')); await page.evaluate(() => { window.__arcade.s.fund = 900; });
  await page.keyboard.press('f'); await inside(page); await page.keyboard.press('l'); await page.keyboard.press('e'); await page.keyboard.press('e'); await page.keyboard.press('f'); await page.waitForFunction(() => JSON.parse(localStorage['own-shop']).stage === 1); await page.waitForFunction(() => document.getElementById('veil').hidden && window.__hall?.mob); s = await kept(page);
  check('with money and a good name one moves up, with everything', s.fund === 550 && s.layout.house.w === 40 && s.layout.more[1][1] === 20, JSON.stringify([s.fund, s.layout.more[1]])); await shot(page, 'front');
  await page.keyboard.press('l'); await page.keyboard.press('r'); check('there one can have a clerk', (await kept(page)).clerk); await page.keyboard.press('g'); await making(page); await buy(page, 'chess'); await buy(page, 'bar'); s = await kept(page); check('and more games and a bar', s.layout.more.some(([o]) => o === 'chess') && s.layout.more.some(([o]) => o === 'bar')); await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await inside(page);
  // To play what one has bought.
  await page.evaluate(() => { window.__hall.stand('poker~1'); }); await page.waitForTimeout(200); check('one’s own games can be played', (await page.evaluate(() => document.getElementById('act').innerText)).length > 0); await page.keyboard.press('e'); await page.waitForTimeout(900); check('the game opens', (await page.evaluate(() => location.hash)) === '#poker');
  await page.waitForTimeout(400); await page.evaluate(() => window.postMessage({}, '*')); await click(page, 'out'); await page.waitForFunction(() => window.__hall?.mob && document.getElementById('veil').hidden, null, { timeout: 20000 }); check('and leads back to where it stands in the shop', (await page.evaluate(() => window.__hall.here?.id)) === 'poker~1', await page.evaluate(() => window.__hall.here?.id)); await page.context().close();
}, mods: async () => { // What mods bring costs money here, and a shop with it in gives nothing back.
  const page = await open(DESK, { shop: { ...NOOK, fund: 500 } }); await click(page, 'ownShop'); await inside(page); await page.keyboard.press('v'); await making(page);
  const ids = await page.evaluate(() => { const t = [...document.getElementById('makeTabs').children].find((b) => b.textContent.startsWith('Mod')); t.click(); return [...document.querySelectorAll('#makeTiles button')].filter((b) => !b.hidden).map((b) => [b.dataset.make, b.children[1].textContent, b.children[2].textContent]); });
  check('mods: their decor is on sale, and there are no tools', ids.length === 9 && !ids.some(([id]) => id.startsWith('tool:')) && ids.slice(1).every(([, , n]) => Number(n) >= 5), JSON.stringify(ids)); await shot(page, 'mods');
  const [id, , price] = ids.find(([, n]) => n === '气球束'); await buy(page, id); let s = await kept(page); check('mods: one is bought', s.fund === 500 - Number(price) && s.layout.decor.at(-1)[0] === id && s.layout.made.length === 1, `${s.fund} ${price}`);
  await page.keyboard.press('f'); await inside(page); check('mods: then there is nothing to take out', await page.evaluate(() => window.__arcade.draws === 0 && window.__arcade.modded)); await page.keyboard.press('l'); await page.evaluate(() => document.getElementById('bookTabs').children[3].click()); check('mods: and the books say why', (await text(page, 'books')).includes('没有分红'), await text(page, 'books')); await page.keyboard.press('Escape');
  await page.reload(); await page.waitForFunction(() => !!window.__hall); await click(page, 'ownShop'); await inside(page); check('mods: it is still there after loading the page again', await page.evaluate(() => window.__arcade.modded && window.__arcade.draws === 0 && window.__hall.room.parts.size > 8) && (await kept(page)).layout.made.length === 1);
  await page.keyboard.press('v'); await making(page); await page.evaluate(() => { const m = window.__maker; m.at = m.things().filter((t) => t.kind === 'decor').at(-1).id; m.show(); }); await page.keyboard.press('Delete'); await page.waitForTimeout(150); s = await kept(page); check('mods: sold, and there is something to take out again', !s.layout.made && await page.evaluate(() => window.__arcade.draws > 0), JSON.stringify(s.layout.decor)); await page.context().close();
}, large: async () => {
  // Up from the storefront, all the way.
  let page = await open(DESK, { shop: { ...FRONT, fund: 99000, fame: 99 } }); await click(page, 'ownShop'); await inside(page);
  for (const k of [2, 3, 4]) { await page.keyboard.press('l'); await page.evaluate(() => document.getElementById('bookTabs').children[2].click()); await page.keyboard.press('f'); await page.waitForFunction((n) => window.__arcade.stage === n, k); await inside(page); const s = await kept(page); check(`up to ${STAGES[k].id}, with everything`, s.layout.house.w === STAGES[k].w && s.layout.more.length === FRONT.layout.more.length && !(await page.evaluate(() => window.__maker.stuck)), JSON.stringify(s.layout.house)); }
  await page.keyboard.press('l'); check('there is none after the last', !(await up(page, 'bookAct')) && (await text(page, 'bookBody')).includes('最大')); await page.keyboard.press('Escape');
  await page.keyboard.press('v'); await making(page); const had = (await kept(page)).fund; await buy(page, 'gifts'); await buy(page, 'spring'); let s = await kept(page); check('a gift shop and a fountain can be bought', s.fund === had - GOODS.gifts.price - GOODS.spring.price && s.layout.more.slice(-2).map(([o]) => o).join() === 'gifts,spring', JSON.stringify(s.layout.more.slice(-2)));
  await buy(page, 'spring'); check('only one fountain', (await kept(page)).fund === s.fund, await text(page, 'toast')); await shot(page, 'grand-make'); await page.keyboard.press('f'); await inside(page);
  await page.evaluate(() => window.__hall.stand('spring~' + window.__arcade.layout.more.findIndex(([o]) => o === 'spring'))); await page.waitForTimeout(200); await page.keyboard.press('e'); check('one makes a wish', (await text(page, 'toast')).includes('兴隆'), await text(page, 'toast'));
  await page.evaluate(() => window.__hall.stand('gifts~' + window.__arcade.layout.more.findIndex(([o]) => o === 'gifts'))); await page.waitForTimeout(200); await page.keyboard.press('e'); check('and the gifts are for the guests', (await text(page, 'toast')).includes('客人') && !(await up(page, 'shop')), await text(page, 'toast')); await page.context().close();
  // A cup, by keys, and a full house.
  page = await open(DESK, { shop: full(4) }); await click(page, 'ownShop'); await inside(page); await page.keyboard.press('l'); { const k = await keyed(page); check('each of its buttons has a key of its own', k.ok, k.caps.join()); } check('the page offers a cup', (await text(page, 'bookNext')).includes('比赛日')); await page.keyboard.press('x'); check('X plans it', (await kept(page)).plans && (await text(page, 'bookBody')).includes('16 点')); await page.keyboard.press('x'); check('and takes it back', !(await kept(page)).plans); await page.keyboard.press('x'); await shot(page, 'cup'); await page.keyboard.press('f'); await page.waitForTimeout(400);
  s = await kept(page); check('the cup is on, and paid once', !!s.today.match && s.today.bill.match === MATCH.cost && s.cup === 30 && !s.plans, JSON.stringify([s.today.match, s.cup])); await pass(page, 80); await page.waitForTimeout(600);
  const many = await page.evaluate(() => [window.__arcade.today.guests.length, window.__hall.mob.length]); check('a full house, of which as many are shown as fit', many[0] > 60 && many[1] > 40 && many[1] <= 60, many.join()); await shot(page, 'grand');
  const slow = await page.evaluate(async () => { const h = window.__hall, was = h.visit.bind(h); const all = []; h.visit = (...a) => { const t = performance.now(); was(...a); all.push(performance.now() - t); }; await new Promise((r) => setTimeout(r, 4000)); return all.sort((a, b) => a - b)[all.length >> 1]; }); console.log(`      sending them on their ways takes ${slow.toFixed(1)} ms`); check('sending them on their ways is quick', slow < 40, slow);
  await pass(page, 400); check('the bill has the cup in it', (await text(page, 'bookBody')).includes('比赛日')); await page.keyboard.press('q'); check('and the next one is some days off', (await text(page, 'bookBody')).includes('再过 4 天'), await text(page, 'bookBody')); await page.keyboard.press('x'); check('until then there is none', !(await kept(page)).plans); await page.context().close();
}, real: async () => {
  const hour = 3600_000, now = Date.now(), today = begin(9, 77), page = await open(DESK, { shop: { ...NOOK, how: 'real', today, since: now - 5 * hour, seen: now - 5 * hour } });
  await click(page, 'ownShop'); await inside(page); let t = await page.evaluate(() => window.__arcade.today.t); check('a real day went on while nobody was there', t >= 300 && t < 303, t); check('and one hears what came in', (await text(page, 'toast')).includes('不在的时候'), await text(page, 'toast')); await shot(page, 'real');
  const all = await page.evaluate(() => { const a = window.__arcade; let at = Date.now(); a.clock = () => at; const out = {}; a.real(); const t0 = a.today.t; at -= 7200_000; a.real(); out.back = a.today.t - t0; at += 3600_000; a.real(); out.hour = a.today.t - t0; at += 99 * 3600_000; a.real(); out.over = !a.today; out.day = a.day; out.bill = a.bills.at(-1).guests; at += 99 * 3600_000; a.real(); out.waits = !a.today && a.day === out.day; return out; });
  check('a clock that was put back gives nothing', all.back === 0 && all.hour >= 59 && all.hour <= 61, JSON.stringify(all)); check('after a day it is shut, and waits', all.over && all.day === 10 && all.bill > 0 && all.waits, JSON.stringify(all));
  await page.waitForSelector('#books:not([hidden])'); check('with its bill', (await text(page, 'bookBody')).includes('第 9 天')); await page.context().close();
  // The same day brings the same both ways.
  const other = await open(DESK, { shop: { ...NOOK, today } }); await click(other, 'ownShop'); await inside(other); const same = await other.evaluate(() => { const a = window.__arcade; const n = a.fund; a.go(1000, 1); return [a.fund - n, a.bills.at(-1).rent]; }); check('a fast day ends by itself too', same[1] === STAGES[0].rent && same[0] > 0, same.join()); await other.context().close();
}, pad: async () => {
  for (const kind of ['xbox', 'switch']) {
    const page = await open(DESK, { before: (p) => plug(p, kind) }), pad = page.more, [yes, no] = kind === 'switch' ? ['east', 'south'] : ['south', 'east'], tell = (w) => `${kind}: ${w}`;
    for (let i = 0; i < 9 && (await pad.focus()) !== 'ownShop'; i++) await pad.press('down'); await pad.press(yes); check(tell('the title leads there'), await up(page, 'books')); await pad.press(yes); await inside(page); check(tell('yes opens the shop'), (await coins(page)) === 200);
    const caps = await page.locator('#shopDo .cap').allTextContents(); check(tell('the page shows its buttons'), caps.every((c) => c && !/^[TLV]$/.test(c)), caps.join());
    await pad.press('r3'); await making(page); await pad.press('down', yes); await page.waitForTimeout(200); let s = await kept(page); check(tell('one buys a game'), s.layout.more.length === 2 && s.fund === 120, JSON.stringify(s.layout.more)); await pad.press('menu'); await inside(page);
    await pad.press('l2'); await page.waitForTimeout(300); check(tell('a trigger opens the doors'), !!(await page.evaluate(() => window.__arcade.today))); await pad.press('l2'); check(tell('and makes it faster'), (await text(page, 'shopPace')).includes('2×')); await pass(page, 400); check(tell('the bill comes'), await up(page, 'books')); await shot(page, `pad-${kind}`);
    await pad.press('r1', 'r1'); check(tell('a shoulder turns the pages'), (await text(page, 'bookBody')).includes('字节币')); const n = await coins(page); await pad.press('west'); check(tell('west puts money in'), (await coins(page)) === n - 10); await pad.press(no); await inside(page); check(tell('no leads back into the shop'), !(await up(page, 'books'))); await pad.press('west'); check(tell('west opens the books there'), await up(page, 'books')); await page.context().close();
  }
  const page = await open(DESK, { before: (p) => plug(p, 'xbox'), shop: full(3) }), pad = page.more; for (let i = 0; i < 9 && (await pad.focus()) !== 'ownShop'; i++) await pad.press('down'); await pad.press('south'); await inside(page); await pad.press('west'); { const k = await keyed(page); check('gamepad: each button of the page has its own', k.ok, k.caps.join()); } check('a cup has its button', !!(await page.locator('#bookNext .cap').textContent())); for (let i = 0; i < 9 && (await pad.focus()) !== 'bookNext'; i++) await pad.press(i < 4 ? 'down' : 'left'); await pad.press('south'); check('and the gamepad plans it', (await kept(page)).plans, await pad.focus()); await pad.press('east'); await inside(page);
  await page.evaluate(() => window.__hall.stand('spring~' + window.__arcade.layout.more.findIndex(([o]) => o === 'spring'))); await page.waitForTimeout(200); await pad.press('south'); check('and makes a wish', (await text(page, 'toast')).includes('兴隆'), await text(page, 'toast')); await page.context().close();
}, touch: async () => {
  { const page = await open(devices['iPhone 13'], { shop: full(3) }); await page.tap('#ownShop'); await inside(page); await page.tap('#shopDesk'); await shot(page, 'touch-cup'); await page.tap('#bookNext'); check('a tap plans a cup', (await kept(page)).plans); await page.context().close(); }
  const page = await open(devices['iPhone 13']), tap = (s) => page.tap(s); await tap('#ownShop'); await shot(page, 'touch-intro'); await tap('#bookAct'); await inside(page); check('finger: the shop opens', (await kept(page)).fund === 200);
  await tap('#shopMake'); await making(page); await tap('#makeTiles button:not([hidden])'); await page.waitForTimeout(250); check('a tap buys a game', (await kept(page)).layout.more.length === 2); const first = await page.evaluate(() => [...document.querySelectorAll('#makeTiles button')].find((b) => !b.hidden).dataset.make); await tap('#makeTabs [aria-pressed=true]'); check('the page of games turns', (await page.evaluate(() => [...document.querySelectorAll('#makeTiles button')].find((b) => !b.hidden).dataset.make)) !== first); await shot(page, 'touch-make');
  await tap('[data-makes=open]'); await inside(page); await tap('#shopPace'); await page.waitForTimeout(300); check('a tap opens the doors', !!(await page.evaluate(() => window.__arcade.today))); await tap('#shopDesk'); check('and the books', await up(page, 'books')); await tap('#bookShut'); await inside(page); check('and shuts them', !(await up(page, 'books'))); await page.context().close();
}, fits: async () => {
  /** What sticks out of the window or of what it is in, lies over something else, or cannot be read. */
  const wrong = (page) => page.evaluate(() => { const out = [], seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }, name = (e) => `${e.id || e.className || e.tagName} "${e.textContent.slice(0, 20)}"`;
    for (const e of document.querySelectorAll('#books:not([hidden]) :is(button,span,b,p,h2,img), #shopHud:not([hidden]) :is(b,small), #shopDo:not([hidden]) button, #title:not([hidden]) #menu button, #make:not([hidden]) :is(button,em)')) { if (!seen(e) || e.closest('.cap')) continue; const r = e.getBoundingClientRect(); if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push(`${name(e)} is outside`); if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline') out.push(`${name(e)} is too wide`); }
    const box = (s) => { const e = document.querySelector(s); return e && seen(e) ? e.getBoundingClientRect() : null; }, over = (a, b) => a && b && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    if (!document.getElementById('books').hidden) { const body = document.getElementById('bookBody'), b = body.getBoundingClientRect(), first = body.firstElementChild.getBoundingClientRect(), last = body.lastElementChild.getBoundingClientRect(); if (first.top < b.top - 1 || last.bottom > b.bottom + 1) out.push(`the page is ${Math.round(Math.max(b.top - first.top, last.bottom - b.bottom))} too high`); const does = [...document.querySelectorAll('#books .does button')].filter(seen).map((e) => e.getBoundingClientRect()); does.forEach((p, i) => does.slice(i + 1).forEach((q) => { if (over(p, q)) out.push('two buttons lie over each other'); })); }
    else if (document.getElementById('make').hidden && document.getElementById('title').hidden) for (const [a, c] of [['#shopHud', '#mini'], ['#shopHud', '#top'], ['#shopHud', '#shopDo'], ['#shopDo', '#top'], ['#shopDo', '#mini'], ['#shopDo', '#low'], ['#shopHud', '#low']]) if (over(box(a), box(c))) out.push(`${a} lies over ${c}`);
    return [...new Set(out)]; });
  const SMALL = { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true }, all = [[devices['iPhone 13'], 'zh-CN', NOOK], [SMALL, 'de-DE', NOOK], [SMALL, 'pt-BR', full(3)], [devices['iPhone 13 landscape'], 'fr-FR', FRONT], [{ viewport: { width: 568, height: 320 }, isMobile: true, hasTouch: true }, 'de-DE', full(2)], [DESK, 'fr-FR', full(4)], [devices['iPad Mini'], 'en-US', full(4)], [{ viewport: { width: 700, height: 620 } }, 'de-DE', FRONT]], only = process.env.ONLY;
  let next = 0; await Promise.all([0, 1, 2].map(async () => { for (let i; (i = next++) < all.length;) {
    if (only && !only.split(',').includes(String(i))) continue;
    const [device, locale, shop] = all[i], name = `${device.viewport.width}x${device.viewport.height} ${locale}`, bad = []; let page = await open(device, { locale, coins: 120 });
    const look = async (what) => { await page.waitForTimeout(150); for (const w of await wrong(page)) bad.push(`${what}: ${w}`); await shot(page, `fits-${i}-${what}`); };
    await look('title'); await click(page, 'ownShop'); await look('intro'); await page.context().close();
    page = await open(device, { locale, shop }); await click(page, 'ownShop'); await inside(page); await page.waitForTimeout(3400); await look('shut'); await click(page, 'shopPace'); await pass(page, 80); await page.waitForTimeout(3300); await look('open');
    await click(page, 'shopDesk'); for (const [n, what] of ['today', 'bills', 'shop', 'money'].entries()) { await page.evaluate((k) => document.getElementById('bookTabs').children[k].click(), n); await look(what); }
    await click(page, 'bookMake'); await making(page); await page.evaluate(() => { window.__maker.tab = 'game'; window.__maker.show(); }); await look('games'); await page.evaluate(() => { window.__maker.tab = 'goods'; window.__maker.show(); }); await look('goods');
    check(`${name}: everything fits`, !bad.length, bad.slice(0, 10).join(' | ')); await page.context().close();
  } }));
} };
const only = process.argv.slice(2);
for (const [name, f] of Object.entries(parts)) if (!only.length || only.includes(name)) await f().catch((e) => check(`${name} goes through`, false, e.stack));
await browser.close(); server.close();
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(+!!fails);
