// What is brought along from the lobby into the popup tide, on its level page: with keys, with a gamepad and with a finger.
// Needs `bun build.mjs --web` first. `bun games/city/test/kit.mjs`
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { plug } from '../../../test/gamepad.mjs';

let failures = 0;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || extra === '' ? '' : `  ${extra}`}`); };
const browser = await chromium.launch(), URL = pathToFileURL(resolve('dist/arcade/level-sale.html')).href;
const has = (bag, take) => JSON.stringify({ bag, take });
await Promise.all(['keys', 'pad', 'touch'].map(async (how) => {
  const context = await browser.newContext({ locale: 'zh-CN', ...(how === 'touch' ? devices['iPhone 13'] : { viewport: { width: 900, height: 860 } }) }), page = await context.newPage(), pad = how === 'pad' ? await plug(page, 'xbox') : null;
  page.on('pageerror', (e) => check(`${how}: no errors`, false, e.message));
  await page.addInitScript((k) => { localStorage['byte-kit'] ??= k; }, has({ burger: 2, dice: 1 }, { food: 'burger', item: 'dice', charm: 'pinwheel' }));
  await page.goto(URL); await page.waitForFunction(() => window.__browsiege?.debug()?.mode === 'play' && window.__browsiege.layer);
  const kit = () => page.evaluate(() => JSON.parse(localStorage['byte-kit'])), tide = (fn, x) => page.evaluate(`(${fn})(window.__browsiege.layer, ${JSON.stringify(x)})`);
  // Straight into a run with the first weapon; how one gets there has tests of its own.
  const begin = () => tide((t) => { t.pickHero('croc'); t.openPick(); t.keys.Digit1(); });
  const plain = await tide((t) => { t.pickHero('croc'); return [t.maxHp, t.stat('speed')]; });
  await begin();
  const now = await tide((t) => [t.maxHp, t.stat('speed')]);
  check(`${how}: a burger and a pinwheel do a little`, now[0] > plain[0] && now[0] / plain[0] < 1.1 && Math.abs(now[1] - plain[1] - 0.01) < 1e-6, `${plain} ${now}`);
  check(`${how}: the burger is eaten, the dice wait`, (await kit()).bag.burger === 1 && (await kit()).bag.dice === 1);
  // The shop, without a byte.
  await tide((t) => { t.clearField(); t.bytes = 0; t.openShop(); t.ui.settled = () => true; }); await page.waitForTimeout(700);
  const more = () => tide((t) => { const r = t.ui.hot.find((h) => h.key === 'KeyR').el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  if (how === 'touch') await page.touchscreen.tap(...(await more())); else if (how === 'pad') await pad.press('north'); else await page.keyboard.press('r');
  await page.waitForTimeout(200);
  check(`${how}: dice show other offers for nothing, once`, !(await kit()).bag.dice && await tide((t) => t.bytes === 0 && !t.kit.reroll), JSON.stringify(await kit()));
  // The plaster, in the next run.
  await page.evaluate((k) => { localStorage['byte-kit'] = k; }, has({ plaster: 1 }, { item: 'plaster' }));
  await begin();
  const hp = await tide((t) => { t.graceT = 0; t.hp = Math.ceil(t.maxHp * 0.2) + 1; const was = t.hp; t.rng.next = () => 0.99; t.hurt(3); return [was, t.hp, t.maxHp]; });
  check(`${how}: a plaster goes on by itself and is used up`, hp[1] > hp[0] && !(await kit()).bag.plaster, `${hp}`);
  await tide((t) => { t.finish(false); });
  check(`${how}: the round is marked`, await page.evaluate(() => JSON.parse(localStorage.scores).rounds.at(-1).k === true));
  await begin(); await tide((t) => { t.noted = 0; t.finish(false); });
  check(`${how}: one without anything is not`, await page.evaluate(() => JSON.parse(localStorage.scores).rounds.at(-1).k === undefined));
  await context.close();
}));
await browser.close();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
