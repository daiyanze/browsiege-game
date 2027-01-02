// Makes everything again that is made out of the drawings in the pool: `bun run assets`. `bun run assets panda` draws only the
// panda anew, and what is put together from everybody. Needs Playwright and Python with Pillow and numpy. A build needs none
// of them, because what comes out is kept in the repository. shared/assets/made.json says what it was made from, and
// test/assets.mjs fails when that has changed since.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';

const MADE = 'shared/assets/made.json', HEROES = 'shared/assets/heroes', PLAYER = 'shared/assets/player', TOOLS = 'shared/tools';
const under = (dir, ok = /./) => readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => `${f.parentPath}/${f.name}`).filter((f) => ok.test(f));
/** The badger was drawn as pixels: these are its drawing. */
const badger = () => under(PLAYER, /\/(down|right|left|up)-(0|1|2|hit)\.png$/);
const stood = () => [...under(HEROES, /\/(down|right|up)-(0|1|2|hit)\.png$/), ...under(PLAYER, /\/bare-/)];

/** In this order, because some need what others make. */
const STEPS = {
  animals: {
    run: [['bun', `${TOOLS}/heroes/draw.mjs`], ['bun', `${TOOLS}/heroes/draw.mjs`, '--moves'], ['bun', `${TOOLS}/heroes/draw.mjs`, '--fight']],
    from: () => [...under(`${TOOLS}/heroes`), ...badger()], makes: () => [...under(HEROES, /\.png$/), ...under(PLAYER, /\.png$/).filter((f) => !f.includes('/bare-') && !badger().includes(f))],
  },
  bare: { run: [['python3', `${TOOLS}/bare.py`]], from: () => [`${TOOLS}/bare.py`, ...badger()], makes: () => under(PLAYER, /\/bare-/) },
  heads: { run: [['python3', `${TOOLS}/heads.py`]], from: () => [`${TOOLS}/heads.py`, `${TOOLS}/team.py`, ...stood()], makes: () => ['shared/assets/heads.png'] },
  folk: { run: [['python3', `${TOOLS}/folk.py`]], from: () => ['folk', 'legs', 'heads', 'team'].map((n) => `${TOOLS}/${n}.py`).concat(stood()), makes: () => ['shared/assets/folk.png'] },
  football: { run: [['bun', 'games/football/tools/draw.mjs'], ['python3', 'games/football/tools/badger.py']], from: () => ['games/football/tools/draw.mjs', 'games/football/tools/badger.py', ...under(`${TOOLS}/heroes`), ...badger()], makes: () => under('games/football/assets', /\.png$/) },
  run: { run: [['bun', 'games/run/tools/draw.mjs']], from: () => ['games/run/tools/draw.mjs', 'games/run/tools/badger.mjs', `${TOOLS}/heroes/lib.mjs`], makes: () => under('games/run/assets', /\.png$/) },
};
/** Its heads are still those from before heads.py was made better for Popup Hoops. To be drawn again together with the games that show them. */
export const LATER = ['folk'];

const sum = (files) => { const h = createHash('sha256'); for (const f of files.sort()) h.update(f).update(readFileSync(f)); return h.digest('hex').slice(0, 16); };
const now = (s) => ({ from: sum(s.from()), makes: sum(s.makes()) });
/** What does not fit what it is made from, or was changed by hand. */
export function stale() {
  const was = existsSync(MADE) ? JSON.parse(readFileSync(MADE, 'utf8')) : {};
  return Object.entries(STEPS).filter(([id, s]) => !LATER.includes(id) && JSON.stringify(now(s)) !== JSON.stringify(was[id])).map(([id]) => id);
}

if (import.meta.main) {
  const who = process.argv.slice(2).join();
  const env = { ...process.env, PYTHONDONTWRITEBYTECODE: '1', ...(who && { HERO: who }) };
  for (const [id, s] of Object.entries(STEPS)) {
    if (LATER.includes(id)) continue;
    for (const [cmd, ...args] of s.run) execFileSync(cmd, args, { env, stdio: ['ignore', 'ignore', 'inherit'] });
    console.log('made', id);
  }
  writeFileSync(MADE, `${JSON.stringify(Object.fromEntries(Object.entries(STEPS).filter(([id]) => !LATER.includes(id)).map(([id, s]) => [id, now(s)])), null, 2)}\n`);
}
