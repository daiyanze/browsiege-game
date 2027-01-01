export const picks = [{ hero: 'badger', skill: 'mute' }, { hero: 'fox', skill: 'step' }, { hero: 'badger', skill: '' }];
export const press = (r) => ({ x: Math.sign(r() - 0.5), y: r() < 0.5 ? 0 : Math.sign(r() - 0.5), drop: r() < 0.3, use: r() < 0.2 });
export const same = () => { const s = bubbles.sim.s; return [s.round, s.map, s.people.map((p) => [p.hero, p.team, p.skill]), s.people.map((p) => [p.x, p.y]), Math.round(s.clock / 20)]; };
export const near = (a, b) => JSON.stringify(a.slice(0, 3)) === JSON.stringify(b.slice(0, 3)) && Math.abs(a[4] - b[4]) < 3 && a[3].filter((p, i) => Math.hypot(p[0] - b[3][i][0], p[1] - b[3][i][1]) < 1).length > a[3].length - 2;
/** People in a team, for the rules. */
export const sides = 4;
