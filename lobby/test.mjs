// bun lobby/test.mjs, after `bun build.mjs --lobby`: the lobby by touch, keyboard and gamepad, and every game from it and
// back. `look`, `steady`, `title`, `keys`, `power`, `walk`, `hands`, `together`, `den`, `near`, `server`, `crowd`, `talk` or `games` runs one part, `look 0 2` and `games 0 5` only some of the sizes or games, and `together tabs` or `together wires` one way, so
// that several can run side by side. `together` goes through the lines of the program for the computer too. `together app` is
// somebody at a computer and somebody with the phone app; it needs `bun build.mjs --app` and runs only when asked for.
import { addresses, makeWires } from '../desktop/wires.js';
import { makeNear } from '../desktop/near.js';
import { openHouse } from '../shared/online/house.ts';
import { chromium, devices } from '../shared/tools/browser.mjs';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { padIn, plug } from '../test/gamepad.mjs';
import { listGames } from './build.mjs';
import { CUT, MID, MIDZ, PLACES, SAYS, STAIRS, part as partOf } from './src/hall/plan.ts';
import { ROOM, SERVED } from '../shared/online/room.ts';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const GAMES = listGames(), [only, from = 0, to = 99] = process.argv.slice(2);
let fails = 0;
const check = (name, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || extra === '' ? '' : `  ${extra}`}`); };
const part = (name) => !only || only === name;
/** Whoever says nothing for 15 seconds is taken for gone, and a computer without a graphics card can need that long to build the hall. There a room waits six times as long, as everything else does. */
const patient = (p, b) => { if (!process.env.CI || p !== '/lobby.js') return b; const js = String(b), name = js.match(/\.heard>\(\w+\.in\?([\w$]+):4e4\)/)?.[1]; if (!name || !js.includes(`${name}=15e3`)) throw new Error('how long a room waits is not where it was: see SILENT in syndroo/lan'); return js.replace(`${name}=15e3`, `${name}=9e4`); };
const server = createServer((q, r) => {
  const p = q.url === '/' ? '/index.html' : q.url.split('?')[0];
  try { const b = patient(p, readFileSync(`dist/lobby${p}`)); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }).end(b); } catch { r.writeHead(404).end(); }
}).listen(0);
const URL = `http://localhost:${server.address().port}/`;
// The microphone is one that beeps, and nobody has to be asked for it.
const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const PHONE = 'iPhone 13', WIDE = 'iPhone 13 landscape', DESK = { viewport: { width: 1366, height: 768 } };
/** With a finger. Where a picture takes a second a button that is drawn anew with each of them never lies still for one. */
const hit = (page, what) => (process.env.CI ? page.evaluate((q) => document.querySelector(q).click(), what) : page.locator(what).tap());
/** All pages share one computer: on GitHub those that only wait draw twice a second, so that the one that builds its hall is not taken for gone. */
const rests = (on, ...pages) => process.env.CI && Promise.all(pages.map((p) => p.evaluate((on) => { const w = window; w.usual ??= w.requestAnimationFrame; w.requestAnimationFrame = on ? (f) => setTimeout(() => w.usual.call(w, f), 4000) : w.usual; }, on)));
/** How many pages at once. Each builds the hall, and a slow computer answers none of them until all are done. */
const LANES = process.env.CI ? [0, 1] : [0, 1, 2];
/** Opens the lobby and goes into its hall, or with `to` to 'title' or to the 'list' of all games. */
async function open(device, locale = 'en-US', before = async () => {}, { to = 'list', together = true, kept = { hero: 'badger', name: 'Tester', tint: 1 } } = {}) {
  const page = await (await browser.newContext({ ...(devices[device] ?? device), locale })).newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => check(`${page.url()} has no errors`, false, process.env.STACK ? e.stack : e.message));
  // As in the program for the computer and in the app. In a browser nobody finds anybody, see `title`.
  if (together) await page.addInitScript(() => { if (window.top === window) window.lobbyMeet = 'tabs'; });
  const more = await before(page);
  if (kept) await page.addInitScript((k) => { try { localStorage.lobby ??= JSON.stringify(k); } catch { /* The frame of a mod. */ } }, kept);
  await page.goto(URL);
  if (to === 'hall') { await ready(page); await press(page, '#enter', '#solo'); await page.waitForSelector('#hallway:not([hidden])'); }
  if (to === 'list') { await press(page, '#all'); await page.waitForSelector('#shelf:not([hidden])'); }
  return { page, more };
}
const ready = (page) => page.waitForFunction(() => !!window.__hall, null, { timeout: 30000 });
/** The hall knows at once who stands where, but what its buttons do follows with the next picture. */
const drawnTwice = (page) => page.evaluate(() => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f))));
const press = (page, ...ids) => page.evaluate((all) => { for (const i of all) document.querySelector(i).click(); }, ids);
/** A browser that cannot draw the hall. */
const NO_GL = () => { const was = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : was.call(this, k, ...a); }; };
const focus = (page) => page.evaluate(() => document.activeElement.id || document.activeElement.dataset.hero || document.activeElement.textContent);
const kept = (page) => page.evaluate(() => JSON.parse(localStorage.lobby));
const inGame = (page, id) => page.waitForFunction((i) => { const f = document.querySelector('iframe'); return f?.contentWindow?.location.pathname.endsWith(`/${i}.html`) && document.getElementById('wait').hidden; }, id);
const inList = (page) => page.waitForFunction(() => !document.querySelector('iframe') && !document.getElementById('shelf').hidden && !document.getElementById('shelf').inert);
/** Leafs to the page that a game is on. */
const leaf = (page, id) => page.evaluate((i) => { const e = document.getElementById(`go-${i}`), b = window.__book; for (let n = 0; n < 40; n++) b.turn(-1); for (let n = 0; n < 40 && e.hidden; n++) b.turn(1); }, id);
/** A screen with 120 pictures a second, for the games that open after this, and which of them a game really draws. */
const quickScreen = (page) => page.addInitScript(() => {
  if (window.top === window) return;
  let next = 1, at = 0; const asked = new Map(), draw = CanvasRenderingContext2D.prototype;
  Object.assign(window, { shown: 0, drew: 0, mark: false });
  window.requestAnimationFrame = (f) => { asked.set(next, f); return next++; };
  window.cancelAnimationFrame = (n) => asked.delete(n);
  for (const k of ['fillRect', 'drawImage', 'fill']) { const was = draw[k]; draw[k] = function (...a) { window.mark = true; return was.apply(this, a); }; }
  // Timers are too coarse for this many, so two of them follow each other when it is late.
  const from = performance.now(), go = () => { const now = performance.now(); if (now - from - at * 8.333 > 100) at = Math.floor((now - from) / 8.333); while (from + at * 8.333 <= now) { const all = [...asked.values()]; asked.clear(); window.mark = false; for (const f of all) f(from + at * 8.333); at++; window.shown++; if (window.mark) window.drew++; } setTimeout(go, 1); };
  go();
});
/** Out of 100 pictures of the screen, how many the game draws. */
const drawn = (frame) => frame.evaluate(async () => { const was = [window.shown, window.drew]; await new Promise((f) => setTimeout(f, 1500)); return Math.round((100 * (window.drew - was[1])) / (window.shown - was[0])); });
/** What a key does shows with the next picture. */
const shows = (page, what, state = 'visible') => page.waitForSelector(what, { state, timeout: 4000 }).then(() => true, () => false);

if (part('look')) await Promise.all([['iPhone 13', 'zh-CN'], ['iPhone SE', 'de-DE'], ['iPhone 13', 'fr-FR'], ['iPhone SE', 'pt-BR'], [WIDE, 'en-US'], [WIDE, 'de-DE'], [WIDE, 'fr-FR'], [DESK, 'fr-FR'], ['iPad Mini', 'pt-BR']].slice(+from, +to).map(async ([device, locale]) => {
  const { page } = await open({ ...(devices[device] ?? device), reducedMotion: 'reduce' }, locale, undefined, { to: 'title', kept: { hero: 'badger', name: 'WWWWWWWWWWWW', tint: 1 } }), name = `${locale} ${device.viewport ? 'computer' : device}`;
  /** Words that are cut off, things that need scrolling, and buttons that are small, covered or outside of the screen. */
  const wrong = () => page.evaluate(() => {
    const out = [], root = ['facts', 'talk', 'ask', 'help', 'luck', 'shop', 'pack', 'plan', 'board', 'drinks', 'bank', 'cast', 'set', 'title', 'modes', 'party', 'den', 'hallway', 'shelf', 'bye'].map((i) => document.getElementById(i)).find((e) => !e.hidden), on = (e) => e.getClientRects().length > 0;
    const say = (e) => e.id || e.getAttribute('aria-label') || e.textContent;
    for (const e of root.querySelectorAll('b,h1,h2,span,button,p,div')) {
      if (!on(e) || e.closest('#heads, svg')) continue;
      if (!e.matches('#games, #shelf .pages') && !e.closest('.card, #mateList, #denList') && !e.matches('#rows[data-tab=controls] .line > span') && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' && e.clientWidth) out.push(`cut: ${root.id} ${say(e)}`);
      if (e.matches('.tiles > *, .tiles b, #tell, #fact, .win, #denMid, #denGame, #denTell, #denList > *, #denGo, .tiles, #rows, .mid, #under, #askMid, #askGames button, #say, #tune, #mates, #phrases button') && e.scrollHeight > e.clientHeight + 1) out.push(`too high: ${root.id} ${say(e)}`);
    }
    const all = [...root.querySelectorAll('button, .tiles a, input:not([type=file])')].filter(on);
    for (const e of all) {
      const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, at = document.elementFromPoint(x, y);
      if (!e.closest('.tints') && (r.width < 42 || r.height < 42)) out.push(`small: ${root.id} ${say(e)} ${Math.round(r.width)}x${Math.round(r.height)}`);
      if (r.width < 34 || r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) out.push(`outside: ${root.id} ${say(e)}`);
      if (at && !e.contains(at) && !e.disabled && document.getElementById('toast').hidden) out.push(`covered: ${root.id} ${say(e)} by ${at.id || at.className}`);
    }
    return out;
  });
  const bad = [], look = async (what) => { await page.evaluate(() => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f)))); for (const w of await wrong()) bad.push(`${what} ${w}`); }, told = (what) => { check(`${name}: ${what}`, !bad.length, [...new Set(bad)].slice(0, 8).join(' | ')); bad.length = 0; };
  await look('title');
  await press(page, '#scores'); await look('an empty scoreboard'); await press(page, '#boardShut');
  await page.evaluate(([ids, rounds]) => { localStorage.scores = JSON.stringify({ rounds, totals: Object.fromEntries(ids.map((g, i) => [g, { n: 188, w: 88, l: i % 3 ? 88 : 0, d: i % 4 ? 0 : 12, row: 1, top: i % 2 ? 1 : 12, best: {} }])) }); }, [GAMES.map((g) => g.id), GAMES.map((g, i) => ({ g: g.id, t: 1.7e12 + i, r: ['won', 'lost', 'draw', 'done'][i % 4], u: ['place', 'points', 'wave', 'moves', 'score', 'level', 'time'][i % 7], n: i % 7 === 1 ? [123456] : [24, 24], s: 3599, h: 'croc' }))]);
  for (const way of ['All', 'Log']) { await press(page, '#scores', `#board${way}`); do await look(`scoreboard ${way} ${await page.locator('#board .dots').getAttribute('aria-label')}`); while (await page.evaluate(() => { const b = document.querySelector('#board .more'); if (b.disabled || b.hidden) return false; b.click(); return true; })); await press(page, '#boardShut'); }
  await press(page, '#scores', '#board .tiles button'); await look('one game on the scoreboard'); await press(page, '#boardShut');
  await press(page, '#enter'); await look('modes');
  await press(page, '#multi'); await look('party');
  for (const why of ['sameNet', 'unreachable']) if (why === 'unreachable') { await page.keyboard.type('zzzz'); await page.waitForTimeout(1700); await look('no such room'); }
  await press(page, '#party .back', '#shut');
  // The room without the hall: with nothing picked, with the longest name of a game, and with everybody in it.
  await press(page, '#together', '#host'); await page.waitForSelector('#den:not([hidden])'); await look('a room without the hall');
  await press(page, '#denGo'); await look('a game for the room'); await leaf(page, 'legion'); await press(page, '#go-legion'); await look('a game is picked');
  const long = GAMES.map((g) => g.id); for (const id of long) { await press(page, '#denPick'); await page.evaluate((i) => { const b = window.__book; for (let n = 0; n < 40; n++) b.turn(-1); for (let n = 0; n < 40 && document.getElementById(`go-${i}`).hidden; n++) b.turn(1); const e = document.getElementById(`go-${i}`); e.focus(); document.getElementById('start').click(); }, id); await look(`the room wants ${id}`); }
  await page.evaluate(() => { const [first, ...rest] = document.getElementById('denList').children; for (const e of rest) { e.innerHTML = first.innerHTML; e.disabled = false; e.classList.remove('free'); } const go = document.getElementById('denGo'); go.dataset.was = go.textContent; }); await look('a full room without the hall');
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/den-${name.replace(/\W+/g, '-')}.png` });
  for (const words of ['WWWWWWWWWWWW']) { await page.evaluate((w) => { const t = { 'zh-CN': '等 P8 {} 开始', 'de': 'Warten auf P8 {}', 'fr': 'En attente de P8 {}', 'pt-BR': 'Esperando P8 {}' }[document.documentElement.lang] ?? 'Waiting for P8 {}'; document.getElementById('denGo').textContent = t.replace('{}', w); document.getElementById('denLine').textContent = document.documentElement.lang === 'de' ? 'Hier spielen höchstens 4 zusammen. Die anderen warten auf die nächste Runde.' : 'Only 4 can play this together. The others wait for the next round.'; }, words); await look('waiting for somebody with a long name'); }
  await press(page, '#den .back', '#den .back'); await page.waitForSelector('#title:not([hidden])');
  told('the room without the hall fits');
  await press(page, '#enter');
  told('the title and the way in fit');
  await press(page, '#settings');
  for (let i = 1; i <= 5; i++) { await press(page, `#tabs > :nth-child(${i})`); await look(`settings ${i}`); }
  await press(page, '#tabs > :nth-child(1)', '#beast');
  const faces = await page.evaluate(() => { const seen = new Set(); for (let n = 0; n < 40; n++) { for (const b of document.querySelectorAll('#list button:not([hidden])')) seen.add(b.dataset.hero); const m = document.querySelector('#cast .more'); if (m.disabled) break; m.click(); } return seen.size; });
  await look('animals'); await press(page, '#cast .less'); await look('animals');
  await press(page, '#shut', '#done');
  told('the settings and the animals fit'); check(`${name}: all 72 animals can be leafed to`, faces === 72, faces);
  // Every page of the list, in every category.
  let seen = 0;
  for (const id of ['#all', '#mods']) {
    await press(page, id);
    for (let k = 1; k <= (id === '#all' ? 6 : 1); k++) {
      if (id === '#all') await press(page, `#kinds > :nth-child(${k})`);
      for (let n = 0; n < 40; n++) {
        for (const x of await page.locator('#games > :not([hidden])').all()) { await x.evaluate((e) => e.focus()); await look(`${id} ${k} page ${n + 1}`); if (id === '#all' && k === 1) seen++; }
        if (!(await page.evaluate(() => { const b = window.__book, was = b.page; b.turn(1); return b.page !== was; }))) break;
      }
    }
    await press(page, '#shelf .back');
  }
  told('the list and the mods fit');
  // The page about each game, with something to say about every one.
  await press(page, '#all');
  for (const { id } of GAMES) { await leaf(page, id); await page.evaluate((i) => { document.getElementById(`go-${i}`).focus(); document.getElementById('about').click(); }, id); if (!(await page.evaluate((i) => window.__told(i) && document.querySelectorAll('#factKeys > div').length > 0 && document.getElementById('factHow').textContent.length > 20, id))) bad.push(`nothing is said about ${id}`); await look(`about ${id}`); await press(page, '#facts .back'); }
  await press(page, '#shelf .back'); told('the pages about the games fit'); check(`${name}: every game is on one page`, seen === GAMES.length + 1, seen);
  // The cards in the hall, at every place.
  await ready(page);
  await press(page, '#enter', '#solo');
  await look('hall');
  await page.evaluate(() => document.querySelector('#mini').click()); await look('the map'); await press(page, '#planShut');
  for (const id of [...GAMES.map((g) => g.id), 'wheel', 'mirror', 'gifts', 'bank', 'scores', 'bar', 'sofa', 'sofa2', 'exit']) {
    await page.evaluate((i) => window.__hall.stand(i), id);
    await page.waitForFunction(() => !document.getElementById('sign').hidden);
    await look(id);
    const high = await page.evaluate(() => { const r = document.getElementById('sign').getBoundingClientRect(); return r.height / innerHeight; });
    if (high > 0.34) bad.push(`${id} takes ${high.toFixed(2)} of the height`);
  }
  await page.evaluate(() => { localStorage['byte-purse'] = JSON.stringify({ n: 1234567, c: 7654321, day: '', net: 0, next: 1, seats: {} }); window.__hall.stand('bank'); });
  await page.waitForFunction(() => document.querySelector('#sign:not([hidden]) b')?.textContent === document.getElementById('helpName').textContent);
  await press(page, '#play'); await look('the help desk'); await press(page, '#helpAsk'); await look('the games it finds'); await press(page, '#askShut', '#play', '#helpBank'); await look('exchange'); await press(page, '#flip', '#steps > :last-child'); await look('exchange, the other way'); await press(page, '#trade'); await look('exchanged'); await press(page, '#bankShut');
  await page.evaluate(() => window.__hall.stand('bar')); await page.waitForFunction(() => document.querySelector('#sign b').textContent !== document.getElementById('helpName').textContent);
  await press(page, '#play'); await look('drinks'); await press(page, '#cups button:nth-child(2)'); await look('a drink in the hand'); await press(page, '#gulp'); await look('a drink drunk');
  // A room, with as many in it as there can be.
  await press(page, '#meet'); await look('party, from the hall'); await press(page, '#host'); await page.waitForSelector('#room:not([hidden])'); await look('a room');
  await press(page, '#chatBtn'); await look('no lines yet');
  await page.evaluate(() => { document.getElementById('line').value = 'W '.repeat(60); document.getElementById('send').click(); }); for (let i = 0; i < 3; i++) await press(page, `#phrases > :nth-child(${i + 1})`); await look('lines');
  await press(page, '#talkTabs [data-tab=voice]'); await look('switches'); await press(page, '[data-set=textChat] button:last-child', '#talkTabs [data-tab=chat]'); await look('no writing'); await press(page, '#chatOn', '#talkTabs [data-tab=room]');
  await page.evaluate(() => { const l = document.getElementById('mateList'); for (let i = 0; i < 7; i++) { const b = document.createElement('button'); b.innerHTML = l.firstChild.innerHTML; l.append(b); } }); await look('a full room'); await press(page, '#talkLeave');
  // The wheel, the bag and the clothes, with everything in it and then with nothing.
  for (const full of [true, false]) {
    await page.evaluate((all) => { localStorage['byte-purse'] = JSON.stringify({ n: all ? 1234567 : 0, c: 0 }); localStorage['byte-kit'] = all ? JSON.stringify({ bag: Object.fromEntries(['burger', 'fries', 'granola', 'popcorn', 'fortune', 'plaster', 'battery', 'magnet', 'dice'].map((i) => [i, 9])), take: { food: 'popcorn', item: 'battery' } }) : '{}'; localStorage['hall-goods'] = JSON.stringify({ own: all ? ['crown', 'moustache', 'cape', 'space', 'medal', 'sweeper', 'cactus', 'pinwheel', 'clock', 'marble', 'clover'] : [], on: all ? { hat: 'crown', face: 'moustache', back: 'cape', coat: 'space', neck: 'medal', pal: 'sweeper' } : {}, bag: all ? Object.fromEntries(['confetti', 'rocket', 'soap', 'trail', 'balloon', 'board', 'big', 'small', 'drink1', 'drink2', 'drink3'].map((i) => [i, 88])) : {}, tickets: all ? 88 : 0, day: 'x', seen: 0, part: 0 }); }, full);
    await page.evaluate(() => window.__hall.stand('gifts')); await page.waitForFunction(() => window.__hall.here?.id === 'gifts' && !document.getElementById('sign').hidden); await drawnTwice(page); await press(page, '#play');
    for (const k of [1, 2, 3, 4, 5]) { await press(page, `#aisles > :nth-child(${k})`); for (let n = 0; n < 12; n++) { for (let i = 0; await page.evaluate((i) => { const e = document.querySelectorAll('#shopList > :not([hidden])')[i]; e?.focus(); return !!e; }, i); i++) await look(`shop ${full}`); if (!(await page.evaluate(() => { const b = document.querySelector('#shop .more'); if (b.disabled || b.hidden) return false; b.click(); return true; }))) break; } }
    await press(page, '#shopShut'); await page.evaluate(() => window.__hall.stand('slide')); await page.waitForFunction(() => window.__hall.here?.id === 'slide' && !document.getElementById('kit').hidden); await drawnTwice(page); await look(`the card ${full}`);
    await press(page, '#kit'); for (let i = 0; await page.evaluate((i) => { const e = document.querySelectorAll('#packRows button')[i]; e?.focus(); return !!e; }, i); i++) await look(`pack ${full}`);
    await press(page, '#packShut'); await page.evaluate(() => window.__hall.stand('wheel')); await page.waitForFunction(() => window.__hall.here?.id === 'wheel' && !document.getElementById('sign').hidden); await drawnTwice(page); await look('the wheel in the hall');
    await press(page, '#play'); await look(`wheel ${full}`);
    // One of each: something to wear with the most words, a tool, a drink, the big one.
    for (const [a, b] of full ? [[0.65, 0.9], [0.3, 0.99], [0.8, 0.9], [0.99, 0.5], [0.1, 0], [0.9, 0]] : [[0, 0]]) { await page.evaluate(([a, b]) => { const was = Math.random; let first = true; Math.random = () => (first ? (first = false, a) : b); document.getElementById('spin').click(); Math.random = was; }, [a, b]); await look('the wheel turns'); if (full) { await page.waitForSelector('#prize:not([hidden])', { timeout: 20000 }); await look(`won ${a}`); } }
    await press(page, '#luckShut'); await page.evaluate(() => window.__hall.stand('mirror')); await page.waitForFunction(() => window.__hall.here?.id === 'mirror' && !document.getElementById('sign').hidden); await drawnTwice(page); await page.waitForTimeout(300); await press(page, '#play'); await page.waitForSelector('#cast:not([hidden])');
    for (let k = 2; k <= 7; k++) { await press(page, `#slots > :nth-child(${k})`); for (let n = 0; n < 9; n++) { for (const x of await page.locator('#list .thing:not([hidden])').all()) { await x.evaluate((e) => e.focus()); await look(`clothes ${k} ${full}`); } if (!(await page.evaluate(() => { const b = document.querySelector('#cast .more'); if (b.disabled || b.hidden) return false; b.click(); return true; }))) break; } }
    await press(page, '#slots > :first-child', '#shut');
  }
  told('the wheel, the bag and the clothes fit');
  await press(page, '#cog'); await look('settings in the hall'); await press(page, '#done');
  told('the hall and its cards fit');
  await press(page, '#cog', '#setTitle', '#quit'); await look('bye'); told('so does the goodbye');
  await page.context().close();
}));

