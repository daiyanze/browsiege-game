const GUNS = ['pistol', 'errorNade', 'armor'];
export const picks = [0, 3, 7];
export const opts = { level: 'normal', side: 'raid', length: 'short', map: 'beach', size: 5, versus: true };
export const press = (r) => ({ mx: r() * 2 - 1, mz: r() * 2 - 1, yaw: r() * 6 - 3, pitch: r() * 0.6 - 0.3, fire: r() < 0.4, jump: r() < 0.2, duck: r() < 0.2, use: r() < 0.2, zoom: r() < 0.2, above: r() < 0.5, slot: r() < 0.2 ? 1 + Math.floor(r() * 4) : undefined, buy: r() < 0.2 ? GUNS[Math.floor(r() * 3)] : undefined });
export const steps = 1800;
export const start = async (g) => { await g.waitForFunction(() => document.querySelector('#cast button') && window.unpack?.view); await g.evaluate(() => { document.querySelector('#set-view [data-value=above]').click(); document.querySelector('#start').click(); }); };
export const same = () => { const s = unpack.sim.s; return [s.people.map((p) => p.hero), s.people.map((p) => [Math.round(p.x * 10), Math.round(p.z * 10)]), s.round, s.phase, Math.round(s.t * 2)]; };
export const near = (a, b) => a[0].join() === b[0].join() && a[2] === b[2] && a[3] === b[3] && Math.abs(a[4] - b[4]) < 2 && a[1].every((p, i) => Math.hypot(p[0] - b[1][i][0], p[1] - b[1][i][1]) < 15);
/** People in a team, for the rules. */
export const sides = 5;
