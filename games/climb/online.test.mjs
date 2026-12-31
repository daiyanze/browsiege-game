export const picks = ['badger', 'fox', 'badger'];
export const opts = { racers: 6, floors: 10, level: 1 };
export const press = (r) => ({ x: Math.sign(r() - 0.5), y: r() < 0.6 ? 1 : 0, jump: r() < 0.3 });
export const same = () => { const { s, tower } = climb.sim; return [tower.seed, s.racers.map((r) => r.hero), s.racers.map((r) => [Math.round(r.x), Math.round(r.y)]), Math.round((s.tick - s.count) / 20)]; };
export const near = (a, b) => a[0] === b[0] && a[1].join() === b[1].join() && Math.abs(a[3] - b[3]) < 3 && a[2].filter((p, i) => Math.hypot(p[0] - b[2][i][0], p[1] - b[2][i][1]) < 90).length > a[2].length * 0.8;
