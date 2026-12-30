// What each skill is worth: one person uses it whenever it is ready, for a minute, against the
// boss alone and against a crowd of twelve. Damage a second, at level 1. Healers show in health.
// bun games/combo/tools/skills.mjs
import { build } from 'esbuild';
const b = await build({ stdin: { contents: "export * from './games/combo/src/sim'; export * from './games/combo/src/data';", resolveDir: '.' }, bundle: true, format: 'esm', write: false });
const { Sim, COMBOS, HEROES } = await import('data:text/javascript;base64,' + Buffer.from(b.outputFiles[0].contents).toString('base64'));
const rows = COMBOS.map((id) => {
  const hero = HEROES.find((h) => !id.includes(h.key))?.id;
  const at = (crowd) => {
    const sim = new Sim(3, [0, 1, 2, 3], { 0: hero }, 1);
    const s = sim.s;
    s.caps = [];
    s.phase = 'wave'; s.queue = ['popup']; s.gap = 1e9;
    s.people.forEach((p, i) => { p.x = 480 + i * 45; p.y = 480; p.cool = 1e9; });
    if (crowd) for (let i = 0; i < 12; i++) sim.addFoe('popup', 400 + (i % 6) * 60, 330 + (i > 5 ? 60 : 0));
    else sim.addFoe('banner', 550, 380);
    const home = s.foes.map((f) => ({ x: f.x, y: f.y }));
    for (const f of s.foes) { f.hp = f.max = 1e7; f.act = 1e9; if (!crowd) f.r = 62; }
    const p = s.people[0];
    p.skills = [{ id, level: 1, cd: 0 }];
    for (let t = 0; t < 3600; t++) {
      for (const o of s.people) o.hp = Math.min(o.hp, 50);
      s.foes.forEach((f, i) => { f.x = home[i].x; f.y = home[i].y; f.freeze = 0; });
      p.x = 480; p.y = 480;
      sim.step({ 0: { mx: 0, my: 0, cast: 0, drop: false } });
    }
    return [p.dealt / 60, p.healed / 60];
  };
  const [one, many] = [at(false), at(true)];
  return { id, boss: Math.round(one[0]), crowd: Math.round(many[0]), heal: +many[1].toFixed(1) };
});
console.table(rows);
