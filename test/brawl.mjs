// The brawl: the rules on their own, then the page with a keyboard.
// Needs `node build.mjs --brawl` first. `rules` or `keys` runs one part.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

mkdirSync('test/out', { recursive: true });
let failures = 0;
const only = process.argv[2];
const part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };
const bundle = await build({ stdin: { contents: "export * from './src/brawl/sim'; export * from './src/brawl/data';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Sim, idle, HEROES, STATS, PLATS, FLOOR, LIVES, HZ, SHIELD } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));

const everybody = [...Array(12).keys()];
/** Two alone on the floor, `gap` apart, the others far out of the way; nobody moves on their own. */
function duel(hero, gap = 80, other = 'croc') {
  const sim = new Sim(3, everybody, { 0: hero, 6: other });
  sim.s.phase = 'play';
  sim.s.left = 200 * HZ;
  for (const f of sim.s.fighters) if (f.id % 6) f.out = 1e9;
  const [a, b] = [sim.s.fighters[0], sim.s.fighters[6]];
  Object.assign(a, { x: 900, y: FLOOR.y, on: 0, face: 1 });
  Object.assign(b, { x: 900 + gap, y: FLOOR.y, on: 0, face: -1 });
  return { sim, a, b };
}
const press = (sim, input, ticks = 1, other = {}) => { const events = []; for (let i = 0; i < ticks; i++) { sim.step({ 0: { ...idle(), ...input }, 6: { ...idle(), ...other } }); events.push(...sim.events); } return events; };
const flight = (sim, b) => { const x = b.x; for (let i = 0; i < 90 && !b.out; i++) press(sim, {}); return b.out ? Infinity : Math.abs(b.x - x); };

if (part('rules')) {
  {
    const { sim, a, b } = duel('badger');
    press(sim, { hit: true }, 2); press(sim, {}, 20);
    check('a tap hurts and pushes', b.pct > 5 && b.x > 990 && a.dealt === b.pct, `${b.pct.toFixed(1)}%`);
    const one = duel('badger'); press(one.sim, { hit: true }, 2); const near = flight(one.sim, one.b);
    const two = duel('badger'); two.b.pct = 90; press(two.sim, { hit: true }, 2); const far = flight(two.sim, two.b);
    check('the more hurt, the farther', far > near * 2, `${near.toFixed(0)} and ${far.toFixed(0)}`);
    const three = duel('badger'); three.b.pct = 130; press(three.sim, { hit: true }, 50); press(three.sim, {}, 160);
    check('a full charge at 130% sends somebody out', three.b.falls === 1 && three.a.kos === 1 && three.sim.s.lives[1] === LIVES - 1);
    press(three.sim, {}, 120);
    check('and they come back unhurt', !three.b.out && three.b.pct === 0 && three.b.safe >= 0);
  }
  {
    const { sim, b } = duel('badger'); b.team = 0;
    press(sim, { hit: true }, 2); press(sim, {}, 20);
    check('friends cannot be hit', b.pct === 0);
  }
  {
    const { sim, b } = duel('badger');
    press(sim, {}, 3, { guard: true }); press(sim, { hit: true }, 2, { guard: true }); press(sim, {}, 20, { guard: true });
    check('a shield stops a blow', b.pct === 0 && b.shield < SHIELD.hp - 5);
    b.shield = 6; b.x = 980; b.vx = 0; press(sim, { hit: true }, 2, { guard: true }); press(sim, {}, 14, { guard: true });
    check('a worn shield breaks', b.act.do === 'dazed');
    const long = duel('badger'); const seen = press(long.sim, {}, 60 * 6, { guard: true });
    check('so does one held for long', seen.some((e) => e.e === 'broken'));
  }
  {
    const up = duel('badger', 10); up.b.y -= 110; up.b.on = -1; up.b.lag = 12; press(up.sim, { hit: true, y: 1 }, 2); press(up.sim, {}, 14);
    check('up hits above', up.b.pct > 0 && up.b.vy < 0);
    const back = duel('badger', -70); press(back.sim, { hit: true, y: -1 }, 2); press(back.sim, {}, 14);
    check('down hits behind too', back.b.pct > 0 && back.b.x < 830);
  }
  {
    const { sim, a } = duel('badger'); a.x = 500;
    press(sim, { jump: true }, 2); press(sim, {}, 22); press(sim, { jump: true }, 2);
    const twice = a.jumps; press(sim, {}, 20); const v = a.vy; press(sim, { jump: true }, 1);
    check('two jumps, not three', twice === 2 && a.vy >= v);
    press(sim, {}, 80);
    check('two jumps reach the card', a.on === 1, String(a.on));
    press(sim, { y: -1 }, 40); press(sim, {}, 30);
    check('down drops through it', a.on === 0, String(a.on));
  }
  {
    const { sim, a, events } = { ...duel('badger', 400), events: [] };
    press(sim, { hit: true }, 2); events.push(...press(sim, {}, 17)); press(sim, { hit: true }, 1); events.push(...press(sim, {}, 14));
    check('a blow pressed a little early still comes', events.filter((e) => e.e === 'swing').length === 2 || a.act.do === 'swing');
  }
  for (const hero of HEROES) {
    // Off either side and below the floor's top, with the second jump gone.
    const back = [[170, 960], [1750, 960], [110, 820]].map(([x, y]) => {
      const { sim, a } = duel(hero, 80); sim.s.fighters[6].x = 960;
      Object.assign(a, { x, y, on: -1, jumps: 2, vy: 100 });
      const to = x < 960 ? 1 : -1;
      press(sim, { x: to, y: 1, trick: true }, 2);
      for (let i = 0; i < 90 && a.on < 0 && !a.out; i++) press(sim, { x: to });
      return a.on >= 0;
    });
    check(`${hero} gets back (${STATS[hero].rescue})`, back.every(Boolean), back.every(Boolean) ? '' : back.join(' '));
  }
  const trick = (hero, gap = 90, secs = 1.2, before) => { const d = duel(hero, gap); before?.(d); d.events = press(d.sim, { trick: true }, 2); d.mid = d.b.x; d.events.push(...press(d.sim, {}, Math.round(secs * HZ))); return d; };
  const hits = {
    badger: () => trick('badger').b.pct >= 14,
    kangaroo: () => { const d = trick('kangaroo', 200, 2); return d.b.pct >= 4 && d.sim.s.things.some((t) => t.kind === 'copy'); },
    bat: () => { const d = trick('bat', 200, 0.4); return d.b.pct > 0 && d.b.x > 1150; },
    shark: () => { const d = trick('shark', 250, 0.7); return d.b.pct > 0 && d.a.x > 1050; },
    rabbit: () => { const d = trick('rabbit', 90, 0.2, ({ sim, a }) => { press(sim, {}, 140); a.x = 1000; a.pct = 60; sim.s.fighters[6].x = 1080; }); return d.b.pct > 0 && d.a.pct < 20 && Math.abs(d.a.x - 900) < 5; },
    elephant: () => { const d = duel('elephant', 300); press(d.sim, { trick: true }, 30); const pulled = d.b.x < 1080; press(d.sim, {}, 40); return pulled && d.b.pct > 0; },
    croc: () => { const d = duel('croc', 170, 'badger'); press(d.sim, {}, 2, { guard: true }); press(d.sim, { trick: true }, 60, { guard: true }); return d.b.pct > 0; },
    gorilla: () => { const left = trick('gorilla', -150, 0.6); const right = trick('gorilla', 150, 0.6); return left.b.pct > 0 && right.b.pct > 0 && left.b.x < 750; },
    frog: () => { const d = trick('frog', 300, 1.6); return d.events.filter((e) => e.e === 'hit').length >= 2 && d.a.act.do === 'free'; },
    pig: () => { const d = trick('pig', 250, 1.6); return d.b.pct > 0 && d.a.coins > 0 && !d.sim.s.things.length; },
    snail: () => { const d = trick('snail', 330, 1.4); return d.sim.s.things.some((t) => t.kind === 'puddle') && d.b.slow > 0 && d.b.pct > 0; },
    lion: () => { const d = trick('lion', 300, 0.45); return d.b.pin > 0 && d.b.pct > 0; },
  };
  for (const hero of HEROES) check(`${hero}'s own trick`, hits[hero]());
  {
    const { sim } = duel('badger'); sim.s.lives = [5, 5]; sim.s.left = 2;
    press(sim, {}, 3);
    check('a tie at the end goes on', sim.s.phase === 'extra');
    sim.s.fighters[6].y = 2000; press(sim, {}, 1);
    check('until somebody is out', sim.s.phase === 'over' && sim.s.winner === 0);
    const last = duel('badger'); last.sim.s.lives = [1, 9]; last.a.y = 2000; press(last.sim, {}, 1);
    check('no lives left is lost', last.sim.s.phase === 'over' && last.sim.s.winner === 1);
  }
  {
    const run = (sim, n) => { for (let i = 0; i < n; i++) sim.step(); return JSON.stringify(sim.s); };
    const a = new Sim(11); run(a, 1500);
    const b = Sim.from(JSON.parse(JSON.stringify(a.s)));
    check('a saved round goes on exactly alike', run(a, 2500) === run(b, 2500));
    let wrong = '';
    for (let seed = 0; seed < 12; seed++) { const s = new Sim(seed * 91); for (let i = 0; i < 20000 && s.s.phase !== 'over'; i++) { s.step(); for (const f of s.s.fighters) if (![f.x, f.y, f.vx, f.vy, f.pct].every(Number.isFinite) || (!f.out && f.act.do === 'held' && f.act.t > 60)) wrong = `${seed} ${f.hero}`; } if (s.s.phase !== 'over') wrong = `${seed} never ends`; }
    check('twelve whole rounds of bots end well', !wrong, wrong);
  }
}

if (part('keys')) {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(pathToFileURL('dist-brawl/index.html').href);
  await page.waitForSelector('#heroes button');
  check('twelve to choose from', (await page.locator('#heroes button').count()) === HEROES.length);
  check('all fits without scrolling', await page.evaluate(() => { const t = document.getElementById('title'); return t.scrollHeight <= t.clientHeight && t.scrollWidth <= t.clientWidth; }));
  await page.click('[data-hero=frog]');
  await page.click('#start');
  // Alone on the page, and the wait is over.
  await page.evaluate(() => { const s = brawl.sim.s; s.phase = 'play'; s.left = 9999; for (const f of s.fighters) { f.human = true; if (f.id) f.out = 1e9; } Object.assign(s.fighters[0], { x: 500, y: 850, on: 0 }); });
  const me = (k) => page.evaluate((key) => brawl.sim.s.fighters[0][key], k);
  check('the chosen one plays', (await me('hero')) === 'frog');
  await page.keyboard.down('d'); await page.waitForTimeout(400); await page.keyboard.up('d');
  check('D walks right', (await me('x')) > 540, String(Math.round(await me('x'))));
  await page.waitForTimeout(200);
  await page.keyboard.press('Space'); await page.waitForFunction(() => brawl.sim.s.fighters[0].y < 800, null, { timeout: 3000 }).then(() => check('space jumps', true), () => check('space jumps', false));
  await page.waitForFunction(() => brawl.sim.s.fighters[0].on >= 0);
  await page.keyboard.down('j'); await page.waitForTimeout(300);
  check('J held charges', (await me('act')).do === 'charge');
  await page.keyboard.up('j'); await page.waitForFunction(() => brawl.sim.s.fighters[0].act.do === 'swing', null, { timeout: 2000 }).then(() => check('and strikes when let go', true), () => check('and strikes when let go', false));
  await page.waitForTimeout(500);
  await page.keyboard.down('l'); await page.waitForTimeout(150); check('L raises the shield', (await me('act')).do === 'guard'); await page.keyboard.up('l');
  await page.keyboard.press('Escape');
  const tick = await page.evaluate(() => brawl.sim.s.tick); await page.waitForTimeout(200);
  check('Esc stops the clock', tick === (await page.evaluate(() => brawl.sim.s.tick)) && (await page.locator('#pause').isVisible()));
  await page.keyboard.press('Escape');
  await page.evaluate(() => { const s = brawl.sim.s; s.lives = [3, 1]; Object.assign(s.fighters[6], { out: 0, y: 2000 }); });
  await page.waitForSelector('#done:not([hidden])', { timeout: 8000 });
  check('the end says who won', (await page.textContent('#result')) === '蓝队赢了' && (await page.locator('#table tr').count()) === 14);
  await page.click('#again');
  check('again starts anew', await page.evaluate(() => brawl.mode === 'play' && brawl.sim.s.phase === 'count'));
  check('no errors', !errors.length, errors.join(' | '));
  await browser.close();
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
