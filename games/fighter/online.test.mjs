export const picks = [['kangaroo', 'badger', 'penguin'], ['gorilla', 'fox', 'badger']];
export const press = (r) => ({ x: Math.sign(r() - 0.5), y: r() < 0.6 ? 0 : Math.sign(r() - 0.5), jump: r() < 0.1, light: r() < 0.3, heavy: r() < 0.3, trick: r() < 0.3, roll: r() < 0.1, super: r() < 0.1 });
export const steps = 1200;
export const same = () => { const s = fighter.sim.s; return [s.teams.map((t) => t.heroes), s.bodies.map((b) => [b.hero, Math.round(b.x), Math.round(b.y), Math.round(b.hp)]), Math.round(s.tick / 20)]; };
export const near = (a, b) => a[0].join() === b[0].join() && Math.abs(a[2] - b[2]) < 3 && a[1].every((p, i) => p[0] === b[1][i][0] && Math.abs(p[1] - b[1][i][1]) < 250);
export const keys = ['ArrowLeft'];
