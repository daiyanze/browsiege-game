// Runs the tests, on any computer: builds what they need, runs several at once, and says what is wrong.
//   bun run test                 everything
//   bun run test brawl poker     all there is about these games; `lobby`, `app` and `shared` are names too
//   bun run test --changed       only what can be different from main, by who imports whom. --changed=<commit> for another one
//   bun run test --failed        only what went wrong the last time
//   bun run test --only=fit      only the scripts with this in their name
//   bun run test --list          what would run
// More: --cores=4 to keep the computer free, --pictures to have the pictures in dist/out too, --part=2/4 for the second of four computers.
// What a script says goes to dist/out/tests/<name>.log, all results to dist/out/tests/result.json. It ends with 1 if something is wrong.
// `bun test` without `run` is something else: bun's own, which knows nothing of these.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CARD, ready } from '../shared/tools/browser.mjs';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const args = process.argv.slice(2), flags = args.filter((a) => a.startsWith('--')), names = args.filter((a) => !a.startsWith('--'));
const flag = (k) => flags.find((f) => f === `--${k}` || f.startsWith(`--${k}=`))?.replace(/^--[^=]*=?/, '');
const OUT = 'dist/out/tests', read = (f) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return null; } };
const GAMES = readdirSync('games').filter((id) => id !== 'city' && existsSync(`games/${id}/build.mjs`)).sort(), ALL = [...GAMES, 'city', 'lobby', 'app', 'shared'];
const odd = [...names.filter((n) => !ALL.includes(n)), ...flags.filter((f) => !/^--(list|failed|pictures|changed(=.+)?|only=.+|cores=[1-9]\d*|part=[1-9]\d*\/[1-9]\d*)$/.test(f))];
if (odd.length) { console.log(`不认识：${odd.join(' ')}。可以写：${ALL.join(' ')}`); process.exit(2); }

// ---- what there is ----------------------------------------------------------------------------
/** How many cores one keeps busy. A page that is drawn without a graphics card takes about three. The others mostly wait, and can do that side by side. */
const HEAVY = CARD ? 1.5 : 3, LIGHT = CARD ? 0.5 : 1;
const jobs = [];
/** `about` is the game or part, `needs` what has to be built, `own` the folders that belong to it. */
const add = (about, script, more = [], { heavy = false, needs = [], own = [] } = {}) => jobs.push({ name: [script.replace(/^games\/|\.mjs$/g, '').replace(/\.test$/, '').replaceAll('/', '-'), ...more].join('-').replace(/[^\w.-]+/g, '_'), about, script, args: more, weight: heavy ? HEAVY : LIGHT, needs, own });
const game = (id) => (id === 'city' ? { needs: ['test'], own: ['games/city/', 'extension/'] } : { needs: [id], own: [`games/${id}/`] });
for (const id of GAMES) add(id, `games/${id}/test.mjs`, [], { heavy: true, ...game(id) });

/** Tests that go through many games say themselves which, when IDS is set. Each game is a job of its own. */
const EACH = { two: 0, 'friends-mods': 0, pad: 0, menus: 0, music: 0, choice: 0, pay: 0, mods: 1, guide: 1, settings: 1, sideways: 1, fit: 1, 'in-step': 1 };
function each() {
  for (const [script, heavy] of Object.entries(EACH)) {
    const said = execFileSync(process.execPath, [`test/${script}.mjs`, ...(['two', 'friends-mods'].includes(script) ? ['all'] : [])], { env: { ...process.env, IDS: '1' }, encoding: 'utf8' });
    for (const id of said.split('\n').filter((l) => l.startsWith('IDS ')).flatMap((l) => l.slice(4).split(' '))) add(id, `test/${script}.mjs`, [id], { heavy: !!heavy, ...game(id), ...(id === 'city' && script === 'two' ? { needs: ['web'] } : {}) });
  }
}
for (const id of [...GAMES, 'city']) if (existsSync(`games/${id}/src/online.ts`)) add(id, 'test/online.mjs', [id], { ...game(id), needs: [] });

