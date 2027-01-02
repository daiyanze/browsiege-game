// The basketball: bun games/hoops/test.mjs [rules|keys|touch|words]
// The rules run without a browser. The others need dist/hoops: bun build.mjs --hoops
import { build } from 'esbuild';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';

const only = process.argv[2];
let bad = 0;
const check = (name, ok, more = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${more !== '' ? ` (${more})` : ''}`); };

/** Somebody without the ball stands close to the player, and the ball is far away. */
const far = (p) => p.evaluate(() => { const s = hoops.sim.s, m = s.players[hoops.me]; s.players.forEach((q, i) => { if (q !== m) Object.assign(q, { x: i % 2 ? 6.5 : -6.5, y: 9.5, act: { ...q.act, do: 'free' } }); }); Object.assign(m, { x: 0, y: 4 }); Object.assign(s.players[s.size + 1], { x: 0.3, y: 5 }); });

/** A miss comes down right over the player. */
const missed = (p) => p.evaluate(() => { const s = hoops.sim.s, m = s.players[hoops.me]; s.phase = 'live'; s.side = 0; s.clear = true; s.players.forEach((q, i) => { if (q !== m) Object.assign(q, { x: i % 2 ? 7 : -7, y: 10, z: 0, act: { ...q.act, do: 'free' } }); }); Object.assign(m, { x: 0, y: 2.3, z: 0, vx: 0, vy: 0, numb: 0, act: { ...m.act, do: 'free', t: 0 } }); Object.assign(s.ball, { held: -1, x: 0, y: 2.3, z: 5.6, vx: 0, vy: 0, vz: 0 }); Object.assign(s.fly, { kind: 'shot', by: m.id, touched: true, good: false, how: 'jump', bank: null }); globalThis.tipped = false; clearInterval(globalThis.watch); globalThis.watch = setInterval(() => { globalThis.tipped ||= m.act.do === 'leap' && m.act.kind === 'tip'; }, 5); });
const tipped = (p) => p.waitForFunction(() => globalThis.tipped, null, { timeout: 2500 }).then(() => true, () => false);

/** Close to the hoop with the ball, where every shot on the run is a dunk. */
const flier = (p) => p.evaluate(() => { const g = hoops.sim, s = g.s, m = s.players[hoops.me]; g.slams = () => true; s.phase = 'live'; s.side = 0; s.clear = true; s.still = 0; s.clock = 900; s.players.forEach((q, i) => { if (q !== m) Object.assign(q, { x: i % 2 ? 7 : -7, y: 10, z: 0, act: { ...q.act, do: 'free' } }); }); Object.assign(m, { x: 0, y: 3.2, z: 0, vx: 0, vy: 0, skills: ['full'], dribble: 1, act: { ...m.act, do: 'free', t: 0, done: false } }); s.ball.held = m.id; globalThis.turned = ''; clearInterval(globalThis.watch); globalThis.watch = setInterval(() => { const k = m.act.do === 'rush' ? m.act.kind : ''; if (k && !globalThis.turned.endsWith(k)) globalThis.turned += ' ' + k; }, 5); });
const turned = (p) => p.waitForFunction(() => globalThis.turned === ' dunk switch', null, { timeout: 2500 }).then(() => true, () => false);

async function rules() {
  const out = await build({ stdin: { contents: "export * from './games/hoops/src/sim'; export * from './games/hoops/src/data'; export * from './games/hoops/src/skills'; export * from './games/hoops/src/cups'; export { Rng } from './shared/engine'; export { Show, SHOWS } from './games/hoops/src/show'; export { PX, animate, posed, tall, armsOf } from './games/hoops/src/body'; export { LEVEL, spun, backspin } from './games/hoops/src/solid';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
  const { COURTS, RING, Show, SHOWS, posed, GRIP, DUNKER, PX, animate, Sim, lineup, Rng, HEROES, HERO_OF, idle, CLOCK, DRILLS, GATHER, HZ, ODDS, BONUS, FINISH, HANDLE, MOVE, SLAMS, TIMING, raised, statsOf, TRICKS, ROLES, SIZES, SKILLS, MOST, COUNT, CUPS, OVERTIME, RIM, BANK, BOARD, SWAT, TALL, reachOf, tall, armsOf, LEVEL, spun, backspin, allowed, beyond, enter, foeOf, report, resumed, slotOf, squad, toGo } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'));
  const still = () => Object.fromEntries([0, 1, 2, 3, 4, 5].map((i) => [i, idle()]));
  /** Blue has the ball behind the arc, the others stand far away and do nothing. */
  const alone = (hero, seed = 7) => {
    const sim = new Sim(seed, lineup(hero, new Rng(seed)));
    sim.s.phase = 'live'; sim.s.wait = 0; sim.s.side = 0; sim.s.clear = true; sim.s.clock = CLOCK.half;
    const me = sim.s.players.findIndex((p) => p.hero === hero);
    sim.s.players.forEach((p, i) => Object.assign(p, { x: i < 3 ? -7 : 7, y: 9 + (i % 3) * 0.9, z: 0 }));
    Object.assign(sim.s.players[me], { x: 0, y: 6 });
    sim.s.ball.held = me;
    return { sim, me, p: sim.s.players[me] };
  };
  const go = (sim, me, n, how) => { const seen = []; for (let i = 0; i < n; i++) { sim.step({ ...still(), [me]: { ...idle(), ...how(i) } }); seen.push(...sim.events); } return seen; };

  // A shot asked for before the ball is there goes off as soon as it is caught.
  {
    const caught = (hold, x = {}, clear = true, y = 6) => {
      const { sim, me } = alone('badger'), m = sim.s.players[me], q = sim.s.players[me ? 0 : 1];
      Object.assign(q, { x: 4, y: 6 }); m.y = y; sim.s.ball.held = q.id; sim.s.clear = clear;
      const ev = []; let got = -1, off = -1;
      for (let i = 0; i < 160 && off < 0; i++) {
        if (i === 12) sim.send(q, m);
        sim.step({ ...still(), [me]: { ...idle(), ...(i > 12 ? x : {}), shoot: hold(i, m) } }); ev.push(...sim.events.filter((e) => e.id === me || e.by === me || e.e === 'shot'));
        if (got < 0 && sim.s.ball.held === me) got = i;
        if (sim.events.some((e) => e.e === 'shot')) off = i;
      }
      return { ev: ev.map((e) => e.e), shot: ev.find((e) => e.e === 'shot'), wait: off - got, got };
    };
    const tap = caught((i) => i < 4), air = caught((i) => i > 14 && i < 18), over = caught((i) => i > 16 && i < 34), held = caught((i, m) => i > 2 && !(m.act.best && m.act.t >= m.act.best)), late = caught((i) => i > 2);
    check('a tap before the pass shoots on the catch', tap.shot?.kind === 'jump' && tap.ev.includes('ready') && !tap.ev.includes('fake') && tap.wait < 60, `${tap.ev} ${tap.wait}`);
    check('so does a tap while the ball flies, and one that ends with the catch', [air, over].every((t) => t.shot && !t.ev.includes('fake')), `${air.ev} | ${over.ev}`);
    check('held down, letting go still counts, and is better', Math.abs(held.shot.off) <= TIMING.exact && held.shot.pct > tap.shot.pct && late.shot.off === TIMING.late, `${held.shot.off} ${held.shot.pct.toFixed(2)}, tap ${tap.shot.off} ${tap.shot.pct.toFixed(2)}, never ${late.shot.off}`);
    const run = caught((i) => i > 14 && i < 18, { y: -1 }, true, 4.4);
    check('on the way to the hoop it becomes a layup, a floater or a dunk', ['layup', 'float', 'dunk'].includes(run.shot?.kind), run.shot?.kind);
    const not = caught((i) => i < 4, {}, false);
    check('before the ball was taken out it does not shoot', !not.shot && not.ev.includes('uncleared'), `${not.ev}`);
  }
  // Boxing out: the guard button, away from the ball, for every position.
  {
    const under = (hero, box) => {
      const { sim, me } = alone(hero), m = sim.s.players[me], q = sim.s.players[4];
      sim.s.side = 1; sim.s.ball.held = 5; sim.s.clock = CLOCK.half; Object.assign(sim.s.players[5], { x: 6, y: 9 });
      Object.assign(m, { x: 0.5, y: 3.6 }); Object.assign(q, { x: 0, y: 4.6 });
      let i = 0, pose = '';
      for (; i < 200 && q.y > 2.5; i++) { sim.step({ ...still(), [me]: { ...idle(), guard: box }, 4: { ...idle(), y: -1 } }); pose = m.pose; }
      return { steps: i, pose };
    };
    const [no, yes, small] = [under('gorilla', false), under('gorilla', true), under('fox', true)];
    check('who boxes out keeps the other one away from the hoop', yes.pose === 'box' && yes.steps > no.steps * 1.8, `${no.steps} steps to the hoop without, ${yes.steps} with`);
    { const { sim, me, p } = alone('gorilla'), q = sim.s.players[5]; sim.s.side = 1; sim.s.ball.held = 5; Object.assign(p, { x: 0, y: 5 }); Object.assign(q, { x: 0, y: 6.2 }); const pose = () => { sim.step({ ...still(), [me]: { ...idle(), guard: true } }); return p.pose; }, on = pose(); Object.assign(sim.s.ball, { held: -1, x: 3, y: 3, z: 4, vz: 0 }); Object.assign(sim.s.fly, { kind: 'shot', by: 5, touched: true, good: false }); check('the same button is a stance before the ball, and holds a place once it is in the air', on === 'stance' && pose() === 'box', on); }
    check('everybody can, the big ones hold better', small.pose === 'box' && small.steps > no.steps * 1.5 && small.steps < yes.steps, `${small.steps}`);
  }
  // How they move: a foot that stands does not slide, a landing goes into the knees, and nothing jumps from one picture to the next.
  {
    const { sim, p } = alone('tiger');
    const film = (n, at) => { let m; const seen = []; for (let t = 0; t < n; t++) { Object.assign(p, { z: 0, vx: 0, vy: 0, vz: 0 }, at(t)); ({ m } = animate(m, p, sim.s, t, 0.02)); seen.push(JSON.parse(JSON.stringify(m.pose))); } return seen; };
    sim.s.ball.held = -1; p.face = 0;
    for (const vx of [2, 4.6]) {
      const seen = film(150, () => ({ vx })).slice(60), step = (vx * 50) / 60 * 0.02 / PX, slips = [];
      for (let i = 1; i < seen.length; i++) for (const f of ['f0', 'f1']) if (seen[i][f][1] < 0.3 && seen[i - 1][f][1] < 0.3) slips.push(Math.abs(seen[i][f][2] - seen[i - 1][f][2] + step) / step);
      slips.sort((a, b) => a - b);
      check(`at ${vx} metres a second a foot on the ground stays there`, slips.length > 10 && slips[slips.length >> 1] < 0.15, `${slips.length}, ${slips[slips.length >> 1]?.toFixed(2)}`);
    }
    const land = film(80, (t) => ({ z: Math.max(0, 1 - ((t - 20) / 20) ** 2) * (t < 40 ? 1 : 0), vz: 20 - t })), low = Math.min(...land.slice(41, 55).map((o) => o.hip));
    check('a landing goes into the knees, and up again', low < 0.86 && land.at(-1).hip > 0.95, `${low.toFixed(2)} ${land.at(-1).hip.toFixed(2)}`);
    const start = film(40, (t) => ({ vx: t < 20 ? 0 : 4.6 })), jump = Math.max(...start.slice(1).map((o, i) => Math.abs(o.h1[2] - start[i].h1[2])));
    check('a start does not tear the arms along', jump < 9, jump.toFixed(1));
  }
  for (const h of HEROES) {
    const [a, b] = lineup(h, new Rng(3));
    if (!a.includes(h)) check(`line-up of ${h}`, false, `${a} ${b}`);
  }
  check('40 animals, eight for every position', HEROES.length === 40 && ROLES.every((r) => HEROES.filter((h) => HERO_OF[h].role === r).length === 8));
  check('60 skills, twelve for every position, and none that always comes', COUNT === 60 && ROLES.every((r) => new Set(SKILLS[r]).size === 12) && Object.values(ODDS).every((v) => v > 0 && v <= 0.65));
  for (const n of SIZES) check(`${n} against ${n}: the same positions on both sides, nobody twice`, HEROES.every((h) => { const [a, b] = lineup(h, new Rng(3), n); return a.includes(h) && new Set([...a, ...b]).size === n * 2 && a.every((x, i) => HERO_OF[x].role === HERO_OF[b[i]].role && slotOf(HERO_OF[x].role, n) === i); }));
  check('five skills at most, from any position, and nothing made up', allowed('fox', [...SKILLS.PG]).length === MOST && allowed('fox', ['shock', 'link', 'hook']).join() === 'shock,link,hook' && !allowed('fox', ['toString', 'link', 7]).includes('toString'));
  {
    const base = HERO_OF.penguin.stats, up = raised('penguin', ['corner', 'trend', 'root']);
    check('skills lift what somebody is good at, each by its own amount, and beyond 100', Math.round(base.three * 10) === 100 && Math.round(up.three * 10) === 118 && Math.round((up.power - base.power) * 10) === 10 && base.three === 10 && new Set(Object.values(BONUS).map((b) => Object.values(b).reduce((x, y) => x + y))).size > 5, `${up.three * 10}`);
    check('every skill adds something that is shown', Object.keys(ODDS).every((k) => BONUS[k] && Object.entries(BONUS[k]).every(([s, n]) => s in base && n > 0 && n <= 15)));
  }
  // A game in which one team has a skill is not the game without it.
  {
    // What they do, not how often they come.
    const dull = [], odds = { ...ODDS };
    for (const k of Object.keys(ODDS)) ODDS[k] = 1;
    for (const r of ROLES) for (const k of SKILLS[r]) {
      let told = false;
      for (let g = 0; g < 260 && !told; g++) {
        const teams = lineup(HEROES.filter((h) => HERO_OF[h].role === r)[g % 7], new Rng(g)), at = teams[0].findIndex((h) => HERO_OF[h].role === r);
        const [a, b] = [[k], []].map((kit) => new Sim(g, teams, [], [0.6, 0.6], { kits: teams.flat().map((_, i) => (i === at ? kit : [])) }));
        for (let t = 0; t < 50 * 120 && !told; t++) { a.step(); b.step(); told = t % 50 === 0 && JSON.stringify(a.s.ball) !== JSON.stringify(b.s.ball); }
      }
      if (!told) dull.push(k);
    }
    Object.assign(ODDS, odds);
    check('each of the 60 skills does something', !dull.length, dull.join());
  }

  // The same start gives the same game, also when it was saved half way.
  const one = new Sim(11, lineup('badger', new Rng(1)));
  const two = new Sim(11, lineup('badger', new Rng(1)));
  let half;
  for (let i = 0; i < 6000; i++) { one.step(); two.step(); if (i === 2999) half = Sim.from(one.save()); }
  for (let i = 0; i < 3000; i++) half.step();
  check('the same start gives the same game', one.save() === two.save());
  check('a saved game goes on the same way', one.save() === half.save());

  // Whole games.
  let games = 0, sums = true, inside = true, cleared = true, ended = true;
  for (let g = 0; g < 6; g++) {
    // Half and whole courts, two, three and four on a side.
    const ground = g % 2 ? 'full' : 'half', { half, deep } = COURTS[ground];
    const sim = new Sim(g * 31 + 2, lineup(HEROES[g * 6], new Rng(g), SIZES[g % 3]), [], [0.6, 0.6], { ground, minutes: 2 });
    let t = 0;
    for (; t < 60 * 60 * 15 && sim.s.phase !== 'over'; t++) {
      const before = sim.s.clear;
      sim.step();
      for (const q of sim.s.players) if (![q.x, q.y, q.z].every(Number.isFinite) || Math.abs(q.x) > half + 0.1 || q.y < -0.1 || q.y > deep + 0.1) inside = false;
      if (sim.events.some((e) => e.e === 'shot') && !before) cleared = false;
    }
    ended &&= sim.s.phase === 'over' && sim.s.score[0] !== sim.s.score[1];
    for (const team of [0, 1]) sums &&= sim.s.players.filter((p) => p.team === team).reduce((n, p) => n + p.pts, 0) === sim.s.score[team];
    games++;
  }
  check(`${games} games of the computer end with a winner`, ended);
  check('the points of the players add up to the score', sums);
  check('nobody leaves the court', inside);
  check('nobody shoots before the ball was behind the arc', cleared);

  // Shooting, faking, dribbling.
  {
    const { sim, me, p } = alone('badger');
    const ev = go(sim, me, 60, (i) => ({ shoot: i < 20 }));
    check('holding the button is a jump shot', ev.some((e) => e.e === 'shot' && e.kind === 'jump' && e.pts === 2) && p.tried === 1);
  }
  {
    const { sim, me, p } = alone('badger');
    go(sim, me, 10, () => ({ x: 1 }));
    const ev = go(sim, me, 40, (i) => ({ shoot: i < 3 }));
    const at = p.x;
    const after = go(sim, me, 60, () => ({ x: 1 }));
    check('a tap is a fake and ends the dribble', ev.some((e) => e.e === 'fake') && p.dribble === 2 && sim.s.ball.held === me);
    check('no second dribble', Math.abs(p.x - at) < 0.3 && after.some((e) => e.e === 'stuck'), (p.x - at).toFixed(2));
  }
  {
    const { sim, me } = alone('badger');
    sim.s.players[me].y = RIM.y + 7.8;
    const ev = go(sim, me, 60, (i) => ({ shoot: i < 20 }));
    check('from behind the arc it is worth three', ev.some((e) => e.e === 'shot' && e.pts === 3));
  }
  // On the run with nobody in the way: guards lay it up, the others do one or the other, and the bigger they are the more often they dunk.
  const share = (hero, foe) => {
    const seen = { layup: 0, dunk: 0 };
    for (let seed = 1; seed <= 60; seed++) {
      const { sim, me } = alone(hero, seed);
      sim.s.players[me].y = 5;
      const q = sim.s.players.find((o) => o.team === 1);
      const ev = [];
      for (let i = 0; i < 120 && !ev.length; i++) { const m = sim.s.players[me]; if (foe && m.act.do === 'free') Object.assign(q, { x: m.x + 0.5, y: m.y - 0.7, vx: 0, vy: 0 }); sim.step({ ...still(), [me]: { ...idle(), y: -1, shoot: m.y < RIM.y + 1.9 && i < 100 } }); ev.push(...sim.events.filter((e) => e.e === 'shot')); }
      if (ev[0]?.kind in seen) seen[ev[0].kind]++;
    }
    return seen.dunk / (seen.dunk + seen.layup);
  };
  {
    const [pg, sf, pf, c] = ['rabbit', 'badger', 'rhino', 'gorilla'].map((h) => share(h)), over = share('badger', true);
    check('on the run guards lay it up, and power forwards dunk the most, then centres, then small forwards', pg === 0 && sf > 0.2 && sf < 0.6 && c > sf + 0.15 && c < 0.9 && pf > c && pf <= 0.95, [pg, sf, pf, c].map((v) => v.toFixed(2)).join());
    check('with somebody in the way there are fewer dunks', over < sf - 0.1, `${over.toFixed(2)} ${sf.toFixed(2)}`);
  }
  {
    const { sim, me, p } = alone('badger');
    const ev = go(sim, me, 60, (i) => ({ y: 1, shoot: i < 20 }));
    const shot = ev.find((e) => e.e === 'shot');
    check('pushing away from the rim is a fadeaway, and it drifts back', shot?.kind === 'fade' && p.y > 6.3, `${shot?.kind} ${p.y.toFixed(1)}`);
  }
  {
    const { sim, me } = alone('fox');
    const said = [];
    sim.s.players[me].skills = sim.s.players[me].on = [];
    // Across, then back across behind the back: one follows from the other, and then a pause has to come.
    const ways = [{ x: 1 }, { x: -1 }, { x: 1 }];
    for (const w of ways) { said.push(...go(sim, me, 24, (i) => ({ ...w, move: i === 0 })).filter((e) => e.e === 'drive').map((e) => e.how)); }
    check('the moves follow one another', said.join() === 'cross,behind,spin', said.join());
    const b = alone('penguin');
    const how = go(b.sim, b.me, 60, (i) => ({ y: i < 14 ? 1 : 0, move: i === 0, shoot: i > 16 && i < 40 }));
    check('a step back and a shot out of it', how.some((e) => e.e === 'drive' && e.how === 'back') && how.find((e) => e.e === 'shot')?.kind === 'step');
  }
  {
    const { sim, me, p } = alone('goat');
    Object.assign(sim.s.ball, { held: -1, x: 1.6, y: 6, z: 0.2, vx: 0, vy: 0, vz: 0 });
    sim.s.fly = { ...sim.s.fly, kind: 'loose', by: 3, touched: true, pts: 0 };
    const ev = go(sim, me, 50, (i) => ({ pass: i === 0 }));
    check('a dive gets a ball on the ground', ev.some((e) => e.e === 'dive') && sim.s.ball.held === me && p.x > 0.8, p.x.toFixed(2));
  }
  // A long high pass reaches somebody who is still running: every picture of them has a place for every bone, and so have those after it.
  {
    let early = false, wrong = '';
    for (const x of [3, 5, 7]) {
      const { sim, me } = alone('fox'), q = sim.s.players.find((o) => o.team === 0 && HERO_OF[o.hero].role === 'C');
      Object.assign(q, { x: 0, y: 6.5 }); Object.assign(sim.s.players[me], { x, y: 10 });
      let m, sent = false;
      for (let i = 0; i < 170; i++) {
        const now = !sent && sim.flies(q); sent ||= now;
        if (now) sim.send(sim.s.players[me], q);
        sim.step({ ...still(), [q.id]: { ...idle(), y: -1 } });
        early ||= q.act.kind === 'alley' && q.act.t < 0;
        ({ m } = animate(m, q, sim.s, i, 0.02));
        if (!wrong && JSON.stringify(m.pose).includes('null')) wrong = `${x}: ${q.act.do} ${q.act.t}`;
      }
    }
    check('nobody vanishes after a high pass', early && !wrong, `${early} ${wrong}`);
  }
  {
    const { sim, me } = alone('fox');
    const q = sim.s.players.find((o) => o.team === 0 && HERO_OF[o.hero].role === 'C');
    Object.assign(q, { x: 0, y: 6.5 });
    Object.assign(sim.s.players[me], { x: 4, y: 7 });
    const ev = [];
    let sent = false;
    for (let i = 0; i < 110; i++) { const now = !sent && sim.flies(q); sent ||= now; sim.step({ ...still(), [q.id]: { ...idle(), y: -1 }, [me]: { ...idle(), x: -1, y: -0.8 * +now, pass: now } }); ev.push(...sim.events); if (i < 60 && !sent) Object.assign(sim.s.players[me], { x: 4, y: 7 }); }
    check('a pass to somebody flying at the rim is put down in the air', ev.some((e) => e.e === 'shot' && e.kind === 'alley'), ev.filter((e) => e.id !== undefined).map((e) => e.e).join());
  }
  // A big one stands right under the rim and holds the guard button: it does not turn round and round, and then it dunks.
  for (const hero of ['gorilla', 'rhino']) {
    const { sim, me, p } = alone(hero);
    Object.assign(p, { x: 0.1, y: RIM.y + 0.3 });
    let turned = 0, last = p.face;
    go(sim, me, 90, () => { turned += Math.abs(Math.atan2(Math.sin(p.face - last), Math.cos(p.face - last))); last = p.face; return { y: -1, guard: true }; });
    const ev = go(sim, me, 110, (i) => ({ guard: i < 3, shoot: i < 20 }));
    check(`${hero} under the rim: no turning in circles, and a dunk`, turned < 4 && ev.find((e) => e.e === 'shot')?.kind === 'dunk', `${turned.toFixed(1)} ${ev.find((e) => e.e === 'shot')?.kind}`);
  }
  // There is time to answer a dunk: two steps on the ground, then at least half a second in the air.
  {
    const { sim, me, p } = alone('gorilla');
    Object.assign(p, { x: 0, y: RIM.y + 1.2 });
    let up = 0, let2 = 0, high = 0;
    for (let i = 0; i < 120 && !let2; i++) { sim.step({ ...still(), [me]: { ...idle(), shoot: true } }); if (!up && p.z > 0.05) up = i; high = Math.max(high, p.z); if (sim.events.some((e) => e.e === 'shot')) let2 = i; }
    check('a dunk takes two steps and hangs in the air', up >= GATHER.dunk - 2 && (let2 - up) / HZ >= 0.5 && high > 1.3, `${(up / HZ).toFixed(2)} s, ${((let2 - up) / HZ).toFixed(2)} s, ${high.toFixed(2)} m`);
  }
  // The ball leaves when the button is let go: too early or too late costs, and nobody can hold it for ever.
  {
    const shot = (at, close = false) => { const { sim, me, p } = alone('fox'); p.skills = p.on = []; if (close) Object.assign(p, { x: 0, y: 4.2 }); const ev = go(sim, me, 90, () => ({ y: close ? -1 : 0, shoot: !(p.act.best && p.act.t >= p.act.best + at) })); return ev.find((e) => e.e === 'shot'); };
    for (const close of [false, true]) {
      const [early, exact, late, never] = [-9, 0, 8, 999].map((at) => shot(at, close)), name = close ? 'a layup' : 'a jump shot';
      check(`${name} is best at the top, worse too early or too late`, Math.abs(exact.off) <= TIMING.exact && early.off < -4 && late.off > 4 && exact.pct > early.pct * 1.15 && exact.pct > late.pct * 1.15, `${[early, exact, late].map((e) => `${e.off} ${e.pct.toFixed(2)}`).join(', ')}`);
      check(`${name} leaves by itself in the end`, never.off === TIMING.late && never.pct < late.pct, `${never.off}`);
    }
  }
  // Changing hands in the air: pushed to the side with the button still held; it takes its time and nothing jumps.
  {
    const { sim, me, p } = alone('fox');
    p.skills = p.on = [];
    Object.assign(p, { x: 0, y: 4.2 });
    let far = 0, x = p.x, y = p.y, z = 0, from = 0, out = 0, shot;
    for (let t = 0; t < 110 && !shot; t++) {
      const up = p.act.do === 'rush' && p.act.t > p.act.pre + 4;
      sim.step({ ...still(), [me]: { ...idle(), x: up ? 1 : 0, y: up ? 0 : -1, shoot: !(p.act.best && p.act.t >= p.act.best) } });
      shot = sim.events.find((e) => e.e === 'shot');
      if (p.act.kind === 'switch' && !from) from = t;
      if (shot) out = t;
      far = Math.max(far, Math.hypot(p.x - x, p.y - y, p.z - z)); x = p.x; y = p.y; z = p.z;
    }
    check('a push to the side changes hands, in more than a third of a second and without a jump', shot?.kind === 'switch' && (out - from) / HZ > 0.36 && far < 0.2, `${shot?.kind} ${((out - from) / HZ).toFixed(2)} s, ${far.toFixed(2)} m`);
  }
  // In the air for a dunk there is still time to pass, or to lay it up with the other paw.
  {
    const fly = (how, hero = 'gorilla') => {
      const { sim, me, p } = alone(hero, 7); p.skills = p.on = []; Object.assign(p, { x: 0, y: 3.4 }); sim.slams = () => true;
      let was = '', far = 0, z = 0; const ev = [];
      for (let t = 0; t < 110; t++) { const up = p.act.do === 'rush' && p.act.t > p.act.pre + 6; if (p.act.do === 'rush' && !was) was = p.act.kind; sim.step({ ...still(), [me]: { ...idle(), y: up ? 0 : -1, ...how(up, p.act), ...(ev.length ? { x: 0, y: 0 } : {}) } }); far = Math.max(far, Math.abs(p.z - z)); z = p.z; ev.push(...sim.events.filter((e) => e.id === me && (e.e === 'shot' || e.e === 'pass'))); }
      return { was, e: ev[0], far, n: ev.length };
    };
    const hold = (a) => !(a.best && a.t >= a.best), side = fly((up, a) => ({ x: up ? 1 : 0, shoot: hold(a) })), let2 = fly((up, a) => ({ x: up ? 1 : 0, shoot: !up && !a.best })), key = fly((up, a) => ({ move: up, shoot: hold(a) })), again = fly((up, a) => ({ shoot: a.kind === 'switch' ? hold(a) : !a.t || a.do !== 'rush' || a.t < 5 || up })), tap = fly((up, a) => ({ shoot: a.do !== 'rush' || a.t < 5 || (up && a.kind === 'dunk') })), pass = fly((up) => ({ pass: up, shoot: !up })), plain = fly(() => ({ shoot: true }));
    check('a dunk can become a layup with the other paw, by a push to the side or the button for moves', [side, let2, key].every((t) => t.was === 'dunk' && t.e?.kind === 'switch' && t.n === 1 && t.far < 0.22) && side.e.pct > 0.6, [side, let2, key].map((t) => `${t.was} ${t.e?.kind} ${t.e?.pct?.toFixed(2)} ${t.far.toFixed(2)}`).join(' | '));
    check('so it does when the shoot button is pressed again, held or only tapped, and held it is better', [again, tap].every((t) => t.was === 'dunk' && t.e?.kind === 'switch' && t.n === 1 && t.far < 0.22) && Math.abs(again.e.off) <= 4 && tap.e.pct < again.e.pct && tap.e.pct > again.e.pct - 0.12, [again, tap].map((t) => `${t.was} ${t.e?.kind} ${t.e?.off} ${t.e?.pct?.toFixed(2)}`).join(' | '));
    check('a dunk can become a pass', pass.was === 'dunk' && pass.e?.e === 'pass' && plain.e?.kind === 'dunk', `${pass.e?.e} ${plain.e?.kind}`);
  }
  // With somebody up in front the other paw is the better way.
  {
    const { sim, p } = alone('badger'), q = sim.s.players[4]; p.skills = p.on = []; Object.assign(p, { x: 0, y: 2.6 }); Object.assign(q, { x: 0, y: 1.9, act: { ...q.act, do: 'leap' } });
    const [lay, other] = [sim.odds(p, 'layup'), sim.odds(p, 'switch')]; q.x = 7;
    check('the other paw pays over somebody, and not alone', other > lay + 0.05 && sim.odds(p, 'switch') < sim.odds(p, 'layup') && sim.odds(p, 'switch', 8) > sim.odds(p, 'layup', 8), `${lay.toFixed(2)} ${other.toFixed(2)}`);
  }
  // Tapping twice under the hoop puts a miss back in; once, or held down, it is a rebound.
  {
    const miss = (press, seed) => {
      const { sim, me, p } = alone('gorilla', seed); p.skills = p.on = []; Object.assign(p, { x: 0, y: 2.3 });
      Object.assign(sim.s.ball, { held: -1, x: 0, y: 2.3, z: 4.3, vx: 0, vy: 0, vz: 0 }); Object.assign(sim.s.fly, { kind: 'shot', by: me, touched: true, good: false, how: 'jump' });
      sim.s.humans = [me]; const ev = []; let wait = 0; for (let t = 0; t < 70; t++) { sim.step({ ...still(), [me]: { ...idle(), shoot: press(t) } }); for (const e of sim.events) if (e.id === me) ev.push(e); if (p.act.kind === 'tip' && p.act.do === 'leap') wait++; if (ev.some((e) => e.e === 'shot')) break; }
      return { got: ev.some((e) => e.e === 'rebound'), tip: ev.find((e) => e.e === 'shot')?.kind === 'tip', wait };
    };
    const all = (press) => Array.from({ length: 10 }, (_, i) => miss(press, i + 1)), two = all((t) => t === 2 || t === 3 || t === 9), once = all((t) => t === 2), held = all((t) => t > 1);
    check('tapped twice, a rebound goes right back up, with a swing that can be seen', two.every((r) => r.got && r.tip && r.wait >= 8), two.map((r) => `${+r.got}${+r.tip} ${r.wait}`).join());
    check('tapped once or held it is only a rebound', [...once, ...held].every((r) => r.got && !r.tip), `${once.filter((r) => r.tip).length} ${held.filter((r) => r.tip).length}`);
  }
  // Left and right, and rows of them, are different moves; held down, one follows the other.
  {
    const seen = (sides, hero = 'fox') => { const { sim, me, p } = alone(hero); p.skills = p.on = []; const way = sides.flatMap((s, i) => (i < sides.length - 1 ? [s, s, s, s, 0] : [s, s, s])), ev = go(sim, me, way.length + 4, (i) => ({ x: way[i] ?? sides.at(-1) ?? 0, y: sides.length ? 0 : -1, move: i === way.length })); return ev.find((e) => e.e === 'drive')?.how; };
    const row = [seen([]), seen([1]), seen([1, -1]), seen([-1, 1]), seen([1, -1, 1]), seen([1, 1])];
    check('each row of sides is a move of its own', row.join() === 'dash,cross,behind,behind,under,spin', row.join());
    const { sim, me, p } = alone('fox');
    p.skills = p.on = [];
    const all = go(sim, me, 90, (i) => ({ x: i % 30 < 15 ? 1 : -1, move: true })).filter((e) => e.e === 'drive').map((e) => e.how);
    check('held down, every push to another side is the next move', all.length >= 3 && new Set(all).size > 1, all.join());
  }
  // What a position cannot do, no skill and no talent makes up for.
  {
    const time = (hero) => { const { sim, me, p } = alone(hero); p.skills = p.on = []; go(sim, me, 1, () => ({ x: 1, move: true })); return p.act.long; };
    const [pg, sf, c] = [time('fox'), time('badger'), time('gorilla')];
    check('moves are slower the bigger the position', pg < sf && sf < c && HANDLE.PG.most > HANDLE.C.most, `${pg}, ${sf}, ${c}`);
    const much = (hero) => { let n = 0; for (let i = 0; i < 300; i++) { const { sim, p } = alone(hero, i + 1); p.skills = p.on = ['full', 'brute', 'shock']; p.run = true; Object.assign(p, { x: 0, y: 3.4 }); n += sim.slams(p); } return n / 300; };
    const [low, mid, high] = [much('fox'), much('badger'), much('gorilla')];
    check('how often somebody dunks ends where their position does', low <= SLAMS.PG[2] + 0.05 && mid <= SLAMS.SF[2] + 0.06 && high <= SLAMS.C[2] + 0.05 && low < mid && mid < high, [low, mid, high].map((v) => v.toFixed(2)).join());
    const { sim, p } = alone('wolf');
    p.skills = ['drag', 'whirl', 'float']; p.on = []; Object.assign(p, { x: 0, y: 2.4 });
    check('and so does how surely it goes in', sim.odds(p, 'layup') <= FINISH.PG.layup + 1e-9);
  }
  {
    const way = [0.6, 0, -0.8], t = spun(LEVEL, backspin(way), 0.5), up = [t[3], t[4], t[5]];
    check('a ball that is thrown turns against the way it flies', up[0] * way[0] + up[2] * way[2] < -0.4 && Math.abs(Math.hypot(...up) - 1) < 1e-9, up.map((v) => v.toFixed(2)).join());
  }
  // A centre or a power forward with a rebound hands it to somebody behind the arc and seldom walks it out.
  {
    let self = 0, pass = 0, lost = 0;
    for (let g = 0; g < 16; g++) {
      const sim = new Sim(g * 977 + 5, lineup('badger', new Rng(g + 1)), [], [0.6, 0.6], { ground: 'half', minutes: 4 }), s = sim.s;
      for (let who = null; s.phase !== 'over' && s.tick < 60000;) {
        sim.step({});
        const h = sim.holder;
        for (const e of sim.events) if (who && e.e === 'cleared' && s.players[e.id].team === who.team) { if (e.id === who.id) self++; else pass++; who = null; }
        if (who && (s.phase !== 'live' || (s.side >= 0 && s.side !== who.team))) { lost++; who = null; }
        if (!who && h && !s.clear && (h.role === 'C' || h.role === 'PF') && sim.events.some((e) => e.e === 'rebound' && e.id === h.id)) who = h;
      }
    }
    const n = self + pass + lost;
    check('the big ones hand a rebound out and seldom walk it behind the arc', n > 100 && self / n < 0.08 && pass / n > 0.78, `${n}: ${self} walked, ${pass} passed, ${lost} lost`);
  }
  // The last attack: the bots keep the ball until the end and throw from far out, but not when one basket is not enough.
  {
    const end = (score, left) => { const all = []; for (let i = 0; i < 24; i++) { const sim = new Sim(i * 31 + 3, lineup('badger', new Rng(i + 1)), [], [0.6, 0.6], { ground: 'half' }), s = sim.s; sim.setUp(0); Object.assign(s, { phase: 'live', wait: 0, clear: true, left, score: [...score] }); let shot = null; for (let t = 0; t < left + 100 && !shot && s.side === 0; t++) { const now = s.left; sim.step({}); const e = sim.events.find((q) => q.e === 'shot'); if (e) shot = { left: now / HZ, three: e.pts === 3 }; } if (shot) all.push(shot); } const part = (f) => all.filter(f).length / all.length; return { n: all.length, late: part((q) => q.left < 2), threes: part((q) => q.three), soon: part((q) => q.left > 5.5) }; };
    const level = end([20, 20], 16 * HZ), three = end([17, 20], 16 * HZ), far = end([14, 20], 16 * HZ), early = end([20, 20], 90 * HZ), short = end([20, 20], 3 * HZ), say = (q) => `${q.n}: ${q.late.toFixed(2)} in the last 2 s, ${q.soon.toFixed(2)} with more than 5.5 s left, ${q.threes.toFixed(2)} threes`;
    check('the bots keep the last ball and then look for somebody who is free, near or far', level.n > 14 && level.soon < 0.15 && level.threes < 0.6, say(level));
    check('only when they need a three it has to be one, at the very end', three.n > 14 && three.late > 0.75 && three.threes > 0.8, say(three));
    check('with three seconds left they still get a shot off', short.n >= 20, say(short));
    check('far behind they do not wait for it', far.soon > 0.6 && far.threes > early.threes, `${far.soon.toFixed(2)} soon, ${far.threes.toFixed(2)} threes, otherwise ${early.threes.toFixed(2)}`);
  }
  // Flat out: faster, for three seconds, and then the breath has to come back.
  {
    const far = (run, more = {}, n = 50) => { const { sim, me, p } = alone('fox'); sim.s.ball.held = -1; sim.s.phase = 'tip'; Object.assign(sim.s, { phase: 'live' }); Object.assign(sim.s.ball, { x: -7, y: 1, z: 6 }); p.x = -6; p.y = 9; go(sim, me, n, () => ({ x: 1, run, ...more })); return { way: p.x + 6, p, sim, me }; };
    { const mean = ROLES.map((r) => { const all = HEROES.filter((h) => HERO_OF[h].role === r).map((h) => HERO_OF[h].stats.dunk); return all.reduce((a, b) => a + b, 0) / all.length; }), [pg, sg, sf, pf, c] = mean; check('the dunk is a number of its own: power forward, centre, small forward, shooting guard, point guard', pf > c && c > sf && sf > sg && sg > pg, mean.map((v) => v.toFixed(1)).join()); }
    const fast = far(true), slow = far(false), stance = far(true, { guard: true });
    check('running flat out is a fifth to a third faster', fast.way > slow.way * 1.17 && fast.way < slow.way * 1.34 && fast.p.wind < 105 && slow.p.wind === 150, `${slow.way.toFixed(2)} to ${fast.way.toFixed(2)} m`);
    check('not while guarding', stance.p.wind === 150 && !stance.p.run);
    const { sim, me, p } = far(true, { x: 0.8 }, 1);
    let gone = 0, back = 0;
    for (let t = 1; t < 600 && !back; t++) { go(sim, me, 1, () => ({ x: Math.cos(t / 20), y: Math.sin(t / 20), run: true })); if (!gone && p.spent) gone = t; if (gone && t > gone && p.run) back = t; }
    check('the breath lasts about three seconds and then has to come back', gone / HZ > 1.8 && gone / HZ < 3.5 && (back - gone) / HZ > 1, `${(gone / HZ).toFixed(1)} s, ${((back - gone) / HZ).toFixed(1)} s`);
  }
  // A change of sides first goes the wrong way, and then past: who falls for it slides off to where it seemed to go.
  {
    let most = 0, beaten = 0, slid = 0;
    const n = 60;
    for (let i = 0; i < n; i++) {
      const { sim, me, p } = alone('fox', i + 1), q = sim.s.players[3];
      p.skills = [];
      Object.assign(q, { x: 0, y: 4.7 });
      let wrong = 0, sad = false, x = 0;
      for (let t = 0; t < 34; t++) { sim.step({ ...still(), [me]: { ...idle(), x: 1, y: -0.35, move: t === 0 } }); wrong = Math.min(wrong, p.x); if (!sad && sim.events.some((e) => (e.e === 'fooled' || e.e === 'fall') && e.by === me)) { sad = true; x = q.x; } }
      if (wrong < -0.15 && p.x > 1) most++;
      if (sad) { beaten++; slid += q.x < x - 0.1; }
    }
    check('a crossover sways to one side and bursts past on the other', most === n, `${most} of ${n}`);
    check('about half of the time the other one is beaten, and slides the wrong way', beaten > n * 0.3 && beaten < n * 0.8 && slid === beaten, `${beaten} of ${n}, ${slid}`);
  }
  // Tricks come now and then, and can put somebody on the floor.
  {
    let tricks = 0, falls = 0;
    const n = 200;
    for (let i = 0; i < n; i++) {
      const { sim, me, p } = alone('fox', i + 1);
      p.skills = ['tunnel'];
      Object.assign(sim.s.players[3], { x: 0, y: 4.6 });
      const ev = go(sim, me, 60, (t) => ({ x: 1, y: -0.4, move: t === 20 }));
      if (ev.some((e) => e.e === 'drive' && e.how === 'tunnel')) { tricks++; falls += ev.some((e) => e.e === 'fall'); }
    }
    check('a trick comes by chance, and some of those who see it fall', tricks > n * 0.2 && tricks < n * 0.5 && falls > 2 && falls < tricks * 0.6, `${tricks} of ${n}, ${falls} falls`);
    check('every trick belongs to a skill', TRICKS.length === 10 && TRICKS.every((k) => Object.values(SKILLS).flat().includes(k)));
  }
  // A shot is nobody's before it has hit the iron or the board and has come away from there.
  {
    const first = (touched) => { const { sim, me, p } = alone('gorilla'); Object.assign(p, { x: 0, y: 2.2 }); sim.s.ball.held = -1; Object.assign(sim.s.ball, { x: 0, y: 2.2, z: 1.4, vx: 0, vy: 0, vz: 1 }); Object.assign(sim.s.fly, { kind: 'shot', by: 5, touched, rang: 0, good: false, how: 'jump', bank: null }); for (let t = 1; t < 25; t++) { sim.step(still()); if (sim.s.ball.held === me) return t; } return 0; };
    const yes = first(true), no = first(false);
    check('a shot can only be caught once it has hit the rim or the board, and a moment later', yes >= RING && yes < 30 && !no, `${yes}, ${no}`);
    let early = 0, all = 0;
    for (let g = 0; g < 6; g++) { const sim = new Sim(g, lineup('badger', new Rng(g), 3), [], [0.6, 0.6], { ground: 'half', minutes: 2 }); let hit = false; while (sim.s.phase !== 'over' && sim.s.tick < 20000) { sim.step({}); for (const e of sim.events) { if (e.e === 'shot') hit = false; if (e.e === 'rim' || e.e === 'board' || e.e === 'block' || e.e === 'bounce') hit = true; if (e.e === 'rebound') { all++; early += !hit; } } } }
    check('so it is in whole games', all > 40 && !early, `${early} of ${all}`);
  }
  // Close defence runs somebody over now and then, a strong one more often, and the ball gets away.
  {
    const over = (guard, hero, stance = true) => { let n = 0, lost = 0; for (let g = 0; g < 160; g++) { const { sim, me, p } = alone(hero, g + 1), q = sim.s.players[5]; q.hero = guard; q.skills = q.on = []; p.skills = p.on = []; Object.assign(p, { x: 0, y: 6, dribble: 1 }); Object.assign(q, { x: 0, y: 5.25 }); for (let t = 0; t < 60; t++) { sim.step({ ...still(), 5: { ...idle(), guard: stance, y: 0.3 } }); if (sim.events.some((e) => e.e === 'knock' && e.id === me && e.by === 5)) { n++; lost += sim.s.ball.held !== me && p.act.do === 'fall'; break; } } } return [n, lost]; };
    const [weak] = over('rabbit', 'gorilla'), [even] = over('gorilla', 'gorilla'), [strong, lost] = over('gorilla', 'rabbit'), [off] = over('gorilla', 'rabbit', false);
    check('close defence knocks somebody over by chance, by how strong the two are, and the ball is loose', weak < even && even < strong && strong > 25 && strong < 110 && lost === strong && off === 0, `${weak}, ${even}, ${strong} of 160, without guarding ${off}`);
  }
  // Who has been passed can still get to a layup or dunk from behind.
  {
    let hits = 0, up = 0;
    for (let g = 0; g < 80; g++) {
      const { sim, me, p } = alone('tiger', g + 1), q = sim.s.players[5]; q.hero = 'gorilla'; q.skills = q.on = []; p.skills = p.on = [];
      Object.assign(p, { x: 0, y: 4.6, dribble: 1 }); Object.assign(q, { x: 0, y: 6.2 });
      let at = -1;
      for (let t = 0; t < 110; t++) { if (at < 0 && p.act.do === 'rush' && p.act.t >= p.act.pre + 2) { at = t; up++; } sim.step({ ...still(), [me]: { ...idle(), y: -1, shoot: t > 6 && t < 60 }, 5: { ...idle(), y: -1, shoot: at >= 0 && t - at < 3 } }); if (sim.events.some((e) => e.e === 'block' && e.id === 5)) { hits++; break; } }
    }
    check('from behind a shot at the rim can be blocked', up > 60 && hits > up * 0.2 && hits < up * 0.85, `${hits} of ${up}`);
  }
  // Whoever only stands, dribbles or guards is on straight legs.
  {
    const { sim, p } = alone('tiger'), hip = (more, held) => { Object.assign(p, { vx: 0, vy: 0, dribble: 1, pose: '' }, more); sim.s.ball.held = held ? p.id : 5; return posed(p, sim.s, 10, 0).hip; };
    const hips = [hip({}), hip({}, true), hip({ vx: 3 }, true), hip({ pose: 'stance' }), hip({ pose: 'box' }), hip({ dribble: 2 }, true)];
    check('they stand upright', hips.every((h) => h > 0.85) && hips[0] > 0.98, hips.map((h) => h.toFixed(2)).join());
  }
  // Beside the lists every position shows its own few things with the ball, in no fixed order, and never one twice in a row.
  for (const role of ROLES) {
    const hero = HEROES.find((h) => HERO_OF[h].role === role), { sim, p } = alone(hero); if (p !== sim.s.players[0]) { Object.assign(sim.s.players[0], { hero, role }); sim.s.ball.held = 0; }
    const show = new Show(sim), seen = []; let was = null, fine = true;
    for (let t = 0; t < 60 * 120; t++) { const { o } = show.step(1 / 60); fine &&= [o.hip, ...o.ball, ...o.h0, ...o.h1].every(Number.isFinite); if (show.now && show.now !== was) seen.push(show.now); was = show.now; }
    check(`${role} shows all it can do with the ball`, fine && seen.length > 15 && SHOWS[role].every((k) => seen.includes(k)) && seen.every((k, i) => SHOWS[role].includes(k) && k !== seen[i - 1]), [...new Set(seen)].join());
  }
  // Between the legs, behind the back and in front: two or three times from paw to paw without a stop, each in well under half a second.
  {
    const { sim } = alone(HEROES.find((h) => HERO_OF[h].role === 'PG')), show = new Show(sim), runs = {}; let run = null, was = null, jump = 0, rest = 0;
    for (let t = 0; t < 60 * 240; t++) {
      const { o } = show.step(1 / 60), b = o.ball;
      if (show.now !== run?.k) { if (run?.k) (runs[run.k] ??= []).push(run); run = show.now ? { k: show.now, ticks: 0, over: 0, side: 0, still: 0 } : null; }
      if (run && ['under', 'behind', 'cross'].includes(run.k)) {
        run.ticks++;
        const side = Math.abs(b[0]) < 4 ? run.side : Math.sign(b[0]);
        if (run.side && side !== run.side) run.over++;
        run.side = side;
        if (was && run.ticks > 1) { const far = Math.hypot(b[0] - was[0], b[1] - was[1], b[2] - was[2]); jump = Math.max(jump, far); run.still = far < 0.4 ? run.still + 1 : 0; rest = Math.max(rest, run.still); }
      }
      was = [...b];
    }
    const all = ['under', 'behind', 'cross'].flatMap((k) => runs[k] ?? []), counts = [...new Set(all.map((r) => r.over))].sort();
    check('between the legs and behind the back go over two or three times in one quick flow', all.length > 8 && ['under', 'behind'].every((k) => runs[k]?.length) && counts.join() === '2,3' && all.every((r) => r.ticks / r.over < 26) && rest < 5 && jump < 9, `${all.length} runs, ${counts.join('/')} times, ${Math.max(...all.map((r) => r.ticks / r.over)).toFixed(1)} ticks each, at most ${jump.toFixed(1)} a tick, ${rest} ticks still`);
  }
  // Practice: nobody in the way, one to get past, one to stop; always the same side again, without a clock.
  for (const drill of DRILLS) {
    const teams = lineup('badger', new Rng(4), 2), sim = new Sim(4, teams, [teams[0].indexOf('badger')], [0.6, 0.6], { drill }), me = sim.s.humans[0], p = sim.s.players[me], side = drill === 'defend' ? 1 : 0;
    const first = sim.s.players[sim.s.ball.held];
    let begun = 0, far = true;
    for (let t = 0; t < 80 * 60; t++) {
      sim.step({ [me]: { ...idle(), shoot: drill !== 'defend' && t % 90 < 40 } });
      begun += sim.events.some((e) => e.e === 'start');
      if (drill === 'shoot') far &&= sim.s.players.filter((q) => q.team).every((q) => Math.hypot(q.x - p.x, q.y - p.y) > 2);
    }
    check(`practice, ${drill}: it begins again and again and never ends`, (drill === 'defend' ? sim.man(p) === first : first === p) && begun > 3 && sim.s.side >= 0 && far && sim.s.phase !== 'over' && sim.s.left === new Sim(1, teams).s.left && (drill !== 'shoot' || p.tried > 5) && side === first.team, `${begun} times, ${p.tried} shots`);
  }
  // A whole court has two baskets.
  {
    const sim = new Sim(4, lineup('badger', new Rng(4)), [], [0.6, 0.6], { ground: 'full', minutes: 6 });
    let right = true, sides = new Set(), wrong = '';
    for (let t = 0; t < 60 * 400 && sim.s.phase !== 'over'; t++) { sim.step(); for (const e of sim.events) if (e.e === 'score' && ['layup', 'switch', 'dunk', 'alley', 'tip', 'hook', 'float'].includes(e.kind)) { const p = sim.s.players[e.id]; sides.add(p.team); if (Math.abs(p.y - sim.rim(p.team).y) >= 6) { right = false; wrong += `${e.kind} ${p.team} ${p.y.toFixed(1)} `; } } }
    check('each team throws at its own basket', right && sides.size === 2 && sim.rim(0).y > 20 && sim.rim(1).y < 4, `${[...sides]} ${wrong}`);
  }
  // Cups.
  for (const [i, c] of CUPS.entries()) {
    const run = enter(i, 'badger', 2, 77 + i), rounds = Math.log2(c.teams);
    let ok = run.alive.length === c.teams && new Set(run.alive).size === c.teams;
    for (let n = 0; n < rounds; n++) { const foe = foeOf(run); ok &&= foe > 0 && squad(run, foe).length === c.size && !run.end; report(run, 20, 10); ok &&= !!resumed(JSON.parse(JSON.stringify(run))); }
    const out = enter(i, 'fox', 2, 5); report(out, 3, 9);
    check(`cup ${i + 1}: ${c.teams} teams, ${rounds} wins and it is won, one loss and it is over`, ok && run.end === 'won' && toGo(run) === -1 && out.end === 'lost');
  }
  // What is shown is what happens.
  for (const [name, x, y] of [['near', 0.8, 3.2], ['middle', 2, 5.5], ['three', 0, 9]]) {
    let odds = 0, made = 0;
    const n = 400;
    for (let i = 0; i < n; i++) {
      const { sim, me } = alone('badger', i * 13 + 1);
      Object.assign(sim.s.players[me], { x, y });
      const ev = go(sim, me, 170, (t) => ({ shoot: t < 20 }));
      odds += ev.find((e) => e.e === 'shot').pct / n;
      made += ev.some((e) => e.e === 'score') / n;
    }
    check(`shown and real chance agree, ${name}`, Math.abs(odds - made) < 0.08, `${odds.toFixed(2)} shown, ${made.toFixed(2)} real`);
  }
  // Somebody in the way makes it harder.
  {
    const { sim, me } = alone('badger');
    const open = go(sim, me, 60, () => ({ shoot: true })).find((e) => e.e === 'shot').pct;
    const b = alone('badger');
    Object.assign(b.sim.s.players[4], { x: 0, y: 5 });
    const ev = [];
    for (let i = 0; i < 60; i++) { b.sim.step({ ...still(), [b.me]: { ...idle(), shoot: true }, 4: { ...idle(), move: true } }); ev.push(...b.sim.events); }
    const tight = ev.find((e) => e.e === 'shot').pct;
    check('hands in the face lower the chance', tight < open - 0.08, `${open.toFixed(2)} open, ${tight.toFixed(2)} guarded`);
  }
  // Clearing, passing, stealing, blocking.
  {
    const { sim, me } = alone('badger');
    sim.s.clear = false;
    const no = go(sim, me, 30, () => ({ shoot: true }));
    check('no shot before the ball was taken out', no.some((e) => e.e === 'uncleared') && !no.some((e) => e.e === 'shot'));
    const ev = go(sim, me, 120, () => ({ y: 1 }));
    check('behind the arc it counts as taken out', ev.some((e) => e.e === 'cleared') && beyond(sim.s.players[me]) && sim.s.clear);
  }
  {
    const { sim, me } = alone('badger');
    const to = sim.aimPass(sim.s.players[me], { ...idle(), x: -1, y: 1 });
    const ev = go(sim, me, 80, (i) => ({ x: -1, y: 1, pass: i === 0 }));
    check('a pass goes to a friend', ev.some((e) => e.e === 'catch' && e.id === to.id) && sim.s.ball.held === to.id);
  }
  // Up to one side, pushed there before the shot or while the knees bend; and nobody can see it from behind.
  for (const [n, x, late] of [['right', 1, false], ['left', -1, false], ['right, late', 1, true]]) {
    const { sim, me, p } = alone('owl'); let off = null;
    const ev = go(sim, me, 70, (i) => { if (p.act.do === 'shot' && p.act.t === 8) off = p.x; return { x: late && (i < 3 || i > 9) ? 0 : x, shoot: i < 30 }; });
    const shot = ev.find((e) => e.e === 'shot');
    check(`pushed to the ${n}, the shot jumps to that side`, shot?.kind === 'side' && (p.x - off) * x > 0.8 && Math.abs(p.y - 6) < 0.5, `${shot?.kind} ${(p.x - off).toFixed(2)}`);
  }
  {
    const { sim, p } = alone('owl'); Object.assign(sim.s.players[4], { x: 0, y: 5 });
    check('a shot to the side is harder, but not with somebody close', sim.odds(p, 'side') > sim.odds(p, 'jump'));
    Object.assign(sim.s.players[4], { x: 7, y: 9 }); check('alone it is not worth it', sim.odds(p, 'side') < sim.odds(p, 'jump'));
  }
  // Off the board: from the side, at both ends of a whole court, and those that miss never fall in.
  for (const ground of ['half', 'full']) for (const how of ['shot', 'layup']) {
    let bank = 0, hit = 0, made2 = 0, wrong = 0, n = 0, say = 0;
    for (let i = 0; i < 40; i++) {
      const sim = new Sim(i + 3, lineup('badger', new Rng(i + 3)), [], [0.6, 0.6], { ground }), me = sim.s.players.findIndex((q) => q.hero === 'badger'), p = sim.s.players[me], team = p.team, side = i % 2 ? 1 : -1;
      sim.s.phase = 'live'; sim.s.wait = 0; sim.s.side = team; sim.s.clear = true; sim.s.clock = CLOCK.half;
      sim.s.players.forEach((q, k) => Object.assign(q, sim.local(team, { x: k % 2 ? 7.2 : -7.2, y: 10 })));
      Object.assign(p, sim.local(team, how === 'shot' ? { x: side * 2.5, y: 4.1 } : { x: side * 1.9, y: 3 })); sim.s.ball.held = me;
      const rim = sim.rim(team), a = Math.atan2(rim.y - p.y, rim.x - p.x), aim = how === 'shot' ? {} : { x: Math.cos(a), y: Math.sin(a) };
      let shot = null, board = false, score = false;
      for (let t = 0; t < 170 && !score; t++) { sim.step({ ...still(), [me]: { ...idle(), ...(shot ? {} : aim), shoot: !shot && !(p.act.best && p.act.t >= p.act.best) } }); for (const e of sim.events) { if (e.e === 'shot' && !shot) shot = e; if (e.e === 'board' && shot && Math.abs(sim.s.ball.x) < BOARD.half) board = true; if (e.e === 'score') score = true; } if (shot && sim.s.ball.held >= 0) break; }
      if (!shot || (how === 'layup' && shot.kind !== 'layup')) continue;
      n++; bank += shot.bank; say += shot.pct; hit += shot.bank && board; made2 += score; wrong += score !== sim.s.fly.good;
    }
    check(`${how === 'shot' ? 'a shot' : 'a layup'} from the side goes off the board and in, ${ground} court`, n > 12 && bank === n && hit > n * 0.9 && made2 > n * 0.25 && Math.abs(made2 - say) < n * 0.25 && !wrong, `${n} ${bank} banked ${hit} on the board ${made2} in, ${say.toFixed(1)} expected, ${wrong} wrong`);
  }
  {
    const { sim, p } = alone('owl'), at = (x, y) => { Object.assign(p, { x, y }); return sim.banks(p, 'jump'); };
    check('not from ahead, the end line or far away', at(2.4, 4) && at(-2.4, 4) && !at(0, 5) && !at(4, 1.8) && !at(5, 6.5));
  }
  // A jump for the ball is over soon, and nobody flies.
  {
    const air = (k) => { const { sim, me, p } = alone('gorilla'); let n = 0, top = 0; if (k) { sim.s.ball.held = 5; sim.s.side = 1; } for (let t = 0; t < 120; t++) { sim.step({ ...still(), [me]: { ...idle(), shoot: k ? t === 1 : t < 30 } }); if (p.z > 0) n++; top = Math.max(top, p.z); } return [n / HZ, top]; };
    const [secs, top] = air(true), [shot] = air(false);
    check('a jump for the ball takes about two thirds of a second, and is about as high as a good one', secs > 0.5 && secs < 0.75 && top > 1 && top < 1.45, `${secs.toFixed(2)} s, ${top.toFixed(2)} m`);
    check('so is a jump shot', shot > 0.5 && shot < 0.9, `${shot.toFixed(2)} s`);
  }
  // Small and tall.
  {
    const all = HEROES.map((h) => TALL[h]);
    check('everybody has a height, from small guards to tall centers, and looks it', all.every((v) => v >= 155 && v <= 230) && Math.max(...all) - Math.min(...all) > 55 && Math.abs(tall('giraffe') / tall('hamster') - TALL.giraffe / TALL.hamster) < 0.01 && reachOf('giraffe') - reachOf('hamster') > 0.3);
    { const by = HEROES.filter((h) => h !== 'giraffe').sort((a, b) => TALL[a] - TALL[b]).map(armsOf); check('the smaller, the shorter the arms', by.every((v, i) => !i || v >= by[i - 1]) && by[0] < 0.75 && by.at(-1) > 1.05, `${by[0].toFixed(2)} to ${by.at(-1).toFixed(2)}`); }
    const { sim, p } = alone('owl'), q = sim.s.players[4]; Object.assign(q, { x: 0, y: 5.2 }); const by = (h) => { q.hero = h; return sim.odds(p, 'jump'); };
    check('somebody tall is harder to shoot over', by('giraffe') < by('hamster') - 0.01, `${by('giraffe').toFixed(3)} ${by('hamster').toFixed(3)}`);
  }
  // The computer does not open an attack by throwing from far out.
  {
    let soon = 0, later = 0;
    for (let g = 0; g < 24; g++) { const sim = new Sim(g * 31 + 2, lineup(HEROES[(g * 5 + (g >> 3)) % 40], new Rng(g)), [], [0.6, 0.6], { minutes: 2 }); for (let t = 0; t < 9000 && sim.s.phase !== 'over'; t++) { sim.step(); for (const e of sim.events) if (e.e === 'shot' && e.pts === 3) { if (CLOCK.half - sim.s.clock < 2 * HZ) soon++; else later++; } } }
    check('the computer looks for something better before it throws from far out', later > 8 && soon < later * 0.45, `${soon} in the first two seconds, ${later} later`);
  }
  {
    let stolen = 0, blocked = 0, caught = 0, far = 0, stop = 0;
    for (let i = 0; i < 60; i++) {
      const a = alone('badger', i + 1);
      Object.assign(a.sim.s.players[3], { x: 0, y: 5.1, face: Math.PI / 2 });
      for (let t = 0; t < 20; t++) { a.sim.step({ ...still(), 3: { ...idle(), pass: t === 0 } }); stolen += a.sim.events.some((e) => e.e === 'steal'); }
      const b = alone('badger', i + 1);
      Object.assign(b.sim.s.players[5], { x: 0, y: 5.2, skills: [], on: [] });
      for (let t = 0; t < 40; t++) { b.sim.step({ ...still(), [b.me]: { ...idle(), shoot: true }, 5: { ...idle(), shoot: t === 18 } }); const hit = b.sim.events.some((e) => e.e === 'block'); blocked += hit; if (hit) { const e = b.sim.events.find((x) => x.e === 'block'), z = { ...b.sim.s.ball }, held = b.sim.s.still; b.sim.step(still()); stop += e.from === b.me && held === (e.hard ? SWAT : 2) && b.sim.s.ball.x === z.x && b.sim.s.ball.z === z.z && b.sim.s.players[b.me].act.style === 1; caught += b.sim.s.ball.held >= 0; const at = { ...b.sim.s.ball }; for (let k = 0; k < 18; k++) b.sim.step(still()); caught += b.sim.s.ball.held === 5; far += Math.hypot(b.sim.s.ball.x - at.x, b.sim.s.ball.y - at.y) > 1.4; break; } }
    }
    check('steals work, but not always', stolen > 2 && stolen < 45, `${stolen} of 60`);
    check('blocks work, but not always', blocked > 12 && blocked < 58, `${blocked} of 60`);
    check('a hit stops everything for a moment, and throws back whoever had the ball', stop === blocked, `${stop} of ${blocked}`);
    check('a blocked ball is never simply caught, and mostly flies far away', !caught && far > blocked * 0.4 && far < blocked, `${far} of ${blocked}`);
  }
  // Four skills keep the ball of a block: two from shots further out, one at the rim, one from everything.
  {
    const odds = { ...ODDS }; for (const k of Object.keys(ODDS)) ODDS[k] = 1;
    const grip = { ...GRIP }; for (const k of ROLES) GRIP[k] = 1;
    const run = (kit, y = 6, run2 = false) => {
      let hit = 0, kept = 0, sound = 0, fast = 0, safe = 0;
      for (let i = 0; i < 60; i++) {
        const { sim, me, p } = alone('badger', i + 1), q = sim.s.players[5], all = {}; Object.assign(p, { x: 0, y }); q.skills = q.on = kit; Object.assign(q, { x: 0, y: y - 0.8 });
        for (let t = 0; t < 70; t++) {
          sim.step({ ...still(), [me]: { ...idle(), y: run2 ? -1 : 0, shoot: true }, 5: { ...idle(), shoot: run2 ? sim.s.players[me].act.do === 'rush' && p.act.t > p.act.pre - 2 : t === 18 } });
          const e = sim.events.find((x) => x.e === 'block'); if (!e) continue;
          hit++; if (!e.kept) break;
          kept++; sound += sim.s.ball.held === 5 && sim.s.side === q.team && sim.s.score.join() === '0,0' && q.blk === 1 && !sim.events.some((x) => x.e === 'grab' || x.e === 'rebound') && sim.events.some((x) => x.e === 'skill' && x.id === 5);
          fast += q.fast > 100;
          for (let k = 0; k < 40; k++) sim.step(still());
          Object.assign(p, { x: q.x + 0.6, y: q.y }); sim.step({ ...still(), [me]: { ...idle(), pass: true } }); for (let k = 0; k < 12; k++) sim.step(still()); safe += sim.s.ball.held === 5;
          break;
        }
      }
      return { hit, kept, sound, fast, safe };
    };
    // From behind, one's own shot hit away, and a ball on the ground.
    const own = (kit) => { let hit = 0, back = 0; for (let i = 0; i < 60; i++) { const { sim, me, p } = alone('badger', i + 1), q = sim.s.players[5]; q.skills = q.on = []; p.skills = p.on = kit; Object.assign(p, { x: 0, y: 6 }); Object.assign(q, { x: 0, y: 5.2 }); for (let t = 0; t < 40; t++) { sim.step({ ...still(), [me]: { ...idle(), shoot: true }, 5: { ...idle(), shoot: t === 18 } }); if (sim.events.some((e) => e.e === 'block')) { hit++; back += sim.s.ball.held === me && sim.s.side === p.team && p.tried === 1; break; } } } return { hit, back }; };
    const loose = (kit) => { const { sim, p } = alone('badger', 1); p.skills = p.on = kit; sim.s.ball.held = -1; Object.assign(p, { x: 0, y: 6, numb: 0 }); Object.assign(sim.s.ball, { x: 0.75, y: 6, z: 0.2, vx: 0, vy: 0, vz: 0 }); Object.assign(sim.s.fly, { kind: 'loose', pts: 0, touched: true }); sim.step(still()); return sim.s.ball.held === p.id; };
    const behind = (kit) => { const { sim, p } = alone('badger', 1), q = sim.s.players[5]; q.skills = q.on = kit; return sim.keeps(q, 'layup', true); };
    const mine2 = own(['resume']), not = own([]);
    check('a shot that is hit comes back with the right skill', !not.back && mine2.hit > 12 && mine2.back === mine2.hit, JSON.stringify([mine2, not]));
    check('a loose ball is reached from further away with the right skill', loose(['second']) && !loose([]));
    check('from behind it is caught with a skill of its own', behind(['runback']) === 'runback' && behind([]) === null);
    { const r = [['cutin', 'float'], ['mirror', 'jump'], ['skip', 'dunk']].map(([k, kind]) => { const { sim, me, p } = alone('badger', 1), q = sim.s.players[5]; q.skills = q.on = [k]; const which = sim.keeps(q, kind, false), before = sim.odds(q, 'jump'); sim.keep(q, p, true, k); q.on = []; return { which, held: sim.s.ball.held === 5, clear: sim.s.clear, better: sim.odds(q, 'jump') - before > 0.05, kept: q.kept }; }); check('the others: fast passes, better shots, or no need to take it out', r.every((v, i) => v.which === ['cutin', 'mirror', 'skip'][i] && v.held && v.kept === v.which && v.clear === (i === 2) && v.better === (i === 1)), JSON.stringify(r)); }
    const none = run([]), snip = run(['snip']), take = run(['takeover']), box = run(['sandbox']), vault = run(['vault']), rim = [['snip'], ['sandbox'], ['vault']].map((k) => run(k, 3.6, true));
    // That was with a sure grip. As it is, the big ones now and then keep one, and the guards next to never.
    Object.assign(GRIP, grip);
    { const often = (hero) => { const { sim } = alone('badger', 7), q = sim.s.players[5]; Object.assign(q, { hero, role: HERO_OF[hero].role }); q.skills = q.on = ['vault']; let n = 0; for (let i = 0; i < 1000; i++) n += sim.keeps(q, 'layup', false) ? 1 : 0; return n / 1000; }, r = ['fox', 'owl', 'badger', 'rhino', 'gorilla'].map(often);
      check('with the skill too, guards next to never keep a block, and the big ones about every third', r[0] < 0.06 && r[1] < 0.08 && r[2] < 0.2 && r[3] > 0.28 && r[3] < 0.45 && r[4] > 0.28 && r[4] < 0.45, r.join()); }
    Object.assign(ODDS, odds);
    check('with the right skill a block from further out is caught and kept, and the others leave it alone', !none.kept && !box.kept && [snip, take, vault].every((r) => r.hit > 12 && r.kept === r.hit && r.sound === r.kept), JSON.stringify({ none, snip, take, box, vault }));
    check('at the rim it is the other skill', !rim[0].kept && rim[1].kept > 3 && rim[1].kept === rim[1].hit && rim[1].sound === rim[1].kept && rim[2].kept === rim[2].hit, JSON.stringify(rim));
    check('one runs faster after it, and with another nobody steals the ball', take.fast === take.kept && !snip.fast && vault.safe === vault.kept, JSON.stringify({ take, vault }));
  }
  // The clocks.
  {
    const { sim, me } = alone('badger');
    const ev = go(sim, me, CLOCK.half + 90, () => ({}));
    check('twenty seconds without a shot give the ball away', ev.some((e) => e.e === 'late' && e.team === 0) && sim.s.side === 1);
  }
  {
    const { sim, me } = alone('badger');
    sim.s.left = 5; sim.s.score = [4, 4];
    const ev = go(sim, me, 60, () => ({}));
    check('a draw gives one more minute', ev.some((e) => e.e === 'extra') && sim.s.left === OVERTIME && sim.s.phase === 'tip');
    const b = alone('badger');
    b.sim.s.left = 5; b.sim.s.score = [6, 4];
    go(b.sim, b.me, 60, () => ({}));
    check('otherwise the game is over', b.sim.s.phase === 'over' && b.sim.s.winner === 0);
    const c = alone('badger');
    c.sim.s.left = 38; c.sim.s.score = [6, 4];
    const last = go(c.sim, c.me, 60, () => ({ shoot: true }));
    check('a shot in the air at the end still flies', last.some((e) => e.e === 'shot') && c.sim.s.players[c.me].tried === 1);
  }
}

async function page(options, work) {
  const { chromium } = await import('playwright').catch(() => import('/opt/node22/lib/node_modules/playwright/index.mjs'));
  const browser = await chromium.launch();
  const c = await browser.newContext(options);
  const p = await c.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(new URL('../../dist/hoops/index.html', import.meta.url).href);
  await p.waitForSelector('#heroes button');
  await work(p, c);
  check('no errors in the page', !errors.length, errors.join(' '));
  await browser.close();
}
/** Gives the player the ball in an empty corner of the game. */
const ready = (p) => p.evaluate(() => { const s = hoops.sim.s; Object.assign(s, { phase: 'live', wait: 0, side: 0, clear: true, clock: 1200 }); s.players.forEach((q, i) => Object.assign(q, { x: i < s.size ? -7 : 7, y: 10, act: { ...q.act, do: 'free' } })); Object.assign(s.players[hoops.me], { x: 0, y: 7, dribble: 0 }); s.ball.held = hoops.me; });
/** A foe and then a friend get the ball from the air, in the middle of a crowd: what the page says and draws about it. */
const gets = (p) => p.evaluate(async () => {
  const g = hoops.sim, s = g.s, me = s.players[hoops.me], foe = s.players.find((q) => q.team !== me.team), mate = s.players.find((q) => q !== me && q.team === me.team), out = [], rest = () => new Promise((r) => setTimeout(r, 90));
  const take = async (q, by) => {
    Object.assign(s, { phase: 'live', wait: 0, clear: true, clock: 900, left: 9000 }); s.ball.held = -1; Object.assign(s.ball, { x: 0, y: 9, z: 5, vx: 0, vy: 0, vz: 0 }); Object.assign(s.fly, { kind: 'shot', touched: true, pts: 0, good: false, by: by.id });
    await new Promise((r) => { const was = g.step; g.step = function (...a) { was.apply(g, a); g.step = was; g.take(q); r(); }; }); await rest();
    const v = hoops.stage; out.push({ who: v.got.id === q.id && v.got.t < 0.6, says: v.bits.filter((b) => b.word).map((b) => b.word).join('|'), team: (document.querySelector('#top').dataset.ball === 'red') === (q.team === 1), top: document.querySelector('#top').dataset.ball });
  };
  s.side = me.team; await new Promise((r) => setTimeout(r, 120));
  await take(foe, me); await take(mate, foe); await take(mate, me);
  return out;
});
/** A foe's layup is caught by the player with a skill. */
const keeps = (p) => p.evaluate(async () => {
  const g = hoops.sim, s = g.s, me = s.players[hoops.me], foe = s.players.find((q) => q.team !== me.team), v = hoops.stage;
  Object.assign(s, { phase: 'live', wait: 0, clear: true, clock: 900, left: 9000, side: foe.team }); g.give(foe, false); v.bits = [];
  await new Promise((r) => { const was = g.step; g.step = function (...a) { was.apply(g, a); g.step = was; Object.assign(me.act, { do: 'leap', t: 10, style: 1, done: true }); me.z = 1; g.keep(me, foe, true, 'sandbox'); r(); }; }); await new Promise((r) => setTimeout(r, 90));
  return { held: s.ball.held === me.id && s.side === me.team, says: v.bits.filter((b) => b.word).map((b) => b.word).join('|') };
});
const told = (r, def, off) => r.every((v, n) => v.who && v.team && v.says.includes(n < 2 ? def : off)) && r[0].top !== r[1].top && r[1].top === r[2].top;
const mine = (p) => p.evaluate(() => { const q = hoops.sim.s.players[hoops.me]; return { x: q.x, y: q.y, tried: q.tried, act: q.act.do, held: hoops.sim.s.ball.held === hoops.me }; });

/** Has the ball not yet out behind the arc, in the player's own paws and then in a teammate's, and then a basket: what the page says. */
async function outs(p) {
  const put = (mine) => p.evaluate((mine) => {
    const g = hoops.sim, s = g.s, me = s.players[hoops.me], v = hoops.stage;
    Object.assign(s, { phase: 'live', wait: 0, clock: 900, side: me.team }); s.still = 9999;
    s.players.forEach((q, i) => Object.assign(q, { x: -4 + i * 1.6, y: 6, z: 0, vx: 0, vy: 0, act: { ...q.act, do: 'free' } })); Object.assign(me, { x: 1.2, y: 3.2 });
    g.give(mine ? me : s.players.find((q) => q !== me && q.team === me.team), false); s.clear = false;
    globalThis.glows = 0; v.way0 ??= v.way; v.way = function (...a) { globalThis.glows++; return v.way0.apply(v, a); };
  }, mine);
  const r = {};
  await put(true); await p.waitForFunction(() => globalThis.glows > 1); r.own = await p.textContent('#tip');
  await put(false); await p.waitForFunction(() => globalThis.glows > 0); r.mate = await p.textContent('#tip');
  await p.evaluate(() => { hoops.sim.s.clear = true; }); await p.waitForTimeout(80); await p.evaluate(() => { globalThis.glows = 0; hoops.sim.s.clear = true; }); await p.waitForTimeout(80); r.after = await p.evaluate(() => globalThis.glows);
  await p.evaluate(() => { const g = hoops.sim, s = g.s, me = s.players[hoops.me], q = s.players.find((o) => o !== me && o.team === me.team), was = g.step; Object.assign(me, { pts: 6, made: 2, tried: 5 }); g.step = function (...a) { was.apply(g, a); g.step = was; s.ball.held = -1; Object.assign(s.fly, { kind: 'shot', by: me.id, pts: 2, good: true, how: 'layup', helper: q.id }); g.score(); }; });
  await p.waitForSelector('#who', { state: 'visible', timeout: 3000 }); await p.waitForTimeout(60);
  Object.assign(r, await p.evaluate(() => { const b = document.querySelector('#who').getBoundingClientRect(); return { who: document.querySelector('#who').textContent, high: b.height, in: b.left >= 0 && b.right <= innerWidth && b.top >= document.querySelector('#top').getBoundingClientRect().bottom - 1, team: document.querySelector('#who').dataset.team, mine: hoops.sim.s.players[hoops.me].team ? 'red' : 'blue' }; }));
  await p.waitForSelector('#who', { state: 'hidden', timeout: 6000 });
  return r;
}
const outOk = (r) => r.own === '先把球带出三分线' && r.mate.startsWith('到三分线外接球') && r.after === 0, whoOk = (r) => r.who.includes('（你） +2') && r.who.includes('得分 8 · 命中 3/5 · 助攻 ') && r.in && r.high < 50 && r.team === r.mine;

async function keys() {
  await page({ viewport: { width: 1000, height: 640 } }, async (p) => {
    check('40 animals to pick from', await p.locator('#heroes button').count() === 40);
    await p.click('#heroes [data-value=fox]');
    await p.click('[data-tab=skill]');
    check('five skills are taken along', await p.locator('#skills [aria-pressed=true]').count() === 5 && await p.locator('#skills button').count() === 12);
    await p.click('#skills [aria-pressed=false]');
    check('a sixth is not possible', await p.locator('#skills [aria-pressed=true]').count() === 5);
    // From another group as well, and the numbers beside the picture go along.
    const stat = (k) => p.locator(`[data-stat=${k}] b`).textContent().then(Number);
    await p.click('#skills [aria-pressed=true]');
    check('all heads in the list are on pictures of one size', await p.evaluate(() => { const c = [...document.querySelectorAll('#heroes canvas')], r = c.map((x) => x.getBoundingClientRect()); return c.length === 40 && r.every((x) => Math.abs(x.width - r[0].width) < 1 && Math.abs(x.height - r[0].height) < 1); }));
    check('whoever is chosen does something with the ball', await p.waitForFunction(() => hoops.model.now, null, { timeout: 4000 }).then(() => true, () => false));
    const before = await stat('block');
    await p.click('#groups button:nth-child(4)'); check('the new skills for catching blocks can be chosen', await p.locator('#skills button').count() === 12 && (await p.textContent('[data-skill=snip]')).includes('截图'));
    await p.click('#groups button:nth-child(5)'); await p.click('[data-skill=blocker]');
    check('a skill of another position can be taken, and its number grows', await stat('block') === before + 5 && await p.locator('#stats b').count() === 12, `${before} ${await stat('block')}`);
    await p.click('[data-skill=blocker]'); await p.click('#groups button:nth-child(1)'); await p.click('#skills [aria-pressed=false]');
    const [off, on] = await p.evaluate(() => ['true', 'false'].map((v) => document.querySelector(`#skills [aria-pressed=${v}]`).dataset.skill));
    await p.click(`[data-skill=${off}]`); await p.click(`[data-skill=${on}]`);
    // Another court, another number, from the side.
    await p.click('[data-tab=match]');
    await p.click('#grounds button:nth-child(2)'); await p.click('#sizes button:nth-child(3)'); await p.click('#minutes button:nth-child(1)');
    await p.click('#start');
    check('four on a side on a whole court, for two minutes, with the chosen skills', await p.evaluate(([on, off]) => { const s = hoops.sim.s, m = s.players[hoops.me]; return s.ground === 'full' && s.players.length === 8 && s.left === 5400 && m.skills.includes(on) && !m.skills.includes(off) && hoops.stage.look === 'side'; }, [on, off]));
    await ready(p);
    { const a = await p.evaluate(() => hoops.sim.s.players[hoops.me].y); await p.keyboard.down('ArrowRight'); await p.waitForTimeout(300); await p.keyboard.up('ArrowRight'); check('from the side, right is right on the screen', await p.evaluate(() => hoops.sim.s.players[hoops.me].y) > a + 0.4); }
    { const r = await keeps(p); check('a caught block says so, with the skill', r.held && r.says.includes('抓帽！') && r.says.includes('沙盒') && !r.says.includes('抢到球'), JSON.stringify(r)); }
    { const r = await gets(p); check('a small ball marks who has the rebound, and the scoreboard whose ball it is', told(r, '防守篮板', '进攻篮板'), JSON.stringify(r)); }
    await p.keyboard.press('Escape'); await p.click('#leave');
    await p.click('[data-tab=match]'); await p.click('#grounds button:nth-child(1)'); await p.click('#sizes button:nth-child(2)'); await p.click('#start'); await ready(p);
    { const r = await outs(p); check('the arc glows until the ball is out, and a line says what to do', outOk(r), JSON.stringify(r)); check('a basket says who scored and how their game goes, for a moment', whoOk(r), JSON.stringify(r)); }
    await p.keyboard.press('Escape'); await p.click('#leave');
    // A cup: win a game, the next one comes, and it is still there after a reload.
    await p.click('[data-tab=cup]'); await p.click('#cups button:nth-child(1)'); await p.click('#start');
    check('the first cup is two on a side', await p.evaluate(() => hoops.sim.s.players.length === 4));
    const end = (a, b) => p.evaluate(([a, b]) => { const s = hoops.sim.s; Object.assign(s, { phase: 'live', left: 3, score: [a, b] }); s.ball.held = hoops.me; s.players[hoops.me].act.do = 'free'; }, [a, b]);
    await end(9, 3); await p.waitForSelector('#done:not([hidden])', { timeout: 8000 });
    check('the table of the cup is shown after a game', await p.locator('#after .mine').count() >= 2);
    await p.reload(); await p.waitForSelector('#heroes button');
    check('the cup waits', await p.evaluate(() => { document.querySelector('[data-tab=cup]').click(); return !document.querySelector('#anew').hidden && document.querySelectorAll('#tree .mine').length === 2; }));
    await p.click('#start'); await end(9, 3); await p.waitForSelector('#done:not([hidden])', { timeout: 8000 });
    check('and is won with the final', (await p.textContent('#result')).includes('书签杯'), await p.textContent('#result'));
    await p.click('#other');
    // Practice with the keys: what has been done is ticked off, and another part can be had from the pause.
    await p.click('[data-tab=drill]'); await p.click('#drills button:nth-child(1)'); await p.click('#start');
    await p.waitForFunction(() => document.querySelectorAll('#goals div').length >= 6 && !document.querySelector('#clock').textContent.includes(':'), null, { timeout: 5000 }).catch(() => {});
    check('practice has a list of what to do, and no clock', await p.locator('#goals div').count() >= 6 && !(await p.textContent('#clock')).includes(':') && await p.locator('#n-red').isHidden());
    await p.waitForTimeout(900); await p.keyboard.down('d'); await p.waitForTimeout(1150); await p.keyboard.up('d');
    check('a shot is ticked off', await p.locator('#goals .did[data-goal=jump]').count() === 1, await p.textContent('#goals'));
    await p.keyboard.press('Escape'); await p.click('#drills2 button:nth-child(3)');
    check('from the pause to another part', await p.evaluate(() => hoops.mode === 'play' && hoops.sim.s.drill === 'defend' && hoops.sim.s.side === 1));
    await p.keyboard.press('Escape'); await p.click('#leave');
    await p.evaluate(() => { localStorage.removeItem('hoops'); });
    await p.reload(); await p.waitForSelector('#heroes button');
    await p.click('#heroes [data-value=fox]');
    await p.click('[data-tab=match]'); await p.click('#grounds button:nth-child(1)'); await p.click('#sizes button:nth-child(2)');
    await p.click('#start');
    check('the picked animal is on the court', await p.evaluate(() => hoops.sim.s.players[hoops.me].hero === 'fox' && hoops.sim.s.players[hoops.me].team === 0));
    await ready(p);
    await p.keyboard.down('ArrowRight'); await p.waitForTimeout(300); await p.keyboard.up('ArrowRight');
    check('the arrows move', (await mine(p)).x > 0.4);
    await ready(p); await p.evaluate(() => { const s = hoops.sim.s, q = s.players[hoops.me ? 0 : 1]; s.ball.held = q.id; });
    await p.keyboard.press('d', { delay: 50 });
    await p.evaluate(() => { const g = hoops.sim, s = g.s, q = s.players[hoops.me ? 0 : 1]; s.ball.held = q.id; g.send(q, s.players[hoops.me]); });
    check('D before the ball comes shoots on the catch', await p.waitForFunction(() => hoops.sim.s.players[hoops.me].act.do === 'shot', null, { timeout: 3000 }).then(() => true, () => false));
    await p.waitForTimeout(700); await ready(p);
    for (const k of ['ArrowLeft', 'ArrowRight']) { await p.keyboard.down(k); await p.waitForTimeout(70); if (k === 'ArrowLeft') await p.keyboard.up(k); }
    await p.keyboard.down('a'); await p.waitForTimeout(60); await p.keyboard.up('a'); await p.keyboard.up('ArrowRight');
    { const w = await p.evaluate(() => { const m = hoops.sim.s.players[hoops.me]; return [m.act.how, m.act.do, m.flicks.join()]; }); check('left, right and A is another move than A alone', w[0] === 'behind', w.join(' ')); }
    await ready(p); await p.evaluate(() => { const s = hoops.sim.s; s.side = 1; s.ball.held = s.size; });
    await far(p); await p.keyboard.down('w'); await p.waitForTimeout(80);
    check('W boxes out away from the ball, and the bar below says so', await p.evaluate(() => hoops.sim.s.players[hoops.me].pose) === 'box' && (await p.textContent('#keys')).includes('卡位'));
    await p.keyboard.up('w');
    await ready(p); await p.keyboard.down('ArrowRight'); await p.keyboard.down('d');
    check('an arrow to the side and D is a shot to that side', await p.waitForFunction(() => { const a = hoops.sim.s.players[hoops.me].act; return a.do === 'shot' && a.kind === 'side'; }, null, { timeout: 3000 }).then(() => true, () => false));
    await p.keyboard.up('d'); await p.keyboard.up('ArrowRight'); await p.waitForTimeout(700);
    await flier(p); await p.keyboard.down('ArrowUp'); await p.keyboard.press('d', { delay: 120 }); await p.waitForTimeout(250); await p.keyboard.press('d', { delay: 50 }); await p.keyboard.up('ArrowUp');
    check('D again in a dunk makes it a layup with the other paw', await turned(p), await p.evaluate(() => globalThis.turned)); await p.waitForTimeout(1000);
    await missed(p); await p.waitForTimeout(560); await p.keyboard.press('d', { delay: 40 }); await p.waitForTimeout(60); await p.keyboard.press('d', { delay: 40 });
    check('D twice under a miss taps it back in', await tipped(p)); await p.waitForTimeout(900);
    for (const key of ['Space', 'ShiftLeft']) {
      await ready(p);
      await p.keyboard.down(key); await p.keyboard.down('ArrowRight'); await p.waitForTimeout(350);
      const r = await p.evaluate(() => { const m = hoops.sim.s.players[hoops.me]; return [m.run, m.wind]; });
      await p.keyboard.up('ArrowRight'); await p.keyboard.up(key);
      check(`${key} runs flat out`, r[0] && r[1] < 150 && (await p.textContent('#keys')).includes('空格'), r.join());
    }
    await ready(p);
    await p.keyboard.down('d'); await p.waitForTimeout(1150); await p.keyboard.up('d');
    check('D shoots', (await mine(p)).tried === 5);
    await ready(p);
    await p.keyboard.press('s'); await p.waitForTimeout(100);
    check('S passes', !(await mine(p)).held);
    await p.keyboard.press('Escape');
    const t = await p.evaluate(() => hoops.sim.s.tick);
    await p.waitForTimeout(150);
    check('Escape stops the game', await p.evaluate(() => hoops.mode === 'paused') && t === await p.evaluate(() => hoops.sim.s.tick));
    await p.click('#pause [data-opens=settings]'); await p.click('#settings .keyset'); await p.keyboard.press('Escape');
    await p.click('#on');
    await ready(p);
    await p.keyboard.down('j'); await p.waitForTimeout(1150); await p.keyboard.up('j');
    check('the other set of keys works', (await mine(p)).tried === 6 && await p.locator('#keys kbd').first().textContent() === 'J');
    await p.evaluate(() => { const s = hoops.sim.s; Object.assign(s, { phase: 'live', left: 3, score: [9, 3] }); s.ball.held = hoops.me; s.players[hoops.me].act.do = 'free'; });
    await p.waitForSelector('#done:not([hidden])', { timeout: 8000 });
    { const r = await p.evaluate(() => JSON.parse(localStorage.getItem('scores'))?.rounds.at(-1)); check('the round is on the scoreboard', r?.g === 'hoops' && ['won', 'lost', 'draw', 'done'].includes(r.r), JSON.stringify(r)); }
    check('the end shows six players', await p.locator('#table tr').count() === 7 && (await p.textContent('#final')).startsWith('9'));
    await p.click('#again');
    check('and another game starts', await p.evaluate(() => hoops.mode === 'play' && hoops.sim.s.score[0] === 0));
  });
}

