// Three people at a table play a game with the same mod: `bun test/friends-mods.mjs siege`, after building it. The first one picks, the
// others are asked, one says no and comes later, the round is the same for all, the lead goes, and the mod ends for everybody.
// More games one after the other, `all` for every one that has mods and can be played together. What a game says in its online.test.mjs
// is used here too, see two.mjs, and `modded(window)` if it can tell that the numbers are those of its first .json sample.
// `--touch` is three phones, and with `--wide` they lie on their side, which some games ask for.
// With `--served` the room is on a server. It knows nothing of mods, so in the frames a player leads as anywhere else.
import { chromium } from 'playwright-core';
import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import { pageOf } from '../shared/tools/page.mjs';
import { padIn } from './gamepad.mjs';
import { SEAT } from './seat.mjs';

let failures = 0;
const args = process.argv.slice(2), touch = args.includes('--touch'), wide = args.includes('--wide'), served = args.includes('--served'), lang = args.find((a) => a.startsWith('--lang='))?.slice(7) ?? 'zh-CN';
const named = args.filter((a) => !a.startsWith('--')), ids = named.includes('all') ? readdirSync('games').sort().filter((id) => existsSync(`games/${id}/src/mods.ts`) && existsSync(`games/${id}/online.test.mjs`)) : named.length ? named : ['siege'];
const html = { headers: { 'content-type': 'text/html' } };
const server = Bun.serve({ port: 0, idleTimeout: 0, fetch(req) {
  const path = new URL(req.url).pathname, file = `dist${path}`;
  if (path === '/') return new Response('<!DOCTYPE html><body style="margin:0;display:flex;gap:4px;background:#f0f">', html);
  if (path === '/seat') return new Response(SEAT, html);
  const id = /^\/(\w+)\/index\.html$/.exec(path)?.[1];
  if (id && existsSync(`games/${id}`)) return new Response(pageOf(id).replace(/<html lang="[^"]*"/, `<html lang="${lang}"`), html);
  return existsSync(file) ? new Response(readFileSync(file), { headers: { 'content-type': extname(file) === '.js' ? 'text/javascript' : 'application/octet-stream' } }) : new Response('', { status: 404 });
} });
mkdirSync('dist/out/two', { recursive: true });
const browser = await chromium.launch({ ...(existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {}), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const id of ids) {
const kit = await import(resolve(`games/${id}/online.test.mjs`)), start = kit.start ?? (async (f) => { await f.waitForSelector('#start:visible', { timeout: 60000 }); await f.evaluate(() => document.querySelector('#start').click()); });
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}: ${name}${ok || extra === '' ? '' : `  ${extra}`}`); return ok; };
const [w, h] = wide ? [844, 390] : touch ? [390, 760] : [760, 560], page = await browser.newPage({ viewport: wide ? { width: w, height: h * 3 + 8 } : { width: w * 3 + 8, height: h }, hasTouch: touch, isMobile: touch, locale: lang }), errors = [];
page.on('pageerror', (e) => errors.push(e.stack?.split('\n').slice(0, 3).join(' ') ?? String(e)));
const shot = (n) => page.screenshot({ path: `dist/out/two/${id}-mods${wide ? '-wide' : touch ? '-touch' : ''}${lang === 'zh-CN' ? '' : `-${lang}`}-${n}.png` });
// Three pages in 3D without a graphics card: coarse pixels, or a frame does not answer in time and is closed.
if (/engine\/solid/.test(readdirSync(`games/${id}/src`).filter((f) => f.endsWith('.ts')).map((f) => readFileSync(`games/${id}/src/${f}`, 'utf8')).join())) await page.addInitScript(() => Object.defineProperty(window, 'devicePixelRatio', { get: () => 0.3 }));
// On a phone a game fills the screen, and here that would be over the two others.
if (touch) await page.addInitScript(() => { Element.prototype.requestFullscreen = async () => {}; });
page.setDefaultTimeout(30000);
try {
  await page.goto(server.url.href);
  if (wide) await page.evaluate(() => { document.body.style.flexDirection = 'column'; });
  const sides = [];
  const sit = async (me) => {
    await page.evaluate(([me, id, w, h, served]) => { const f = document.createElement('iframe'); f.style.cssText = `border:0;width:${w}px;height:${h}px;flex:none`; f.src = `/seat${served ? '?served' : ''}#${me}/${id}/index.html`; f.id = `f${me}`; document.body.append(f); }, [me, id, w, h, served]);
    const seat = await (await page.waitForSelector(`#f${me}`)).contentFrame(), g = await (await seat.waitForSelector('iframe')).contentFrame();
    await g.waitForFunction(() => window.__party && document.getElementById('modgo'), null, { timeout: 30000 });
    return (sides[me] = { seat, g });
  };
  for (const me of [0, 1, 2]) await sit(me);
  const [a, b, c] = sides.map((s) => s.g), purse = () => b.evaluate(() => JSON.stringify([localStorage.getItem('scores'), localStorage.getItem('byte-coins')])), had = await purse();
  if (served) check('the room is on a server', await a.evaluate(() => window.__party.table.served));
  /** The game in the frame. */
  const inner = async (g) => { const f = await (await g.waitForSelector('#modframe iframe', { timeout: 30000 })).contentFrame(); await f.waitForFunction(() => window.__party, null, { timeout: 30000 }); return f; };
  const framed = (g) => g.evaluate(() => !!document.querySelector('#modframe iframe'));
  check('only the first one can pick', await a.isVisible('#modgo') && !(await b.isVisible('#modgo')) && !(await c.isVisible('#modgo')));
  await a.click('#modgo');
  check('scripts are not in the list', await a.evaluate(() => { const all = [...document.querySelectorAll('#mods [data-mod]')].map((x) => x.dataset.mod); return all.length > 0 && all.every((x) => x.endsWith('.json')); }));
  await a.setInputFiles('#modfile', { name: 'own.js', mimeType: 'text/javascript', buffer: Buffer.from('alert(1)') });
  await a.waitForFunction(() => /script/.test(document.querySelector('#modbad').textContent), null, { timeout: 30000 });
  check('nor taken from a file', !(await framed(a)) && !(await b.isVisible('#mods')));
  await shot('list');
  const mod = await a.evaluate(() => document.querySelector('#mods [data-mod]').dataset.mod);
  // One of them is looking up the buttons at the moment. The question comes over that page.
  await b.evaluate(() => document.querySelector('[data-guide-open]')?.click());
  await a.click('#mods [data-mod]');
  for (const g of [b, c]) await g.waitForSelector('#mods:not([hidden]) #modopen', { timeout: 30000 });
  await page.waitForTimeout(300);
  check('the others are asked, by name', await b.evaluate(() => document.querySelector('#mods h2').textContent.includes('Ada')) && !(await framed(b)));
  check('nothing lies over the question', await b.evaluate(() => { const o = document.querySelector('#modopen'), r = o.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === o; }));
  check('the question fits', await b.evaluate(() => { const r = document.querySelector('#mods>div').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth && [...document.querySelectorAll('#mods nav button')].every((x) => x.offsetHeight >= 42 && x.scrollWidth <= x.clientWidth + 1); }));
  await shot('asked');
  // One with the arrow keys. All three are in one window here, so the first one has the focus by now.
  await b.focus('#modback');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  // And one with a gamepad: the button for going back is a no. The frame of the other one takes the focus once its game is there, so first that.
  await (await inner(b)).waitForFunction(() => document.hasFocus() && document.activeElement !== document.body, null, { timeout: 4000 }).catch(() => {});
  await c.evaluate(() => { globalThis.gamepad = { id: 'Xbox', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; navigator.getGamepads = () => [globalThis.gamepad]; });
  await c.focus('#modopen');
  const pad = padIn(c);
  await pad.frames(3);
  // A button that is down when the gamepad is first seen does not count.
  await pad.frames(3);
  await pad.press('east');
  const [fa, fb] = [await inner(a), await inner(b)];
  check('whoever agrees is in the frame, and whoever does not is not', !(await framed(c)) && !(await c.isVisible('#mods')), await c.evaluate(() => document.querySelector('#mods').innerText));
  await a.waitForFunction(() => !document.getElementById('modoops').hidden && document.getElementById('modoops').textContent.includes('Cy'), null, { timeout: 30000 });
  check('the first one is told who does not want it', true);
  await start(fa); await start(fb);
  await fa.waitForFunction(() => document.querySelectorAll('.party li.ready').length === 2 && !document.querySelector('.party .go').disabled, null, { timeout: 30000 });
  check('in the frame there are only those who agreed', await fa.evaluate(() => document.querySelectorAll('.party li').length) === 2);
  await shot('ready');
  // Two teams, where there are any. Then only one's own hears one, and the voices are outside of the frame.
  const two = await fa.evaluate(() => { const b = document.querySelector('.party [data-key=side]'); if (!b || b.disabled) return false; if (!document.querySelector('.party .teams')) b.click(); return true; });
  if (two) for (const f of [fa, fb]) await f.waitForFunction(() => [...document.querySelectorAll('.party .teams ul')].every((u) => u.children.length === 1));
  await fa.evaluate(() => document.querySelector('.party .go').click());
  for (const f of [fa, fb]) await f.waitForFunction(() => window.__party.deal, null, { timeout: 30000 });
  const hushed = (i) => sides[i].seat.evaluate(() => (window.hushed ?? []).at(-1) ?? '');
  if (two) { const h = [await hushed(0), await hushed(1)]; check('only the own team hears one', h.every((x) => x.startsWith('mod:')) && h[0] !== h[1], h.join()); }
  // Focused once more while it is, a frame in another process loses the focus again in Chrome.
  const focus = async () => { if (await fb.evaluate(() => document.hasFocus())) return; await b.evaluate(() => document.activeElement.blur()); await (await b.$('#modframe iframe')).focus(); };
  await focus();
  await fb.evaluate(() => addEventListener('keydown', () => (window.__keyed = true), { capture: true, once: true }));
  await page.keyboard.press('F9');
  check('keys arrive in the frame', await fb.waitForFunction(() => window.__keyed, null, { timeout: 5000 }).then(() => true, () => false));
  if (kit.play) await kit.play(fa, fb, (name, ok, extra) => check(`with the mod ${mod}, ${name.replace(`${id}: `, '')}`, ok, extra), page, mod);
  else {
    const keys = kit.keys ?? ['ArrowRight', 'KeyD'];
    await focus();
    for (const k of keys) await page.keyboard.down(k);
    await page.waitForTimeout(3000);
    for (const k of keys) await page.keyboard.up(k);
    await page.waitForTimeout(500);
  }
  if (kit.same) { const [x, y] = [await fa.evaluate(kit.same), await fb.evaluate(kit.same)]; check('both see the same game', JSON.stringify(x) === JSON.stringify(y) || kit.near?.(x, y), `${JSON.stringify(x).slice(0, 300)} | ${JSON.stringify(y).slice(0, 300)}`); }
  if (kit.modded) check('the numbers are those of the mod on both', await fa.evaluate(kit.modded) && await fb.evaluate(kit.modded) && !(await c.evaluate(kit.modded)));
  await shot('play');
  // The one who said no thinks better of it, in the middle of the round.
  await c.click('#modgo');
  await c.waitForSelector('#mods:not([hidden]) #modopen');
  await pad.frames(3);
  await pad.press('south');
  const fc = await inner(c);
  await page.waitForTimeout(800);
  const three = (f) => f.waitForFunction(() => window.__party.table.people.length === 3, null, { timeout: 5000 }).then(() => true, () => false);
  check('one who says yes later comes in', await three(fc) && await three(fa) && await fa.evaluate(() => !!window.__party.deal), await fa.evaluate(() => `${window.__party.table.people.length} ${!!window.__party.deal}`));
  await sides[0].seat.evaluate(() => window.go());
  await page.waitForTimeout(1500);
  const t = kit.time ?? kit.same, was = t && await fb.evaluate(t);
  await page.waitForTimeout(1200);
  if (kit.ends) check('the one who deals goes, and the round ends, but not the mod', await fb.evaluate(() => !window.__party.deal && window.__party.table.leads) && await framed(b));
  else check('the lead goes, and the round goes on with the mod', await fb.evaluate(() => !!window.__party.deal && window.__party.table.leads) && JSON.stringify(was) !== JSON.stringify(await fb.evaluate(t)));
  check('no result and no coins are kept', await purse() === had && await b.evaluate(() => !Object.keys(localStorage).some((k) => /mods_kept/.test(k))), `${had} ${await purse()}`);
  // The new first one ends it.
  await fb.evaluate(() => parent.postMessage({ syndroo: 'say', said: { do: 'leave' } }, '*'));
  await c.waitForFunction(() => !document.querySelector('#modframe iframe'), null, { timeout: 30000 });
  check('who leads now can end it for all', !(await framed(b)) && !(await c.isVisible('#mods')) && await b.isVisible('#modgo') && !(await c.isVisible('#modgo')));
  if (two) check('and after it everybody does', await hushed(1) === '' && await hushed(2) === '');
  await shot('over');
} catch (e) { check('goes all the way', false, String(e).slice(0, 400)); await shot('broken').catch(() => {}); }
check('no errors on the pages', !errors.length, errors.slice(0, 4).join(' | '));
await page.close();
}
await browser.close();
server.stop(true);
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
