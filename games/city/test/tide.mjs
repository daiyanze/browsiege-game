// Popup tide: enters the mode from the menu, plays a run with real key presses, and checks
// that the shop works, the page and the city come back unharmed, and frames stay cheap.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const out = resolve('dist/out');
mkdirSync(out, { recursive: true });
const game = readFileSync('dist/extension-test/game.js', 'utf8');
const browser = await chromium.launch();
let failures = 0;
const check = (name, ok, extra = '') => {
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const page = await browser.newPage({ locale: 'zh-CN', viewport: { width: 1360, height: 820 } });
page.on('pageerror', (e) => check('no page errors', false, e.message));
page.on('console', (m) => m.type() === 'error' && check('no console errors', false, m.text()));
const shot = (n) => page.screenshot({ path: `${out}/${n}.png`, caret: 'initial' });
const dbg = () => page.evaluate(() => window.__browsiege.debug());
const looks = () => page.evaluate(() => [...document.body.querySelectorAll('*')].map((e) => getComputedStyle(e).visibility[0]).join(''));

try {
  await page.goto(pathToFileURL(resolve('games/city/test/fixtures/article.html')).href);
  const raw = await page.evaluate(() => document.body.outerHTML);
  await page.addScriptTag({ content: game });
  await page.waitForFunction(() => window.__browsiege?.debug()?.mode === 'play');
  await page.keyboard.press('KeyE');
  await sleep(400);
  await page.keyboard.press('KeyT');
  await sleep(100);
  await page.keyboard.press('KeyE');
  await sleep(200);
  const city = await dbg();
  const look0 = await looks();

  await page.keyboard.press('Escape');
  await sleep(100);
  await page.keyboard.press('KeyB');
  await sleep(300);
  let d = await dbg();
  check('the menu opens the mode', d.tide?.phase === 'pick');
  check('the city is put aside', d.npcs === 0 && d.cars === 0);
  await shot('40-pick');

  await page.keyboard.press('KeyE');
  await sleep(100);
  check('first a hero, then a weapon', (await dbg()).tide.phase === 'pick');
  // A card can be clicked as well as picked by number.
  await page.mouse.click(680, 400);
  await sleep(200);
  d = await dbg();
  check('clicking a card starts the run', d.tide.phase === 'fight' && d.tide.arms[0] === 'pistol1', JSON.stringify(d.tide.arms));
  const scroll = await page.evaluate(() => scrollY);
  const x0 = d.player.x;
  await page.keyboard.down('KeyD');
  await sleep(500);
  await page.keyboard.up('KeyD');
  d = await dbg();
  check('the player walks', d.player.x - x0 > 50, `dx=${(d.player.x - x0).toFixed(0)}`);
  await page.mouse.wheel(0, 900);
  // Circle around for a while; the weapon has to do its work alone.
  for (let i = 0; i < 6; i++) {
    for (const k of ['KeyS', 'KeyA', 'KeyW', 'KeyD']) {
      await page.keyboard.down(k);
      await sleep(330);
      await page.keyboard.up(k);
    }
    if (i === 4) await shot('41-wave1');
  }
  d = await dbg();
  check('weapons fire on their own', d.tide.kills > 0, `kills=${d.tide.kills}`);
  check('the screen stays locked', (await page.evaluate(() => scrollY)) === scroll);

  await page.keyboard.press('Escape');
  await sleep(100);
  const a = await dbg();
  await sleep(500);
  d = await dbg();
  check('pause stops the clock', d.dialog === '弹窗潮' && a.tide.left === d.tide.left);
  await page.keyboard.press('KeyO'); await sleep(200); const on = (await dbg()).dialog;
  await page.keyboard.press('KeyE'); await sleep(100); await page.keyboard.press('KeyI'); await sleep(200);
  await page.keyboard.press('KeyO'); await sleep(200); const then = (await dbg()).dialog, lead = await page.evaluate(() => window.__browsiege.dialogState.spec.lines[0]);
  check('O opens the page with the keys from the pause, and leads back', on === '操作' && then === '弹窗潮', `${on} ${then}`);
  check('the pause names the new key', lead.startsWith('I A S D'), lead);
  await page.keyboard.press('KeyE'); await sleep(100);
  const y0 = (await dbg()).player.y; await page.keyboard.down('KeyI'); await sleep(300); await page.keyboard.up('KeyI');
  check('which walks', (await dbg()).player.y < y0 - 20);
  await page.keyboard.press('KeyO'); await sleep(200); const open = (await dbg()).dialog;
  await page.keyboard.press('ArrowUp'); await sleep(60); await page.keyboard.press('KeyE'); await sleep(60); await page.keyboard.press('KeyO'); await sleep(200);
  check('in the middle of a wave too', open === '操作' && (await dbg()).dialog === null && (await page.evaluate(() => window.__browsiege.binds.keys.up)) === 'KeyW');
  await page.keyboard.press('Escape'); await sleep(100);
  await page.setViewportSize({ width: 1200, height: 760 });
  await page.keyboard.press('KeyE');
  await sleep(200);
  await page.setViewportSize({ width: 1360, height: 820 });
  await sleep(200);
  d = await dbg();
  check('changing the window size pauses and refits', d.dialog === '弹窗潮' && d.tide.area.h === 820);
  await page.keyboard.press('KeyE');

  // Skip to the end of the wave.
  await page.evaluate(() => { const t = window.__browsiege.layer; t.hp = 100; t.left = 0.05; });
  await sleep(1700);
  d = await dbg();
  check('the shop opens after the wave', d.tide.phase === 'shop' && d.tide.wares.length === 4 && d.tide.wares.some((w) => w.weapon), JSON.stringify(d.tide.wares));
  await page.evaluate(() => { const t = window.__browsiege.layer; t.bytes = 200; t.drawShop(); });
  await page.keyboard.press('KeyL');
  await sleep(80);
  await shot('42-shop');
  const i = d.tide.wares.findIndex((w) => w.weapon);
  await page.keyboard.press('Digit' + (i + 1));
  await sleep(100);
  const e = await dbg();
  check('buying takes bytes and gives the weapon', e.tide.bytes === 200 - d.tide.wares[i].price && e.tide.arms.join() !== d.tide.arms.join(), `${e.tide.arms} ${e.tide.bytes}`);
  await page.keyboard.press('Digit' + (i + 1));
  await sleep(100);
  check('a card sells only once', (await dbg()).tide.bytes === e.tide.bytes);
  await page.keyboard.press('KeyE');
  await sleep(200);
  d = await dbg();
  check('the next wave starts', d.tide.phase === 'fight' && d.tide.wave === 2);
  await page.evaluate(() => { const t = window.__browsiege.layer; t.left = 0.05; });
  await sleep(1700);
  d = await dbg();
  check('a locked shop keeps its goods', JSON.stringify(d.tide.wares.map((w) => w.weapon || w.boost)) === JSON.stringify(e.tide.wares.map((w) => w.weapon || w.boost)));
  await page.keyboard.press('KeyE');

  // Wave 3 with everything on screen at once, then the cost of a frame in a full arena.
  await page.evaluate(() => {
    const g = window.__browsiege;
    const t = g.layer;
    t.arms = [{ id: 'pistol', level: 2, cd: 0 }, { id: 'hammer', level: 2, cd: 0 }, { id: 'shield', level: 3, cd: 0 }];
    t.left = 30;
    t.hp = t.maxHp = 1e5;
  });
  await sleep(9000);
  await shot('43-wave3');
  await page.evaluate(() => {
    const t = window.__browsiege.layer;
    for (let i = 0; i < 60; i++) t.addFoe(i % 6 ? 'popup' : 'note', 100 + (i % 12) * 95, scrollY + 100 + Math.floor(i / 12) * 130).hp = 1e6;
  });
  await sleep(3000);
  d = await dbg();
  check('60 foes cost less than 5 ms a frame', d.tide.foes >= 60 && d.workMs < 5, `foes=${d.tide.foes} ${d.workMs.toFixed(2)} ms, ${d.fps.toFixed(0)} fps`);
  await shot('44-crowd');

  // Cover, ads and buttons can be broken, and dying ends the run.
  const broken = await page.evaluate(() => {
    const g = window.__browsiege;
    const t = g.layer;
    const list = g.world.blocks.filter((b) => b.alive && b.solid && !b.flat && t.onScreen(b)).slice(0, 4);
    for (const b of list) t.damageBlock(b, 1e4, 0, 1, true);
    t.hp = 1;
    t.graceT = 0;
    t.hurt(5);
    return list.length;
  });
  await sleep(2200);
  d = await dbg();
  check('dying ends the run', d.tide.phase === 'end' && broken > 0);
  check('blocks were broken on the page', (await looks()) !== look0, `blocks=${broken}`);
  await shot('45-end');
  const money = d.money;
  await page.keyboard.press('KeyR');
  await sleep(300);
  d = await dbg();
  check('another run starts fresh', d.tide.phase === 'pick' && d.tide.bytes === 0 && (await looks()) === look0);
  await page.keyboard.press('KeyE');
  await sleep(100);
  await page.keyboard.press('Digit1');
  await sleep(600);
  await page.evaluate(() => window.__browsiege.layer.damageBlock(window.__browsiege.world.blocks.find((b) => b.kind === 'building' && b.alive), 1e4, 0, 1, true));
  // Leaves while the picture is still collapsing.
  await sleep(100);
  await page.keyboard.press('Escape');
  await sleep(60);
  await page.keyboard.press('KeyB');
  await sleep(700);
  d = await dbg();
  // The city itself may park one more car or send a walker in the meantime.
  check('the city comes back as it was', !d.tide && Math.abs(d.npcs - city.npcs) <= 2 && d.cars - city.cars >= 0 && d.cars - city.cars <= 1 && d.player.hp === city.player.hp && d.ammo === city.ammo && d.destroyed === city.destroyed && d.heat === city.heat && d.objective === city.objective, ['npcs', 'cars', 'ammo', 'destroyed', 'heat', 'objective'].map((k) => `${k} ${city[k]}/${d[k]}`).join(' ') + ` hp ${city.player.hp}/${d.player.hp}`);
  check('the reward reaches the city', money >= city.money && d.money === money, `${city.money} -> ${d.money}`);
  check('the page is whole again', (await looks()) === look0 && d.words === city.words);
  await shot('46-city');

  // Quit straight out of a fight.
  await page.keyboard.press('Escape');
  await sleep(80);
  await page.keyboard.press('KeyB');
  await sleep(100);
  await page.keyboard.press('KeyE');
  await sleep(100);
  await page.keyboard.press('Digit1');
  await sleep(1500);
  await page.keyboard.press('Escape');
  await sleep(80);
  await page.keyboard.press('KeyX');
  await sleep(500);
  const end = await page.evaluate(() => ({ nodes: document.querySelectorAll('[data-browsiege]').length, html: document.body.outerHTML }));
  check('quitting restores the page exactly', end.nodes === 0 && end.html === raw);
} finally {
  await browser.close();
}
console.log(failures ? `${failures} check(s) failed` : 'all checks passed');
process.exit(failures ? 1 : 0);