async function touch() {
  await page({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }, async (p, c) => {
    check('the whole title fits on a phone', await p.evaluate(() => document.querySelector('#title').scrollHeight <= innerHeight + 1 && document.querySelector('#start').getBoundingClientRect().bottom <= innerHeight));
    check('all heads are as big as one another on a phone too', await p.evaluate(() => { const r = [...document.querySelectorAll('#heroes canvas')].map((c) => c.getBoundingClientRect()); return r.length === 40 && r[0].width > 15 && r.every((x) => Math.abs(x.width - r[0].width) < 1 && Math.abs(x.height - r[0].height) < 1); }));
    await p.tap('[data-tab=skill]'); await p.tap('#skills [aria-pressed=true]');
    check('skills can be tapped', await p.locator('#skills [aria-pressed=true]').count() === 4);
    await p.tap('#start');
    const cdp = await c.newCDPSession(p);
    const send = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    const mid = async (id) => { const b = await p.locator(id).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
    const [stick, shoot, pass] = [await mid('#stick'), await mid('#b-shoot'), await mid('#b-pass')];
    await ready(p);
    await send('touchStart', { ...stick, id: 1 });
    await send('touchMove', { x: stick.x + 50, y: stick.y, id: 1 });
    await p.waitForTimeout(300);
    check('the stick moves', (await mine(p)).x > 0.4);
    await send('touchStart', { x: stick.x + 50, y: stick.y, id: 1 }, { ...shoot, id: 2 });
    await p.waitForTimeout(1150);
    check('the other thumb shoots at the same time', (await mine(p)).tried === 1);
    await send('touchEnd');
    await ready(p);
    const early = await mid('#b-shoot');
    await p.evaluate(() => { const s = hoops.sim.s; s.ball.held = hoops.me ? 0 : 1; }); await p.waitForTimeout(60);
    await send('touchStart', { ...early, id: 3 }); await p.waitForTimeout(60); await send('touchEnd');
    await p.evaluate(() => { const g = hoops.sim, s = g.s, q = s.players[hoops.me ? 0 : 1]; s.ball.held = q.id; g.send(q, s.players[hoops.me]); });
    check('the shoot button before the ball comes shoots on the catch', await p.waitForFunction(() => hoops.sim.s.players[hoops.me].act.do === 'shot', null, { timeout: 3000 }).then(() => true, () => false));
    await p.waitForTimeout(700); await ready(p);
    const move = await mid('#b-move');
    await send('touchStart', { ...stick, id: 1 });
    for (const x of [-50, 50]) { await send('touchMove', { x: stick.x + x, y: stick.y, id: 1 }); await p.waitForTimeout(70); }
    await send('touchStart', { x: stick.x + 50, y: stick.y, id: 1 }, { ...move, id: 2 }); await p.waitForTimeout(60);
    check('left and right on the stick, then the move button: a move of its own', await p.evaluate(() => hoops.sim.s.players[hoops.me].act.how) === 'behind');
    await send('touchEnd');
    await ready(p);
    const box = await mid('#b-guard');
    await p.evaluate(() => { const s = hoops.sim.s; s.side = 1; s.ball.held = s.size; });
    await far(p); await send('touchStart', { ...box, id: 4 }); await p.waitForTimeout(80);
    check('the guard button boxes out away from the ball', await p.evaluate(() => hoops.sim.s.players[hoops.me].pose) === 'box' && (await p.textContent('#b-guard')) === '卡位');
    await send('touchEnd');
    await ready(p);
    await send('touchStart', { ...stick, id: 1 }); await send('touchMove', { x: stick.x - 50, y: stick.y, id: 1 }); await send('touchStart', { x: stick.x - 50, y: stick.y, id: 1 }, { ...(await mid('#b-shoot')), id: 2 });
    check('the stick to the side and the shoot button is a shot to that side', await p.waitForFunction(() => { const a = hoops.sim.s.players[hoops.me].act; return a.do === 'shot' && a.kind === 'side'; }, null, { timeout: 3000 }).then(() => true, () => false));
    await send('touchEnd'); await p.waitForTimeout(700); await ready(p);
    await flier(p); { const up = { x: stick.x, y: stick.y - 50, id: 1 }, s2 = { ...(await mid('#b-shoot')), id: 2 }; await send('touchStart', { ...stick, id: 1 }); await send('touchMove', up); await send('touchStart', up, s2); await p.waitForTimeout(110); await send('touchEnd'); await p.waitForTimeout(240); await send('touchStart', s2); await p.waitForTimeout(60); await send('touchEnd'); }
    check('the shoot button again in a dunk makes it a layup with the other paw', await turned(p), await p.evaluate(() => globalThis.turned)); await p.waitForTimeout(1000); await ready(p);
    await missed(p); await p.waitForTimeout(560); for (let i = 0; i < 2; i++) { await send('touchStart', { ...(await mid('#b-shoot')), id: 2 }); await p.waitForTimeout(40); await send('touchEnd'); await p.waitForTimeout(60); }
    check('the shoot button twice under a miss taps it back in', await tipped(p)); await p.waitForTimeout(900); await ready(p);
    const run = await mid('#b-run');
    await send('touchStart', { ...stick, id: 1 }); await send('touchMove', { x: stick.x + 50, y: stick.y, id: 1 });
    await send('touchStart', { x: stick.x + 50, y: stick.y, id: 1 }, { ...run, id: 2 });
    await p.waitForTimeout(300);
    check('the run button makes it faster', await p.evaluate(() => hoops.sim.s.players[hoops.me].run) && (await p.textContent('#b-run')) === '加速');
    await send('touchEnd');
    await ready(p);
    await p.waitForTimeout(60);
    await send('touchStart', { ...pass, id: 3 }); await send('touchEnd');
    await p.waitForTimeout(120);
    check('the pass button passes', !(await mine(p)).held);
    await p.waitForTimeout(900);
    check('the buttons say what they do now', (await p.textContent('#b-pass')) !== '传' || (await mine(p)).held, await p.textContent('#b-pass'));
    { const r = await keeps(p); check('on a phone too: a caught block says so', r.held && r.says.includes('抓帽！') && r.says.includes('沙盒') && !r.says.includes('抢到球'), JSON.stringify(r)); }
    { const r = await gets(p); check('on a phone too: who has the rebound, and whose ball it is', told(r, '防守篮板', '进攻篮板'), JSON.stringify(r)); }
    { const r = await outs(p); check('on a phone too: the arc glows until the ball is out', outOk(r), JSON.stringify(r)); check('on a phone too: who scored', whoOk(r), JSON.stringify(r)); }
    await p.tap('#hold'); await p.tap('#leave');
    await p.tap('[data-tab=drill]'); await p.tap('#drills button:nth-child(1)'); await p.tap('#start');
    await p.waitForTimeout(900); await send('touchStart', { ...shoot, id: 4 }); await p.waitForTimeout(1150); await send('touchEnd');
    check('practice by touch: three things to do next, named like the buttons', await p.locator('#goals div').count() === 3 && !await p.locator('#goals [data-goal=jump]').count() && (await p.textContent('#goals')).includes('投'), await p.textContent('#goals'));
    await p.tap('#hold');
    check('the pause button stops the game', await p.evaluate(() => hoops.mode === 'paused'));
  });
}

/** All five languages, on the smallest phones: nothing left in Chinese, nothing cut off, and a way back to the list of games. */
async function languages() {
  const { chromium } = await import('playwright').catch(() => import('/opt/node22/lib/node_modules/playwright/index.mjs'));
  const browser = await chromium.launch();
  const html = readFileSync('dist/hoops/index.html', 'utf8');
  await Promise.all(['zh-CN', 'en', 'fr', 'de', 'pt-BR'].map(async (lang) => {
    const file = `dist/hoops/test-${lang}.html`;
    writeFileSync(file, html.replace('lang="zh-CN"', `lang="${lang}" data-hall="games.html"`));
    const wrong = new Set();
    for (const viewport of [{ width: 667, height: 320 }, { width: 360, height: 640 }]) {
      const c = await browser.newContext({ viewport, hasTouch: true, isMobile: true });
      const p = await c.newPage();
      p.on('pageerror', (e) => wrong.add(e.message));
      await p.goto(new URL(`../../${file}`, import.meta.url).href);
      await p.waitForSelector('#heroes button');
      const look = async (where) => {
        for (const w of await p.evaluate((zh) => {
          const out = [];
          if (!zh && /[\u3000-\u9fff\uff00-\uffef]/.test(document.body.innerText)) out.push('Chinese');
          const seen = (e) => e.getBoundingClientRect().width > 0;
          for (const e of document.querySelectorAll('[data-page]:not([hidden]), #title')) if (seen(e) && e.scrollHeight > e.clientHeight + 1) out.push(`too long by ${e.scrollHeight - e.clientHeight}: ${e.id}`);
          for (const e of document.querySelectorAll('[data-page] button, .mn-tabs button, #kit span, #stats b, #groups button')) if (seen(e) && e.scrollWidth > e.clientWidth + 1) out.push(`too wide: ${e.textContent}`);
          for (const e of document.querySelectorAll('.mn-panel :is(h1,h2,p,button,a,td,th,kbd,b), #pad [data-b], #tip')) { const r = e.getBoundingClientRect(); if (seen(e) && (r.left < -1 || r.right > innerWidth + 1)) out.push(`cut: ${e.textContent}`); }
          const round = [...document.querySelectorAll('#stick, #pad [data-b]')].filter(seen).map((e) => { const r = e.getBoundingClientRect(); return [e.id, r.x + r.width / 2, r.y + r.height / 2, r.width / 2]; });
          for (const [i, a] of round.entries()) for (const b of round.slice(i + 1)) if (Math.hypot(a[1] - b[1], a[2] - b[2]) < a[3] + b[3]) out.push(`over one another: ${a[0]} ${b[0]}`);
          const panel = document.querySelector('.mn-panel:not([hidden])');
          if (panel && ![...panel.querySelectorAll('a.hall')].some((a) => seen(a) && a.getAttribute('href') === 'games.html')) out.push('no way back');
          return out;
        }, lang === 'zh-CN')) wrong.add(`${where} ${viewport.width}: ${w}`);
      };
      for (const t of ['hero', 'skill', 'match', 'cup', 'drill']) { await p.tap(`[data-tab=${t}]`); if (t === 'cup') await p.tap('#cups button:nth-child(2)'); await look(t); }
      await p.tap('[data-tab=match]');
      await p.tap('#grounds button:nth-child(1)');
      await p.tap('#start');
      await p.waitForTimeout(100);
      await ready(p);
      await p.waitForTimeout(60);
      await look('game');
      await p.tap('#hold');
      await look('pause');
      await p.tap('#on');
      await p.evaluate(() => { const s = hoops.sim.s; Object.assign(s, { phase: 'live', left: 3, score: [9, 3] }); s.ball.held = hoops.me; s.players[hoops.me].act.do = 'free'; });
      await p.waitForSelector('#done:not([hidden])', { timeout: 8000 });
      await look('end');
      await c.close();
    }
    rmSync(file);
    check(`${lang}: all in its language, all on the screen`, !wrong.size, [...wrong].join(' | '));
  }));
  await browser.close();
}

for (const [name, run] of Object.entries({ rules, keys, touch, words: languages })) if (!only || only === name) await run();
console.log(bad ? `${bad} failed` : 'all good');
process.exit(bad ? 1 : 0);
