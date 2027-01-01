// What there is to win, buy and wear in the hall (lobby/src/goods.ts), without a page: `bun test/goods.mjs`. No build needed.
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';

Object.defineProperty(navigator, 'languages', { value: ['en'], configurable: true });
globalThis.matchMedia = () => ({ matches: false });
let failures = 0;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || extra === '' ? '' : `  ${extra}`}`); };
const code = (await build({
  stdin: { contents: "export * from './lobby/src/goods';export { nameless } from './lobby/src/goods-words';export { coins, cookies, earn } from './shared/content/coins';export { FITS } from './lobby/src/wear/fits';export { DRAWN, EXTRAS, PROPS } from './lobby/src/wear/dress';", resolveDir: '.', loader: 'ts' },
  bundle: true, format: 'esm', write: false, define: { __EXTENSION__: 'false' },
  plugins: [{ name: 'cast', setup(b) { b.onResolve({ filter: /^virtual:/ }, (a) => ({ path: a.path, namespace: 'v' })); b.onLoad({ filter: /.*/, namespace: 'v' }, () => ({ contents: 'export const CAST = { badger: {} }, GAMES = [], MODS = []', loader: 'js' })); } }],
})).outputFiles[0].text;
let n = 0;
/** The module as a page finds it that has `had` in its storage. null: a browser that keeps nothing. */
async function fresh(had = {}) {
  const box = had && { ...had };
  globalThis.localStorage = box ? { getItem: (k) => box[k] ?? null, setItem: (k, v) => { box[k] = String(v); } } : { getItem() { throw 1; }, setItem() { throw 1; } };
  return { box, ...(await import('data:text/javascript;base64,' + Buffer.from(`${code}\n//${n++}`).toString('base64'))) };
}
/** Always the same luck. */
const luck = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const have = (o) => ({ 'hall-goods': JSON.stringify({ own: [], on: {}, bag: {}, tickets: 0, day: 'x', seen: 0, part: 0, ...o }) });
const rounds = (...secs) => JSON.stringify({ rounds: secs.map((s, i) => ({ g: 'pool', t: 1000 + i, r: 'won', ...(s === null ? {} : { s }) })), totals: {} });

