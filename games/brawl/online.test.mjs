// For test/online.mjs and test/two.mjs: what somebody at the keys might do, who they might pick, and what both have to see.
export const picks = ['badger', 'shark', 'frog'];
export const press = (r) => ({ x: Math.sign(r() - 0.5), y: r() < 0.7 ? 0 : Math.sign(r() - 0.5), jump: r() < 0.3, hit: r() < 0.3, trick: r() < 0.2, guard: r() < 0.1 });
export const same = () => { const s = brawl.sim.s; return [s.lives, s.fighters.map((f) => f.hero), s.fighters.map((f) => [Math.round(f.x), Math.round(f.y)]), Math.round(s.left / 20)]; };
export const near = (a, b) => a[1].join() === b[1].join() && Math.abs(a[3] - b[3]) < 3 && a[2].filter((p, i) => Math.hypot(p[0] - b[2][i][0], p[1] - b[2][i][1]) < 300).length > 8;
/** People in a team, for the rules. */
export const sides = 6;
