export const picks = [{ kind: 'ca', hero: 'badger', paint: 'badger' }, { kind: 'cv', hero: 'squirrel', paint: 'plain' }, { kind: 'dd', hero: 'fox', paint: 'plain' }];
export const opts = { mode: 'duel', size: 5, chart: 'strip', level: 1, versus: true };
export const press = (r, i) => ({ bell: 1 + Math.floor(r() * 4), helm: r() * 2 - 1, aim: { x: r() * 400 - 200, z: r() * 400 - 200, y: 0 }, fire: r() < 0.5 ? 2 : 0, ammo: 'he', torp: r() < 0.1 ? { yaw: r() * 6 - 3, wide: r() < 0.5 } : null, control: r() < 0.02, use: [r() < 0.02, r() < 0.02], fly: i === 1 ? { launch: r() < 0.1 ? 'rocket' : null, turn: r() * 2 - 1, push: 0, strike: r() < 0.05, home: false } : null });
export const steps = 2400;
export const start = async (g) => { await g.waitForFunction(() => window.ready, null, { timeout: 60000 }); await g.evaluate(() => document.querySelector('#start').click()); };
export const same = () => { const s = blockade.sim; return [s.ships.map((p) => p.kind + p.hero), s.ships.map((p) => [Math.round(p.x), Math.round(p.z)]), Math.round(s.tick / 15)]; };
export const near = (a, b) => a[0].join() === b[0].join() && Math.abs(a[2] - b[2]) < 4 && a[1].every((p, i) => Math.hypot(p[0] - b[1][i][0], p[1] - b[1][i][1]) < 25);
/** People in a team, for the rules. */
export const sides = 5;
