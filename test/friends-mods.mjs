// Three people at a table play a game with the same mod: `bun test/friends-mods.mjs siege`, after building it. The first one picks, the
// others are asked, one says no and comes later, the round is the same for all, the lead goes, and the mod ends for everybody.
// With `--served` the room is on a server. It knows nothing of mods, so in the frames a player leads as anywhere else.
import { chromium } from 'playwright-core';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import { pageOf } from '../shared/tools/page.mjs';
import { padIn } from './gamepad.mjs';
import { SEAT } from './seat.mjs';

let failures = 0;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || extra === '' ? '' : `  ${extra}`}`); return ok; };
const args = process.argv.slice(2), id = args.find((a) => !a.startsWith('--')) ?? 'siege', touch = args.includes('--touch'), served = args.includes('--served'), lang = args.find((a) => a.startsWith('--lang='))?.slice(7) ?? 'zh-CN';
const kit = await import(resolve(`games/${id}/online.test.mjs`)), html = { headers: { 'content-type': 'text/html' } };
const server = Bun.serve({ port: 0, idleTimeout: 0, fetch(req) {
  const path = new URL(req.url).pathname, file = `dist${path}`;
  if (path === '/') return new Response('<!DOCTYPE html><body style="margin:0;display:flex;gap:4px;background:#f0f">', html);
  if (path === '/seat') return new Response(SEAT, html);
  if (path === `/${id}/index.html`) return new Response(pageOf(id).replace(/<html lang="[^"]*"/, `<html lang="${lang}"`), html);
  return existsSync(file) ? new Response(readFileSync(file), { headers: { 'content-type': extname(file) === '.js' ? 'text/javascript' : 'application/octet-stream' } }) : new Response('', { status: 404 });
} });
mkdirSync('dist/out/two', { recursive: true });
const browser = await chromium.launch({ ...(existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {}), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const [w, h] = touch ? [390, 760] : [760, 560], page = await browser.newPage({ viewport: { width: w * 3 + 8, height: h }, hasTouch: touch, isMobile: touch }), errors = [];
page.on('pageerror', (e) => errors.push(e.stack?.split('\n').slice(0, 3).join(' ') ?? String(e)));
const shot = (n) => page.screenshot({ path: `dist/out/two/${id}-mods${touch ? '-touch' : ''}${lang === 'zh-CN' ? '' : `-${lang}`}-${n}.png` });
page.setDefaultTimeout(8000);
try {
  await page.goto(server.url.href);
  const sides = [];
  const sit = async (me) => {
    await page.evaluate(([me, id, w, h, served]) => { const f = document.createElement('iframe'); f.style.cssText = `border:0;width:${w}px;height:${h}px;flex:none`; f.src = `/seat${served ? '?served' : ''}#${me}/${id}/index.html`; f.id = `f${me}`; document.body.append(f); }, [me, id, w, h, served]);
    const seat = await (await page.waitForSelector(`#f${me}`)).contentFrame(), g = await (await seat.waitForSelector('iframe')).contentFrame();
    await g.waitForFunction(() => window.__party && document.getElementById('modgo'), null, { timeout: 20000 });
    return (sides[me] = { seat, g });
  };
  for (const me of [0, 1, 2]) await sit(me);
  const [a, b, c] = sides.map((s) => s.g);
  if (served) check('the room is on a server', await a.evaluate(() => window.__party.table.served));
  /** The game in the frame. */
  const inner = async (g) => { const f = await (await g.waitForSelector('#modframe iframe', { timeout: 8000 })).contentFrame(); await f.waitForFunction(() => window.__party, null, { timeout: 15000 }); return f; };
  const framed = (g) => g.evaluate(() => !!document.querySelector('#modframe iframe'));
  check('only the first one can pick', await a.isVisible('#modgo') && !(await b.isVisible('#modgo')) && !(await c.isVisible('#modgo')));
  await a.click('#modgo');
  check('scripts are not in the list', await a.evaluate(() => { const all = [...document.querySelectorAll('#mods [data-mod]')].map((x) => x.dataset.mod); return all.length > 0 && all.every((x) => x.endsWith('.json')); }));
  await a.setInputFiles('#modfile', { name: 'own.js', mimeType: 'text/javascript', buffer: Buffer.from('alert(1)') });
  await a.waitForFunction(() => /script/.test(document.querySelector('#modbad').textContent), null, { timeout: 3000 });
  check('nor taken from a file', !(await framed(a)) && !(await b.isVisible('#mods')));
  await shot('list');
  const mod = await a.evaluate(() => document.querySelector('#mods [data-mod]').dataset.mod);
  // One of them is looking up the buttons at the moment. The question comes over that page.
  await b.evaluate(() => document.querySelector('[data-guide-open]')?.click());
  await a.click('#mods [data-mod]');
  for (const g of [b, c]) await g.waitForSelector('#mods:not([hidden]) #modopen', { timeout: 4000 });
  await page.waitForTimeout(300);
  check('the others are asked, by name', await b.evaluate(() => document.querySelector('#mods h2').textContent.includes('Ada')) && !(await framed(b)));
  check('nothing lies over the question', await b.evaluate(() => { const o = document.querySelector('#modopen'), r = o.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === o; }));
  check('the question fits', await b.evaluate(() => { const r = document.querySelector('#mods>div').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth && [...document.querySelectorAll('#mods nav button')].every((x) => x.offsetHeight >= 42 && x.scrollWidth <= x.clientWidth + 1); }));
  await shot('asked');
  // One with the arrow keys. All three are in one window here, so the first one has the focus by now.
  await b.focus('#modback');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  // And one with a gamepad: the button for going back is a no.
  await c.evaluate(() => { globalThis.gamepad = { id: 'Xbox', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; navigator.getGamepads = () => [globalThis.gamepad]; });
  await c.focus('#modopen');
  const pad = padIn(c);
  await pad.frames(3);
  await pad.press('east');
  const [fa, fb] = [await inner(a), await inner(b)];
  check('whoever agrees is in the frame, and whoever does not is not', !(await framed(c)) && !(await c.isVisible('#mods')));
  await a.waitForFunction(() => !document.getElementById('modoops').hidden && document.getElementById('modoops').textContent.includes('Cy'), null, { timeout: 4000 });
  check('the first one is told who does not want it', true);
  await kit.start(fa); await kit.start(fb);
  await fa.waitForFunction(() => document.querySelectorAll('.party li.ready').length === 2 && !document.querySelector('.party .go').disabled, null, { timeout: 8000 });
  check('in the frame there are only those who agreed', await fa.evaluate(() => document.querySelectorAll('.party li').length) === 2);
  await shot('ready');
  await fa.evaluate(() => document.querySelector('.party .go').click());
  for (const f of [fa, fb]) await f.waitForFunction(() => window.__party.deal, null, { timeout: 5000 });
  await kit.play(fa, fb, (name, ok, extra) => check(`with the mod ${mod}, ${name}`, ok, extra), page);
  const [x, y] = [await fa.evaluate(kit.same), await fb.evaluate(kit.same)];
  check('both see the same game', JSON.stringify(x) === JSON.stringify(y) || kit.near?.(x, y), `${JSON.stringify(x)} | ${JSON.stringify(y)}`);
  if (kit.modded) check('the numbers are those of the mod on both', await fa.evaluate(kit.modded) && await fb.evaluate(kit.modded) && !(await c.evaluate(kit.modded)));
  await shot('play');
  // The one who said no thinks better of it, in the middle of the round.
  await c.click('#modgo');
  await c.waitForSelector('#mods:not([hidden]) #modopen');
  await pad.frames(3);
  await pad.press('south');
  const fc = await inner(c);
  await page.waitForTimeout(800);
  check('one who says yes later comes in', await fc.evaluate(() => window.__party.table.people.length) === 3 && await fa.evaluate(() => window.__party.table.people.length === 3 && !!window.__party.deal));
  await sides[0].seat.evaluate(() => window.go());
  await page.waitForTimeout(1500);
  const t = kit.time ?? kit.same, was = await fb.evaluate(t);
  await page.waitForTimeout(1200);
  check('the lead goes, and the round goes on with the mod', await fb.evaluate(() => !!window.__party.deal && window.__party.table.leads) && JSON.stringify(was) !== JSON.stringify(await fb.evaluate(t)));
  check('no result and no coins are kept', await b.evaluate(() => !localStorage.getItem('scores') && !Object.keys(localStorage).some((k) => /mods_kept|byte-coins/.test(k))), await b.evaluate(() => Object.keys(localStorage).join()));
  // The new first one ends it.
  await fb.evaluate(() => parent.postMessage({ syndroo: 'say', said: { do: 'leave' } }, '*'));
  await c.waitForFunction(() => !document.querySelector('#modframe iframe'), null, { timeout: 4000 });
  check('who leads now can end it for all', !(await framed(b)) && !(await c.isVisible('#mods')) && await b.isVisible('#modgo') && !(await c.isVisible('#modgo')));
  await shot('over');
} catch (e) { check('goes all the way', false, String(e).slice(0, 400)); await shot('broken').catch(() => {}); }
check('no errors on the pages', !errors.length, errors.slice(0, 4).join(' | '));
await browser.close();
server.stop(true);
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