for (const s of ['city', 'tide', 'tide-foes', 'tide-new', 'tide-full', 'heroes', 'ext', 'packs']) add('city', `games/city/test/${s}.mjs`, [], { ...game('city'), needs: s === 'packs' ? ['test', 'packs'] : ['test'] });
for (const lang of ['zh', 'en', 'fr', 'de', 'pt']) add('city', 'games/city/test/i18n.mjs', [lang], game('city'));
for (const s of ['mods', 'kit', 'touch']) add('city', `games/city/test/${s}.mjs`, [], { ...game('city'), needs: ['web'] });

/** A few at a time of what a part goes through, so that not too many pages are drawn at once. The last one takes whatever more there is. */
const few = (part, n, size = 6) => Array.from({ length: Math.ceil(n / size) }, (_, i) => [part, `${i * size}`, `${(i + 1) * size < n ? (i + 1) * size : 99}`]);
const lobby = { heavy: true, needs: ['lobby'], own: ['lobby/'] }, maker = { ...lobby, needs: ['maker'] }, app = { heavy: true, needs: ['app'], own: ['app/'] };
for (const part of [...few('look', 9, 3), ['steady'], ['title'], ['power'], ['together', 'tabs'], ['together', 'wires'], ['server'], ['talk'], ['den'], ['near'], ...few('walk', 38), ['hands'], ...few('games', read('lobby/games.json').length)]) add('lobby', 'lobby/test.mjs', part, lobby);
for (const part of ['quick', 'drag', 'add', 'walls', 'turn', 'keys', 'pad', 'touch', 'saves', 'seeds', 'fits', 'room']) add('lobby', 'lobby/maker.test.mjs', [part], maker);
for (const part of ['rules', 'keys', 'pad', 'touch', 'real', 'buy', 'fits']) add('lobby', 'lobby/own.test.mjs', [part], maker);
for (const s of ['lobby/seed.test.mjs', 'test/goods.mjs']) add('lobby', s, [], { own: ['lobby/'] });
for (const part of [['files'], ['title'], ['hands'], ...few('games', read('app/games.json').length)]) add('app', 'app/test/home.mjs', part, app);

for (const s of ['coins', 'scores', 'near', 'wires', 'teams']) add('shared', `test/${s}.mjs`, [], { heavy: s === 'teams', own: ['desktop/'] });
add('shared', 'test/pay.mjs', ['rules']);
add('shared', 'test/engine.mjs', [], { own: ['games/', 'shared/', 'lobby/', 'extension/'] });
jobs.push({ name: 'types', about: 'shared', script: 'node_modules/typescript/bin/tsc', args: ['--noEmit'], weight: LIGHT, needs: ['code'], own: ['games/', 'shared/', 'lobby/', 'extension/'] });

// ---- what has to run --------------------------------------------------------------------------
/** Every file that a file brings along, by its imports, those of texts for esbuild too. */
const seen = new Map();
function brings(file, all = new Set()) {
  if (all.has(file)) return all;
  all.add(file);
  if (!seen.has(file)) {
    const there = (f) => [f, `${f}.ts`, `${f}/index.ts`].map(normalize).find((f) => existsSync(f) && /\.\w+$/.test(f));
    const text = /\.(ts|mjs|js)$/.test(file) ? readFileSync(file, 'utf8') : '';
    seen.set(file, [...text.matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"]*)['"]/g)].flatMap(([, m]) => [there(join(dirname(file), m)), there(m)]).filter((f) => f && !f.startsWith('..')));
  }
  for (const f of seen.get(file)) brings(f, all);
  return all;
}
const ENTRY = { lobby: ['lobby/src/main.ts', 'lobby/build.mjs'], app: ['lobby/src/main.ts', 'app/tools/web.mjs'], city: ['games/city/src/main.ts', 'games/city/src/web.ts', 'games/city/arcade/arcade.ts'] };
/** Files that could make anything different. What only tells or draws is not one of them. */
const ANY = /^(package\.json|bun\.lock|build\.mjs|tsconfig\.json|shared\/(?!.*\.(ts|md)$)(?!tools\/heroes\/))/, NOTHING = /\.md$|^(releases|docs)\/|\/tools\/(?!web\.mjs)/;
function changed(base) {
  const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28 }).split('\n').filter(Boolean);
  const files = [...new Set([...git('-c', 'core.quotePath=false', 'diff', '--name-only', '--no-renames', '--merge-base', base), ...git('ls-files', '--others', '--exclude-standard')])].filter((f) => !NOTHING.test(f) || f.startsWith('shared/tools/'));
  const any = files.find((f) => ANY.test(f) && f !== 'shared/tools/browser.mjs');
  return (job) => !!any || files.some((f) => job.own.some((o) => f.startsWith(o))) || [job.script, ...(ENTRY[job.about] ?? [`games/${job.about}/src/main.ts`])].filter(existsSync).some((e) => { const all = brings(e); return files.some((f) => all.has(f)); });
}

