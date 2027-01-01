// For test/online.mjs: what somebody at the keys might do, and who they might pick.
export const picks = ['badger', 'kangaroo', 'fox'];
export const press = (r) => ({ x: r() < 0.7 ? 1 : -1, y: Math.floor(r() * 3) - 1, fire: r() < 0.7, jump: r() < 0.4, bomb: r() < 0.1, enter: r() < 0.05, hold: r() < 0.05 });
export const steps = 1500;
export const same = () => { const { s, all } = run.sim; return [s.score, all.map((p) => [Math.round(p.x), Math.round(p.y)]), Math.round(s.cam), Math.round(s.tick / 20)]; };
export const near = (a, b) => a[1].every((p, i) => Math.hypot(p[0] - b[1][i][0], p[1] - b[1][i][1]) < 160) && Math.abs(a[2] - b[2]) < 160;
