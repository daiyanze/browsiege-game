// The football: the rules on their own, then the page with a keyboard, on emulated phones and in every language.
// Needs `bun build.mjs --football` first. `rules`, `keys`, `touch` or `words` runs one part.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

mkdirSync('dist/out', { recursive: true });
let failures = 0;
const only = process.argv[2];
const part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };
const bundle = await build({ stdin: { contents: "export * from './games/football/src/sim'; export * from './games/football/src/data';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Sim, idle, L, FORMATIONS, TEAMS } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const URL_ = pathToFileURL('dist/football/index.html').href;

/** An open pitch: play is on, blue attacks to the right, everybody but those in `keep` is far out of the way. */
function open(keep, seed = 5) {
  const sim = new Sim({ seed, formation: '4-3-3', half: 180, level: [0.6, 0.6], human: true });
  const s = sim.s;
  s.phase = 'play';
  s.set = null;
  Object.assign(s.players[0], { x: 1, y: 31 });
  Object.assign(s.players[11], { x: L - 1, y: 31 });
  for (const p of s.players) if (keep[p.id]) Object.assign(p, { vx: 0, vy: 0, ...keep[p.id] }); else if (p.id % 11) p.off = true;
  return { sim, s };
}
const give = (s, id) => { s.ball.held = id; s.people[0].me = id; s.last = s.touched = id; Object.assign(s.ball, { x: s.players[id].x + 1, y: s.players[id].y, z: 0.42, vx: 0, vy: 0, vz: 0 }); };
const run = (sim, n, input = {}, until = () => false) => { const seen = []; for (let i = 0; i < n; i++) { sim.step({ ...idle(), ...input }); seen.push(...sim.events); if (until(seen)) break; } return seen; };
const has = (seen, e, more = {}) => seen.some((q) => q.e === e && Object.entries(more).every(([k, v]) => q[k] === v));

if (part('rules')) {
  check('eleven different animals a side, and 11 places in every formation', new Set(TEAMS.flat()).size === 22 && Object.values(FORMATIONS).every((f) => f.length === 11));
  {
    const play = () => { const sim = new Sim({ seed: 9, formation: '4-4-2', half: 20, level: [0.6, 0.6], human: false }); while (sim.s.phase !== 'over' && sim.s.t < 20000) sim.step(); return sim; };
    const [a, b] = [play(), play()];
    check('the same seed gives the same match, to the end', a.s.phase === 'over' && a.s.half === 2 && JSON.stringify(a.s) === JSON.stringify(b.s), `${a.s.t} steps`);
    check('both teams change ends at half time', a.s.dir[0] === -1);
  }
  {
    const { sim, s } = open({ 9: { x: 60, y: 31 }, 10: { x: 72, y: 31 }, 12: { x: 80, y: 55 } });
    give(s, 9);
    run(sim, 1, { x: 1, pass: true });
    check('a pass goes to the one it points at, who is then steered', s.to === 10 && s.people[0].me === 10);
    const seen = run(sim, 120, {}, (e) => has(e, 'touch', { id: 10 }));
    check('and arrives', has(seen, 'touch', { id: 10 }) && s.ball.held === 10);
  }
  {
    const { sim, s } = open({ 9: { x: 60, y: 31 }, 10: { x: 85, y: 31 }, 12: { x: 74, y: 55 } });
    give(s, 9);
    run(sim, 1, { x: 1, pass: true });
    const seen = run(sim, 120, {}, (e) => has(e, 'offside'));
    check('behind the last but one is offside, and red gets a free kick', has(seen, 'offside', { id: 10 }) && s.set?.kind === 'free' && s.set.team === 1);
    const late = open({ 9: { x: 60, y: 31 }, 10: { x: 85, y: 31 }, 12: { x: 90, y: 20 } });
    give(late.s, 9);
    run(late.sim, 1, { x: 1, pass: true });
    check('level with or behind a defender is not', !has(run(late.sim, 120), 'offside'));
  }
  {
    const shots = (power) => { let high = 0; for (let k = 0; k < 8; k++) { const { sim, s } = open({ 9: { x: 74, y: 31 } }, 20 + k); s.players[11].off = true; give(s, 9); run(sim, power, { x: 1, shoot: true }); run(sim, 3); let z = 0; for (let i = 0; i < 90 && s.phase === 'play'; i++) { sim.step(idle()); if (s.ball.x > L - 1) { z = s.ball.z; break; } } if (z > 3.4) high++; } return high; };
    check('holding the shot for too long lifts it over', shots(48) > shots(12), `${shots(12)} and ${shots(48)} of 8 high`);
    const { sim, s } = open({ 9: { x: 80, y: 31 } });
    s.players[11].off = true;
    give(s, 9);
    run(sim, 14, { x: 1, shoot: true });
    const seen = run(sim, 120, {}, (e) => has(e, 'goal'));
    check('an empty goal is scored in, and red kicks off', has(seen, 'goal', { team: 0, id: 9 }) && s.score[0] === 1);
    s.players.forEach((p) => { p.off = false; });
    run(sim, 215);
    check('after a while', s.set?.kind === 'kickoff' && s.set.team === 1);
  }
  for (const [what, ball, kicker, kind, team] of [
    ['over the sideline is a throw for the others', { x: 50, y: 1, vy: -20, vx: 0 }, 9, 'throw', 1],
    ['off blue behind red is a goal kick', { x: L - 1, y: 10, vx: 20, vy: 0 }, 9, 'goalkick', 1],
    ['off red behind red is a corner', { x: L - 1, y: 10, vx: 20, vy: 0 }, 13, 'corner', 0],
  ]) {
    const { sim, s } = open({ 9: { x: 40, y: 40 }, 13: { x: 60, y: 45 } });
    Object.assign(s.ball, { held: -1, z: 0.42, vz: 0, ...ball });
    s.last = s.touched = kicker;
    run(sim, 30, {}, (e) => has(e, 'set'));
    check(what, s.set?.kind === kind && s.set.team === team, `${s.set?.kind} ${s.set?.team}`);
  }
  {
    let [fouls, pens, won] = [0, 0, 0];
    for (let k = 0; k < 30; k++) {
      // From behind, inside blue's own box: where it goes wrong it is a penalty.
      const { sim, s } = open({ 3: { x: 5.2, y: 31 }, 20: { x: 8, y: 31, face: 0 }, 13: { x: 60, y: 31 } }, 40 + k);
      give(s, 20); s.people[0].me = 3; s.ball.x = 9.5; s.players[20].think = 1e9;
      const seen = run(sim, 40, { x: 1, lob: true }, (e) => has(e, 'foul') || has(e, 'tackle'));
      if (has(seen, 'foul')) { fouls++; if (s.set?.kind === 'penalty' && s.set.team === 1) pens++; }
      if (has(seen, 'tackle')) won++;
    }
    check('sliding in from behind is a foul or wins the ball, in the box a penalty', fouls > 5 && pens === fouls, `${fouls} fouls, ${won} won`);
    let clean = 0;
    for (let k = 0; k < 20; k++) { const { sim, s } = open({ 3: { x: 40, y: 31 }, 20: { x: 45, y: 31, face: Math.PI } }, 80 + k); give(s, 20); s.people[0].me = 3; s.ball.x = 44; s.players[20].think = 1e9; if (has(run(sim, 40, { x: 1, lob: true }, (e) => has(e, 'foul') || has(e, 'tackle')), 'tackle')) clean++; }
    check('from the front it mostly wins the ball', clean > 14, `${clean} of 20`);
    const { sim, s } = open({ 3: { x: 40, y: 31, yellow: true }, 20: { x: 60, y: 31 } });
    for (let k = 0; k < 60 && !s.players[3].off; k++) { s.phase = 'play'; s.set = null; Object.assign(s.players[3], { move: null, x: 40, y: 31 }); sim.foul(s.players[3], s.players[20], 1); }
    check('a second yellow card is a red one', s.players[3].off);
  }
  {
    const { sim, s } = open({ 3: { x: 30, y: 31 }, 5: { x: 33, y: 40 }, 20: { x: 45, y: 31 } });
    give(s, 20); s.people[0].me = 3;
    run(sim, 1, { swap: true });
    check('Q takes somebody else', s.people[0].me === 5);
    const alone = open({ 3: { x: 30, y: 31 }, 20: { x: 45, y: 31 } });
    give(alone.s, 20); alone.s.people[0].me = 3; alone.s.players[20].think = 1e9;
    run(alone.sim, 60, { pass: true });
    check('holding S without the ball goes for it', alone.s.players[3].x > 36, alone.s.players[3].x.toFixed(1));
  }
}

const browser = part('keys') || part('touch') || part('words') ? await chromium.launch() : null;
const ready = async (page) => { await page.goto(URL_); await page.waitForFunction(() => window.football?.mode === 'title'); };
const S = (page, f, a) => page.evaluate(`(${f})(window.football, ${JSON.stringify(a ?? null)})`);
/** Lets the computer play on until something happens. */
const until = (page, what) => S(page, `(f, w) => { const ok = eval(w); for (let i = 0; i < 40000; i++) { f.sim.s.people = []; f.step(1); if (ok(f.sim)) return true; if (f.sim.s.phase === 'over') return false; } return false; }`, what);

if (part('keys')) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await ready(page);
  await page.click('text=3-5-2');
  await page.click('text=难 >> nth=-1');
  await page.click('#start');
  check('the choices count', await S(page, `(f) => f.sim.setup.formation === '3-5-2' && f.sim.setup.level[1] === 1`));
  await S(page, `(f) => { const s = f.sim.s; s.set.team = 0; s.set.taker = 9; s.set.since = 47; }`);
  await page.waitForFunction(() => window.football.sim.s.set?.ready);
  check('it says how to kick off', (await page.textContent('#tip')).includes('S'));
  await page.keyboard.press('s');
  await page.waitForFunction(() => window.football.sim.s.phase === 'play', null, { timeout: 3000 });
  const x = await S(page, `(f) => { const s = f.sim.s; for (const p of s.players) if (p.team) p.off = p.slot > 0; s.ball.held = s.people[0].me; return s.players[s.people[0].me].x; }`);
  await page.keyboard.down('ArrowRight'); await page.keyboard.down('Shift'); await page.waitForTimeout(700);
  check('the arrows run', (await S(page, `(f) => f.sim.s.players[f.sim.s.people[0].me].x`)) > x + 3);
  await page.keyboard.down('d'); await page.waitForTimeout(250);
  check('holding D gathers strength', (await S(page, `(f) => f.sim.s.people[0].charge`)) > 4);
  await page.keyboard.up('d'); await page.keyboard.up('ArrowRight'); await page.keyboard.up('Shift');
  await page.keyboard.press('3');
  check('3 sends the team forward', (await S(page, `(f) => f.sim.s.mind[0]`)) === 2 && (await page.waitForFunction(() => document.getElementById('tactic').textContent === '进攻', null, { timeout: 1000 }).then(() => true, () => false)));
  await page.keyboard.press('Escape');
  const t = await S(page, `(f) => f.sim.s.t`); await page.waitForTimeout(200);
  check('Esc stops the match', (await S(page, `(f) => f.mode`)) === 'paused' && (await S(page, `(f) => f.sim.s.t`)) === t);
  await page.keyboard.press('Escape');
  // A goal is shown again, and any key goes on.
  await S(page, `(f) => { const s = f.sim.s; f.step(200); s.phase = 'play'; s.set = null; s.players[11].off = true; s.last = s.touched = 9; Object.assign(s.ball, { held: -1, x: 95, y: 31, z: 1, vx: 25, vy: 0, vz: 0 }); }`);
  await page.waitForFunction(() => window.football.sim.s.phase === 'goal');
  check('the goal is on the board', (await page.waitForFunction(() => document.getElementById('goals').textContent === '1 - 0', null, { timeout: 1000 }).then(() => true, () => false)));
  await page.waitForFunction(() => window.football.replay, null, { timeout: 8000 });
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'dist/out/football-replay.png' });
  await page.keyboard.press('s');
  await page.waitForFunction(() => !window.football.replay, null, { timeout: 1000 });
  check('a replay follows and can be skipped', true);
  await S(page, `(f) => { f.sim.s.players.forEach((p) => { p.off = false; }); f.sim.s.half = 2; f.sim.s.clock = 180 * 60 + 1500; f.sim.s.phase = 'play'; f.sim.s.set = null; f.sim.whistleEnd(); }`);
  await page.waitForFunction(() => window.football.mode === 'done', null, { timeout: 8000 });
  { const r = await page.evaluate(() => JSON.parse(localStorage.getItem('scores'))?.rounds.at(-1)); check('the round is on the scoreboard', r?.g === 'football' && ['won', 'lost', 'draw', 'done'].includes(r.r), JSON.stringify(r)); }
  check('the end counts everything', (await page.textContent('#final')).includes('1 - 0') && (await page.locator('#table tr').count()) === 9 && (await page.textContent('#scorers')).includes('袋鼠'), `${await page.textContent('#final')}, ${await page.textContent('#scorers')}`);
  await page.screenshot({ path: 'dist/out/football-done.png' });
  await page.click('#again');
  check('and there is another match', (await S(page, `(f) => f.mode`)) === 'play' && (await S(page, `(f) => f.sim.s.score.join()`)) === '0,0');
  await until(page, `(m) => m.s.set?.kind === 'corner' && m.s.set.ready`);
  await page.waitForTimeout(100);
  await page.screenshot({ path: 'dist/out/football-corner.png' });
  check('no errors', errors.length === 0, errors.join('; '));
  await page.close();
}

