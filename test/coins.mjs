// The purse of byte coins that all games share: rules on their own, then two tabs of a real browser. No build needed.
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';

let failures = 0;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };
const pack = async (format, more = {}) => (await build({ stdin: { contents: "export * from './shared/content/coins';export * from './shared/content/coin-words'", resolveDir: '.', loader: 'ts' }, bundle: true, format, write: false, ...more })).outputFiles[0].text;

const code = await pack('esm');
let n = 0;
/** The module as a page finds it that has `had` in its storage. null: a browser that keeps nothing. */
async function fresh(had = {}) {
  const box = had && { ...had };
  globalThis.localStorage = box ? { getItem: (k) => box[k] ?? null, setItem: (k, v) => { box[k] = String(v); } } : { getItem() { throw 1; }, setItem() { throw 1; } };
  return { box, ...(await import('data:text/javascript;base64,' + Buffer.from(`${code}\n//${n++}`).toString('base64'))) };
}

{
  const a = await fresh();
  check('somebody new has 30', a.coins() === 30);
  check('earning adds, whole coins only', a.earn(12.4) === 42 && a.earn(-50) === 42 && a.earn(NaN) === 42 && a.earn(Infinity) === 42);
  check('paying takes, and never more than there is', a.spend(30) && a.coins() === 12 && !a.spend(13) && !a.spend(-5) && !a.spend(1.5) && a.coins() === 12);
  let told = [];
  const end = a.watchCoins((v, c) => told.push(`${v}/${c}`));
  a.earn(8); a.toCookies(5); end(); a.earn(1);
  check('those who watch hear of coins and cookies until they stop', told.join() === '20/0,15/5', told.join());
}
{
  const a = await fresh({ 'exit404-bytes': '1455' });
  check('the bytes of 撤离 404 move in, a tenth of them, whoever looks first', a.coins() === 146);
  a.spend(146);
  a.box['exit404-bytes'] = '9999';
  check('and only once', a.coins() === 0);
  check('no bytes left means none, not 30', (await fresh({ 'exit404-bytes': '0' })).coins() === 0);
  for (const bad of ['', '{', 'null', '5', '{"n":-3}', '{"n":"8"}', '{"n":1.5}']) check(`a broken purse starts over: ${bad || 'empty'}`, (await fresh({ 'byte-purse': bad })).coins() === 30);
  check('broken seats are left out', (await fresh({ 'byte-purse': '{"n":7,"seats":{"poker":{"id":1,"put":5},"slots":null}}' })).seatAt('poker') === null);
  const b = await fresh(null);
  b.earn(5);
  check('where nothing is kept, it lasts as long as the page', b.coins() === 35 && b.spend(35) && b.coins() === 0);
}
{
  const a = await fresh({ 'byte-purse': '{"n":2500}' });
  check('too few coins: no seat, nothing taken', a.sitDown('poker', 3000) === null && a.coins() === 2500 && a.seatAt('poker') === null);
  const s = a.sitDown('poker', 2000);
  check('coins become cookies', s.left === 2000 && a.coins() === 500);
  a.setLeft('poker', s.id, 2600);
  const later = await fresh(a.box);
  check('closing the page and coming back takes nothing twice', later.seatAt('poker').id === s.id && later.seatAt('poker').left === 2600 && later.coins() === 500);
  const got = later.leave('poker', s.id);
  check('what is left stays with the player as cookies', got.paid === 2600 && got.over === 0 && later.cookies() === 2600 && later.coins() === 500);
  check('but not twice', later.leave('poker', s.id).paid === 0 && later.cookies() === 2600);
  check('the exchange changes one for one, both ways', later.toCoins(2000) && later.coins() === 2500 && later.cookies() === 600 && later.toCookies(100) && later.coins() === 2400 && later.cookies() === 700);
  check('and never more than there is', !later.toCoins(701) && !later.toCookies(2401) && !later.toCoins(0) && !later.toCookies(-5) && !later.toCoins(1.5) && later.coins() === 2400 && later.cookies() === 700);
  check('own cookies go to the table first, coins only for the rest', later.topUp('poker', 1000) === 300 && later.sitDown('poker', 1000).left === 1000 && later.coins() === 2100 && later.cookies() === 0 && later.topUp('slots', 2101) === null);
}
{
  const a = await fresh({ 'byte-purse': '{"n":2000}' });
  const s = a.sitDown('blackjack', 1000);
  a.setLeft('blackjack', s.id, 700);
  const t = a.sitDown('blackjack', 1000);
  check('a round that was left lying is paid before the next', a.coins() + a.cookies() === 700 && t.id !== s.id);
  a.setLeft('blackjack', s.id, 90000);
  check('an old round in another tab cannot touch the new one', a.seatAt('blackjack').left === 1000 && a.leave('blackjack', s.id).paid === 0 && a.coins() === 700);
  a.setLeft('blackjack', t.id, 0);
  check('losing it all gives nothing back', a.leave('blackjack', t.id).paid === 0 && a.coins() === 700);
}
{
  const a = await fresh({ 'byte-purse': '{"n":1000}' });
  const round = (game, put, left) => { const s = a.sitDown(game, put); a.setLeft(game, s.id, left); return a.leave(game, s.id); };
  round('slots', 150, 50);
  const won = round('poker', 200, 1200);
  check('what was lost today makes room for what is won', won.paid === 1200 && won.over === 0 && a.coins() + a.cookies() === 1900);
  const more = round('slots', 150, 400);
  check('all tables share one limit', more.paid === 250 && more.over === 150 && a.coins() + a.cookies() === 2000, JSON.stringify(more));
  const none = round('blackjack', 100, 130);
  check('at the limit the own cookies still come back', none.paid === 100 && none.over === 30);
  check('ordinary earnings have no limit', a.earn(50) + a.cookies() === 2050 && a.toCoins(a.cookies()) && a.coins() === 2050);
  const real = Date;
  globalThis.Date = class extends real { constructor(...x) { super(...(x.length ? x : [real.now() + 864e5])); } };
  check('the next day starts anew', round('poker', 200, 500).over === 0);
  globalThis.Date = real;
}
{
  const { worth, COIN_WORDS } = await fresh();
  check('easy is worth half, hard half again as much, practice nothing', worth('normal', 250, 300) === 550 && worth('easy', 250, 300) === 275 && worth('hard', 250, 300) === 825 && worth('practice', 250, 300) === 0);
  check('no prize for standing still', worth('normal', 0, 300) === 0);
  const zh = Object.keys(COIN_WORDS.zh).join();
  check('every language says everything', Object.values(COIN_WORDS).every((w) => Object.keys(w).join() === zh && Object.values(w).every((v) => (typeof v === 'string' ? v : v(1234, 5)).length > 1)));
}
{
  // Until January 2027 everything cost ten times as much.
  const day = ((d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`)(new Date()), was = JSON.stringify({ n: 12345, c: 600, day, net: -2000, next: 7, seats: {} });
  const a = await fresh({ 'byte-coins': was, 'exit404-bytes': '99990' });
  check('an old purse is worth a tenth, and nobody can pay for less than before', a.coins() === 1235 && a.cookies() === 60);
  a.earn(5);
  const b = await fresh(a.box);
  check('once: what is there stays', b.coins() === 1240 && b.cookies() === 60 && a.box['byte-coins'] === was);
  a.box['byte-coins'] = JSON.stringify({ n: 99999 });
  check('and an old page that is still open changes nothing', (await fresh(a.box)).coins() === 1240);
  const s = b.sitDown('poker', 200); b.setLeft('poker', s.id, 1500);
  check('what was lost today still makes room', s.id === 7 && b.leave('poker', s.id).paid === 1400);
  const c = await fresh({ 'byte-coins': JSON.stringify({ n: 500, c: 0, day, net: 9000, next: 4, seats: { poker: { id: 2, put: 2000, left: 2600 }, slots: { id: 3, put: 1500, left: 4000 } } }) });
  check('tables that were left are paid out, up to the limit of the day', c.coins() === 50 && c.cookies() === 450 && c.seatAt('poker') === null && c.seatAt('slots') === null, c.cookies());
  check('a broken old purse starts over', (await fresh({ 'byte-coins': '{"n":"x"}' })).coins() === 30);
  check('the same for a purse that is kept elsewhere', JSON.parse(a.lighten(was)).n === 1235 && a.lighten('{') === null && a.lighten(null) === null);
  const z = await fresh(null); z.earn(5); check('with no storage nothing is made lighter again and again', z.coins() === 35);
}
{
  const { short } = await fresh(), all = [[0, '0'], [999, '999'], [1000, '1K'], [1239, '1.23K'], [12345, '12.3K'], [999999, '999K'], [1e6, '1M'], [1234567, '1.23M'], [999999999, '999M'], [1e9, '1B'], [45.6e9, '45.6B'], [7e12, '7000B'], [-2050, '-2.05K'], [1005, '1K'], [1150, '1.15K'], [8190, '8.19K']];
  check('big numbers are short, and never more than there is', all.every(([v, t]) => short(v) === t), all.filter(([v, t]) => short(v) !== t).map(([v]) => `${v} ${short(v)}`).join());
  check('what is missing is rounded up', short(1239, true) === '1.24K' && short(999999, true) === '1M' && short(1000, true) === '1K' && short(12, true) === '12', short(999999, true));
}
{
  // The extension keeps the same purse in a place of its own.
  const js = (await build({ stdin: { contents: "export * from './shared/content/coins';export { openPurse } from './games/city/src/store'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false })).outputFiles[0].text;
  const kept = { 'byte-coins': '{"n":2505,"c":0}' }, was = globalThis.chrome;
  globalThis.chrome = { runtime: { id: 'x' }, storage: { local: { get: async (k) => Object.fromEntries([k].flat().filter((q) => q in kept).map((q) => [q, kept[q]])), set: async (v) => { Object.assign(kept, v); } }, onChanged: { addListener() {}, removeListener() {} } } };
  const visit = async () => { const m = await import('data:text/javascript;base64,' + Buffer.from(`${js}\n//${n++}`).toString('base64')); await m.openPurse(); return m; };
  const a = await visit(); check('the extension: an old purse is worth a tenth', a.coins() === 251, a.coins()); a.earn(9);
  check('the extension: and only once', (await visit()).coins() === 260 && kept['byte-coins'] === '{"n":2505,"c":0}' && JSON.parse(kept['byte-purse']).n === 260);
  globalThis.chrome = was;
}
check('the purse needs nothing else', !/^\s*import /m.test(readFileSync('shared/content/coins.ts', 'utf8')));

{
  const js = await pack('iife', { globalName: 'C' });
  const server = createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(q.url === '/game' ? `<script>${js}</script>` : `<script>${js};seen=[];C.watchCoins((n)=>seen.push(n))</script><iframe src="/game"></iframe>`); }).listen(0);
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext(), at = `http://127.0.0.1:${server.address().port}`;
    const page = await context.newPage(), tab = await context.newPage();
    await page.goto(at); await tab.goto(`${at}/game`);
    await page.frames()[1].evaluate(() => C.earn(50));
    await page.waitForFunction(() => seen.at(-1) === 80, null, { timeout: 3000 }).catch(() => {});
    await tab.evaluate(() => C.earn(25));
    await page.waitForFunction(() => seen.at(-1) === 105, null, { timeout: 3000 }).catch(() => {});
    check('the lobby hears of coins from the game in its frame and from another tab', (await page.evaluate(() => [...new Set(seen)].join())) === '80,105', await page.evaluate(() => seen.join()));
  } finally { await browser.close(); server.close(); }
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