{ // What one takes along into games (shared/content/kit.ts).
  const games = JSON.parse(readFileSync('lobby/games.json', 'utf8')), from = { slide: 'games/slide/src/boosts', escape: 'games/escape/src/boosts', tide: 'games/city/src/tide/boosts' };
  const names = Object.keys(from), code = (await build({ stdin: { contents: `${names.map((g) => `export { boosts as ${g} } from './${from[g]}';`).join('')}export * from './shared/content/kit'`, resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false })).outputFiles[0].text;
  const box = { 'byte-coins': '{"n":1000}' }; globalThis.localStorage = { getItem: (k) => box[k] ?? null, setItem: (k, v) => { box[k] = String(v); } };
  const a = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64')), list = (o) => (Array.isArray(o) ? o : o.games ?? Object.values(o).find(Array.isArray));
  const told = Object.fromEntries(list(games).filter((g) => g.boosts).map((g) => [g.id, [...g.boosts].sort().join()]));
  check('kit: the lobby says of every game what does something there', JSON.stringify(told, names.sort()) === JSON.stringify(Object.fromEntries(names.map((g) => [g, Object.keys(a[g].def.stats).sort().join()])), names), JSON.stringify(told));
  check('kit: no set of three is past a limit, and most of it stays small', a.GOODS.every((g) => Object.entries(g.gives).every(([k, n]) => a.LIMITS[k] && n <= a.LIMITS[k].most)));
  check('kit: all of it does something in one of the games', a.GOODS.every((g) => names.some((n) => a[n].fits(g).length)));
  check('kit: what others claim to have is looked through', a.packed(['burger', 'fries', 'dice', 'nope', 7, null, 'cactus']).map((g) => g.id).join() === 'burger,dice,cactus' && !a.packed({}).length && !a.packed('burger').length);
  a.buy('burger'); a.buy('plaster'); a.take('charm', 'clover');
  const off = new a.Along(a.slide, { off: true }); check('kit: where nothing counts, nothing is used up', !off.any && !Object.keys(off.boosts).length && a.kit().bag.burger === 1);
  const no = new a.Along(a.escape); check('kit: nor what does nothing there', !no.any && a.kit().bag.burger === 1 && a.kit().bag.plaster === 1);
  const on = new a.Along(a.slide); check('kit: food goes at once, the plaster waits', on.any && !a.kit().bag.burger && a.kit().bag.plaster === 1 && on.boosts.heal === 1);
  on.used('heal'); check('kit: until it has helped', !a.kit().bag.plaster && a.kit().take.charm === 'clover');
  a.setCounts(false); a.buy('fries'); check('kit: whoever leads can say that nothing counts, and it stays', !a.counts()); a.setCounts(true); check('kit: and back', a.counts() && a.kit().bag.fries === 1);
}
{ // What there is.
  const a = await fresh(), none = a.nameless([...a.WEARS, ...a.TOOLS].map((w) => w.id));
  check('everything has a name in five languages', !none.length, none.join());
  check('everything to wear is drawn, and nothing else', Object.values(a.DRAWN).flat().sort().join() === a.WEARS.map((w) => w.id).sort().join());
  check('no two things have the same name in the code', new Set([...a.WEARS, ...a.TOOLS].map((w) => w.id)).size === a.WEARS.length + a.TOOLS.length);
  check('all 72 animals have been measured', Object.keys(a.FITS).length === 72, Object.keys(a.FITS).length);
  check('the fields fill the wheel', a.FIELDS.reduce((s, f) => s + f.share, 0) === 100 && a.ODDS.reduce((s, f) => s + f) === 100);
}
{ // Tickets.
  const a = await fresh({ scores: rounds(100, 100, 100, 100) });
  let c = a.collect();
  check('tickets: three for whoever is new, and none for what was played before', c.first && a.stuff().tickets === 3 && !c.rounds);
  c = a.collect();
  check('tickets: not twice on one day', !c.first && !c.day && a.stuff().tickets === 3);
  a.box.scores = rounds(100, 100, 100, 100, 60, 5, 60); c = a.collect(); const two = c.rounds;
  a.box.scores = rounds(100, 100, 100, 100, 60, 5, 60, null); c = a.collect();
  check('tickets: one for three rounds, without the very short ones', two === 0 && c.rounds === 1 && a.stuff().tickets === 4 && a.stuff().part === 0, JSON.stringify([two, c, a.stuff()]));
  c = a.collect(); check('tickets: no round counts twice', !c.rounds && a.stuff().tickets === 4);
  const day = await fresh(have({ tickets: 2, day: '2020-1-1' })); c = day.collect();
  check('tickets: one more on another day', c.day === 1 && day.stuff().tickets === 3);
  for (let i = 0; i < 3; i++) day.turn(); const money = day.coins();
  check('tickets: without one the wheel stands, whatever there is in the purse', (day.earn(1e6), day.turn() === null) && day.coins() === money + 1e6);
}
{ // A hundred thousand turns.
  const a = await fresh(), dice = luck(7), seen = a.FIELDS.map(() => 0), tiers = [0, 0, 0], N = 100000;
  let wears = 0, wrong = 0;
  for (let i = 0; i < N; i++) {
    a.box['hall-goods'] = have({ tickets: 1 })['hall-goods'];
    const w = a.turn(dice); seen[w.field]++;
    let from = 0; for (let k = 0; k < w.field; k++) from += a.FIELDS[k].share;
    if (w.at * 100 < from || w.at * 100 >= from + a.FIELDS[w.field].share) wrong++;
    if (w.kind === 'wear') { wears++; tiers[a.wearOf(w.id).tier]++; }
    if (w.kind === 'jackpot' && a.wearOf(w.id).tier !== 2) wrong++;
  }
  check('the wheel gives what is written on it', seen.every((s, i) => Math.abs((s / N) * 100 - a.FIELDS[i].share) < 0.5), seen.join());
  check('and the tiers too', tiers.every((s, i) => Math.abs((s / wears) * 100 - a.ODDS[i]) < 1.5), tiers.join());
  check('and stops at the field that was won', !wrong, wrong);
}
{ // From nothing to everything.
  const a = await fresh(), dice = luck(3), worth = [];
  let twice = 0, turns = 0, all = 0;
  while (turns < 5000) {
    const s = JSON.parse(a.box['hall-goods'] ?? '{"day":"x"}'); a.box['hall-goods'] = JSON.stringify({ ...s, day: 'x', tickets: 1 });
    const own = a.stuff().own, c = a.coins() + a.cookies(), w = a.turn(dice); turns++;
    if (w.id && own.includes(w.id)) twice++;
    if (!all) worth.push(a.coins() + a.cookies() - c);
    if (!all && a.stuff().own.length === a.WEARS.filter((w) => !w.price).length) all = turns;
    if (all && all < turns && w.kind === 'wear' && !(w.instead && a.coins() + a.cookies() - c === a.INSTEAD)) twice++;
  }
  check('nothing is won twice, and with everything there are coins instead', !twice && all > 0, `${twice} ${all}`);
  const mean = worth.reduce((s, x) => s + x, 0) / worth.length;
  check('a turn is worth about a minute of playing in coins', mean > 100 && mean < 260, mean);
  console.log(`      everything to wear after ${all} turns, ${mean.toFixed(0)} coins and cookies a turn, all of it bought: ${a.WEARS.reduce((s, w) => s + a.TIERS[w.tier], 0)} coins`);
}
{ // Buying, wearing, using.
  const a = await fresh({ 'byte-coins': '{"n":2000}' });
  check('clothes: bought, paid and on', a.buyWear('cap') && a.coins() === 1400 && a.stuff().on.hat === 'cap');
  check('clothes: not twice, not without the money, not what there is not', !a.buyWear('cap') && !a.buyWear('crown') && !a.buyWear('nothing') && a.coins() === 1400);
  a.putOn('hat', 'crown'); check('clothes: one wears only what one has', a.stuff().on.hat === undefined);
  a.putOn('face', 'cap'); check('clothes: and where it belongs', a.stuff().on.face === undefined);
  a.putOn('hat', 'cap'); a.putOn('hat'); check('clothes: and can take it off', !a.stuff().on.hat && a.stuff().own.join() === 'cap');
  check('bag: bought and used up', a.buyTool('soap') && a.coins() === 1370 && a.useUp('soap') && !a.useUp('soap') && !a.buyTool('drink1'));
}
{ // What may be in the storage.
  for (const bad of ['', '{', 'null', '5', '[]', '{"own":5,"on":7,"bag":[],"tickets":-2,"day":3}', '{"day":"x","own":["cap","cap","x",null],"on":{"hat":"crown","pal":"cap"},"bag":{"soap":-1,"x":9,"big":1e9},"tickets":1.5}']) {
    const a = await fresh({ 'hall-goods': bad }), s = a.stuff();
    check(`a broken bag is put in order: ${bad.slice(0, 40) || 'empty'}`, s.own.every((x) => x === 'cap') && s.own.length <= 1 && !Object.keys(s.on).length && Object.keys(s.bag).every((k) => k === 'big' && s.bag.big === 99) && Number.isInteger(s.tickets) && s.tickets >= 0);
    a.collect(); a.turn();
  }
  const b = await fresh(null); b.collect(); check('a browser that keeps nothing still turns', b.turn() !== null);
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
