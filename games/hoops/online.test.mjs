// For test/online.mjs: what somebody at the keys might do, and who they might pick.
export const picks = [{ hero: 'badger', skills: ['spin', 'page'] }, { hero: 'croc', skills: ['pin'] }, { hero: 'fox', skills: ['link', 'tab', 'chain'] }];
export const press = (r) => ({ x: r() * 2 - 1, y: r() * 2 - 1, shoot: r() < 0.3, pass: r() < 0.2, move: r() < 0.2, guard: r() < 0.2 });
export const same = () => { const s = hoops.sim.s; return [s.score, s.players.map((p) => p.hero), s.players.map((p) => [Math.round(p.x), Math.round(p.y)]), Math.round(s.left / 20)]; };
export const near = (a, b) => a[2].every((p, i) => Math.hypot(p[0] - b[2][i][0], p[1] - b[2][i][1]) < 3) && a[1].join() === b[1].join() && Math.abs(a[3] - b[3]) < 3;
/** People in a team, for the rules. */
export const sides = 3;
