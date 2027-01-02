// The side-scroller: the rules on their own, then the page with a keyboard and on an emulated phone.
// Needs `bun build.mjs --closeall` first. `rules`, `keys`, `touch` or `words` runs one part.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

mkdirSync('dist/out', { recursive: true });
let failures = 0;
const only = process.argv[2];
const part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };
const bundle = await build({ stdin: { contents: "export * from './games/closeall/src/sim'; export * from './games/closeall/src/data'; export * from './games/closeall/src/kits'; export * from './games/closeall/src/looks';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Sim, idle, HEROES, ENERGY, HZ, STRETCHES, TRIES, STATS, left, KITS, LOOKS, PICS, BOOST, SLIP } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));

/** The player alone with one foe that only stands there, `gap` in front and `deep` nearer to the camera. */
function duel(hero = 'badger', gap = 80, deep = 0, kind = 'video') {
  const sim = new Sim(3, [hero]);
  sim.s.bodies = sim.s.bodies.filter((b) => b.kind !== 'box');
  const a = sim.me;
  Object.assign(a, { x: 1000, y: 150, energy: 100 });
  Object.assign(sim.s, { locked: true, wave: 0, wait: 1e9 });
  const b = sim.body(1, kind, 1000 + gap, 150 + deep);
  Object.assign(b, { inside: true, hp: 500, max: 500 });
  return { sim, a, b };
}
/** Holds something for some ticks. Foes are kept from acting unless `alive`. */
function press(sim, input = {}, ticks = 1, alive = false) {
  const events = [];
  for (let i = 0; i < ticks; i++) {
    if (!alive) for (const f of sim.foes()) if (f.act.do === 'free') f.lag = Math.max(f.lag, 2);
    sim.step({ ...idle(), ...input });
    events.push(...sim.events);
  }
  return events;
}
const tap = (sim, input, rest = 12) => [...press(sim, input, 2), ...press(sim, {}, rest)];

if (part('rules')) {
  {
    const { sim, b } = duel();
    tap(sim, { hit: true });
    check('a blow hurts', b.hp < 500 && b.act.do !== 'thrown', `${(500 - b.hp).toFixed(1)}`);
    const seen = [];
    for (let i = 0; i < 260; i++) seen.push(...press(sim, { hit: i % 6 < 3 }, 1));
    check('the last of a row throws', seen.some((e) => e.e === 'hit' && e.big) && seen.some((e) => e.e === 'fell'));
    check('and all count as one combo', sim.me.score.best >= 4, sim.me.score.best);
  }
  {
    const near = duel('badger', 80, 30); tap(near.sim, { hit: true });
    const far = duel('badger', 80, 130); tap(far.sim, { hit: true });
    check('depth counts: beside hits, far behind does not', near.b.hp < 500 && far.b.hp === 500);
    const behind = duel('badger', -90); tap(behind.sim, { hit: true });
    check('nobody hits backwards', behind.b.hp === 500);
  }
  for (const hero of HEROES) {
    const { sim, a, b } = duel(hero, 110);
    const seen = tap(sim, { trick: true }, 90);
    check(`${hero}: the trick hits`, seen.some((e) => e.e === 'hit' && e.id === b.id), `${(500 - b.hp).toFixed(0)}`);
    const key = 100 - Math.min(...[a.energy]);
    const by = duel(hero, 110);
    press(by.sim, { y: 1 }, 4); press(by.sim, { x: 1 }, 3);
    const moved = press(by.sim, { x: 1, hit: true }, 2);
    check(`${hero}: down, forward, blow is the same trick for half`, moved.some((e) => e.e === 'move' && e.trick === 'forward') && 100 - by.a.energy <= ENERGY.cost.forward * ENERGY.move + 1 && key > 0, `${(100 - by.a.energy).toFixed(0)} energy`);
  }
  // ---- everybody fights in their own way, and one blow flows into the next
  {
    const all = HEROES.flatMap((h) => PICS[h].map((n) => readFileSync(`${h === 'badger' ? 'shared/assets/player' : `shared/assets/heroes/${h}`}/fight-${n}.png`).toString('base64')));
    check('every picture of a blow is there, and no two are the same', new Set(all).size === all.length, `${all.length}`);
    check('every blow has a look', HEROES.every((h) => [...KITS[h].chain.map((_, i) => `chain${i}`), ...KITS[h].air.map((_, i) => `air${i + 1}`), 'lift', 'rush', 'dive'].every((n) => LOOKS[h][n])));
    const same = HEROES.flatMap((h, i) => HEROES.slice(i + 1).flatMap((o) => KITS[h].chain.filter((m) => KITS[o].chain.some((q) => JSON.stringify(q) === JSON.stringify(m)))));
    check('no hero has a blow of another', !same.length);
  }
  /** Taps all the time; `how` adds to it. Stops when the foe lies on the ground. */
  const mash = (hero, how = () => ({}), kind = 'popup', most = 900) => {
    const { sim, a, b } = duel(hero, 90, 0, kind);
    b.hp = b.max = 5000;
    const out = { hits: [], did: [], events: [], ticks: 0, sim, a, b };
    for (let i = 0; i < most; i++) {
      out.events.push(...press(sim, { hit: i % 6 < 2, ...how(a, i) }));
      if (sim.events.some((e) => e.e === 'hit' && e.id === b.id)) out.hits.push(i);
      if (out.did.at(-1) !== a.act.do + a.act.n) out.did.push(a.act.do + a.act.n);
      out.ticks = i;
      if (sim.events.some((e) => e.e === 'fell' && e.id === b.id)) break;
    }
    out.gap = Math.max(...out.hits.slice(1).map((t, i) => t - out.hits[i]));
    return out;
  };
  const above = (a) => ({ y: a.act.do === 'chain' && a.act.n >= 1 ? -1 : 0 });
  for (const hero of HEROES) {
    const row = mash(hero);
    const n = KITS[hero].chain.length;
    const first = row.did.slice(row.did.indexOf('chain0'), row.did.indexOf('chain0') + n);
    const gap = Math.max(...row.hits.slice(1, n).map((t, i) => t - row.hits[i]));
    check(`${hero}: only tapping plays the whole row, without a stop`, first.join() === Array.from({ length: n }, (_, i) => `chain${i}`).join() && gap <= 24 && !row.events.some((e) => e.e === 'hit' && e.id === row.a.id), `${n} blows, at most ${gap} ticks between two`);
    const up = mash(hero, above);
    const air = up.did.filter((d) => /^air[1-9]/.test(d)).length;
    check(`${hero}: up throws high, and tapping on goes after`, up.did.includes('lift0') && up.events.some((e) => e.e === 'chase') && air >= KITS[hero].air.length && up.sim.me.score.best >= 6, `${up.sim.me.score.best} in a row`);
    const down = mash(hero, (a) => ({ y: above(a).y || (a.act.do === 'air' && a.act.n > 1 ? 1 : 0) }));
    check(`${hero}: from the air down on the ground`, down.did.some((d) => d.startsWith('dive')));
    check(`${hero}: whoever is in the air comes down in the end`, [row, up, down].every((o) => o.ticks < 600), [row, up, down].map((o) => o.ticks).join());
    const special = duel(hero); special.b.hp = 5000;
    press(special.sim, { hit: true }, 2); press(special.sim, {}, 7);
    const during = special.a.act.do; press(special.sim, { trick: true, y: -1 }, 2); press(special.sim, {}, 10);
    check(`${hero}: a blow that landed goes straight into a special`, during === 'chain' && special.a.act.do === 'up', `${during} ${special.a.act.do}`);
  }
  {
    const wall = duel('kangaroo', 90, 0, 'popup'); wall.b.hp = 5000; wall.a.x = left(0) + 1600 - 330; wall.b.x = wall.a.x + 90;
    const seen = []; for (let i = 0; i < 120; i++) seen.push(...press(wall.sim, { hit: i % 6 < 2 }));
    check('the edge sends them back', seen.filter((e) => e.e === 'wall').length === 1);
    const floor = mash('kangaroo', above);
    check('the ground sends them up again, once', floor.events.filter((e) => e.e === 'floor').length === 1);
    const { sim, a, b } = duel('gorilla', 100, 0, 'popup'); b.hp = 5000;
    press(sim, { y: -1, trick: true }, 2); press(sim, {}, 20);
    const held = b.z; const seen2 = press(sim, {}, 60);
    check('the gorilla lifts somebody and comes down with them', held > 60 && seen2.some((e) => e.e === 'boom') && b.hp < 5000 - 30, `${held.toFixed(0)} up`);
    const mole = duel('badger', 300, 0, 'popup'); mole.b.hp = 5000;
    press(mole.sim, { y: 1, trick: true }, 2); press(mole.sim, {}, 14); const under = mole.a.act.n === 1 && mole.a.safe > 0; const s3 = press(mole.sim, {}, 40);
    check('the badger comes out under somebody far away', under && s3.some((e) => e.e === 'hit' && e.id === mole.b.id));
    const mail = duel('fox', 60, 0, 'popup'); mail.b.hp = 5000; const from = mail.a.x;
    press(mail.sim, { y: 1, trick: true }, 2); const s4 = press(mail.sim, {}, 70);
    check('the fox leaves a letter that goes off', mail.a.x < from - 80 && s4.some((e) => e.e === 'boom' && e.what === 'mail') && mail.b.hp < 5000);
    const head = duel('kangaroo', 60, 0, 'popup'); head.b.hp = 5000;
    press(head.sim, { jump: true }, 2); press(head.sim, {}, 14); press(head.sim, { y: 1, hit: true }, 2); const s5 = press(head.sim, {}, 30);
    check('the kangaroo jumps off a head again', s5.some((e) => e.e === 'hit') && head.a.hops >= 1 && head.a.z > 0, `${head.a.hops}`);
    const boss = duel('gorilla', 120, 0, 'boss'); boss.b.hp = 5000; press(boss.sim, { y: -1, trick: true }, 2); press(boss.sim, {}, 30);
    check('nobody lifts the boss', boss.b.z === 0 && boss.b.hp < 5000);
  }
  // Gathering strength, overclocking, and everything at once.
  {
    const alone = duel('badger', 700); alone.a.energy = 0;
    const seen = press(alone.sim, { hit: true }, 150); const gathered = alone.a.energy;
    check('holding the blow gathers energy', alone.a.act.do === 'charge' && gathered > 70 && seen.some((e) => e.e === 'bar'), gathered.toFixed(0));
    press(alone.sim, {}, 2); check('letting go ends it', alone.a.act.do === 'free');
    press(alone.sim, { hit: true }, 60); alone.sim.strike(alone.b, alone.a, { dmg: 5, push: 0, lift: 0, stun: 20, stop: 0 }, 1); press(alone.sim, { hit: true }, 1);
    check('and so does being hit', alone.a.act.do === 'hurt', alone.a.act.do);
    alone.a.energy = 60; alone.sim.begin(alone.a, 'free'); alone.a.pad.early = {};
    check('one bar is too little', press(alone.sim, { over: true }, 2).some((e) => e.e === 'empty') && !alone.a.boost);
    const { sim, a, b } = duel('badger', 120, 0, 'popup'); a.energy = 150;
    const ev = press(sim, { over: true }, 2); press(sim, {}, 24);
    check('two bars overclock, and push away whoever is near', ev.some((e) => e.e === 'over') && a.energy === 50 && a.boost > 380 && b.x > 1180, `${a.boost} ${b.x.toFixed(0)}`);
    const flow = duel('badger', 90, 0, 'popup'); flow.a.energy = 150; flow.b.hp = 5000;
    for (let i = 0; i < 60 && !(flow.a.act.do === 'chain' && flow.a.act.n === 2 && flow.a.act.ok); i++) press(flow.sim, { hit: i % 6 < 2 });
    const best = flow.sim.me.score.combo; press(flow.sim, { over: true }, 2);
    for (let i = 0; i < 70; i++) press(flow.sim, { hit: i % 6 < 2 });
    check('in the middle of a row the row goes on', flow.a.boost > 0 && flow.sim.me.score.combo > best + 5, `${best} to ${flow.sim.me.score.combo}`);
    for (let i = 0; i < BOOST.time + 60; i++) press(flow.sim, {});
    check('it ends by itself', flow.a.boost === 0);
  }
  for (const hero of HEROES) {
    // The same special with and without, against the same three.
    const hurt = (y, boost) => { const { sim, a, b } = duel(hero, 100, 0, 'popup'); const all = [b, sim.body(1, 'popup', 1190, 170), sim.body(1, 'popup', 1290, 130)]; for (const f of all) Object.assign(f, { inside: true, hp: 5000, max: 5000 }); a.energy = 100; a.boost = boost; press(sim, { trick: true, y }, 2); const [energy, left] = [a.energy, a.boost]; press(sim, {}, 160); return { dmg: all.reduce((n, f) => n + 5000 - f.hp, 0), energy, left }; };
    const pairs = [0, -1, 1].map((y) => [hurt(y, 0), hurt(y, 400)]);
    check(`${hero}: overclocked, every special does more and costs time, not energy`, pairs.every(([p, x]) => x.dmg > p.dmg * 1.3 && p.energy < 80 && x.energy >= 100 && x.left < 350), pairs.map(([p, x]) => `${p.dmg | 0}/${x.dmg | 0}`).join(' '));
    const give = (boost) => { const { sim, a, b } = duel(hero, 160, 0, 'popup'); const far = sim.body(1, 'popup', 1500, 60); const boss = sim.body(1, 'boss', 1300, 200); for (const f of [b, far, boss]) Object.assign(f, { inside: true, hp: 5000, max: 5000 }); a.boost = boost; const ev = press(sim, { over: true }, 2, true); const hp = a.hp; ev.push(...press(sim, {}, 150, true)); return { dmg: [b, far, boss].map((f) => 5000 - f.hp), ev, a, safe: a.hp === hp }; };
    const [full, half] = [give(400), give(120)];
    check(`${hero}: once more gives everything at once, to all of them`, full.ev.some((e) => e.e === 'load') && full.dmg.every((d) => d > 60) && full.dmg[2] > half.dmg[2] * 1.4 && full.a.boost === 0 && full.a.z === 0 && ['free', 'hurt', 'thrown', 'load'].includes(full.a.act.do) && full.safe, `${full.dmg.map((d) => d | 0)} / ${half.dmg.map((d) => d | 0)}`);
  }
  {
    const { sim, a } = duel(); press(sim, { y: 1, jump: true }, 2); press(sim, { y: 1 }, 12);
    check('up or down and jump is a step to the side', a.z === 0 && a.y > 210, a.y.toFixed(0));
    const run = duel(); press(run.sim, { x: 1, y: 1, jump: true }, 6); check('running it is still a jump', run.a.act.do === 'air');
    const near = duel('badger', 80, 0, 'popup'); const more = [near.sim.body(1, 'popup', 1200, 200), near.sim.body(1, 'popup', 1330, 190)]; for (const f of more) Object.assign(f, { inside: true, hp: 500 });
    press(near.sim, { y: 1, jump: true }, 2); const hp = near.a.hp;
    near.sim.strike(near.b, near.a, { dmg: 9, push: 100, lift: 0, stun: 20, stop: 5 }, -1);
    const slow = near.sim.s.laggy; const missed = near.a.hp === hp; press(near.sim, {}, 4); press(near.sim, { hit: true, x: 1 }, 2); const s6 = press(near.sim, {}, 20);
    check('in the nick of time it slows them, and the next blow goes through the whole row', missed && slow >= SLIP.slow && s6.filter((e) => e.e === 'hit').length >= 3 && near.a.x > 1300, `${s6.filter((e) => e.e === 'hit').length} hit, at ${near.a.x.toFixed(0)}`);
  }
  {
    const up = duel(); press(up.sim, { y: -1, trick: true }, 2); const a = press(up.sim, {}, 30);
    const down = duel(); press(down.sim, { y: 1, trick: true }, 2); const b = press(down.sim, {}, 50);
    check('up throws into the air, down shakes the ground', a.some((e) => e.e === 'hit' && e.big) && b.some((e) => e.e === 'boom' && e.what === 'slam'));
    const none = duel(); none.a.energy = 0; const c = tap(none.sim, { trick: true });
    check('no energy, no trick', c.some((e) => e.e === 'empty') && none.b.hp === 500);
    const both = duel('badger', -70); const hp = both.a.hp; press(both.sim, { hit: true, jump: true }, 2); press(both.sim, {}, 20);
    check('blow and jump together push all around away', both.b.hp < 500 && both.a.hp < hp);
    const late = duel('badger', -70); press(late.sim, { hit: true }, 4); press(late.sim, { hit: true, jump: true }, 2);
    check('also when jump comes a moment later', late.a.act.do === 'burst');
  }
  {
    const { sim, a } = duel('badger', 400);
    sim.s.bag = ['coffee', 'lag', 'cut']; a.hp = 40;
    press(sim, { swap: true }, 2); press(sim, {}, 2);
    check('items can be changed round', sim.s.bag.join() === 'lag,cut,coffee');
    press(sim, { item: true }, 2); press(sim, {}, 20);
    check('lag slows', sim.s.laggy > 0 && sim.s.bag.length === 2);
    press(sim, { item: true }, 2); press(sim, {}, 20);
    check('a cut hits everybody', sim.foes()[0].hp < 500);
    press(sim, { item: true }, 2); press(sim, {}, 20);
    check('coffee heals', a.hp > 60 && !sim.s.bag.length);
  }
  {
    const { sim, b } = duel('badger', 300, 0, 'popup');
    const seen = press(sim, {}, 60 * 8, true);
    const at = (n) => seen.findIndex((e) => e.e === n);
    check('foes show what is coming before it comes', at('wind') >= 0 && seen.findIndex((e) => e.e === 'hit' && e.by === b.id) > at('wind'));
  }
  {
    const sim = new Sim(5, ['fox', 'badger', 'gorilla'], 1, 0.6);
    const locked = [];
    while (!sim.s.over && sim.s.tick < 15 * 60 * HZ) { sim.step(); if (sim.events.some((e) => e.e === 'locked')) locked.push(sim.s.at); const [l, r] = [left(sim.s.at), left(sim.s.at) + 1600]; if (sim.s.locked && (sim.me.x < l || sim.me.x > r)) { check('stays inside', false); break; } }
    check('the computer plays all stretches and wins', sim.s.over === 'won' && locked.length === STRETCHES.length, `${(sim.s.tick / HZ).toFixed(0)} s, ${sim.s.kills} closed`);
  }
  {
    const sim = new Sim(5, ['badger'], 2);
    let ticks = 0;
    while (!sim.s.over && ticks++ < 60 * 60 * 12) sim.step({ ...idle(), x: sim.s.locked ? 0 : 1 });
    check('standing still loses, after all tries', sim.s.over === 'lost' && sim.s.tries === 0 && TRIES === 3, `${(ticks / HZ).toFixed(0)} s`);
  }
  {
    const a = new Sim(9, ['gorilla', 'fox', 'badger'], 1, 0.6);
    for (let i = 0; i < 2500; i++) a.step();
    const b = Sim.from(JSON.parse(JSON.stringify(a.s)));
    let same = true;
    for (let i = 0; i < 2500 && same; i++) { a.step(); b.step(); if (i % 100 === 0) same = JSON.stringify(a.s) === JSON.stringify(b.s); }
    check('saved and read again it goes on the same', same && JSON.stringify(a.s) === JSON.stringify(b.s));
  }
  check('every hero has all numbers', HEROES.every((h) => Object.values(STATS[h]).every((v) => v > 0)));
}

const url = pathToFileURL('dist/closeall/index.html').href;
const browser = part('keys') || part('touch') || part('words') ? await chromium.launch() : null;
async function open(opts, at = url) {
  const page = await (await browser.newContext(opts)).newPage();
  const wrong = [];
  page.on('pageerror', (e) => wrong.push(e.message));
  page.on('request', (r) => { if (!/^(file|data|blob):/.test(r.url())) wrong.push(`asks for ${r.url()}`); });
  await page.goto(at);
  await page.waitForFunction(() => window.closeall && !document.getElementById('title').hidden);
  return { page, wrong };
}
const state = (page) => page.evaluate(() => { const { sim, mode } = closeall; const m = sim.me; return { mode, x: m.x, y: m.y, z: m.z, do: m.act.do, energy: m.energy, tick: sim.s.tick, over: sim.s.over }; });

if (part('keys')) {
  const { page, wrong } = await open({ viewport: { width: 1280, height: 720 } });
  await page.click('#heroes button:nth-child(2)');
  await page.click('#start');
  await page.waitForTimeout(200);
  const a = await state(page);
  await page.keyboard.down('d'); await page.waitForTimeout(500); await page.keyboard.up('d');
  await page.keyboard.down('s'); await page.waitForTimeout(300); await page.keyboard.up('s');
  const b = await state(page);
  check('the keys walk to the right and nearer', a.mode === 'play' && b.x > a.x + 60 && b.y > a.y + 20 && b.z === 0, `${(b.x - a.x).toFixed(0)}, ${(b.y - a.y).toFixed(0)}`);
  await page.keyboard.press('Space'); await page.waitForTimeout(120);
  check('space jumps', (await state(page)).z > 10);
  await page.waitForTimeout(900);
  await page.keyboard.press('j'); await page.waitForTimeout(60);
  check('J hits', (await state(page)).do === 'chain');
  await page.waitForTimeout(500);
  // With real keys: three blows, the third of them with up, and on into the air.
  await page.evaluate(() => { const s = closeall.sim; s.s.bodies = [s.me]; Object.assign(s.s, { locked: true, wave: 0, wait: 1e9 }); Object.assign(s.me, { x: 1000, y: 160 }); Object.assign(s.body(1, 'video', 1080, 160), { inside: true, hp: 900, max: 900 }); window.did = new Set(); const step = s.step.bind(s); s.step = (i) => { for (const f of s.foes()) if (f.act.do === 'free') f.lag = 2; step(i); did.add(s.me.act.do); }; });
  await page.keyboard.press('j', { delay: 40 }); await page.waitForTimeout(60); await page.keyboard.press('j', { delay: 40 }); await page.waitForTimeout(60);
  await page.keyboard.down('w'); for (let i = 0; i < 3; i++) { await page.keyboard.press('j', { delay: 40 }); await page.waitForTimeout(60); } await page.keyboard.up('w');
  for (let i = 0; i < 4; i++) { await page.keyboard.press('j', { delay: 40 }); await page.waitForTimeout(60); }
  const did = await page.evaluate(() => [...did]);
  check('J, J, W+J throws high and J goes after', did.includes('lift') && did.includes('air'), did.join());
  // Holding J, then I and I again, and a step to the side.
  await page.waitForTimeout(1200);
  await page.evaluate(() => { const s = closeall.sim; s.s.bodies = [s.me]; s.begin(s.me, 'free'); Object.assign(s.me, { z: 0, energy: 40, x: 1000, y: 160 }); did.clear(); });
  await page.keyboard.down('j'); await page.waitForTimeout(900); await page.keyboard.up('j');
  const charged = (await state(page)).energy; await page.waitForTimeout(100);
  check('holding J gathers strength', charged > 55 && await page.evaluate(() => did.has('charge')), charged.toFixed(0));
  await page.keyboard.down('s'); await page.keyboard.press('Space', { delay: 40 }); await page.waitForTimeout(80); await page.keyboard.up('s');
  check('S and space step to the side', await page.evaluate(() => did.has('slip')));
  await page.evaluate(() => { closeall.sim.me.energy = 100; }); await page.waitForTimeout(400);
  const glow = await page.evaluate(() => document.body.dataset.power);
  await page.keyboard.press('i', { delay: 40 }); await page.waitForTimeout(700);
  const hot = await page.evaluate(() => [document.body.dataset.power, closeall.sim.me.boost > 0]);
  await page.keyboard.press('i', { delay: 40 }); await page.waitForTimeout(300);
  check('I overclocks and I again gives everything', glow === 'ready' && hot[0] === 'hot' && hot[1] && (await state(page)).do === 'load', `${glow} ${hot} ${(await state(page)).do}`);
  await page.waitForTimeout(2600);
  await page.keyboard.press('Escape');
  check('the pause names the three specials of the hero, and everything at once', /满屏连拳[\s\S]*升空连踢[\s\S]*旋风尾/.test(await page.textContent('#pause')));
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  const p = await state(page); await page.waitForTimeout(200);
  check('Escape stops the clock', p.mode === 'paused' && (await state(page)).tick === p.tick);
  await page.keyboard.press('Escape');
  await page.evaluate(() => { closeall.begin(1000); const m = closeall.sim.me; m.human = false; m.mind.skill = 0.7; m.mind.leads = true; closeall.stop(); while (closeall.mode === 'play') closeall.tick(); });
  check('the end shows how it went', await page.isVisible('#done') && (await page.textContent('#result')) === '全部关闭！' && (await page.locator('#stats div').count()) === 6);
  { const r = await page.evaluate(() => JSON.parse(localStorage.getItem('scores'))?.rounds.at(-1)); check('the round is on the scoreboard', r?.g === 'closeall' && ['won', 'lost', 'draw', 'done'].includes(r.r), JSON.stringify(r)); }
  await page.screenshot({ path: 'dist/out/closeall-done.png' });
  await page.click('#again');
  check('and again', (await state(page)).tick < 60);
  // A picture has to be made well within a sixtieth of a second, also in a crowd.
  const ms = await page.evaluate(() => new Promise((done) => { closeall.begin(1000); const m = closeall.sim.me; m.human = false; m.mind.leads = true; closeall.stop(); while (closeall.sim.foes().length < 6 || closeall.sim.s.tick < 5000) closeall.tick(); closeall.go(); let n = 0; const from = performance.now(); const f = () => (++n < 60 ? requestAnimationFrame(f) : done((performance.now() - from) / 60)); requestAnimationFrame(f); }));
  check('keeps up in a crowd', ms < 34, `${ms.toFixed(1)} ms a picture here, without a graphics card`);
  check('nothing went wrong and nothing was loaded', !wrong.length, wrong.join('; '));
}

if (part('touch')) {
  const { page, wrong } = await open({ ...devices['iPhone 13 landscape'] });
  const cdp = await page.context().newCDPSession(page);
  const points = new Map();
  const send = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...points].map(([id, [x, y]]) => ({ id, x, y })) });
  const put = async (id, x, y) => { const had = points.has(id); points.set(id, [x, y]); await send(had ? 'touchMove' : 'touchStart'); };
  const lift = async (id) => { points.delete(id); await send('touchEnd'); };
  const middle = async (id) => { const r = await page.locator(id).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  check('all of the start page fits', await page.evaluate(() => { const t = document.getElementById('title'); return t.scrollHeight <= t.clientHeight + 1; }));
  await page.tap('#start');
  await page.waitForTimeout(200);
  const a = await state(page);
  await put(1, 120, 260); await put(1, 170, 262); await page.waitForTimeout(400);
  await put(1, 120, 320); await page.waitForTimeout(250); await lift(1);
  const b = await state(page);
  check('the stick walks', b.x > a.x + 60 && b.y > a.y + 15, `${(b.x - a.x).toFixed(0)}, ${(b.y - a.y).toFixed(0)}`);
  await page.waitForTimeout(200);
  // A quarter turn of the thumb and a blow.
  const before = (await state(page)).energy;
  const moves = await page.evaluate(() => closeall.sim.me.score.moves);
  await put(1, 120, 260); await put(1, 121, 300); await page.waitForTimeout(50); await put(1, 160, 290); await page.waitForTimeout(40); await put(1, 175, 262); await page.waitForTimeout(40);
  await put(2, ...(await middle('#b-hit'))); await page.waitForTimeout(60); await lift(2); await lift(1);
  check('down, forward, blow works with thumbs', (await page.evaluate(() => closeall.sim.me.score.moves)) === moves + 1, `energy ${before.toFixed(0)} to ${(await state(page)).energy.toFixed(0)}`);
  await page.waitForTimeout(900);
  const hp = await page.evaluate(() => closeall.sim.me.hp);
  // Both places are looked up first: on a busy machine that alone would keep the thumbs apart.
  const [left1, right1] = [await middle('#b-hit'), await middle('#b-jump')];
  await put(1, ...left1); await put(2, ...right1); await page.waitForTimeout(80);
  check('both buttons at once push away', (await state(page)).do === 'burst' && (await page.evaluate(() => closeall.sim.me.hp)) < hp);
  await lift(1); await lift(2);
  // Tapping on with the thumb, and the stick up from the third on.
  await page.evaluate(() => { const s = closeall.sim; s.s.bodies = [s.me]; Object.assign(s.s, { locked: true, wave: 0, wait: 1e9 }); s.begin(s.me, 'free'); Object.assign(s.me, { x: 1000, y: 160, z: 0, face: 1 }); Object.assign(s.body(1, 'video', 1080, 160), { inside: true, hp: 900, max: 900 }); window.did = new Set(); const step = s.step.bind(s); s.step = (i) => { for (const f of s.foes()) if (f.act.do === 'free') f.lag = 2; step(i); did.add(s.me.act.do); }; });
  const hit = await middle('#b-hit');
  for (let i = 0; i < 9; i++) { if (i === 2) { await put(1, 120, 260); await put(1, 120, 210); } if (i === 5) await lift(1); await put(2, ...hit); await page.waitForTimeout(40); await lift(2); await page.waitForTimeout(50); }
  const did = await page.evaluate(() => [...did]);
  check('tap, tap, up and tap throws high and goes after', did.includes('lift') && did.includes('air'), did.join());
  // Held, the same button gathers strength; the fifth button spends it.
  await page.evaluate(() => { const s = closeall.sim; s.s.bodies = [s.me]; s.begin(s.me, 'free'); Object.assign(s.me, { z: 0, energy: 60 }); did.clear(); });
  await put(2, ...hit); await page.waitForTimeout(1500); await lift(2);
  const over = await middle('#b-over'); await page.evaluate(() => { closeall.sim.me.energy = 100; }); await page.waitForTimeout(80);
  await put(2, ...over); await page.waitForTimeout(60); await lift(2); await page.waitForTimeout(700);
  const hot = await page.evaluate(() => closeall.sim.me.boost > 0);
  await put(2, ...over); await page.waitForTimeout(60); await lift(2); await page.waitForTimeout(300);
  check('held it gathers, and the extra button overclocks and gives everything', hot && await page.evaluate(() => did.has('charge') && did.has('over') && did.has('load')), await page.evaluate(() => [...did].join()));
  const overlap = await page.evaluate(() => { const r = [...document.querySelectorAll('#pad [data-b]')].filter((e) => e.offsetWidth).map((e) => e.getBoundingClientRect()); return r.some((p, i) => r.some((q, k) => k > i && Math.hypot(p.x + p.width / 2 - q.x - q.width / 2, p.y + p.height / 2 - q.y - q.height / 2) < (p.width + q.width) / 2 - 1)) || r.some((p) => p.right > innerWidth || p.bottom > innerHeight); });
  check('the buttons do not touch and are all on the screen', !overlap);
  await page.setViewportSize({ width: 390, height: 664 }); await page.waitForTimeout(200);
  check('upright it stops and asks to be turned', (await state(page)).mode === 'paused' && await page.isVisible('#turn'));
  check('nothing went wrong and nothing was loaded', !wrong.length, wrong.join('; '));
}
if (part('words')) {
  /** What is cut off, sticks out of the window or lies on something else that is written. */
  const wrong = () => {
    const out = [];
    const seen = [...document.querySelectorAll('h1,h2,p,b,button,a,#say,#who,#tries,#item-name,#ahead,#combo,#boss,#stats div,#meters div,#pad [data-b],kbd,#turn span')].filter((e) => e.offsetWidth && getComputedStyle(e).opacity !== '0');
    for (const e of seen) {
      const r = e.getBoundingClientRect();
      const name = `${e.id || e.className || e.tagName} "${e.textContent.trim().slice(0, 24)}"`;
      if (r.left < -1 || r.right > innerWidth + 1 || (!e.closest('.mn-side') && (r.top < -1 || r.bottom > innerHeight + 1))) out.push(`${name} sticks out`);
      if (!e.matches('#heroes button') && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') out.push(`${name} is cut`);
    }
    // The letters on a thumb button have to stay inside of its circle.
    for (const e of document.querySelectorAll('#pad [data-t]')) if (e.offsetWidth) { const g = document.createRange(); g.selectNodeContents(e); if (g.getBoundingClientRect().width > e.offsetWidth - 12) out.push(`${e.id} is too long`); }
    const row = document.querySelector('#who').getBoundingClientRect(), tries = document.querySelector('#tries').getBoundingClientRect();
    if (row.width && row.right > tries.left) out.push('name and tries touch');
    const say = document.querySelector('#say').getBoundingClientRect();
    if (say.width) for (const id of ['mine', 'mates', 'hold', 'combo']) { const r = document.getElementById(id).getBoundingClientRect(); if (getComputedStyle(document.getElementById(id)).opacity !== '0' && r.width && r.left < say.right && r.right > say.left && r.top < say.bottom && r.bottom > say.top) out.push(`the line lies on ${id}`); }
    if (/undefined|null|\[|\]/.test(document.body.innerText)) out.push('something is missing');
    return out;
  };
  const sizes = { wide: { viewport: { width: 1280, height: 720 } }, phone: { ...devices['iPhone 13 landscape'] }, small: { ...devices['iPhone SE landscape'], viewport: { width: 568, height: 320 } } };
  await Promise.all(['zh', 'en', 'fr', 'de', 'pt'].map(async (lang) => {
    const file = `dist/closeall/test-${lang}.html`;
    writeFileSync(file, readFileSync('dist/closeall/index.html', 'utf8').replace('<html lang="zh-CN"', `<html data-hall="games.html" lang="${lang}"`));
    for (const [size, opts] of Object.entries(sizes)) {
      const { page, wrong: errors } = await open(opts, pathToFileURL(file).href);
      const found = [];
      const look = async (name) => { for (const w of await page.evaluate(wrong)) found.push(`${name}: ${w}`); if (size !== 'small') await page.screenshot({ path: `dist/out/closeall-${lang}-${size}-${name}.png` }); };
      for (let i = 1; i <= 4; i++) { await page.click(`#heroes button:nth-child(${i})`); for (const w of await page.evaluate(wrong)) found.push(`hero ${i}: ${w}`); }
      await look('title');
      if (lang !== 'zh' && /[\u4e00-\u9fff]/.test(await page.evaluate(() => document.body.innerText + [...document.querySelectorAll('[aria-label]')].map((e) => e.ariaLabel)))) found.push('Chinese is left');
      check(`${lang} ${size}: the way back to the games`, await page.locator('#title a.hall').getAttribute('href') === 'games.html' && await page.isVisible('#title a.hall'));
      await page.evaluate(() => { closeall.begin(1000); const m = closeall.sim.me; m.human = false; m.mind.skill = 0.7; m.mind.leads = true; closeall.stop(); });
      for (let i = 0; i < 5; i++) {
        await page.evaluate((i) => { while (!(closeall.sim.s.at === i && closeall.sim.s.locked) && closeall.mode === 'play') closeall.tick(); for (let k = 0; k < 200; k++) closeall.tick(); closeall.go(); }, i);
        await page.waitForTimeout(120);
        await look(`play${i}`);
        await page.evaluate(() => closeall.stop());
      }
      await page.evaluate(() => { while (closeall.mode === 'play') closeall.tick(); });
      await look('done');
      await page.click('#again'); await (size === 'wide' ? page.keyboard.press('Escape') : page.tap('#hold')); await page.waitForTimeout(50);
      await look('pause');
      if (size === 'phone') { await page.setViewportSize({ width: 390, height: 664 }); await page.waitForTimeout(100); if (!await page.isVisible('#turn')) found.push('no word on turning'); await page.screenshot({ path: `dist/out/closeall-${lang}-turn.png` }); }
      check(`${lang} ${size}: every word fits`, !found.length && !errors.length, [...new Set([...found, ...errors])].join('; '));
      await page.context().close();
    }
    rmSync(file);
  }));
}
await browser?.close();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
