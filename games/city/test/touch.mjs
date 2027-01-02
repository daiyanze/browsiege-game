// The popup tide on its own page, on an emulated phone held upright, with real touches: the
// stick, taps on cards and buttons, pausing, and a page that must not scroll. The page runs in
// a sandboxed frame without storage, the strictest place it has to work in.
import { chromium, devices } from '../../../shared/tools/browser.mjs';
import { createServer } from 'node:http';
import { mkdirSync, readFileSync } from 'node:fs';
import { extname, resolve } from 'node:path';

const out = resolve('dist/out');
mkdirSync(out, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
/** The level page is Chinese. Other languages come from its lang attribute. */
let pageLang = 'zh-CN';
const server = createServer((q, r) => {
  const path = q.url.split('?')[0];
  // A browser with windows asks for it by itself.
  if (path === '/favicon.ico') return r.writeHead(204).end();
  if (path === '/') {
    r.writeHead(200, { 'content-type': 'text/html' });
    return r.end('<!DOCTYPE html><meta name="viewport" content="width=device-width"><body style="margin:0"><iframe sandbox="allow-scripts" src="/index.html" style="position:fixed;inset:0;width:100%;height:100%;border:0"></iframe>');
  }
  try {
    const body = readFileSync('dist/arcade' + path);
    r.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream', 'access-control-allow-origin': '*' });
    r.end(path.startsWith('/level-') ? body.toString().replace('lang="zh-CN"', `lang="${pageLang}"`) : body);
  } catch {
    r.writeHead(404).end();
  }
}).listen(0);
const url = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch();
let failures = 0;
const check = (name, ok, extra = '') => {
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function open(device, locale = 'zh-CN') {
  const context = await browser.newContext({ ...devices[device], locale });
  const page = await context.newPage();
  page.on('pageerror', (e) => check('no page errors', false, e.message));
  page.on('console', (m) => m.type() === 'error' && check('no console errors', false, m.text()));
  pageLang = locale;
  await page.goto(url);
  let game;
  for (let i = 0; i < 100 && !game; i++) {
    await sleep(50);
    const f = page.frames().find((x) => x.url().includes('level-'));
    if (f && (await f.evaluate(() => window.__browsiege?.debug()?.tide?.phase).catch(() => null))) game = f;
  }
  const cdp = await context.newCDPSession(page);
  const k = await page.evaluate(() => innerWidth) / (await game.evaluate(() => innerWidth));
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id = 0]) => ({ x: x * k, y: y * k, id })) });
  return {
    page, game, k, touch,
    dbg: () => game.evaluate(() => window.__browsiege.debug()),
    tap: async (x, y) => {
      await touch('touchStart', [[x, y]]);
      await sleep(40);
      await touch('touchEnd', []);
      await sleep(60);
    },
    // The game's panels are in a closed shadow root, so their places come from the game itself.
    spot: (key) => game.evaluate((c) => {
      const r = window.__browsiege.layer.ui.hot.find((h) => h.key === c).el.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    }, key),
    row: (cap) => game.evaluate((c) => {
      const r = window.__browsiege.hud.rows.find((h) => h.cap === c).el.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    }, cap),
    shot: (n) => page.screenshot({ path: `${out}/${n}.png` }),
  };
}

