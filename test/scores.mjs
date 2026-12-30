// What came of every round, for the scoreboard: the rules on their own. No build needed.
import { build } from 'esbuild';

let failures = 0;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || extra === '' ? '' : `  ${extra}`}`); };
const code = (await build({ entryPoints: ['shared/content/scores.ts'], bundle: true, format: 'esm', write: false })).outputFiles[0].text;
let n = 0;
/** The module as a page finds it that has `had` in its storage. null: a browser that keeps nothing. */
async function fresh(had = {}) {
  const box = had && { ...had };
  globalThis.localStorage = box ? { getItem: (k) => box[k] ?? null, setItem: (k, v) => { box[k] = String(v); } } : { getItem() { throw 1; }, setItem() { throw 1; } };
  return { box, ...(await import('data:text/javascript;base64,' + Buffer.from(`${code}\n//${n++}`).toString('base64'))) };
}

{
  const m = await fresh();
  check('at first there is nothing', m.scores().rounds.length === 0 && Object.keys(m.scores().totals).length === 0);
  for (const r of ['won', 'won', 'lost', 'won', 'draw', 'done']) m.scored({ g: 'pool', r, u: 'score', n: [2, 1] });
  const o = m.scores().totals.pool;
  check('won, lost and drawn are counted', o.n === 6 && o.w === 3 && o.l === 1 && o.d === 1, JSON.stringify(o));
  check('and how many were won in a row', o.top === 2 && o.row === 0);
  check('two scores are not compared', Object.keys(o.best).length === 0);
  check('no two rounds have the same number', new Set(m.scores().rounds.map((r) => r.t)).size === 6);
  for (const v of [90, 70, 80]) m.scored({ g: 'patience', r: 'won', u: 'moves', n: [v], m: 'free' });
  m.scored({ g: 'patience', r: 'won', u: 'moves', n: [30], m: 'yukon' });
  check('few moves are better, for each kind on its own', m.scores().totals.patience.best['moves:free'] === 70 && m.scores().totals.patience.best['moves:yukon'] === 30);
  for (const v of [9, 14, 11]) m.scored({ g: 'siege', r: 'lost', u: 'wave', n: [v] });
  check('a later wave is better', m.scores().totals.siege.best.wave === 14);
  m.scored({ g: 'closeall', r: 'lost', u: 'time', n: [20] }); m.scored({ g: 'closeall', r: 'won', u: 'time', n: [200] });
  check('a quick defeat is no record', m.scores().totals.closeall.best.time === 200);
  m.scored({ g: 'climb', r: 'lost', u: 'place', n: [3, 24] });
  check('the third of 24 is', m.scores().totals.climb.best.place === 3);
}
{
  const m = await fresh(), id = m.scored({ g: 'tide', r: 'won', u: 'wave', n: [30] });
  m.scored({ g: 'poker', r: 'lost', u: 'place', n: [4, 6] });
  check('whoever goes on after winning keeps the round', m.scored({ g: 'tide', r: 'lost', u: 'wave', n: [36] }, id) === id);
  const b = m.scores(), r = b.rounds.find((x) => x.g === 'tide');
  check('with the later wave, and it stays won', b.rounds.length === 2 && r.r === 'won' && r.n[0] === 36 && b.totals.tide.n === 1 && b.totals.tide.l === 0 && b.totals.tide.best.wave === 36, JSON.stringify(b));
}
{
  const m = await fresh();
  for (let i = 0; i < m.KEEP + 30; i++) m.scored({ g: 'hoops', r: 'won', u: 'score', n: [i, 0] });
  const b = m.scores();
  check('the list has an end, the totals have none', b.rounds.length === m.KEEP && b.rounds.at(-1).n[0] === m.KEEP + 29 && b.totals.hoops.n === m.KEEP + 30);
  check('it stays small', m.box.scores.length < 60000, m.box.scores.length);
}
{
  for (const bad of ['', '{', '[]', '7', 'null', '{"rounds":7,"totals":[]}', '{"rounds":[null,{"g":"pool"},{"g":"pool","t":"x","r":"won"}],"totals":{"pool":null,"run":{"n":"4","best":{"wave":"x"}}}}']) {
    const m = await fresh({ scores: bad });
    m.scored({ g: 'pool', r: 'won' });
    check(`starts over from ${bad || 'nothing'}`, m.scores().rounds.length === 1 && m.scores().totals.pool.w === 1);
  }
  const m = await fresh(null);
  m.scored({ g: 'pool', r: 'won' });
  check('a browser that keeps nothing remembers until the page is closed', m.scores().rounds.length === 1);
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
