// "End Task": the rules on their own, then the page with a keyboard, with thumbs both ways up, with gamepads and in five languages.
// Needs `bun build.mjs --fighter` first. `rules`, `keys`, `touch`, `pad` or `words` runs one part.
import { chromium, devices } from '../../shared/tools/browser.mjs';
import { build } from 'esbuild';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { plug } from '../../test/gamepad.mjs';

mkdirSync('dist/out', { recursive: true });
let failures = 0;
const only = process.argv[2];
const part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };
const file = `${tmpdir()}/fighter-test-${process.pid}.mjs`;
await build({ stdin: { contents: "export * from './games/fighter/src/sim'; export * from './games/fighter/src/data'; export * from './games/fighter/src/kits';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', outfile: file });
const { Sim, idle, HEROES, STATS, KITS, PICS, MOST, HZ, RING, WALL, LAST, CRACKS } = await import(pathToFileURL(file).href);
rmSync(file);

/** Two that do only what they are told, already fighting. */
function duel(a = 'kangaroo', b = 'gorilla', gap = 160, more = {}) {
  const sim = Sim.start(5, [[a], [b]], 1, [true, true]);
  sim.s.phase = 'fight';
  const [p, q] = sim.s.bodies;
  p.x = more.x ?? 1000; q.x = p.x + gap;
  sim.s.teams[0].power = more.power ?? 0; sim.s.teams[1].power = more.other ?? 0;
  return { sim, p, q };
}
function press(sim, one = {}, ticks = 1, two = {}) {
  const seen = [];
  for (let i = 0; i < ticks; i++) { sim.step([{ ...idle(), ...one }, { ...idle(), ...two }]); seen.push(...sim.events); }
  return seen;
}
/** Until both can act again. */
const rest = (sim, one = {}, two = {}) => { const seen = []; for (let i = 0; i < 300; i++) { seen.push(...press(sim, one, 1, two)); if (i > 3 && sim.s.bodies.every((b) => b.act.do === 'free') && !sim.s.shots.length) break; } return seen; };
const tap = (sim, one, two = {}, how = {}) => [...press(sim, one, 2, two), ...rest(sim, how, two)];

if (part('rules')) {
  check('every picture is there', HEROES.every((h) => PICS[h].every((n) => ['', ...(h === 'badger' ? ['-left'] : [])].every((s) => existsSync(`${h === 'badger' ? 'shared/assets/player' : `shared/assets/heroes/${h}`}/fight-${n}${s}.png`)))));
  { const all = HEROES.flatMap((h) => ['f', 'u', 'd', 'super', 'finish'].map((m) => JSON.stringify(KITS[h][m]))); check('36 heroes, and nobody has a special, a super or a finish of somebody else', HEROES.length === 36 && new Set(all).size === all.length, all.length); }
  { const { sim, q } = duel(); tap(sim, { light: true }); const near = STATS.gorilla.hp - q.hp; const far = duel('kangaroo', 'gorilla', 700); tap(far.sim, { light: true }); check('a blow hurts, but only in reach', near > 10 && far.q.hp === STATS.gorilla.hp, near.toFixed(0)); }
  {
    const hp = (one, two, setup) => { const d = duel(); setup?.(d); tap(d.sim, one, two); return STATS.gorilla.hp - d.q.hp; };
    const back = { x: 1 }, low = { x: 1, y: 1 };
    check('back blocks', hp({ heavy: true }, back) === 0 && hp({ heavy: true }) > 0);
    check('a sweep has to be blocked crouching', hp({ y: 1, heavy: true }, back) > 0 && hp({ y: 1, heavy: true }, low) === 0);
    const over = (two) => { const d = duel('kangaroo', 'gorilla', 130); Object.assign(d.p, { y: 150, vy: -3 }); d.sim.begin(d.p, 'jump'); d.p.act.t = 9; press(d.sim, { heavy: true }, 2, two); rest(d.sim, {}, two); return STATS.gorilla.hp - d.q.hp; };
    check('and a blow from above standing', over(low) > 0 && over(back) === 0);
    check('blocking a special costs a little', hp({ trick: true }, back) > 0 && hp({ trick: true }, back) < hp({ trick: true }) / 4);
  }
  {
    const { sim, p, q } = duel('kangaroo', 'gorilla', 150, { power: 60 });
    const did = []; const step = (i, n) => { for (let k = 0; k < n; k++) { press(sim, k < 2 ? i : {}); if (did.at(-1) !== p.act.m) did.push(p.act.m); } };
    press(sim, { x: 1 }, 6); step({ light: true }, 13); step({ light: true }, 15); step({ heavy: true }, 22); step({ trick: true }, 40); step({ super: true }, 90);
    check('light, light, heavy, special, super go into each other', ['l', 'l2', 'h', 'f', 'super'].every((m) => did.includes(m)) && sim.s.teams[0].best >= 5, `${did.filter(Boolean).join()}: ${sim.s.teams[0].best} hits, ${(STATS.gorilla.hp - q.hp).toFixed(0)}`);
    const back = duel(); press(back.sim, { heavy: true }, 14); press(back.sim, { light: true }, 2); check('but never back to a lighter one', back.p.act.m === 'h');
    const miss = duel('kangaroo', 'gorilla', 700); press(miss.sim, { light: true }, 8); press(miss.sim, { heavy: true }, 2); check('and not after a miss', miss.p.act.m === 'l');
  }
  {
    const a = duel('gorilla', 'fox', 140); press(a.sim, { x: 1, heavy: true }, 2, { x: 1 }); const held = press(a.sim, {}, 10, { x: 1 }).some((e) => e.e === 'grab') || a.p.act.do === 'hold'; rest(a.sim, {}, { x: 1 });
    check('up close forward and heavy throws, blocking does not help', held && a.q.hp < STATS.fox.hp - 80, (STATS.fox.hp - a.q.hp).toFixed(0));
    const b = duel('gorilla', 'fox', 140); press(b.sim, { x: 1, heavy: true }, 2); let free = []; for (let i = 0; i < 20; i++) free.push(...press(b.sim, {}, 1, { heavy: b.p.act.do === 'hold' }));
    check('heavy at once breaks free', free.some((e) => e.e === 'tech') && b.q.hp === STATS.fox.hp);
  }
  {
    const a = duel(); press(a.sim, {}, 1, { roll: true, x: -1 }); press(a.sim, {}, 4); press(a.sim, { heavy: true }, 14); const past = a.q.hp === STATS.gorilla.hp; rest(a.sim);
    check('a roll goes through blows and to the other side', past && a.q.x < a.p.x);
    const c = duel('gorilla', 'fox', 120); press(c.sim, {}, 1, { roll: true, x: -1 }); press(c.sim, { x: 1, heavy: true }, 2); rest(c.sim); check('but can be thrown', c.q.hp < STATS.fox.hp);
    const g = duel('kangaroo', 'gorilla', 160, { other: 30 }); press(g.sim, { heavy: true }, 12, { x: 1 }); const did = g.q.act.do; press(g.sim, {}, 14, { roll: true, x: -1 }); check('out of a block it costs a quarter of the battery', did === 'guard' && g.q.act.do === 'roll' && g.sim.s.teams[1].power < 10, `${did} ${g.sim.s.teams[1].power.toFixed(0)}`);
  }
  {
    const top = (ticks) => { const d = duel('rabbit', 'fox', 800); press(d.sim, { y: -1, x: 1 }, ticks); let most = 0; for (let i = 0; i < 90; i++) { press(d.sim); most = Math.max(most, d.p.y); } return most; };
    check('a short press jumps low, a longer one high', top(1) > 60 && top(8) > top(1) * 1.5, `${top(1).toFixed(0)} ${top(8).toFixed(0)}`);
    const run = duel('rabbit', 'fox', 900), x = run.p.x; press(run.sim, { x: 1 }, 4); press(run.sim, {}, 3); press(run.sim, { x: 1 }, 20); const walk = duel('rabbit', 'fox', 900); press(walk.sim, { x: 1 }, 27); check('two quick steps run', run.p.x - x > (walk.p.x - x) * 1.3);
  }
  for (const h of HEROES) {
    const by = (way) => { const d = duel(h, 'gorilla', 150); const seen = way(d.sim); rest(d.sim); return { ...d, seen, hurt: STATS.gorilla.hp - d.q.hp }; };
    const first = (d, m) => d.seen.length >= 0 && d.did === m;
    const keys = { f: [{ trick: true }], u: [{ y: -1, trick: true }], d: [{ y: 1, trick: true }] };
    const moves = { f: [[{ y: 1 }, 4], [{ y: 1, x: 1 }, 3], [{ x: 1 }, 2], [{ x: 1, light: true }, 2]], u: [[{ y: 1 }, 4], [{ y: -1 }, 2], [{ y: -1, light: true }, 2]], d: [[{ y: 1 }, 4], [{}, 3], [{ y: 1 }, 2], [{ y: 1, light: true }, 2]] };
    const ok = ['f', 'u', 'd'].map((m) => {
      let a, b;
      const one = by((sim) => { const s = press(sim, keys[m][0], 2); a = sim.s.bodies[0].act.m; return s; });
      const two = by((sim) => { const s = moves[m].flatMap(([i, n]) => press(sim, i, n)); b = sim.s.bodies[0].act.m; return s; });
      void first; return a === m && b === m && (m === 'd' && !KITS[h].d.hold ? one.hurt >= 0 : one.hurt > 30) && Math.abs(one.hurt - two.hurt) < one.hurt * 0.35 + 1;
    });
    check(`${h}: three specials, with one key or as a motion`, ok.every(Boolean), ok.join());
    const s = duel(h, 'gorilla', 170, { power: 50 }); press(s.sim, { super: true }, 2); rest(s.sim); check(`${h}: the super hits and empties the battery`, STATS.gorilla.hp - s.q.hp > 120 && s.sim.s.teams[0].power < 12, (STATS.gorilla.hp - s.q.hp).toFixed(0));
    const x = duel(h, 'gorilla', 170, { power: 100 }); press(x.sim, { super: true }, 40); const seen = rest(x.sim); check(`${h}: held at 100% it is the finish`, seen.filter((e) => e.e === 'beat').length === 8 && STATS.gorilla.hp - x.q.hp > 300, (STATS.gorilla.hp - x.q.hp).toFixed(0));
    x.sim.s.teams[0].power = 100; x.q.x = x.p.x + x.p.face * 170; press(x.sim, { super: true }, 40); check(`${h}: only once`, x.p.act.m === 'super' && x.sim.s.teams[0].power < 60);
  }
  { const d = duel('badger', 'fox', 150, { power: 49 }); const seen = press(d.sim, { super: true }, 3); check('no super below half', seen.some((e) => e.e === 'empty') && d.p.act.m !== 'super'); const e = duel('badger', 'fox', 150, { power: 40 }); const had = press(e.sim, { trick: true }, 14); const n = duel('badger', 'fox', 150, { power: 40 }); press(n.sim, { trick: true }, 2); rest(n.sim); rest(e.sim); check('a special that is held is stronger', had.some((q) => q.e === 'ex') && e.q.hp < n.q.hp && e.sim.s.teams[0].power < 25); }
  {
    const d = duel('kangaroo', 'gorilla', 140, { x: RING - WALL - 145 }); const hit = () => tap(d.sim, { heavy: true }); const one = hit(); const seen = [...one]; for (let i = 0; i < 6 && !seen.some((e) => e.e === 'through'); i++) { press(d.sim, { x: 1 }, 14); seen.push(...hit()); }
    check('heavy hits at the edge crack it, then break it', seen.filter((e) => e.e === 'crack').length === CRACKS - 1 && seen.some((e) => e.e === 'through'));
    press(d.sim, {}, 90); check('and it goes on in the middle of the next tab', d.sim.s.tab === 1 && d.sim.s.phase === 'fight' && d.sim.s.bodies.every((b) => Math.abs(b.x - RING / 2) < 500) && d.sim.s.cracks.join() === '0,0');
  }
  {
    const slow = duel('squirrel', 'gorilla', 90); press(slow.sim, { y: 1, trick: true }, 2); press(slow.sim, {}, 45); const stuck = slow.q.slow > 0; const x = slow.q.x; for (let i = 0; i < 40 && slow.q.act.do !== 'free'; i++) press(slow.sim); const from = slow.q.x; press(slow.sim, {}, 10, { x: 1 }); check('honey makes slow', stuck && slow.q.x - from < STATS.gorilla.back * 10 * 0.7, `${slow.q.slow} ${(slow.q.x - from).toFixed(0)} ${(from - x).toFixed(0)}`);
    const steal = duel('pig', 'gorilla', 200, { other: 60 }); tap(steal.sim, { trick: true }); check('the card takes battery from the others', steal.sim.s.teams[1].power < 57 && steal.sim.s.teams[0].power > 10, steal.sim.s.teams.map((t) => t.power.toFixed(0)).join());
    const heal = duel('shark', 'gorilla', 200); heal.p.hp = 500; tap(heal.sim, { y: 1, trick: true }); check('the bite of the shark heals it', heal.p.hp > 510, heal.p.hp.toFixed(0));
    const wall = duel('turtle', 'penguin', 700); press(wall.sim, { y: 1, trick: true }, 2); press(wall.sim, {}, 20); tap(wall.sim, {}, { y: 1, trick: true }); check('the wall of the turtle stops what others throw', wall.p.hp === STATS.turtle.hp, wall.p.hp);
    const sky = duel('bat', 'gorilla', 900); press(sky.sim, { y: -1 }, 8); press(sky.sim, {}, 12); press(sky.sim, { trick: true }, 2); check('some have a special for the air', sky.p.act.m === 'd' && sky.p.y > 0);
    const hid = duel('chameleon', 'gorilla', 300); press(hid.sim, { y: 1, trick: true }, 2); rest(hid.sim); check('the chameleon comes out behind', hid.p.x > hid.q.x || hid.q.hp < STATS.gorilla.hp, `${hid.p.x.toFixed(0)} ${hid.q.x.toFixed(0)}`);
  }
  {
    // Somebody who presses anything at all, against somebody who does nothing: no combo may go on for ever.
    let most = 0, long = 0, worst = '';
    let r = 7; const next = () => (r = (Math.imul(r, 1664525) + 1013904223) >>> 0) / 2 ** 32;
    for (const h of HEROES) for (let k = 0; k < 40; k++) {
      const d = duel(h, 'fox', 150, { power: 100, x: k % 2 ? RING - WALL - 150 : 1000 }); let taken = 0, since = 0, i = {};
      for (let t = 0; t < 900 && d.sim.s.phase === 'fight'; t++) {
        d.sim.s.teams[0].power = 100; d.q.hp = STATS.fox.hp; d.sim.s.cracks = [0, 0]; d.sim.s.clock = 3000; d.sim.s.teams[0].used = [];
        if (t % 3 === 0) i = { x: [0, d.p.face, d.p.face, -d.p.face][Math.floor(next() * 4)], y: [0, 0, 0, 1, -1][Math.floor(next() * 5)], [['light', 'heavy', 'trick', 'roll', 'light', 'heavy', 'trick', 'super'][Math.floor(next() * 8)]]: true };
        else if (t % 3 === 1) i = { x: i.x, y: i.y };
        const seen = press(d.sim, i);
        for (const e of seen) if (e.e === 'hit' && e.id === 1) { taken = e.hits === 1 ? e.dmg : taken + e.dmg; if (taken > most) { most = taken; worst = h; } }
        since = ['free', 'rise', 'flat'].includes(d.q.act.do) ? 0 : since + 1; long = Math.max(long, since);
      }
    }
    check('no combo without an end', most < 760 && long < HZ * 9, `at most ${most.toFixed(0)} by the ${worst}, ${(long / HZ).toFixed(1)} s; the limit is ${MOST.dmg} and the blow that passes it`);
  }
  {
    const sim = Sim.start(11, [['kangaroo', 'badger', 'penguin'], ['fox', 'gorilla', 'rabbit']], 1, [false, false]); let healed = true, last = true, rounds = 1; const nobody = [idle(), idle()];
    while (sim.s.phase !== 'over' && sim.s.tick < HZ * 900) { const was = sim.s.bodies.map((b) => b.hp); sim.step(nobody); if (sim.events.some((e) => e.e === 'round')) { rounds++; sim.s.bodies.forEach((b, i) => { if (was[i] > 0 && b.hp < was[i]) healed = false; const t = sim.s.teams[i]; if (was[i] <= 0 && t.at === 2 && t.power < LAST) last = false; }); } }
    const t = sim.s.teams[1 - sim.s.won];
    check('three against three, one after the other, until a team is out', sim.s.won < 2 && t.at === 3 && rounds >= 3 && rounds <= 5, `${rounds} rounds, ${(sim.s.tick / HZ).toFixed(0)} s`);
    check('the winner stays and heals, the last one has half a battery', healed && last);
  }
  {
    const d = duel(); d.sim.s.clock = 3; d.q.hp -= 200; press(d.sim, {}, 5); check('when time is out the one with less life is down', d.q.hp === 0 && d.p.hp > 0 && d.sim.s.phase === 'ko');
    const a = Sim.start(3, [['fox', 'rabbit'], ['badger', 'gorilla']], 2, [false, false]), nobody = [idle(), idle()]; for (let i = 0; i < 1500; i++) a.step(nobody); const b = Sim.from(a.save()); for (let i = 0; i < 1500; i++) { a.step(nobody); b.step(nobody); } check('kept and read again it goes on the same', a.save() === b.save());
    // The same from the other side: nobody is better off on the left.
    const l = duel('kangaroo', 'fox', 160, { x: RING / 2 - 80 }), m = duel('fox', 'kangaroo', 160, { x: RING / 2 - 80 }); let even = true;
    const plan = (t) => ({ x: [1, 0, -1, 0][Math.floor(t / 13) % 4], y: [0, 0, 1][Math.floor(t / 17) % 3], light: t % 23 < 2, heavy: t % 37 < 2, trick: t % 61 < 2 }); const flip = (i) => ({ ...i, x: -i.x || 0 });
    for (let t = 0; t < 400; t++) { press(l.sim, plan(t)); press(m.sim, {}, 1, flip(plan(t))); if (Math.abs(l.p.x - (RING - m.q.x)) > 0.01 || Math.abs(l.q.hp - m.p.hp) > 0.01) even = false; }
    check('both sides are the same', even);
  }
}

const url = pathToFileURL('dist/fighter/index.html').href;
const browser = ['keys', 'touch', 'pad', 'words'].some(part) ? await chromium.launch() : null;
async function open(opts, at = url, before = async () => {}) {
  const page = await (await browser.newContext(opts)).newPage(), wrong = [];
  page.on('pageerror', (e) => wrong.push(e.message));
  page.on('request', (r) => { if (!/^(file|data|blob):/.test(r.url())) wrong.push(`asks for ${r.url()}`); });
  const extra = await before(page);
  await page.goto(at);
  await page.waitForFunction(() => window.fighter && !document.getElementById('title').hidden);
  return { page, wrong, extra };
}
const state = (page) => page.evaluate(() => { const { sim, mode } = fighter; if (!sim) return { mode }; const [a, b] = sim.s.bodies; return { mode, phase: sim.s.phase, tick: sim.s.tick, a: { x: a.x, y: a.y, do: a.act.do, m: a.act.m, low: a.low, hp: a.hp }, b: { x: b.x, y: b.y, do: b.act.do, m: b.act.m, low: b.low, hp: b.hp } }; });
/** The pictures of whoever fights come first. */
const fights = (page) => page.waitForFunction(() => fighter.mode === 'play');
/** The button of somebody. */
const tile = (id) => `#heroes button:nth-child(${HEROES.indexOf(id) + 1})`;
/** Straight into the fight, and the other one only stands there. Every move is written down. */
const ready = (page, seed = 4) => page.evaluate(async (seed) => { await fighter.begin(seed); const s = fighter.sim; s.s.phase = 'fight'; if (!s.s.teams[1].human) { s.s.teams[1].human = true; } window.did = [[], []]; const start = s.start.bind(s), begin = s.begin.bind(s); s.start = (b, m) => { did[b.side].push(m); return start(b, m); }; s.begin = (b, d, ...r) => { did[b.side].push(d); return begin(b, d, ...r); }; }, seed);
const did = (page, side = 0) => page.evaluate((s) => did[s].splice(0), side);
/** Lets the computer play for both until something is so, by hand and fast. */
const until = (page, what) => page.evaluate((what) => { fighter.stop(); const f = new Function('s', `return ${what}`); let n = 0; while (!f(fighter.sim.s) && fighter.mode === 'play' && n++ < 60000) { for (const t of fighter.sim.s.teams) t.human = false; fighter.tick(); } }, what);

/** On the website the page is in another folder than its script. */
async function apartPart() {
  mkdirSync('dist/fighter/apart', { recursive: true });
  writeFileSync('dist/fighter/apart/index.html', readFileSync('dist/fighter/index.html', 'utf8').replace('src="fighter.js"', 'src="../fighter.js"'));
  const { page, wrong } = await open({ viewport: { width: 1280, height: 720 } }, pathToFileURL('dist/fighter/apart/index.html').href);
  await page.click('#random'); await page.click('#start'); const came = await fights(page).then(() => true, () => false);
  check('the pictures come from beside the script when the page is elsewhere', came && !wrong.length, wrong.join('; '));
  await page.close(); rmSync('dist/fighter/apart', { recursive: true });
}
async function keysPart() {
  const { page, wrong } = await open({ viewport: { width: 1280, height: 720 } });
  check('a team is there already, so one press starts', await page.isEnabled('#start') && (await page.locator('#heroes [aria-pressed=true]').count()) === 3);
  await page.click(tile('badger')); check('a picked one can be put back', !(await page.isEnabled('#start')) && /还差 1 只/.test(await page.textContent('#hint')));
  await page.click(tile('fox')); await page.click('#start'); await fights(page);
  check('the other team is three of the others', await page.evaluate(() => { const [a, b] = fighter.sim.s.teams; return new Set([...a.heroes, ...b.heroes]).size === 6 && b.heroes.length === 3 && a.heroes[2] === 'fox'; }));
  { const all = await page.evaluate(() => fighter.sim.s.teams.flatMap((t) => t.heroes)), extra = Object.keys(await page.evaluate(() => window.fighterPictures)).filter((h) => !all.includes(h) && h !== 'badger'); check('only those who fight, or were picked before, are loaded', !extra.length, extra.join()); }
  await page.click('#pause'); await page.click('#leave');
  // The arrows go through all of them, and Enter picks. A place of the team pressed again is free.
  await page.click('#team button:nth-child(1)'); await page.locator(tile('badger')).focus();
  { const seen = new Set(), at = () => page.evaluate(() => document.activeElement.ariaLabel); for (let row = 0; row < 3; row++) { for (let i = 0; i < 12; i++) { seen.add(await at()); if (i < 11) await page.keyboard.press(row % 2 ? 'ArrowLeft' : 'd'); } await page.keyboard.press('ArrowDown'); } check('the arrows reach all 36', seen.size === 36, seen.size); }
  await page.locator(tile('lion')).focus(); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('Enter'); check('Enter picks', await page.isEnabled('#start') && (await page.getAttribute(tile('pig'), 'aria-pressed')) === 'true' && (await page.getAttribute('#team button:nth-child(3)', 'aria-label')) === '小猪');
  // Somebody who does not come: the page says so and stays where it is.
  { const free = await page.evaluate(() => { const had = Object.keys(fighterPictures); return had; }), who = HEROES.filter((h) => !free.includes(h)); await page.click('#kinds button:nth-child(3)'); await page.evaluate(() => { document.head.append = (s) => { s.src = 'heroes/nobody.js'; Element.prototype.append.call(document.head, s); }; }); await page.click(tile(who[0])); await page.click('#start'); await page.waitForFunction(() => /没加载出来/.test(document.getElementById('hint').textContent)); const still = (await state(page)).mode === 'title'; await page.evaluate(() => { delete document.head.append; }); await page.click('#start'); await fights(page); check('without the pictures it says so, and the next try works', still); await page.click('#pause'); await page.click('#leave'); await page.click('#kinds button:nth-child(1)'); }
  await page.click('#random'); await page.click('#start'); await fights(page);
  await ready(page);
  const a = await state(page);
  await page.keyboard.down('d'); await page.waitForTimeout(200); await page.keyboard.up('d');
  const b = await state(page); check('D walks', b.a.x > a.a.x + 20);
  await page.keyboard.down('s'); await page.waitForTimeout(80); const low = (await state(page)).a.low; await page.keyboard.up('s'); check('S crouches', low);
  await page.keyboard.press('w', { delay: 60 }); await page.waitForTimeout(120); check('W jumps', (await state(page)).a.y > 40);
  await page.waitForTimeout(1100); await did(page);
  for (const [key, m] of [['j', 'l'], ['k', 'h'], ['l', 'f'], ['i', 'roll'], ['Space', 'super']]) { await page.evaluate(() => { const s = fighter.sim; s.s.teams[0].power = 60; s.s.shots = []; const [p, q] = s.s.bodies; for (const c of [p, q]) { s.begin(c, 'free'); c.y = c.vy = 0; c.hp = 800; } p.x = 700; q.x = 1700; }); await did(page); await page.keyboard.press(key, { delay: 40 }); await page.waitForTimeout(60); const all = await did(page); check(`${key} is ${m}`, all.includes(m), all.join()); }
  await page.waitForTimeout(100); await page.keyboard.press('Escape'); const p = await state(page); await page.waitForTimeout(150);
  check('Escape stops the clock, and the page says what the hero can do', p.mode === 'paused' && (await state(page)).tick === p.tick && (await page.locator('#more kbd').count()) > 12);
  await page.keyboard.press('Escape');
  await page.click('#pause'); await page.click('#leave'); await page.click('#kinds button:nth-child(2)');
  check('two players choose in turn', /玩家 1 选第 1/.test(await page.textContent('#hint')) && !(await page.isEnabled('#start')));
  for (const h of ['badger', 'kangaroo', 'gorilla', 'fox', 'rabbit', 'penguin']) await page.click(tile(h));
  await page.screenshot({ path: 'dist/out/fighter-two.png' });
  await page.click('#start'); await fights(page); await ready(page);
  check('one, two, one, two', await page.evaluate(() => fighter.sim.s.teams.map((t) => t.heroes.join()).join('|')) === 'badger,gorilla,rabbit|kangaroo,fox,penguin');
  await page.evaluate(() => { const [p, q] = fighter.sim.s.bodies; p.x = 700; q.x = 1700; });
  const c = await state(page); await page.keyboard.down('d'); await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(250); await page.keyboard.up('d'); await page.keyboard.up('ArrowLeft'); const d = await state(page);
  check('each half of the keyboard has its own hero', d.a.x > c.a.x + 20 && d.b.x < c.b.x - 20); await did(page); await did(page, 1);
  await page.keyboard.press('Numpad1', { delay: 40 }); await page.waitForTimeout(350); await page.keyboard.press('Period', { delay: 40 }); await page.waitForTimeout(60);
  const two = await did(page, 1); check('the number pad and the keys beside Shift', two.includes('l') && two.includes('h') && !(await did(page)).includes('l'), two.join());
  await page.keyboard.press('Escape'); await page.click('#leave'); await page.click('#kinds button:nth-child(3)'); await page.click('#start'); await fights(page); await ready(page);
  await page.evaluate(() => { const [p, q] = fighter.sim.s.bodies; p.x = 1000; q.x = 1130; }); await page.keyboard.press('j', { delay: 40 }); await page.waitForTimeout(200);
  check('practice shows what was pressed and what it did', (await page.textContent('#log')).includes('轻') && /伤害 \d+/.test(await page.textContent('#dealt')), await page.textContent('#dealt'));
  await page.keyboard.press('Escape'); await page.click('#dummies button:nth-child(2)'); await page.click('#resume');
  check('the wooden one can block', await page.evaluate(() => fighter.sim.s.dummy) === 'block');
  await page.screenshot({ path: 'dist/out/fighter-practice.png' });
  await page.keyboard.press('Escape'); await page.click('#leave'); await page.click('#kinds button:nth-child(1)'); await page.click('#start'); await fights(page);
  await until(page, 'false'); check('a whole bout ends with how it went', await page.isVisible('#done') && (await page.locator('#stats div').count()) === 4, await page.textContent('#result'));
  { const r = await page.evaluate(() => JSON.parse(localStorage.getItem('scores'))?.rounds.at(-1)); check('the round is on the scoreboard', r?.g === 'fighter' && ['won', 'lost', 'draw', 'done'].includes(r.r), JSON.stringify(r)); }
  await page.screenshot({ path: 'dist/out/fighter-done.png' });
  await page.click('#again'); await fights(page); await page.evaluate(() => fighter.go()); check('and again', (await state(page)).mode === 'play' && (await state(page)).tick < 60);
  const ms = await page.evaluate(async () => { await fighter.begin(3); fighter.stop(); for (const t of fighter.sim.s.teams) t.human = false; for (let i = 0; i < 300; i++) fighter.frame(1 / 60); const from = performance.now(); for (let i = 0; i < 200; i++) fighter.frame(1 / 60); return (performance.now() - from) / 200; });
  check('a picture is made well within a sixtieth of a second', ms < 12, `${ms.toFixed(1)} ms without a graphics card`);
  check('keys: nothing went wrong and nothing was loaded', !wrong.length, wrong.join('; '));
}

async function touchPart() {
  const small = { ...devices['iPhone SE'], viewport: { width: 320, height: 568 } };
  await Promise.all([['lying', { ...devices['iPhone 13 landscape'] }], ['upright', { ...devices['iPhone 13'] }], ['small upright', small], ['small lying', { ...small, viewport: { width: 568, height: 320 } }]].map(async ([name, opts]) => {
    const { page, wrong } = await open(opts), cdp = await page.context().newCDPSession(page), points = new Map();
    const send = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...points].map(([id, [x, y]]) => ({ id, x, y })) });
    const put = async (id, x, y) => { const had = points.has(id); points.set(id, [x, y]); await send(had ? 'touchMove' : 'touchStart'); };
    const lift = async (id) => { points.delete(id); await send('touchEnd'); };
    const middle = async (id) => { const r = await page.locator(id).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
    check(`${name}: two players are not offered on a phone, and no keys are named`, !(await page.isVisible('#kinds button:nth-child(2)')) && await page.evaluate(() => ![...document.querySelectorAll('#title [data-mn-hint]')].some((e) => !/none|normal/.test(getComputedStyle(e, '::before').content))));
    // Where the title has no room for the animals they are behind a button.
    const folded = await page.isVisible('[data-unfold=heroes]'), unfold = () => (folded ? page.tap('[data-unfold=heroes]') : null), fold = () => (folded ? page.tap('[data-fold-close]') : null);
    check(`${name}: the start is in sight`, await page.evaluate(() => { const s = document.getElementById('start').getBoundingClientRect(); return s.top >= 0 && s.bottom <= innerHeight; }));
    await unfold();
    { const bad = await page.evaluate(() => { const r = [...document.querySelectorAll('#heroes button,#team button')].filter((e) => e.closest('#heroes') || e.getClientRects().length).map((e) => e.getBoundingClientRect()), out = []; if (document.querySelectorAll('#heroes button').length !== 36) out.push('not 36'); r.forEach((p, i) => { if (p.width < 41 || p.height < 41 || p.left < 0 || p.right > innerWidth) out.push(`${i} ${p.width.toFixed(0)}x${p.height.toFixed(0)}`); for (const q of r.slice(i + 1)) if (p.left < q.right - 1 && p.right > q.left + 1 && p.top < q.bottom - 1 && p.bottom > q.top + 1) out.push(`${i} overlaps`); }); return out; }); check(`${name}: all 36 can be tapped`, !bad.length, bad.join('; ')); }
    await fold(); if (await page.isVisible('#team')) await page.tap('#team button:nth-child(3)'); else await page.evaluate(() => [...document.querySelectorAll('#heroes button')].find((b) => b.querySelector('i')?.textContent === '3').click()); await page.tap(tile('lion')); await fold(); check(`${name}: a tap picks`, (await page.getAttribute('#team button:nth-child(3)', 'aria-label')) === '狮子');
    await page.tap('#start'); await fights(page); await ready(page);
    const boxes = await page.evaluate(() => { const r = [...document.querySelectorAll('#pad [data-b],#stick,#pause')].map((e) => ({ id: e.id, ...e.getBoundingClientRect().toJSON() })), out = []; for (const p of r) { if (p.width < 42 || p.left < 0 || p.top < 0 || p.right > innerWidth || p.bottom > innerHeight) out.push(`${p.id} ${p.width.toFixed(0)} ${p.left.toFixed(0)} ${p.right.toFixed(0)}`); for (const q of r) if (q !== p && Math.hypot(p.left + p.width / 2 - q.left - q.width / 2, p.top + p.height / 2 - q.top - q.height / 2) < (p.width + q.width) / 2 - 0.5) out.push(`${p.id} on ${q.id}`); } return out; });
    check(`${name}: buttons are large, on the screen and apart`, !boxes.length, boxes.join('; '));
    const s = await middle('#stick'), a = await state(page);
    await put(1, ...s); await put(1, s[0] + 40, s[1]); await page.waitForTimeout(250); const b = await state(page);
    await put(1, s[0], s[1] + 40); await page.waitForTimeout(100); const low = (await state(page)).a.low; await put(1, s[0], s[1] - 40); await page.waitForTimeout(170); const up = (await state(page)).a.y; await lift(1);
    check(`${name}: the stick walks, crouches and jumps`, b.a.x > a.a.x + 15 && low && up > 30, `${(b.a.x - a.a.x).toFixed(0)} ${low} ${up.toFixed(0)}`);
    await page.waitForTimeout(900);
    const got = [];
    for (const [id, m] of [['light', 'l'], ['heavy', 'h'], ['trick', 'f'], ['roll', 'roll'], ['super', 'super']]) { await page.evaluate(() => { const s = fighter.sim; s.s.teams[0].power = 60; s.s.shots = []; const [p, q] = s.s.bodies; for (const c of [p, q]) { s.begin(c, 'free'); c.y = c.vy = 0; c.hp = 800; } p.x = 700; q.x = 1700; }); const at = await middle(`#b-${id}`); await did(page); await put(2, ...at); await page.waitForTimeout(60); await lift(2); await page.waitForTimeout(50); if ((await did(page)).includes(m)) got.push(id); }
    check(`${name}: every button does its own`, got.length === 5, got.join());
    await page.evaluate(() => { const s = fighter.sim, [p, q] = s.s.bodies; s.s.stop = 0; for (const c of [p, q]) s.begin(c, 'free'); p.x = 700; q.x = 1700; s.s.shots = []; });
    await put(1, ...s); await put(1, s[0], s[1] + 40); await page.waitForTimeout(60); await did(page); const at = await middle('#b-trick'); await put(2, ...at); await page.waitForTimeout(60); await lift(2); await lift(1); const low2 = await did(page);
    check(`${name}: stick and special together`, low2.includes('d'), low2.join());
    await page.evaluate(() => fighter.begin(4)); await until(page, 's.tick>420'); await page.evaluate(() => fighter.frame(1 / 60)); await page.screenshot({ path: `dist/out/fighter-touch-${name.replace(' ', '-')}.png` }); await page.evaluate(() => fighter.go());
    await page.tap('#pause'); check(`${name}: pause`, (await state(page)).mode === 'paused'); await page.tap('#resume');
    await page.waitForTimeout(100); await page.setViewportSize({ width: opts.viewport.height, height: opts.viewport.width }); await page.waitForTimeout(150);
    check(`${name}: turned round it goes on`, (await state(page)).mode === 'play' && await page.evaluate(() => { const c = document.getElementById('stage'), r = c.getBoundingClientRect(); return Math.abs(c.width / c.height - r.width / r.height) < 0.02; }));
    await until(page, 'false'); await page.tap('#other'); check(`${name}: to the end and back`, await page.isVisible('#title')); check(`${name}: nothing went wrong`, !wrong.length, wrong.join('; '));
    await page.context().close();
  }));
}

async function padPart() {
  const { page, wrong, extra: pad } = await open({ viewport: { width: 1280, height: 720 } }, url, (p) => plug(p, 'playstation'));
  await pad.press('up'); check('the page names the buttons of this gamepad', /△/.test(await page.evaluate(() => [...document.querySelectorAll('#title [data-mn-hint]')].map((e) => e.dataset.mnHint).join(' '))));
  await page.evaluate(() => document.querySelector('#heroes button').focus()); await pad.press('right'); await pad.press('south'); check('the cross moves and the lower button picks', (await page.getAttribute(tile('croc'), 'aria-pressed')) === 'true');
  { const seen = new Set(), at = () => page.evaluate(() => document.activeElement.ariaLabel); await page.locator(tile('badger')).focus(); for (let row = 0; row < 3; row++) { for (let i = 0; i < 12; i++) { seen.add(await at()); if (i < 11) await pad.press(row % 2 ? 'left' : 'right'); } await pad.press('down'); } check('the cross reaches all 36', seen.size === 36, seen.size); }
  await pad.press('east'); check('the right button takes the last one back', !(await page.isEnabled('#start'))); await page.locator(tile('lemur')).focus(); await pad.press('south');
  await pad.press('menu'); await fights(page); check('the menu button starts', (await state(page)).mode === 'play'); await ready(page);
  const a = await state(page); await pad.stick(1, 0); await page.waitForTimeout(200); await pad.stick(0, 0); const b = await state(page); check('the stick walks', b.a.x > a.a.x + 15);
  await pad.press('south'); await page.waitForTimeout(80); check('the lower button jumps', (await state(page)).a.y > 20 || (await did(page)).includes('jump')); await page.waitForTimeout(900);
  const got = [];
  for (const [key, m] of [['west', 'l'], ['north', 'h'], ['east', 'f'], ['r1', 'roll'], ['r2', 'super']]) { await page.evaluate(() => { const s = fighter.sim; s.s.teams[0].power = 60; s.s.shots = []; const [p, q] = s.s.bodies; for (const c of [p, q]) { s.begin(c, 'free'); c.y = c.vy = 0; c.hp = 800; } p.x = 700; q.x = 1700; }); await did(page); await pad.press(key); await page.waitForTimeout(60); if ((await did(page)).includes(m)) got.push(key); }
  check('every button does its own', got.length === 5, got.join());
  await page.waitForTimeout(100); await pad.press('menu'); check('the menu button pauses', (await state(page)).mode === 'paused'); await pad.press('south'); check('and the lower one goes on', (await state(page)).mode === 'play');
  // With two players the only gamepad belongs to the second one.
  await pad.press('menu'); await page.click('#leave'); await page.click('#kinds button:nth-child(2)'); for (const h of ['badger', 'kangaroo', 'gorilla', 'fox', 'rabbit', 'penguin']) await page.click(tile(h)); await page.click('#start'); await fights(page); await ready(page); await page.evaluate(() => { const [p, q] = fighter.sim.s.bodies; p.x = 700; q.x = 1700; });
  await pad.press('west'); await page.waitForFunction(() => did[1].includes('l'), null, { timeout: 3000 }).catch(() => {}); const [one, two] = [await did(page), await did(page, 1)]; check('one gamepad is for player 2', two.includes('l') && !one.includes('l'), `${one} | ${two}`);
  await page.waitForTimeout(400); await page.evaluate(() => { const real = navigator.getGamepads.bind(navigator); const other = { index: 3, id: 'second', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; window.other = other; navigator.getGamepads = () => [...Array.from(real()).filter(Boolean), other]; });
  await did(page); await did(page, 1); await pad.press('west'); await page.waitForTimeout(60); await page.evaluate(() => { other.buttons[3] = { pressed: true, value: 1 }; }); await page.waitForTimeout(80); await page.evaluate(() => { other.buttons[3] = { pressed: false, value: 0 }; });
  const [x, y] = [await did(page), await did(page, 1)]; check('with two gamepads everybody has one', x.includes('l') && y.includes('h') && !x.includes('h'), `${x} | ${y}`);
  check('gamepads: nothing went wrong', !wrong.length, wrong.join('; '));
}

async function wordsPart() {
  /** What is cut off, sticks out of the window or lies on something else that is written. */
  const bad = () => {
    // What stays at the bottom of a phone while the rest moves behind it.
    const stuck = (e) => { const r = e.closest('#title .row'); return r && getComputedStyle(r).position === 'sticky'; };
    const out = [], shown = (e) => e.offsetWidth && getComputedStyle(e).opacity !== '0' && !e.closest('[hidden]');
    const panel = ['title', 'paused', 'done'].map((i) => document.getElementById(i)).find((e) => !e.hidden);
    const seen = [...(panel ?? document.getElementById('hud')).querySelectorAll('h1,h2,p,button,a,kbd,#heroes span,#stats div,#call,#say,.combo,.note,#clock,.in b')].filter(shown);
    for (const e of [...seen, ...(panel ? [] : [...document.querySelectorAll('#pad [data-b]')].filter(shown))]) {
      const r = e.getBoundingClientRect(), name = `${e.id || e.className || e.tagName} "${e.textContent.trim().slice(0, 24)}"`;
      if (r.left < -1 || r.right > innerWidth + 1 || (!panel && (r.top < -1 || r.bottom > innerHeight + 1))) out.push(`${name} sticks out`);
      if (!e.matches('#heroes button') && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') out.push(`${name} is cut`);
    }
    for (const e of document.querySelectorAll('#pad [data-t]')) if (e.offsetWidth) { const g = document.createRange(); g.selectNodeContents(e); if (g.getBoundingClientRect().width > e.offsetWidth - 9) out.push(`${e.id} is too long`); }
    if (!panel) { const say = document.getElementById('say').getBoundingClientRect(); if (say.width) for (const id of ['pause', 'batt0', 'batt1', 'clock', 'side0', 'b-super', 'b-roll', 'b-trick', 'b-light']) { const q = document.getElementById(id).getBoundingClientRect(); if (q.width && q.left < say.right && q.right > say.left && q.top < say.bottom && q.bottom > say.top) out.push(`the line lies on ${id}`); } }
    if (!panel) for (const id of ['batt0', 'batt1']) { const q = document.getElementById(id).getBoundingClientRect(); for (const e of document.querySelectorAll('#pad [data-b]')) { const r = e.getBoundingClientRect(); if (r.width && r.left < q.right - 3 && r.right > q.left + 3 && r.top < q.bottom - 3 && r.bottom > q.top + 3) out.push(`${id} under ${e.id}`); } }
    if (panel) { const all = [...panel.querySelectorAll('button,p,h1,h2')].filter(shown).map((e) => [e, e.getBoundingClientRect()]); for (const [e, r] of all) for (const [f, q] of all) if (e !== f && !stuck(e) && !stuck(f) && !e.contains(f) && !f.contains(e) && r.left < q.right - 2 && r.right > q.left + 2 && r.top < q.bottom - 2 && r.bottom > q.top + 2) out.push(`${e.textContent.slice(0, 14)} on ${f.textContent.slice(0, 14)}`); }
    if (panel && panel.id === 'title' && innerHeight > 700 && panel.scrollHeight > panel.clientHeight + 1 && innerWidth > innerHeight) out.push('the start page has to be scrolled');
    if (/undefined|null|\[|\]|%[fuds]\b|<\w>/.test((panel ?? document.getElementById('hud')).innerText)) out.push('something is missing');
    return out;
  };
  const sizes = { wide: { viewport: { width: 1280, height: 720 } }, phone: { ...devices['iPhone 13 landscape'] }, upright: { ...devices['iPhone 13'] }, small: { ...devices['iPhone SE'], viewport: { width: 320, height: 568 } }, low: { ...devices['iPhone SE'], viewport: { width: 568, height: 320 } } };
  await Promise.all(['zh', 'en', 'fr', 'de', 'pt'].map(async (lang) => {
    const at = `dist/fighter/test-${lang}.html`;
    writeFileSync(at, readFileSync('dist/fighter/index.html', 'utf8').replace('<html lang="zh-CN"', `<html data-hall="games.html" lang="${lang}"`));
    for (const [size, opts] of Object.entries(sizes)) {
      const { page, wrong } = await open(opts, pathToFileURL(at).href), found = [];
      const look = async (name) => { await page.evaluate(() => Promise.all(document.getElementById('call').getAnimations().map((a) => a.finished))); for (const w of await page.evaluate(bad)) found.push(`${name}: ${w}`); await page.screenshot({ path: `dist/out/fighter-${lang}-${size}-${name}.png` }); };
      for (const w of await page.evaluate((bad) => { const f = eval(bad), out = []; for (const b of document.querySelectorAll('#heroes button')) { b.click(); for (const w of f()) out.push(`${b.ariaLabel}: ${w}`); } return out; }, `(${bad})`)) found.push(w);
      while (!(await page.isEnabled('#start'))) await page.click('#random');
      await look('title');
      if (lang !== 'zh' && /[\u4e00-\u9fff]/.test(await page.evaluate(() => document.body.innerText + [...document.querySelectorAll('[aria-label]')].map((e) => e.ariaLabel)))) found.push('Chinese is left');
      if (await page.locator('#title a.hall').getAttribute('href') !== 'games.html') found.push('no way back');
      if (size === 'wide') { await page.click('#kinds button:nth-child(2)'); await look('two'); await page.click('#kinds button:nth-child(1)'); }
      await page.click('#start'); await fights(page); await page.evaluate(async () => { await fighter.begin(4); fighter.stop(); for (let i = 0; i < 30; i++) fighter.frame(1 / 60); }); await page.waitForTimeout(220); await look('round');
      for (const [name, what] of [['fight', "s.phase==='fight'&&s.t>60"], ['super', "s.bodies.some(b=>b.act.m==='super')"], ['ko', "s.phase==='ko'&&s.t>8"]]) { await until(page, what); await page.evaluate(() => fighter.frame(1 / 60)); await page.waitForTimeout(220); await look(name); }
      await until(page, 'false'); await look('done');
      await page.click('#again'); await fights(page); await page.evaluate(() => fighter.go()); await page.click('#pause'); await look('paused');
      check(`${lang} ${size}: every word fits`, !found.length && !wrong.length, [...new Set([...found, ...wrong])].join('; '));
      await page.context().close();
    }
    rmSync(at);
  }));
}
await Promise.all([part('keys') && keysPart(), part('keys') && apartPart(), part('touch') && touchPart(), part('pad') && padPart()].filter(Boolean));
if (part('words')) await wordsPart();
await browser?.close();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
