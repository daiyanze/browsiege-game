export const picks = ['badger', 'fox', 'badger'];
export const opts = { racers: 6, floors: 10, level: 1 };
export const press = (r) => ({ x: Math.sign(r() - 0.5), y: r() < 0.6 ? 1 : 0, jump: r() < 0.3 });
export const same = () => { const { s, tower } = climb.sim; return [tower.seed, s.racers.map((r) => r.hero), s.racers.map((r) => [Math.round(r.x), Math.round(r.y)]), Math.round((s.tick - s.count) / 20)]; };
export const near = (a, b) => a[0] === b[0] && a[1].join() === b[1].join() && Math.abs(a[3] - b[3]) < 3 && a[2].filter((p, i) => Math.hypot(p[0] - b[2][i][0], p[1] - b[2][i][1]) < 90).length > a[2].length * 0.8;
/** The ten seconds are there in the hall too, on the real page: up first, and the others still have their time. */
export const lastly = async (g, check) => {
  await g.evaluate(() => { const { sim, me } = climb; Object.assign(sim.s.racers[me], { y: sim.tower.y(sim.set.floors) - 1, on: -1, vy: 0 }); });
  await g.waitForFunction(() => climb.sim.s.left > 0 && climb.sim.s.left / 60 < 8.5, null, { timeout: 8000 }).catch(() => {});
  const [mode, left, text] = await g.evaluate(() => [climb.mode, climb.sim.s.left / 60, document.querySelector('#news').textContent]);
  check('climb: up first, and the ten seconds are counted down', mode === 'play' && left > 4 && left < 9 && /\d/.test(text), `${mode} ${left.toFixed(1)} ${text}`);
  await g.waitForFunction(() => climb.mode === 'done', null, { timeout: 15000 }).then(() => check('climb: then it ends by itself', true), () => check('climb: then it ends by itself', false));
};