if (part('title')) {
  const jobs = [];
  jobs.push(async () => { // Somebody who has never been here.
    const { page } = await open(DESK, 'zh-CN', undefined, { to: 'title', kept: null });
    check('the first thing is the title, with nine things to do', (await page.locator('#menu button').allInnerTexts()).join() === '进入大厅,多人模式,开游戏厅,自定义主页,全部游戏（单人）,Mod,记分牌,设置,退出' && await page.locator('#hallway').isHidden());
    const k = await kept(page);
    check('there is a name already', k.name.length > 1 && k.name.length <= 12, k.name);
    for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowDown');
    check('keyboard: the arrows go down the menu', await focus(page) === 'mods', await focus(page));
    for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowUp'); await page.keyboard.press('Enter');
    { const { page: web } = await open(DESK, 'en-US', undefined, { to: 'title', together: false }); await ready(web); await press(web, '#enter'); check('in a browser one plays alone', await web.locator('#solo').isVisible() && await web.locator('#multi').isHidden() && await web.locator('#together').isHidden()); await press(web, '#solo'); await web.evaluate(() => window.__hall.stand('bank')); await web.waitForSelector('#sign:not([hidden])'); await press(web, '#play'); check('and the help desk says where it goes with others', /computer or phone app/.test(await web.locator('#helpMeet').innerText()) && await web.locator('#meet').isHidden()); await web.context().close(); }
    check('keyboard: first it asks alone or together', await shows(page, '#modes') && await focus(page) === 'solo');
    await page.locator('#modes .name button').click();
    const other = (await kept(page)).name;
    check('the dice make another name', other !== k.name && await page.locator('#modes .name input').inputValue() === other, other);
    await page.locator('#modes .name input').fill('  小  明<b>x</b>1234567');
    check('a name is at most 12 letters', (await kept(page)).name === '小 明<b>x</b>1' || (await kept(page)).name.length === 12, (await kept(page)).name);
    await page.locator('#modes .tints button').nth(3).click();
    await page.locator('#solo').click();
    await ready(page);
    await page.waitForFunction(() => document.querySelector('#heads span')?.style.transform);
    check('in the hall the name is over the head, with P1', (await page.locator('#heads span').innerText()).replace(/\s+/, ' ') === `P1${(await kept(page)).name}` || (await page.locator('#heads b').innerText()) === 'P1', await page.locator('#heads span').innerText());
    check('in the colour one took', await page.evaluate(() => window.__hall.tint) === 3 && await page.locator('#heads b').evaluate((e) => getComputedStyle(e).color) === 'rgb(95, 208, 104)');
    check('the bytes and the name are at the top right, and nothing at the left', await page.evaluate(() => { const r = document.getElementById('top').getBoundingClientRect(); return r.right > innerWidth - 50 && r.top < 30 && r.left > innerWidth / 2; }) && await page.locator('#self .bytes i').first().innerText() === '30');
    check('the cog has no words', await page.locator('#cog').innerText() === '' && await page.locator('#cog').getAttribute('aria-label') === '设置');
    await page.keyboard.press('Escape');
    check('keyboard: Escape opens the settings', await shows(page, '#set'));
    await page.keyboard.press('Escape');
    await page.evaluate(() => window.__hall.stand('mirror'));
    await page.waitForFunction(() => document.querySelector('#sign b').textContent === '试衣间');
    await page.keyboard.press('e');
    check('the mirror changes the name and the colour too', await shows(page, '#cast .name input') && await shows(page, '#cast .tints'));
    await page.locator('#cast .tints button').nth(6).click(); await page.locator('#cast input').fill('Neo'); await page.locator('#shut').click();
    await page.waitForFunction(() => document.querySelector('#heads i').textContent === 'Neo');
    check('and it shows at once', await page.evaluate(() => window.__hall.tint) === 6 && await page.locator('#self b').innerText() === 'Neo');
    await press(page, '#cog', '#setTitle', '#quit');
    check('leaving says goodbye', await shows(page, '#bye'));
    await page.context().close();
  });
  jobs.push(async () => { // The settings.
    const { page } = await open(DESK, 'en-US', undefined, { to: 'title' });
    await press(page, '#settings');
    await page.locator('[data-set=lang] button').last().click();
    check('settings: the language changes at once', await page.evaluate(() => document.documentElement.lang) === 'fr' && await page.locator('#done span').innerText() === 'Retour');
    const own = () => page.evaluate(() => [...document.querySelectorAll('#tabs button, #rows .line > span')].map((e) => e.textContent).join('|'));
    const french = await own();
    check('settings: and so do its own words, with the focus where it was', /Langue/.test(french) && !/Language|Player|Reset/.test(french) && await page.evaluate(() => document.activeElement === document.querySelector('[data-set=lang]').lastElementChild), french);
    await page.keyboard.press('Enter');
    check('settings: with a key as well', await page.evaluate(() => document.documentElement.lang) === 'de' && /Sprache/.test(await own()), await own());
    await page.locator('[data-set=lang] button').first().click();
    await page.locator('[data-set=lang] button').first().click();
    await press(page, '#tabs > :nth-child(2)');
    for (let i = 0; i < 6; i++) await page.locator('[data-set=music] button').first().click();
    for (let i = 0; i < 5; i++) await page.locator('[data-set=gamesLoud] button').first().click();
    check('settings: how loud things are', (await kept(page)).music === 0 && (await kept(page)).games === 5 && await page.evaluate(() => !window.__band.playing));
    await page.locator('[data-set=music] button').last().click();
    check('settings: with music there is a band', await page.evaluate(() => window.__band.playing));
    await press(page, '#tabs > :nth-child(3)');
    await page.locator('[data-does=up][data-pad="0"]').click(); await page.keyboard.press('i');
    await page.locator('[data-does=play][data-pad="0"]').click(); await page.keyboard.press('l');
    let k = (await kept(page)).keys;
    check('settings: other keys, and none twice', k.up === 'KeyI' && k.play === 'KeyL' && k.list === 'KeyE', JSON.stringify(k));
    await page.locator('[data-does=left][data-pad="0"]').click(); await page.keyboard.press('ArrowLeft');
    check('settings: the arrows stay what they are', (await kept(page)).keys.left === 'KeyA' && await shows(page, '#toast'));
    await page.keyboard.press('Escape');
    check('settings: Escape only gives up asking', await page.locator('#set').isVisible());
    await press(page, '#tabs > :nth-child(4)');
    await page.locator('[data-set=shadows] button').last().click();
    await page.locator('[data-set=zoom] button').last().click();
    await page.locator('[data-set=tags] button').last().click();
    k = await kept(page);
    check('settings: the picture', !k.shadows && k.zoom === 'far' && !k.tags);
    await press(page, '#done', '#enter', '#solo');
    await ready(page);
    await page.waitForTimeout(600);
    check('settings: no names, then', await page.locator('#heads').isHidden());
    const door = () => page.evaluate(() => { const h = window.__hall, [x, z] = h.where('exit'); return Math.hypot(h.me.x - x, h.me.z - z) < 0.5 && document.getElementById('sign').hidden; });
    check('one comes in at the door, and is not asked to leave again', await door());
    await page.evaluate(() => window.__hall.stand('siege')); await press(page, '#cog', '#setTitle', '#enter', '#solo'); await page.waitForTimeout(300);
    check('and at the door again the next time', await door());
    const z = await page.evaluate(() => window.__hall.me.z);
    await page.keyboard.down('i'); await page.waitForTimeout(600); await page.keyboard.up('i');
    check('the new key walks in the hall', await page.evaluate(() => window.__hall.me.z) < z - 0.8);
    // The games know nothing of it, and still do as they are told.
    await page.evaluate(() => { location.hash = 'escape'; });
    await inGame(page, 'escape');
    const inside = await page.evaluate(() => {
      // The game's own page of controls says which keys walk there, and is opened and closed with O.
      const w = document.querySelector('iframe').contentWindow, o = () => w.document.body.dispatchEvent(new w.KeyboardEvent('keydown', { code: 'KeyO', key: 'o', bubbles: true, cancelable: true }));
      o(); const got = ['up', 'left', 'down', 'right'].map((a) => w.document.querySelector(`[data-guide] [data-ask="${a}"]`)?.textContent); o();
      return { got: got.join(), own: w.ownTune };
    });
    check('in a game that key walks too', inside.got === 'I,A,S,D', inside.got);
    check('and its own settings see to how loud it is, see test/settings.mjs', inside.own === true);
    const leave = async () => { await page.evaluate(() => history.back()); await page.waitForFunction(() => !document.querySelector('iframe')); };
    await leave();
    // The tide has no such settings, so there the lobby turns everything down.
    await page.evaluate(() => { location.hash = 'tide'; });
    await inGame(page, 'tide');
    const loud = await page.evaluate(async () => {
      const w = document.querySelector('iframe').contentWindow, c = new w.OfflineAudioContext(1, 4410, 44100), s = c.createConstantSource(); s.connect(c.destination); s.start();
      return (await c.startRendering()).getChannelData(0)[2000];
    });
    check('and a game without is as loud as it was set', Math.abs(loud - 0.25) < 0.01, loud);
    await leave();
    await press(page, '#cog', '#reset');
    k = await kept(page);
    check('settings: all of it can be as it was, but for the name', k.keys.up === 'KeyW' && k.shadows && k.games === 10 && k.name === 'Tester');
    await page.context().close();
  });
  jobs.push(async () => { // Mods.
    const { page } = await open(DESK, 'de-DE', undefined, { to: 'title' });
    await press(page, '#mods');
    check('the mods are there', await page.locator('#games > :visible').count() === 4 && await page.locator('#kinds').isHidden());
    await page.locator('#go-mod-static-coil').click();
    await inGame(page, 'mod');
    const field = page.frameLocator('iframe').frameLocator('iframe');
    check('a mod starts in a frame of its own', await field.locator('body').waitFor({ timeout: 15000 }).then(() => true, () => false) && await page.evaluate(() => document.querySelector('iframe').contentDocument.querySelector('iframe').sandbox.value) === 'allow-scripts');
    await page.waitForTimeout(1200);
    check('without complaint', await page.frameLocator('iframe').locator('#note').isHidden(), await page.frameLocator('iframe').locator('#note').innerText().catch(() => ''));
    await page.evaluate(() => history.back()); await page.waitForTimeout(300);
    check('one step back only warns', await page.locator('iframe').count() === 1);
    // The second counts for a few seconds. Where the page stood still for longer, it is the first again.
    for (let i = 0; i < 4 && await page.locator('iframe').count(); i++) { await page.evaluate(() => history.back()); await page.waitForFunction(() => !document.querySelector('iframe'), null, { timeout: 2000 }).catch(() => {}); }
    await inList(page);
    check('the next one leads back to the mods', await focus(page) === 'go-mod-static-coil', await focus(page));
    await page.setInputFiles('#own', { name: 'mine.json', mimeType: 'application/json', buffer: Buffer.from(readFileSync('games/city/mods/double-tide/mod.json', 'utf8').replace('double-tide', 'mine')) });
    await inGame(page, 'mod'); await page.waitForTimeout(1500);
    check('a mod of one’s own runs', await page.frameLocator('iframe').locator('#note').isHidden());
    await page.evaluate(() => { history.back(); setTimeout(() => history.back(), 300); });
    await inList(page);
    await page.setInputFiles('#own', { name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"api":1}') });
    await inGame(page, 'mod');
    check('a broken one says what is wrong', await page.frameLocator('iframe').locator('#note').waitFor({ timeout: 8000 }).then(() => true, () => false));
    await page.context().close();
  });
  jobs.push(async () => { // One's points, the wardrobe before the hall, the keys below and the way into a game.
    const { page } = await open(DESK, 'zh-CN', undefined, { to: 'title' }), purse = () => page.evaluate(() => JSON.parse(localStorage['byte-purse'])), pressed = (s) => page.locator(`${s} [aria-pressed=true]`).innerText();
    check('the title says what one has', await page.locator('#wealth .bytes i').allInnerTexts().then((t) => t.join()) === '30,0');
    check('and which keys there are', await page.locator('#title .key').allInnerTexts().then((t) => t.join('|').replace(/\s+/g, '')) === '↑↓←→选择|↵确定');
    await page.click('#wealth'); check('and leads to the exchange', await shows(page, '#bank')); await page.keyboard.press('Enter');
    check('Enter exchanges', (await purse()).c === 30 && await page.locator('#wealth .bytes i').nth(1).innerText() === '30', JSON.stringify(await purse()));
    await page.keyboard.press('Escape'); await page.click('#settings'); await page.click('#wipe');
    check('one press resets nothing yet', (await purse()).c === 30 && await page.locator('#wipe').innerText() === '再按一次，全部重置');
    await page.keyboard.press('ArrowUp'); await page.waitForFunction(() => document.getElementById('wipe').innerText === '重置点数', null, { timeout: 3000 }).catch(() => {}); check('and whoever goes elsewhere has not agreed', await page.locator('#wipe').innerText() === '重置点数');
    await page.click('#wipe'); await page.keyboard.press('Enter'); check('the second press does', (await purse()).c === 0 && (await purse()).n === 30, JSON.stringify(await purse()));
    await page.keyboard.press('e'); check('keyboard: E goes to the next page of the settings', await pressed('#tabs') === '声音'); await page.keyboard.press('q');
    await page.keyboard.press('Escape'); await page.click('#enter');
    await page.locator('#list [data-hero=fox]').click(); check('before the hall one chooses an animal', (await kept(page)).hero === 'fox');
    await page.keyboard.press('e'); await shows(page, '#modes [data-id=cone]'); check('keyboard: and clothes, as at the mirror', await pressed('#slots') === '帽子' && await page.locator('#fitName').innerText() !== '');
    check('keyboard: alone and together have a key of their own, and the row below names both', await page.locator('#modes :is(#solo, #multi, #askWay) .cap').allInnerTexts().then((t) => t.join()) === '1,2,1,2'); await page.click('#askWay'); check('the button below leads back to them', await focus(page) === 'solo', await focus(page));
    await page.keyboard.press('2'); check('keyboard: 2 is together', await shows(page, '#party')); await page.keyboard.press('Escape'); await page.keyboard.press('1'); check('keyboard: 1 is alone', await shows(page, '#hallway')); await page.keyboard.press('Escape'); await page.click('#setTitle'); await page.click('#enter'); await page.keyboard.press('e');
    await page.locator('#list > :not([hidden])').first().focus(); await page.keyboard.press('ArrowLeft'); check('keyboard: so does going left from the first page', await focus(page) === 'solo', await focus(page));
    await page.keyboard.press('q'); await page.waitForTimeout(400); const one = await page.locator('#list > :not([hidden])').first().getAttribute('data-hero');
    await page.keyboard.press('x'); const slides = await page.evaluate(async () => [(await new Promise(requestAnimationFrame), document.querySelectorAll('#list .going').length > 0), parseFloat(document.querySelectorAll('#list > :not([hidden])')[0].style.translate) > 0].join()); check('keyboard: X turns the page, which slides', slides === 'true,true' && await page.locator('#list > :not([hidden])').first().getAttribute('data-hero') !== one, slides);
    check('and nothing is left of the old one', await page.waitForFunction(() => !document.querySelector('#list .going, .slides')).then(() => true, () => false));
    await page.keyboard.press('z'); check('keyboard: Z turns it back', await page.locator('#list > :not([hidden])').first().getAttribute('data-hero') === one);
    await page.keyboard.press('Escape'); await page.click('#scores'); await page.keyboard.press('e'); check('keyboard: E also on the scoreboard', await pressed('#board') === '历史'); await page.keyboard.press('Escape');
    await page.click('#mods'); await page.keyboard.press('i'); check('keyboard: I tells about a mod', await shows(page, '#facts')); await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
    await page.click('#all'); await page.waitForFunction(() => window.__hall);
    await page.evaluate(() => { window.seen = []; new MutationObserver(() => window.seen.push(Number(document.getElementById('load').getAttribute('aria-valuenow')))).observe(document.getElementById('load'), { attributeFilter: ['aria-valuenow'] }); });
    await page.locator('#go-escape').click(); await inGame(page, 'escape');
    const seen = await page.evaluate(() => window.seen); check('a bar shows how a game loads, and never goes back', seen.length > 2 && seen.at(-1) === 100 && seen.every((n, i) => !i || n >= seen[i - 1]), seen.join());
    await page.evaluate(() => history.back()); await inList(page); check('the bar on the way back is gone soon', await page.waitForFunction(() => document.getElementById('veil').hidden, null, { timeout: 3000 }).then(() => true, () => false));
    await page.locator('#go-escape').click(); await page.waitForTimeout(120); await page.keyboard.press('Escape'); await page.waitForTimeout(700); check('one can turn back on the way into a game', await page.locator('iframe').count() === 0 && await page.locator('#shelf').isVisible() && await page.evaluate(() => !document.body.classList.contains('opening')));
    await page.context().close();
  });
  for (const kind of ['xbox', 'switch']) jobs.push(async () => {
    const { page, more: pad } = await open(DESK, 'en-US', (p) => plug(p, kind), { to: 'title' }), [yes, no] = kind === 'switch' ? ['east', 'south'] : ['south', 'east'];
    await pad.press('down', 'down', 'down', 'down', 'down', 'down', 'down');
    check(`${kind}: the cross goes down the menu`, await focus(page) === 'settings', await focus(page));
    await pad.press(yes, 'r1', 'r1');
    check(`${kind}: the shoulders turn the pages of the settings`, await page.locator('#tabs [aria-pressed=true]').innerText() === 'Controls');
    await page.locator('[data-does=play][data-pad="1"]').focus();
    await pad.press(yes); await pad.press('r2');
    check(`${kind}: another button plays`, (await kept(page)).pads.play === 'r2' && await page.locator('[data-does=play][data-pad="1"]').innerText() === (kind === 'switch' ? 'ZR' : 'RT'), JSON.stringify((await kept(page)).pads));
    await pad.press('l1', 'down');
    await page.locator('[data-set=music] button').last().focus();
    await pad.press(yes);
    check(`${kind}: and one can turn things up`, (await kept(page)).music === 6);
    await pad.press(no);
    check(`${kind}: one button goes back`, await page.locator('#set').isHidden() && await focus(page) === 'settings', await focus(page));
    await page.locator('#enter').focus();
    await pad.press(yes);
    check(`${kind}: the keys below are its buttons`, await page.locator('#robe .cap:visible').allInnerTexts().then((t) => t.join()) === (kind === 'switch' ? 'X,−,L,R,ZL,ZR,B,X,−,A' : 'Y,⧉,LB,RB,LT,RT,B,Y,⧉,A'), await page.locator('#robe .cap:visible').allInnerTexts().then((t) => t.join()));
    const first = await page.locator('#list > :not([hidden])').first().getAttribute('data-hero'); await pad.press('r2'); check(`${kind}: the triggers turn the page of animals`, await page.locator('#list > :not([hidden])').first().getAttribute('data-hero') !== first); await pad.press('l2', 'r1'); check(`${kind}: and the shoulders go on to the clothes`, await page.locator('#slots [aria-pressed=true]').innerText() === 'Head', await page.locator('#slots [aria-pressed=true]').innerText()); await pad.press('l1');
    await page.locator('#list > :not([hidden])').last().focus(); await pad.press('view'); check(`${kind}: from the clothes one button is together`, await shows(page, '#party'));
    await pad.press(no); await pad.press('north'); check(`${kind}: and another is alone`, await shows(page, '#hallway')); await press(page, '#cog', '#setTitle', '#enter', '#multi');
    await page.locator('#pads button').first().focus();
    await pad.press(yes, 'right', yes);
    check(`${kind}: a code can be put in with it`, await page.locator('#code').innerText().then((t) => t.replace(/\s/g, '').startsWith('BC')), await page.locator('#code').innerText());
    await pad.press(no, no);
    check(`${kind}: and back to the title`, await page.locator('#title').isVisible());
    await page.context().close();
  });
  for (const [device, locale] of [['iPhone SE', 'pt-BR'], ['iPhone SE', 'fr-FR'], [PHONE, 'fr-FR'], [WIDE, 'de-DE']]) jobs.push(async () => { // A phone with a gamepad has the most to show in the least room.
    const { page, more: pad } = await open(device, locale, (p) => plug(p, 'xbox'), { to: 'title' });
    await press(page, '#enter'); await pad.press('r1'); await page.waitForTimeout(400); await page.locator('#list > :not([hidden])').last().focus(); await page.waitForTimeout(200);
    const bad = await page.evaluate(() => [...document.querySelectorAll('#robe .sorts button, #list > *, #robe .deck button, #robe .deck span')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.left < 0 || r.right > innerWidth || r.bottom > innerHeight || (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline')); }).map((e) => e.textContent || e.id));
    const over = await page.evaluate(() => ['solo', 'multi'].filter((i) => { const b = document.getElementById(i), r = document.createRange(); r.selectNodeContents(b.querySelector('b')); const c = b.querySelector('.cap').getBoundingClientRect(), w = r.getBoundingClientRect(); return !c.width || w.right > c.left; }));
    check(`${device} with a gamepad: the row below the clothes fits, and the keys beside the words above`, !bad.length && !over.length, [...bad, ...over].join(' | '));
    await pad.press('view'); check(`${device} with a gamepad: and one button is together`, await shows(page, '#party'));
    await page.context().close();
  });
  jobs.push(async () => { // A finger.
    const { page } = await open(PHONE, 'zh-CN', undefined, { to: 'title' });
    await page.tap('#settings'); await page.tap('#tabs > :nth-child(4)'); await page.tap('[data-set=calm] button:last-child'); await page.tap('#done');
    check('phone: a setting', (await kept(page)).calm === true);
    await page.tap('#enter'); await page.tap('#modes .tints button:nth-child(1)'); await page.tap('#modes .name button');
    await page.tap('#list > :not([hidden])'); await page.tap('#slots > :nth-child(2)'); check('phone: alone and together stay in reach of a finger', await page.locator('#solo').isVisible() && await page.locator('#multi').isVisible() && await page.locator('#askWay').isHidden()); await page.tap('#solo');
    await ready(page);
    await page.tap('#cog');
    check('phone: the cog opens the settings', await shows(page, '#set'));
    await page.tap('#setTitle');
    check('phone: and leads back to the title', await shows(page, '#title'));
    await page.context().close();
  });
  await Promise.all(LANES.map(async () => { for (let f; (f = jobs.shift());) await f(); }));
}

// Whether the dots below are there changes the room for the tiles, and that once changed back how many pages there are, for ever.
// What has a key of its own shows it, no key is there twice, and pressing it does it, with the keys and with a gamepad.
if (part('keys')) await Promise.all([false, true].map(async (pads) => {
  const { page, more: pad } = await open(DESK, 'en-US', async (p) => (pads ? plug(p, 'xbox') : null), { to: 'title' }), name = pads ? 'gamepad' : 'keys';
  const hit = async (key, button) => { if (pads) await pad.press(button); else await page.keyboard.press(key); await page.waitForTimeout(120); };
  const here = () => page.evaluate(() => [...document.querySelectorAll('.screen:not([hidden]),.full:not([hidden])')].filter((e) => !e.inert && e.checkVisibility()).at(-1)?.id);
  const caps = () => page.evaluate(() => { const top = [...document.querySelectorAll('.screen:not([hidden]),.full:not([hidden])')].filter((e) => !e.inert && e.checkVisibility()).at(-1); return [...top.querySelectorAll('[data-cap],button .cap')].filter((e) => e.checkVisibility() && !e.closest('#askWay')).map((e) => e.dataset.cap ?? e.textContent).filter(Boolean); });
  const clean = async (what) => { const all = await caps(), twice = all.filter((c, i) => all.indexOf(c) !== i && !/^(Esc|B)$/.test(c)); check(`${name}: no key is there twice ${what}`, all.length > 1 && !twice.length, JSON.stringify(all)); };
  if (pads) await pad.press('down');
  await clean('on the title');
  const bare = await page.$$eval('#title button', (all) => all.filter((b) => b.checkVisibility() && !b.dataset.cap).map((b) => b.id));
  check(`${name}: all of the title have one`, !bare.length, bare.join());
  for (const [key, button, to] of [['KeyU', 'view', 'set'], ['KeyR', 'r1', 'board'], ['KeyB', 'r2', 'bank'], ['KeyO', 'l3', 'books'], ['KeyL', 'west', 'shelf'], ['KeyY', 'north', 'shelf'], ['KeyT', 'l2', 'party'], ['KeyF', 'menu', 'modes']]) {
    await hit(key, button); check(`${name}: ${key} or ${button} on the title leads to ${to}`, await here() === to, await here());
    await clean(`on ${to}`);
    if (to === 'modes') { const tint = () => page.$eval('#robe .tints [aria-pressed=true]', (b) => b.dataset.tint), was = await tint(); await hit('KeyB', 'r3'); check(`${name}: the next colour`, await tint() !== was); const n = () => page.$eval('#robe .name input', (i) => i.value), old = await n(); await hit('KeyV', 'l3'); check(`${name}: another name`, await n() !== old); }
    if (to === 'set') { const l = () => page.evaluate(() => document.documentElement.lang), was = await l(); await hit('Digit1', 'l2'); check(`${name}: the first line goes one further`, await l() !== was); for (let i = 0; i < 8 && await l() !== was; i++) await hit('Digit1', 'l2'); }
    await hit('Escape', 'east'); check(`${name}: and back`, await here() === 'title', await here());
  }
  await hit('KeyT', 'l2'); await hit('Digit1', 'north'); await page.waitForSelector('#den:not([hidden])'); await page.waitForTimeout(150);
  await clean('in a room'); await hit('KeyG', 'menu'); check(`${name}: a game for the room`, await here() === 'shelf', await here());
  await page.context().close();
}));
if (part('steady')) {
  const sizes = [360, 384, 393, 412, 430].flatMap((width) => Array.from({ length: 16 }, (_, i) => ({ width, height: 600 + i * 22 }))).concat([640, 740, 800, 915].flatMap((width) => [320, 340, 360, 384, 412].map((height) => ({ width, height }))));
  /** Which of the kinds in front do not come to rest at this size. */
  const restless = (page, tabs, root) => page.evaluate(async ([t, r]) => {
    const frames = async (n) => { while (n--) await new Promise((f) => requestAnimationFrame(f)); }, box = document.querySelector(`${r} .tiles`), out = [];
    for (const b of document.querySelectorAll(t)) {
      b.click(); await frames(4);
      let n = 0; const m = new MutationObserver(() => n++); m.observe(box, { attributes: true, attributeFilter: ['style'] });
      await frames(6); m.disconnect();
      const all = [...box.children].filter((e) => !e.hidden && e.offsetWidth), low = Math.max(...all.map((e) => e.getBoundingClientRect().bottom));
      if (n) out.push(`${b.innerText.trim()} changes`);
      else if (low > box.getBoundingClientRect().bottom + 1) out.push(`${b.innerText.trim()} is cut off`);
    }
    return out;
  }, [tabs, root]);
  const walk = async (name, device, all, tabs, root, to, go = async () => {}) => {
    const { page } = await open({ ...device, reducedMotion: 'reduce' }, 'zh-CN', undefined, { to }), bad = [];
    await go(page);
    for (const s of all) { await page.setViewportSize(s); for (const w of await restless(page, tabs, root)) bad.push(`${s.width}x${s.height} ${w}`); }
    check(`${name}: every kind comes to rest, at ${all.length} sizes`, !bad.length, `${bad.length}: ${bad.slice(0, 12).join(', ')}`);
    await page.context().close();
  };
  const all = [...[0, 1, 2, 3].map((i) => () => walk(`phone ${i + 1}`, devices['Pixel 7'], sizes.filter((_, n) => n % 4 === i), '#kinds button', '#shelf', 'list')), () => walk('computer', { viewport: { width: 1366, height: 768 } }, [[1024, 600], [1280, 720], [1366, 768], [1920, 1080]].map(([width, height]) => ({ width, height })), '#kinds button', '#shelf', 'list')];
  // Each of them builds the hall first. Five at once keep a slow computer busy for a minute before any of them answers.
  await Promise.all(Array.from({ length: process.env.CI ? 2 : 5 }, async () => { for (let f; (f = all.shift());) await f(); }));
}

/** What preload.cjs of the program for the computer gives a page, from the same wires.js. */
async function wired(page) {
  const w = makeWires((e) => void page.evaluate((x) => { for (const f of window.wireEars ?? []) f(x); }, e).catch(() => {}), addresses().length ? undefined : () => ['127.0.0.1']);
  page.on('close', () => w.drop());
  await page.exposeFunction('wireDo', (what, given) => w[what](...given));
  await page.addInitScript(() => {
    if (window.top !== window) return;
    const ears = window.wireEars = new Set(), ask = (what) => (...given) => window.wireDo(what, given);
    window.lobbyWires = { addresses: ask('addresses'), listen: ask('listen'), dial: ask('dial'), send: ask('send'), close: ask('close'), on(f) { ears.add(f); return () => ears.delete(f); } };
  });
}
if (part('power')) {
  const jobs = [];
  const set = (page) => kept(page).then((k) => [k.most, k.fine, k.doze].join());
  const row = (page, n) => page.locator(`#rows > :nth-child(${n}) button`).last();
  jobs.push(async () => { // By mouse and keyboard, and what comes of it in a game.
    const { page } = await open({ ...DESK, deviceScaleFactor: 2 }, 'en-US', quickScreen, { to: 'title' });
    const slide = () => page.frames().find((f) => /games\/slide/.test(f.url()));
    const play = async () => {
      await ready(page); await page.evaluate(() => { location.hash = 'slide'; }); await inGame(page, 'slide');
      await slide().locator('#start').click(); await page.waitForTimeout(500);
      const got = { drawn: await drawn(slide()), sharp: await slide().evaluate(() => Math.max(...[...document.querySelectorAll('canvas')].map((c) => c.width)) / innerWidth) };
      await page.goto('about:blank');
      return got;
    };
    const before = await play();
    check('power: nothing is held back until somebody asks for it', before.drawn > 90 && before.sharp === 2, JSON.stringify(before));
    await page.goto(URL); await press(page, '#settings', '#tabs > :nth-child(5)');
    check('power: the page has its three rows', (await page.locator('#rows .line > span').allInnerTexts()).join('|') === 'Frame rate, solo|Game sharpness|Hall rests when idle', (await page.locator('#rows').innerText()));
    await row(page, 1).click();
    await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
    check('power: mouse and keyboard set them', await set(page) === '60,1.5,true', await set(page));
    await press(page, '#done'); const after = await play();
    check('power: alone, a game draws half as often on a quick screen, and less sharp', after.drawn > 40 && after.drawn < 60 && after.sharp === 1.5, JSON.stringify(after));
    await page.goto(URL); await press(page, '#settings', '#reset');
    check('power: and all of it can be as it was', await set(page) === '0,2,false', await set(page));
    await page.context().close();
  });
  jobs.push(async () => { // By touch, in every language. A phone saves power until somebody does not want it.
    for (const [locale, name] of [['zh-CN', '省电'], ['fr-FR', 'Énergie'], ['de-DE', 'Energie'], ['pt-BR', 'Energia']]) {
      const { page } = await open(PHONE, locale, undefined, { to: 'title' });
      const first = await set(page);
      await page.locator('#settings').tap(); await page.locator('#tabs > :nth-child(5)').tap();
      for (const n of [1, 2, 3]) await row(page, n).tap();
      check(`power: a phone begins with it, and by touch all three can be changed, in ${locale}`, first === '60,2,true' && await set(page) === '0,1.5,false' && await page.locator('#tabs > :nth-child(5)').innerText() === name, `${first} then ${await set(page)}`);
      if (locale === 'zh-CN') {
        await page.reload(); check('power: what was chosen is still there the next time', await set(page) === '0,1.5,false', await set(page));
        await press(page, '#settings', '#reset'); check('power: a reset on a phone brings it back', await set(page) === '60,2,true', await set(page));
      }
      await page.context().close();
    }
  });
  jobs.push(async () => { // Who begins with what.
    for (const [what, device, was, want] of [
      ['a tablet begins with it too', 'iPad Mini', {}, '60,2,true'], ['a phone that was here before there was such a thing', PHONE, { music: 3, shadows: false }, '60,2,true'],
      ['one thing that was chosen on a phone stays', PHONE, { most: 0 }, '0,2,true'], ['a computer begins without', DESK, {}, '0,2,false'], ['what was chosen on a computer stays', DESK, { most: 60 }, '60,2,false'],
    ]) {
      const { page } = await open(device, 'en-US', undefined, { to: 'title', kept: { hero: 'badger', name: 'Tester', tint: 1, ...was } });
      check(`power: ${what}`, await set(page) === want, await set(page));
      await page.context().close();
    }
    const { page } = await open(PHONE, 'en-US', undefined, { to: 'title' });
    await ready(page); await page.evaluate(() => { location.hash = 'slide'; }); await inGame(page, 'slide');
    const sharp = await page.frames().find((f) => /games\/slide/.test(f.url())).evaluate(() => Math.max(...[...document.querySelectorAll('canvas')].map((c) => c.width)) / innerWidth);
    check('power: and a game on a phone is as sharp as ever', Math.abs(sharp - 2) < 0.01, sharp);
    await page.context().close();
  });
  jobs.push(async () => { // With a gamepad.
    const { page, more: pad } = await open(DESK, 'en-US', (p) => plug(p, 'xbox'), { to: 'title' });
    await ready(page); await pad.press('down'); await page.evaluate(() => document.getElementById('settings').focus()); await pad.press('south');
    for (let i = 0; i < 4; i++) await pad.press('r1');
    check('power: the shoulders of a gamepad turn to it', await page.locator('#rows').getAttribute('data-tab') === 'power');
    await pad.press('down'); await pad.press('right'); await pad.press('south');
    for (const _ of [1, 2]) { await pad.press('down'); await pad.press('south'); }
    check('power: and set it', await set(page) === '60,1.5,true', `${await set(page)} ${await focus(page)}`);
    await page.context().close();
  });
  jobs.push(async () => { // The hall while another window is in front.
    const { page } = await open({ viewport: { width: 640, height: 400 } }, 'en-US', (p) => p.addInitScript(() => { window.front = true; document.hasFocus = () => window.front; }), { to: 'hall', kept: { hero: 'badger', name: 'Tester', tint: 1, doze: true } });
    const rate = async () => page.evaluate(async () => { const h = window.__hall, was = h.draw; let n = 0; h.draw = function (...a) { n++; return was.apply(this, a); }; await new Promise((f) => setTimeout(f, 2000)); delete h.draw; return n / 2; });
    const front = await rate(), z = () => page.evaluate(() => window.__hall.me.z), share = () => page.evaluate(() => window.__hall.share);
    await page.evaluate(() => { window.front = false; });
    const at = await share(), behind = await rate();
    check('power: the hall draws at most ten times a second behind another window', behind <= 11 && behind >= 3, `${front} then ${behind}`);
    check('power: and does not take that for a slow computer', await share() === at);
    const from = await z(); await page.keyboard.down('w'); await page.waitForTimeout(700); await page.keyboard.up('w');
    check('power: it goes on all the same', await z() < from - 0.5);
    await page.evaluate(() => { navigator.getGamepads = () => [{ connected: true, index: 0, mapping: 'standard', id: '', timestamp: 1, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i === 10, value: +(i === 10) })), axes: [0, 0, 0, 0] }]; });
    await page.waitForTimeout(300); const held = await rate();
    check('power: whoever holds a gamepad is still here', held > Math.min(front * 0.6, 60), `${front} then ${held}`);
    await page.evaluate(() => { navigator.getGamepads = () => []; window.front = true; });
    const back = await rate(); check('power: and in front again it is as before', back > front * 0.6, `${front} then ${back}`);
    // Nobody touches anything, here for two seconds and not for 30. The gamepad of above counts for ten seconds more.
    await page.evaluate(() => { window.__pace.doze = 2; }); await page.waitForTimeout(10500);
    const alone = await rate(); check('power: in front too it draws few when nobody touches anything for long', alone <= 11 && alone >= 3, `${front} then ${alone}`);
    await page.mouse.move(300, 200); await page.mouse.move(320, 210);
    const woken = await page.evaluate(() => !window.__pace.dozing); check('power: and all again at a touch', woken && await rate() > front * 0.3, `${front}`);
    // A key that is held here is told once, as with a thumb that lies still on its stick.
    await page.evaluate(() => { window.__hall.me.x = 0; }); await page.keyboard.down('a'); await page.waitForTimeout(2600);
    const walks = await page.evaluate(() => [window.__hall.me.moves, window.__pace.dozing].join()), walking = await rate(); await page.keyboard.up('a');
    check('power: whoever walks is not slowed down', walks === 'true,true' && walking > 11, `${walks} ${front} then ${walking}`);
    await page.context().close();
  });
  for (const where of ['hall', 'list']) jobs.push(async () => { // The bar on the way in and out goes on while the page is busy, which only pictures of the screen can tell.
    const { page } = await open(WIDE, 'zh-CN', undefined, { to: where }), cdp = await page.context().newCDPSession(page), at = [];
    if (where === 'list') await ready(page);
    cdp.on('Page.screencastFrame', (f) => { at.push(f.metadata.timestamp * 1000); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
    await page.evaluate(() => { window.busy = []; new PerformanceObserver((l) => window.busy.push(...l.getEntries().map((e) => [performance.timeOrigin + e.startTime, e.duration]))).observe({ entryTypes: ['longtask'] }); });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 2 }); await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 10 });
    for (const way of ['in', 'out']) {
      await page.evaluate(() => { window.busy.length = 0; }); at.length = 0;
      await page.evaluate((h) => { location.hash = h; }, way === 'in' ? 'patch' : '');
      const id = way === 'in' ? 'wait' : 'veil'; await page.waitForSelector(`#${id}:not([hidden])`);
      const bar = await page.evaluate((i) => { const e = document.getElementById(i); return [!!e.querySelector('[role=progressbar]').offsetWidth, e.querySelector('b').textContent, e.querySelector('p').textContent].join(); }, id);
      check(`${where}: a bar on the way ${way}`, bar === (way === 'in' ? 'true,加载更多,正在打开…' : `true,${where === 'hall' ? '游戏大厅' : '所有游戏'},正在返回…`), bar);
      await page.waitForFunction((i) => document.getElementById(i).hidden, id, { timeout: 40000 });
      const [start, busy] = (await page.evaluate(() => window.busy)).sort((a, b) => b[1] - a[1])[0] ?? [0, 0], seen = at.filter((t) => t > start && t < start + busy).length;
      if (where === 'hall' || way === 'in') check(`${where}: and it goes on while the page is busy on the way ${way}`, busy < 200 || seen > busy / (process.env.CI ? 1000 : 100), `${seen} pictures in ${Math.round(busy)} ms`);
      await page.waitForTimeout(300);
    }
    await page.context().close();
  });
  jobs.push(async () => { // Back from a game the hall is in front, although the frame that had the focus is gone.
    const { page } = await open(PHONE, 'en-US', undefined, { to: 'hall' });
    // Out of 100 pictures of the screen, how many the hall draws.
    const share = () => page.evaluate(async () => { const h = window.__hall, was = h.draw; let n = 0, all = 0, on = true; h.draw = function (...a) { n++; return was.apply(this, a); }; const f = () => { all++; if (on) requestAnimationFrame(f); }; requestAnimationFrame(f); await new Promise((r) => setTimeout(r, 2000)); on = false; delete h.draw; return Math.round((100 * n) / all); });
    await page.evaluate(() => { window.__hall.eased = [0.86 ** 3, 50]; location.hash = 'slide'; }); await inGame(page, 'slide');
    await page.frames().find((f) => /games\/slide/.test(f.url())).evaluate(() => window.focus());
    await page.evaluate(() => { location.hash = ''; }); await page.waitForFunction(() => !document.querySelector('iframe') && window.__hall && document.getElementById('veil').hidden);
    check('power: after a game the page has the focus again', await page.evaluate(() => document.hasFocus()));
    const all = await share(); check('power: and the hall on a phone draws every picture, not ten a second', all > 85, all);
    check('power: and is not sharper at once than the phone could draw before', await page.evaluate(() => window.__hall.eased[0]) < 0.87);
    // However the focus was lost, a finger on the screen brings it back.
    await page.evaluate(() => { const f = document.createElement('iframe'); document.body.append(f); f.contentWindow.focus(); f.remove(); });
    const lost = await page.evaluate(() => !document.hasFocus()); await page.touchscreen.tap(200, 400);
    check('power: and so does a finger on the screen', lost && await page.evaluate(() => document.hasFocus()), lost);
    await page.context().close();
  });
  for (const j of jobs) await j();
}

