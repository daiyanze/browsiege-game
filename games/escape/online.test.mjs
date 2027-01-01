export const picks = [{ hero: 'badger', purse: 500 }, { hero: 'fox', purse: 0 }, { hero: 'badger', purse: 90 }];
export const steps = 1500;
export const press = (r) => ({ mx: r() * 2 - 1, my: -r(), aim: r() * 6 - 3, fire: r() < 0.5, use: r() < 0.1, reload: r() < 0.05, jump: r() < 0.1, buy: r() < 0.1 ? 'wall' : null, ready: true });
export const start = async (g) => { await g.waitForSelector('#start:visible', { timeout: 60000 }); await g.evaluate(() => {
  // Both have something along from the lobby. They share a browser here, so the same.
  localStorage['byte-kit'] = JSON.stringify({ bag: { granola: 4, battery: 4 }, take: { food: 'granola', item: 'battery', charm: 'pinwheel' } });
  document.querySelector('#start').click();
  // Each chooses another map: the one of whoever leads counts.
  document.querySelector('#map').click();
  document.querySelector(`#plans button:nth-child(${__party.table.me ? 4 : 2})`).click();
  document.querySelector(`#levels button:nth-child(${__party.table.me ? 1 : 3})`).click();
  document.querySelector('#chosen').click();
  document.querySelector('#leave').click();
}); };
export const play = async (a, b, check, page, mod = '') => {
  const maps = await Promise.all([a, b].map((g) => g.evaluate(() => __escape.sim.s.map)));
  check('escape: both are on the map the first one chose', maps.join() === 'tabs,tabs', maps.join());
  const levels = await Promise.all([a, b].map((g) => g.evaluate(() => __escape.sim.s.level)));
  check('escape: and on the level the first one chose', levels.join() === '2,2', levels.join());
  const kits = await Promise.all([a, b].map((g) => g.evaluate(() => JSON.stringify(__escape.sim.s.people.map((p) => p.boosts ?? 0)))));
  // With a mod none of it counts, and nothing is eaten.
  if (mod) check('escape: what is brought along does not count, and stays', JSON.parse(kits[0]).every((k) => !k) && await a.evaluate(() => JSON.parse(localStorage['byte-kit']).bag.granola) === 4, kits[0]);
  else {
    check('escape: what both bring along counts on both, and for nobody else', kits[0] === kits[1] && JSON.parse(kits[0]).filter(Boolean).length === 2 && JSON.parse(kits[0])[1].damage > 0, kits[0]);
    check('escape: everybody is told who has something', await a.evaluate(() => document.querySelector('#feed').children.length === 1), await a.evaluate(() => document.querySelector('#feed').innerText));
    check('escape: each has eaten their own', await a.evaluate(() => JSON.parse(localStorage['byte-kit']).bag.granola) === 2);
  }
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
