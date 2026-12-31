export const picks = [{ hero: 'badger', purse: 500 }, { hero: 'fox', purse: 0 }, { hero: 'badger', purse: 90 }];
export const steps = 1500;
export const press = (r) => ({ mx: r() * 2 - 1, my: -r(), aim: r() * 6 - 3, fire: r() < 0.5, use: r() < 0.1, reload: r() < 0.05, jump: r() < 0.1, buy: r() < 0.1 ? 'wall' : null, ready: true });
export const start = async (g) => { await g.waitForSelector('#start:visible', { timeout: 60000 }); await g.evaluate(() => {
  document.querySelector('#start').click();
  // Each chooses another map: the one of whoever leads counts.
  document.querySelector('#map').click();
  document.querySelector(`#plans button:nth-child(${parent.lobbyTable.me ? 4 : 2})`).click();
  document.querySelector(`#levels button:nth-child(${parent.lobbyTable.me ? 1 : 3})`).click();
  document.querySelector('#chosen').click();
  document.querySelector('#leave').click();
}); };
export const play = async (a, b, check, page) => {
  const maps = await Promise.all([a, b].map((g) => g.evaluate(() => __escape.sim.s.map)));
  check('escape: both are on the map the first one chose', maps.join() === 'tabs,tabs', maps.join());
  const levels = await Promise.all([a, b].map((g) => g.evaluate(() => __escape.sim.s.level)));
  check('escape: and on the level the first one chose', levels.join() === '2,2', levels.join());
  for (const g of [a, b]) await g.evaluate(() => document.querySelector('#ready').click());
  await b.waitForFunction(() => !__escape.sim.s.prep, null, { timeout: 5000 }).catch(() => {});
  check('escape: the door opens once both are ready', await b.evaluate(() => !__escape.sim.s.prep && __escape.sim.s.fuse > 8));
  const was = await a.evaluate(() => __escape.sim.s.people[1].y);
  await b.evaluate(() => dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', bubbles: true })));
  await page.waitForTimeout(2500);
  await b.evaluate(() => dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', bubbles: true })));
  const is = await a.evaluate(() => __escape.sim.s.people[1].y);
  check('escape: the friend walks on both', is < was - 100, `${was} ${is}`);
};
export const same = () => { const s = __escape.sim.s; return [s.stage, s.phase, s.people.map((p) => p.hero), s.people.map((p) => [Math.round(p.x), Math.round(p.y)]), Math.round(s.tick / 20)]; };
export const near = (a, b) => a[2].join() === b[2].join() && Math.abs(a[4] - b[4]) < 3 && a[3].filter((p, i) => Math.hypot(p[0] - b[3][i][0], p[1] - b[3][i][1]) < 60).length > 10;