if (part('together')) for (const way of ['tabs', 'wires'].filter((w) => !+from && (from === 0 || w === from))) {
  const context = await browser.newContext({ viewport: { width: 800, height: 500 }, locale: 'en-US' }), says = way === 'tabs' ? 'between tabs' : 'by the address';
  const enter = async (hero, tint, name) => {
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.on('pageerror', (e) => check('no errors', false, e.message));
    await page.addInitScript(([k, w]) => { if (window.top !== window) return; localStorage.lobby = JSON.stringify(k); if (w === 'tabs') window.lobbyMeet = w; }, [{ hero, tint, name, shadows: false, look: 'low' }, way]);
    if (way === 'wires') await wired(page);
    await page.goto(URL); await ready(page);
    await press(page, '#enter', '#multi');
    return page;
  };
  const names = (page) => page.evaluate(() => [...document.querySelectorAll('#heads span')].map((e) => `${e.firstChild.textContent} ${e.lastChild.textContent} ${getComputedStyle(e).getPropertyValue('--c')}`).sort().join(' | '));
  const until = (page, text) => page.waitForFunction((t) => [...document.querySelectorAll('#heads span')].map((e) => `${e.firstChild.textContent} ${e.lastChild.textContent} ${getComputedStyle(e).getPropertyValue('--c')}`).sort().join(' | ') === t, text, { timeout: 8000 }).then(() => true, () => false);
  const a = await enter('fox', 1, 'Ann');
  await press(a, '#host');
  await a.waitForSelector('#room:not([hidden])');
  const code = await a.locator('#room b').innerText();
  check(`${says}: a room has a code`, /^[A-Z0-9]{4}$/.test(code), code);
  const b = await enter('croc', 1, 'Bob');
  await b.keyboard.type('zzzz');
  check(`${says}: a wrong code is told`, await b.waitForFunction(() => /no such room/.test(document.getElementById('partySay').textContent)).then(() => true, () => false));
  await b.keyboard.type(code.toLowerCase());
  await b.waitForSelector('#room:not([hidden])');
  const two = 'P1 Ann #4fa3ff | P2 Bob #ffd23f';
  check(`${says}: the second is P2, with a colour of their own`, await until(b, two), await names(b));
  await b.evaluate(() => window.__hall.stand('pool'));
  await b.waitForTimeout(500);
  await a.bringToFront();
  check(`${says}: the first sees that too`, await until(a, two), await names(a));
  const c = await enter('squirrel', 4, 'Cleo');
  await c.keyboard.type(code);
  const three = `${two} | P3 Cleo #b993ff`;
  check(`${says}: the third is P3`, await until(c, three), await names(c));
  check(`${says}: and stands among the others where they are`, await c.waitForFunction(() => { const h = window.__hall, f = [...h.friends.values()].find((o) => o.tint === 2), [x, z] = h.where('pool'); return f && Math.hypot(f.x - x, f.z - z) < 0.5; }).then(() => true, () => false));
  // Two on one sofa, one of them with a drink.
  const spot = await a.evaluate(() => { const h = window.__hall; h.stand('sofa'); h.sit(); h.cup = 2; return [h.me.x, h.me.z]; });
  await a.keyboard.press('c'); await shows(a, '#cast'); await press(a, '#cast .tints button:nth-child(2)', '#shut'); await a.waitForTimeout(1300);
  await c.bringToFront();
  check(`${says}: who sits with a drink is seen so`, await c.waitForFunction(([x, z]) => { const h = window.__hall, f = [...h.friends.values()].find((o) => o.tint === 1); return f && !f.moves && f.cup === 2 && Math.hypot(f.x - x, f.z - z) < 0.09; }, spot).then(() => true, () => false));
  check(`${says}: and nobody else can have that seat`, await c.evaluate(([x, z]) => { const h = window.__hall; h.stand('sofa'); h.sit([x, z]); const s = h.seat, ok = s && Math.hypot(s.x - x, s.z - z) > 0.5; h.rise(); h.stand('exit'); return ok; }, spot));
  // What one wears, lets off and wins.
  await a.evaluate(() => { localStorage['hall-goods'] = JSON.stringify({ own: ['crown', 'folder'], on: { hat: 'crown', pal: 'folder' }, bag: { balloon: 1, confetti: 1 }, held: 'balloon', tickets: 3, day: 'x', seen: 0, part: 0 }); });
  await a.bringToFront(); await a.keyboard.press('c'); await shows(a, '#cast'); await press(a, '#slots > :nth-child(2)', '#list [data-id=crown]', '#list [data-id=crown]', '#shut', '#gadget');
  await a.evaluate(() => { const was = Math.random; let n = 0; Math.random = () => [0.99, 0][n++] ?? was(); location.hash = ''; window.__hall.stand('wheel'); });
  await a.waitForFunction(() => window.__hall.here?.id === 'wheel' && !document.getElementById('sign').hidden); await drawnTwice(a); await press(a, '#play', '#spin');
  await a.waitForSelector('#prize:not([hidden])', { timeout: 20000 }).catch(async () => { throw new Error(`the wheel does not stop: ${await a.evaluate(async () => { let n = 0; const on = () => { n++; requestAnimationFrame(on); }; on(); await new Promise((f) => setTimeout(f, 2000)); return JSON.stringify([n, document.visibilityState, document.hasFocus(), document.getElementById('luckSay').textContent, document.getElementById('spin').textContent, location.hash, localStorage['hall-goods']]); })}`); });
  await c.bringToFront();
  check(`${says}: the others see what one wears and has`, await c.waitForFunction(() => { const f = [...window.__hall.friends.values()].find((o) => o.tint === 1); return f && f.on.hat === 'crown' && f.on.pal === 'folder' && f.has.join() === 'balloon'; }).then(() => true, () => false), await c.evaluate(() => JSON.stringify([...window.__hall.friends.values()].map((f) => [f.on, f.has]))));
  check(`${says}: and hear of the big prize`, await c.waitForFunction(() => /Ann/.test(document.getElementById('toast').textContent)).then(() => true, () => false), await c.locator('#toast').textContent());
  await press(a, '#luckShut');
  await b.bringToFront();
  const flies = c.waitForFunction(() => [...window.__hall.friends.values()].find((o) => o.tint === 1)?.y > 0.8, null, { timeout: 8000 }).then(() => true, () => false);
  await a.evaluate(() => window.__hall.stand('exit')); await a.bringToFront(); await a.keyboard.press('Space');
  check(`${says}: a jump is seen by the others`, await flies);
  await b.evaluate(() => { location.hash = 'pool'; });
  await a.bringToFront();
  check(`${says}: one sees what the others play`, await until(a, three.replace('Bob', 'Bob (playing Billiards)')), await names(a));
  // Longer than anybody is waited for.
  await b.waitForFunction(() => document.getElementById('wait').hidden && !window.__hall);
  const seat = await a.evaluate(() => { window.__hall.stand('bar'); return [window.__hall.me.x, window.__hall.me.z]; });
  await b.waitForTimeout(6000);
  check(`${says}: a game does not lose the room`, await until(a, three.replace('Bob', 'Bob (playing Billiards)')) && await b.locator('#room').count() === 1, await names(a));
  // It builds the hall anew, and whoever says nothing for 15 seconds is taken for gone: so it gets the processor for itself.
  await rests(true, a, c); await b.bringToFront(); if (process.env.CI) await b.setViewportSize({ width: 320, height: 240 }); await b.evaluate(() => document.getElementById('out').click());
  check(`${says}: and after it the others are where they are now`, await b.waitForFunction(([x, z]) => { const f = [...(window.__hall?.friends.values() ?? [])].find((o) => o.tint === 1); return f && window.__hall.friends.size === 2 && Math.hypot(f.x - x, f.z - z) < 0.3; }, seat, { timeout: 8000 }).then(() => true, () => false) && await until(a, three), await names(a));
  await rests(false, a, c); await b.close();
  check(`${says}: who leaves is gone`, await until(a, three.replace(' | P2 Bob #ffd23f', '')), await names(a));
  await press(a, '#cog', '#setTitle');
  check(`${says}: without the host the room stays, and somebody else has the door`, await until(c, 'P3 Cleo #b993ff') && await c.locator('#room').isVisible(), await names(c));
  const next = await c.locator('#room b').innerText(), d = await enter('owl', 5, 'Dora');
  // For a second or two after the host has left nobody answers yet at that door: then one types it again.
  for (let i = 0; i < 4 && !(await names(d)).includes('Cleo'); i++) { await d.keyboard.type(next); await d.waitForFunction(() => /Cleo/.test(document.getElementById('heads').textContent), null, { timeout: 3000 }).catch(() => {}); }
  check(`${says}: and who comes now finds it by the code that is shown there`, await until(d, 'P1 Dora #ff9a3d | P3 Cleo #b993ff') || (await names(d)).includes('Cleo'), `${next} ${await names(d)}`);
  // One game, one table: ready on both pages, begun by the first, and the same run for both.
  // One of them saves power, which must not make the others late.
  await quickScreen(c); await c.bringToFront(); await press(c, '#cog', '#tabs > :nth-child(5)', '[data-set=most] button:last-child', '#done');
  for (const p of [c, d]) { await p.bringToFront(); await p.evaluate(() => { location.hash = 'slide'; }); await p.waitForFunction(() => document.getElementById('wait').hidden && document.querySelector('#stage iframe')?.contentWindow.slide?.view); }
  const inside = (p) => p.frames().find((f) => /games\/slide/.test(f.url()));
  for (const p of [c, d]) { await p.bringToFront(); await inside(p).locator('#start').click(); }
  await c.bringToFront(); await inside(c).locator('.go:enabled').last().click();
  const run = (p) => inside(p).waitForFunction(() => window.slide.race && window.slide.sim).then(() => inside(p).evaluate(() => [window.slide.sim.s.seed, window.slide.race.order.length].join()));
  const both = await Promise.all([run(c), run(d)]).catch((e) => [e.message]);
  check(`${says}: two who open the same game play it together`, both[0] === both[1] && /,2$/.test(both[0]), both.join(' | '));
  await c.bringToFront();
  { const all = await drawn(inside(c)); check(`${says}: with friends every picture is drawn, whatever is set to save power`, all > 90, `${all}%`); }
  await d.evaluate(() => document.getElementById('out').click());
  check(`${says}: who leaves the table is gone from the game`, await inside(c).waitForFunction(() => window.slide.race.order.some((r) => r.gone), null, { timeout: 6000 }).then(() => true, () => false));
  await context.close();
}

