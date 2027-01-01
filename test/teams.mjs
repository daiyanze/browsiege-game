// Eight people at one table pick their teams, on the panel before a round: `bun test/teams.mjs`. The panel is the real one, the
// game behind it is a stand-in with teams of four, so that they get full. Pictures go to dist/out/teams/.
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { existsSync, mkdirSync } from 'node:fs';
import { padIn } from './gamepad.mjs';

let failures = 0;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || extra === '' ? '' : `  ${extra}`}`); return ok; };
mkdirSync('dist/out/teams', { recursive: true });
const bundle = async (contents) => (await build({ stdin: { contents, resolveDir: '.', loader: 'ts' }, bundle: true, format: 'iife', write: false })).outputFiles[0].text;
const page = await bundle(`import { Party } from './shared/online'; import { Menu, Pad } from './shared/engine'; const me = +location.hash[1], SIZE = +location.hash[2];
window.hushed = []; const mine = parent.join(me, (t) => window.hushed.push(t)); document.documentElement.lang = location.hash.slice(4) || 'zh';
const game = { seats: [1, 8], pick: (r) => Number(r) || 0, opts: (r) => ({ size: SIZE, versus: r?.versus === true }) };
const p = new Party(mine, { game: { ...game }, sides: (o) => o.size, begin: (d) => { window.dealt = d; }, back() {} }); p.ready(me, { size: SIZE, versus: false });
const pad = new Pad({}), menu = new Menu(pad, () => p.sheet, () => p.back()); const turn = () => { pad.read(); menu.read(1 / 60); requestAnimationFrame(turn); }; turn();`);
const HUB = `<!DOCTYPE html><meta name="viewport" content="width=device-width"><body style="margin:0;background:#234"><script>
const NAMES = ['小明', 'Bo', 'Alexandrine', '阿强', 'Eve', '一二三四五六七八九十一二', 'Gus', 'Hana'], TINTS = ['#ffd257', '#8fd0ff', '#ff9ec2', '#8df0a5', '#c9b2ff', '#ffb27a', '#7ff0e6', '#e6e6e6'];
let seats = []; const people = () => seats.map((s) => s.who);
const told = () => { for (const s of seats) s.ear?.changed(); };
window.join = (id, hush) => { const mine = { who: { id, name: NAMES[id], color: TINTS[id], away: false, sat: id }, ear: null }; seats.push(mine); setTimeout(told);
  return { me: id, people, hush, say(d, to) { const t = JSON.stringify(d); for (const s of [...seats]) if (s !== mine && (to === undefined || to === s.who.id)) setTimeout(() => s.ear?.heard(id, JSON.parse(t)), 3); }, listen(e) { mine.ear = e; } }; };
