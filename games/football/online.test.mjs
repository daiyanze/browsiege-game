// For test/online.mjs: what somebody at the keys might do, and how they might line up.
export const picks = ['4-3-3', '4-4-2', '3-5-2'];
export const press = (r) => ({ x: r() * 2 - 1, y: r() * 2 - 1, sprint: r() < 0.5, pass: r() < 0.3, through: r() < 0.1, lob: r() < 0.1, shoot: r() < 0.2, swap: r() < 0.1, mind: r() < 0.05 ? 2 : -1 });
export const opts = { versus: true };
export const steps = 1500;
export const same = () => { const { s } = football.sim; return [s.score, s.players.map((p) => [Math.round(p.x), Math.round(p.y)]), Math.round(s.t / 20)]; };
export const near = (a, b) => a[1].every((p, i) => Math.hypot(p[0] - b[1][i][0], p[1] - b[1][i][1]) < 5) && Math.abs(a[2] - b[2]) < 4;
/** Which team each of the seats is in. */
export const sides = (seats, sim) => seats.map((s) => sim.s.people[s].team);