// A room that a computer holds without playing: `desktop/house.js` without its process, which test/desktop.mjs has.
if (part('server')) {
  const rules = Object.fromEntries(await Promise.all(['brawl', 'hearts', 'slide'].map(async (id) => [id, (await import(`../games/${id}/src/online.ts`)).online]))), own = addresses().length ? undefined : () => ['127.0.0.1'];
  const enter = async (device, locale, kept, { serves = false, before } = {}) => {
    const page = await (await browser.newContext({ ...device, locale })).newPage(), more = await before?.(page);
    page.setDefaultTimeout(15000);
    page.on('pageerror', (e) => check('server: no errors', false, e.message));
    await page.addInitScript((k) => { if (window.top === window) localStorage.lobby = JSON.stringify({ shadows: false, look: 'low', ...k }); }, kept);
    await wired(page);
    let house = null;
    if (serves) {
      const tell = (now) => page.evaluate((x) => { for (const f of window.serverEars ?? []) f(x); }, now).catch(() => {});
      await page.exposeFunction('serverDo', async (what) => {
        if (what === 'start' && !house) {
          const ears = new Set(), w = makeWires((e) => { for (const f of [...ears]) f(e); }, own);
          house = { w, h: await openHouse({ ...w, on: (f) => { ears.add(f); return () => ears.delete(f); } }, rules, (now) => { if (house) void tell(now); }) };
        }
        if (what === 'stop' && house) { const { h } = house; house = null; h.close(); await tell(null); }
        return house?.h.now ?? null;
      });
      await page.addInitScript(() => { if (window.top !== window) return; const ears = window.serverEars = new Set(); window.lobbyServer = { now: () => window.serverDo('now'), start: () => window.serverDo('start'), stop: () => window.serverDo('stop'), on(f) { ears.add(f); return () => ears.delete(f); } }; });
    }
    await page.goto(URL); await ready(page); await press(page, '#enter', '#multi');
    return { page, more, get house() { return house?.h ?? null; } };
  };
  const small = { viewport: { width: 800, height: 500 } }, on = (page) => page.waitForFunction(() => /[A-Z0-9]{4}$/.test(document.getElementById('hostName').textContent)).then(() => true, () => false), off = (page) => page.waitForFunction(() => !/[A-Z0-9]{4}$/.test(document.getElementById('hostName').textContent)).then(() => true, () => false);
  await Promise.all([
    (async () => { // By touch, in every language and in the smallest window that the program has.
      for (const [locale, words] of [['zh-CN', '开服务器'], ['en-US', 'Start a server'], ['fr-FR', 'Lancer un serveur'], ['de-DE', 'Server starten'], ['pt-BR', 'Iniciar um servidor']]) {
        const { page } = await enter({ viewport: { width: 480, height: 480 }, hasTouch: true }, locale, { hero: 'fox', tint: 1, name: 'Ann' }, { serves: true });
        const cut = async () => { let bad = ''; for (const [width, height] of [[480, 480], [1360, 860], [800, 470]]) { await page.setViewportSize({ width, height }); await page.waitForTimeout(80); bad += await page.evaluate(() => [...document.querySelectorAll('#party :is(button,h2,p)')].filter((e) => e.getClientRects().length).filter((e) => { const r = e.getBoundingClientRect(); return e.scrollWidth > e.clientWidth + 1 || r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight || (e.matches('button') && r.height < 42); }).map((e) => `${innerWidth} ${e.id || e.textContent} `).join('')); if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/server-${locale}-${width}-${await page.locator('#serveLine').isHidden()}.png` }); } return bad; };
        const first = await cut(), said = await page.locator('#serve').innerText();
        await page.locator('#serve').tap(); const ok = await on(page), then = await cut();
        await page.locator('#serve').tap();
        check(`server: by touch, in ${locale}`, said === words && ok && !first && !then && await off(page), [said, ok, first, then].join(' | '));
        await page.context().close();
      }
    })(),
    (async () => { // With a gamepad.
      const { page, more: pad } = await enter(small, 'en-US', { hero: 'fox', tint: 1, name: 'Ann' }, { serves: true, before: (p) => plug(p, 'xbox') });
      for (let i = 0; i < 3 && await focus(page) !== 'serve'; i++) await pad.press(i ? 'down' : 'right');
      check('server: a gamepad gets to the button', await focus(page) === 'serve', await focus(page));
      await pad.press('south'); check('server: and starts one', await on(page));
      await pad.press('south'); check('server: and stops it', await off(page));
      await page.context().close();
    })(),
  ]);
  const { page: a, ...rest } = await enter(small, 'en-US', { hero: 'fox', tint: 1, name: 'Ann' }, { serves: true });
  for (let i = 0; i < 3 && await focus(a) !== 'serve'; i++) await a.keyboard.press(i ? 'ArrowDown' : 'ArrowRight');
  await a.keyboard.press('Enter');
  check('server: the keys start one, and its code is there', await on(a), await focus(a));
  const code = (await a.locator('#hostName').innerText()).slice(-4), pages = [];
  for (const [hero, name, device] of [['croc', 'Bob', small], ['squirrel', 'Cleo', devices[PHONE]]]) {
    const { page } = await enter(device, 'en-US', { hero, tint: pages.length + 2, name });
    await page.keyboard.type(code); await page.waitForSelector('#room:not([hidden])'); pages.push(page);
  }
  const [b, c] = pages, heads = (page, n) => page.waitForFunction((k) => document.querySelectorAll('#heads span').length === k, n).then(() => true, () => false);
  check('server: a computer and a phone are in it, and nobody else', await heads(b, 2) && await heads(c, 2) && (await b.locator('#room b').innerText()) === code && await a.waitForFunction(() => /^2 here/.test(document.getElementById('hostLine').textContent)).then(() => true, () => false), await a.locator('#hostLine').innerText());
  await b.keyboard.press('t'); await shows(b, '#talk'); await b.keyboard.type('over the server'); await b.keyboard.press('Enter'); await b.keyboard.press('Escape');
  check('server: what one writes gets to the others', await c.waitForFunction(() => [...document.querySelectorAll('#heads em')].some((e) => e.textContent === 'over the server')).then(() => true, () => false));
  await b.keyboard.press('v');
  check('server: and what one says', await c.waitForFunction(() => !!document.querySelector('#heads .talks')).then(() => true, () => false)); await b.keyboard.press('v');
  const inside = (p) => p.frames().find((f) => /games\/brawl/.test(f.url())), party = (p, fn) => inside(p).waitForFunction(fn, null, { timeout: 10000 }).then(() => true, () => false);
  for (const p of pages) { await p.evaluate(() => { location.hash = 'brawl'; }); await p.waitForFunction(() => document.getElementById('wait').hidden && document.querySelector('#stage iframe')?.contentWindow.__party); }
  await b.waitForTimeout(300);
  for (const p of pages) await inside(p).evaluate(() => { const go = document.querySelector('button#start'); go.click(); });
  check('server: whoever sat down first says when', await party(b, () => !!document.querySelector('.party .go:enabled')) && !(await inside(c).locator('.party .go').isEnabled()));
  await inside(b).locator('.party .go').click();
  const goes = () => { const { live } = window.__party; return live && live.lead === -1 && !live.waiting && !live.leads; };
  check('server: both play a round that it leads', await party(b, goes) && await party(c, goes));
  const at = (p) => inside(p).evaluate(() => JSON.stringify(window.__party.live.sim.s ?? window.__party.live.sim).slice(0, 4000));
  await b.context().close();
  await c.waitForTimeout(1500); const was = await at(c); await c.waitForTimeout(500);
  check('server: when the first one goes, the round goes on at once', await party(c, goes) && was !== await at(c));
  await a.locator('#host').click();
  check('server: who has started it may come in as well, and go again', await heads(a, 2) && await a.locator('#room b').innerText() === code);
  await press(a, '#cog', '#setTitle'); await press(a, '#enter', '#multi');
  check('server: without the room being gone', await on(a) && rest.house !== undefined && await c.locator('#room').count() === 1 && await party(c, goes));
  await a.locator('#serve').click();
  check('server: when it is stopped, everybody hears of it', await off(a) && await c.waitForFunction(() => document.getElementById('room').hidden).then(() => true, () => false));
  await a.context().close(); await c.context().close();
}

// As many as a server lets in. Two of them have the page, the others are only their side of the line: 64 pages do not fit on one machine.
if (part('crowd')) {
  // What a room asks of a page.
  const quiet = { addEventListener() {}, removeEventListener() {} };
  globalThis.document ??= { ...quiet, visibilityState: 'visible', hidden: false }; globalThis.window ??= { ...quiet };
  globalThis.addEventListener ??= quiet.addEventListener; globalThis.removeEventListener ??= quiet.addEventListener;
  const { Room } = await import('syndroo/lan'), { meetWires } = await import('../shared/online/wires.ts');
  const { start: begin } = await import('../games/busyline/online.test.mjs'), { online } = await import('../games/busyline/src/online.ts'), own = addresses().length ? undefined : () => ['127.0.0.1'];
  const line = () => { const ears = new Set(), w = makeWires((e) => { for (const f of [...ears]) f(e); }, own); return { ...w, on: (f) => { ears.add(f); return () => ears.delete(f); } }; };
  const door = line(), house = await openHouse(door, { busyline: online }, () => {}), { code } = house.now;
  let pad = null;
  const enter = async (device, locale, kept, plugs = false) => {
    const page = await (await browser.newContext({ ...device, locale })).newPage();
    if (plugs) pad = await plug(page, 'xbox');
    page.setDefaultTimeout(20000);
    page.on('pageerror', (e) => check('crowd: no errors', false, e.message));
    await page.addInitScript((k) => { if (window.top === window) localStorage.lobby = JSON.stringify({ shadows: false, look: 'low', ...k }); }, kept);
    await wired(page);
    await page.goto(URL); await ready(page); await press(page, '#enter', '#multi');
    await page.evaluate((c) => { for (const k of c) window.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: `Key${k}`, bubbles: true })); }, code);
    await page.waitForSelector('#room:not([hidden])');
    return page;
  };
  const a = await enter({ viewport: { width: 1100, height: 700 } }, 'en-US', { hero: 'fox', tint: 1, name: 'Ann' }, true), b = await enter(devices[PHONE], 'zh-CN', { hero: 'croc', tint: 2, name: 'Bob' });
  const rooms = [], heroes = ['badger', 'fox', 'croc', 'squirrel'], me = (i, more = {}) => ({ t: 'me', name: `N${i}`, hero: heroes[i % 4], tint: i % 8, in: '', sat: 0, cup: 0, on: {}, has: [], den: false, wish: '', lock: false, ...more });
  let bytes = 0, texts = 0;
  for (let i = 0; i < SERVED - 2; i++) {
    const w = line(), on = w.on; w.on = (f) => on((e) => { if (i === 5 && e.what === 'heard') { bytes += e.line.length; texts++; } f(e); });
    const r = await Room.join(code, { ...ROOM, meet: meetWires(w), name: `N${i}` });
    r.say(me(i)); rooms.push(r);
  }
  check('crowd: a server takes 64', house.now.people === SERVED, house.now.people);
  check('crowd: and then it is full', await Room.join(code, { ...ROOM, meet: meetWires(line()), name: 'late' }).then(() => '', (e) => e.why) === 'full');
  const start = performance.now(), last = new Map(), mid = await a.evaluate(() => [window.__hall.me.x * 100, window.__hall.me.z * 100 - 1000]);
  const walk = setInterval(() => { const t = (performance.now() - start) / 1000; rooms.forEach((r, i) => { const p = [Math.round(mid[0] + (300 + i * 15) * Math.sin(i + t / 4)), Math.round(mid[1] + (200 + i * 10) * Math.cos(i + t / 4)), 0, i % 4, 1]; last.set(r.me, p); r.say({ t: 'at', p }, { to: -1 }); }); }, 160);
  const all = (page) => page.waitForFunction((n) => window.__hall.friends.size === n && document.querySelectorAll('#heads span').length === n + 1, SERVED - 1).then(() => true, () => false);
  check('crowd: everybody is seen by both', (await Promise.all([a, b].map(all))).every(Boolean), `${await a.evaluate(() => window.__hall.friends.size)} ${await b.evaluate(() => window.__hall.friends.size)}`);
  bytes = texts = 0; await a.waitForTimeout(4000);
  check('crowd: with few messages for each of them', texts / 4 < 20 && bytes / 4 < 20000, `${Math.round(texts / 4)} a second, ${(bytes / 4000).toFixed(1)} KB a second`);
  clearInterval(walk); await a.waitForTimeout(900);
  const off = await a.evaluate((l) => Math.max(...l.map(([id, [x, z]]) => { const f = window.__hall.friends.get(id); return f ? Math.hypot(f.x - x / 100, f.z - z / 100) : 99; })), [...last]);
  check('crowd: and everybody stands where they are', off < 0.5, off.toFixed(2));
  const named = await a.evaluate(() => [...document.querySelectorAll('#heads span')].filter((e) => getComputedStyle(e).visibility !== 'hidden').length);
  check('crowd: only those close by have their name over them', named >= 5 && named <= 12, named);
  await a.screenshot({ path: 'dist/lobby-crowd-hall.png' });
  // The list of everybody: by keys, by touch and by gamepad it turns its pages.
  const names = (page, list) => page.evaluate((l) => [...document.querySelectorAll(`#${l} b`)].map((e) => e.textContent).filter(Boolean), list);
  const cut = (page, sel) => page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length).filter((e) => { const r = e.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1; }).map((e) => e.id || e.textContent.slice(0, 20)).join(), sel);
  const through = async (page, list, next) => { const seen = new Set(); for (let i = 0; i < 8; i++) { for (const n of await names(page, list)) seen.add(n); await next(); await page.waitForTimeout(60); } return seen.size; };
  await press(a, '#room'); await shows(a, '#mates');
  check('crowd: keys leaf through everybody', await through(a, 'mateList', () => a.keyboard.press('x')) === SERVED); await a.screenshot({ path: 'dist/lobby-crowd-mates.png' });
  await a.bringToFront(); const leaf1 = await a.locator('#matePage').innerText(); await pad.press('l2'); check('crowd: and a gamepad', leaf1 === '8 / 8' && await a.locator('#matePage').innerText() === '7 / 8', leaf1);
  await press(b, '#room'); await shows(b, '#mates');
  const inList = await cut(b, '#mates *'); check('crowd: and so do fingers', await through(b, 'mateList', () => b.locator('#talkNew').tap({ timeout: 1500 }).catch(() => {})) === SERVED && !inList, inList); await b.screenshot({ path: 'dist/lobby-crowd-mates-phone.png' });
  for (const p of [a, b]) { await press(p, '#talkDen'); await shows(p, '#den'); }
  rooms.forEach((r, i) => r.say(me(i, { den: true, wish: 'busyline' })));
  check('crowd: in the room without a hall too, all want the same', await a.waitForFunction(() => /62/.test(document.getElementById('denLine').textContent)).then(() => true, () => false), await a.locator('#denLine').innerText());
  check('crowd: keys leaf there', await through(a, 'denList', () => a.keyboard.press('e')) === SERVED);
  await a.bringToFront(); await pad.press('l1'); check('crowd: a gamepad there too', await a.locator('#denLeaf b').innerText() === '7 / 8', await a.locator('#denLeaf b').innerText());
  let bad = ''; for (const [page, sizes] of [[a, [[1100, 700], [800, 470], [480, 480]]], [b, [[390, 664], [320, 568], [750, 342]]]]) for (const [width, height] of sizes) { await page.setViewportSize({ width, height }); await page.waitForTimeout(150); const c = await cut(page, '#den :is(button,b,p,h2)'); if (c) bad += `${width}x${height} ${c}; `; await page.screenshot({ path: `dist/lobby-crowd-den-${width}.png` }); }
  await b.setViewportSize({ width: 390, height: 664 }); await a.setViewportSize({ width: 1100, height: 700 });
  check('crowd: nothing is cut off', !bad, bad);
  for (let i = 0; i < 8; i++) await b.locator('#denLeaf button').first().tap({ timeout: 500 }).catch(() => {});
  check('crowd: and fingers', await through(b, 'denList', () => b.locator('#denLeaf button').last().tap({ timeout: 500 }).catch(() => {})) === SERVED);
  // All at one table.
  const party = (p, fn) => p.frames().find((f) => /games\/busyline/.test(f.url())).waitForFunction(fn, null, { timeout: 20000 }).then(() => true, () => false), inside = (p) => p.frames().find((f) => /games\/busyline/.test(f.url()));
  for (const p of [a, b]) { await p.evaluate(() => { location.hash = 'busyline'; }); await p.waitForFunction(() => document.getElementById('wait').hidden && document.querySelector('#stage iframe')?.contentWindow.__party, null, { timeout: 30000 }); }
  rooms.forEach((r, i) => { r.say(me(i, { in: 'busyline', sat: 1000 + i })); r.say({ t: 'table', g: 'busyline', d: { p: 'party', d: { k: 'card', ready: true, round: 0, pick: i % 4, versus: false, last: 0 } } }); });
  for (const p of [a, b]) await begin(inside(p));
  check('crowd: 64 sit at one table, in two teams', await party(a, () => window.__party.table.people.length === 64 && window.__party.teams.all.every((t) => t.length === 32)), await inside(a).evaluate(() => JSON.stringify([window.__party.table.people.length, window.__party.teams.size, window.__party.teams.all.map((t) => t.length)])));
  bad = ''; for (const [page, sizes] of [[a, [[1100, 700], [800, 470], [480, 480]]], [b, [[390, 664], [320, 568], [750, 342]]]]) for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height }); await page.waitForTimeout(150); await inside(page).evaluate(() => window.__party.draw()); await page.waitForTimeout(150);
    const c = await inside(page).evaluate(() => { const out = [...document.querySelectorAll('.party :is(button,li,p)')].filter((e) => { const r = e.getBoundingClientRect(), s = (e.closest('.teams') ?? e.closest('.party')).getBoundingClientRect(); return r.top < s.top - 1 || r.bottom > s.bottom + 1 || r.right > innerWidth; }).map((e) => e.textContent.slice(0, 12)); return out.join(); });
    if (c) bad += `${width}x${height} ${c}; `; await page.screenshot({ path: `dist/lobby-crowd-party-${width}.png` });
  }
  await b.setViewportSize({ width: 390, height: 664 }); await a.setViewportSize({ width: 1100, height: 700 });
  check('crowd: the panel fits without scrolling', !bad, bad);
  await a.bringToFront(); await inside(a).evaluate(() => { window.__party.draw(); document.querySelector('.party [data-key=more]').focus(); }); await a.keyboard.press('Enter');
  check('crowd: keys turn its pages', await inside(a).evaluate(() => window.__party.page) === 1);
  await padIn(inside(a)).press('south'); check('crowd: and a gamepad', await inside(a).evaluate(() => window.__party.page) === 2, await inside(a).evaluate(() => `${window.__party.page} ${document.activeElement.dataset.key}`));
  await inside(b).locator('.party [data-key=more]').tap(); check('crowd: and fingers', await inside(b).evaluate(() => window.__party.page) === 1);
  await inside(a).locator('.party .go').click();
  const goes = () => { const { live, deal } = window.__party; return live && live.lead === -1 && !live.waiting && deal.who.length === 64; };
  check('crowd: and all play one round that the server leads', await party(a, goes) && await party(b, goes)); await a.waitForTimeout(1500); await a.screenshot({ path: 'dist/lobby-crowd-round.png' });
  for (const r of rooms) r.leave(); house.close(); await a.context().close(); await b.context().close();
}

// Writing and talking: somebody at a computer who was alone in the hall, a phone, and somebody with a gamepad. 0 is that, 1 the rooms on every screen.
if (part('talk') && +from === 0) {
  const come = async (device, name, tint, more = async () => {}) => (await open(device, name === 'Bea' ? 'de-DE' : 'en-US', async (p) => { await wired(p); return more(p); }, { to: 'title', together: false, kept: { hero: 'fox', name, tint, shadows: false, look: 'low' } }));
  const [{ page: a }, { page: b }, { page: c, more: pad }] = await Promise.all([come(DESK, 'Ann', 1), come(PHONE, 'Bea', 2), come(DESK, 'Cleo', 3, (p) => plug(p, 'xbox'))]);
  await Promise.all([a, b, c].map(ready));
  const soon = (page, fn, arg) => page.waitForFunction(fn, arg, { timeout: 9000 }).then(() => true, () => false), text = (page, id) => page.locator(id).innerText();
  // Alone first, then with others, without going out of the hall.
  await press(a, '#enter', '#solo'); await a.evaluate(() => window.__hall.stand('bank')); await a.waitForSelector('#sign:not([hidden])');
  await a.keyboard.press('e'); check('keys: the desk helps to find a game or friends', await shows(a, '#help') && await focus(a) === 'helpAsk');
  await a.keyboard.press('Enter'); await shows(a, '#ask'); await a.keyboard.press('ArrowRight'); await a.keyboard.press('ArrowRight'); await a.keyboard.press('ArrowRight'); await a.keyboard.press('Enter');
  const kinds = () => a.locator('#askGames button').evaluateAll((all) => all.map((e) => e.dataset.game)), three = await kinds(), table = GAMES.filter((g) => g.kind === 'table').map((g) => g.id);
  check('keys: it names three games of the kind one likes', three.length === 3 && three.every((id) => table.includes(id)), three.join());
  await a.keyboard.press('f'); check('keys: and three others', (await kinds()).every((id) => table.includes(id) && !three.includes(id)), (await kinds()).join());
  await a.locator('#askGames button').first().focus(); await a.keyboard.press('Enter'); check('keys: each leads to all about it', await shows(a, '#facts'));
  await a.keyboard.press('Escape'); await a.keyboard.press('Escape'); await shows(a, '#ask', 'hidden');
  const stood = await a.evaluate(() => [window.__hall.me.x, window.__hall.me.z].join());
  await a.keyboard.press('t'); check('keys: one key looks for friends', await shows(a, '#party')); await a.keyboard.press('Escape'); check('keys: and Escape leads back into the hall', await shows(a, '#hallway'));
  await a.keyboard.press('t'); await shows(a, '#party'); await a.keyboard.press('Enter'); await a.waitForSelector('#room:not([hidden])');
  const code = await text(a, '#room b');
  check('a room opens around whoever is in the hall, right where they stand', await a.evaluate(() => [window.__hall.me.x, window.__hall.me.z].join()) === stood && (await text(a, '#toast')).includes(code), await text(a, '#toast'));
  await b.tap('#together'); for (const l of code) await b.locator('#pads button', { hasText: new RegExp(`^${l}$`) }).tap();
  await b.waitForSelector('#den:not([hidden])'); await b.tap('#denHall');
  check('phone: the menu leads into the room of a friend', await b.waitForSelector('#room:not([hidden])').then(() => true, () => false));
  await c.evaluate(() => document.getElementById('together').focus()); await pad.press('south'); await c.keyboard.type(code); await c.waitForSelector('#den:not([hidden])'); await pad.press('r2'); await c.waitForSelector('#room:not([hidden])'); await a.waitForFunction(() => /3/.test(document.querySelector('#room span').textContent));
  // Writing.
  await a.keyboard.press('t'); await shows(a, '#talk'); check('keys: one can type at once', await focus(a) === 'line');
  await a.keyboard.type('eq f <b>hi</b>'); await a.keyboard.press('Enter');
  check('keys: Enter sends it, just as it was typed', await a.locator('#lines').innerText().then((t) => t.includes('P1 Ann') && t.includes('eq f <b>hi</b>')) && await a.locator('#line').inputValue() === '', await text(a, '#lines'));
  check('phone: it is over the head of who said it, and counted', await soon(b, () => [...document.querySelectorAll('#heads em')].some((e) => e.textContent === 'eq f <b>hi</b>') && document.querySelector('#chatBtn .count').textContent === '1'));
  await b.tap('#chatBtn'); check('phone: no keyboard comes up by itself', await b.locator('#talk').isVisible() && await focus(b) !== 'line' && await b.locator('#chatBtn .count').isHidden(), await focus(b));
  await b.tap('[data-q=come]'); check('phone: a ready line is read in the language of each', (await text(b, '#lines')).includes('Komm, spiel mit') && await soon(a, () => document.getElementById('lines').textContent.includes('Come and play with me')));
  await b.tap('#line'); await b.locator('#line').fill('x'.repeat(300)); await b.tap('#send'); check('phone: a long line is cut', await soon(a, () => /x{100}/.test(document.getElementById('lines').textContent) && !/x{121}/.test(document.getElementById('lines').textContent)));
  await b.tap('#talkShut'); await a.keyboard.press('Escape'); await shows(a, '#talk', 'hidden');
  await c.bringToFront(); await pad.press('l2'); check('gamepad: a trigger opens the chat, at the ready lines', await shows(c, '#talk') && await focus(c) === 'Hello!', await focus(c)); await pad.press('right', 'south'); await pad.press('east');
  check('gamepad: and one of them is sent', await soon(b, () => document.getElementById('feed').textContent.includes('Cleo')) && await shows(c, '#talk', 'hidden'), await b.locator('#feed').textContent());
  // Talking.
  const live = (p) => p.locator('#micBtn').getAttribute('aria-pressed');
  check('the microphone is off until somebody turns it on', (await Promise.all([a, b, c].map(live))).join() === 'false,false,false');
  await a.keyboard.press('v'); check('keys: one key opens it, and says so', await soon(a, () => document.getElementById('micBtn').getAttribute('aria-pressed') === 'true') && /can hear you/.test(await text(a, '#toast')), await text(a, '#toast'));
  const hears = (p, name) => soon(p, (n) => [...document.querySelectorAll('#heads .talks')].some((e) => e.lastChild.textContent.includes(n)), name);
  check('phone: one sees and hears who talks', await hears(b, 'Ann')); check('gamepad: here too', await hears(c, 'Ann'));
  await pad.press('r3'); check('gamepad: a stick opens the microphone', await soon(c, () => document.getElementById('micBtn').getAttribute('aria-pressed') === 'true') && await hears(b, 'Cleo')); await pad.press('r3'); check('gamepad: and shuts it', await soon(c, () => document.getElementById('micBtn').getAttribute('aria-pressed') === 'false'));
  await b.tap('#micBtn'); check('phone: a button does', await soon(b, () => document.getElementById('micBtn').getAttribute('aria-pressed') === 'true') && await hears(a, 'Bea')); await b.tap('#micBtn');
  await b.tap('#room'); await hit(b, '#mateList [data-mate="0"]'); check('phone: one need not listen to everybody', /Stumm/.test(await text(b, '#mateList')) && await b.locator('#mateList .talks').count() === 0 || await soon(b, () => !!document.querySelector('#mateList .deaf')), await text(b, '#mateList'));
  await a.keyboard.press('t'); await shows(a, '#talk'); await a.keyboard.type('unheard'); await a.keyboard.press('Enter'); await soon(c, () => document.getElementById('feed').textContent.includes('unheard')); check('phone: nor read what they write', !(await b.locator('#lines').textContent()).includes('unheard') && !(await b.locator('#feed').textContent()).includes('unheard')); await a.keyboard.press('Escape');
  await hit(b, '#mateList [data-mate="0"]');
  // The switches.
  await b.tap('#talkTabs [data-tab=voice]'); await b.tap('[data-set=voiceChat] button:last-child'); check('phone: voices can be switched off in the hall', (await kept(b)).voice === false && await soon(b, () => !document.querySelector('#heads .talks')));
  await b.tap('[data-set=textChat] button:last-child'); check('phone: and so can writing', (await kept(b)).chat === false && await b.locator('#chatBtn').isHidden());
  await b.tap('#talkTabs [data-tab=chat]'); await b.tap('#chatOn'); check('phone: and on again where one misses it', await b.locator('#say').isVisible() && (await kept(b)).chat === true);
  await b.tap('#talkTabs [data-tab=voice]'); await b.tap('[data-set=voiceChat] button:last-child'); await b.tap('#talkShut'); check('phone: and voices too', await hears(b, 'Ann'));
  // In a game: it has the keys and the gamepad, but for the way to the chat.
  for (const p of [a, b, c]) await p.evaluate(() => { location.hash = 'slide'; });
  for (const p of [a, b, c]) await p.waitForFunction(() => document.getElementById('wait').hidden && document.querySelector('#stage iframe')?.contentWindow.slide?.view);
  check('in a game a red button says that the microphone is open', await a.evaluate(() => { const e = document.getElementById('aside'); return !e.hidden && e.classList.contains('live') && getComputedStyle(e).visibility === 'visible'; }) && await b.evaluate(() => !document.getElementById('aside').classList.contains('live')));
  await a.waitForTimeout(300); await a.keyboard.press('v'); check('keys: a key of the hall does nothing there', await live(a) === 'true');
  await a.keyboard.press('Backquote'); check('keys: one key opens the chat over a game', await shows(a, '#talk') && await focus(a) === 'line'); await a.keyboard.type('go'); await a.keyboard.press('Enter');
  check('phone: it is read in the game', await soon(b, () => { const f = document.getElementById('feed'); return f.textContent.includes('go') && getComputedStyle(f).visibility === 'visible'; }));
  await a.keyboard.press('Escape'); check('keys: and the game has the keys again', await shows(a, '#talk', 'hidden') && await a.evaluate(() => document.activeElement.tagName === 'IFRAME' && !document.getElementById('stage').hidden));
  await b.tap('#aside'); check('phone: the button at the edge opens it', await shows(b, '#talk')); await b.tap('[data-q=ready]'); await b.tap('#talkShut'); check('phone: and one is back in the game', await b.locator('#stage iframe').isVisible() && await b.locator('#aside').isVisible());
  {
    // Teams in a game: only the own one hears who talks. The tags over the heads say who is heard.
    const hush = (p, team) => p.evaluate((t) => window.lobbyTable.hush(t), team), talks = (p, on) => soon(p, (on) => !!document.querySelector('#heads .talks') === on, on);
    const before = await talks(b, true) && await talks(c, true);
    await hush(a, '1:0'); await hush(b, '1:1'); await hush(c, '1:0');
    check('in teams only the own one hears who talks', before && await talks(b, false) && await talks(c, true) && /Only your team/.test(await text(a, '#toast')), `${before} ${await text(a, '#toast')}`);
    for (const p of [a, b, c]) await hush(p, '');
    check('and afterwards everybody does', await talks(b, true) && await talks(c, true));
  }
  { const from = await b.locator('#aside').boundingBox(), w = b.viewportSize().width; await b.mouse.move(from.x + 20, from.y + 20); await b.mouse.down(); await b.mouse.move(w - 5, 500, { steps: 4 }); await b.mouse.up(); const to = await b.locator('#aside').boundingBox(); check('phone: and can be pushed out of the way', to.x > w / 2 && to.y > from.y + 50 && await b.locator('#talk').isHidden(), JSON.stringify(to)); }
  await c.bringToFront();
  await c.evaluate(() => { document.querySelector('#stage iframe').contentWindow.navigator.getGamepads = () => [window.gamepad]; for (const i of [10, 11]) window.gamepad.buttons[i] = { pressed: true, value: 1 }; });
  check('gamepad: both sticks open it', await shows(c, '#talk')); await c.evaluate(() => { for (const i of [10, 11]) window.gamepad.buttons[i] = { pressed: false, value: 0 }; });
  await c.evaluate(() => { window.gamepad.buttons[0] = { pressed: true, value: 1 }; }); check('gamepad: the game sees nothing of what one presses there', await c.evaluate(() => { const p = document.querySelector('#stage iframe').contentWindow.navigator.getGamepads()[0]; return p.connected && p.buttons.every((x) => !x.pressed); }));
  await c.evaluate(() => { window.gamepad.buttons[0] = { pressed: false, value: 0 }; }); await pad.frames(3); await pad.press('east'); await shows(c, '#talk', 'hidden'); await c.waitForTimeout(200);
  check('gamepad: and has it back after', await c.evaluate(() => { window.gamepad.buttons[0] = { pressed: true, value: 1 }; const p = document.querySelector('#stage iframe').contentWindow.navigator.getGamepads()[0]; const got = p.buttons[0].pressed; window.gamepad.buttons[0] = { pressed: false, value: 0 }; return got; }) && await c.locator('#stage iframe').count() === 1);
  await a.evaluate(() => document.getElementById('out').click()); await ready(a); check('after the game one still talks', await live(a) === 'true');
  // Out of the room, and still in the hall.
  await a.evaluate(() => document.getElementById('room').click()); await shows(a, '#talk'); await a.keyboard.press('r');
  check('keys: one leaves the room and stays in the hall', await shows(a, '#meet') && await a.locator('#hallway').isVisible() && await a.locator('#micBtn').isHidden() && await a.evaluate(() => window.__hall.friends.size === 0));
  check('the others go on without the host', await soon(b, () => /2/.test(document.querySelector('#room span').textContent)));
  await Promise.all([a, b, c].map((p) => p.context().close()));
}

// The app has a smaller hall and fewer games.
// From the title into a room, one game picked by all, and begun by one press: at a computer, on a phone and with a gamepad.
if (part('den')) {
  const come = (device, name, tint, more = async () => {}) => open(device, name === 'Bea' ? 'zh-CN' : 'en-US', async (p) => { await wired(p); return more(p); }, { to: 'title', together: false, kept: { hero: 'fox', name, tint, shadows: false, look: 'low' } });
  const [{ page: a }, { page: b }, { page: c, more: pad }] = await Promise.all([come(DESK, 'Ann', 1), come(PHONE, 'Bea', 2), come(DESK, 'Cleo', 3, (p) => plug(p, 'xbox'))]);
  await Promise.all([a, b, c].map(ready));
  const soon = (page, fn, arg) => page.waitForFunction(fn, arg, { timeout: 9000 }).then(() => true, () => false), text = (page, id) => page.locator(id).innerText();
  const shot = async (n) => { if (process.env.SHOT) for (const [k, p] of [['a', a], ['b', b], ['c', c]]) await p.screenshot({ path: `${process.env.SHOT}/${n}-${k}.png` }); };
  const next = (p, name) => soon(p, (n) => document.getElementById('denName').textContent === n, name), says = (p, re) => soon(p, (r) => new RegExp(r).test(document.getElementById('denGo').textContent), re);
  // What comes next, by the same rule on every device.
  const pick = (all, host) => a.evaluate(([l, h]) => { const c = window.__choice(l.map(([id, wish, on = '', away = false, den = true]) => ({ id, wish, in: on, away, den })), h); return [c.game, c.votes, c.lead, c.on].join(); }, [all, host]);
  for (const [what, all, host, want] of [
    ['what most want', [[0, 'pool'], [1, 'chess'], [2, 'chess']], 0, 'chess,2,0,0'], ['the one who leads decides a draw', [[0, 'pool'], [1, 'chess']], 1, 'chess,1,1,0'], ['or whoever came first', [[0, ''], [1, 'pool'], [2, 'chess']], 0, 'pool,1,0,0'],
    ['a server leads nobody', [[3, ''], [1, 'pool']], -1, 'pool,1,1,0'], ['who is in the hall has no say', [[0, 'pool', '', false, false], [1, 'chess']], 0, 'chess,1,1,0'], ['who looks away does not hold up the others', [[0, 'pool', '', true], [1, 'pool']], 0, 'pool,2,1,0'],
    ['one can go in where others play', [[0, 'pool', 'pool'], [1, '']], 0, 'pool,0,1,1'], ['or begin something else', [[0, 'pool', 'pool'], [1, 'chess']], 0, 'chess,1,1,0'], ['nobody is left', [[0, 'pool', 'pool']], 0, 'pool,0,-1,1'], ['nothing yet', [[0, '']], 0, ',0,0,0'],
  ]) { const got = await pick(all, host); check(`room: ${what}`, got === want, got); }

  await a.evaluate(() => document.getElementById('together').focus()); await a.keyboard.press('Enter'); await shows(a, '#party'); await a.keyboard.press('Enter');
  check('keys: the title leads into a room without the hall', await shows(a, '#den') && await a.locator('#hallway').isHidden() && await focus(a) === 'denGo', await focus(a));
  const code = await text(a, '#denCode'); check('the code is there to tell', /^[A-Z0-9]{4}$/.test(code), code);
  await b.tap('#together'); for (const l of code) await b.locator('#pads button', { hasText: new RegExp(`^${l}$`) }).tap();
  await c.evaluate(() => document.getElementById('together').focus()); await pad.press('south'); await c.keyboard.type(code);
  const people = (p, n) => soon(p, (k) => document.querySelectorAll('#denList > :not(.free)').length === k, n);
  check('phone and gamepad: so does the code', await shows(b, '#den') && await shows(c, '#den') && (await Promise.all([a, b, c].map((p) => people(p, 3)))).every(Boolean), await text(a, '#denList'));
  await a.evaluate(() => document.getElementById('ownShop').click()); check('with friends the shop of one’s own waits', await shows(a, '#den') && await a.locator('#books').isHidden() && !(await a.evaluate(() => document.body.classList.contains('shopkeeps'))));
  // Each picks.
  await a.keyboard.press('Enter'); await shows(a, '#shelf'); check('keys: one picks from the list, without what nobody can play together', await a.locator('#start').innerText().then((t) => /Pick this/.test(t)) && await a.evaluate(() => document.getElementById('go-city').hidden));
  await a.keyboard.press('Escape'); check('keys: Escape leads back into the room', await shows(a, '#den') && await people(b, 3));
  await a.keyboard.press('Enter'); await leaf(a, 'pool'); await a.evaluate(() => document.getElementById('go-pool').focus()); await a.keyboard.press('Enter');
  check('keys: what one picks is seen by all', await shows(a, '#den') && await next(a, 'Billiards') && await next(c, 'Billiards') && await next(b, GAMES.find((g) => g.id === 'pool').name.zh));
  check('only the one who leads can begin', await says(a, '^Play$') && await says(c, 'Waiting for P1 Ann') && await says(b, '等 P1 Ann 开始'), await text(c, '#denGo'));
  check('and it is said that not all have room in it', /Only 2/.test(await text(a, '#denLine')), await text(a, '#denLine'));
  await shot('one');
  await b.tap('#denPick'); await shows(b, '#shelf'); await leaf(b, 'slide'); await b.tap('#go-slide'); await shows(b, '#facts'); await b.tap('#factGo');
  check('phone: a finger reads about it first, and then picks', await shows(b, '#den') && await soon(a, () => /wants CAPTCHA|wants /.test(document.querySelectorAll('#denList small')[1].textContent)), await text(a, '#denList'));
  const slide = GAMES.find((g) => g.id === 'slide').name;
  await c.bringToFront(); await c.evaluate(() => document.querySelector('#denList [data-mate="1"]').focus()); await pad.press('south');
  check('gamepad: a press on somebody takes the same as they, and most win', await next(a, slide.en) && await next(b, slide.zh) && await next(c, slide.en), await text(a, '#denName'));
  // Writing and talking, and the looks.
  await pad.press('view'); check('gamepad: one can write here', await shows(c, '#talk')); await pad.press('right', 'south'); await pad.press('east'); check('gamepad: what one says is shown with who said it', await shows(c, '#talk', 'hidden') && await soon(b, () => !!document.querySelector('#denList .said')));
  await pad.press('west'); check('gamepad: and talk', await soon(c, () => document.getElementById('denMic').getAttribute('aria-pressed') === 'true') && await soon(a, () => !!document.querySelector('#denList .talks'))); await shot('three'); await pad.press('west');
  await a.keyboard.press('t'); check('keys: so can one', await shows(a, '#talk')); await a.keyboard.press('Escape'); await a.keyboard.press('c'); check('keys: and change how one looks', await shows(a, '#cast')); await a.keyboard.press('Escape'); await shows(a, '#cast', 'hidden');
  await b.tap('#denGo'); check('phone: who does not lead is told who does', /P1 Ann/.test(await text(b, '#toast')) && await b.locator('#stage iframe').count() === 0, await text(b, '#toast'));
  // One walks in the hall meanwhile. They only hear of it.
  await pad.press('r2'); check('gamepad: a button leads into the hall, with the room', await c.waitForSelector('#room:not([hidden])').then(() => true, () => false) && await soon(a, () => /in the lobby/.test(document.querySelectorAll('#denList small')[2].textContent)), await text(a, '#denList'));
  await ready(c); check('who waits is not in the hall', await c.evaluate(() => window.__hall.friends.size === 0 && [...document.querySelectorAll('#heads span')].filter((e) => !e.hidden).length === 1));
  await b.evaluate(() => document.getElementById('denMic').focus()); await b.tap('#denPick'); await shows(b, '#shelf');
  await a.bringToFront(); check('two want two games now, so it is what the one who leads wants', await next(a, 'Billiards')); await a.evaluate(() => document.querySelector('#denList [data-mate="1"]').focus()); await a.keyboard.press('Enter'); await next(a, slide.en); await a.evaluate(() => document.getElementById('denGo').focus()); await a.keyboard.press('Enter');
  for (const p of [a, b]) await p.waitForFunction(() => document.getElementById('wait').hidden && document.querySelector('#stage iframe')?.contentWindow.slide?.view);
  check('one press takes everybody along, even out of the list', await b.evaluate(() => window.lobbyTable.game) === 'slide');
  check('but not who walks in the hall: they hear of it', await soon(c, () => /P1 Ann has started/.test(document.getElementById('toast').textContent)) && await c.locator('#stage iframe').count() === 0, await c.locator('#toast').textContent());
  const inside = (p) => p.frames().find((f) => /games\/slide/.test(f.url()));
  check('and who began also leads at the table', await inside(a).evaluate(() => window.__party.table.leads) && !(await inside(b).evaluate(() => window.__party.table.leads)));
  for (const p of [b, a]) { await p.bringToFront(); await inside(p).locator('#start').click(); }
  await inside(a).locator('.go:enabled').last().click();
  const run = (p) => inside(p).waitForFunction(() => window.slide.race && window.slide.sim).then(() => inside(p).evaluate(() => [window.slide.sim.s.seed, window.slide.race.order.length].join()), (e) => e.message);
  const both = [await run(a), await run(b)]; check('there they play one round together', both[0] === both[1] && /,2$/.test(both[0]), both.join(' | '));
  // Back from the hall into the room: somebody plays already, and one goes after them.
  await c.bringToFront(); await c.evaluate(() => document.getElementById('room').click()); await shows(c, '#talk'); await pad.press('view'); check('gamepad: from the hall one gets back to where a game is picked', await shows(c, '#den'));
  await c.evaluate(() => { document.querySelector('#denList [data-mate="0"]').click(); }); check('who comes late can go in after the others', await says(c, 'Join them'), await text(c, '#denGo'));
  await c.evaluate(() => document.getElementById('denGo').focus()); await pad.press('south'); check('gamepad: and does', await soon(c, () => window.lobbyTable?.people().length === 3));
  for (const p of [c, b, a]) await p.evaluate(() => document.getElementById('out').click());
  check('after the game everybody is in the room again, with the same game at hand', (await Promise.all([a, b, c].map((p) => shows(p, '#den')))).every(Boolean) && await says(a, '^Play$') && await next(a, slide.en) && await people(a, 3), await text(a, '#denGo'));
  // The one who leads goes: asked once, and the others stay.
  await a.keyboard.press('Escape'); check('keys: one press does not lose the room', await a.locator('#den').isVisible() && /Once more/.test(await text(a, '#toast'))); await a.keyboard.press('Escape');
  await ready(a); check('keys: a second one leaves it', await shows(a, '#title') && await focus(a) === 'together', await focus(a));
  check('the others have another who leads, and the code is told', await people(b, 2) && await people(c, 2) && ((await says(b, '^开始')) || (await says(c, '^Play$'))) && await soon(c, (is) => document.getElementById('denCode').textContent === is, await text(b, '#denCode')), `${code}: ${await text(b, '#denGo')} ${await text(b, '#denCode')}, ${await text(c, '#denGo')} ${await text(c, '#denCode')}`);
  await Promise.all([a, b, c].map((p) => p.context().close()));
}

// The rooms in the same network, seen without a code: by keys, by touch and with a gamepad, over the real way of the
// program for the computer. test/near.mjs has that way by itself.
if (part('near')) {
  const PORT = 47800 + Math.floor(Math.random() * 400), here = addresses()[0] ?? '127.0.0.1', nears = new Map();
  /** As preload.cjs and Near.java give it to the page. */
  const sees = async (page) => {
    await wired(page);
    const near = makeNear((e) => page.evaluate((x) => { for (const f of window.airEars ?? []) f(x); }, e).catch(() => {}), () => [here], PORT);
    nears.set(page, near);
    await page.exposeFunction('airDo', (what, ...given) => (what === 'show' ? near.show('page', ...given) : near.look(...given)));
    await page.addInitScript(() => { if (window.top !== window) return; const ears = window.airEars = new Set(); window.lobbyNear = { show: (n, p) => void window.airDo('show', n, p), look: (on) => void window.airDo('look', on), on(f) { ears.add(f); return () => ears.delete(f); } }; });
  };
  const come = (device, name, tint, { locale = 'en-US', more = async () => {} } = {}) => open(device, locale, async (p) => { await sees(p); return more(p); }, { to: 'title', together: false, kept: { hero: 'fox', name, tint, shadows: false, look: 'low' } });
  const soon = (page, fn, arg) => page.waitForFunction(fn, arg, { timeout: 9000 }).then(() => true, () => false), text = (page, id) => page.locator(id).innerText();
  const rooms = (p, n) => soon(p, (k) => document.querySelectorAll('#nearList button').length === k, n), says = (p, re) => soon(p, (r) => new RegExp(r).test(document.getElementById('nearList').textContent), re);
  const to = async (p) => { await p.evaluate(() => document.getElementById('together').focus()); };
  const [{ page: a }, { page: b }, { page: c, more: pad }] = await Promise.all([come(DESK, 'Ann', 1), come(PHONE, 'Bea', 2, { locale: 'zh-CN' }), come(DESK, 'Cleo', 3, { more: (p) => plug(p, 'xbox') })]);
  await Promise.all([a, b, c].map(ready));
  await b.tap('#together');
  check('phone: the list is there first, and says that there is nobody once it has looked', await shows(b, '#near') && await b.locator('#typing').isHidden() && /正在找/.test(await text(b, '#nearLine')) && await soon(b, () => /还没有房间/.test(document.getElementById('nearLine').textContent)), await text(b, '#party'));
  await b.tap('#byCode'); check('phone: the code is one press away', await shows(b, '#pads') && await b.locator('#near').isHidden()); await b.tap('#byList');
  await to(a); await a.keyboard.press('Enter'); await shows(a, '#party'); await a.keyboard.press('Enter'); await shows(a, '#den');
  const code = await text(a, '#denCode');
  check('a room that somebody opens comes by itself', await rooms(b, 1) && await b.evaluate((k) => { const e = document.querySelector('#nearList button'); return e.children[0].textContent === 'Ann' && e.children[1].textContent === '1/8' && e.children[2].textContent === `等人一起玩 · ${k}`; }, code), await text(b, '#nearList'));
  await b.tap('#nearList button');
  check('phone: one press and one is in it', await shows(b, '#den') && await text(b, '#denCode') === code && await soon(a, () => document.querySelectorAll('#denList > :not(.free)').length === 2));
  // With a gamepad, while the one who leads is in a game.
  await to(c); await pad.press('south'); await shows(c, '#party'); check('the list says how many are in it', await rooms(c, 1) && await says(c, '2/8'), await text(c, '#nearList'));
  // With a lock on it. The phone is in it and sees that it is, but cannot open it.
  check('phone: who does not lead has no lock, and reads that all can come in', await b.locator('#denLock').isHidden() && /点一下就能进/.test(await text(b, '#denWho')), await text(b, '#denWho'));
  await a.bringToFront(); await a.keyboard.press('z'); check('keys: whoever leads locks it', await a.locator('#denLock').getAttribute('aria-pressed') === 'true' && /need the code/.test(await text(a, '#denWho')) && await soon(b, () => /上锁了/.test(document.getElementById('denWho').textContent)), await text(a, '#denWho'));
  if (process.env.SHOT) { await a.screenshot({ path: `${process.env.SHOT}/lock-a.png` }); await b.screenshot({ path: `${process.env.SHOT}/lock-b.png` }); }
  check('the list says that it is locked, and not the code', await says(c, 'needs the code') && !(await text(c, '#nearList')).includes(code), await text(c, '#nearList'));
  if (process.env.SHOT) await c.screenshot({ path: `${process.env.SHOT}/lock-c.png` });
  await c.bringToFront(); await c.evaluate(() => document.querySelector('#nearList button').focus()); await pad.press('south');
  check('gamepad: a press asks for the code', await shows(c, '#pads') && /Ann.*locked/.test(await text(c, '#partySay')) && await c.evaluate(() => !!document.activeElement.closest('#pads')) && await c.locator('#den').isHidden(), `${await text(c, '#partySay')} ${await focus(c)}`);
  await c.keyboard.type(code); check('with it one is in', await shows(c, '#den') && await text(c, '#denCode') === code && await soon(c, () => /Locked/.test(document.getElementById('denWho').textContent)), await text(c, '#partySay'));
  await c.evaluate(() => { for (let i = 0; i < 2; i++) document.querySelector('#den .back').click(); }); await to(c); await pad.press('south'); await shows(c, '#near'); await rooms(c, 1);
  await a.bringToFront(); await a.click('#denLock'); check('and it can be unlocked again', await says(c, code) && await soon(b, () => /点一下就能进/.test(document.getElementById('denWho').textContent)), await text(c, '#nearList')); await c.bringToFront();
  await pad.press('r1'); check('gamepad: the shoulders change to the code', await shows(c, '#pads') && await c.locator('#near').isHidden()); await pad.press('l1'); check('gamepad: and back', await shows(c, '#near'));
  await a.evaluate(() => { location.hash = 'slide'; }); check('and what they play', await says(c, 'playing '), await text(c, '#nearList')); await a.evaluate(() => document.getElementById('out').click());
  await says(c, 'waiting'); await c.evaluate(() => document.getElementById('host').focus());
  for (let i = 0; i < 3 && !await c.evaluate(() => !!document.activeElement.closest('#nearList')); i++) await pad.press(i ? 'down' : 'right');
  check('gamepad: the stick gets to the room', await c.evaluate(() => !!document.activeElement.closest('#nearList')), await focus(c));
  if (process.env.SHOT) await c.screenshot({ path: `${process.env.SHOT}/near-c.png` });
  await pad.press('south'); check('gamepad: and a press leads into it', await shows(c, '#den') && await text(c, '#denCode') === code);
  // The one who leads goes. For somebody who looks it stays the same room.
  const { page: d } = await come(DESK, 'Dora', 4); await ready(d); await to(d); await d.keyboard.press('Enter'); await rooms(d, 1);
  await d.evaluate(() => { window.most = 0; const list = document.getElementById('nearList'); window.same = list.firstChild; new MutationObserver(() => { window.most = Math.max(window.most, list.children.length); }).observe(list, { childList: true }); });
  await a.bringToFront(); await a.keyboard.press('z'); await says(d, 'needs the code'); await a.keyboard.press('Escape'); await a.keyboard.press('Escape'); await shows(a, '#title');
  check('when somebody else leads, the room is there once, by the new name', await says(d, 'Bea|Cleo') && await rooms(d, 1) && await d.evaluate(() => window.most) <= 1, `${await text(d, '#nearList')} ${await d.evaluate(() => window.most)}`);
  check('and it is still locked', await says(d, 'needs the code'), await text(d, '#nearList'));
  const next = await soon(b, () => !document.getElementById('denLock').hidden) && await b.locator('#denLock').isVisible();
  if (next) await b.tap('#denLock'); else { await c.bringToFront(); await pad.press('l2'); }
  check(`${next ? 'phone: a tap' : 'gamepad: the trigger'} of the new one opens it`, await soon(d, () => !/needs the code/.test(document.getElementById('nearList').textContent)), await text(d, '#nearList'));
  await d.bringToFront(); await d.evaluate(() => document.getElementById('host').focus());
  for (let i = 0; i < 3 && !await d.evaluate(() => !!document.activeElement.closest('#nearList')); i++) await d.keyboard.press(i ? 'ArrowDown' : 'ArrowRight');
  await d.keyboard.press('Enter'); check('keys: the arrows and Enter lead into it', await shows(d, '#den') && await soon(c, () => document.querySelectorAll('#denList > :not(.free)').length === 3), await text(d, '#partySay'));
  for (const p of [b, c, d]) await p.evaluate(() => { for (let i = 0; i < 2; i++) document.querySelector('#den .back').click(); });
  await to(a); await a.bringToFront(); await a.keyboard.press('Enter'); await shows(a, '#party'); check('a room that nobody is in is gone', await rooms(a, 0), await text(a, '#nearList'));
  await a.keyboard.press('b'); check('keys: a letter leads to the code', await shows(a, '#code') && /^B/.test((await text(a, '#code')).trim())); await a.keyboard.press('Backspace'); await a.click('#byList');
  // What others show, good and bad, on every screen and in every language.
  const odd = makeNear(() => {}, () => [here], PORT), put = (i, more) => odd.show(`r${i}`, `odd-${i}-1`, [JSON.stringify({ g: 'browsiege', v: ROOM.version, i: `r${i}`, t: 1, s: 1, c: `BCD${'FGHJKMN'[i]}`, n: `Room ${i}`, p: 2, m: 8, d: {}, ...more })]);
  put(0, { p: 8 }); put(1, { l: 1 }); put(2, { v: 7 }); put(3, { n: '<b id=evil>x</b>WWWWWWW', b: 1, d: { in: '<i>' } }); put(4, { d: { in: 'pool' } }); put(5, { d: 7 });
  check('rooms one cannot go into are there too, with the reason', await rooms(a, 6) && await says(a, 'full · .*closed · .*other version · .*server · ') && await a.locator('#evil').count() === 0, await text(a, '#nearList'));
  for (const [n, want] of [[0, /full/], [1, /nobody in/], [2, /version/i]]) { await a.locator('#nearList button').nth(n).click(); check(`and a press says so: ${want}`, want.test(await text(a, '#partySay')) && await a.locator('#party').isVisible(), await text(a, '#partySay')); }
  await a.evaluate(() => document.querySelector('#nearList button').focus()); for (let i = 0; i < 5; i++) await a.keyboard.press('ArrowDown');
  check('keys: one gets to the last of many, and sees it', await a.evaluate(() => { const e = document.activeElement, r = e.getBoundingClientRect(), l = document.getElementById('near').getBoundingClientRect(); return e === document.querySelector('#nearList').lastChild && r.top >= l.top - 4 && r.bottom <= l.bottom + 4; }), await focus(a));
  for (const p of [b, c, d]) await p.context().close();
  const tell = (p, e) => p.evaluate((x) => { for (const f of window.airEars) f(x); }, e);
  await tell(a, { no: 'blocked' }); check('without leave it says what to do', /settings/.test(await text(a, '#nearLine')), await text(a, '#nearLine')); await tell(a, { no: 'offline' }); check('and without a network too', /local network/.test(await text(a, '#nearLine'))); await tell(a, { no: '' });
  await a.keyboard.press('Escape'); check('who goes on looks no longer', await soon(a, () => window.airEars.size === 0)); await a.context().close();
  await Promise.all([[PHONE, 'zh-CN'], ['iPhone SE', 'de-DE'], [WIDE, 'fr-FR'], [WIDE, 'pt-BR'], [DESK, 'en-US'], [{ viewport: { width: 480, height: 480 } }, 'de-DE'], [{ viewport: { width: 800, height: 500 } }, 'fr-FR']].map(async ([device, locale]) => {
    const name = `${device.viewport ? Object.values(device.viewport).join('x') : device} ${locale}`, { page } = await come(device, 'Eve', 5, { locale, more: async (p) => { if (device.viewport && device !== DESK) await p.addInitScript(() => { if (window.top === window) window.lobbyServer = { now: async () => window.served, on: () => () => {}, lock: async (on) => { window.locks = on; } }; window.served = { code: 'XYZW', people: 2, lock: false }; }); } });
    await press(page, '#together'); await rooms(page, 6);
    const cut = () => page.evaluate(() => [...document.querySelectorAll('#party :is(button,h2,p)')].filter((e) => e.getClientRects().length && !e.closest('#nearList')).filter((e) => { const r = e.getBoundingClientRect(); return e.scrollWidth > e.clientWidth + 1 || r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight || (e.matches('button') && r.height < 43); }).map((e) => `${e.id || e.textContent} ${JSON.stringify(e.getBoundingClientRect())}`).concat((() => { const l = document.getElementById('near').getBoundingClientRect(), d = document.querySelector('#party .deck').getBoundingClientRect(), s = document.getElementById('partySay').getBoundingClientRect(); return l.height && (l.bottom > s.top + 1 || s.bottom > d.top + 1) ? [`over each other ${l.bottom} ${s.top} ${s.bottom} ${d.top}`] : []; })()).join());
    const first = await cut(); if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/near-${name.replace(/ /g, '-')}.png` });
    await tell(page, { no: 'blocked' }); const no = await cut(); await tell(page, { no: '' }); await press(page, '#byCode'); const then = await cut();
    check(`${name}: nothing is cut off, in the list and with the code`, !first && !no && !then, [first, no, then].join(' | '));
    // The buttons of a server on this computer are in the list's page, and those of a room in the next.
    if (device.viewport && device !== DESK) { const w = await page.locator('#serveLock').isVisible(); await press(page, '#serveLock'); check(`${name}: a server has a lock too`, w && await page.evaluate(() => window.locks === true)); }
    await page.evaluate(() => { window.served = null; }); if (!device.viewport || device === DESK) {
      await press(page, '#host'); await shows(page, '#den'); await press(page, '#denLock');
      const out = []; for (const size of device === DESK ? [[1366, 768], [800, 500], [480, 480]] : [null]) { if (size) await page.setViewportSize({ width: size[0], height: size[1] }); await page.waitForTimeout(80); out.push(await page.evaluate(() => [...document.querySelectorAll('#den :is(button,p,b)')].filter((e) => e.getClientRects().length && !e.closest('#denList')).filter((e) => { const r = e.getBoundingClientRect(); return e.scrollWidth > e.clientWidth + 1 && e.clientWidth || r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight; }).map((e) => e.id || e.textContent).concat(new Set([...document.querySelectorAll('#den .does button')].filter((e) => e.getClientRects().length).map((e) => Math.round(e.getBoundingClientRect().top))).size > 1 ? ['two rows'] : []).join())); }
      if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/den-${name.replace(/ /g, '-')}.png` });
      check(`${name}: a locked room has room for its lock`, await page.locator('#denLock').isVisible() && out.every((o) => !o), out.join(' | '));
    }
    await page.context().close();
  }));
}