const last = read(`${OUT}/result.json`), took = { ...last?.took }, mine = (job) => !names.length || names.includes(job.about);
const MARK = { ok: '通过', again: '重跑才过', bad: '没过' };
mkdirSync(OUT, { recursive: true });
const run = (job, minutes = 15) => new Promise((done) => {
  const at = Date.now(), p = spawn(process.execPath, [job.script, ...job.args], { env: { ...process.env, ...(flag('pictures') === undefined ? { NO_PICTURES: '1' } : {}) }, detached: process.platform !== 'win32' });
  let text = '';
  // The browser goes too.
  const end = () => { try { process.platform === 'win32' ? p.kill('SIGKILL') : process.kill(-p.pid, 'SIGKILL'); } catch { /* gone */ } };
  const stop = setTimeout(() => { text += `\nFAIL  超过 ${minutes} 分钟，停掉了\n`; end(); }, minutes * 60000);
  on.add(end);
  for (const s of [p.stdout, p.stderr]) s.on('data', (d) => (text += d));
  p.on('close', (code) => { clearTimeout(stop); on.delete(end); done({ ok: code === 0, text, secs: (Date.now() - at) / 1000 }); });
});
const on = new Set();
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { for (const end of on) end(); process.exit(130); });

/** In this order, as some of them take along what others have made. */
const BUILDS = [
  ['games', () => ['build.mjs', ...need.filter((n) => GAMES.includes(n)).map((id) => `--${id}`)], () => need.some((n) => GAMES.includes(n))],
  ['web', () => ['build.mjs', '--test', '--web']], ['packs', () => ['games/city/tools/make-packs.mjs']], ['fixtures', () => ['games/city/test/make-fixtures.mjs'], () => need.includes('test')],
  ['lobby', () => ['build.mjs', '--lobby']], ['maker', () => ['build.mjs', '--lobby', '--edit']], ['app', () => ['build.mjs', '--app']],
];
let need = [];
async function make(list) {
  need = [...new Set(list.flatMap((j) => j.needs))];
  // The types of what build.mjs writes are looked at too, and each of its ways but the one for single games writes that.
  if (need.some((n) => ['test', 'code'].includes(n))) need.push('web');
  // The app has packages of its own.
  if (need.includes('app') && !existsSync('app/node_modules')) execFileSync(process.execPath, ['install', '--frozen-lockfile'], { cwd: 'app', stdio: 'inherit' });
  for (const [name, args, when = () => need.includes(name)] of BUILDS) if (when()) {
    const r = await run({ script: args()[0], args: args().slice(1) });
    if (!r.ok) { console.log(`构建失败：bun ${args().join(' ')}\n${r.text}`); process.exit(1); }
  }
}

