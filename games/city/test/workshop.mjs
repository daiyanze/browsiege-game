// The AI workshop with a stand-in for the AI: what it asks, how it tries a mod out, how it hands
// mistakes back, and the page around it. Needs `node build.mjs --web`. Asks no real AI.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { createServer } from 'node:http';
import { mkdirSync, readFileSync } from 'node:fs';
import { extname, resolve } from 'node:path';

const out = resolve('dist/out');
mkdirSync(out, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = createServer((q, r) => {
  const path = q.url.split('?')[0];
  try {
    r.writeHead(200, { 'content-type': TYPES[extname(path)] || 'text/plain' }).end(readFileSync('dist/arcade' + path));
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

const mod = (rest) => `Browsiege.mod({ api: 1, id: 'test-mod', version: '1.0.0', name: '测试', about: '测试', ${rest} });`;
const foe = (rest) => `foes: { slime: { name: '史莱姆', hp: 10, speed: 50, touch: 5, bytes: 1, look: { w: 30, h: 24, bar: '#3f7be0', body: '#eef2ff' }, ${rest} } }`;
const gun = (fire) => `weapons: { gun: { name: '枪', short: '枪', about: '枪', dmg: 9, cd: 0.5, range: 300, starter: true, fire(game, shot) { ${fire} } } }`;
const answer = (code, note = '做好了。') => note + '\n```js\n' + code + '\n```';

const browser = await chromium.launch();
/** A page whose AI gives these answers, one after another. '...' never ends. */
async function open(answers, options = {}) {
  const context = await browser.newContext({ locale: 'zh-CN', viewport: { width: 1360, height: 820 }, ...options });
  const page = await context.newPage();
  page.on('pageerror', (e) => check('no page errors', false, e.message));
  await page.addInitScript((list) => {
    if (window !== window.top) return;
    window.asked = [];
    const sample = (turns, o) => new Promise((done, fail) => {
      window.asked.push(turns);
      const a = list.shift();
      o.signal.addEventListener('abort', () => fail({ code: 'cancelled', message: '' }));
      if (a?.code) return fail(a);
      if (a === '...') return void setTimeout(() => o.onText({ text: 'const a', delta: 'const a' }), 10);
      setTimeout(() => {
        o.onText({ text: a, delta: a });
        done({ text: a, truncated: false });
      }, 20);
    });
    window.claude = { use: async (n) => (n === 'sample' ? sample : null) };
  }, answers);
  await page.goto(`${base}/workshop.html#debug`);
  return page;
}
const wish = async (page, text) => {
  await page.fill('#wish', text);
  await page.click('#go');
};
const settled = (page) => page.waitForFunction(() => document.getElementById('work').hidden, null, { timeout: 30000 });

try {
  // ---- trying a mod out -----------------------------------------------------------
  let page = await open([]);
  await page.waitForFunction(() => document.querySelector('#show h2').textContent === '自动续费魔王');
  await page.screenshot({ path: `${out}/80-workshop.png` });
  check('our own texts have nothing only China knows', await page.evaluate(() => !BrowsiegeWorkshop.localWords(BrowsiegeWorkshop.sample + document.documentElement.outerHTML).length));
  const tryOut = (code) => page.evaluate((c) => BrowsiegeWorkshop.tryOut(BrowsiegeWorkshop.wrap(c)), code);
  const says = async (name, code, why) => {
    const r = await tryOut(code);
    check(`noticed: ${name}`, r.wrong.length > 0 && r.wrong.join().includes(why), r.wrong.join(' | '));
  };
  let r = await tryOut(mod(gun('game.shoot({ angle: shot.angle, dmg: shot.dmg });')));
  check('a sound mod passes', !r.wrong.length && r.things[0].kind === 'weapon', r.wrong.join());
  for (const id of ['static-coil', 'zombie-tab']) {
    r = await page.evaluate((t) => BrowsiegeWorkshop.tryOut(t), readFileSync(`games/city/mods/${id}/mod.js`, 'utf8'));
    check(`our sample ${id} passes`, !r.wrong.length, r.wrong.join());
  }
  await says('a syntax error and its line', 'const a = 1;\nconst b = ;', 'line 2');
  await says('no mod at all', 'const a = 1;', 'was not called');
  await says('an unknown key', mod('cheat: 1'), 'cheat: unknown key');
  await says('a function that throws', mod(gun('game.boom();')), 'weapons.gun.fire() throws');
  await says('a weapon that does nothing', mod(gun('')), 'did nothing');
  await says('a foe that never comes', mod(foe('')), 'never turns up');
  await says('a foe that does not exist', mod("on: { waveStart(game) { game.spawn('dragon'); } }"), 'no foe called dragon');
  await says('a number that is none', mod(foe('waves: { 1: 3 }, step(game, foe) { foe.x += foe.data.speed; }')), 'foe.x is not a number');
  await says('a mistake in a late wave', mod('on: { waveStart(game) { if (game.wave === 8) game.oops(); } }'), 'on.waveStart() throws');
  const began = Date.now();
  const beat = page.evaluate(() => new Promise((done) => {
    let n = 0;
    const i = setInterval(() => ++n === 20 && (clearInterval(i), done(true)), 50);
  }));
  const hang = says('a loop without an end', mod('on: { step() { for (;;) {} } }'), 'never stops');
  check('the page goes on during it', await Promise.race([beat, sleep(4000).then(() => false)]));
  await hang;
  check('and it is stopped', Date.now() - began < 12000);
  // The trial must not be a way out: no network, no storage of the page.
  r = await tryOut(mod(`on: { runStart() { let s = 'closed'; try { const x = new XMLHttpRequest(); x.open('GET', '${base}/mods.js', false); x.send(); s = 'open'; } catch {} throw new Error(s); } }`));
  check('the trial cannot load anything', r.wrong.join().includes('closed'), r.wrong.join());
  r = await page.evaluate(() => {
    const art = new Function(BrowsiegeWorkshop.wrap('').match(/const art[\s\S]*?\n};/)[0] + 'return art;')();
    return art({ a: '#000000' }, 2, '\n a.a\n .az \n', 'aaaa');
  });
  check('art() evens out rows and frames', JSON.stringify(r.frames) === '[["a.a.",".a.."],["....","aaaa"]]', JSON.stringify(r.frames));
  await page.context().close();

  // ---- from a wish to a run -------------------------------------------------------
  const boost = "boosts: { lucky: { name: '幸运符', about: '伤害加一份', price: 1, like: { damage: 1 } } }";
  page = await open([answer(mod('cheat: 1')), answer(mod(`${foe('waves: { 1: 6 }')}, ${boost}`), '做了一只史莱姆。'), answer(mod(foe('waves: { 1: 9 }')), '更多了。')]);
  await wish(page, '来一只史莱姆');
  await settled(page);
  check('the second try is taken', (await page.textContent('#show h2')) === '测试' && (await page.textContent('#show > p')) === '做了一只史莱姆。');
  let asked = await page.evaluate(() => window.asked);
  check('the AI reads the interface and the wish', asked[0][0].content.includes('export interface GameApi') && asked[0][0].content.includes('来一只史莱姆'), `${asked[0][0].content.length} letters`);
  check('the AI is told its mistake', asked.length === 2 && asked[1].length === 3 && asked[1][2].content.includes('cheat: unknown key'));
  await page.click('#works article:first-child .acts button:nth-child(3)');
  await wish(page, '再多几只');
  await settled(page);
  asked = await page.evaluate(() => window.asked[2][0].content);
  check('a change starts from the mod at hand', asked.includes('waves: { 1: 6 }') && asked.includes('再多几只') && (asked.match(/const art =/g) || []).length === 0);
  await page.reload();
  check('everything made is still there', (await page.locator('#works article').count()) === 3);
  await page.click('#works article:nth-child(2) .acts button:first-child');
  let f;
  for (let i = 0; i < 100 && !f; i++) {
    await sleep(50);
    f = page.frames()[1];
    if (!(await f?.evaluate(() => window.__browsiege?.debug()?.tide?.phase).catch(() => null))) f = null;
  }
  check('it can be played', !!f);
  await sleep(200);
  for (let i = 0; i < 2 && (await f.evaluate(() => window.__browsiege.debug().tide.phase)) === 'pick'; i++) {
    if (i) await page.keyboard.press('Digit1');
    else await page.keyboard.press('Digit1');
    await sleep(150);
    // Later versions ask for a hero first.
    if ((await f.evaluate(() => window.__browsiege.debug().tide.phase)) === 'pick') await page.keyboard.press('KeyE');
    await sleep(150);
  }
  r = await f.evaluate(() => {
    const g = window.__browsiege;
    cancelAnimationFrame(g.raf);
    g.audio.muted = true;
    const t = g.layer;
    t.hp = t.maxHp = 1e4;
    const kinds = new Set();
    for (let i = 0; i < 60 * 12; i++) {
      t.update(1 / 60);
      for (const f of t.foes) kinds.add(f.kind);
    }
    t.stock();
    return { phase: t.phase, kinds: [...kinds], wares: t.wares.map((w) => w.what.boost) };
  });
  check('the new foe comes in the first wave', r.phase === 'fight' && r.kinds.includes('slime'), JSON.stringify(r.kinds));
  check('the new item is in the first shop', r.wares.includes('lucky'), JSON.stringify(r.wares));
  await page.context().close();

  // ---- nothing that only one country knows --------------------------------------------
  page = await open([answer(mod(foe('waves: { 1: 6 }')).replace('史莱姆', '红包怪')), answer(mod(foe('waves: { 1: 6 }')).replace('史莱姆', '垃圾邮件'), '红包换成了垃圾邮件。')]);
  await wish(page, '满天掉红包');
  await settled(page);
  asked = await page.evaluate(() => window.asked);
  check('a thing only China knows goes back to the AI', asked.length === 2 && asked[1][2].content.includes('红包') && (await page.textContent('#show > p')).includes('垃圾邮件'));
  await page.context().close();

  // ---- when it goes wrong -----------------------------------------------------------
  page = await open(['这个不适合放进游戏。', ...Array(3).fill(answer(mod('cheat: 1'))), { code: 'rate_limited', reason: 'usage_limit' }, '...']);
  await wish(page, 'a');
  await settled(page);
  check('a no is shown', (await page.textContent('#said')).includes('不适合放进游戏'));
  await page.click('#go');
  await settled(page);
  check('it gives up after three tries', (await page.textContent('#said')).includes('三次') && (await page.evaluate(() => window.asked.length)) === 4);
  await page.click('#go');
  await settled(page);
  check('used up is said', (await page.textContent('#said')).includes('额度用完'));
  check('the wish stays', (await page.inputValue('#wish')) === 'a');
  await page.click('#go');
  await sleep(200);
  await page.screenshot({ path: `${out}/81-workshop-writing.png` });
  await page.click('#stop');
  await settled(page);
  check('it can be stopped', await page.locator('#said').isHidden());
  await page.context().close();

  // ---- a phone ----------------------------------------------------------------------
  page = await open([], { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await page.waitForFunction(() => document.querySelector('#show h2').textContent === '自动续费魔王');
  check('nothing widens a phone', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.screenshot({ path: `${out}/82-workshop-phone.png`, fullPage: true });
} finally {
  await browser.close();
  server.close();
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