if (part('together') && from === 'app') {
  const site = createServer((q, r) => {
    const p = q.url === '/' ? '/index.html' : q.url.split('?')[0];
    try { const b = readFileSync(`app/www${p}`); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }).end(b); } catch { r.writeHead(404).end(); }
  }).listen(0);
  const enter = async (device, url, kept) => {
    const page = await (await browser.newContext({ ...device, locale: 'en-US' })).newPage();
    page.setDefaultTimeout(20000);
    page.on('pageerror', (e) => check('no errors', false, e.message));
    await page.addInitScript((k) => { if (window.top === window) localStorage.lobby = JSON.stringify({ ...k, shadows: false, look: 'low' }); }, kept);
    await wired(page);
    await page.goto(url); await page.waitForSelector('#title:not([hidden])'); await press(page, '#enter'); await page.waitForSelector('#multi:not([hidden])'); await press(page, '#multi');
    return page;
  };
  const heads = (page) => page.evaluate(() => [...document.querySelectorAll('#heads span')].map((e) => `${e.firstChild.textContent} ${e.lastChild.textContent}`).sort().join(' | '));
  const a = await enter({ viewport: { width: 800, height: 500 } }, URL, { hero: 'fox', tint: 1, name: 'Ann' });
  await press(a, '#host'); await a.waitForSelector('#room:not([hidden])');
  const b = await enter(devices[PHONE], `http://localhost:${site.address().port}/`, { hero: 'croc', tint: 2, name: 'Bob' });
  await b.keyboard.type(await a.locator('#room b').innerText());
  await b.waitForSelector('#room:not([hidden])'); await ready(b); await ready(a);
  check('computer and phone: both are in one room', await a.waitForFunction(() => document.querySelectorAll('#heads span').length === 2).then(() => true, () => false), await heads(a));
  const deep = (p) => p.evaluate(() => window.__hall.where('exit')[1]);
  check('and the hall is the same', (await deep(a)) === (await deep(b)), `${await deep(a)} ${await deep(b)}`);
  // The apps up to 0.23 have another hall, with everything elsewhere. Whoever stands at something there stands at it here, and the other way round.
  const plan = await import('./src/hall/plan.ts'); plan.survey();
  const astray = plan.PLACES.filter((p) => !['slots2', 'wheel'].includes(p.id)).filter((p) => { const o = plan.there(...p.at, plan.lift(...p.at)), h = plan.here(o.x, o.z, o.y, o.d); return Math.hypot(h.x - p.at[0], h.z - p.at[1]) > 1 || Math.abs(h.y - plan.lift(...p.at)) > 0.1; }).map((p) => p.id);
  check('who is in the hall of an older app is put where that is here', !astray.length && Math.hypot(...[plan.here(32.8, 8.4, 1.2, 104.5)].map((h) => [h.x - plan.placeOf('poker').at[0], h.z - plan.placeOf('poker').at[1]])[0]) < 3, astray.join());
  /** Whether the friend whom `p` sees is at that place in the hall of `p`, or on a seat of it. */
  const seen = async (p, id, sat) => { await p.bringToFront(); return p.waitForFunction(([i, s]) => { const h = window.__hall, f = [...h.friends.values()][0]; if (!f) return false; const [x, z] = h.where(i); return s ? h.sits(f) > 0 && Math.hypot(f.x - x, f.z - z) < 5 : Math.hypot(f.x - x, f.z - z) < 1; }, [id, sat], { timeout: 8000 }).then(() => true, () => false); };
  const spots = (p) => p.evaluate(() => JSON.stringify([...window.__hall.friends.values()].map((f) => [f.x, f.z])));
  for (const [from, to, says] of [[a, b, 'the phone sees who is at the computer'], [b, a, 'the computer sees who is at the phone']]) {
    for (const id of ['exit', 'bank', 'gifts', 'sofa']) { await from.bringToFront(); await from.evaluate((i) => window.__hall.stand(i), id); await from.waitForTimeout(300); check(`${says} at the ${id}`, await seen(to, id), `${await spots(to)} ${await to.evaluate((i) => window.__hall.where(i).join(), id)}`); }
    await from.bringToFront(); await from.evaluate(() => { const h = window.__hall; h.stand('bar'); h.sit(); }); await from.waitForTimeout(300);
    check(`${says} on a stool of the bar`, await seen(to, 'bar', true), await spots(to));
    await from.evaluate(() => { window.__hall.rise(); window.__hall.stand('exit'); });
  }
  // One plays, the other does not.
  await a.bringToFront(); await a.evaluate(() => { location.hash = 'hearts'; }); await a.waitForTimeout(1500); await b.bringToFront(); await b.waitForTimeout(500);
  check('who plays something stays in the room for the other', (await heads(b)) === 'P1 Ann (playing Hearts) | P2 Bob', await heads(b));
  await a.bringToFront(); await a.evaluate(() => document.getElementById('out').click()); await a.waitForTimeout(500);
  for (const p of [a, b]) { await p.bringToFront(); await p.evaluate(() => { location.hash = 'hoops'; }); await inGame(p, 'hoops'); }
  const inside = (p) => p.frames().find((f) => /games\/hoops/.test(f.url()));
  for (const p of [a, b]) { await p.bringToFront(); await p.waitForTimeout(800); await inside(p).evaluate(() => document.querySelector('#start').click()); }
  await a.bringToFront(); await inside(a).locator('.go:enabled').last().click();
  const plays = (p) => inside(p).waitForFunction(() => document.body.classList.contains('playing'), null, { timeout: 10000 }).then(() => true, () => false);
  check('computer and phone play one game together', (await plays(a)) && (await plays(b)) && await a.evaluate(() => window.lobbyTable.people().length === 2));
  site.close();
}

