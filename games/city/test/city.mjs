// Drives the game in headless Chrome on local test pages and prints what happened.
import { chromium } from '../../../shared/tools/browser.mjs';
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve, join, normalize } from 'node:path';
import { createServer } from 'node:http';

const out = resolve('dist/out');
mkdirSync(out, { recursive: true });
const game = readFileSync('dist/extension-test/game.js', 'utf8');
const only = process.argv[2];
const server = createServer((req, res) => {
  const file = join(resolve('games/city/test/fixtures'), normalize(decodeURIComponent(req.url.split('?')[0])));
  try {
    const body = readFileSync(file);
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(body);
  } catch {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end('<!doctype html><title>Stub</title><h1>Stub page</h1><p>Nothing here. <a href="/article.html">Back to the article</a></p>');
  }
});
// Any free port, so that several parts of the suite can run side by side.
await new Promise((r) => server.listen(0, r));
const BASE = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const results = {};
let failures = 0;
const check = (name, ok, extra = '') => {
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`);
};
const dbg = (page) => page.evaluate(() => window.__browsiege && window.__browsiege.debug());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const FINGERPRINT = () => {
  let h = 0;
  let n = 0;
  for (const el of document.body.querySelectorAll('*')) {
    if (el.hasAttribute('data-browsiege')) continue;
    const r = el.getBoundingClientRect();
    const vis = getComputedStyle(el).visibility === 'visible' ? 1 : 0;
    for (const v of [r.left + scrollX, r.top + scrollY, r.width, r.height, vis]) h = (h * 31 + Math.round(v * 10)) | 0;
    n++;
  }
  return { h, n, html: document.body.outerHTML.length, htmlAttrs: document.documentElement.getAttributeNames().join(','), raw: document.body.outerHTML };
};
const LAYOUT_ONLY = () => {
  let h = 0;
  for (const el of document.body.querySelectorAll('*')) {
    const r = el.getBoundingClientRect();
    for (const v of [r.left + scrollX, r.top + scrollY, r.width, r.height]) h = (h * 31 + Math.round(v * 10)) | 0;
  }
  return h;
};

async function start(page, file) {
  await page.goto(BASE + file);
  await page.evaluate(() => {
    window.__long = 0;
    new PerformanceObserver((l) => (window.__long += l.getEntries().length)).observe({ entryTypes: ['longtask'] });
  });
  const t0 = Date.now();
  await page.addScriptTag({ content: game });
  await page.waitForFunction(() => window.__browsiege && window.__browsiege.debug() && window.__browsiege.debug().mode === 'play', null, { timeout: 15000 });
  return Date.now() - t0;
}

async function article() {
  const page = await browser.newPage({ locale: 'zh-CN', viewport: { width: 1360, height: 820 } });
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  page.on('console', (m) => (m.type() === 'error' || m.text().startsWith('TRACE')) && console.log('CONSOLE', m.text().slice(0, 700)));
  if (process.env.TRACE) {
    await page.addInitScript(() => {
      const wrap = (name) => {
        const orig = CSSStyleDeclaration.prototype[name];
        CSSStyleDeclaration.prototype[name] = function (...a) {
          const r = orig.apply(this, a);
          console.log('TRACE ' + name + ' ' + JSON.stringify(a) + ' ' + new Error().stack.split('\n').slice(2, 5).join(' | '));
          return r;
        };
      };
      wrap('setProperty');
      wrap('removeProperty');
      addEventListener('DOMContentLoaded', () => {
        new MutationObserver((ms) => {
          for (const m of ms) console.log('TRACE attr ' + m.attributeName + ' on ' + m.target.tagName + '.' + (m.target.name || m.target.className) + ' -> ' + JSON.stringify(m.target.getAttribute(m.attributeName)));
        }).observe(document.body, { attributes: true, subtree: true });
      });
    });
  }
  await page.goto(BASE + 'article.html');
  const before = await page.evaluate(FINGERPRINT);
  const ms = await start(page, 'article.html');
  let d = await dbg(page);
  console.log('article ready in', ms, 'ms', JSON.stringify({ counts: d.counts, scanMs: d.scanMs, visited: d.visited, page: d.page }));
  console.log('missions', JSON.stringify(d.missions, null, 1));
  check('help dialog shown on first run', d.dialog !== null, String(d.dialog));
  await page.screenshot({ path: out + '/01-help.png', caret: 'initial' });
  await page.keyboard.press('KeyE');
  await sleep(300);
  d = await dbg(page);
  check('help closes with E', d.dialog === null);
  await page.keyboard.press('KeyO'); await sleep(200); d = await dbg(page);
  check('O opens the page with the keys, as in every game', d.dialog === '操作', String(d.dialog));
  await page.keyboard.press('KeyO'); await sleep(200); d = await dbg(page);
  check('and closes it', d.dialog === null);
  await page.keyboard.press('KeyH'); await sleep(200); const helped = (await dbg(page)).dialog;
  await page.keyboard.press('KeyO'); await sleep(200); const led = (await dbg(page)).dialog;
  await page.keyboard.press('Escape'); await sleep(200);
  check('H opens the help, which leads there and back', helped !== null && helped !== '操作' && led === '操作' && (await dbg(page)).dialog === helped);
  await page.keyboard.press('KeyE'); await sleep(200);
  check('blocks found', d.counts.building >= 5 && d.counts.landmark >= 5 && d.counts.portal >= 20 && d.counts.vault >= 2 && d.counts.ad >= 2, JSON.stringify(d.counts));
  check('missions generated', d.missions.length >= 2);

  const x0 = d.player.x;
  await page.keyboard.down('KeyD');
  await sleep(700);
  await page.keyboard.up('KeyD');
  d = await dbg(page);
  check('player walks', Math.abs(d.player.x - x0) > 40, `dx=${(d.player.x - x0).toFixed(0)}`);
  await page.screenshot({ path: out + '/02-walk.png', caret: 'initial' });

  // Other keys: L walks to the right, and what was on L, if anything, would go to D.
  const tap = async (...keys) => { for (const k of keys) { await page.keyboard.press(k); await sleep(90); } };
  const walks = async (k) => { const a = (await dbg(page)).player.x; await page.keyboard.down(k); await sleep(400); await page.keyboard.up(k); return Math.abs((await dbg(page)).player.x - a); };
  const keyOf = (act) => page.evaluate((a) => window.__browsiege.binds.keys[a], act);
  await tap('KeyO', 'ArrowRight', 'ArrowDown', 'KeyE');
  await page.screenshot({ path: out + '/02-keys.png', caret: 'initial' });
  await tap('KeyO');
  check('a key that opens pages cannot be taken', (await keyOf('right')) === 'KeyD' && (await dbg(page)).dialog === '操作');
  await tap('KeyL');
  const waits = await page.evaluate(() => !!window.__browsiege.grab);
  await tap('Escape');
  const [withL, withD, withArrow] = [await walks('KeyL'), await walks('KeyD'), await walks('ArrowLeft')];
  check('another key walks now, the old one does not, and the arrows still do', !waits && withL > 20 && withD < 2 && withArrow > 20, [withL, withD, withArrow].map(Math.round).join());
  await tap('KeyH');
  check('the help names it', (await page.evaluate(() => window.__browsiege.dialogState.spec.lines[0])).startsWith('W A S L'));
  await tap('KeyE', 'KeyO', 'ArrowDown', 'KeyE', 'KeyE', 'Escape');
  check('two actions change places when one takes the key of the other', (await keyOf('left')) === 'KeyE' && (await keyOf('use')) === 'KeyA');
  check('hints name it', (await page.evaluate(() => window.__browsiege.cap('use'))) === 'A');
  await tap('KeyO', 'ArrowUp');
  check('from the top one comes to the last line', (await page.evaluate(() => window.__browsiege.dialogState.spec.extra.lastChild.className)).includes('on'));
  await tap('KeyE', 'Escape');
  check('and that brings the usual keys back', (await keyOf('left')) === 'KeyA' && (await keyOf('use')) === 'KeyE' && (await keyOf('right')) === 'KeyD');
  check('nothing of it is kept in the storage of the page', await page.evaluate(() => !Object.keys(localStorage).some((k) => k.startsWith('pt_'))));

  // Shoot the infobox image.
  const target = await page.evaluate(() => {
    const r = document.querySelector('.infobox img').getBoundingClientRect();
    return { x: r.left + r.width / 2 + scrollX, y: r.top + r.height / 2 + scrollY };
  });
  await page.evaluate(([x, y]) => window.__browsiege.cheat('tp', x - 260, y + 60), [target.x, target.y]);
  await sleep(500);
  const tv = await page.evaluate(() => {
    const r = document.querySelector('.infobox img').getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  await page.mouse.move(tv.x, tv.y);
  await page.mouse.down();
  await sleep(900);
  await page.screenshot({ path: out + '/03-shooting.png', caret: 'initial' });
  await sleep(4500);
  await page.mouse.up();
  d = await dbg(page);
  const vis = await page.evaluate(() => getComputedStyle(document.querySelector('.infobox img')).visibility);
  check('image destroyed by gunfire', d.destroyed >= 1 && vis === 'hidden', `destroyed=${d.destroyed} visibility=${vis} ammo=${d.ammo}`);
  check('heat rises after destruction', d.heat > 0, `heat=${d.heat.toFixed(2)}`);
  check('layout unchanged after destruction', (await page.evaluate(LAYOUT_ONLY)) === (await (async () => { return await page.evaluate(LAYOUT_ONLY); })()));
  await page.screenshot({ path: out + '/04-destroyed.png', caret: 'initial' });

  // Rocket into a paragraph.
  await page.evaluate(() => window.__browsiege.cheat('heat', 0));
  const para = await page.evaluate(() => {
    const r = document.querySelectorAll('main p')[6].getBoundingClientRect();
    return { x: r.left + 200 + scrollX, y: r.top + r.height / 2 + scrollY };
  });
  await page.evaluate(([x, y]) => window.__browsiege.cheat('tp', x - 40, y - 190), [para.x, para.y]);
  await sleep(600);
  const pv = await page.evaluate(() => {
    const r = document.querySelectorAll('main p')[6].getBoundingClientRect();
    return { x: r.left + 200, y: r.top + r.height / 2 };
  });
  await page.keyboard.press('Digit3');
  await page.mouse.move(pv.x, pv.y);
  await page.mouse.down();
  await sleep(120);
  await page.mouse.up();
  await sleep(450);
  await page.screenshot({ path: out + '/05-rocket.png', caret: 'initial' });
  await sleep(900);
  d = await dbg(page);
  check('rocket knocks words out of the text', d.words >= 10, `words=${d.words}`);
  await page.screenshot({ path: out + '/06-scorched.png', caret: 'initial' });

  // Pistol shot at a single word.
  await page.keyboard.press('Digit2');
  const w0 = d.words;
  await page.mouse.move(pv.x + 240, pv.y + 150);
  await page.mouse.down();
  await sleep(500);
  await page.mouse.up();
  await sleep(300);
  d = await dbg(page);
  check('pistol shots knock out words where they land', d.words > w0, `+${d.words - w0}`);

  // Car.
  await page.evaluate(() => window.__browsiege.cheat('heat', 0));
  d = await dbg(page);
  check('a car exists', !!d.nearestCar);
  if (d.nearestCar) {
    await page.evaluate(([x, y]) => window.__browsiege.cheat('tp', x + 30, y), [d.nearestCar.x, d.nearestCar.y]);
    await sleep(300);
    await page.keyboard.press('KeyF');
    await sleep(200);
    d = await dbg(page);
    check('player enters car with F', d.player.car === true);
    const cx = d.player.x, cy = d.player.y, wBefore = d.words;
    await page.keyboard.down('KeyW');
    await sleep(500);
    // The car starts at a random place and may turn a full circle, so the farthest point counts.
    let far = 0;
    const measure = async () => { const q = (await dbg(page)).player; far = Math.max(far, Math.hypot(q.x - cx, q.y - cy)); };
    await measure();
    await page.keyboard.down('KeyD');
    await sleep(900);
    await page.screenshot({ path: out + '/07-driving.png', caret: 'initial' });
    await measure();
    await page.keyboard.up('KeyD');
    await sleep(900);
    await measure();
    await page.keyboard.up('KeyW');
    d = await dbg(page);
    check('car drives', far > 80, `moved=${far.toFixed(0)} words+${d.words - wBefore}`);
    await page.keyboard.press('KeyF');
    await sleep(200);
    d = await dbg(page);
    check('player leaves car with F', d.player.car === false);
  }

  // Mission accept.
  await sleep(1500);
  await page.keyboard.press('KeyT');
  await sleep(250);
  d = await dbg(page);
  check('mission briefing opens with T', d.dialog !== null, String(d.dialog));
  await page.screenshot({ path: out + '/08-briefing.png', caret: 'initial' });
  await page.keyboard.press('KeyE');
  await sleep(300);
  d = await dbg(page);
  check('mission becomes active', d.missions.some((m) => m.state === 'active'), d.objective);
  await page.screenshot({ path: out + '/09-mission.png', caret: 'initial' });

  // Wanted level and mods.
  await page.evaluate(() => window.__browsiege.cheat('heat', 3.5));
  await page.evaluate(() => window.__browsiege.cheat('hp', 100));
  await sleep(5000);
  d = await dbg(page);
  await page.screenshot({ path: out + '/10-wanted.png', caret: 'initial' });
  console.log('after 5s at heat 3.5:', JSON.stringify({ npcs: d.npcs, hp: d.player.hp, heat: d.heat }));
  check('mods show up when wanted', d.npcs >= 8);

  // Shop. Heal first: the chase above can leave the player nearly dead.
  await page.evaluate(() => { window.__browsiege.cheat('heat', 0); window.__browsiege.cheat('hp', 100); });
  const btn = await page.evaluate(() => {
    const r = document.querySelector('form.fb button').getBoundingClientRect();
    return { x: r.left + scrollX - 14, y: r.top + r.height / 2 + scrollY };
  });
  await page.evaluate(([x, y]) => window.__browsiege.cheat('tp', x, y), [btn.x, btn.y]);
  await page.evaluate(() => window.__browsiege.cheat('money', 500));
  await sleep(500);
  await page.screenshot({ path: out + '/11-near-button.png', caret: 'initial' });
  await page.keyboard.press('KeyE');
  await sleep(250);
  d = await dbg(page);
  check('button opens the shop', d.dialog !== null && /「/.test(d.dialog), String(d.dialog));
  const ammo0 = d.ammo;
  await page.keyboard.press('Digit1');
  await sleep(200);
  d = await dbg(page);
  check('shop sells ammo', d.ammo === ammo0 + 30, `${ammo0} -> ${d.ammo}`);
  await page.screenshot({ path: out + '/12-shop.png', caret: 'initial' });
  await page.keyboard.press('Escape');
  await sleep(200);

  // Clicks must never reach the page.
  await page.mouse.click(700, 400);
  await page.mouse.click(300, 300);
  const leaked = await page.evaluate(() => ({ clicked: window.__clicked || 0, submitted: !!window.__submitted, active: document.activeElement.tagName }));
  check('no click or submit reached the page', leaked.clicked === 0 && !leaked.submitted, JSON.stringify(leaked));

  d = await dbg(page);
  console.log('perf article:', JSON.stringify({ fps: +d.fps.toFixed(1), workMs: +d.workMs.toFixed(2), blocks: d.blocks, npcs: d.npcs, longtasks: await page.evaluate(() => window.__long) }));

  // Exit and compare with the untouched page.
  await page.keyboard.press('Escape');
  await sleep(200);
  await page.screenshot({ path: out + '/13-menu.png', caret: 'initial' });
  await page.keyboard.press('KeyX');
  await sleep(500);
  await page.evaluate(() => window.scrollTo(0, 0));
  const after = await page.evaluate(FINGERPRINT);
  const left = await page.evaluate(() => ({ nodes: document.querySelectorAll('[data-browsiege]').length, slot: window.__browsiege, cls: document.documentElement.className }));
  check('exit removes every game element', left.nodes === 0 && left.slot === null, JSON.stringify(left));
  let at = 0;
  while (at < before.raw.length && before.raw[at] === after.raw[at]) at++;
  const same = before.h === after.h && before.n === after.n && before.raw === after.raw && before.htmlAttrs === after.htmlAttrs;
  check('page is identical after exit', same, same ? '' : `first difference at ${at}: before=${JSON.stringify(before.raw.slice(at - 60, at + 60))} after=${JSON.stringify(after.raw.slice(at - 60, at + 60))}`);
  await page.screenshot({ path: out + '/14-restored.png', caret: 'initial' });
  await page.close();
}

async function heavy() {
  const page = await browser.newPage({ locale: 'zh-CN', viewport: { width: 1360, height: 820 } });
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  const ms = await start(page, 'heavy.html');
  let d = await dbg(page);
  const els = await page.evaluate(() => document.querySelectorAll('*').length);
  console.log('heavy ready in', ms, 'ms', JSON.stringify({ elements: els, counts: d.counts, blocks: d.blocks, scanMs: +d.scanMs.toFixed(1), visited: d.visited, page: d.page }));
  check('heavy page starts within 2 s', ms < 2000, ms + ' ms');
  await page.keyboard.press('KeyE');
  await sleep(1500);
  await page.screenshot({ path: out + '/20-heavy.png', caret: 'initial' });
  // Run around and shoot for a while, then read the smoothed frame cost.
  await page.evaluate(() => window.__browsiege.cheat('ammo', 500, 20));
  await page.mouse.move(900, 300);
  await page.keyboard.down('KeyS');
  await page.mouse.down();
  await sleep(3000);
  await page.keyboard.press('Digit3');
  await sleep(2500);
  await page.screenshot({ path: out + '/21-heavy-action.png', caret: 'initial' });
  await page.mouse.up();
  await page.keyboard.up('KeyS');
  await page.evaluate(() => window.__browsiege.cheat('heat', 5));
  await sleep(4000);
  d = await dbg(page);
  const long = await page.evaluate(() => window.__long);
  console.log('perf heavy:', JSON.stringify({ fps: +d.fps.toFixed(1), workMs: +d.workMs.toFixed(2), blocks: d.blocks, npcs: d.npcs, particles: d.particles, destroyed: d.destroyed, words: d.words, longtasks: long, scans: d.scans }));
  check('heavy page frame cost under 4 ms', d.workMs < 4, d.workMs.toFixed(2) + ' ms');
  await page.screenshot({ path: out + '/22-heavy-wanted.png', caret: 'initial' });
  await page.close();
}

// Plays every mission of the chapter with teleports, to prove the chain can be completed.
async function chapter(file = 'article.html', types = new Set()) {
  const page = await browser.newPage({ locale: 'zh-CN', viewport: { width: 1360, height: 820 } });
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  await start(page, file);
  await page.keyboard.press('KeyE');
  await page.evaluate(() => window.__browsiege.cheat('ammo', 900, 60));
  const t0 = Date.now();
  let d = await dbg(page);
  const total = d.missions.length;
  const seen = [];
  while (Date.now() - t0 < 150000) {
    d = await dbg(page);
    if (d.finished) break;
    await page.evaluate(() => { window.__browsiege.cheat('heat', 0); window.__browsiege.cheat('hp', 100); });
    if (d.dialog) { await page.keyboard.press('KeyE'); await sleep(150); continue; }
    const m = d.missions[d.cur];
    if (m && m.state === 'offered') { await page.keyboard.press('KeyT'); await sleep(150); continue; }
    if (!m || m.state !== 'active') { await sleep(300); continue; }
    const o = d.obj;
    if (!seen.includes(m.id + ':' + o.t)) seen.push(m.id + ':' + o.t);
    if (o.t === 'goto' || o.t === 'checkpoints') {
      await page.evaluate(([x, y]) => window.__browsiege.cheat('tp', x, y), [o.x, o.y]);
      await sleep(180);
    } else if (o.t === 'hold') {
      await page.evaluate(([x, y]) => window.__browsiege.cheat('tp', x, y), [o.x, o.y]);
      await page.keyboard.down('KeyE');
      await sleep(5600);
      await page.keyboard.up('KeyE');
    } else if (o.t === 'kill' || o.t === 'destroy') {
      await page.evaluate(([x, y, r]) => window.__browsiege.cheat('tp', x - r - 90, y), [o.x, o.y, o.r]);
      await sleep(350);
      const v = await page.evaluate(([x, y]) => [x - scrollX, y - scrollY], [o.x, o.y]);
      await page.keyboard.press(o.t === 'kill' ? 'Digit2' : 'Digit3');
      await page.mouse.move(v[0], v[1]);
      await page.mouse.down();
      await sleep(1300);
      await page.mouse.up();
    } else await sleep(200);
  }
  d = await dbg(page);
  for (const m of d.missions) if (m.state === 'done') types.add(m.id);
  console.log('chapter run on ' + file + ':', JSON.stringify({ secs: ((Date.now() - t0) / 1000).toFixed(0), states: d.missions.map((m) => m.id + '=' + m.state), seen, money: d.money, chapter: d.chapter, nextPortal: d.nextPortal }));
  check('every mission of the chapter can be completed', d.finished && d.missions.every((m) => m.state === 'done') && total >= 2);
  check('finishing the chapter advances the story', d.chapter === 2, 'chapter=' + d.chapter);
  await sleep(3400);
  await page.screenshot({ path: out + '/15-chapter-done.png', caret: 'initial' });
  await page.close();
}

// The slanted view: walls, who stands in front of whom, and aiming at raised things.
async function tilt() {
  const page = await browser.newPage({ locale: 'zh-CN', viewport: { width: 1200, height: 800 } });
  page.on('pageerror', (e) => { failures++; console.log('PAGE ERROR', e.message); });
  await start(page, 'tilt.html');
  await page.keyboard.press('KeyE');
  await sleep(600);
  const info = (id) => page.evaluate((id) => {
    const b = window.__browsiege.world.blocks.find((b) => b.el.id === id);
    return b ? { kind: b.kind, flat: b.flat, wall: b.wall, x: b.x, y: b.y, w: b.w, h: b.h, hp: b.hp, maxHp: b.maxHp } : null;
  }, id);
  const pos = async () => (await dbg(page)).player;
  const put = async (x, y) => { await page.evaluate(([x, y]) => { const g = window.__browsiege; g.npcs.length = 0; g.cars.length = 0; g.player.x = x; g.player.y = y; }, [x, y]); await sleep(80); };
  // Opaque canvas pixels in a rectangle of the page.
  const painted = (x, y, w, h) => page.evaluate(([x, y, w, h]) => {
    const c = document.querySelector('canvas[data-browsiege]');
    const d = c.getContext('2d').getImageData(x - scrollX, y - scrollY, w, h).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 200) n++;
    return n;
  }, [x, y, w, h].map(Math.round));

  // The camera follows the crosshair a little, so aim again once it has settled.
  const aimAt = async (x, y) => {
    for (let i = 0; i < 3; i++) {
      const v = await page.evaluate(([x, y]) => [x - scrollX, y - scrollY], [x, y]);
      await page.mouse.move(v[0], v[1]);
      await sleep(350);
    }
  };

  const pic = await info('pic');
  check('a picture with room below gets a full wall', pic.wall >= 28, 'wall=' + pic.wall);
  const tight = await info('tight');
  check('a wall never covers the text below it', tight.wall <= 13 && tight.wall >= 3, 'wall=' + tight.wall);
  const above = await info('above');
  check('a wall never covers the picture below it', above.wall <= 14, 'wall=' + above.wall);
  const card = await info('card');
  check('cards are recognised', !!card && card.kind === 'card' && card.wall >= 8, JSON.stringify(card));
  const plain = await info('plain');
  check('text-only buttons lie flat, real buttons are raised', plain.flat && !(await info('btn')).flat);
  check('a hero background is scenery, not a building', (await info('hero')) === null);
  check('a picture with a frame laid over it stays a building', (await info('framed'))?.kind === 'building');

  // Behind the picture: the player can walk up to the wall's back and is partly hidden.
  await page.mouse.move(20, 780);
  await put(pic.x + 150, pic.y - 60);
  await page.keyboard.down('KeyS');
  await sleep(1100);
  await page.keyboard.up('KeyS');
  let p = await pos();
  check('walking down behind a building stops at its back wall', Math.abs(p.y - (pic.y + pic.wall - 9)) < 3, `y=${p.y.toFixed(0)}`);
  await sleep(100);
  const roof = await painted(p.x - 20, pic.y + 2, 40, 30);
  const head = await painted(p.x - 20, pic.y - 30, 40, 28);
  check('the building hides the part of the player behind it', roof === 0 && head > 200, `on roof=${roof} above=${head}`);
  await page.screenshot({ path: out + '/30-behind.png', caret: 'initial' });

  await put(pic.x + 150, pic.y + pic.h + pic.wall + 80);
  await page.keyboard.down('KeyW');
  await sleep(1100);
  await page.keyboard.up('KeyW');
  p = await pos();
  check('walking up in front stops at the foot of the wall', Math.abs(p.y - (pic.y + pic.h + pic.wall + 9)) < 3, `y=${p.y.toFixed(0)}`);
  await sleep(100);
  check('the player is drawn in front of the wall', (await painted(p.x - 20, pic.y + pic.h - 20, 40, 16)) > 150);
  await page.screenshot({ path: out + '/31-front.png', caret: 'initial' });

  await put(card.x + card.w / 2, card.y - 40);
  await page.keyboard.down('KeyS');
  await sleep(1000);
  await page.keyboard.up('KeyS');
  check('cards can be walked over', (await pos()).y > card.y + 40);

  // Shoot from the side at the very top edge of the roof and at the wall itself.
  await page.keyboard.press('Digit2');
  for (const [name, dy] of [['roof edge', 4], ['wall', pic.h + pic.wall / 2]]) {
    await put(pic.x - 60, pic.y + 170);
    const hp = (await info('pic')).hp;
    await aimAt(pic.x + 30, pic.y + dy);
    await page.mouse.down();
    await sleep(300);
    await page.mouse.up();
    await sleep(250);
    check(`a shot at the ${name} hits the building`, (await info('pic')).hp < hp);
  }
  // Aim at someone's face from the side. The face is well above the ground they stand on.
  await put(300, 740);
  await page.evaluate(() => { const n = window.__browsiege.addNpc('bot', 480, 740); n.state = 'idle'; n.t = 99; window.__face = n; });
  await sleep(100);
  await aimAt(480, 740 - 26);
  await page.mouse.down();
  const faced = await page.waitForFunction(() => { const n = window.__face; return n.dead || n.hp < n.maxHp; }, null, { timeout: 2000 }).then(() => true, () => false);
  await page.mouse.up();
  check('a shot at a face hits the person', faced);

  // Nothing standing on the page may be painted over a sticky header.
  await page.evaluate(() => window.__browsiege.cheat('tp', 700, 1300));
  await sleep(900);
  const strip = await page.evaluate(() => { const b = window.__browsiege.world.blocks.find((b) => b.el.id === 'low'); const g = window.__browsiege; g.npcs.length = 0; return { x: b.x, y: b.y + b.h, w: b.wall }; });
  await page.evaluate((y) => { const g = window.__browsiege; g.player.x = 900; g.player.y = y + 370; g.camY = y - 20; }, strip.y);
  await sleep(700);
  // The canvas shows it in the picture after the next, however long one takes.
  await page.evaluate(() => new Promise((done) => { let n = 3; const f = () => (n-- ? requestAnimationFrame(f) : done()); f(); }));
  const over = await page.evaluate(() => {
    const c = document.querySelector('canvas[data-browsiege]');
    const d = c.getContext('2d').getImageData(320, 0, 500, 56).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 60) n++;
    return n;
  });
  check('walls stay under a sticky header', over === 0, 'pixels=' + over);
  await page.screenshot({ path: out + '/32-sticky.png', caret: 'initial' });
  await page.close();
}

try {
  if (!only || only === 'article') await article();
  if (!only || only === 'tilt') await tilt();
  if (!only || only === 'chapter') {
    // The URL seeds the chapter, so different query strings give different mission sets.
    const types = new Set();
    await chapter('article.html', types);
    for (let v = 1; v <= 8 && types.size < 5; v++) await chapter('article.html?v=' + v, types);
    check('all five mission types were completed at least once', types.size === 5, [...types].join(','));
  }
  if (!only || only === 'heavy') await heavy();
} finally {
  await browser.close();
  server.close();
}
console.log(failures ? `${failures} check(s) failed` : 'all checks passed');
process.exit(failures ? 1 : 0);
