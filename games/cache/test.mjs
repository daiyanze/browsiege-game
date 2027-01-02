// The cache: the rules by themselves, then the page with a finger, keys and a gamepad. Needs `bun build.mjs --cache`.
// bun games/cache/test.mjs [rules] [keys] [touch] [pad] [words]
import { pick as choose, to } from '../../test/menu-way.mjs';
import { chromium, devices } from '../../shared/tools/browser.mjs';
import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { plug } from '../../test/gamepad.mjs';

let failures = 0;
const only = process.argv.slice(2), part = (n) => !only.length || only.includes(n);
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };
mkdirSync('dist/out/cache', { recursive: true });

if (part('rules')) {
  const out = `dist/out/cache-rules-${process.pid}.mjs`;
  await build({ stdin: { contents: ['sim', 'bot', 'data', 'coins', 'mods'].map((f) => `export * from './games/cache/src/${f}';`).join(''), resolveDir: '.' }, bundle: true, format: 'esm', outfile: out });
  const M = await import(pathToFileURL(out).href);
  rmSync(out);
  const { Sim, groups, swaps, fits, N, W, H, ROW, COL, POP, ALL, FILE, LOCK, WALL, LEVELS, HEROES, SKILLS, skillOf, need, HZ, REST, PRESS } = M;
  /** Nothing goes together here, and nothing can. */
  const dull = () => Array.from({ length: N }, (_, i) => [0, 1, 2, 3, 4, 5][((i % W) + 2 * Math.floor(i / W)) % 6]);
  const calm = (cells, hero = 'badger', mode = 'calm', more = {}) => { const s = new Sim({ seed: 3, mode, people: [{ hero }, ...(mode === 'duel' ? [{ hero: 'owl' }] : [])], ...more }); if (cells) s.s.people[0].cells = cells; s.s.phase = 'play'; return s; };
  const at = (x, y) => y * W + x;
  let turn = 0;
  /** Does one thing, and waits until the board lies still. */
  const go = (s, what, a = -1, b = -1) => { const all = []; s.step({ 0: { n: (turn = s.s.people[0].n + 1), do: what, a, b } }); all.push(...s.events); for (let i = 0; i < 2000 && (s.s.people[0].phase !== 'idle' || i < 2) && s.s.phase === 'play'; i++) { s.step(); all.push(...s.events); } return all; };
  const first = (list, e) => list.find((v) => v.e === e);
  const set = (pairs) => { const c = dull(); for (const [x, y, v] of pairs) c[at(x, y)] = v; return c; };

  check('the quiet board is quiet', !groups(dull()).length);
  check('three in a line go, in both ways', groups(set([[0, 0, 5], [1, 0, 5], [2, 0, 5]])).length === 1 && groups(set([[3, 2, 0], [3, 3, 0], [3, 4, 0]])).some((g) => g.all.length === 3));
  check('four make a bar along their line', groups(set([[0, 7, 1], [1, 7, 1], [2, 7, 1], [3, 7, 1]])).some((g) => g.made === ROW) && groups(set([[0, 0, 1], [0, 1, 1], [0, 2, 1], [0, 3, 1]])).some((g) => g.made === COL));
  check('five make Select All', groups(set([0, 1, 2, 3, 4].map((x) => [x, 7, 1]))).some((g) => g.made === ALL));
  const corner = groups(set([[0, 5, 1], [0, 6, 1], [0, 7, 1], [1, 7, 1], [2, 7, 1]]));
  check('a corner makes a popup, in the corner', corner.some((g) => g.made === POP && g.i === at(0, 7)));
  check('what is locked does not count', !groups(set([[0, 0, 5], [1, 0, 5 | LOCK], [2, 0, 5]])).length);
  {
    const c = set([[0, 7, 1], [1, 7, 1], [2, 6, 1], [2, 7, 3]]), s = calm(c);
    check('a swap is only one where something comes of it', fits(c, at(2, 6), at(2, 7)) && !fits(c, at(5, 0), at(6, 0)) && !fits(c, at(0, 0), at(2, 0)));
    const e = go(s, 'swap', at(2, 6), at(2, 7)), p = s.s.people[0];
    check('three go, points come, the board is full again', first(e, 'clear')?.points === 30 && p.score >= 30 && p.cells.every((v) => v >= 0) && p.moves === 1);
    const was = [...p.cells], x = [...Array(N).keys()].find((i) => i % W < W - 1 && !fits(p.cells, i, i + 1)), f = go(s, 'swap', x, x + 1);
    check('a swap that does nothing goes back and costs nothing', !!first(f, 'back') && p.moves === 1 && p.cells.join() === was.join());
  }
  const blast = (cells, a, b) => { const e = go(calm(cells), 'swap', a, b), c = first(e, 'clear'); return new Set(c.at.map(([i]) => i)); };
  const rowBar = blast(set([[0, 7, 1 | ROW], [1, 7, 1], [2, 6, 1], [2, 7, 3]]), at(2, 6), at(2, 7)), colBar = blast(set([[0, 7, 1 | COL], [1, 7, 1], [2, 6, 1], [2, 7, 3]]), at(2, 6), at(2, 7)), pop = blast(set([[0, 7, 1], [1, 7, 1 | POP], [2, 6, 1], [2, 7, 3]]), at(2, 6), at(2, 7));
  check('a bar takes its row or its column, a popup nine cells', [0, 1, 2, 3, 4, 5, 6].every((x) => rowBar.has(at(x, 7))) && Array.from({ length: H }, (_, y) => at(0, y)).every((i) => colBar.has(i)) && [at(0, 6), at(2, 6)].every((i) => pop.has(i)) && pop.size === 6, `${rowBar.size} ${colBar.size} ${pop.size}`);
  { const c = set([[3, 3, ALL]]), k = c[at(4, 3)], n = c.filter((v) => v === k).length, got = blast(c, at(3, 3), at(4, 3)); check('Select All takes every stone of the colour it is swapped with', got.size === n + 1, `${got.size} ${n}`); }
  { const c = set([[3, 3, 1 | ROW], [4, 3, 2 | COL]]), got = blast(c, at(3, 3), at(4, 3)); check('two bars make a cross', got.size >= W + H - 1, got.size); const both = blast(set([[3, 3, 1 | POP], [4, 3, 2 | POP]]), at(3, 3), at(4, 3)); check('two popups make a big one', both.size >= 25, both.size); check('two Select All take everything', blast(set([[3, 3, ALL], [4, 3, ALL]]), at(3, 3), at(4, 3)).size === N); }
  { const c = set([[0, 7, 1], [1, 7, 1], [2, 6, 1], [2, 7, 3], [3, 7, 2 | LOCK]]), s = calm(c); s.s.people[0].dust[at(0, 7)] = 2; const e = go(s, 'swap', at(2, 6), at(2, 7)); check('a match beside it opens a lock, and one on dust takes one layer', e.some((v) => v.e === 'open' && v.i === at(3, 7)) && first(e, 'wiped')?.i === at(0, 7)); }
  { const c = set([[0, 7, 1], [1, 7, 1], [2, 6, 1], [2, 7, 3], [0, 6, FILE]]), s = calm(c); s.s.files = 1; const e = go(s, 'swap', at(2, 6), at(2, 7)); check('a file that comes to the bottom is saved', first(e, 'file')?.i === at(0, 7) && !s.s.files && !s.s.people[0].cells.some((v) => (v & 7) === FILE && v >= 0)); }
  { const c = dull(); c[at(0, 4)] = WALL; for (const [x, v] of [[0, 1], [1, 1], [2, 3]]) c[at(x, 7)] = v; c[at(2, 6)] = 1; const s = calm(c); go(s, 'swap', at(2, 6), at(2, 7)); check('new stones come in under a wall too', s.s.people[0].cells[at(0, 4)] === WALL && s.s.people[0].cells.every((v) => v !== -1)); }
  { const s = calm(dull()), p = s.s.people[0]; p.cells = dull(); s.rest(p); check('no way to go: laid out anew, by itself', p.phase === 'mix' && swaps(p.cells).length > 0 && !groups(p.cells).length); }

  // What each animal can do.
  check('every animal is there once and can do something', HEROES.length === 36 && new Set(HEROES).size === 36 && SKILLS.every((k) => HEROES.filter((h) => skillOf(h) === k).length > 3));
  const use = (hero, a = -1, b = -1, mode = 'calm', prep = () => {}) => { const s = calm(dull(), hero, mode), p = s.s.people[0]; p.charge = 999; prep(s, p); const e = go(s, 'skill', a, b); return { s, p, e, n: first(e, 'clear')?.at.length ?? 0 }; };
  check('the smash takes five, the cheeks six, the vacuum eight', use('badger', at(3, 3)).n === 5 && use('hamster', at(3, 3)).n === 6 && use('elephant', at(3, 3)).n === 8);
  { const r = use('fox', at(0, 7), at(3, 2), 'calm', (s, p) => { p.cells = set([[1, 7, 1], [2, 7, 1], [3, 2, 1], [0, 7, 4]]); }); check('the fox swaps two that are far apart', r.n >= 3 && !r.p.charge === false && r.p.moves === 0); }
  { const r = use('chameleon', at(3, 3)); check('nine of one colour go', r.n >= 9 && !!first(r.e, 'made'), r.n); }
  { const r = use('octopus'); check('three stones become bars', r.e.filter((v) => v.e === 'made').length >= 3); }
  { const r = use('frog', -1, -1, 'calm', (s, p) => { p.cells[3] |= LOCK; p.dust.fill(1, 20, 30); }); check('the frog opens locks and wipes five', r.e.some((v) => v.e === 'open' && v.i === 3) && r.e.filter((v) => v.e === 'wiped').length >= 5); }
  { const s = calm(null, 'sloth', 'level'), was = s.s.steps; s.s.people[0].charge = 99; go(s, 'skill'); const r = calm(null, 'sloth', 'rush'), t = r.s.clock; r.s.people[0].charge = 99; r.step({ 0: { n: 1, do: 'skill', a: -1, b: -1 } }); const d = calm(null, 'sloth', 'duel'); d.s.people[0].charge = 99; d.step({ 0: { n: 1, do: 'skill', a: -1, b: -1 } }); check('the sloth has more moves, more time, or stops the other', s.s.steps === was + REST.steps && r.s.clock > t + 4 * HZ && d.s.people[1].ice > 3 * HZ && use('sloth').n === REST.stones); }
  { const s = calm(dull()), p = s.s.people[0]; p.charge = need('smash', 'calm') - 1; const e = go(s, 'skill', at(3, 3)); check('nothing before it is full', !first(e, 'skill')); }

  // The levels and the other ways to play.
  check('twenty levels, a big popup in every tenth', LEVELS.length === 20 && LEVELS[9].foe && LEVELS[19].foe && LEVELS.every((l) => l.steps > 9 && (!l.map || (l.map.length === H && l.map.every((r) => /^[.#dDLF]{7}$/.test(r))))));
  check('every level begins with something to do, and nothing that goes by itself', LEVELS.every((_, level) => [1, 2, 3].every((seed) => { const s = new Sim({ seed, mode: 'level', level, people: [{ hero: 'fox' }] }); return swaps(s.s.people[0].cells).length && !groups(s.s.people[0].cells).length && !s.clear; })));
  const level = (n, seed = 4) => { const s = new Sim({ seed, mode: 'level', level: n, people: [{ hero: 'badger' }] }); return s; };
  const step = (s) => { const [a, b] = M.best(s, s.s.people[0]); return go(s, 'swap', a, b); };
  { const s = level(0), was = s.s.steps; step(s); const one = s.s.steps === was - 1; s.s.steps = 1; const e = step(s); check('each move costs one, and with the last one it is lost', one && s.s.phase === 'over' && s.s.won === -1 && first(e, 'over')?.won === -1); }
  { const s = level(0); s.s.want.fill(0); s.s.want[0] = 0; const p = s.s.people[0], left = s.s.steps, had = p.score, e = step(s); check('all goals met: won, and what is left counts', s.s.won === 0 && p.score >= had + (left - 1) * 150 && !!first(e, 'over')); }
  { const s = level(9), was = s.s.foe.hp; let locks = 0; for (let i = 0; i < 3; i++) locks += step(s).filter((v) => v.e === 'foe').flatMap((v) => v.at).length; check('the big popup loses by what goes, and locks two stones every third move', s.s.foe.hp < was && locks === 2, `${was} ${s.s.foe.hp} ${locks}`); }
  { const s = new Sim({ seed: 5, mode: 'duel', people: [{ hero: 'fox' }, { hero: 'owl' }] }); let n = 0; while (s.s.phase === 'count' && n++ < 400) s.step({ 0: { n: 1, do: 'swap', a: 0, b: 1 } }); check('versus counts down first', n > 2.9 * HZ && n < 3.1 * HZ); const [a, b] = s.s.people; a.chain = PRESS.power * 2 + 1; a.power = 0; s.turn(a); const sent = b.owe; b.chain = PRESS.power + 1; b.power = 0; s.turn(b); const held = b.owe; for (let i = 0; i < 4 * HZ; i++) s.step(); check('chains send grey rows, and one can send them off before they land', sent === 2 && held === 1 && !b.owe && b.cells.filter((v) => v & LOCK && v > 0).length >= W - 1, `${sent} ${held}`); a.score = 500; b.score = 90; s.s.clock = 1; for (let i = 0; i < 400 && s.s.phase !== 'over'; i++) s.step(); check('the most points win when the time is up', s.s.won === 0); }
  { const s = new Sim({ seed: 6, mode: 'duel', people: [{ hero: 'fox', bot: 1 }, { hero: 'owl', bot: 1 }, { hero: 'pig', bot: 1 }, { hero: 'squirrel', bot: 1 }] }); let bad = 0; for (let i = 0; i < 60 * 130 && s.s.phase !== 'over'; i++) { s.step(); for (const p of s.s.people) if (p.phase === 'idle' && p.cells.some((v) => v < 0)) bad++; } check('four computers play to the end, and no board has a hole', s.s.phase === 'over' && !bad && s.s.people.every((p) => p.score > 500), s.s.people.map((p) => p.score).join()); }
  { const a = level(3), b = level(3); for (let i = 0; i < 4; i++) { step(a); step(b); } const c = Sim.from(structuredClone(a.s)); step(a); step(c); check('the same seed and moves come out the same, also after it was saved', JSON.stringify(a.s) === JSON.stringify(c.s) && a.s.people[0].score >= b.s.people[0].score); }
  { const s = level(0); check('coins: for what goes, and for winning', M.made({ ...s.s, people: [{ cleared: 100 }] }) === 60 && M.prize({ ...s.s, phase: 'over', won: 0 }) === 200 && !M.prize({ ...s.s, phase: 'over', won: -1 })); }

  // Mods: the numbers, the gifts of one, and what is not allowed.
  const { KIND, apply, RULES } = M, raw = JSON.parse(readFileSync('games/cache/mods/nonstop.json', 'utf8'));
  check('a mod with nonsense is refused', KIND.check({ ...raw, need: { trade: -4 } }).length > 0 && !KIND.check(raw).length, JSON.stringify(KIND.check(raw)));
  { const s = calm(dull()), g = RULES.game(s), p = s.s.people[0]; g.give('pop', 2); g.fill(9); g.points(50); g.more(5); check('a mod can give, fill and count', p.cells.filter((v) => (v & 24) === POP).length === 2 && p.charge === 9 && p.score === 50 && !s.s.steps && RULES.names({ e: 'clear', p: 0, chain: 2, at: [[1, 1]], points: 9 }).join() === 'clear,1,2,mine'); }
  { const hp = LEVELS[9].foe.hp; apply(raw); check('a mod changes the numbers', M.NEED.trade === 12 && M.TIME.duel === 180 && LEVELS[9].foe.hp === hp * 2 && new Sim({ seed: 1, mode: 'level', level: 9, people: [{ hero: 'fox' }] }).s.foe.hp === hp * 2); }
}

const pages = ['keys', 'touch', 'pad', 'words'].filter(part);
if (pages.length) {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), raw = readFileSync('dist/cache/index.html', 'utf8');
  const open = async (set, { lang = 'zh-CN', kept = null, before = null } = {}) => {
    const file = `dist/cache/t-${lang}.html`;
    writeFileSync(file, raw.replace('lang="zh-CN"', `lang="${lang}"`));
    const c = await browser.newContext(set), p = await c.newPage(), errors = [];
    p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    if (before) await before(p);
    if (kept) await p.addInitScript((k) => { if (!localStorage.getItem('cache')) localStorage.setItem('cache', JSON.stringify(k)); }, kept);
    await p.goto(pathToFileURL(file).href);
    await p.waitForFunction(() => window.gems?.mode === 'title');
    return { p, c, errors };
  };
  const ready = (p) => p.waitForFunction(() => gems.mode === 'play' && gems.sim.s.phase === 'play' && gems.sim.s.people[0].phase === 'idle', null, { timeout: 9000 });
  const spot = (p, i) => p.evaluate((i) => gems.view.spot(0, i), i), moves = (p) => p.evaluate(() => gems.sim.s.people[0].moves);
  const moved = (p, n) => p.waitForFunction((n) => gems.sim.s.people[0].moves === n, n, { timeout: 5000 }).then(() => true, () => false);
  /** What lies on something else, sticks out or is too small for a finger. */
  const faults = (p, fingers) => p.evaluate((fingers) => {
    const see = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'contents' ? r : null; }, out = [], panel = [...document.querySelectorAll('.mn-panel')].find((e) => !e.hidden), sel = panel ? 'button,a,h1,h2,p,dl,#rules,#knack,#stars,#sum,#table,#coins' : '#what,#goals,#count,#skill,#btns button,#mid,#hp,#foetext,.rival,#foe,#hero', all = [...(panel ?? document.getElementById('hud')).querySelectorAll(sel)].map((e) => [e, see(e)]).filter(([, r]) => r);
    for (const [e, r] of all) {
      const n = e.id || e.textContent.slice(0, 14);
      if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push(`${n} sticks out`);
      if (fingers && e.tagName === 'BUTTON' && (r.height < 41.5 || r.width < 38)) out.push(`${n} is small ${Math.round(r.width)}x${Math.round(r.height)}`);
      if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline' && e.id !== 'mid') out.push(`${n} is cut`);
    }
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const [a, r] = all[i], [b, q] = all[j]; if (!a.contains(b) && !b.contains(a) && Math.min(r.right, q.right) - Math.max(r.left, q.left) > 2 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 2) out.push(`${a.id || a.textContent.slice(0, 9)} on ${b.id || b.textContent.slice(0, 9)}`); }
    return out;
  }, fingers);
  const none = (name, list) => check(name, !list.length, list.slice(0, 6).join('; '));

  const keys = async () => {
    const { p, c, errors } = await open({ viewport: { width: 1280, height: 800 } });
    none('keys: the title has room for everything', await faults(p));
    check('keys: a first visit may only play the first level', await p.evaluate(() => document.querySelectorAll('#levels button:not(:disabled)').length) === 1);
    const chosen = (q) => q.evaluate(() => ['modes', 'levels', 'many', 'efforts', 'heroes'].map((id) => Array.from(document.querySelectorAll(`#${id} [aria-pressed=true]`), (b) => b.dataset.value).join('+')).join());
    check('keys: what is chosen in the beginning', await chosen(p) === 'level,0,2,1,fox', await chosen(p));
    {
      const o = await open({ viewport: { width: 1280, height: 800 } }), again = async (kept) => { await o.p.evaluate((k) => { localStorage.cache = JSON.stringify(k); }, kept); await o.p.reload(); await o.p.waitForFunction(() => globalThis.gems?.mode === 'title'); return chosen(o.p); };
      const one = await again({ mode: 'duel', hero: 'owl', many: 4, effort: 0, level: 1, stars: [2] }); check('keys: the last choice is there again', one === 'duel,1,4,0,owl', one);
      const two = await again({ mode: 'gone', hero: 7, many: 9, effort: 'x', level: 5 }); check('keys: what is not there any more or still locked is not', two === 'level,0,2,1,fox', two);
      await o.p.focus('#heroes [data-value=fox]'); await o.p.keyboard.press('ArrowRight'); const near = await o.p.evaluate(() => [document.activeElement.dataset.value, document.querySelector('#heroes [aria-pressed=true]').dataset.value]); check('keys: an arrow chooses an animal', near[0] !== 'fox' && near[0] === near[1], near.join()); await o.c.close();
    }
    await p.keyboard.press('KeyF'); await ready(p);
    none('keys: nothing lies on anything during a level', await faults(p));
    // A move as one makes it: to the stone, take it, push it.
    // Let go and pressed again before the next picture would be one press.
    const play = async () => {
      const [a, b] = await p.evaluate(() => gems.swaps()), at = await p.evaluate(() => gems.at), tap = async (k, n) => { for (let i = 0; i < n; i++) { const was = await p.evaluate(() => gems.at); await p.keyboard.press(k, { delay: 40 }); await p.waitForFunction((w) => gems.at !== w, was, { timeout: 3000 }).catch(() => {}); await p.evaluate(() => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f)))); } };
      const [dx, dy] = [(a % 7) - (at % 7), Math.floor(a / 7) - Math.floor(at / 7)];
      await tap(dx > 0 ? 'ArrowRight' : 'ArrowLeft', Math.abs(dx)); await tap(dy > 0 ? 'ArrowDown' : 'ArrowUp', Math.abs(dy));
      const there = await p.evaluate(() => gems.at) === a; await p.keyboard.press('Space', { delay: 40 }); await p.waitForTimeout(60); const took = await p.evaluate(() => gems.held) === a;
      await p.keyboard.press(b - a === 1 ? 'KeyD' : 'KeyS', { delay: 40 });
      return there && took;
    };
    check('keys: arrows go to a stone, Space takes it, a direction swaps', await play() && await moved(p, 1)); await ready(p);
    await p.keyboard.press('KeyH', { delay: 40 }); await p.waitForTimeout(60); check('keys: H shows a move', await p.evaluate(() => gems.hint.length) === 2);
    await p.evaluate(() => { gems.sim.s.people[0].charge = 99; }); await p.keyboard.press('KeyF', { delay: 40 }); await p.waitForTimeout(80); const aims = await p.evaluate(() => gems.aims), top = await p.evaluate(() => gems.at < 7);
    await p.keyboard.press('Space', { delay: 40 }); await p.waitForTimeout(60); await p.keyboard.press(top ? 'ArrowDown' : 'ArrowUp', { delay: 40 }); await p.waitForTimeout(60); await p.keyboard.press('Space', { delay: 40 }); await p.waitForTimeout(120);
    check('keys: F asks for two places, and then the fox swaps them', aims && await p.evaluate(() => gems.sim.s.people[0].used === 1 && !gems.aims)); await ready(p);
    const [x, y] = await p.evaluate(() => gems.swaps()), [ax, ay] = await spot(p, x), [bx, by] = await spot(p, y), n = await moves(p); await p.mouse.move(ax, ay); await p.mouse.down(); await p.mouse.move(bx, by, { steps: 4 }); await p.mouse.up(); check('mouse: pulling a stone aside swaps it', await moved(p, n + 1)); await ready(p);
    await p.keyboard.press('Escape'); const held = await p.evaluate(() => gems.sim.s.tick); await p.waitForTimeout(200); check('keys: Escape stops, nothing goes on', await p.evaluate((t) => gems.mode === 'paused' && gems.sim.s.tick === t, held)); none('keys: the pause page fits', await faults(p)); await p.keyboard.press('Enter'); await p.waitForFunction(() => gems.mode === 'play');
    await p.evaluate(() => { gems.sim.s.want.fill(0); }); const [a, b] = await p.evaluate(() => gems.swaps()); await p.evaluate(([a, b]) => gems.act('swap', a, b), [a, b]); await p.waitForFunction(() => gems.mode === 'done', null, { timeout: 15000 });
    check('keys: won, with stars, and the next level is open', await p.evaluate(() => document.getElementById('stars').textContent.includes('★') && !document.getElementById('next').hidden && JSON.parse(localStorage.getItem('cache')).stars[0] > 0)); none('keys: the last page fits', await faults(p));
    await p.keyboard.press('Enter'); await ready(p); check('keys: Enter goes on to level two', await p.evaluate(() => gems.sim.s.level) === 1);
    check('keys: each round stands on the scoreboard once', await p.evaluate(() => { const r = JSON.parse(localStorage.getItem('scores')).rounds; return r.length === 1 && r[0].g === 'cache' && r[0].r === 'won'; }));
    check('keys: no errors', !errors.length, errors.join('; ')); await c.close();
    // Every way to play, at once to its end.
    const o = await open({ viewport: { width: 1100, height: 700 } });
    for (const m of ['duel', 'rush', 'calm']) {
      await choose(o.p, `#modes [data-value=${m}]`); if (m === 'duel') await choose(o.p, '#many [data-value="4"]');
      none(`${m}: the title fits`, await faults(o.p)); await o.p.click('#start'); await ready(o.p); none(`${m}: nothing lies on anything`, await faults(o.p));
      const boards = await o.p.evaluate(() => gems.view.boards.size); await o.p.evaluate(() => { const q = gems.swaps(); gems.act('swap', ...q); gems.sim.s.people[0].score = 9000; }); await o.p.waitForTimeout(400); await ready(o.p);
      if (m === 'calm') { await o.p.keyboard.press('KeyP'); await o.p.click('#leave'); } else await o.p.evaluate(() => { gems.sim.s.clock = 2; });
      await o.p.waitForFunction(() => gems.mode === 'done', null, { timeout: 15000 }); none(`${m}: the last page fits`, await faults(o.p));
      check(`${m}: comes to its end and is kept`, await o.p.evaluate((m) => (m === 'duel' ? document.querySelectorAll('#table li').length === 4 : JSON.parse(localStorage.getItem('cache')).tops[m] >= 9000), m) && boards === (m === 'duel' ? 4 : 1)); await o.p.click('#other');
    }
    check('modes: no errors', !o.errors.length, o.errors.join('; ')); await o.c.close();
  };
  const touch = async () => {
    for (const [name, set] of [['upright', { ...devices['iPhone 13'] }], ['sideways', { ...devices['iPhone 13 landscape'] }], ['small', { viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true }], ['small sideways', { viewport: { width: 568, height: 320 }, hasTouch: true, isMobile: true }]]) {
      const { defaultBrowserType: _, ...rest } = set, { p, c, errors } = await open(rest, { kept: { stars: Array(20).fill(1), level: 17, hero: 'badger' } }), tap = async (i) => { const [x, y] = await spot(p, i); await p.touchscreen.tap(x, y); };
      await p.touchscreen.tap(3, 3); none(`${name}: the title fits a thumb`, await faults(p, true));
      await p.tap('#start'); await ready(p); await p.waitForTimeout(100); none(`${name}: a level with a big popup fits`, await faults(p, true));
      const size = await p.evaluate(() => gems.view.boards.get(0).c); check(`${name}: a cell is large enough for a finger`, size >= (name.includes('sideways') ? 36 : 42), size.toFixed(1));
      let [a, b] = await p.evaluate(() => gems.swaps()); await tap(a); await p.waitForTimeout(60); await tap(b); check(`${name}: two taps swap`, await moved(p, 1)); await ready(p);
      [a, b] = await p.evaluate(() => gems.swaps()); const [ax, ay] = await spot(p, a), [bx, by] = await spot(p, b), cdp = await c.newCDPSession(p), at = (x, y) => [{ x, y, id: 1 }]; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(ax, ay) }); for (const t of [0.3, 0.7]) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(ax + (bx - ax) * t, ay + (by - ay) * t) }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); check(`${name}: a swipe swaps`, await moved(p, 2)); await ready(p);
      await p.evaluate(() => { gems.sim.s.people[0].charge = 99; }); await p.waitForTimeout(80); await p.tap('#skill'); await p.waitForTimeout(60); const aims = await p.evaluate(() => gems.aims); await tap(await p.evaluate(() => gems.sim.s.people[0].cells.findIndex((v, i) => i > 21 && v >= 0))); await p.waitForTimeout(150); check(`${name}: the skill is a button and a tap`, aims && await p.evaluate(() => gems.sim.s.people[0].used === 1)); await ready(p);
      await p.tap('#tipper'); await p.waitForTimeout(60); check(`${name}: the hint is a button`, await p.evaluate(() => gems.hint.length === 2));
      await p.screenshot({ path: `dist/out/cache/${name.replace(' ', '-')}.png` });
      await p.tap('#pause'); await p.waitForFunction(() => gems.mode === 'paused'); none(`${name}: the pause fits`, await faults(p, true)); await p.tap('#leave'); await choose(p, '#modes [data-value=duel]'); await choose(p, '#many [data-value="4"]'); none(`${name}: the versus title fits`, await faults(p, true)); await p.tap('#start'); await ready(p); none(`${name}: four boards fit`, await faults(p, true));
      await p.evaluate(() => { gems.sim.s.clock = 2; }); await p.waitForFunction(() => gems.mode === 'done', null, { timeout: 15000 }); none(`${name}: the last page fits`, await faults(p, true)); check(`${name}: no errors`, !errors.length, errors.join('; ')); await c.close();
    }
  };
  const pad = async () => {
    let to; const { p, c, errors } = await open({ viewport: { width: 1280, height: 720 } }, { before: async (q) => { to = await plug(q); } }), push = async (...b) => { await to.press(...b); await p.waitForTimeout(40); };
    await push('up', 'down');
    await push('r1'); const mode = () => p.evaluate(() => document.querySelector('#modes [aria-pressed=true]').dataset.value), was = await mode(); await push('west'); const took = await mode(); await push('left'); check('pad: one button changes the mode, and the cross goes back', was === 'level' && took === 'duel' && await mode() === 'level', `${was} ${took}`); await push('menu');
    await ready(p); check('pad: begins without a key or a finger', await p.evaluate(() => document.body.classList.contains('gamepad')));
    const [a, b] = await p.evaluate(() => gems.swaps()), at = await p.evaluate(() => gems.at), dx = (a % 7) - (at % 7), dy = Math.floor(a / 7) - Math.floor(at / 7); for (let i = 0; i < Math.abs(dx); i++) await push(dx > 0 ? 'right' : 'left'); for (let i = 0; i < Math.abs(dy); i++) await push(dy > 0 ? 'down' : 'up');
    const there = await p.evaluate(() => gems.at) === a; await push('south'); await push(b - a === 1 ? 'right' : 'down'); check('pad: the cross goes, the lower button takes, the cross swaps', there && await moved(p, 1)); await ready(p);
    await push('north'); check('pad: the upper button shows a move', await p.evaluate(() => gems.hint.length) === 2);
    await p.evaluate(() => { gems.sim.s.people[0].charge = 99; }); await push('west'); const aims = await p.evaluate(() => gems.aims); await push('east'); check('pad: the left button aims, the right one leaves it', aims && !await p.evaluate(() => gems.aims));
    check('pad: the skill shows its button', await p.evaluate(() => { const k = document.querySelector('#skill kbd').textContent; return k && k !== 'F'; }));
    await push('menu'); await p.waitForFunction(() => gems.mode === 'paused'); const text = await p.evaluate(() => [...document.querySelectorAll('#paused [data-mn-hint]')].map((e) => e.dataset.mnHint).join(' ')); check('pad: the hints name its buttons', !/Esc|R/.test(text) && text.length > 4, text); await push('south'); await p.waitForFunction(() => gems.mode === 'play');
    await p.evaluate(() => { gems.sim.s.steps = 1; }); const q = await p.evaluate(() => gems.swaps()); await p.evaluate((q) => { gems.sim.s.want.fill(99); gems.act('swap', ...q); }, q); await p.waitForFunction(() => gems.mode === 'done', null, { timeout: 15000 }); await push('south'); await ready(p); check('pad: lost, and once more with one button', await p.evaluate(() => gems.sim.s.level === 0 && gems.sim.s.people[0].moves === 0));
    check('pad: no errors', !errors.length, errors.join('; ')); await c.close();
  };
  const words = async () => {
    const seen = {};
    await Promise.all(['zh-CN', 'en', 'fr', 'de', 'pt'].map(async (lang) => {
      for (const [w, h, t] of [[1280, 720, false], [360, 640, true], [667, 375, true]]) {
        const { p, c, errors } = await open({ viewport: { width: w, height: h }, hasTouch: t, isMobile: t }, { lang, kept: { stars: Array(20).fill(3), level: 17, hero: 'sloth', tops: { rush: 123456 } } }), tag = `${lang} ${w}x${h}`, bad = []; if (t) await p.touchscreen.tap(2, 2);
        for (const m of ['rush', 'duel', 'level']) { await choose(p, `#modes [data-value=${m}]`); bad.push(...(await faults(p, t)).map((v) => `${m} ${v}`)); }
        seen[lang] = await p.evaluate(() => document.getElementById('title').innerText); await p.click('#start'); await ready(p); await p.evaluate(() => { gems.sim.s.people[0].score = 88888; gems.sim.s.people[0].charge = 99; }); await p.waitForTimeout(100); bad.push(...(await faults(p, t)).map((v) => `play ${v}`));
        if (!t) await p.screenshot({ path: `dist/out/cache/${lang}.png` }); await p.click('#pause'); bad.push(...(await faults(p, t)).map((v) => `pause ${v}`)); await p.click('#on'); await p.evaluate(() => { Object.assign(gems.sim.s, { phase: 'over', won: 0 }); gems.end(); }); await p.waitForTimeout(50); bad.push(...(await faults(p, t)).map((v) => `end ${v}`)); none(`${tag}: everything can be read`, bad); if (errors.length) check(`${tag}: no errors`, false, errors.join()); await c.close();
      }
    }));
    check('five languages, none like another', new Set(Object.values(seen)).size === 5);
  };
  await Promise.all(Object.entries({ keys, touch, pad, words }).filter(([k]) => part(k)).map(async ([k, run]) => { try { await run(); } catch (e) { check(`${k}: runs to its end`, false, String(e.stack).split('\n').slice(0, 3).join(' ')); } }));
  await browser.close();
  for (const l of ['zh-CN', 'en', 'fr', 'de', 'pt']) rmSync(`dist/cache/t-${l}.html`, { force: true });
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