if (part('walk')) {
  const walks = [];
  const me = (page) => page.evaluate(() => { const { x, z } = window.__hall.me; return { x, z, here: window.__hall.here?.id ?? '' }; });
  const at = (page, id) => page.waitForFunction((i) => window.__hall.here?.id === i, id, { timeout: 20000 });
  /** Until the camera rests, or what one touches is not there any more. */
  const still = (page) => page.evaluate(async () => { let was = ''; for (let n = 0; n < 60; n++) { const now = String(window.__hall.spot(30, 30)?.map(Math.round)); if (now === was) return; was = now; for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame); } });
  /** Whether this turns a page of the shop, with nothing going up or down. */
  const leafs = async (page, act) => {
    await page.waitForTimeout(400);
    const look = page.evaluate(async () => { const tops = () => [...document.querySelectorAll('#shopList > *')].filter((e) => e.getClientRects().length).map((e) => Math.round(e.getBoundingClientRect().top)), at = () => [...document.querySelectorAll('#shop .dots i')].findIndex((e) => e.className === 'at'), was = new Set(tops()), from = at(), odd = new Set(); window.looks = true; for (const end = performance.now() + 600; performance.now() < end;) { for (const y of tops()) if (!was.has(y)) odd.add(y); await new Promise(requestAnimationFrame); } return { from, to: at(), odd: [...odd] }; });
    // A key can be faster than the question.
    await page.waitForFunction(() => window.looks); await act(); const r = await look; await page.evaluate(() => { window.looks = false; }); return { ok: r.to === r.from + 1 && !r.odd.length, why: JSON.stringify(r) };
  };
  /** Where to touch to go there. */
  const point = async (page, id) => { await still(page); return page.evaluate((i) => { const h = window.__hall; for (let y = 90; y < innerHeight - 150; y += 12) for (let x = 20; x < innerWidth - 20; x += 12) { const u = h.under(x, y); if (u?.place?.id === i && document.elementFromPoint(x, y).id === 'ways') return [x, y]; } return null; }, id); };
  walks.push(async () => { // A game has the machine to itself.
    const { page } = await open(DESK, 'en-US', (p) => p.addInitScript(() => { if (window.top !== window) return; const ask = window.requestAnimationFrame.bind(window); window.asked = 0; window.requestAnimationFrame = (f) => { window.asked++; return ask(f); }; }), { to: 'hall' });
    const way = () => page.evaluate(() => { const h = window.__hall; h.stand('exit'); h.go(...h.where('bar'), 'bar'); const n = h.path.length; h.halt(); return n; });
    const steps = await way();
    await page.evaluate(() => { const h = window.__hall; h.cup = 2; document.getElementById('gulp').click(); h.cup = 2; window.old = document.getElementById('view'); window.gone = new WeakRef(h); });
    for (let n = 0; n < 2; n++) {
      await page.evaluate(() => { location.hash = 'escape'; });
      await inGame(page, 'escape'); await page.waitForTimeout(300);
      const quiet = await page.evaluate(async () => { const was = window.asked; await new Promise((r) => setTimeout(r, 700)); return { more: window.asked - was, hall: window.__hall, lost: window.old.getContext('webgl2').isContextLost(), seen: ['view', 'hallway'].map((i) => getComputedStyle(document.getElementById(i)).visibility).join() }; });
      check(`in a game the hall draws nothing and has given its memory back (${n + 1})`, !quiet.more && !quiet.hall && quiet.lost && quiet.seen === 'hidden,hidden', JSON.stringify(quiet));
      await page.evaluate(() => document.getElementById('out').click());
      const back = await page.waitForFunction(() => { const h = window.__hall; return h && !document.getElementById('sign').hidden && { here: h.here?.id, cup: h.cup, fast: h.fast, on: document.body.classList.contains('made') }; }, null, { timeout: 10000 }).then((h) => h.jsonValue());
      check(`and after it one stands at that game as before (${n + 1})`, back.here === 'escape' && back.cup === 2 && back.fast === 1.35 && back.on, JSON.stringify(back));
      await page.evaluate(() => { window.old = document.getElementById('view'); });
    }
    const z = await page.evaluate(() => window.__hall.me.z);
    await page.keyboard.down('KeyS'); const went = await page.waitForFunction((z) => window.__hall.me.z > z + 0.5, z, { timeout: 5000 }).then(() => true, () => false); await page.keyboard.up('KeyS');
    check('and can walk on', went);
    check('the hall is the same each time', await way() === steps);
    await page.context().close();
  });
  walks.push(async () => { // Smooth rather than sharp.
    const { page } = await open(WIDE, 'fr-FR', undefined, { to: 'title' });
    await ready(page);
    const r = await page.evaluate(() => {
      window.requestAnimationFrame = () => 0;
      const h = window.__hall, wide = () => document.getElementById('view').width, feed = (ms, n = 50) => { for (let i = 0; i < n; i++) h.pace(ms); return wide(); };
      h.tune({ ...h.how, sharp: 0 }); const full = wide(), fine = feed(16.7), hitch = (h.pace(150), feed(16.7, 49));
      // A slow card gets less to paint until it keeps up.
      const less = feed(24), more = feed(19), held = feed(16.7);
      // Where that does not help it stays sharp.
      h.tune({ ...h.how }); for (let i = 0; i < 8; i++) feed(33.3);
      const saver = wide(); h.tune({ ...h.how, sharp: 1 }); const high = wide(); feed(40);
      // However large the window is, and however fine the screen.
      Object.defineProperty(window, 'devicePixelRatio', { value: 2, configurable: true }); h.tune({ ...h.how, sharp: 0 }); h.size(1920, 1080);
      const c = document.getElementById('view');
      return { fine: fine === full && hitch === full, slow: less < full && more < less && held === more, saver: saver === full, high: high === full, most: c.width * c.height };
    });
    check('the hall is painted less sharp when it is slow, and only if that helps', r.fine && r.slow && r.saver && r.high && r.most > 3e6 && r.most < 3.3e6, JSON.stringify(r));
    await page.context().close();
  });
  walks.push(async () => { // The frame rate, for whoever wants to see it.
    const { page } = await open(DESK, 'en-US', undefined, { to: 'hall' });
    const off = await page.locator('#fps').isHidden();
    await press(page, '#cog', '#tabs > :nth-child(4)'); await page.locator('[data-set=fps] button').last().click(); await press(page, '#done');
    check('the frame rate shows when it is asked for', off && await page.waitForFunction(() => /^\d+ FPS$/.test(document.getElementById('fps').innerText), null, { timeout: 4000 }).then(() => true, () => false));
    await page.context().close();
  });
  walks.push(async () => { // Everywhere.
    const { page } = await open(DESK, 'en-US', undefined, { to: 'hall' });
    // Every place can be reached on foot from the door, and nobody ends up inside of something.
    const far = await page.evaluate((ids) => ids.filter((id) => { const h = window.__hall; h.stand('exit'); h.go(...h.where(id), id); for (let i = 0; i < 1500; i++) if (h.walk(0.02, 0, 0) === id) return h.here?.id !== id; return true; }), [...GAMES.map((g) => g.id), 'wheel', 'mirror', 'gifts', 'bank', 'scores', 'bar', 'sofa', 'sofa2']);
    check('every place can be reached on foot', !far.length, far.join());
    // Everybody who works or plays there is to be seen: behind the desk, the bar and the counter of the shop too.
    const gone = await page.evaluate(() => { const h = window.__hall, c = h.folk.canvas, g = c.getContext('2d'); return h.sitters.filter(([i]) => { const s = h.faces[h.guests.length + 1 + i], x = Math.round(s.l * c.width), t = Math.round(s.t * c.height), d = g.getImageData(x, t, Math.round(((s.r - s.l) * c.width) / 9), Math.round((s.b - s.t) * c.height)).data; return !d.some((v, k) => k % 4 === 3 && v > 0); }).map(([, p]) => p.id); });
    check('nobody is missing at the desks and the tables', !gone.length, gone.join());
    const out = await page.evaluate(() => { const h = window.__hall; h.stand('exit'); let a = 1; for (let i = 0; i < 60000; i++) { if (i % 40 === 0) a = Math.sin(i * 12.9898) * 43758.5453 % 7; h.walk(0.02, Math.cos(a), Math.sin(a)); const { x, z } = h.me; if (!(Math.hypot((x - 62.5) / 61.5, Math.min(0, z - 44.5) / 43) < 1 && z < 77.2)) return `${x} ${z}`; } return ''; });
    check('nobody walks through the walls', !out, out);
    await page.context().close();
  });
  walks.push(async () => { // Keys.
    const { page } = await open(DESK, 'en-US', undefined, { to: 'hall' });
    const a = await me(page);
    const gets = (f, v) => page.waitForFunction(f, v, { timeout: 5000 }).catch(() => {});
    await page.keyboard.down('ArrowUp'); await gets((z) => window.__hall.me.z < z - 1.2, a.z); await page.keyboard.up('ArrowUp');
    const b = await me(page);
    check('keyboard: the arrows walk', b.z < a.z - 1 && Math.abs(b.x - a.x) < 0.1, JSON.stringify(b));
    await page.keyboard.down('KeyD'); await gets((x) => window.__hall.me.x > x + 1, b.x); await page.keyboard.up('KeyD');
    check('keyboard: so does WASD', (await me(page)).x > b.x + 0.8, JSON.stringify(await me(page)));
    await page.evaluate(() => window.__hall.stand('hoops'));
    await page.waitForSelector('#sign:not([hidden])');
    check('its card says what is played here', (await page.locator('#sign b').innerText()) === 'Popup Hoops' && (await page.locator('#play .cap').innerText()) === 'E');
    await page.keyboard.press('e');
    await inGame(page, 'hoops');
    await page.frameLocator('iframe').locator('a.hall:visible').first().click();
    await page.waitForFunction(() => !document.querySelector('iframe') && !document.getElementById('hallway').inert && !!window.__hall);
    check('back from the game, one stands where one played', (await me(page)).here === 'hoops' && page.url() === URL);
    await page.keyboard.press('c');
    check('keyboard: C changes the animal', await shows(page, '#cast'));
    await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter'); await page.keyboard.press('Escape');
    check('and one goes on', await shows(page, '#cast', 'hidden') && (await kept(page)).hero === 'croc');
    await page.keyboard.press('l');
    await shows(page, '#shelf');
    check('keyboard: L shows all games, at the one where one stands', await focus(page) === 'go-hoops', await focus(page));
    await page.keyboard.press('Escape');
    check('keyboard: Escape leads back into the hall', await shows(page, '#hallway'));
    await page.context().close();
  });
  // The prize wheel, the bag and the clothes. `luck` makes the wheel stop there.
  const bag = (o) => (p) => p.addInitScript((v) => { if (window.top !== window) return; localStorage['hall-goods'] ??= JSON.stringify(v); localStorage['byte-purse'] ??= '{"n":500}'; }, { own: [], on: {}, bag: {}, tickets: 2, day: new Date().toLocaleDateString('en-US').replace(/(\d+)\/(\d+)\/(\d+)/, '$3-$1-$2'), seen: 0, part: 0, ...o });
  const goods = (page) => page.evaluate(() => JSON.parse(localStorage['hall-goods'])), coins = (page) => page.evaluate(() => JSON.parse(localStorage['byte-purse']).n);
  const luck = (page, ...all) => page.evaluate((all) => { const was = Math.random; Math.random = () => (all.length ? all.shift() : was()); if (!all.length) Math.random = was; }, all);
  const won = (page) => page.waitForSelector('#prize:not([hidden])', { timeout: 20000 });
  walks.push(async () => { // Keys.
    const { page } = await open(DESK, 'en-US', bag({ bag: { trail: 1, big: 1, balloon: 1, confetti: 2 } }), { to: 'hall' });
    await page.evaluate(() => window.__hall.stand('wheel'));
    await page.waitForFunction(() => document.querySelector('#sign b').textContent === 'Prize wheel');
    await page.keyboard.press('e');
    check('keyboard: the wheel opens, with its chances', await shows(page, '#luck') && await focus(page) === 'spin' && (await page.locator('#oddsList b').allInnerTexts()).reduce((s, x) => s + parseInt(x), 0) === 100);
    await luck(page, 0.55, 0.1, 0); await page.keyboard.press('Enter');
    const early = await goods(page);
    check('what is won is there before the wheel stands', early.own.join() === 'party' && early.tickets === 1, JSON.stringify(early));
    await page.keyboard.press('Enter'); await won(page);
    check('keyboard: one turn takes one ticket, however often one presses', (await goods(page)).tickets === 1 && await page.locator('#prizeName').innerText() === 'Party hat', await page.locator('#prizeName').innerText());
    await page.keyboard.press('ArrowLeft'); await page.keyboard.press('Enter');
    check('keyboard: and it can be put on at once', (await goods(page)).on.hat === 'party' && await page.evaluate(() => window.__hall.on.hat) === 'party', await focus(page));
    await luck(page, 0.1); await page.keyboard.press('Enter'); await won(page);
    check('bytes that are won go into the purse', await coins(page) === 510, await coins(page));
    await page.keyboard.press('Enter'); await page.waitForTimeout(200);
    check('without a ticket it says how to get one', (await goods(page)).tickets === 0 && await coins(page) === 510 && await page.locator('#luckSay').innerText() !== '' && !(await page.locator('#spin').innerText()).includes('…'));
    await page.keyboard.press('Escape'); await shows(page, '#luck', 'hidden'); await page.keyboard.press('b');
    check('keyboard: B uses the gadget at hand, right in the hall', await page.waitForFunction(() => { const b = JSON.parse(localStorage['hall-goods']).bag; return (b.confetti ?? 0) + (b.trail ?? 0) + (b.big ?? 0) + (b.balloon ?? 0) === 4; }, null, { timeout: 4000 }).then(() => true, () => false), JSON.stringify(await goods(page)));
    // The gift shop.
    await page.evaluate(() => { const g = JSON.parse(localStorage['hall-goods']); g.bag = { trail: 1, big: 1, balloon: 1 }; localStorage['hall-goods'] = JSON.stringify(g); window.__hall.stand('gifts'); }); await page.waitForFunction(() => window.__hall.here?.id === 'gifts' && !document.getElementById('sign').hidden); await drawnTwice(page);
    for (const what of ['trail', 'big', 'balloon']) {
      await page.keyboard.press('e'); check(`keyboard: the gift shop opens for ${what}`, await shows(page, '#shop') && await focus(page) !== 'shopBuy', await focus(page));
      await page.evaluate((w) => { const b = (c) => document.querySelector(`#shop ${c}`), e = b(`[data-id=${w}]`); b('#aisles > :nth-child(4)').click(); for (let n = 0; n < 9; n++) b('.less').click(); for (let n = 0; n < 9 && e.hidden; n++) b('.more').click(); e.focus(); if (!document.getElementById('shopTake').hidden) document.getElementById('shopTake').click(); }, what);
      check(`shop: ${what} is taken along, for nothing`, await page.locator('#shopTake').isHidden() && await coins(page) === 510, JSON.stringify(await goods(page)));
      await page.keyboard.press('Escape'); await shows(page, '#shop', 'hidden'); await page.keyboard.press('b'); await page.waitForFunction((w) => window.__hall.has.includes(w), what);
    }
    check('three things at once, and the seconds of each', await page.evaluate(() => [...window.__hall.has].sort().join()) === 'balloon,big,trail' && await page.locator('#works > div').count() === 3, await page.evaluate(() => window.__hall.has.join()));
    await page.keyboard.press('e'); await shows(page, '#shop'); await page.evaluate(() => { document.querySelector('#aisles > :nth-child(4)').click(); const e = document.querySelector('#shopList [data-id=board]'); for (let n = 0; n < 9 && e.hidden; n++) document.querySelector('#shop .more').click(); e.focus(); });
    await page.keyboard.press('Enter'); const at = await focus(page), had = await coins(page); await page.keyboard.press('Enter');
    check('shop: the first press only looks, the second buys', at === 'shopBuy' && had === 510 && (await goods(page)).bag.board === 1 && (await goods(page)).held === 'board' && await coins(page) === 504, `${at} ${await coins(page)}`);
    const aisle = () => page.locator('#aisles [aria-pressed=true]').innerText(), first = await aisle(); await page.keyboard.press('e'); check('keyboard: E turns to the clothes', await aisle() !== first);
    const x = await leafs(page, () => page.keyboard.press('x')); check('keyboard: X slides to the next page, to the side only', x.ok, x.why);
    await page.keyboard.press('Escape'); check('keyboard: Escape leaves the shop', await shows(page, '#shop', 'hidden'));
    // Through a game and back.
    await page.evaluate(() => { location.hash = 'escape'; }); await inGame(page, 'escape');
    await page.evaluate(() => document.getElementById('out').click()); await page.waitForFunction(() => window.__hall && !document.getElementById('hallway').inert);
    check('after a game one still wears it, and what was used goes on', await page.evaluate(() => window.__hall.on.hat === 'party' && window.__hall.has.length === 3), await page.evaluate(() => window.__hall.has.join()));
    await page.context().close();
  });
  walks.push(async () => { // The clothes, by keys.
    const { page } = await open(DESK, 'en-US', bag({}), { to: 'hall' });
    await page.keyboard.press('c'); await shows(page, '#cast'); await page.keyboard.press('e');
    check('keyboard: E and Q turn from the animals to the hats and back', await page.locator('#slots [aria-pressed=true]').innerText() === 'Hats' || await page.locator('#fit').isVisible(), await page.locator('#slots [aria-pressed=true]').innerText());
    await page.evaluate(() => document.querySelector('#list [data-id=crown]').focus());
    const shown = await page.evaluate(() => [localStorage['hall-goods'], window.__hall.on.hat]);
    check('clothes: looking at one costs nothing', !JSON.parse(shown[0]).own.length && !shown[1] && await coins(page) === 500);
    await page.keyboard.press('Enter'); check('clothes: the first press only asks', await focus(page) === 'fitDo' && await coins(page) === 500, await focus(page));
    await page.keyboard.press('Enter');
    check('clothes: the second buys, and it is on', await coins(page) === 100 && (await goods(page)).on.hat === 'crown' && await page.evaluate(() => window.__hall.on.hat) === 'crown');
    await page.evaluate(() => document.querySelector('#list [data-id=halo]').focus()); await page.keyboard.press('Enter'); await page.keyboard.press('Enter');
    check('clothes: too expensive is said', await coins(page) === 100 && await shows(page, '#toast') && !(await goods(page)).own.includes('halo'));
    await page.keyboard.press('q'); await page.keyboard.press('Escape');
    check('clothes: what was only tried on is off again', await page.evaluate(() => window.__hall.on.hat) === 'crown' && await shows(page, '#cast', 'hidden'));
    await page.keyboard.press('c'); await page.locator('#cast .name input').fill('queen');
    check('clothes: Q and E can still be written in a name', await page.locator('#fit').isHidden() && (await kept(page)).name === 'queen');
    await page.context().close();
  });
  for (const kind of ['xbox', 'switch']) walks.push(async () => {
    const { page, more: pad } = await open(DESK, 'en-US', async (p) => { await bag({ bag: { soap: 1 } })(p); return plug(p, kind); }, { to: 'hall' }), [yes, no] = kind === 'switch' ? ['east', 'south'] : ['south', 'east'];
    await page.evaluate(() => window.__hall.stand('wheel')); await page.waitForFunction(() => window.__hall.here?.id === 'wheel' && !document.getElementById('sign').hidden); await drawnTwice(page); await pad.press(yes);
    check(`${kind}: the wheel opens`, await shows(page, '#luck'));
    await luck(page, 0.3, 0); await pad.press(yes); await won(page);
    check(`${kind}: and turns`, (await goods(page)).bag.confetti === 2, JSON.stringify(await goods(page)));
    await pad.press(no); await page.evaluate(() => window.__hall.stand('gifts')); await page.waitForFunction(() => window.__hall.here?.id === 'gifts' && !document.getElementById('sign').hidden); await drawnTwice(page); await pad.press(yes);
    check(`${kind}: the gift shop opens`, await shows(page, '#shop'));
    const aisle = () => page.locator('#aisles [aria-pressed=true]').innerText(), first = await aisle(); await pad.press('r1'); const second = await aisle(); await pad.press('l1', 'l1'); const x = await leafs(page, () => pad.press('r2')); await pad.press('r1');
    check(`${kind}: and the triggers turn the pages, to the side only`, x.ok, x.why);
    check(`${kind}: the shoulders turn to the clothes and back`, first !== second && await aisle() === first, second);
    await page.evaluate(() => { document.querySelector('#aisles > :nth-child(4)').click(); const e = document.querySelector('#shopList [data-id=soap]'); for (let n = 0; n < 9 && e.hidden; n++) document.querySelector('#shop .more').click(); e.focus(); }); const paid = await coins(page); await pad.press(yes, yes, no);
    check(`${kind}: and one buys`, (await goods(page)).bag.soap === 2 && await coins(page) < paid && await page.locator('#shop').isHidden(), JSON.stringify(await goods(page)));
    await page.evaluate((n) => { localStorage['byte-purse'] = JSON.stringify({ n }); }, paid);
    await pad.press('r2'); check(`${kind}: one button uses what is at hand`, await page.evaluate(() => window.__hall.has.join()) === 'soap', await page.evaluate(() => window.__hall.has.join()));
    await page.evaluate(() => window.__hall.stand('mirror')); await page.waitForFunction(() => window.__hall.here?.id === 'mirror' && !document.getElementById('sign').hidden); await drawnTwice(page); await pad.press(yes, 'r1');
    check(`${kind}: the shoulders turn to the clothes`, await page.locator('#fit').isVisible());
    await pad.press('right', yes, yes);
    check(`${kind}: and one buys a hat`, (await goods(page)).on.hat === 'party' && await coins(page) === 440, JSON.stringify(await goods(page)));
    await pad.press(no); check(`${kind}: and goes`, await shows(page, '#cast', 'hidden'));
    await page.context().close();
  });
  walks.push(async () => { // A finger.
    const { page } = await open(PHONE, 'zh-CN', bag({ bag: { small: 1 } }), { to: 'hall' });
    await page.evaluate(() => window.__hall.stand('wheel')); await page.waitForFunction(() => window.__hall.here?.id === 'wheel' && !document.getElementById('sign').hidden); await drawnTwice(page);
    await page.tap('#play'); await luck(page, 0.99, 0); await page.tap('#spin'); await won(page);
    const g = await goods(page);
    check('phone: the big prize is something rare and 200 bytes', g.own.length === 1 && await coins(page) === 700, JSON.stringify(g));
    await page.tap('#wearIt'); check('phone: put on', Object.values((await goods(page)).on).join() === g.own[0]);
    await page.tap('#luckShut'); await page.tap('#gadget');
    check('phone: a tap uses what is at hand', await page.evaluate(() => window.__hall.has.join()) === 'small' && await page.locator('#works > div').count() === 1);
    await page.evaluate(() => window.__hall.stand('mirror')); await page.waitForFunction(() => window.__hall.here?.id === 'mirror' && !document.getElementById('sign').hidden); await drawnTwice(page); await page.tap('#play'); await page.tap('#slots > :nth-child(5)'); await press(page, '#list [data-id=stripes]');
    const before = await coins(page); await page.tap('#fitDo');
    check('phone: a shirt is tried on, then bought', before === 700 && await coins(page) === 640 && (await goods(page)).on.coat === 'stripes');
    await page.tap('#fitDo'); check('phone: and taken off', !(await goods(page)).on.coat);
    await page.tap('#shut');
    await page.evaluate(() => window.__hall.stand('gifts')); await page.waitForFunction(() => window.__hall.here?.id === 'gifts' && !document.getElementById('sign').hidden); await drawnTwice(page); await page.tap('#play');
    // From the first page of the clothes to the last and back, with a finger: everything slides to the side only.
    const cdp = await page.context().newCDPSession(page), wipe = async (from, to) => { for (const [type, x] of [['touchStart', from], ['touchMove', (from + to) / 2], ['touchMove', to]]) await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [{ x, y: 330 }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
    // On a busy machine the finger takes its time: until the page is another one, and the slide is over.
    const seen = (turns = false) => page.evaluate(async (turns) => { const all = new Set(), at = () => [...document.querySelectorAll('#shop .dots i')].findIndex((e) => e.className === 'at'), was = at(); let end = performance.now() + (turns ? 5000 : 450), gone = !turns; for (; performance.now() < end;) { if (!gone && at() !== was) { gone = true; end = performance.now() + 450; } for (const e of document.querySelectorAll('#shopList > *')) if (e.getClientRects().length) all.add(Math.round(e.getBoundingClientRect().top)); await new Promise(requestAnimationFrame); } return { tops: [...all].sort((a, b) => a - b).join(), at: at(), of: document.querySelectorAll('#shop .dots i').length }; }, turns);
    await page.tap('#aisles > :nth-child(5)'); const first = await seen(), all = [];
    // On GitHub a wipe gets lost now and then, all of it between two pictures.
    const more = process.env.CI ? 2 : 1;
    for (let n = 1; n < first.of * more && all.at(-1)?.at !== first.of - 1; n++) { const s = seen(true); await page.waitForTimeout(60); await wipe(300, 80); all.push(await s); }
    check('phone: a wipe turns the pages of the shop, and nothing moves up or down', first.of > 2 && all.at(-1).at === first.of - 1 && all.every((s) => s.tops === first.tops), JSON.stringify([first, ...all]));
    let back; for (let n = 0; n < more && back !== first.of - 2; n++) { const last = seen(true); await page.waitForTimeout(60); await wipe(80, 300); back = (await last).at; } check('phone: and back', back === first.of - 2);
    check('phone: the dots are below, as at the mirror', await page.evaluate(() => { const y = (q) => document.querySelector(q).getBoundingClientRect(); return y('#shopList').bottom <= y('#shop .dots').top && y('#shop .dots').bottom <= y('#shop .told').top; }));
    await page.tap('#aisles > :nth-child(4)'); await page.waitForTimeout(350);
    await page.tap('#shopList [data-id=confetti]'); const now = await coins(page); await page.tap('#shopBuy');
    check('phone: in the shop a tap looks and the button buys', now === 640 && await coins(page) < now && (await goods(page)).bag.confetti === 1, JSON.stringify(await goods(page)));
    await page.tap('#shopShut');
    await page.context().close();
  });
  walks.push(async () => { // Where things are: games around, the rest along the way in the middle, and room for more.
    const { page } = await open(DESK, 'en-US', undefined, { to: 'hall' });
    const at = await page.evaluate((ids) => ids.map((i) => [i, ...window.__hall.where(i)]), [...GAMES.map((g) => g.id), 'gifts', 'bank', 'scores', 'bar', 'sofa', 'sofa2', 'mirror', 'exit']), [door] = at.filter(([i]) => i === 'exit').map(([, x]) => x);
    const wrong = at.filter(([id, x]) => (id !== 'slots' && GAMES.some((g) => g.id === id) ? Math.abs(x - door) < 13 : Math.abs(x - door) > 13));
    check('the games are at both sides, everything else in the middle', !wrong.length, JSON.stringify(wrong));
    // Each part of the hall has the games of its kind, and its name is at the foot of its stairs.
    const part = ([, x, z]) => { const n = partOf(x, z - 1), s = +(x > MID), a = Math.atan2(Math.abs(x - MID), MIDZ - z); return n === 0 ? 'table' : n === 2 ? ['adventure', 'versus'][s] : a > CUT[s] ? ['puzzle', 'sport'][s] : ['adventure', 'versus'][s]; };
    const stray = at.filter((p) => { const g = GAMES.find((o) => o.id === p[0]); return g && g.id !== 'slots' && part(p) !== g.kind; });
    check('every game is in the part of its kind', !stray.length, JSON.stringify(stray.map((p) => [...p, part(p)])));
    check('no name on the floor is under something', SAYS.length === 6 && SAYS.every((o) => PLACES.every((p) => Math.abs(p.x - o.x) > (p.w + 5) / 2 || Math.abs(p.z - o.z) > (p.d + 1.6) / 2) && STAIRS.every((p) => Math.abs(p.x + p.w / 2 - o.x) > 5 || o.z > p.z + p.d + 0.8)), JSON.stringify(SAYS));
    const long = await page.evaluate(() => { const h = window.__hall, t = performance.now(); for (let i = 0; i < 10; i++) { h.stand('exit'); h.go(...h.where('escape')); } return (performance.now() - t) / 10; });
    check('the way through the whole hall is found at once', long < 40, `${long.toFixed(1)} ms`);
    await page.context().close();
  });
  walks.push(async () => { // Jumping, over what one can get over.
    const { page } = await open(DESK, 'en-US', undefined, { to: 'hall' });
    /** From somewhere, some way, with a jump at once or none, and where that leads. */
    const run = (x, z, dx, dz, jump, n = 60, y = 0) => page.evaluate(([x, z, dx, dz, jump, n, y]) => { const h = window.__hall; h.stand('exit'); Object.assign(h.me, { x, z, y }); if (jump) h.leap(); let top = 0, seen = 0; for (let i = 0; i < n; i++) { h.walk(0.02, dx, dz); top = Math.max(top, h.me.y); if (i === 24) seen = h.me.y; } return { x: h.me.x, z: h.me.z, y: h.me.y, top, seen }; }, [x, z, dx, dz, jump, n, y]);
    const [bx, bz] = await page.evaluate(() => window.__hall.where('bar'));
    let r = await run(bx + 1, bz + 5, -1, 0, false); const stays = r.x > bx - 2.5; r = await run(bx + 1, bz + 5, -1, 0, true);
    check('jump: the bar stops whoever walks, and not whoever jumps', stays && r.x < bx - 3 && r.y === 0, JSON.stringify(r));
    const shut = []; for (let x = 58; x <= 67; x++) if ((await run(x, 34.5, 0, -1, false, 50)).y < 0.5) shut.push(x);
    check('stairs: nothing stands in front of the great ones, over their whole width', !shut.length, shut.join());
    // The gallery: one walks up by the stairs, and jumps up from everywhere else. Its rail holds whoever only walks.
    r = await run(62.5, 30, 0, -1, false, 130); check('stairs: one walks up to the gallery and through both rows to the wheel', r.y === 1.3 && r.z < 13, JSON.stringify(r));
    r = await run(62.5, 10, 0, 1, false, 220, 1.3); check('stairs: and down again', r.y === 0, JSON.stringify(r));
    const up = [], held = []; for (const [x, z, dx, dz] of [[32, 36.5, 0, -1], [44, 31, 0, -1], [81, 31, 0, -1], [93, 36.5, 0, -1], [29, 47, -1, 0], [96, 47, 1, 0], [14, 54.8, 0, -1], [111, 54.8, 0, -1]]) { const a = await run(x, z, dx, dz, true, 45), b = await run(x, z, dx, dz, false, 45); if (a.y !== 1.3) up.push([x, z, a]); if (b.y) held.push([x, z, b]); }
    check('jump: one gets up to the gallery from everywhere below', !up.length, JSON.stringify(up)); check('the rail holds whoever only walks', !held.length, JSON.stringify(held));
    r = await run(38.5, 27, 0, 1, true, 90, 1.3); const walked = await run(38.5, 27, 0, 1, false, 90, 1.3); check('jump: and down again over the rail, which holds whoever walks', r.y < 0.01 && walked.y === 1.3, JSON.stringify([r, walked]));
    r = await page.evaluate(() => { const h = window.__hall; h.stand('pool'); h.leap(); for (let i = 0; i < 16; i++) h.walk(0.02, 0, -1); for (let i = 0; i < 40; i++) h.walk(0.02, 0, 0); const y = h.me.y; h.go(...h.where('bank'), 'bank'); for (let i = 0; i < 1500; i++) if (h.walk(0.02, 0, 0) === 'bank') return { y, there: h.me.y < 0.01 }; return { y }; });
    check('jump: one can stand on a table, and walks off it to where one is sent', r.y > 0.9 && r.there, JSON.stringify(r));
    // Whoever jumps about wildly is never inside of a wall, and never stuck for good.
    const lost = await page.evaluate(() => { const h = window.__hall; h.stand('exit'); let a = 1, held = 0; for (let i = 0; i < 80000; i++) { if (i % 40 === 0) a = Math.sin(i * 12.9898) * 43758.5453 % 7; if (i % 53 === 0) h.leap(); const { x, z } = h.me; h.walk(0.02, Math.cos(a), Math.sin(a)); held = Math.hypot(h.me.x - x, h.me.z - z) < 0.001 ? held + 1 : 0; if (held > 1500 || !(Math.hypot((h.me.x - 62.5) / 61.5, Math.min(0, h.me.z - 44.5) / 43) < 1 && h.me.z < 77.2 && h.me.y >= 0 && h.me.y < 13)) return JSON.stringify(h.me); } return ''; });
    check('jump: nobody gets into a wall or stuck', !lost, lost);
    await page.evaluate(() => window.__hall.stand('exit'));
    const high = () => page.evaluate(async () => { let top = 0; for (let i = 0; i < 90; i++) { top = Math.max(top, window.__hall.me.y); await new Promise(requestAnimationFrame); } return top; });
    await page.keyboard.press('Space'); check('keyboard: Space jumps', await high() > 1);
    await page.evaluate(() => window.__hall.stand('sofa')); await page.waitForFunction(() => document.querySelector('#act').textContent === 'Sit down');
    await page.keyboard.press('e'); await page.waitForFunction(() => window.__hall.seat); await page.keyboard.press('Space');
    check('keyboard: from the sofa too', await high() > 1 && !(await page.evaluate(() => window.__hall.seat)));
    await page.context().close();
  });
  walks.push(async () => { // The map.
    const { page } = await open(DESK, 'en-US', undefined, { to: 'hall' });
    const name = () => page.locator('#planName').innerText();
    check('map: there is a small one', await page.locator('#mini').isVisible() && await page.locator('#mini .cap').innerText() === 'M');
    await page.evaluate(() => window.__hall.stand('bar')); await page.keyboard.press('m');
    check('map: M opens it where one is', await shows(page, '#plan') && await name() === 'Bar', await name());
    await page.keyboard.press('ArrowLeft'); const left = await name(); await page.keyboard.press('ArrowRight');
    check('map: the arrows choose', left === 'Chinese Chess' && await name() === 'Bar', `${left}, ${await name()}`);
    await page.keyboard.press('m'); check('map: M closes it', await shows(page, '#plan', 'hidden'));
    await page.click('#mini');
    const b = await page.locator('#chart').boundingBox(), [x, z] = await page.evaluate(() => window.__hall.where('poker'));
    await page.mouse.click(b.x + (b.width * x) / 125, b.y + (b.height * (z - 2)) / 77.5);
    check('map: a click chooses', await name() === 'Texas Hold’em', `${await name()} ${z}`);
    await page.keyboard.press('Enter'); await at(page, 'poker');
    check('map: and one walks there', await page.locator('#plan').isHidden());
    await page.keyboard.press('Escape'); await press(page, '#tabs > :nth-child(4)'); await page.locator('[data-set=map] button').last().click(); await press(page, '#done');
    check('map: the settings hide the small one', await page.locator('#mini').isHidden() && (await kept(page)).map === false);
    await page.keyboard.press('m'); check('map: and M still shows the large one', await shows(page, '#plan'));
    await page.context().close();
  });
  walks.push(async () => { // The way out.
    const { page } = await open(DESK, 'en-US', undefined, { to: 'hall' });
    let tabs = 0; page.context().on('page', () => tabs++);
    await page.evaluate(() => window.__hall.stand('exit')); await page.waitForFunction(() => document.querySelector('#sign b').textContent === 'Exit');
    await page.keyboard.press('e');
    check('the exit leads to the title, and to no other page', await shows(page, '#title') && !tabs && page.url() === URL, page.url());
    await press(page, '#enter', '#solo'); await page.waitForTimeout(300);
    check('and the next time one stands inside of the door', (await me(page)).here === '' && (await me(page)).z > 60);
    await page.context().close();
  });
  for (const kind of ['xbox', 'switch']) walks.push(async () => { // The same with a gamepad.
    const { page, more: pad } = await open(DESK, 'en-US', (p) => plug(p, kind), { to: 'hall' }), [yes, no] = kind === 'switch' ? ['east', 'south'] : ['south', 'east'];
    await pad.press(no);
    check(`${kind}: one button jumps`, await page.evaluate(async () => { let top = window.__hall.me.y; for (let i = 0; i < 60; i++) { top = Math.max(top, window.__hall.me.y); await new Promise(requestAnimationFrame); } return top; }) > 0.8);
    await pad.press('l1'); check(`${kind}: one opens the map`, await shows(page, '#plan'));
    await pad.press('up', 'up'); const to = await page.locator('#planName').innerText(); await pad.press(yes);
    check(`${kind}: and one walks to what is chosen`, await shows(page, '#plan', 'hidden') && await page.waitForFunction((n) => document.querySelector('#sign:not([hidden]) b')?.textContent === n, to, { timeout: 20000 }).then(() => true, () => false), to);
    await pad.press('l1'); await shows(page, '#plan'); await pad.press(no); check(`${kind}: and back`, await shows(page, '#plan', 'hidden'));
    await page.context().close();
  });
  walks.push(async () => { // And with fingers.
    const { page } = await open(PHONE, 'zh-CN', undefined, { to: 'hall' });
    check('phone: there is no button to jump, and the map is small and at the top left', await page.evaluate(() => { const r = document.getElementById('mini').getBoundingClientRect(), t = document.getElementById('top').getBoundingClientRect(); return !document.getElementById('hop') && r.left < 40 && r.top < 40 && r.width < 80 && r.right < t.left; }));
    await page.tap('#mini'); await shows(page, '#plan');
    const b = await page.locator('#chart').boundingBox(), [x, z] = await page.evaluate(() => window.__hall.where('bank'));
    await page.touchscreen.tap(b.x + (b.width * x) / 125, b.y + (b.height * (z - 2)) / 77.5);
    check('phone: a tap on the map chooses', await page.locator('#planName').innerText() === '服务台', await page.locator('#planName').innerText());
    await page.tap('#planGo'); await at(page, 'bank'); check('phone: and one walks there', true);
    await page.context().close();
  });
  walks.push(async () => { // The mouse.
    const { page } = await open(DESK, 'en-US', undefined, { to: 'hall' });
    await page.evaluate(() => window.__hall.stand('bubbles'));
    const p = await point(page, 'fighter');
    await page.mouse.click(...p);
    await at(page, 'fighter');
    await page.waitForFunction(() => !window.__hall.me.moves);
    check('mouse: a click on a place walks there', true);
    await page.mouse.click(...(await point(page, 'fighter')));
    await inGame(page, 'fighter');
    check('mouse: a click where one stands plays', true);
    await page.context().close();
  });
  walks.push(async () => { // A thumb.
    const { page } = await open(PHONE, 'zh-CN', undefined, { to: 'hall' });
    check('phone: the hint is about fingers', (await page.locator('#tip').innerText()).startsWith('按住'));
    const cdp = await page.context().newCDPSession(page), touch = (type, ...p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p.map(([x, y, id = 0]) => ({ x, y, id })) });
    const a = await me(page);
    await touch('touchStart', [200, 500]); await touch('touchMove', [200, 470]); await touch('touchMove', [200, 440]); await page.waitForTimeout(700);
    const stick = await page.evaluate(() => document.getElementById('stick').classList.contains('on'));
    await touch('touchEnd');
    const b = await me(page);
    check('phone: a thumb steers', stick && b.z < a.z - 1, JSON.stringify(b));
    await page.waitForTimeout(200);
    check('phone: and lets go', Math.abs((await me(page)).z - b.z) < 0.6);
    // A tap where nothing is: from the walk in the middle, at a place, and with a second finger on the way.
    const top = () => page.evaluate(async () => { let up = 0; const from = window.__hall.me.y, a = { ...window.__hall.me }; for (let i = 0; i < 60; i++) { up = Math.max(up, window.__hall.me.y - from); await new Promise(requestAnimationFrame); } return { up, far: Math.hypot(window.__hall.me.x - a.x, window.__hall.me.z - a.z), game: location.hash }; });
    const bare = (place) => page.evaluate((i) => { const h = window.__hall, all = []; for (let y = 90; y < innerHeight - 150; y += 12) for (let x = 20; x < innerWidth - 20; x += 12) { const u = h.under(x, y); if (u?.bare && (u.place?.id ?? '') === i && document.elementFromPoint(x, y).id === 'ways') all.push([x, y]); } return all[all.length >> 1]; }, place);
    const taps = async (p) => { const seen = top(); await page.touchscreen.tap(...p); return seen; };
    await page.evaluate(() => window.__hall.arrive()); await still(page);
    let t = await taps(await bare('')); check('phone: a tap on the bare floor jumps, and goes nowhere', t.up > 1 && t.far < 0.3, JSON.stringify(t));
    await page.evaluate(() => window.__hall.stand('hoops')); await at(page, 'hoops'); await still(page);
    t = await taps(await bare('hoops')); check('phone: and so it does where one can play, without starting the game', t.up > 1 && t.far < 0.3 && !t.game, JSON.stringify(t));
    await page.evaluate(() => window.__hall.arrive()); await still(page);
    // On a busy computer the jump can be over before one has begun to look.
    for (let n = 0; n < 3 && !(n && t.up > 1); n++) {
      await touch('touchStart', [200, 500]); await touch('touchMove', [200, 470]); await touch('touchMove', [200, 440]);
      const seen = top(); await touch('touchStart', [200, 440], [300, 600, 1]); await touch('touchEnd', [300, 600, 1]); t = await seen; await touch('touchEnd');
    }
    check('phone: whoever walks jumps with another finger, and walks on', t.up > 1 && t.far > 1, JSON.stringify(t));
    await page.evaluate(() => { const h = window.__hall; h.stand('bubbles'); });
    const p = await point(page, 'fighter');
    await page.touchscreen.tap(...p);
    await at(page, 'fighter');
    await page.waitForFunction(() => !window.__hall.me.moves);
    check('phone: a tap on a place walks there', true);
    await page.tap('#play');
    await inGame(page, 'fighter');
    check('phone: the button plays', true);
    await page.goBack();
    await page.waitForFunction(() => !document.querySelector('iframe') && !document.getElementById('hallway').inert);
    await page.tap('#self');
    check('phone: one’s own picture opens the exchange, with the hall behind', await shows(page, '#bank') && await page.locator('#hallway').isVisible() && await page.evaluate(() => /rgba/.test(getComputedStyle(document.getElementById('bank')).backgroundColor)));
    await page.tap('#bankShut');
    await page.setViewportSize(devices[WIDE].viewport);
    await page.waitForTimeout(300);
    check('phone: turned on its side it is still whole', await page.evaluate(() => { const [x, y] = window.__hall.spot(window.__hall.me.x, window.__hall.me.z); return x > 0 && x < innerWidth && y > 50 && y < document.getElementById('sign').getBoundingClientRect().top + 8; }));
    await page.context().close();
  });
  // The scoreboard.
  const played = (p) => p.addInitScript(() => { const all = [['pool', 'won', 'score', [2, 1]], ['pool', 'lost', 'score', [0, 2]], ['patience', 'won', 'moves', [88]]]; localStorage.scores ??= JSON.stringify({ rounds: all.map(([g, r, u, n], i) => ({ g, t: 1.7e12 + i, r, u, n })), totals: { pool: { n: 2, w: 1, l: 1, d: 0, row: 0, top: 1, best: {} }, patience: { n: 1, w: 1, l: 0, d: 0, row: 1, top: 1, best: { moves: 88 } } } }); });
  const rows = (page) => page.locator('#board .tiles > :visible').allInnerTexts().then((a) => a.map((x) => x.replace(/\s+/g, ' ').trim()));
  walks.push(async () => { // Keys, from the title and in the hall, and a round that a game adds.
    const { page } = await open(DESK, 'en-US', played, { to: 'title' });
    // While the hall is being built behind it, a machine without a graphics card answers nothing for seconds.
    await ready(page);
    await page.focus('#scores'); await page.keyboard.press('Enter');
    check('scoreboard: in the menu', await shows(page, '#board') && await focus(page) === 'boardAll' && /3 rounds, 2 won/.test(await page.locator('#boardSum').innerText()));
    let all = await rows(page);
    check('scoreboard: each game, the last one first', all.length === 2 && /^Solitaire Best: Moves: 88 1 won/.test(all[0]) && /1 won 1 lost/.test(all[1]), all.join(' | '));
    await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
    all = await rows(page);
    check('scoreboard: a game shows its own rounds', all.length === 2 && /Lost 0 : 2/.test(all[0]) && /Won 2 : 1/.test(all[1]), all.join(' | '));
    await page.keyboard.press('Escape');
    check('scoreboard: Escape goes back to all games', await page.locator('#board').isVisible() && (await page.evaluate(() => document.activeElement.dataset.game)) === 'pool');
    await page.keyboard.press('Escape');
    check('scoreboard: and then to the menu', await shows(page, '#board', 'hidden') && await focus(page) === 'scores', await focus(page));
    await press(page, '#enter', '#solo'); await page.waitForFunction(() => window.__hall);
    await page.evaluate(() => window.__hall.stand('scores')); await page.waitForFunction(() => document.querySelector('#act').textContent === 'Look');
    await page.keyboard.press('e');
    check('scoreboard: and in the hall', await shows(page, '#board'));
    await page.locator('#boardLog').click();
    check('scoreboard: the history has them all', (await rows(page)).length === 3);
    await page.keyboard.press('Escape');
    // The popup tide, lost in its first wave.
    await page.evaluate(() => { location.hash = 'tide'; }); await inGame(page, 'tide');
    const tide = async () => { for (;;) { const f = page.frames().find((x) => /tide-(field|wide)/.test(x.url())); if (f && await f.evaluate(() => window.__browsiege?.debug().tide?.phase === 'pick').catch(() => false)) return f; await page.waitForTimeout(100); } };
    const f = await tide();
    for (let i = 0; i < 3 && await f.evaluate(() => window.__browsiege.debug().tide.phase === 'pick'); i++) { await f.evaluate(() => window.focus()); await page.keyboard.press('1'); await page.waitForTimeout(300); }
    await f.evaluate(() => { const g = window.__browsiege, t = g.layer; t.finish(false); });
    await page.evaluate(() => { document.querySelector('iframe').contentWindow.postMessage({ lobby: 'back' }, '*'); });
    await page.evaluate(() => { location.hash = ''; }); await page.waitForFunction(() => !document.querySelector('iframe') && window.__hall);
    await page.evaluate(() => window.__hall.stand('scores')); await page.waitForFunction(() => document.querySelector('#act').textContent === 'Look');
    await page.locator('#play').click(); await page.locator('#boardLog').click();
    all = await rows(page);
    check('scoreboard: a game that ends adds its round', all.length === 4 && /Popup Tide Lost Wave 1/.test(all[0]), all.join(' | '));
    await page.keyboard.press('Escape');
    // Exit 404, where everybody is bitten. Its own test runs it where nothing can be kept.
    await page.evaluate(() => { location.hash = 'escape'; }); await inGame(page, 'escape');
    const e = page.frames().find((x) => x.url().includes('escape.html'));
    await e.locator('#start:enabled').click();
    await e.waitForFunction(() => window.__escape.mode === 'play');
    await e.evaluate(() => { const { s } = window.__escape.sim; s.first = true; for (const x of s.people) x.human = false; });
    // By hand: without a graphics card its pictures come too slowly.
    await e.evaluate(() => { for (let i = 0; i < 400 && window.__escape.mode === 'play'; i++) window.__escape.tick(0.03); });
    await e.waitForSelector('#done:not([hidden])', { timeout: 40000 });
    const kept = await page.evaluate(() => JSON.parse(localStorage.scores).rounds.at(-1));
    check('scoreboard: Exit 404 adds its round too', kept.g === 'escape' && kept.r === 'lost' && kept.u === 'level' && kept.n[0] === 1, JSON.stringify(kept));
    await page.context().close();
  });
  walks.push(async () => { // A finger.
    const { page } = await open(PHONE, 'zh-CN', undefined, { to: 'title' });
    await page.tap('#scores');
    check('phone: an empty scoreboard says so', await shows(page, '#boardNone') && (await page.locator('#boardNone').innerText()).startsWith('还没有战绩'));
    await page.tap('#boardShut');
    await page.evaluate(() => { localStorage.scores = JSON.stringify({ rounds: Array.from({ length: 30 }, (_, i) => ({ g: 'pool', t: 1.7e12 + i, r: 'won', u: 'score', n: [i, 0] })), totals: { pool: { n: 30, w: 30, l: 0, d: 0, row: 30, top: 30, best: {} } } }); });
    await page.tap('#scores'); await page.tap('#board .tiles button');
    const one = await rows(page);
    await press(page, '#board .more'); await page.waitForTimeout(400); for (let i = 0; i < 20 && one.includes((await rows(page))[0]); i++) await page.waitForTimeout(200);
    check('phone: the history is leafed through', /29 : 0/.test(one[0]) && !one.includes((await rows(page))[0]) && await page.locator('#board').evaluate((e) => e.scrollHeight <= e.clientHeight));
    await page.tap('#boardShut');
    check('phone: and closed', await shows(page, '#board', 'hidden'));
    await page.context().close();
  });
  for (const kind of ['xbox', 'switch']) walks.push(async () => {
    const { page, more: pad } = await open(DESK, 'en-US', async (p) => { await played(p); return plug(p, kind); }, { to: 'hall' }), [yes, no] = kind === 'switch' ? ['east', 'south'] : ['south', 'east'];
    await page.evaluate(() => window.__hall.stand('scores')); await pad.frames(4); await pad.press(yes);
    check(`${kind}: the scoreboard opens`, await shows(page, '#board'));
    await pad.press('down'); await pad.press(yes);
    check(`${kind}: one game`, await page.locator('#board .round').count() > 0);
    await pad.press(no); await pad.press(no);
    check(`${kind}: and back to the hall`, await shows(page, '#board', 'hidden'));
    await page.context().close();
  });
  // The exchange, with a purse that somebody has filled in the games.
  const purse = (n, c) => (p) => p.addInitScript(([a, b]) => { try { localStorage['byte-purse'] ??= JSON.stringify({ n: a, c: b, day: '', net: 0, next: 1, seats: {} }); } catch { /* A mod. */ } }, [n, c]);
  const has = (page) => page.evaluate(() => { const p = JSON.parse(localStorage['byte-purse']); return `${p.n} ${p.c}`; });
  const toBank = async (page) => { await page.evaluate(() => window.__hall.stand('bank')); await page.waitForFunction(() => !document.getElementById('sign').hidden && document.querySelector('#sign b').textContent === document.getElementById('helpName').textContent); };
  // The bar and the sofas.
  const seated = (page) => page.evaluate(() => window.__hall.seat?.place ?? '');
  walks.push(async () => { // Keys.
    const { page } = await open(DESK, 'en-US', purse(6, 10), { to: 'hall' }), stand = (id) => page.evaluate((i) => window.__hall.stand(i), id), act = (text) => page.waitForFunction((t) => document.querySelector('#act').textContent === t && !document.querySelector('#sign').hidden, text);
    const far = () => page.evaluate(() => { const h = window.__hall, { x, z } = h.me; for (let i = 0; i < 20; i++) h.walk(0.02, 0, -1); const d = z - h.me.z; h.me.x = x; h.me.z = z; return d; });
    const slow = await far();
    check('there is nothing to drink at first', await page.locator('#glass').isHidden());
    await stand('bar'); await act('Order');
    await page.keyboard.press('e');
    check('bar: one sits down, and there is a list', await shows(page, '#drinks') && await seated(page) === 'bar' && await page.evaluate(() => document.activeElement.closest('#cups') !== null));
    await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter');
    check('bar: a drink can be paid with cookies', await has(page) === '6 8' && await shows(page, '#drinks', 'hidden') && await page.evaluate(() => window.__hall.cup) === 1, await has(page));
    await page.keyboard.press('e'); await shows(page, '#drinks'); await page.keyboard.press('Enter');
    check('bar: only one at a time', await has(page) === '6 8' && /Finish/.test(await page.locator('#toast').innerText()));
    await page.keyboard.press('Escape');
    check('bar: one stays on the stool', await shows(page, '#drinks', 'hidden') && await seated(page) === 'bar');
    await page.keyboard.press('f');
    await page.waitForFunction(() => window.__hall.cup === 0 && window.__hall.fast > 1);
    check('bar: F drinks it, the glass is gone and a clock runs', await page.locator('#gulp').isHidden() && /^[01]:\d\d$/.test((await page.locator('#quick').innerText()).trim()), await page.locator('#quick').innerText());
    await page.keyboard.down('ArrowDown'); await page.waitForTimeout(500); await page.keyboard.up('ArrowDown');
    check('bar: walking gets up', await seated(page) === '' && (await me(page)).z > 40);
    await stand('exit');
    const quick = await far();
    check('and one is faster now', quick > slow * 1.15, `${slow} ${quick}`);
    await stand('bar'); await act('Order'); await page.keyboard.press('e'); await shows(page, '#drinks');
    await page.locator('#cups > :nth-child(3) button').first().click();
    check('bar: nobody drinks on credit', await has(page) === '6 8' && await page.evaluate(() => window.__hall.cup) === 0 && await page.locator('#drinks').isVisible());
    await page.keyboard.press('Escape');
    await stand('sofa'); await act('Sit down');
    await page.keyboard.press('e'); await act('Get up');
    check('sofa: one sits', await seated(page) === 'sofa');
    await page.keyboard.press('e'); await act('Sit down');
    check('sofa: and gets up', await seated(page) === '' && await page.evaluate(() => { const h = window.__hall, { x, z } = h.me; h.walk(0.02, 0, 0); return Math.hypot(h.me.x - x, h.me.z - z) < 0.01; }));
    // From every seat one can get back to the door.
    const caught = await page.evaluate(async () => { const h = window.__hall, bad = []; for (const id of ['bar', 'sofa', 'sofa2']) for (let i = 0; i < 9; i++) { h.stand(id); if (!h.sit([h.me.x - 6 + i * 1.5, h.me.z - 3])) continue; const s = h.seat; h.go(...h.where('exit'), 'city'); let ok = false; for (let n = 0; n < 2000 && !ok; n++) ok = h.walk(0.02, 0, 0) === 'city'; if (!ok) bad.push(`${id} ${s.x} ${s.z}`); } return bad.join(); });
    check('nobody is caught between the seats', !caught, caught);
    await page.context().close();
  });
  walks.push(async () => { // A finger.
    const { page } = await open(PHONE, 'zh-CN', purse(50, 0), { to: 'hall' });
    await page.evaluate(() => window.__hall.stand('bar')); await page.waitForFunction(() => document.querySelector('#act').textContent === '点一杯');
    await page.tap('#play'); await page.tap('#cups > :nth-child(2) button');
    check('phone: a coffee', await has(page) === '45 0' && await shows(page, '#gulp'), await has(page));
    await page.tap('#gulp');
    check('phone: and it is drunk', await page.evaluate(() => window.__hall.cup === 0 && window.__hall.fast === 1.35) && await shows(page, '#quick'));
    await page.evaluate(() => window.__hall.stand('sofa2')); await page.waitForFunction(() => document.querySelector('#act').textContent === '坐下');
    await page.tap('#play');
    check('phone: a seat on the sofa', await seated(page) === 'sofa2');
    await page.context().close();
  });
  for (const kind of ['xbox', 'switch']) walks.push(async () => {
    const { page, more: pad } = await open(DESK, 'en-US', async (p) => { await purse(10, 10)(p); return plug(p, kind); }, { to: 'hall' }), yes = kind === 'switch' ? 'east' : 'south';
    await page.evaluate(() => window.__hall.stand('bar')); await pad.frames(4);
    await pad.press(yes); await shows(page, '#drinks'); await pad.press(yes); await shows(page, '#drinks', 'hidden');
    check(`${kind}: the button to drink is named`, (await page.locator('#gulp .cap').innerText()) === (kind === 'switch' ? 'R' : 'RB'), await page.locator('#gulp .cap').innerText());
    await pad.press('r1');
    check(`${kind}: a drink, bought and drunk`, await has(page) === '8 10' && await page.evaluate(() => window.__hall.fast) === 1.2, await has(page));
    await page.evaluate(() => window.__hall.stand('sofa')); await pad.frames(4); await pad.press(yes);
    check(`${kind}: and a seat on the sofa`, await seated(page) === 'sofa');
    await page.context().close();
  });
  walks.push(async () => { // Keys.
    const { page } = await open(DESK, 'en-US', purse(50, 2050), { to: 'hall' });
    check('exchange: the top right shows the coins', (await page.locator('#self .bytes i').allInnerTexts()).join() === '50,2.05K');
    await toBank(page);
    await page.keyboard.press('e'); await shows(page, '#help'); await page.keyboard.press('f');
    check('exchange: it opens with all cookies on the way to coins', await shows(page, '#bank') && await page.locator('#give').innerText().then((t) => /Cookies/.test(t) && /−2050/.test(t)) && await focus(page) === 'trade', await page.locator('#give').innerText());
    await page.locator('#amount').focus(); await page.keyboard.press('ArrowLeft'); const slid = await page.locator('#get').innerText(); await page.keyboard.press('ArrowRight');
    check('exchange: the arrows move the slider', /\+(1900|2000)/.test(slid) && /\+2050/.test(await page.locator('#get').innerText()), slid);
    await page.locator('#steps button').first().focus(); await page.keyboard.press('Enter');
    check('exchange: one can take less', /\+1950/.test(await page.locator('#get').innerText()), await page.locator('#get').innerText());
    await page.locator('#trade').focus(); await page.keyboard.press('Enter');
    check('exchange: cookies become as many coins', await has(page) === '2000 100' && await page.locator('#self .bytes i').first().textContent() === '2K', await has(page));
    await page.keyboard.press('Enter'); await page.keyboard.press('Enter');
    check('exchange: with none left nothing happens, and it says so', await has(page) === '2100 0' && /nothing/.test(await page.locator('#toast').innerText()), await has(page));
    await page.locator('#flip').focus(); await page.keyboard.press('Enter');
    for (let i = 0; i < 24; i++) await page.locator('#steps button').nth(3).click();
    check('exchange: never more than there is', /−2100/.test(await page.locator('#give').innerText()), await page.locator('#give').innerText());
    await page.evaluate(() => { const f = document.createElement('iframe'); f.src = 'icon.png'; f.onload = () => { f.contentWindow.localStorage['byte-purse'] = JSON.stringify({ n: 40, c: 3, day: '', net: 0, next: 1, seats: {} }); }; document.body.append(f); });
    check('exchange: what a game changes shows at once', await page.waitForFunction(() => document.querySelector('#self .bytes i').textContent === '40' && /−40/.test(document.querySelector('#give').textContent), null, { timeout: 4000 }).then(() => true, () => false));
    await page.keyboard.press('Escape');
    check('exchange: Escape leaves it', await shows(page, '#bank', 'hidden') && (await me(page)).here === 'bank');
    await page.context().close();
  });
  walks.push(async () => { // A finger, and a purse of the time before there was one for all games.
    const { page } = await open(PHONE, 'zh-CN', (p) => p.addInitScript(() => { localStorage['exit404-bytes'] ??= '1200'; }), { to: 'hall' });
    check('exchange: the bytes of 撤离 404 are taken along', (await page.locator('#self .bytes i').allInnerTexts()).join() === '120,0');
    await toBank(page);
    await page.tap('#play'); await page.tap('#helpBank');
    await page.tap('#steps button:nth-child(2)'); await page.tap('#trade');
    check('phone: coins become cookies', await has(page) === '30 90', await has(page));
    await page.tap('#flip'); await page.tap('#trade');
    check('phone: and coins again', await has(page) === '120 0', await has(page));
    await page.tap('#bankShut');
    check('phone: and it closes', await shows(page, '#bank', 'hidden'));
    await page.context().close();
  });
  for (const kind of ['xbox', 'switch']) walks.push(async () => {
    const { page, more: pad } = await open(DESK, 'en-US', async (p) => { await purse(10, 30)(p); return plug(p, kind); }, { to: 'hall' }), yes = kind === 'switch' ? 'east' : 'south', no = kind === 'switch' ? 'south' : 'east';
    await toBank(page); await pad.frames(4);
    await pad.press(yes); await shows(page, '#help'); await pad.press('west');
    await shows(page, '#bank');
    await pad.press('up');
    check(`${kind}: the cross goes to how many`, await page.evaluate(() => !!document.activeElement.closest('#steps')), await focus(page));
    await page.locator('#steps button').nth(1).focus(); await pad.press(yes);
    await page.locator('#trade').focus(); await pad.press(yes);
    check(`${kind}: and cookies are exchanged`, await has(page) === '30 10', await has(page));
    await pad.press(no);
    check(`${kind}: one button leaves the exchange`, await shows(page, '#bank', 'hidden'));
    await page.context().close();
  });
  for (const kind of ['xbox', 'switch']) walks.push(async () => {
    const { page, more: pad } = await open(DESK, 'en-US', (p) => plug(p, kind), { to: 'hall' }), yes = kind === 'switch' ? 'east' : 'south', no = kind === 'switch' ? 'south' : 'east';
    const a = await me(page);
    await pad.hold('up', true, 30); await pad.hold('up', false);
    const b = await me(page);
    check(`${kind}: the cross walks`, b.z < a.z - 0.5, JSON.stringify(b));
    check(`${kind}: the hint names its buttons`, (await page.locator('#tip').innerText()).includes(kind === 'switch' ? 'B jump, A play, X looks, Y all' : 'B jump, A play, Y looks, X all'), await page.locator('#tip').innerText());
    await pad.press('west');
    check(`${kind}: one button shows all games`, await shows(page, '#shelf'));
    await pad.press(no);
    check(`${kind}: another leads back`, await shows(page, '#hallway'));
    await pad.press('menu');
    check(`${kind}: the menu button opens the settings`, await shows(page, '#set'));
    await pad.press(no);
    await pad.press('north');
    check(`${kind}: another animal`, await shows(page, '#cast'));
    await pad.press(no);
    await page.evaluate(() => window.__hall.stand('poker'));
    await pad.frames(4);
    await pad.press(yes);
    await inGame(page, 'poker');
    check(`${kind}: and one plays`, true);
    await page.context().close();
  });
  walks.push(async () => { // Without WebGL.
    const { page } = await open(DESK, 'en-US', (p) => p.addInitScript(NO_GL), { to: 'title' });
    await page.waitForTimeout(800);
    await press(page, '#enter', '#solo');
    check('without WebGL there is the list, and a word about it', await shows(page, '#shelf') && await shows(page, '#toast'));
    await leaf(page, 'pool');
    await page.locator('#go-pool').click();
    await inGame(page, 'pool');
    await page.context().close();
  });
  // What one takes along into a game: with keys, with a pad and with a finger.
  const KIT = { bag: { burger: 1, dice: 2 }, take: {} };
  for (const how of ['keys', 'xbox', 'switch', 'touch']) walks.push(async () => {
    const before = async (p) => { await p.addInitScript((k) => { if (window.top === window) { localStorage['byte-kit'] ??= JSON.stringify(k); localStorage['byte-purse'] ??= '{"n":500}'; } }, KIT); return how === 'xbox' || how === 'switch' ? plug(p, how) : undefined; };
    const { page, more: pad } = await open(how === 'touch' ? PHONE : DESK, 'en-US', before, { to: 'hall' }), [yes, no] = how === 'switch' ? ['east', 'south'] : ['south', 'east'];
    const kit = () => page.evaluate(() => JSON.parse(localStorage['byte-kit'])), hit = (key, button, q) => (how === 'keys' ? page.keyboard.press(key) : how === 'touch' ? page.tap(q) : pad.press(button));
    await page.evaluate(() => window.__hall.stand('poker')); await page.waitForFunction(() => window.__hall.here?.id === 'poker' && !document.getElementById('sign').hidden); await drawnTwice(page);
    check(`${how}: at a card table there is nothing to take along`, await page.locator('#kit').isHidden());
    await page.evaluate(() => window.__hall.stand('slide')); await page.waitForFunction(() => window.__hall.here?.id === 'slide' && !document.getElementById('kit').hidden); await drawnTwice(page);
    await hit('g', 'l3', '#kit'); check(`${how}: one asks what to take along`, await shows(page, '#pack') && await page.locator('#packRows [data-sort=food] button').count() === 2);
    await hit('ArrowRight', 'right', '#packRows [data-id=burger]'); if (how !== 'touch') await hit('Enter', yes);
    check(`${how}: a burger comes along`, (await kit()).take.food === 'burger' && await page.locator('#packRows [data-id=burger]').getAttribute('aria-pressed') === 'true', JSON.stringify(await kit()));
    if (how !== 'touch') await hit('ArrowDown', 'down'); else await page.tap('#packRows [data-id=dice]');
    if (how !== 'touch') { check(`${how}: and down are the items`, await page.evaluate(() => !!document.activeElement.closest('[data-sort=item]'))); await page.evaluate(() => document.querySelector('#packRows [data-id=dice]').focus()); await hit('Enter', yes); }
    check(`${how}: dice too`, (await kit()).take.item === 'dice' && await page.locator('#packLine').innerText() !== '');
    await press(page, '#packShop'); check(`${how}: from there to the shop`, await shows(page, '#shop') && await page.locator('#aisles [aria-pressed=true]').innerText() === 'Food');
    const had = await page.evaluate(() => JSON.parse(localStorage['byte-purse']).n); await page.evaluate(() => document.querySelector('#shopList [data-id=popcorn]').focus());
    if (how === 'touch') { await page.tap('#shopList [data-id=popcorn]'); await page.tap('#shopBuy'); } else { await hit('Enter', yes); await hit('Enter', yes); }
    check(`${how}: what one buys comes along`, (await kit()).take.food === 'popcorn' && (await kit()).bag.popcorn === 1 && await page.evaluate(() => JSON.parse(localStorage['byte-purse']).n) === had - 8, JSON.stringify(await kit()));
    await hit('Escape', no, '#shopShut'); check(`${how}: back where one was`, await shows(page, '#shop', 'hidden') && await shows(page, '#pack') && await page.locator('#packRows [data-id=popcorn]').getAttribute('aria-pressed') === 'true');
    await hit('Escape', no, '#packShut'); check(`${how}: and out`, await shows(page, '#pack', 'hidden') && await page.locator('#kitPics canvas').count() === 2);
    await page.evaluate(() => document.getElementById('play').click()); const inside = await inGame(page, 'slide');
    const f = page.frames().find((x) => /games\/slide/.test(x.url())); await f.waitForFunction(() => window.slide?.mode === 'title'); await f.evaluate(() => slide.start());
    check(`${how}: and in the game it counts, and is eaten`, await f.evaluate(() => slide.sim.s.boosts.drop > 0.09 && slide.sim.s.boosts.reroll === 1) && !(await kit()).bag.popcorn && (await kit()).bag.dice === 2, JSON.stringify(await kit()));
    await page.context().close();
  });
  // Three at a time: every one of them draws the whole hall without a graphics card.
  console.log(`      ${walks.length} walks`); walks.splice(0, 99, ...walks.slice(+from, +to));
  await Promise.all(LANES.map(async () => { for (let f; (f = walks.shift());) await f(); }));
}

