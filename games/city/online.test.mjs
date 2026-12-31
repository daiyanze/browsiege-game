// For test/online.mjs and test/two.mjs: the popup tide on its own page, with the same waves on both. Needs `bun build.mjs --web`.
export const page = 'arcade/level-sale-wide.html';
export const size = [1100, 680];
const tide = (g, fn, a) => g.evaluate(`(${fn})(window.__browsiege.layer, ${JSON.stringify(a) ?? 'null'})`);
export const start = async (g) => {
  await g.waitForFunction(() => window.__browsiege?.layer?.phase === 'pick', null, { timeout: 60000 });
  for (const key of ['KeyE', 'Digit1']) { await g.evaluate((k) => __browsiege.input.pressed.add(k), key); await g.waitForTimeout(250); }
};
export async function play(a, b, check, page) {
  const seed = (g) => tide(g, (t) => t.seed);
  check('city: both have the same waves', (await seed(a)) === (await seed(b)));
  await page.waitForTimeout(1200);
  check('city: the keys are the game’s again', await tide(b, (t) => t.phase === 'fight' && __browsiege.input.offs.length > 3));
  // The clock of one is turned on to the end of its wave.
  await tide(b, (t) => { t.left = 0.01; });
  await b.waitForFunction(() => __browsiege.layer.phase === 'shop', null, { timeout: 15000 });
  await page.waitForTimeout(200);
}
export const same = () => [...document.querySelectorAll('#rivals span')].map((e) => e.textContent).join();
export const time = () => __browsiege.time;
/** With the other one gone, whoever is left has held out the longest. */
export async function lastly(b, check, page) {
  await b.evaluate(() => __browsiege.layer.finish(false));
  await page.waitForTimeout(500);
  check('city: the end says who held out the longest', await b.evaluate(() => /撑得最久/.test(__browsiege.hud.root.textContent + __browsiege.layer.ui.root?.textContent)));
}
