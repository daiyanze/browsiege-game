// Two people play the real page of a game together, side by side in one window: `bun test/two.mjs hoops`, after building it.
// More games one after the other, `all` for every one that has a src/online.ts. Pictures go to dist/out/two/.
// `ready(a, b, check, shot)` is for what can be done on the panel.
//   both sit at one table, get ready, begin at the same moment, see the same game, and the one who stays plays on.
// A game can say in its online.test.mjs what is different: `start` (what to press to be ready), `keys` (what is held down),
// `size` of a window, `same(window)` (what has to be equal), `lastly(a, b, check)` (more to try), `ends` (the round ends when the lead goes).
import { chromium } from 'playwright-core';
import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import { pageOf } from '../shared/tools/page.mjs';

let failures = 0;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); return ok; };
const args = process.argv.slice(2), touch = args.includes('--touch'), pad = args.includes('--pad'), lang = args.find((a) => a.startsWith('--lang='))?.slice(7) ?? 'zh-CN';
const ids = args.includes('all') ? readdirSync('games').sort().filter((id) => existsSync(`games/${id}/src/online.ts`)) : args.filter((a) => !a.startsWith('--'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.json': 'application/json' };
/** The seat around each game: it is the lobby to it. What one says reaches the other a little later, as in a network. */
const SEAT = `<!DOCTYPE html><body style="margin:0;background:#000"><script>
const me = +location.hash[1], id = location.hash.slice(3), hub = parent;
hub.seats ??= []; const people = () => hub.seats.filter(Boolean).map((s) => s.who).filter((p) => !p.gone);
const mine = hub.seats[me] = { who: { id: me, name: ['Ada', 'Bo'][me], color: ['#ffd257', '#8fd0ff'][me], away: false, sat: me }, ear: null };
window.lobbyTable = { me, people, say(d, to, fast) { const t = JSON.stringify(d); hub.sent = (hub.sent ?? 0) + t.length; for (const s of hub.seats) if (s && s !== mine && !s.who.gone && (to === undefined || to === s.who.id)) setTimeout(() => s.ear?.heard(me, JSON.parse(t)), 8); }, listen(e) { mine.ear = e; for (const s of hub.seats) if (s && s !== mine) s.ear?.changed(); } };
window.go = () => { mine.who.gone = true; document.querySelector('iframe').remove(); for (const s of hub.seats) if (s && s !== mine) s.ear?.changed(); };
const f = document.createElement('iframe'); f.style.cssText = 'border:0;width:100vw;height:100vh;display:block'; f.allow = 'gamepad'; f.src = '/' + id; document.body.append(f);
</script>`;
const server = Bun.serve({ port: 0, idleTimeout: 0, fetch(req) {
  const path = decodeURIComponent(new URL(req.url).pathname);
  if (path === '/') return new Response('<!DOCTYPE html><body style="margin:0;display:flex;gap:4px;background:#f0f">', { headers: { 'content-type': 'text/html' } });
  if (path === '/seat') return new Response(SEAT, { headers: { 'content-type': 'text/html' } });
  const [, id, ...rest] = path.split('/');
  if (rest.join('/') === 'index.html' && existsSync(`games/${id}`)) return new Response(pageOf(id).replace(/<html lang="[^"]*"/, `<html lang="${lang}"`), { headers: { 'content-type': 'text/html' } });
  const file = `dist/${id}/${rest.join('/')}`;
  return existsSync(file) ? new Response(readFileSync(file), { headers: { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' } }) : new Response('', { status: 404 });
} });
mkdirSync('dist/out/two', { recursive: true });
const browser = await chromium.launch({ ...(existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {}), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
for (const id of ids) {
  const kit = existsSync(`games/${id}/online.test.mjs`) ? await import(resolve(`games/${id}/online.test.mjs`)) : {}, [w, h] = touch ? [844, 390] : kit.size ?? [900, 620];
  const page = await browser.newPage({ viewport: { width: touch ? w : w * 2 + 4, height: touch ? h * 2 + 4 : h }, hasTouch: touch, isMobile: touch }), errors = [];
  page.on('pageerror', (e) => errors.push(e.stack?.split('\n').slice(0, 3).join(' ') ?? String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.goto(server.url.href);
  if (touch) await page.evaluate(() => { document.body.style.flexDirection = 'column'; });
  const sides = [];
  for (const me of [0, 1]) {
    await page.evaluate(([me, id, path, w, h]) => { const f = document.createElement('iframe'); f.style.cssText = `border:0;width:${w}px;height:${h}px;flex:none`; f.src = `/seat#${me}/${path}`; f.id = `f${me}`; document.body.append(f); }, [me, id, kit.page ?? `${id}/index.html`, w, h]);
    const seat = await (await page.waitForSelector(`#f${me}`)).contentFrame(), inner = await (await seat.waitForSelector('iframe')).contentFrame();
    sides.push({ seat, g: inner });
  }
  const [a, b] = sides.map((s) => s.g), shot = (n) => page.screenshot({ path: `dist/out/two/${id}${touch ? '-touch' : ''}${lang === 'zh-CN' ? '' : `-${lang}`}-${n}.png` });
  let ok = true;
  try {
    for (const g of [a, b]) await g.waitForFunction(() => window.__party, null, { timeout: 60000 });
    const press = kit.start ?? (async (g) => { await g.waitForSelector('#start:visible', { timeout: 60000 }); await g.evaluate(() => document.querySelector('#start').click()); });
    await press(a); await press(b);
    await b.waitForFunction(() => window.__party.sheet && document.querySelectorAll('.party li.ready').length === 2, null, { timeout: 10000 });
    await a.waitForFunction(() => document.querySelectorAll('.party li.ready').length === 2 && !document.querySelector('.party .go').disabled, null, { timeout: 10000 });
    check(`${id}: both see each other ready, and only the first can begin`, await b.evaluate(() => document.querySelector('.party .go').disabled));
    const teams = !kit.ready && await a.evaluate(() => !!window.__party.teams);
    if (kit.ready) await kit.ready(a, b, check, shot);
    else if (teams) {
      // Against each other, and each on the side where the other one was put at first.
      const at = (want) => Promise.all([a, b].map((g) => g.waitForFunction((want) => [...document.querySelectorAll('.teams ul')].map((u) => [...u.querySelectorAll('li b')].map((n) => n.textContent)).join('|') === want, want, { timeout: 3000 }))).then(() => true, () => false), press = (g, key) => g.evaluate((key) => document.querySelector(`.party [data-key=${key}]`).click(), key);
      await press(a, 'side');
      const apart = await at('P1|P2');
      await press(b, 't0'); const one = await at('P1,P2|');
      await press(a, 't1');
      check(`${id}: both pick their team`, apart && one && await at('P2|P1'));
      // Styles of the page below must not reach the panel.
      check(`${id}: the own team looks as in every game`, await a.evaluate(() => { const at = (q) => getComputedStyle(document.querySelector(q)); return at('.teams section.yours').backgroundColor === 'rgba(0, 0, 0, 0)' && at('.teams section:not(.yours)').backgroundColor === 'rgba(0, 0, 0, 0)' && at('.teams li').backgroundColor === 'rgb(58, 47, 76)' && at('.teams').display === 'grid'; }));
      await shot('teams');
    }
    const fits = await b.evaluate(() => { const r = document.querySelector('.party>div').getBoundingClientRect(), small = [...document.querySelectorAll('.party button')].filter((x) => x.getBoundingClientRect().height < 42 || x.scrollWidth > x.clientWidth + 1).length; return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth && !small; });
    check(`${id}: the panel fits`, fits);
    await shot('ready');
    await a.evaluate(() => document.querySelector('.party .go').click());
    for (const g of [a, b]) await g.waitForFunction(() => window.__party.deal, null, { timeout: 5000 });
    check(`${id}: the round begins on both`, true);
    if (teams) check(`${id}: each is on the side that they have picked`, (await Promise.all([a, b].map((g) => g.evaluate(() => window.__party.deal.who.map((w) => w.team).join())))).every((t) => t === '1,0'));
    const keys = kit.keys ?? ['ArrowRight', 'KeyD'];
    await b.evaluate(() => { window.focus(); document.activeElement?.blur?.(); });
    if (kit.play) await kit.play(a, b, check, page); else { await (await sides[1].seat.$('iframe')).focus(); for (const k of keys) await page.keyboard.down(k); await page.waitForTimeout(3500); await shot('play'); for (const k of keys) await page.keyboard.up(k); await page.waitForTimeout(500); }
    if (kit.play) await shot('play');
    if (kit.same) { const [x, y] = [await a.evaluate(kit.same), await b.evaluate(kit.same)]; check(`${id}: both see the same game`, JSON.stringify(x) === JSON.stringify(y) || (kit.near && kit.near(x, y)), `${JSON.stringify(x).slice(0, 160)} | ${JSON.stringify(y).slice(0, 160)}`); }
    await sides[0].seat.evaluate(() => window.go());
    await page.waitForTimeout(1500);
    if (kit.ends) check(`${id}: when the one who deals goes, the round ends for the other`, await b.evaluate(() => !window.__party.deal));
    else { const t = kit.time ?? kit.same, x = await b.evaluate(t); await page.waitForTimeout(1200); const y = await b.evaluate(t); check(`${id}: the other one plays on alone`, await b.evaluate(() => !!window.__party.deal) && JSON.stringify(x) !== JSON.stringify(y), `${JSON.stringify(x)?.slice(0, 90)} | ${JSON.stringify(y)?.slice(0, 90)}`); }
    await shot('alone');
    if (kit.lastly) await kit.lastly(b, check, page);
  } catch (e) { ok = false; check(`${id}: goes all the way`, false, String(e).slice(0, 300)); await shot('broken').catch(() => {}); }
  check(`${id}: no errors on the pages`, !errors.length, errors.slice(0, 4).join(' | '));
  await page.close();
}
await browser.close();
server.stop(true);
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