const began = Date.now();
each();
const hit = flag('changed') !== undefined ? changed(flag('changed') || 'origin/main') : () => true, failed = new Set(last?.jobs?.filter((j) => j.state === 'bad').map((j) => j.name));
let list = jobs.filter((j) => mine(j) && hit(j) && (flag('failed') === undefined || failed.has(j.name)) && (!flag('only') || j.name.includes(flag('only'))));
const long = (j) => took[j.name] ?? (j.weight === HEAVY ? 40 : 15);
list.sort((a, b) => b.weight - a.weight || long(b) - long(a) || (a.name < b.name ? -1 : 1));
if (flag('part')) { const [at, of] = flag('part').split('/').map(Number); list = list.filter((_, i) => i % of === at - 1); }
if (flag('list') !== undefined) { for (const j of list) console.log(`${j.name.padEnd(34)} bun ${[j.script, ...j.args].join(' ')}`); console.log(`${list.length} 项`); process.exit(); }
if (!list.length) { console.log('没有要跑的测试'); process.exit(); }

if (!ready()) {
  console.log('第一次跑，先下载测试用的浏览器（只下载一次）……');
  await new Promise((done) => spawn(process.execPath, ['node_modules/playwright-core/cli.js', 'install', 'chromium'], { stdio: 'inherit' }).on('close', done).on('error', done));
  if (!ready()) console.log('没有下载成，改用电脑上的 Chrome。插件和美术包的测试用它跑不了。');
}
const cores = +flag('cores') || availableParallelism();
await make(list);
console.log(`${list.length} 项测试，${cores} 个核，构建用了 ${Math.round((Date.now() - began) / 1000)} 秒`);

const results = [], wrong = (text) => { const l = text.split('\n').filter((l) => l.startsWith('FAIL')); return (l.length ? l : text.trim().split('\n').slice(-8)).slice(0, 8).map((l) => `    ${l.slice(0, 300)}`).join('\n'); };
const tell = (job, r, state) => {
  writeFileSync(`${OUT}/${job.name}.log`, r.text);
  took[job.name] = Math.round(r.secs * 10) / 10;
  results.push({ name: job.name, about: job.about, state, secs: took[job.name], passed: r.text.split('\n').filter((l) => l.startsWith('PASS')).length });
  console.log(`${MARK[state]}  ${job.name}  ${r.secs.toFixed(0)} 秒${state === 'ok' ? '' : `\n${wrong(r.text)}`}   [${results.length}/${list.length}]`);
};
const again = [], wait = [...list];
await new Promise((done) => {
  let busy = 0, running = 0;
  const next = () => {
    for (let i; (i = wait.findIndex((j) => !running || busy + j.weight <= cores)) >= 0;) {
      const [job] = wait.splice(i, 1);
      busy += job.weight; running++;
      run(job).then((r) => { busy -= job.weight; running--; if (r.ok) tell(job, r, 'ok'); else { again.push([job, r]); console.log(`等会儿单独重跑  ${job.name}`); } next(); });
    }
    if (!running) done();
  };
  next();
});
// A computer that has much to do is late now and then. What goes wrong by itself as well is wrong.
// GitHub's computers now and then stand still for seconds, so there it may take a third time. Either way it is told apart from what passed at once.
for (const [job, before] of again) { let r = await run(job); if (!r.ok && process.env.CI) { before.text += `\n---- 单独重跑 ----\n${r.text}`; r = await run(job); } if (r.ok) tell(job, { ...r, text: `${before.text}\n---- 单独重跑 ----\n${r.text}` }, 'again'); else tell(job, r, 'bad'); }

const secs = Math.round((Date.now() - began) / 1000), count = (s) => results.filter((r) => r.state === s);
writeFileSync(`${OUT}/result.json`, JSON.stringify({ at: new Date(began).toISOString(), secs, cores, platform: process.platform, jobs: results, took }, null, 1));
console.log(`\n${count('ok').length} 项通过${count('again').length ? `，${count('again').length} 项重跑才过：${count('again').map((r) => r.name).join(' ')}` : ''}${count('bad').length ? `，${count('bad').length} 项没过：${count('bad').map((r) => r.name).join(' ')}` : ''}`);
console.log(`用了 ${Math.floor(secs / 60)} 分 ${secs % 60} 秒。每项说了什么在 ${OUT}/`);
process.exit(count('bad').length ? 1 : 0);