if (part('hands')) {
  { // Touch.
    const { page } = await open(PHONE, 'zh-CN');
    check('phone: no keys and no buttons for them', await page.locator('#shelf .cap:visible, #start:visible, #about:visible').count() === 0 && await page.locator('#shelf .no').isVisible());
    const shown = () => page.locator('#games > :not([hidden])').evaluateAll((all) => all.map((e) => e.id).join());
    const one = await shown(), box = await page.locator('#games').boundingBox();
    const cdp = await page.context().newCDPSession(page), touch = (type, ...p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p.map(([x, y]) => ({ x, y })) }), wipe = async (from, to) => { const y = box.y + 90; await touch('touchStart', [from, y]); for (let i = 1; i < 6; i++) await touch('touchMove', [from + ((to - from) * i) / 5, y]); await touch('touchEnd'); };
    await wipe(300, 80);
    const two = await shown();
    check('phone: a wipe turns the page', two !== one && !two.includes('go-bubbles') && !page.url().includes('#'), two);
    await wipe(80, 300);
    check('phone: and back', await shown() === one);
    await page.waitForTimeout(600);
    // Half way the page is under the finger, with the next one beside it. Let go there, it comes back.
    const lefts = () => page.evaluate(() => [...document.querySelectorAll('#games > *')].filter((e) => e.getClientRects().length).map((e) => Math.round(e.getBoundingClientRect().left))), still = await lefts();
    await touch('touchStart', [300, box.y + 90]); for (const x of [280, 240, 200]) await touch('touchMove', [x, box.y + 90]); await page.waitForTimeout(150); const half = await lefts();
    check('phone: the page follows the finger, and the next one comes with it', half[0] === still[0] - 100 && half.length > still.length && half.some((x) => x > 200 && x < 390), JSON.stringify([still, half]));
    await touch('touchEnd'); await page.waitForFunction(() => !document.querySelector('#games .going')); check('phone: let go too early, it comes back', await shown() === one && (await lefts()).join() === still.join());
    // As Safari sends them: every touch can be refused. Two wipes one after the other, each on one tile, once opened the game under them.
    const safari = (from, to) => page.evaluate(async ([from, to, y]) => { const e = document.elementFromPoint(from, y), send = (type, x, on) => { const t = new Touch({ identifier: 1, target: e, clientX: x, clientY: y }); e.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches: on ? [t] : [], changedTouches: [t] })); }; send('touchstart', from, true); for (let i = 1; i < 5; i++) { await new Promise(requestAnimationFrame); send('touchmove', from + ((to - from) * i) / 4, true); } send('touchend', to, false); }, [from, to, box.y + 90]);
    for (const [from, to] of [[180, 60], [180, 60], [60, 180], [60, 180]]) { await safari(from, to); await page.waitForTimeout(600); }
    check('phone: wipe after wipe on one and the same tile opens nothing', await page.evaluate(() => document.getElementById('facts').hidden) && await shown() === one);
    await page.tap('#kinds button:nth-child(4)');
    check('phone: a category shows its games only', (await page.locator('#games > *').evaluateAll((all) => all.filter((e) => !e.hidden).length)) === Math.min(await page.evaluate(() => window.__book.size), GAMES.filter((g) => g.kind === 'table').length));
    await leaf(page, 'poker'); await page.tap('#go-poker');
    check('phone: a tap tells about it first, with a film', await shows(page, '#facts') && !page.url().includes('#') && await page.locator('#factName').innerText() === '德州扑克' && await page.locator('#factKeys .cap').count() === 0 && await page.locator('#reel').getAttribute('src') === 'film/poker-zh.mp4');
    await page.tap('#facts .back'); check('phone: closed, the film is let go', await page.locator('#reel').getAttribute('src') === null);
    await page.tap('#go-poker'); await page.tap('#factGo');
    await inGame(page, 'poker');
    check('a game is in the lobby’s language', await page.evaluate(() => document.querySelector('iframe').contentDocument.documentElement.lang) === 'zh-CN');
    await page.frameLocator('iframe').locator('a.hall:visible').first().tap();
    await inList(page);
    check('phone: its own link comes back, to its card', (await focus(page)) === 'go-poker' && page.url() === URL, `${await focus(page)} ${page.url()}`);
    await press(page, '#shelf .back', '#settings', '#tabs > :nth-child(1)');
    await page.tap('#beast');
    for (let i = 0; i < 9 && !(await page.locator('[data-hero=frog]').isVisible()); i++) await press(page, '#cast .more');
    await page.locator('[data-hero=frog]').tap();
    const stored = await page.evaluate(() => [JSON.parse(localStorage.poker ?? '{}').hero, JSON.parse(localStorage.unpack).hero, localStorage['combo-hero'] ?? '', JSON.parse(localStorage.fighter).team.join(), localStorage.closeall ?? '']);
    check('the animal goes into the games that have it, and no others', stored.join('|') === 'frog|27||frog,kangaroo,badger|', stored.join('|'));
    await page.tap('#shut'); await page.tap('#done'); await page.tap('#all');
    check('phone: the list begins at the game played last', await page.locator('#go-poker').isVisible() && await page.evaluate(() => document.querySelector('#games .under').id) === 'go-poker');
    await page.tap('#go-poker'); await page.tap('#factGo');
    await inGame(page, 'poker');
    check('and is sitting there', await page.evaluate(() => JSON.parse(localStorage.poker).hero) === 'frog');
    await page.goBack();
    await inList(page);
    await page.tap('#shelf .no'); check('phone: the house leads out of the list', await page.locator('#shelf').isHidden());
    await page.context().close();
  }
  { // Keys.
    const { page } = await open(DESK);
    check('keyboard: the list begins where one is', (await focus(page)) === `go-${GAMES[0].id}`, await focus(page));
    const size = await page.locator('#games > :visible').count(), across = await page.evaluate(() => { const all = [...document.querySelectorAll('#games > :not([hidden])')], y = all[0].offsetTop; return all.filter((e) => e.offsetTop === y).length; });
    await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowDown');
    check('keyboard: the arrows go from card to card', await focus(page) === `go-${GAMES[across + 1].id}`, await focus(page));
    check('the animal stands on that card', await page.evaluate(() => document.activeElement.querySelector('.who')?.getClientRects().length) === 1);
    await page.keyboard.press('ArrowUp');
    for (let i = 1; i < across; i++) await page.keyboard.press('ArrowRight');
    check('keyboard: at the edge the page turns, in the same row', await focus(page) === `go-${GAMES[size].id}`, await focus(page));
    await page.keyboard.press('ArrowLeft');
    check('keyboard: and back', await focus(page) === `go-${GAMES[across - 1].id}`, await focus(page));
    await page.keyboard.press('e');
    check('keyboard: Q and E change the category', await page.locator('#kinds [aria-pressed=true]').innerText() === 'Versus');
    await page.keyboard.press('q');
    const was = await page.locator('#games').evaluate((e) => [...e.children].filter((c) => !c.hidden).length);
    await page.setViewportSize({ width: 700, height: 900 }); await page.waitForTimeout(200);
    check('another window has other pages, and nothing scrolls', await page.evaluate(() => { const g = document.getElementById('games'); return g.scrollHeight <= g.clientHeight + 1; }) && was !== await page.locator('#games > :visible').count());
    await page.setViewportSize(DESK.viewport); await page.waitForTimeout(200);
    await page.keyboard.press('c');
    check('keyboard: C opens the animals, at the one there is', (await focus(page)) === 'badger', await focus(page));
    await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter'); await page.keyboard.press('Escape');
    check('keyboard: Enter takes one', (await kept(page)).hero === 'fox' && await page.locator('#cast').isHidden());
    check('and Key Combo gets who it has', await page.evaluate(() => localStorage['combo-hero']) === 'fox');
    await leaf(page, 'hoops');
    await page.locator('#go-hoops').focus();
    const row = (await page.locator('#shelf .does button:visible').allInnerTexts()).map((x) => x.replace(/\s+/g, ' ')).join();
    check('keyboard: the buttons at the bottom say their keys', row === 'Esc Back,I Details,↵ Play', row);
    await page.keyboard.press('i');
    check('keyboard: I tells about the game, with its keys', await shows(page, '#facts') && await focus(page) === 'factGo' && await page.locator('#factKeys .cap').count() > 2);
    check('the film of it runs', await page.waitForFunction(() => document.getElementById('reel').currentTime > 0.1, null, { timeout: 8000 }).then(() => true, () => false));
    await page.keyboard.press('Escape'); await shows(page, '#facts', 'hidden');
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
    await inList(page);
    check('the next one leaves', page.url() === URL && (await focus(page)) === 'go-hoops', page.url());
    await page.goto(`${URL}#climb`); await page.reload();
    await inGame(page, 'climb');
    await page.frameLocator('iframe').locator('a.hall:visible').first().click();
    await inList(page);
    check('an address with a game in it opens it, and closing it leads to the others', page.url() === URL && await focus(page) === 'go-climb', page.url());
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
    check(`${kind}: the names of the buttons`, (await page.locator('#shelf .cap:visible').allInnerTexts()).join() === (kind === 'switch' ? 'L,R,ZL,ZR,B,Y,A' : 'LB,RB,LT,RT,B,X,A'), (await page.locator('#shelf .cap:visible').allInnerTexts()).join());
    await pad.press('west'); const told = await shows(page, '#facts'); await pad.press(no);
    check(`${kind}: one button tells about it, another goes back`, told && await page.locator('#facts').isHidden() && await page.locator('#shelf').isVisible());
    await pad.press('r1', 'r1', 'r1');
    check(`${kind}: the shoulders change the category`, await page.locator('#kinds [aria-pressed=true]').innerText() === 'Table games' && (await focus(page)) === 'go-partners', await focus(page));
    await pad.press('north');
    await pad.press('right', yes, no);
    check(`${kind}: another animal, and one button goes back`, (await kept(page)).hero === 'croc' && await page.locator('#cast').isHidden());
    await page.locator('#go-partners').focus();
    await pad.press(yes);
    await inGame(page, 'partners');
    // The gamepad of the frame is one of its own here, so it is handed over.
    await page.evaluate(() => { document.querySelector('iframe').contentWindow.navigator.getGamepads = () => [globalThis.gamepad]; });
    await page.frameLocator('iframe').locator('a.hall:visible').first().focus();
    await pad.press('up').catch(() => {});
    await page.frameLocator('iframe').locator('a.hall:visible').first().focus();
    await pad.hold(yes, true, 6);
    await inList(page);
    await pad.frames(6);
    check(`${kind}: the button that closed a game opens none`, !(await page.evaluate(() => document.querySelector('iframe'))) && (await focus(page)) === 'go-partners');
    await pad.hold(yes, false);
    await page.context().close();
  }
}

