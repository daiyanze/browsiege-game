export const picks = ['badger', 'squirrel', 'fox'];
export const opts = { level: 1, versus: true };
export const press = (r, i) => { const a = r() * 7; return { mx: Math.cos(a) * 0.9 + (i % 2 ? -0.5 : 0.5), my: Math.sin(a) * 0.5, ax: 0, ay: 0, hit: r() < 0.6, cast: r() < 0.3 ? Math.floor(r() * 3) : -1, home: r() < 0.03, order: r() < 0.1 ? ['buy:double', 'perk:0', 'say:come'][Math.floor(r() * 3)] : '' }; };
export const steps = 2400;
export const start = async (g) => { await g.waitForFunction(() => window.plug && document.querySelector('#again')); await g.evaluate(() => { document.querySelector('#start').click(); document.querySelector('#leave').click(); }); };
export const same = () => { const s = plug.sim.s; return [s.players.map((p) => p.who), plug.sim.heroes.map((u) => [Math.round(u.x), Math.round(u.y)]), Math.round(s.tick / 15)]; };
export const near = (a, b) => a[0].join() === b[0].join() && Math.abs(a[2] - b[2]) < 3 && a[1].every((p, i) => Math.hypot(p[0] - b[1][i][0], p[1] - b[1][i][1]) < 160);
/** People in a team, for the rules. */
export const sides = 5;