try {
  const { page, game, k, touch, dbg, tap, spot, row, shot } = await open('iPhone 13');
  let d = await dbg();
  check('the page opens on the choice of hero', d.tide.phase === 'pick', `area ${d.tide.area.w}x${d.tide.area.h}, scale ${k.toFixed(2)}`);
  await sleep(450);
  await shot('60-heroes');
  await tap(...(await spot('hero:armadillo')));
  check('a tap shows a hero and stays on the choice', (await dbg()).tide.hero === 'armadillo');
  await sleep(400);
  await tap(...(await spot('hero:badger')));
  await sleep(400);
  await tap(...(await spot('KeyQ')));
  const second = (await dbg()).tide.hero;
  await sleep(400);
  await tap(...(await spot('hero:lion')));
  check('the second page has the rest', second === 'elephant' && (await dbg()).tide.hero === 'lion', second);
  await shot('60-heroes2');
  await sleep(400);
  // Two more pages of heroes, then back to the first.
  for (let i = 0; i < 3; i++) await tap(...(await spot('KeyQ')));
  await sleep(400);
  await tap(...(await spot('hero:badger')));
  await sleep(400);
  const go = await spot('KeyE');
  await tap(...go);
  await tap(...(await spot('Digit2')));
  check('a second tap in a hurry does not pick the weapon too', (await dbg()).tide.phase === 'pick');
  await sleep(400);
  await shot('60-pick');
  const [px, py] = await spot('Digit2');
  await touch('touchStart', [[px, py]]);
  await sleep(40);
  await touch('touchMove', [[px, py + 90]]);
  await touch('touchEnd', []);
  await sleep(60);
  check('sliding off a card picks nothing', (await dbg()).tide.phase === 'pick');
  await tap(px, py);
  d = await dbg();
  check('tapping a card starts the run', d.tide.phase === 'fight' && d.tide.arms[0] === 'pistol1');
  check('the sound may start', await game.evaluate(() => window.__browsiege.audio.c?.state === 'running'));

  const W = d.tide.area.w;
  const Y = d.tide.area.h - 60;
  check('the arena takes all below the strip', await game.evaluate(() => { const a = window.__browsiege.layer.area; return a.y === 60 && a.y + a.h === innerHeight; }));
  const at = async () => (await dbg()).player;
  let a = await at();
  await touch('touchStart', [[W / 2, Y]]);
  await touch('touchMove', [[W / 2 + 50, Y]]);
  await sleep(500);
  await shot('61-stick');
  let b = await at();
  check('pushing right walks right', b.x - a.x > 60 && Math.abs(b.y - a.y) < 25, `dx=${(b.x - a.x).toFixed(0)} dy=${(b.y - a.y).toFixed(0)}`);
  await touch('touchMove', [[W / 2 - 140, Y - 140]]);
  a = await at();
  await sleep(300);
  b = await at();
  check('turning round works at once', b.x < a.x - 20 && b.y < a.y - 20, `dx=${(b.x - a.x).toFixed(0)} dy=${(b.y - a.y).toFixed(0)}`);
  const s = await game.evaluate(() => window.__browsiege.input.stick);
  check('the stick follows the thumb', Math.hypot(s.x - s.baseX, s.y - s.baseY) < 58.5);
  await touch('touchEnd', []);
  await sleep(60);
  a = await at();
  await sleep(250);
  b = await at();
  check('letting go stops', Math.hypot(b.x - a.x, b.y - a.y) < 2 && !(await game.evaluate(() => window.__browsiege.input.stick)));
  a = await at();
  await touch('touchStart', [[W / 2, 400]]);
  await touch('touchMove', [[W / 2, 450]]);
  await sleep(300);
  b = await at();
  check('the stick also works on the field', b.y - a.y > 25);
  // The second finger pauses while the first one steers.
  await touch('touchStart', [[W / 2, 450], [W - 40, 40, 1]]);
  await sleep(40);
  await touch('touchEnd', [[W / 2, 450]]);
  await sleep(80);
  await touch('touchEnd', []);
  await sleep(60);
  d = await dbg();
  check('the pause button works with the other hand', d.dialog === '弹窗潮');
  await shot('62-pause');
  // Weapons and items are looked up here. A tap on one tells what it does.
  const kit = await game.evaluate(() => {
    const u = window.__browsiege.layer.ui;
    const b = u.kit[0].el.getBoundingClientRect();
    return { n: u.kit.length, at: [b.left + b.width / 2, b.top + b.height / 2], before: u.kit[0].tip.textContent };
  });
  await tap(...kit.at);
  const told = await game.evaluate(() => window.__browsiege.layer.ui.kit[0].tip.textContent);
  check('the pause menu shows what the player has', kit.n === 1 && told.includes('Ping 手枪 1 级') && told !== kit.before, told);
  await tap(...(await row('E')));
  check('continue closes it', !(await dbg()).dialog);
  check('nothing scrolls', await game.evaluate(() => scrollX === 0 && scrollY === 0) && await page.evaluate(() => scrollY === 0));

  // A frame of a crowded wave.
  await game.evaluate(() => { const t = window.__browsiege.layer; t.hp = t.maxHp = 1e5; t.wave = 7; t.startWave(); });
  await touch('touchStart', [[W / 2, Y]]);
  for (let i = 0; i < 24; i++) {
    await touch('touchMove', [[W / 2 + Math.cos(i) * 45, Y + Math.sin(i) * 45]]);
    await sleep(350);
  }
  await shot('63-wave8');
  d = await dbg();
  check('a crowded frame is cheap', d.workMs < 6, `foes=${d.tide.foes} ${d.workMs.toFixed(2)} ms, ${d.fps.toFixed(0)} fps`);
  // The thumb is still down when the shop opens.
  await game.evaluate(() => { const t = window.__browsiege.layer; t.wave = 0; t.hp = t.maxHp = 100; t.bytes = 200; t.left = 0.01; });
  await sleep(1500);
  await touch('touchEnd', []);
  await sleep(100);
  d = await dbg();
  check('lifting the thumb buys nothing', d.tide.phase === 'shop' && d.tide.wares.every((w) => !w.sold));
  await sleep(300);
  await shot('64-shop');
  await tap(...(await spot('Digit1')));
  check('a tap buys', (await dbg()).tide.wares[0].sold);
  await tap(...(await spot('KeyE')));
  d = await dbg();
  check('the next wave starts', d.tide.phase === 'fight' && d.tide.wave === 2);
  await game.evaluate(() => { const t = window.__browsiege.layer; t.wave = 9; t.maxHp = t.hp = 1e5; t.startWave(); });
  await sleep(4500);
  await shot('65-boss');
  await game.evaluate(() => { const t = window.__browsiege.layer; t.hp = 1; t.graceT = 0; t.boosts.dodge = 0; t.hurt(50); });
  await sleep(2200);
  d = await dbg();
  check('dying shows the result', d.tide.phase === 'end');
  await shot('66-end');
  await tap(...(await spot('KeyR')));
  check('another run', (await dbg()).tide.phase === 'pick');
  await page.context().close();

  // On a page of its own the phone lays the page out wide enough, and nothing is scaled. A touch
  // whose end was never reported must not block the next, and a click without a touch counts.
  for (const way of ['touch', 'click']) {
    const context = await browser.newContext({ ...devices['iPhone 13'], locale: 'zh-CN' });
    const page = await context.newPage();
    await page.goto(url + 'index.html#debug');
    await page.getByText('ready').waitFor();
    await sleep(600);
    const frame = page.frames()[1];
    if (way === 'touch') check('a page of its own is not scaled', await page.evaluate(() => innerWidth === 520 && !document.getElementById('stage').style.transform));
    const phase = await frame.evaluate(async (w) => {
      const g = window.__browsiege;
      const r = g.layer.ui.hot[1].el.getBoundingClientRect();
      const at = { clientX: r.left + 40, clientY: r.top + 20, bubbles: true, cancelable: true };
      const send = (type, id, down) => {
        const t = new Touch({ identifier: id, target: document.body, ...at });
        document.body.dispatchEvent(new TouchEvent(type, { changedTouches: [t], touches: down ? [t] : [], bubbles: true, cancelable: true }));
      };
      if (w === 'touch') { send('touchstart', 1, true); send('touchstart', 2, true); send('touchend', 2, false); }
      else document.body.dispatchEvent(new MouseEvent('click', at));
      window.dispatchEvent(new Event('blur'));
      await new Promise((r) => setTimeout(r, 100));
      return g.debug().tide.hero;
    }, way);
    check(way === 'touch' ? 'a lost touch does not block the next' : 'a click without a touch counts', phase === 'croc');
    if (way === 'touch') {
      check('#debug lists what arrived', (await page.locator('pre').textContent()).includes('game touchend'));
      await page.screenshot({ path: `${out}/68-debug.png` });
    }
    await context.close();
  }

  // The heart: colour and filling say how much is left, and only the last tenth moves.
  const hearts = await open('iPhone 13');
  await hearts.game.evaluate(() => { const g = window.__browsiege; g.loop.stop(); for (const k of ['KeyE', 'Digit2']) { g.input.pressed.add(k); g.layer.update(0.016); g.input.pressed.clear(); } });
  const seen = [];
  for (const hp of [100, 65, 35, 18, 9]) {
    seen.push(await hearts.game.evaluate((v) => {
      const t = window.__browsiege.layer;
      t.foes = [];
      t.maxHp = 100;
      t.hp = v;
      t.update(0.001);
      const h = t.ui.heart;
      const px = h.getContext('2d').getImageData(0, 0, 11, 11).data;
      let full = 0;
      for (let i = 0; i < px.length; i += 4) if (px[i + 3] && Math.max(px[i], px[i + 1]) > 200) full++;
      const at = (9 * 11 + 5) * 4;
      return { full, color: [...px.slice(at, at + 3)].join(), faint: getComputedStyle(h).animationName, label: h.getAttribute('aria-label') };
    }, hp));
    await hearts.page.screenshot({ path: `${out}/7${seen.length}-heart.png`, clip: { x: 0, y: 0, width: 390, height: 60 } });
  }
  check('the heart empties and changes colour', seen.every((s, i) => !i || s.full < seen[i - 1].full) && new Set(seen.map((s) => s.color)).size === 4, JSON.stringify(seen.map((s) => [s.full, s.color])));
  check('it breathes below a tenth only', seen.map((s) => s.faint).join() === 'none,none,none,none,faint' && seen[4].label === '生命 9 / 100', seen.map((s) => s.faint).join());

  // The smallest phone still sold second-hand: every card and button must be on screen.
  const small = await open('iPhone SE');
  await small.game.evaluate(() => { const t = window.__browsiege.layer; t.arms = ['hammer', 'pistol', 'shield', 'rocket'].map((id) => ({ id, level: 2, cd: 0 })); for (const b in t.boosts) t.boosts[b] = 2; t.wave = 6; t.bytes = 300; t.openShop(); });
  await sleep(100);
  const fits = await small.game.evaluate(() => {
    const u = window.__browsiege.layer.ui;
    const box = u.screenEl.firstElementChild;
    return box.scrollHeight <= box.clientHeight + 1 && u.hot.every((h) => h.el.getBoundingClientRect().bottom <= innerHeight);
  });
  await small.shot('67-shop-small');
  check('a full shop fits on a small phone', fits);
  // All 48 items at once, more than a run ever has.
  await small.game.evaluate(() => { const t = window.__browsiege.layer; t.drawSheet('thirdParty'); });
  await sleep(100);
  const sheet = await small.game.evaluate(() => {
    const u = window.__browsiege.layer.ui;
    const box = u.screenEl.firstElementChild;
    return [box.scrollHeight <= box.clientHeight + 1, box.scrollWidth <= box.clientWidth + 1, u.hot.length, u.hot.every((h) => h.el.getBoundingClientRect().bottom <= innerHeight)];
  });
  await small.shot('69-sheet-small');
  // Everything at once in the pause menu as well.
  await small.game.evaluate(() => { const g = window.__browsiege; g.layer.ui.screen(null); g.pauseTide(); });
  await sleep(100);
  const menu = await small.game.evaluate(() => { const r = window.__browsiege.hud.dialogEl.getBoundingClientRect(); return [Math.round(r.top), Math.round(innerHeight - r.bottom)]; });
  await small.shot('76-pause-small');
  check('a full pause menu fits', menu.every((n) => n >= 0), menu.join());
  // French is the longest language, and these the longest texts.
  const long = await open('iPhone SE', 'fr-FR');
  const longFits = await long.game.evaluate(() => {
    const t = window.__browsiege.layer;
    t.arms = ['hammer', 'pistol', 'shield', 'rocket'].map((id) => ({ id, level: 2, cd: 0 }));
    for (const b in t.boosts) t.boosts[b] = 1;
    t.wave = 6;
    t.bytes = 99;
    t.openShop();
    t.wares = ['multi', 'forceQuit', 'autoFill', 'preLoad'].map((boost) => ({ what: { boost }, price: 40, full: 40, sold: false }));
    t.drawShop();
    const box = t.ui.screenEl.firstElementChild;
    return [t.ui.screenEl.querySelector('.name').textContent, box.scrollHeight - box.clientHeight];
  });
  await long.shot('70-shop-long');
  check('the longest texts fit too', longFits[0] === 'Trop d’onglets' && longFits[1] <= 1, longFits.join());
  check('the sheet fits as well', sheet.join() === 'true,true,53,true', sheet.join());
} finally {
  await browser.close();
  server.close();
}
console.log(failures ? `${failures} check(s) failed` : 'all checks passed');
process.exit(failures ? 1 : 0);