window.leave = (id) => { seats = seats.filter((s) => s.who.id !== id); document.querySelector('#f' + id).remove(); told(); };
window.away = (id, on) => { seats.find((s) => s.who.id === id).who.away = on; told(); };
window.front = (id) => { for (const f of document.querySelectorAll('iframe')) f.style.zIndex = f.id === 'f' + id ? 1 : 0; };
window.open8 = (n, lang, size) => { for (let i = 0; i < n; i++) { const f = document.createElement('iframe'); f.id = 'f' + i; f.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0'; f.src = '/seat#' + i + size + '/' + lang; document.body.append(f); } };
</script>`;
const server = Bun.serve({ port: 0, fetch: (r) => new Response(new URL(r.url).pathname === '/seat' ? `<!DOCTYPE html><meta charset="utf-8"><body style="background:#5a7"><script>${page.replaceAll('</script', '<\\/script')}</script>` : HUB, { headers: { 'content-type': 'text/html; charset=utf-8' } }) });
const browser = await chromium.launch(existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {});
async function table(n, [width, height], lang = 'zh', size = 4) {
  const p = await browser.newPage({ viewport: { width, height } }), errors = [];
  p.on('pageerror', (e) => errors.push(String(e)));
  await p.goto(server.url.href);
  await p.evaluate(([n, lang, size]) => window.open8(n, lang, size), [n, lang, size]);
  const f = [];
  for (let i = 0; i < n; i++) f.push(await (await p.waitForSelector(`#f${i}`)).contentFrame());
  for (const x of f) await x.waitForFunction((n) => document.querySelectorAll('.party li.ready').length === n, n, { timeout: 5000 }).catch((e) => { throw new Error(`${errors.join(' | ')} ${e}`); });
  return { p, f, errors, front: (i) => p.evaluate((i) => window.front(i), i) };
}
/** The people on each side, by their number, as one of them sees it. */
const sides = () => [...document.querySelectorAll('.teams ul')].map((u) => [...u.querySelectorAll('li b')].map((b) => +b.textContent.slice(1) - 1).join('')).join('|');
const all = async (f, want) => { try { await Promise.all(f.map((x) => x.waitForFunction(([fn, want]) => eval(`(${fn})()`) === want, [String(sides), want], { timeout: 3000 }))); return true; } catch { return false; } };
const press = (x, key) => x.locator(`[data-key="${key}"]`).click({ timeout: 3000 });

{
  const { p, f, errors, front } = await table(8, [900, 620]), [a, b] = f;
  check('all are on one side in the beginning', await a.evaluate(() => !document.querySelector('.teams')) && await b.locator('[data-key=side]').isDisabled());
  await front(0); await press(a, 'side');
  check('whoever leads makes two teams of it, and all see the same', await all(f, '0246|1357'), await b.evaluate(sides));
  const marks = (x) => x.evaluate(() => [...document.querySelectorAll('.teams li')].filter((l) => l.textContent.includes('✋')).map((l) => +l.querySelector('b').textContent.slice(1) - 1).join());
  await front(1); await press(b, 't0');
  check('a full team: one waits, and all see it', await a.waitForFunction(() => document.querySelector('.teams').textContent.includes('✋')).then(() => true) && await b.evaluate(sides) === '0246|1357' && await marks(a) === '1' && await marks(f[2]) === '1', await marks(a));
  await p.screenshot({ path: 'dist/out/teams/8-waits.png' });
  await front(2); await p.screenshot({ path: 'dist/out/teams/8-asked.png' });
  await front(2); await press(f[2], 't1');
  check('one from over there wants to as well, and they change places', await all(f, '0146|2357') && await marks(a) === '', await a.evaluate(sides));
  await press(f[2], 't0'); await f[2].waitForFunction(() => document.querySelector('.teams').textContent.includes('✋')); await press(f[2], 't0');
  check('pressed again, one waits no more', await a.waitForFunction(() => !document.querySelector('.teams').textContent.includes('✋')).then(() => true) && await all(f, '0146|2357'));
  await front(0); await press(a, 'm1');
  check('whoever leads picks one of a full team', await a.locator('[data-key=m1]').getAttribute('aria-pressed') === 'true');
  await p.screenshot({ path: 'dist/out/teams/8-pick.png' });
  await press(a, 'm2');
  check('and one over there, who change places', await all(f, '0246|1357') && await a.evaluate(() => !document.querySelector('[aria-pressed=true]')), await a.evaluate(sides));
  await p.screenshot({ path: 'dist/out/teams/8-first.png' });
  await front(1); await p.screenshot({ path: 'dist/out/teams/8-guest.png' });
  check('nobody else can move people or shuffle', await b.evaluate(() => !document.querySelector('[data-key=mix],[data-key^=m]')));
  await p.evaluate(() => window.leave(6));
  const rest = f.filter((_, i) => i !== 6);
  check('who leaves makes room', await all(rest, '024|1357'));
  await press(b, 't0');
  check('one goes over with one press', await all(rest, '0124|357'), await a.evaluate(sides));
  check('and is on the button to go back', await b.evaluate(() => document.activeElement?.dataset.key) === 't1');
  await b.locator('[data-key=t1]').press('Enter');
  check('the keyboard does it too', await all(rest, '024|1357'), await a.evaluate(sides));
  await front(0); await press(a, 'm3');
  check('whoever leads moves somebody', await all(rest, '0234|157'), await a.evaluate(sides));
  await press(a, 'side'); await press(a, 'side');
  check('all on one side and back, everybody is where they were', await all(rest, '0234|157'));
  const seen = new Set();
  for (let i = 0; i < 12; i++) { await press(a, 'mix'); seen.add((await a.evaluate(sides)).split('|').map((t) => t.length).sort().join()); }
  check('shuffled, the teams are as big as each other', [...seen].join(' ') === '3,4', [...seen].join(' '));
  await press(a, 'go');
  await Promise.all(rest.map((x) => x.waitForFunction(() => window.dealt, null, { timeout: 3000 })));
  const deals = await Promise.all(rest.map((x) => x.evaluate(() => JSON.stringify([window.dealt.who.map((w) => [w.id, w.team]), window.dealt.opts.versus])))), hushed = await Promise.all(rest.map((x) => x.evaluate(() => window.hushed.at(-1))));
  const [who, versus] = JSON.parse(deals[0]);
  check('the round has everybody in the team they were in', new Set(deals).size === 1 && versus && who.every(([, t]) => t === 0 || t === 1), deals[0]);
  check('one only hears the own team', rest.every((_, i) => hushed[i] === `1:${who.find(([id]) => id === (i < 6 ? i : 7))[1]}`), hushed.join());
  await a.evaluate(() => window.__party.done());
  check('and everybody again when it is over', await a.evaluate(() => window.hushed.at(-1)) === '');
  await b.evaluate(() => { window.__party.done(); window.__party.ready(1, { size: 4, versus: false }); });
  const kept = await b.evaluate(sides);
  await p.evaluate(() => window.leave(0));
  await b.waitForFunction(() => document.querySelector('[data-key=mix]'), null, { timeout: 3000 });
  check('when the first one has left the next one leads, with the same teams', await b.evaluate(sides) === kept.replace('0', ''), `${kept} ${await b.evaluate(sides)}`);
  check('no errors', !errors.length, errors.join(' | '));
  await p.close();
}
{
  const { p, f, front } = await table(3, [900, 620]);
  await front(0); await press(f[0], 'go'); await f[1].waitForFunction(() => window.dealt);
  check('all on one side nothing is different: no teams, and all hear each other', await f[1].evaluate(() => window.dealt.who.every((w) => w.team === undefined) && !window.dealt.opts.versus && !window.hushed.some(Boolean)));
  await p.close();
}
{
  const { p, f, front } = await table(3, [900, 620]), [a, b] = f, key = (x) => x.evaluate(() => document.activeElement?.dataset.key);
  for (const x of [a, b]) await x.evaluate(() => { window.gamepad = { id: 'Xbox (STANDARD GAMEPAD Vendor: 045e Product: 0b13)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; navigator.getGamepads = () => (window.gamepad ? [window.gamepad] : []); });
  const [one, two] = [padIn(a), padIn(b)], go = async (x, pad, to) => { for (const way of ['up', 'up', 'up', 'left', 'left', 'left', 'down', 'right', 'right', 'right', 'down', 'left', 'left', 'left', 'down', 'right', 'right', 'right']) { if (await key(x) === to) return true; await pad.press(way); } return await key(x) === to; };
  await front(0); const side = await go(a, one, 'side'); await one.press('south');
  check('gamepad: the first one makes two teams', side && await all(f, '02|1'), await a.evaluate(sides));
  const over = await go(a, one, 'm2'); await one.press('south');
  check('gamepad: and moves somebody', over && await all(f, '0|12'), await a.evaluate(sides));
  // They share the focus of one window here, so only one may have a gamepad at a time.
  await one.unplug();
  await front(1); const join = await go(b, two, 't0'); await two.press('south');
  check('gamepad: the others go over by themselves', join && await all(f, '01|2'), `${await key(b)} ${await b.evaluate(sides)}`);
  await p.close();
}
{
  const { p, f, front } = await table(3, [900, 620], 'zh', 0);
  await front(0);
  check('with everybody for themselves there are no teams to pick', await f[0].evaluate(() => !document.querySelector('[data-key=side],.teams') && document.querySelectorAll('.party li.ready').length === 3));
  await press(f[0], 'go'); await f[1].waitForFunction(() => window.dealt);
  check('and nobody is in one', await f[1].evaluate(() => window.dealt.who.every((w) => w.team === undefined) && !window.dealt.opts.versus));
  await p.close();
}
// Everything has to be there without scrolling, for whoever leads and for the others, in every language.
const fits = () => {
  const r = document.querySelector('.party>div').getBoundingClientRect(), odd = [];
  if (r.top < 0 || r.bottom > innerHeight + 0.5 || r.left < 0 || r.right > innerWidth + 0.5) odd.push(`panel ${Math.round(r.top)}-${Math.round(r.bottom)} of ${innerHeight}`);
  for (const e of document.querySelectorAll('.party .teams,.party ul')) if (e.scrollHeight > e.clientHeight + 1) odd.push(`${e.className || 'list'} scrolls ${e.scrollHeight}>${e.clientHeight}`);
  for (const b of document.querySelectorAll('.party button')) { const q = b.getBoundingClientRect(); if (q.height < 42 || b.scrollWidth > b.clientWidth + 1) odd.push(`${b.dataset.key} ${Math.round(q.height)}`); }
  for (const l of document.querySelectorAll('.party section li')) if (l.getBoundingClientRect().right > l.closest('section').getBoundingClientRect().right - 2) odd.push('a name sticks out');
  for (const s of document.querySelectorAll('.party li span')) if (s.getBoundingClientRect().width < 24) odd.push('no room for a name');
  return odd.join(', ');
};
const shapes = [[844, 390, 'zh'], [667, 375, 'de'], [390, 844, 'zh'], [360, 640, 'fr'], [1280, 720, 'en'], [900, 620, 'pt']];
const look = async ([w, h, lang]) => {
  const { p, f, front } = await table(8, [w, h], lang, 8), odd = [];
  const both = async (what) => { for (const i of [0, 1]) { await front(i); const o = await f[i].evaluate(fits); if (o) odd.push(`${what} ${i ? 'guest' : 'first'}: ${o}`); await p.screenshot({ path: `dist/out/teams/${w}x${h}-${what}-${i ? 'guest' : 'first'}.png` }); } };
  await front(0); await press(f[0], 'side'); await all(f, '0246|1357');
  await both('even');
  await front(0); for (const i of [1, 3, 5, 7]) await press(f[0], `m${i}`);
  await all(f, '01234567|');
  await both('all');
  await p.close();
  // Full teams say more.
  const four = await table(8, [w, h], lang, 4), full = async (what) => { for (const i of [0, 1]) { await four.front(i); const o = await four.f[i].evaluate(fits); if (o) odd.push(`${what} ${i ? 'guest' : 'first'}: ${o}`); await four.p.screenshot({ path: `dist/out/teams/${w}x${h}-${what}-${i ? 'guest' : 'first'}.png` }); } };
  await four.front(0); await press(four.f[0], 'side'); await all(four.f, '0246|1357');
  await full('full');
  await four.front(5); await press(four.f[5], 't0'); await four.front(1); await press(four.f[1], 't0'); await four.f[0].waitForFunction(() => document.querySelector('.teams').textContent.split('✋').length === 3);
  await full('waiting');
  await four.front(0); await press(four.f[0], 'm2');
  await full('pick');
  await four.p.close();
  check(`${w}x${h} ${lang}: it all fits`, !odd.length, odd.join(' | '));
};
await Promise.all(shapes.slice(0, 3).map(look));
await Promise.all(shapes.slice(3).map(look));
await browser.close();
server.stop(true);
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