if (part('touch')) for (const [name, size] of [['iPhone 14', { width: 844, height: 390 }], ['iPhone SE', { width: 667, height: 375 }], ['iPhone 14', { width: 390, height: 844 }]]) {
  const context = await browser.newContext({ ...devices[name], viewport: size, screen: size });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const cdp = await context.newCDPSession(page);
  const label = `${size.width}x${size.height}: `;
  const fingers = {};
  const all = () => Object.entries(fingers).map(([id, [x, y]]) => ({ id: +id, x, y }));
  const down = (id, x, y) => { const type = fingers[id] ? 'touchMove' : 'touchStart'; fingers[id] = [x, y]; return cdp.send('Input.dispatchTouchEvent', { type, touchPoints: all() }); };
  const lift = (id) => { const [x, y] = fingers[id]; delete fingers[id]; return cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ id, x, y }] }); };
  const middle = async (id) => { const r = await page.locator(id).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  await ready(page);
  await page.screenshot({ path: `dist/out/football-title-${size.width}.png` });
  const seen = await page.locator('#start').boundingBox();
  await page.locator('#start').scrollIntoViewIfNeeded();
  check(`${label}no list of games to go back to, for there is none`, !(await page.locator('#title a.hall').isVisible()));
  check(`${label}the button to begin is in view`, !!seen && seen.y + seen.height <= size.height, seen ? Math.round(seen.y + seen.height) : '');
  await page.tap('#start');
  if (size.width < size.height) {
    check(`${label}an upright phone is asked to turn, and may refuse`, (await S(page, `(f) => f.mode`)) === 'turn');
    await page.screenshot({ path: 'dist/out/football-turn.png' });
    await page.tap('#upright');
  }
  await S(page, `(f) => { const s = f.sim.s; s.set.team = 0; s.set.taker = 9; s.set.since = 47; }`);
  await page.waitForFunction(() => window.football.sim.s.set?.ready);
  await down(2, ...(await middle('#b-pass'))); await page.waitForTimeout(60); await lift(2);
  await page.waitForFunction(() => window.football.sim.s.phase === 'play', null, { timeout: 3000 });
  check(`${label}“pass” kicks off`, true);
  const x = await S(page, `(f) => { const s = f.sim.s; for (const p of s.players) if (p.team) p.off = p.slot > 0; s.ball.held = s.people[0].me; return s.players[s.people[0].me].x; }`);
  await down(1, 90, size.height - 90); await down(1, 135, size.height - 90);
  await down(2, ...(await middle('#b-shoot'))); await page.waitForTimeout(350);
  await page.screenshot({ path: `dist/out/football-touch-${size.width}.png` });
  check(`${label}one thumb runs while the other gathers a shot`, (await S(page, `(f) => f.sim.s.players[f.sim.s.people[0].me].x`)) > x + 1 && (await S(page, `(f) => f.sim.s.people[0].charge`)) > 4);
  await lift(2); await lift(1);
  await S(page, `(f) => { const s = f.sim.s; s.players.forEach((p) => { p.off = false; }); s.phase = 'play'; s.set = null; s.ball.held = 20; s.last = s.touched = 20; }`);
  await page.waitForTimeout(80);
  check(`${label}without the ball the buttons are for winning it`, (await page.textContent('#b-lob')) === '铲球' && (await page.textContent('#b-through')) === '换人');
  const boxes = await Promise.all(['#b-shoot', '#b-pass', '#b-through', '#b-lob', '#b-sprint', '#map', '#score', '#hold'].map((q) => page.locator(q).boundingBox()));
  const clash = boxes.some((a, i) => boxes.some((b, j) => j > i && a.x < b.x + b.width - 6 && b.x < a.x + a.width - 6 && a.y < b.y + b.height - 6 && b.y < a.y + a.height - 6 && !(i < 5 && j < 5 && Math.hypot(a.x + a.width / 2 - b.x - b.width / 2, a.y + a.height / 2 - b.y - b.height / 2) > (a.width + b.width) / 2 - 2)));
  check(`${label}nothing lies on top of anything, all of it on the screen`, !clash && boxes.every((r) => r.x >= 0 && r.y >= 0 && r.x + r.width <= size.width && r.y + r.height <= size.height));
  await page.tap('#hold');
  check(`${label}the pause button pauses, no errors`, (await S(page, `(f) => f.mode`)) === 'paused' && !errors.length, errors.join('; '));
  await page.screenshot({ path: `dist/out/football-pause-${size.width}.png` });
  await context.close();
}
// Every language, with the link to the list of games that only the website has.
if (part('words')) for (const lang of ['zh-CN', 'en', 'fr', 'de', 'pt-BR']) {
  const file = `dist/football/words-${lang}.html`;
  writeFileSync(file, readFileSync('dist/football/index.html', 'utf8').replace('<html lang="zh-CN"', `<html lang="${lang}" data-hall="games.html"`));
  const wrong = [];
  for (const [w, h, phone] of [[1280, 720, false], [844, 390, true], [667, 375, true], [390, 844, true]]) {
    const context = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: phone, isMobile: phone });
    const page = await context.newPage();
    page.on('pageerror', (e) => wrong.push(e.message));
    await page.goto(pathToFileURL(file).href);
    await page.waitForFunction(() => window.football?.mode === 'title');
    const look = async (what) => {
      // What sticks out of its box or off the screen, and Chinese where none should be.
      wrong.push(...(await page.evaluate(([zh, what]) => {
        const out = [];
        for (const el of document.querySelectorAll('button, a, #pad [data-b], .panel, #tip, #big, #small, h1, h2, #score, td')) {
          const r = el.getBoundingClientRect();
          if (!r.width || getComputedStyle(el).display === 'none') continue;
          if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth || r.left < -1 || r.right > innerWidth + 1) out.push(`${what} ${innerWidth}: ${el.id || el.className || el.tagName} "${el.textContent.trim().slice(0, 24)}"`);
        }
        if (!zh && /[\u4e00-\u9fff]/.test(document.body.innerText)) out.push(`${what}: Chinese`);
        return out;
      }, [lang === 'zh-CN', what])));
    };
    await look('title');
    const start = await page.locator('#start').boundingBox();
    if (start.y + start.height > h) wrong.push(`title ${w}: the button to begin is out of sight`);
    if (lang === 'fr' || lang === 'de') await page.screenshot({ path: `dist/out/football-${lang}-${w}.png` });
    await page.click('#start');
    if (h > w) { await look('turn'); await page.click('#upright'); }
    for (const kind of ['kickoff', 'throw', 'goalkick', 'corner', 'free', 'penalty']) {
      await S(page, `(f, k) => { const s = f.sim.s; f.sim.begin(k, 0, k === 'corner' ? 95 : k === 'penalty' ? 85.5 : 60, k === 'throw' ? 0 : 31); s.set.since = 47; f.step(33); }`, kind);
      await page.waitForTimeout(60);
      await look(kind);
    }
    // Without the ball the buttons say something else.
    await S(page, `(f) => { const s = f.sim.s; s.phase = 'play'; s.set = null; s.ball.held = 20; s.last = s.touched = 20; }`);
    await page.waitForTimeout(80);
    await look('without');
    if (phone && w > h && (lang === 'de' || lang === 'pt-BR')) await page.screenshot({ path: `dist/out/football-${lang}-play-${w}.png` });
    await page.evaluate(() => document.getElementById('hold').click());
    await look('pause');
    if (lang === 'fr') await page.screenshot({ path: `dist/out/football-pause-fr-${w}.png` });
    await page.click('#on');
    await S(page, `(f) => { f.sim.s.half = 2; f.sim.s.phase = 'play'; f.sim.s.set = null; f.sim.whistleEnd(); }`);
    await page.waitForFunction(() => window.football.mode === 'done', null, { timeout: 8000 });
    await look('done');
    if ((await page.locator('#done a.hall').getAttribute('href')) !== 'games.html' || !(await page.locator('#done a.hall').isVisible())) wrong.push('no way back to the list');
    await context.close();
  }
  rmSync(file);
  check(`${lang}: every word fits, on four screens`, !wrong.length, [...new Set(wrong)].slice(0, 8).join('\n      '));
}
await browser?.close();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
