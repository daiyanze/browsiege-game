// For test/online.mjs: what somebody at the keys might do, and who they might pick.
export const picks = ['badger', 'fox', 'gorilla'];
export const press = (r) => ({ x: r() < 0.7 ? 1 : -1, y: Math.floor(r() * 3) - 1, hit: r() < 0.5, jump: r() < 0.2, trick: r() < 0.2, item: r() < 0.05, swap: r() < 0.05, over: r() < 0.05 });
export const steps = 1500;
export const same = () => { const { s } = closeall.sim, h = s.bodies.filter((b) => b.team === 0); return [s.at, h.map((b) => [Math.round(b.x), Math.round(b.y)]), h.map((b) => b.kind), Math.round(s.tick / 20)]; };
export const near = (a, b) => a[0] === b[0] && a[2].join() === b[2].join() && a[1].every((p, i) => Math.hypot(p[0] - b[1][i][0], p[1] - b[1][i][1]) < 160) && Math.abs(a[3] - b[3]) < 4;
