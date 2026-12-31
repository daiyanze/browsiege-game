export const picks = ['fox', 'badger', 'gorilla'];
export const press = (r) => ({ mx: r() * 2 - 1, my: r() * 2 - 1, cast: r() < 0.3 ? Math.floor(r() * 4) : -1, drop: r() < 0.03 });
export const opts = { run: 10 };
export const steps = 2400;
export const same = () => { const s = __combo.sim.s; return [s.people.map((p) => p.hero), s.people.map((p) => [Math.round(p.x), Math.round(p.y)]), s.level, Math.round(s.tick / 20)]; };
export const near = (a, b) => a[0].join() === b[0].join() && a[2] === b[2] && Math.abs(a[3] - b[3]) < 3 && a[1].every((p, i) => Math.hypot(p[0] - b[1][i][0], p[1] - b[1][i][1]) < 150);