if (part('games')) {
  const { page } = await open(PHONE, 'zh-CN'), upright = devices[PHONE].viewport, wide = devices[WIDE].viewport;
  // Everybody is somewhere, and a game that did not know its hero would write down another one when it starts.
  await press(page, '#shelf .back', '#settings', '#tabs > :nth-child(1)', '#beast', '[data-hero=kangaroo]', '#shut', '#done', '#all');
  const HERO = { plug: '', unpack: '3', busyline: '3', history: '', tide: '', siege: '', legion: '', football: '', patience: '', combo: '', slide: 'croc', pinball: '', pairs: '' };
  for (const { id, way } of GAMES.slice(+from, +to)) {
    const $ = (fn, arg) => page.evaluate(`(${fn})(document.querySelector('iframe').contentDocument, ${JSON.stringify(arg)})`), until = (fn, arg) => page.waitForFunction(`(${fn})(document.querySelector('iframe').contentDocument, ${JSON.stringify(arg)})`);
    await leaf(page, id);
    await page.evaluate((i) => document.getElementById(`go-${i}`).click(), id);
    await inGame(page, id);
    await page.setViewportSize(way === 'landscape' ? wide : upright);
    if (id === 'tide') {
      await until((d) => d.querySelector('iframe').contentWindow.__browsiege?.debug().tide?.phase === 'pick');
      check('tide: its field is in the right language', (await $((d) => d.querySelector('iframe').contentWindow.location.pathname)).includes('/tide/zh/tide-field.html'));
      // Its own way back, two frames deep.
      await $((d) => d.querySelector('iframe').contentWindow.focus());
      await page.keyboard.press('Escape');
      await inList(page);
      await page.waitForURL(URL, { timeout: 3000 }).catch(() => {});
      check('tide: its own key comes back', page.url() === URL, page.url());
      await page.evaluate(() => document.getElementById('go-tide').click());
      await inGame(page, id);
      await until((d) => d.querySelector('iframe').contentWindow.__browsiege?.debug().tide?.phase === 'pick');
    } else {
      // With too few coins for a seat, a card game offers its practice table instead.
      const start = '#start:enabled:not([hidden]),#practice:not([hidden])';
      await until((d, s) => d.querySelector(s)?.getClientRects().length, start);
      await page.waitForTimeout(500);
      await $((d, s) => d.querySelector(s).click(), start);
      await page.waitForTimeout(id === 'busyline' ? 1500 : 600);
      await $((d, b) => { if (b) d.getElementById(b).click(); }, { siege: 'go', busyline: 'enter' }[id] ?? '');
      await page.waitForTimeout(800);
      const stopped = () => $((d) => [d.getElementById('paused'), d.querySelector('section#pause')].some((e) => e && !e.hidden && e.getClientRects().length));
      check(`${id} runs`, await $((d, i) => (['partners', 'hearts', 'maximize', 'mahjong'].includes(i) ? !d.getElementById('game').hidden : ['playing', 'on'].some((c) => d.body.classList.contains(c))), id) && !(await stopped()));
      // The styles that card games share are only put into the page when it is built.
      check(`${id}: its page has all of its styles`, !(await $((d) => d.querySelector('style[data-from]') !== null)));
      const hero = await page.evaluate((i) => { const v = localStorage[{ escape: 'exit404-hero', combo: 'combo-hero', patch: 'patchday' }[i] ?? i]; try { const o = JSON.parse(v); return String(o.hero ?? o.flag ?? o.team[0]); } catch { return v ?? ''; } }, id);
      if (!(id in HERO) || HERO[id]) check(`${id}: with the animal of the lobby`, hero === (HERO[id] ?? 'kangaroo'), hero);
      await page.evaluate(() => history.back());
      await page.waitForTimeout(400);
      check(`${id}: a step back stops it first`, id === 'partners' ? await $((d) => d.querySelectorAll('[role=status][style*=fixed]').length) === 1 : await stopped());
    }
    await page.evaluate(() => history.back());
    await inList(page).catch(() => {});
    check(`${id}: the next one closes it`, page.url() === URL, page.url());
    await page.setViewportSize(upright);
  }
}
await browser.close();
server.close();
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);
