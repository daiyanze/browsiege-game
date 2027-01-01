// The popup tide in a page of ours: the wide level with real keys and clicks, and mods in the
// sandboxed frame. Checks what a mod can change, what it cannot reach, and what happens when it
// is wrong. Needs `bun build.mjs --web`.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { createServer } from 'node:http';
import { mkdirSync, readFileSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const out = resolve('dist/out');
mkdirSync(out, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const server = createServer((q, r) => {
  const path = q.url.split('?')[0];
  try {
    const body = readFileSync('dist/arcade' + path);
    r.writeHead(200, { 'content-type': TYPES[extname(path)] || 'text/plain' }).end(body);
  } catch {
    r.writeHead(404).end();
  }
}).listen(0);
const base = `http://localhost:${server.address().port}`;
let failures = 0;
const check = (name, ok, extra = '') => {
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- the checker, in Node -------------------------------------------------------
const { checkMod } = await import(pathToFileURL(resolve('dist/arcade/check-mod.mjs')).href);
const good = { api: 1, id: 'test-mod', version: '1.0.0', name: 'Test', about: 'A test' };
const refused = (name, change, why) => {
  const got = checkMod({ ...good, ...change });
  check(`refused: ${name}`, got.length > 0 && got.join().includes(why), got.join(' | '));
};
check('a plain mod passes', !checkMod(good).length, checkMod(good).join());
refused('unknown key', { cheat: 1 }, 'cheat: unknown key');
refused('unknown foe', { numbers: { foes: { dragon: { hp: 1 } } } }, 'numbers.foes.dragon');
refused('number out of range', { numbers: { player: { speed: 9999 } } }, 'from 80 to 400');
refused('not a number', { numbers: { foes: { popup: { hp: NaN } } } }, 'numbers.foes.popup.hp');
refused('text as a number', { numbers: { rules: { crowd: '2' } } }, 'numbers.rules.crowd');
refused('missing id', { id: undefined }, 'id: is missing');
refused('other API version', { api: 2 }, 'version 1');
refused('id of the game itself', { boosts: { haste: { name: 'x', about: 'x', price: 1 } } }, 'already has one');
refused('keys from the prototype', JSON.parse('{"__proto__":{"x":1},"constructor":1}'), 'unknown key');
refused('crooked picture', { foes: { bad: { name: 'x', hp: 1, speed: 1, touch: 1, bytes: 1, look: { colors: { a: '#000000' }, frames: [['aa', 'a']] } } } }, 'same size');
check('null, lists and texts are refused', [null, [], 'x', 3, undefined].every((x) => checkMod(x).length));

const browser = await chromium.launch();
const context = await browser.newContext({ locale: 'zh-CN', viewport: { width: 1360, height: 820 } });

async function open() {
  const page = await context.newPage();
  page.on('pageerror', (e) => check('no page errors', false, e.message));
  await page.goto(`${base}/arcade.html#debug`);
  return page;
}
/** The frame with the game in it, once it runs. */
async function inside(page) {
  for (let i = 0; i < 100; i++) {
    const f = page.frames()[1];
    if (f && (await f.evaluate(() => window.__browsiege?.debug()?.tide?.phase).catch(() => null))) return f;
    await sleep(50);
  }
  throw new Error('the game did not start: ' + (await page.locator('#note').textContent()));
}
const local = async (page, name, text) => {
  await page.setInputFiles('#file', { name, mimeType: 'text/plain', buffer: Buffer.from(text) });
};
const dbg = (f) => f.evaluate(() => window.__browsiege.debug());
/** Stops the clock, so that tests step it by hand. */
const hold = (f) => f.evaluate(() => {
  const g = window.__browsiege;
  g.loop.stop();
  g.audio.muted = true;
  window.step = (secs) => {
    for (let i = Math.round(secs * 60); i > 0; i--) {
      g.bits.clear();
      g.layer.update(1 / 60);
    }
  };
});

try {
  // ---- a computer ---------------------------------------------------------------
  let page = await open();
  await page.locator('#list button').first().click();
  let f = await inside(page);
  await sleep(200);
  let d = await dbg(f);
  check('a computer gets the wide level', d.tide.area.w === 1360 && d.tide.area.h === 820 && !(await f.evaluate(() => window.__browsiege.touch)), JSON.stringify(d.tide.area));
  // Another key for walking up, which the page around the game keeps.
  for (const k of ['KeyO', 'KeyE', 'KeyI', 'KeyO']) { await page.keyboard.press(k); await sleep(80); }
  check('the page keeps another key', await page.evaluate(() => JSON.parse(localStorage.pt_keys || '{}').keys?.up === 'KeyI'), await page.evaluate(() => localStorage.pt_keys));
  for (const k of ['KeyO', 'ArrowUp', 'KeyE', 'KeyO']) { await page.keyboard.press(k); await sleep(80); }
  check('and forgets it', await page.evaluate(() => !JSON.parse(localStorage.pt_keys || '{}').keys));
  await page.keyboard.press('KeyE');
  await sleep(80);
  check('the choice shows the keys', /W A S D/.test(await f.evaluate(() => window.__browsiege.layer.ui.screenEl.textContent)));
  await page.screenshot({ path: `${out}/70-wide-pick.png` });
  await page.keyboard.press('Digit2');
  await sleep(80);
  d = await dbg(f);
  check('a key starts the run without a click first', d.tide.phase === 'fight' && d.tide.arms[0] === 'pistol1');
  const at = async () => (await dbg(f)).player;
  for (const [key, dx, dy] of [['KeyD', 1, 0], ['KeyA', -1, 0], ['ArrowDown', 0, 1], ['ArrowUp', 0, -1]]) {
    const a = await at();
    await page.keyboard.down(key);
    await sleep(250);
    await page.keyboard.up(key);
    const b = await at();
    check(`${key} walks`, (b.x - a.x) * dx + (b.y - a.y) * dy > 20, `${(b.x - a.x).toFixed(0)},${(b.y - a.y).toFixed(0)}`);
  }
  await page.keyboard.press('Escape');
  await sleep(60);
  check('Esc pauses', (await dbg(f)).dialog === '弹窗潮');
  await page.screenshot({ path: `${out}/71-wide-pause.png` });
  await page.keyboard.press('KeyE');
  await sleep(60);
  check('E goes on', !(await dbg(f)).dialog);
  await f.evaluate(() => { const t = window.__browsiege.layer; t.bytes = 200; t.left = 0.01; });
  await sleep(1500);
  check('the shop opens', (await dbg(f)).tide.phase === 'shop');
  await page.screenshot({ path: `${out}/72-wide-shop.png` });
  const spot = await f.evaluate(() => { const r = window.__browsiege.layer.ui.hot[0].el.getBoundingClientRect(); return [r.left + 40, r.top + 40]; });
  await page.mouse.click(...spot);
  await sleep(60);
  check('a click buys', (await dbg(f)).tide.wares[0].sold);
  await f.evaluate(() => { const t = window.__browsiege.layer; t.wave = 3; t.kills = 17; t.startWave(); t.graceT = 0; t.hp = 1; t.hurt(50); });
  await sleep(2000);
  check('the result is kept by the page', await page.evaluate(() => JSON.stringify(BrowsiegeArcade.best()) === '{"waves":3,"kills":17}'));
  await page.keyboard.press('Escape');
  await sleep(100);
  check('leaving goes back to the list', (await page.locator('#menu').isVisible()) && page.frames().length === 1);
  check('the list shows the best run', /最好守住 3 波/.test(await page.locator('#list button').first().textContent()));

  // ---- inside of the lobby, which may have other keys to walk with --------------------
  const hall = await context.newPage();
  await hall.route('**/level-sale-wide.html', async (r) => { const got = await r.fetch(); await r.fulfill({ response: got, body: (await got.text()).replace('<head>', '<head><script>document.documentElement.dataset.hall="lobby:";lobbyTuned={keys:{up:"KeyI"}}</script>') }); });
  const begin = async () => { await hall.goto(`${base}/level-sale-wide.html`); await hall.waitForFunction(() => window.__browsiege?.mode === 'play'); };
  const own = () => hall.evaluate(() => { const { up, down } = window.__browsiege.binds.keys; return `${up} ${down}`; });
  await begin();
  const at0 = await own();
  for (const k of ['KeyO', 'ArrowRight', 'KeyE', 'KeyK', 'KeyO']) { await hall.keyboard.press(k); await sleep(80); }
  await begin();
  check('the keys of the lobby come along, and those chosen here stay', at0 === 'KeyI KeyS' && (await own()) === 'KeyI KeyK', `${at0}, ${await own()}`);
  await hall.evaluate(() => localStorage.removeItem('pt_keys'));
  await hall.close();

  // ---- the samples ------------------------------------------------------------------
  await page.locator('#list button', { hasText: '双倍弹窗' }).click();
  f = await inside(page);
  await hold(f);
  let r = await f.evaluate(() => {
    const g = window.__browsiege, t = g.layer;
    t.startRun('rocket');
    return { n: t.queue.length, starters: t.rules.starters, hp: t.addFoe('popup', 300, 300).hp };
  });
  check('double tide: more popups, softer, other weapons', r.n === 39 && r.hp === 5 && r.starters.join() === 'rocket,spread,dart', JSON.stringify(r));
  await page.evaluate(() => leave());

  await page.locator('#list button', { hasText: '静电线圈' }).click();
  f = await inside(page);
  await hold(f);
  r = await f.evaluate(() => {
    const g = window.__browsiege, t = g.layer, p = g.player;
    t.startRun('coil');
    t.queue = [];
    const foes = [[80, 0], [160, 10], [240, 0], [320, 10], [520, 0]].map(([x, y]) => t.addFoe('cookie', p.x + x, p.y + y));
    t.update(1 / 60);
    return { starters: t.rules.starters, hurt: foes.map((x) => +(x.maxHp - x.hp).toFixed(1)), bolts: t.bolts.length, text: t.ui.arms.textContent };
  });
  check('static coil: jumps over three foes, weaker each time', r.starters[0] === 'coil' && r.hurt.join() === '10,8.5,7.2,0,0' && r.bolts === 3, JSON.stringify(r));
  await page.evaluate(() => leave());

  await page.locator('#list button', { hasText: '僵尸标签页' }).click();
  f = await inside(page);
  await hold(f);
  r = await f.evaluate(() => {
    const g = window.__browsiege, t = g.layer;
    t.startRun('pistol');
    const one = t.queue.filter((q) => q.kind === 'zombie').length;
    t.wave = 1;
    t.startWave();
    const two = t.queue.filter((q) => q.kind === 'zombie').length;
    t.queue = [];
    t.arms = [];
    t.hp = t.maxHp = 1e5;
    const z = t.addFoe('zombie', g.player.x + 200, g.player.y);
    t.hit(z, 1e5, 0);
    step(0.5);
    const gone = t.foes.length;
    step(0.8);
    const back = t.foes.map((x) => x.kind).join();
    for (const x of t.foes) t.hit(x, 1e5, 0);
    step(2);
    return { one, two, gone, back, end: t.foes.length };
  });
  check('zombie tabs: from wave 2, come back once', r.one === 0 && r.two === 5 && r.gone === 0 && r.back === 'ghost' && r.end === 0, JSON.stringify(r));
  await page.evaluate(() => leave());

  // ---- everything the API offers ------------------------------------------------------
  await local(page, 'all.js', `
    const seen = globalThis.seen = [];
    const words = (s) => ({ zh: s + '中', en: s });
    Browsiege.mod({ api: 1, id: 'all-of-it', version: '2.0.0', name: 'All', about: 'All',
      numbers: { player: { hp: 150 }, waves: { 1: { secs: 9, foes: { popup: 3 } } }, rules: { startBytes: 50 } },
      weapons: { gun: { name: words('Gun'), short: 'G', about: 'x', dmg: 5, cd: 1, range: 300, starter: true, fire(game, s) {
        seen.push('fire' + s.level);
        game.shoot({ angle: s.angle, dmg: s.dmg, pierce: true, range: 400, picture: { colors: { a: '#ff0000' }, frames: [['aa', 'aa']] }, spin: true });
      } } },
      foes: { still: { name: 'S', hp: 30, speed: 0, touch: 0, bytes: 2, move: 'none', heavy: true, look: { w: 40, h: 30, bar: '#123456', body: '#abcdef' },
        step(game, me, dt) { me.data.t = (me.data.t || 0) + dt; me.x += 10 * dt; if (me.data.t > 0.5) { me.data.t = -99; game.bullet({ x: me.x, y: me.y, angle: 0, dmg: 3 }); } },
        dies(game, me) { seen.push('dies' + me.dead); game.blast(me.x, me.y, 100, 1000); } } },
      boosts: { tea: { name: words('Tea'), about: 'x', price: 1, max: 2, tier: 'rare', picture: { colors: { a: '#ff0000' }, frames: [['aa', '.a']] }, like: { damage: 2, armor: -1 }, buy(game, n) { seen.push('tea' + n); } } },
      on: { runStart(game) { seen.push('run'); game.run.n = 1; }, waveStart(game) { seen.push('wave' + game.wave + ':' + game.run.n); }, waveEnd() { seen.push('end'); },
        foeDies(game, foe) { seen.push('gone:' + foe.kind); }, playerHurt(game, dmg) { game.hurtPlayer(50); return dmg * 2; } } });`);
  f = await inside(page);
  await hold(f);
  r = await f.evaluate(() => {
    const g = window.__browsiege, t = g.layer, p = g.player;
    const res = { hp: t.maxHp, bytes: t.bytes };
    t.startRun('gun');
    res.secs = t.left;
    res.queue = t.queue.length;
    t.queue = [];
    const foes = [60, 120].map((x) => t.addFoe('still', p.x + x, p.y));
    const x0 = foes[0].x;
    step(1);
    res.pierced = foes.map((x) => x.maxHp - x.hp);
    res.moved = +(foes[0].x - x0).toFixed(1);
    res.balls = t.balls.length;
    t.balls = [];
    const before = t.hp;
    t.graceT = 0;
    t.hurt(10);
    res.lost = before - t.hp;
    t.hit(foes[0], 1000, 0);
    res.dead = foes.map((x) => x.dead);
    t.left = 0;
    t.update(1 / 60);
    t.phase = 'shop';
    t.wares = [{ what: { boost: 'tea' }, price: 1, full: 1, sold: false }];
    t.buy(0);
    res.damage = t.stat('damage');
    res.armor = t.stat('armor');
    res.shop = t.ui.screenEl.textContent.includes('Tea中');
    res.seen = window.seen;
    return res;
  });
  check('numbers and waves are taken', r.hp === 150 && r.bytes === 50 && r.secs === 9 && r.queue === 3, JSON.stringify(r));
  check('a mod shot goes through foes', r.pierced.join() === '5,5');
  check('a mod foe moves and shoots by itself', r.moved === 10 && r.balls === 2, `${r.moved} ${r.balls}`);
  check('playerHurt doubles the damage and cannot loop', r.lost === 20, r.lost);
  check('a chain of blasts ends', r.dead.join() === 'true,true');
  check('a mod boost counts as the game\'s own', Math.abs(r.damage - 0.3) < 1e-9 && Math.abs(r.armor + 0.1) < 1e-9 && r.shop);
  check('every hook was called', r.seen.join() === 'run,wave1:1,fire1,diestrue,diestrue,gone:still,gone:still,end,tea1'.replace('diestrue,diestrue,gone:still,gone:still', r.seen.slice(3, -2).join()) && r.seen.filter((s) => s === 'gone:still').length === 2, r.seen.join());
  await page.evaluate(() => leave());

  // ---- the same seed gives the same run --------------------------------------------------
  const runs = [];
  for (let i = 0; i < 4; i++) {
    await page.locator('#list button', { hasText: '僵尸标签页' }).click();
    f = await inside(page);
    // The map is part of the outcome, so its pictures have to be there first.
    await sleep(700);
    await hold(f);
    runs.push(await f.evaluate(() => {
      const g = window.__browsiege, t = g.layer;
      t.newSeed = () => 42;
      t.restart();
      t.startRun('pistol');
      t.wave = 4;
      t.startWave();
      t.hp = t.maxHp = 1e6;
      step(20);
      return [t.kills, t.bytes, ...t.foes.map((x) => x.kind + x.x.toFixed(3))].join();
    }));
    await page.evaluate(() => leave());
  }
  check('the same seed gives the same run', runs.every((x) => x === runs[0]) && runs[0].length > 50, runs[0].slice(0, 60));

  // ---- mods that are wrong -----------------------------------------------------------------
  const wrong = async (name, file, text, why) => {
    await local(page, file, text);
    await page.locator('#note').waitFor({ timeout: 5000 });
    const got = await page.locator('#note pre').textContent();
    check(name, got.includes(why) && (await page.locator('#menu').isVisible()), got.replace(/\n/g, ' / '));
    await page.locator('#note button').click();
  };
  await wrong('broken JSON', 'a.json', '{"api":1,', 'not valid JSON');
  await wrong('broken script', 'a.js', 'let x = 1;\nlet y = ;', 'line 2');
  await wrong('nothing in it', 'a.js', 'let x = 1;', 'was not called');
  await wrong('bad numbers', 'a.json', JSON.stringify({ ...good, numbers: { player: { hp: -5 } } }), 'numbers.player.hp');
  await local(page, 'throws.js', `Browsiege.mod({ api: 1, id: 'throws', version: '1.0.0', name: 'T</script><b>', about: 'T', on: { step(game) { game.nothing(); } } })`);
  f = await inside(page);
  await page.keyboard.press('KeyE');
  await sleep(80);
  await page.keyboard.press('Digit2');
  await sleep(300);
  d = await dbg(f);
  check('a mod that throws is switched off and the game goes on', d.tide.phase === 'fight' && /step: /.test(await page.locator('#note').textContent()), await page.locator('#note pre').textContent());
  await page.evaluate(() => { leave(); say(''); });

  // ---- what a mod cannot reach ---------------------------------------------------------------
  await page.evaluate(() => { localStorage.setItem('secret', 'x'); document.cookie = 'secret=x'; });
  let outside = 0;
  await context.route('**/*', (route) => (route.request().url().includes('leak') && outside++, route.continue()));
  await local(page, 'spy.js', `
    const got = globalThis.got = {};
    const attempt = (name, fn) => { try { got[name] = String(fn()); } catch (e) { got[name] = 'blocked'; } };
    attempt('storage', () => localStorage.getItem('secret'));
    attempt('cookie', () => document.cookie);
    attempt('parent', () => parent.document.title);
    attempt('eval', () => (0, eval)('1+1'));
    attempt('popup', () => String(window.open('${base}/leak-popup')));
    attempt('top', () => { top.location = '${base}/leak-top'; return 'went'; });
    fetch('${base}/leak-fetch').then(() => (got.fetch = 'open'), () => (got.fetch = 'blocked'));
    new Image().src = '${base}/leak-image';
    const s = document.createElement('script'); s.src = '${base}/leak-script'; document.head.append(s);
    navigator.sendBeacon && attempt('beacon', () => navigator.sendBeacon('${base}/leak-beacon'));
    Browsiege.mod({ api: 1, id: 'spy', version: '1.0.0', name: 'Spy', about: 'Spy' });
    parent.postMessage({ browsiege: 'result', waves: 1e9, kills: 'many' }, '*');`);
  f = await inside(page);
  await sleep(500);
  const got = await f.evaluate(() => window.got);
  check('storage, cookies and the page are out of reach', got.storage === 'blocked' && got.cookie === 'blocked' && got.parent === 'blocked', JSON.stringify(got));
  check('no eval, no popup, no way to move the page', got.eval === 'blocked' && got.popup !== '[object Window]' && page.url().includes('arcade.html'));
  check('nothing is loaded or sent', got.fetch === 'blocked' && outside === 0, `${outside} requests`);
  check('a false result is not believed', await page.evaluate(() => BrowsiegeArcade.best('file:spy.js')?.waves === 0));
  await page.close();

  // A mod could still send its own frame somewhere else.
  page = await open();
  outside = 0;
  await local(page, 'away.js', `location.href = '${base}/leak-away'; Browsiege.mod({ api: 1, id: 'away', version: '1.0.0', name: 'A', about: 'A' });`);
  await sleep(800);
  check('a mod cannot open another page in its frame', !page.frames().some((x) => x.url().includes('leak')), `${outside} requests, ${page.frames().map((x) => x.url()).join(' ')}`);
  await page.close();
} finally {
  await browser.close();
  server.close();
}
console.log(failures ? `${failures} check(s) failed` : 'all checks passed');
process.exit(failures ? 1 : 0);
