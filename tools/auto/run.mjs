// Lets the computer play every game many times, and writes a report on how fair and how sound they are.
//   bun run auto                    all games, a few minutes
//   bun run auto poker brawl     only these
//   bun run auto --long          many more rounds, and every animal by itself
//   bun run auto --list          the names of the games
// More: --cores=2 to keep the computer free, --no-open to leave the report closed.
// The report is dist/out/auto/index.html. It ends with 1 only if something is broken: a round that never ends,
// an error on a page, a script that fails. Something out of balance is told, not treated as a failure.
import { build } from 'esbuild';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { court, merge } from './checks.mjs';
import { GAMES } from './games.mjs';
import { page } from './page.mjs';

process.chdir(fileURLToPath(new URL('../../', import.meta.url)));
const flags = process.argv.slice(2).filter((a) => a.startsWith('--')), ids = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const flag = (k) => flags.find((f) => f === `--${k}` || f.startsWith(`--${k}=`))?.replace(/^--[^=]*=?/, '');
const odd = [...ids.filter((id) => !GAMES.some((g) => g.id === id)), ...flags.filter((f) => !/^--(long|list|no-open|cores=[1-9]\d*)$/.test(f))];
if (odd.length || flag('list') !== undefined) {
  if (odd.length) console.log(`不认识：${odd.join(' ')}。可以写的游戏：`);
  for (const g of GAMES) console.log(`  ${g.id.padEnd(10)} ${g.name}`);
  process.exit(odd.length ? 2 : 0);
}
const long = flag('long') !== undefined, cores = +flag('cores') || Math.max(1, availableParallelism() - (process.stdout.isTTY ? 1 : 0));
const games = GAMES.filter((g) => !ids.length || ids.includes(g.id));
const began = Date.now(), OUT = 'dist/out/auto';
mkdirSync(OUT, { recursive: true });

const load = async (contents) => import('data:text/javascript;base64,' + Buffer.from((await build({ stdin: { contents, resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false })).outputFiles[0].contents).toString('base64'));
const names = await load("export { HERO_WORDS } from './shared/content/words';export { KINDS } from './games/siege/src/data';export { HEROES } from './games/escape/src/heroes';export { game as words } from './games/city/i18n/zh'");
const NEW = names.words.tide.heroes;
const about = { heroes: Object.keys(names.HEROES), kinds: names.KINDS, hero: (k) => names.HERO_WORDS.zh[k]?.[0] ?? NEW[k]?.name ?? k };

const node = (args, env = {}, minutes = 20) => new Promise((done) => {
  const p = spawn(process.execPath, args, { env: { ...process.env, ...env } });
  let text = '';
  const stop = setTimeout(() => { text += `\n超过 ${minutes} 分钟，停掉了`; p.kill('SIGKILL'); }, minutes * 60000);
  p.stdout.on('data', (d) => (text += d));
  p.stderr.on('data', (d) => (text += d));
  p.on('close', (code) => { clearTimeout(stop); done({ ok: code === 0, text }); });
});
if (games.some((g) => g.page)) {
  for (const args of [['build.mjs', '--test', '--web'], ['games/city/test/make-fixtures.mjs']]) {
    const r = await node(args);
    if (!r.ok) { console.error(r.text); process.exit(1); }
  }
}

const lots = [];
for (const g of games) {
  g.counts = {}; g.broken = []; g.left = 0; g.took = 0;
  for (const job of g.jobs(long, about)) for (let at = 0; at < job.n; at += job.lot ?? job.n) {
    lots.push({ g, job, n: Math.min(job.lot ?? job.n, job.n - at), at });
    g.left++;
  }
}
const total = lots.length;
console.log(`${games.length} 款游戏，${total} 份，同时跑 ${cores} 份${long ? '，仔细跑' : ''}`);
const MARK = { ok: '正常', unsure: '看不准', off: '偏了', bad: '坏了' };
let done = 0;
function finish(g) {
  const c = court();
  if (!g.broken.length) try { g.judge(g.counts, c, about); } catch (e) { g.broken.push(`报告没算出来：${e.stack}`); }
  // Byte coins, at normal difficulty. A win should come to about 200 a minute, so that no game is the one to grind.
  const pay = g.counts[g.coins]?.pay;
  if (pay) {
    const rate = (e) => e.coins / (e.secs / 60);
    c.fact('字节币', Object.entries(pay).map(([k, e]) => `${{ won: '赢', lost: '输', draw: '平' }[k] ?? k}一局平均 ${Math.round(e.coins / e.n)}（每分钟 ${Math.round(rate(e))}）`).join('，'));
    if (pay.won) c.between('赢一局每分钟赚的字节币', rate(pay.won), [120, 380], (v) => `${Math.round(v)}`, '按电脑的时长算，目标约 200');
  }
  for (const b of g.broken) c.checks.unshift({ state: 'bad', name: '脚本没跑成', got: b, want: '', note: '' });
  Object.assign(g, { facts: c.facts, checks: c.checks, charts: c.charts });
  const count = (s) => c.checks.filter((x) => x.state === s).length;
  console.log(`\n${g.name}（${g.id}）  ${['ok', 'unsure', 'off', 'bad'].filter(count).map((s) => `${MARK[s]} ${count(s)}`).join('，')}   [${done}/${total}]`);
  for (const x of c.checks) if (x.state !== 'ok') console.log(`  ${MARK[x.state]}  ${x.name}：${x.got}${x.want ? `，应当 ${x.want}` : ''}${x.note ? `（${x.note}）` : ''}`);
}
await Promise.all(Array.from({ length: Math.min(cores, total) }, async () => {
  for (let lot; (lot = lots.shift());) {
    const { g, job, n, at } = lot, t = Date.now();
    const r = await node([`${job.script}.mjs`, ...job.args(n).map(String)], { ...job.env, FROM: at, TELL: 1 });
    const told = r.text.split('\n').find((l) => l.startsWith('@@'));
    g.took += Date.now() - t;
    if (r.ok && told) g.counts[job.key] = merge(g.counts[job.key], JSON.parse(told.slice(2)));
    else g.broken.push(`${job.script} ${job.args(n).join(' ')}（FROM=${at}）：${r.text.trim().split('\n').filter((l) => !l.startsWith('@@')).slice(-12).join('\n')}`);
    done++;
    if (!--g.left) finish(g);
  }
}));

const secs = Math.round((Date.now() - began) / 1000);
const all = games.map(({ id, name, facts, checks, charts, took }) => ({ id, name, facts, checks, charts, secs: Math.round(took / 1000) }));
writeFileSync(`${OUT}/result.json`, JSON.stringify({ at: new Date(began).toISOString(), long, secs, games: all }, null, 1));
writeFileSync(`${OUT}/index.html`, page({ games: all, long, secs, at: new Date(began) }));
console.log(`\n用了 ${Math.floor(secs / 60)} 分 ${secs % 60} 秒。报告：${OUT}/index.html`);
if (process.stdout.isTTY && flag('no-open') === undefined && existsSync(`${OUT}/index.html`)) {
  const [cmd, ...args] = { darwin: ['open'], win32: ['cmd', '/c', 'start', ''] }[process.platform] ?? ['xdg-open'];
  spawn(cmd, [...args, `${OUT}/index.html`.replaceAll('/', process.platform === 'win32' ? '\\' : '/')], { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
}
process.exitCode = all.some((g) => g.checks.some((x) => x.state === 'bad')) ? 1 : 0;
