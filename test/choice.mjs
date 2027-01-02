// The buttons to choose the hero, the level and so on, in every game that has them from the engine's `Choice`:
// `bun test/choice.mjs [id...]`, after `bun build.mjs --<id>` for each. Nothing named is every game that uses it.
//   exactly one is pressed in each group, a press takes another one, the focus stays on it, it is still chosen after
//   the page was opened again, and something in the save that is not there (any more) does no harm.
import { chromium } from '../shared/tools/browser.mjs';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const src = (id) => (existsSync(`games/${id}/src/main.ts`) ? readFileSync(`games/${id}/src/main.ts`, 'utf8') : '');
const BOARD = ['gomoku', 'chess', 'xiangqi'];
/** These keep what is chosen when a game begins, and not before. */
const LATER = ['slide', 'cache'];
/** Two players or practice is asked anew each time. */
const ANEW = { fighter: ['kinds', 'dummies'] };
/** What has to be chosen before the rest: each kind of billiards has its own number of frames. */
const FIRST = { pool: 'kinds' };
const ids = process.argv.length > 2 ? process.argv.slice(2) : readdirSync('games').filter((id) => BOARD.includes(id) || /\bChoice\b.*shared\/engine'/.test(src(id)));
if (process.env.IDS) { console.log('IDS', ...ids); process.exit(); }
let failures = 0;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || extra === '' ? '' : `  ${extra}`}`); };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const id of ids) {
  const file = resolve(`dist/${id}/index.html`);
  if (!existsSync(file)) { check(`${id}: is built`, false, `bun build.mjs --${id}`); continue; }
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const groups = () => page.evaluate(() => [...new Set(Array.from(document.querySelectorAll('[data-value]'), (b) => b.closest('[role=group]')))].filter((g) => !g.closest('[hidden]')).map((g) => ({ id: g.id || g.parentElement.id, all: g.querySelectorAll('[data-value]:not(:disabled)').length, on: Array.from(g.querySelectorAll('[aria-pressed=true]'), (b) => b.dataset.value) })));
  const open = async () => { await page.goto(pathToFileURL(file).href); await page.waitForSelector('[data-value]', { state: 'attached' }).catch(() => {}); await page.waitForTimeout(300); };
  await open();
  const first = await groups();
  check(`${id}: one is chosen in each of ${first.length} groups`, first.length > 0 && first.every((g) => g.on.length === 1), JSON.stringify(first));
  const taken = {};
  // From the last to the first: what one plays may take away what comes after it.
  for (const g of first.toReversed().sort((a, b) => (b.id === FIRST[id]) - (a.id === FIRST[id]))) {
    if (g.all < 2) continue;
    // By its keys, as somebody without a mouse does. A group may be folded away, which is a matter of test/fit.mjs.
    const got = await page.evaluate((g) => {
      const b = [...document.querySelectorAll(`#${g.id} [data-value]:not(:disabled)`)].find((e) => e.dataset.value !== g.on[0]);
      b.focus(); const seen = document.activeElement === b;
      // In a grid of the shared menus (shared/content/menu.ts) going there is choosing, and a press leads on.
      if (!b.closest('[data-follow]')) b.click();
      return { value: b.dataset.value, on: Array.from(document.querySelectorAll(`#${g.id} [aria-pressed=true]`), (e) => e.dataset.value).join(), focus: !seen || document.activeElement === b };
    }, g);
    check(`${id}: ${g.id} takes another one, and the focus stays`, got.on === got.value && got.focus, JSON.stringify(got));
    taken[g.id] = got.value;
  }
  if (!LATER.includes(id)) {
    await open();
    const again = (await groups()).filter((g) => g.id in taken && !ANEW[id]?.includes(g.id) && g.on.join() !== taken[g.id]);
    check(`${id}: all of it is chosen the next time`, !again.length, JSON.stringify([taken, again]));
  }
  // Every value of the save is one that is not there.
  await page.evaluate((id) => { const was = JSON.parse(localStorage.getItem(id) ?? '{}'); for (const k of Object.keys(was)) if (['string', 'number'].includes(typeof was[k]) && k !== 'lang') was[k] = typeof was[k] === 'number' ? 99 : 'gone'; localStorage.setItem(id, JSON.stringify({ ...was, hero: 'gone', level: 99 })); }, id);
  await open();
  const odd = await groups();
  check(`${id}: what is not there is not chosen`, odd.length > 0 && odd.every((g) => g.on.length === 1), JSON.stringify(odd));
  check(`${id}: no errors`, !errors.length, errors.join(' | '));
  await page.close();
}
await browser.close();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
