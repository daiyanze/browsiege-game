// The island: the rules on their own, then the page with keys, a gamepad and thumbs.
// Needs `bun build.mjs --history` first. `rules`, `page` or `words` runs one part.
import { chromium, devices } from '../../shared/tools/browser.mjs';
import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { plug } from '../../test/gamepad.mjs';

mkdirSync('dist/out', { recursive: true });
let failures = 0;
const only = process.argv[2];
const part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };

if (part('rules')) {
  const bundle = await build({ stdin: { contents: "export * from './games/history/src/sim';export * from './games/history/src/bots';export * from './games/history/src/land';export * from './games/history/src/data'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
  const { Sim, Bot, idle, shore, CAMP, HZ, FIRST, CALL, ARM, WARN, BUILDS, PEACE, BUILD_LIST, DINOS, HERDS, TOP, upgrade } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
  const fresh = (more = {}) => { const s = new Sim({ seed: 3, mode: 'rescue', level: 1, ...more }); s.beasts = []; return s; };
  const go = (s, input = {}, n = 1) => { const all = []; for (let i = 0; i < n; i++) { s.step({ ...idle(), ...input }); all.push(...s.events); } return all; };
  {
    const bad = [];
    for (let seed = 1; seed <= 40; seed++) { const s = new Sim({ seed, mode: 'rescue', level: 1 }); if (s.nodes.length < 180 || s.parts.length !== 3 || [...s.nodes, ...s.parts].some((p) => shore(p.x, p.y) > 0.9) || s.beasts.some((b) => DINOS[b.kind].bite && Math.hypot(b.x - CAMP.x, b.y - CAMP.y) < (b.guard ? 500 : PEACE))) bad.push(seed); }
    check('40 islands: everything on land, nobody dangerous at the camp', !bad.length, bad.join());
  }
  {
    const s = fresh(), n = s.nodes.find((q) => q.kind === 'tree'); Object.assign(s.me, { x: n.x + 24, y: n.y }); const w = s.bag.wood;
    go(s, { hit: true }, 5 * 25); check('a tree gives wood and is gone after five blows', s.bag.wood === w + 10 && n.left === 0, `${s.bag.wood - w}`);
    s.me.x += 200; s.me.full = 100; n.back = 0.01; go(s); check('and grows again', n.left === 5);
  }
  {
    const s = fresh(); s.bag = { wood: 30, stone: 30, food: 1 }; s.me.a = 0; s.me.x = CAMP.x + 200;
    check('a wall can be chosen', s.choose('wall')); go(s, { place: true }); const w = s.builds.at(-1);
    check('and stands in front of the player', w.kind === 'wall' && s.bag.wood === 26);
    { const n = s.builds.length; go(s, { place: true }); const q = s.builds.at(-1); check('the next one goes to the free place beside it, without turning', s.builds.length === n + 1 && Math.hypot(q.x - w.x, q.y - w.y) === 40); s.builds.pop(); s.bag.wood += 4; }
    const b = s.beast('quick', w.x + 60, w.y, { raid: true, mood: 'hunt' }); s.me.x = w.x - 60; s.me.y = w.y; s.choose(null);
    const seen = go(s, {}, 60); check('a dinosaur is stopped by it and bites it', b.x > w.x && w.hp < w.max && seen.some((e) => e.e === 'bitten'));
    s.beasts = []; go(s, { x: 1 }, 60); check('the player does not get through it either', s.me.x < w.x - 29 && s.me.x > w.x - 34, `${Math.round(w.x - s.me.x)}`);
    s.bag = { wood: 50, stone: 50, food: 0 }; const n = s.builds.length; s.choose('door'); go(s, { at: { x: w.x, y: w.y }, place: true }); const door = s.builds.at(-1); check('a door takes the place of the wall', door.kind === 'door' && door.x === w.x && s.builds.length === n && s.bag.wood === 44); s.choose(null);
    const c = s.beast('quick', w.x + 60, w.y, { raid: true, mood: 'hunt' }); go(s, {}, 60); check('no dinosaur gets through a door', c.x > w.x && door.hp < door.max); s.beasts = [];
    go(s, { x: 1 }, 60); check('but the player does', s.me.x > w.x + 40);
    s.choose('wall'); go(s, { at: { x: s.me.x, y: s.me.y }, place: true }); check('no wall goes where the player stands', s.builds.length === n); s.choose(null);
    door.hp = door.max; s.bag.wood = s.bag.stone = 0; go(s, { at: { x: w.x, y: w.y }, raze: true }); check('taking it down gives half back', s.builds.length === n - 1 && s.bag.wood === BUILDS.door.wood / 2 && s.bag.stone === 1);
    s.bag.wood = 0; check('without wood there is no choosing', !s.choose('wall'));
  }
  {
    const s = fresh(); s.me.full = 0; const hp = s.me.hp; go(s, {}, 2 * HZ); check('hunger hurts', s.me.hp < hp - 3); go(s, { eat: true }); check('eating helps', s.me.full > 20 && s.bag.food === 1);
  }
  {
    const s = fresh(); s.me.x = CAMP.x + 100; go(s, {}, Math.round(FIRST * HZ) + 5 * HZ); check('night falls and they come', s.dark && s.beasts.some((b) => b.raid));
  }
  {
    const s = fresh(); for (const p of s.parts) { s.me.x = p.x; s.me.y = p.y; go(s); } check('parts are picked up', s.parts.every((p) => p.at === 'hand'));
    s.me.x = CAMP.x; s.me.y = CAMP.y; const e = go(s); check('and mend the mast, which calls for help', s.call > CALL - 1 && e.some((q) => q.e === 'call'));
    let boss = false; for (let i = 0; i < CALL * HZ + 10; i++) { s.me.hp = 100; s.builds[0].hp = 420; s.step(); boss ||= s.beasts.some((b) => b.kind === 'cache'); }
    check('the big one comes, and then help', boss && s.phase === 'won');
  }
  {
    const s = new Sim({ seed: 3, mode: 'rescue', level: 1 }); check('nine kinds live on the island, more than 55 of them', new Set(s.beasts.map((b) => b.kind)).size === 9 && HERDS.length === 9 && Object.keys(DINOS).length === 10 && s.beasts.length > 55, `${s.beasts.length}`);
    s.day = 6; s.left = 0.001; const kinds = new Set(); for (let i = 0; i < 40 * HZ; i++) { s.me.hp = 100; s.step(); s.beasts.forEach((b) => b.raid && kinds.add(b.kind)); } check('later nights bring a mix', kinds.size === 4 && [...kinds].every((k) => DINOS[k].bite), [...kinds].join(' '));
  }
  {
    // Each building of each level, alone in the middle of a meadow.
    const set = (kind) => { const s = fresh(); s.nodes = []; s.me.a = 0; s.me.x = CAMP.x + 200; s.me.y = CAMP.y; s.bag = { wood: 999, stone: 999, food: 0 }; s.choose(kind); go(s, { place: true }); s.choose(null); return [s, s.builds.at(-1)]; };
    const bad = []; for (const kind of BUILD_LIST) { const [s, w] = set(kind), hp = w.max; if (w.kind !== kind || w.level !== 1) bad.push(`${kind} not there`); const c = upgrade(kind, 1), wood = s.bag.wood; go(s, { up: true }); if (w.level !== 2 || w.max <= hp || s.bag.wood !== wood - c.wood) bad.push(`${kind} 2`); go(s, { up: true }); if (w.level !== TOP) bad.push(`${kind} 3`); const e = go(s, { up: true }); if (w.level !== TOP || !e.some((q) => q.e === 'top')) bad.push(`${kind} beyond`); }
    check('all eleven buildings go up to level 3 for a price, and no further', BUILD_LIST.length === 11 && !bad.length, bad.join());
    { const [s, w] = set('wall'); s.bag.wood = 1; go(s, { up: true }); check('not without material', w.level === 1 && s.bag.wood === 1); }
    const made = (kind, good, ups) => { const [s] = set(kind); for (let i = 0; i < ups; i++) go(s, { up: true }); const n = s.bag[good]; for (let i = 0; i < 60 * HZ; i++) { s.beasts = []; s.step(); } return s.bag[good] - n; };
    for (const [kind, good] of [['garden', 'food'], ['mill', 'wood'], ['quarry', 'stone']]) { const a = made(kind, good, 0), b = made(kind, good, 2); check(`${kind} makes ${good}, more at level 3`, a > 2 && b > a * 1.7, `${a} and ${b} a minute`); }
    const hurt = (kind, foe, ups) => { const [s, w] = set(kind); for (let i = 0; i < ups; i++) go(s, { up: true }); s.me.x = w.x - 140; const b = s.beast(foe, w.x + 200, w.y, { raid: true, mood: 'hunt', hp: 1000 }); go(s, {}, 6 * HZ); return 1000 - b.hp; };
    check('a crossbow hits harder at level 3', hurt('turret', 'cache', 2) > hurt('turret', 'cache', 0) * 1.8); { const by = (kind) => { const s = fresh(); s.nodes = []; s.gear.bow = true; const b = s.beast(kind, s.me.x + 100, s.me.y, { hp: 1000 }); go(s, { shoot: true }, 25); return 1000 - b.hp; }; check('a shell keeps much of an arrow off', by('tank') > 0 && by('tank') < by('plate') * 0.6); }
    check('a catapult hits those on the ground and nobody in the air', hurt('catapult', 'cache', 0) > 20 && hurt('catapult', 'flip', 0) === 0);
    const way = (fan) => { const [s, w] = set('fan'); if (!fan) s.builds.pop(); s.me.x = w.x - 300; const b = s.beast('crumb', w.x + 110, w.y + 60, { raid: true, mood: 'hunt' }), x = b.x; go(s, {}, HZ / 2); return x - b.x; }; check('a fan slows them', way(true) < way(false) * 0.8);
    { const [s, w] = set('mender'); s.builds.push({ id: 999, kind: 'wall', x: w.x + 80, y: w.y, hp: 20, max: 130, wait: 0, level: 1 }); go(s, {}, 4 * HZ); check('a repair hut mends the wall beside it', s.builds.at(-1).hp > 35); }
    { const [s, w] = set('wall'); s.me.x = w.x - 90; const b = s.beast('flip', w.x + 60, w.y, { raid: true, mood: 'hunt' }); go(s, {}, HZ); check('one that flies passes over a wall', b.x < w.x && w.hp === w.max); }
    { const s = fresh(); s.nodes = []; const b = s.beast('spit', s.me.x + 150, s.me.y, { raid: true, mood: 'hunt' }), hp = s.me.hp; go(s, {}, 3 * HZ); check('one that spits keeps its distance and hits whoever stands still', s.me.hp < hp && b.x > s.me.x + 120); }
  }
  {
    // Pointing with the mouse.
    const set = () => { const s = fresh(); s.nodes = []; s.me.x = CAMP.x + 100; s.me.y = CAMP.y - 100; s.bag = { wood: 400, stone: 400, food: 0 }; s.choose('wall'); return s; };
    const s = set(), at = { x: s.me.x - 130, y: s.me.y - 90 }; go(s, { at, place: true }); const w = s.builds.at(-1); check('a building goes where the mouse points, behind the back as well', Math.abs(w.x - at.x) <= 20 && Math.abs(w.y - at.y) <= 20);
    const n = s.builds.length; go(s, { at, place: true }); check('and not on another one', s.builds.length === n);
    go(s, { at: { x: s.me.x - 1500, y: s.me.y } , place: true }); const f = s.builds.at(-1); check('too far away it goes as far as the arm reaches', Math.abs(s.me.x - f.x - ARM) <= 20);
    s.choose(null); go(s, { at, up: true }); check('the one that is pointed at is upgraded', w.level === 2 && f.level === 1);
    const q = set(), m = q.builds.length, wood = q.bag.wood, to = (x, y, drag = true) => go(q, { at: { x: q.me.x + x, y: q.me.y + y }, drag });
    to(-100, 60); to(100, 60); check('drawing a row builds nothing yet and costs nothing', q.builds.length === m && q.bag.wood === wood && q.line().length === 6 && q.line().every((p) => p.ok), `${q.line().length}`);
    to(100, 60, false); check('letting go builds all of it, without gaps', q.builds.length - m === 6 && q.bag.wood === wood - 24 && !q.row, `${q.builds.length - m}`);
    to(-100, -100); to(20, -20); const l = q.line(); check('a slanting row has no gaps either', l.length === 6 && l.every((p, i) => !i || Math.abs(p.x - l[i - 1].x) + Math.abs(p.y - l[i - 1].y) === 40), `${l.length}`);
    q.row = null; q.bag.wood = 9; to(-100, 20); to(100, 20); const few = q.line().filter((p) => p.ok).length, had = q.builds.length; to(100, 20, false); check('no more than there is material for', few === 2 && q.builds.length === had + 2 && q.bag.wood === 1);
    go(q, {}, 3); check('and nothing is left over', !q.row && q.builds.length === had + 2);
  }
  {
    // Who attacks, and when.
    const plants = Object.keys(DINOS).filter((k) => !DINOS[k].bite), bad = [];
    for (const kind of plants) { const s = fresh(); s.nodes = []; const b = s.beast(kind, s.me.x + 30, s.me.y); go(s, { hit: true }, 5); if (b.mood !== 'run') bad.push(kind); s.tick = 0; for (let i = 0; i < 20 * HZ; i++) { b.hp = b.top; s.step({ ...idle(), hit: true }); if (b.mood === 'hunt') bad.push(`${kind} hunts`); } if (s.me.hp < 100) bad.push(`${kind} hurts`); }
    check('five kinds eat plants: they run when they are hit and never hurt anybody', plants.length === 5 && !bad.length, bad.join());
    const s = fresh(); s.nodes = []; s.day = 2; const b = s.beast('quick', s.me.x + 100, s.me.y); let e = go(s, {}, 30); const x = b.x; check('a meat eater warns before it comes', b.warn > 0 && e.some((q) => q.e === 'howl') && b.mood === 'calm' && x === s.me.x + 100); go(s, {}, WARN * HZ); check('and then it does', b.mood === 'hunt');
    s.me.x -= 330; go(s); check('it gives up when one gets away', b.mood === 'calm');
    const t = fresh(); t.day = 2; for (let i = 0; i < 6; i++) t.beast('quick', t.me.x + 90, t.me.y - 60 + i * 20); go(t, {}, 1.5 * HZ); check('no more than two at once by day', t.beasts.filter((q) => q.mood === 'hunt').length === 2);
  }
  { const s = fresh(); s.parts.forEach((p) => (p.at = 'mast')); s.call = 50; s.builds[0].hp = 0; go(s); check('without the mast all is lost', s.phase === 'lost'); }
  {
    const play = (seed, mode = 'rescue') => { const s = new Sim({ seed, mode, level: 1 }), b = new Bot(1); while (s.phase === 'play' && s.tick < 15 * 60 * HZ && !(mode === 'endless' && s.day > 4)) s.step(b.read(s)); return s; };
    const a = play(97), b = play(97); check('the same island ends the same way twice', a.tick === b.tick && a.me.hp === b.me.hp); check('a round can be won by playing', a.phase === 'won', `${(a.tick / 3600).toFixed(1)} min`);
    const e = play(97, 'endless'); check('without end there are no parts, and nights go on', !e.parts.length && e.day > 4 && e.phase === 'play', `day ${e.day}`);
  }
}

if (part('page') || part('words')) {
  const browser = await chromium.launch();
  const url = pathToFileURL('dist/history/index.html').href;
  const wrong = [];
  const open = async (options, at = url, before) => { const { defaultBrowserType, ...o } = options; const c = await browser.newContext(o); const page = await c.newPage(); page.on('pageerror', (e) => wrong.push(String(e))); const more = before && await before(page); await page.goto(at); await page.waitForFunction(() => globalThis.island?.screen === 'title' && document.querySelector('#things button')); return [c, page, more]; };
  const state = (page) => page.evaluate(() => { const { sim, screen } = island; return { screen, x: sim?.me.x, y: sim?.me.y, plan: sim?.plan, builds: sim?.builds.length, wood: sim?.bag.wood, food: sim?.bag.food, full: sim?.me.full, bow: sim?.gear.bow, shots: sim?.shots.length, mode: sim?.set.mode, level: sim?.set.level }; });
  const level = (page) => page.evaluate(() => island.sim.builds.at(-1).level);
  /** Nobody around, plenty of everything, and a tree to the right. */
  const calm = (page) => page.evaluate(() => { const { sim } = island; sim.beasts = []; Object.assign(sim.bag, { wood: 60, stone: 60, food: 5 }); sim.me.full = 50; sim.nodes = []; });

  if (part('page')) {
    {
      const [c, page] = await open({ viewport: { width: 1280, height: 760 } });
      await page.click('#modes button:nth-child(2)'); await page.click('#levels button:nth-child(3)'); await page.focus('#start'); await page.keyboard.press('Enter');
      let s = await state(page); check('keys: settings are what is played', s.screen === 'play' && s.mode === 'endless' && s.level === 2);
      await calm(page); const at = s.x; await page.keyboard.down('d'); await page.waitForTimeout(300); await page.keyboard.up('d'); s = await state(page); check('keys walk', s.x > at + 20, `${Math.round(s.x - at)}`);
      // From a set place: how far the walk went decides whether the building is within reach.
      await page.evaluate(() => { const { me } = island.sim; me.x = 1408; });
      await page.keyboard.press('b'); await page.waitForFunction(() => island.screen === 'shop'); await page.screenshot({ path: 'dist/out/history-shop.png' });
      await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter'); s = await state(page); check('arrows and Enter choose what to build', s.plan === 'spikes' && s.screen === 'play', s.plan);
      const n = s.builds; await page.waitForTimeout(80); await page.keyboard.press('Space'); await page.waitForTimeout(80); s = await state(page); check('Space puts it down', s.builds === n + 1);
      await page.keyboard.press('x'); await page.waitForTimeout(60); check('X puts it away', (await state(page)).plan === null);
      await page.keyboard.press('f'); for (let i = 0; i < 40 && (await level(page)) !== 2; i++) await page.waitForTimeout(50); check('F upgrades it', (await level(page)) === 2); await page.screenshot({ path: 'dist/out/history-upgrade.png' });
      await page.keyboard.press('0'); await page.waitForTimeout(40); check('the numbers choose, 0 is the tenth', (await state(page)).plan === 'fan'); await page.keyboard.press('-'); await page.waitForTimeout(40); check('and - the eleventh', (await state(page)).plan === 'mender'); await page.keyboard.press('x'); await page.waitForTimeout(60);
      {
        // The mouse: from the row below, to where it points, drawn along, and the right button.
        const at = (dx, dy) => page.evaluate(([dx, dy]) => { const { sim, stage } = island, k = stage.world(1, 0).x - stage.world(0, 0).x, o = stage.world(0, 0); return [(sim.me.x + dx - o.x) / k, (sim.me.y + dy - o.y) / k]; }, [dx, dy]);
        const last = () => page.evaluate(() => { const b = island.sim.builds.at(-1); return { kind: b.kind, dx: b.x - island.sim.me.x, dy: b.y - island.sim.me.y, n: island.sim.builds.length, level: b.level }; });
        await page.evaluate(() => Object.assign(island.sim.bag, { wood: 400, stone: 400 }));
        await page.waitForTimeout(400); await page.click('#bar [data-kind=turret]'); await page.waitForTimeout(60); let p = await at(-150, -80); await page.mouse.move(...p); await page.waitForTimeout(60); await page.screenshot({ path: 'dist/out/history-mouse.png' }); const n = (await last()).n; await page.mouse.click(...p); await page.waitForTimeout(80); let w = await last();
        check('the mouse chooses below and puts it where it points', w.n === n + 1 && w.kind === 'turret' && Math.abs(w.dx + 150) <= 21 && Math.abs(w.dy + 80) <= 21, JSON.stringify(w));
        await page.keyboard.press('1'); await page.waitForTimeout(40); await page.mouse.move(...await at(-160, 60)); await page.mouse.down(); await page.waitForTimeout(50); await page.mouse.move(...await at(120, 60), { steps: 4 }); await page.waitForTimeout(60); await page.screenshot({ path: 'dist/out/history-row.png' }); check('drawing only shows it', (await last()).n === w.n && await page.evaluate(() => island.sim.line().length >= 7)); await page.mouse.up(); await page.waitForTimeout(60); const row = (await last()).n - w.n; check('letting go builds the wall', row >= 7, `${row}`);
        { const n = (await last()).n; await page.mouse.move(...await at(-160, 110)); await page.mouse.down(); await page.waitForTimeout(40); await page.mouse.move(...await at(60, 110), { steps: 3 }); await page.waitForTimeout(40); await page.mouse.down({ button: 'right' }); await page.mouse.up({ button: 'right' }); await page.waitForTimeout(40); await page.mouse.up(); await page.waitForTimeout(60); check('the right button calls a row off and keeps the wall in hand', (await last()).n === n && (await state(page)).plan === 'wall'); }
        await page.mouse.click(...await at(0, -60), { button: 'right' }); await page.waitForTimeout(60); check('the right button puts it away', (await state(page)).plan === null);
        await page.mouse.click(...await at(120, 60), { button: 'right' }); await page.waitForTimeout(60); check('and upgrades what it points at', (await last()).level === 2);
        { const n = (await last()).n; await page.mouse.move(...await at(120, 60)); await page.mouse.down({ button: 'right' }); await page.waitForTimeout(500); await page.screenshot({ path: 'dist/out/history-raze.png' }); check('held for a moment it does nothing yet', (await last()).n === n); await page.waitForTimeout(500); await page.mouse.up({ button: 'right' }); await page.waitForTimeout(60); check('held longer it takes it down', (await last()).n === n - 1); }
        { const l = await level(page); await page.mouse.move(...await at(80, 60)); await page.mouse.down({ button: 'right' }); await page.waitForTimeout(500); await page.mouse.up({ button: 'right' }); await page.waitForTimeout(60); check('let go in between, nothing happens', (await level(page)) === l); }
        { await page.evaluate(() => { const { sim } = island; sim.me.a = Math.PI / 2; }); const n = (await last()).n; await page.keyboard.down('f'); await page.waitForTimeout(950); await page.keyboard.up('f'); await page.waitForTimeout(60); check('so does F', (await last()).n === n - 1); }
      }
      await page.keyboard.press('b'); await page.waitForFunction(() => island.screen === 'shop'); await page.click('#things [data-kind=bow]'); await page.keyboard.down('k'); await page.waitForTimeout(150); s = await state(page); await page.keyboard.up('k'); check('a bow from the list, and it shoots', s.bow && s.shots > 0);
      const f = s.full; await page.keyboard.press('e'); await page.waitForTimeout(60); check('E eats', (await state(page)).full > f + 10);
      await page.keyboard.press('Escape'); check('Escape pauses', (await state(page)).screen === 'paused'); await page.keyboard.press('Escape'); check('and goes on', (await state(page)).screen === 'play');
      await page.evaluate(() => { island.sim.day = 6; island.sim.me.hp = 0; }); await page.waitForFunction(() => island.screen === 'done'); check('the end tells how many nights', /5/.test(await page.textContent('#mark')), await page.textContent('#mark'));
      { const r = await page.evaluate(() => JSON.parse(localStorage.getItem('scores'))?.rounds.at(-1)); check('the round is on the scoreboard', r?.g === 'history' && ['won', 'lost', 'draw'].includes(r.r) && !!r.n?.length, JSON.stringify(r)); }
      await page.click('#other'); check('and it is kept', /5/.test(await page.textContent('#best'))); await c.close();
    }
    {
      let pad; const [c, page] = await open({ viewport: { width: 1280, height: 760 } }, url, async (p) => { pad = await plug(p, 'playstation'); });
      await pad.press('up'); check('gamepad: its names are on the title', /△/.test(await page.evaluate(() => [...document.querySelectorAll('#title [data-mn-hint]')].map((e) => e.dataset.mnHint).join(' '))), await pad.focus());
      await pad.press('menu'); await calm(page); let s = await state(page); const at = s.x; await pad.stick(1, 0, false, 15); await pad.stick(0, 0); s = await state(page); check('a gamepad starts and walks', s.screen === 'play' && s.x > at + 15, `${Math.round(s.x - at)}`);
      await pad.press('north'); check('its upper button opens what to build', (await state(page)).screen === 'shop'); await pad.press('right'); await pad.press('right'); await pad.press('south'); s = await state(page); check('the cross chooses', s.plan === 'spikes', s.plan);
      const n = s.builds; await pad.press('south'); check('the lower button puts it down', (await state(page)).builds === n + 1); { await pad.stick(-0.6, 0, true, 3); await pad.press('south'); const dx = await page.evaluate(() => island.sim.builds.at(-1).x - island.sim.me.x); check('the right stick says where', dx < -110, `${Math.round(dx)}`); await page.evaluate(() => island.sim.builds.pop()); const n = (await state(page)).builds; await page.evaluate(() => { gamepad.buttons[0].pressed = true; gamepad.buttons[0].value = 1; }); await page.waitForTimeout(60); await pad.stick(0.6, 0, true, 4); check('held, it draws a row', (await state(page)).builds === n && await page.evaluate(() => island.sim.line().length > 5)); await page.evaluate(() => { gamepad.buttons[0].pressed = false; gamepad.buttons[0].value = 0; }); await page.waitForTimeout(80); check('and lets go of it', (await state(page)).builds > n + 4); await pad.stick(0, 0, true, 3); await page.evaluate((n) => { island.sim.builds.length = n; }, n); } await pad.press('east'); check('the right one puts it away', (await state(page)).plan === null); await pad.press('west'); check('the left one upgrades it', (await level(page)) === 2); { const n = (await state(page)).builds; await pad.hold('west', true, 60); await pad.hold('west', false); check('held, it takes it down', (await state(page)).builds === n - 1); }
      const f = (await state(page)).full; await pad.press('l1'); check('L1 eats', (await state(page)).full > f + 10);
      await pad.press('menu'); check('and pauses', (await state(page)).screen === 'paused'); await pad.press('east'); check('and back', (await state(page)).screen === 'play'); await pad.unplug(); check('unplugging pauses', (await state(page)).screen === 'paused'); await c.close();
    }
    for (const [name, device] of [['upright', 'iPhone 13'], ['lying', 'iPhone 13 landscape']]) {
      const [c, page] = await open(devices[device]); await page.tap('#start'); await page.waitForSelector('#stick'); await calm(page);
      const cdp = await c.newCDPSession(page), send = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
      const spot = async (b, id) => { await page.waitForSelector(`#${b}`, { timeout: 5000 }); const r = await page.locator(`#${b}`).boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, id }; };
      const at = await state(page), a = await spot('stick', 1); await send('touchStart', a); const far = { ...a, x: a.x + 45 }; await send('touchMove', far); await page.waitForTimeout(300); const hit = await spot('b-hit', 2); await send('touchStart', far, hit); await page.waitForTimeout(100);
      let s = await state(page); check(`${name}: a thumb walks while the other hits`, s.x > at.x + 15 && await page.evaluate(() => island.sim.me.wait > 0), `${Math.round(s.x - at.x)}`); await send('touchEnd');
      const press = async (b) => { const p = await spot(b, 3); await send('touchStart', p); await page.waitForTimeout(60); await send('touchEnd'); await page.waitForTimeout(80); };
      await press('b-build'); check(`${name}: "build" opens the list`, (await state(page)).screen === 'shop'); await page.tap('#things button:nth-child(4)'); s = await state(page); await page.waitForTimeout(100); const n = s.builds; await press('b-hit'); const t = await state(page); check(`${name}: chosen and put down`, s.plan === 'fire' && t.builds === n + 1, `${s.plan} ${t.builds - n}`);
      await page.screenshot({ path: `dist/out/history-${name}.png` }); { const q = await page.evaluate(() => { const o = island.stage.world(0, 0), k = island.stage.world(1, 0).x - o.x, m = island.sim.me; return { x: (m.x - 60 - o.x) / k, y: (m.y - 90 - o.y) / k, id: 5 }; }); await send('touchStart', q); await page.waitForTimeout(40); await send('touchEnd'); await page.waitForTimeout(80); const w = await page.evaluate(() => { const b = island.sim.builds.at(-1), m = island.sim.me; return [b.x - m.x + 60, b.y - m.y + 90, island.sim.builds.length]; }); check(`${name}: a tap on the ground puts it there`, w[2] === t.builds + 1 && Math.abs(w[0]) <= 21 && Math.abs(w[1]) <= 21, w.join()); await page.evaluate(() => island.sim.builds.pop()); }
      await press('b-eat'); check(`${name}: put away`, (await state(page)).plan === null); await press('b-raise'); check(`${name}: upgraded`, (await level(page)) === 2); await page.screenshot({ path: `dist/out/history-${name}.png` }); { const n = (await state(page)).builds, p = await spot('b-raise', 6); await send('touchStart', p); await page.waitForTimeout(950); await send('touchEnd'); await page.waitForTimeout(80); check(`${name}: held, it is taken down`, (await state(page)).builds === n - 1); } const f = (await state(page)).full; await press('b-eat'); check(`${name}: and eaten`, (await state(page)).full > f + 10);
      await page.tap('#pause'); check(`${name}: paused`, (await state(page)).screen === 'paused'); await c.close();
    }
    {
      const [c, page] = await open(devices['iPhone 13']); await page.tap('#start');
      const ms = await page.evaluate(() => { const { sim, stage } = island; island.hold(); sim.dark = true; for (let i = 0; i < 30; i++) sim.beast('quick', sim.me.x + 100 + i * 5, sim.me.y + (i % 7) * 20, { raid: true, mood: 'hunt' }); sim.beast('cache', sim.me.x - 200, sim.me.y, { raid: true, mood: 'hunt' }); const g = document.querySelector('#stage').getContext('2d'); const t = performance.now(); for (let i = 0; i < 100; i++) { sim.me.hp = 100; stage.remember(sim); sim.step(); stage.events(sim.events, sim); stage.draw(sim, 1, 1 / 60); } g.getImageData(0, 0, 1, 1); return (performance.now() - t) / 100; });
      check('a step and a picture at night with 31 dinosaurs take less than 10 ms here', ms < 10, `${ms.toFixed(1)} ms`); await c.close();
    }
  }

  if (part('words')) {
    const html = readFileSync('dist/history/index.html', 'utf8');
    await Promise.all(['zh-CN', 'en', 'fr', 'de', 'pt-BR'].map(async (lang) => {
      const file = `dist/history/test-${lang}.html`, cut = []; writeFileSync(file, html.replace('lang="zh-CN"', `lang="${lang}" data-hall="games.html"`));
      for (const [width, height] of [[320, 568], [390, 664], [568, 320], [750, 342], [820, 1106], [1280, 720]]) {
        const [c, page] = await open({ viewport: { width, height }, isMobile: width < 1000, hasTouch: width < 1000 }, pathToFileURL(file).href); const phone = width < 1000;
        const tag = `${width}x${height}`;
        /** What is cut off, too small, or lies on something else. */
        const see = async (where, what, all = true) => cut.push(...(await page.evaluate(([what, all]) => { const list = [...document.querySelectorAll(what)].filter((e) => e.getClientRects().length && getComputedStyle(e).display !== 'none').map((e) => [e.id || e.textContent.trim().slice(0, 20), e.getBoundingClientRect(), e]); const bad = []; for (const [n, r, e] of list) { if (r.left < -1 || r.right > innerWidth + 1 || (all && (r.top < -1 || r.bottom > innerHeight + 1))) bad.push(`${n} off`); if (e.matches('button,a,[data-b]') && (r.height < 42 || r.width < 42)) bad.push(`${n} small`); if (e.scrollWidth > e.clientWidth + 2) bad.push(`${n} text`); } for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const [a, p] = list[i], [b, q] = list[j]; const round = list[i][2].matches('[data-b]') && list[j][2].matches('[data-b]'); if (round ? Math.hypot(p.x + p.width / 2 - q.x - q.width / 2, p.y + p.height / 2 - q.y - q.height / 2) < (p.width + q.width) / 2 : p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1) bad.push(`${a} on ${b}`); } return bad; }, [what, all])).map((b) => `${tag} ${where}: ${b}`));
        if (phone) await page.touchscreen.tap(3, 3);
        await see('title', '#title button,#title a'); await page.click('#start');
        await page.evaluate(() => { const { sim } = island; sim.beasts = []; sim.gear.bow = true; Object.assign(sim.bag, { wood: 188, stone: 166, food: 44 }); sim.parts[0].at = 'hand'; sim.nodes = []; sim.builds.push({ id: 999, kind: 'turret', x: sim.me.x + 40, y: sim.me.y, hp: 90, max: 100, wait: 0, level: 1 }); }); await page.waitForTimeout(150);
        await see('island', '#me,#mid,#bag,#pause,#pad [data-b],#stick'); await page.evaluate(() => { island.sim.call = 88; }); await page.waitForTimeout(100); await see('call', '#me,#mid,#bag,#pause');
        await page.waitForTimeout(1700); await see('tip', '#mid,#tip,#news,#bar,#pad [data-b]'); await page.evaluate(() => { document.querySelector('#news').textContent = ''; island.sim.choose('catapult'); }); await page.waitForTimeout(60); await see('plan', '#mid,#plan,#bar,#pad [data-b]'); await page.evaluate(() => island.sim.choose(null)); if (tag === '320x568' || tag === '568x320') await page.screenshot({ path: `dist/out/history-${lang}-${tag}.png` });
        if (await page.evaluate(() => island.screen !== 'play')) cut.push(`${tag}: not playing`);
        await page.click('#pause'); await see('pause', '#paused button,#paused a'); await page.click('#on'); await page.keyboard.press('b'); await page.waitForFunction(() => island.screen === 'shop'); await see('shop', '#things button', false); await see('shop', '#shop h2,#shut,#have');
        await page.click('#shut'); await page.evaluate(() => { island.sim.me.hp = 0; }); await page.waitForFunction(() => island.screen === 'done'); await see('done', '#done button,#done a,#result');
        if (lang !== 'zh-CN' && await page.evaluate(() => /[\u3000-\u9fff\uff00-\uffef]/.test(document.body.innerText))) cut.push('Chinese');
        await c.close();
      }
      rmSync(file); check(`${lang}: all in its language and on the screen, on six sizes`, !cut.length, cut.join('; '));
    }));
  }
  check('nothing went wrong', !wrong.length, wrong.join(' | '));
  await browser.close();
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
