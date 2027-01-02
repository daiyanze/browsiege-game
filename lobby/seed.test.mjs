// bun lobby/seed.test.mjs, nothing to build: a hall goes into a seed and comes out the same, old seeds can still be read, what is
// wrong with others is said, and the words of the maker are there in five languages.
import { DECOR, PILLARS, PLACES, VACANT, W, D, LOOK, arrange } from './src/hall/plan.ts';
import { MOST, readLayout, readSeed, seedOf } from './src/hall/seed.ts';
import OWN from './src/hall/layout.json';

// The words ask which language there is, and what knows that needs a page.
Bun.plugin({ name: 'prefs', setup(b) { b.onLoad({ filter: /lobby\/src\/prefs\.ts$/ }, () => ({ contents: "export const prefs = { lang: 'zh' };", loader: 'js' })); } });
const { ALL_WORDS } = await import('./src/maker-words.ts');

let fails = 0;
const check = (name, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || extra === '' ? '' : `  ${extra}`}`); };
/** All that stands there, whatever it is called. */
const all = () => JSON.stringify([W, D, LOOK, [...PLACES, ...VACANT].map((p) => [p.of, p.x.toFixed(1), p.z.toFixed(1), p.turn]).sort(), DECOR.map((p) => [p.kind, p.x.toFixed(1), p.z.toFixed(1), p.turn, p.k.toFixed(1)]).sort(), PILLARS.map((p) => [p.x.toFixed(1), p.z.toFixed(1)]).sort()]);
const seed = (l) => { arrange(l); return seedOf(); };
const trip = (name, l) => { const s = seed(l), was = all(), got = readSeed(s); if (typeof got === 'string') return check(name, false, got); arrange(got.layout); check(name, all() === was && seedOf() === s && !got.added.length && !got.lost, `${s.length} letters`); return s; };

const usual = trip('the hall of the house comes out of its seed as it was', OWN);
check('and is short enough for a message', usual.length < 600, usual.length);
trip('the hall without a layout', {});
trip('another carpet and light', { ...OWN, carpet: 5, light: 4 });
trip('a larger house', { ...OWN, house: { w: 150, d: 110, near: 50 } });
const decor = (n) => Array.from({ length: n }, (_, i) => [['palm', 'rug', 'tank', 'hedge'][i % 4], 30 + (i % 20) * 3, 40 + Math.floor(i / 20) * 2, i % 4, 0.5 + (i % 20) / 10]);
const full = trip('as much decor as there may be', { decor: decor(MOST.decor), pillars: [] }); check('is still one message', full.length < 2200, full.length);
trip('more sofas, bays and a second of a game, others gone', { ...OWN, more: [['hoops', 42, 66, 1], ['sofa', 40, 70, 3], ['free', 50, 75, 0]], gone: ['sofa2', 'free0'] });

// A seed that is out there. Never change it: if this fails, halls that people have sent each other no longer open.
const OLD = 'BH1-AZxMHKUnE3pGxFGfLGCydmuBhnzeg0naCAcZ9C4PJ2mIINDLGEXTmuCTQzehN06CAo0NC4VPAMMLGBHMFyTkZDA3i0hkYp1w0wIYYbbCOYOO7IyHTSKUT0HTrh89QUxAYYOAhJSJcRDSGcIxGkTEgYCyiUIZzBMvgKYna4HAUO5EuKYIDOFUVSJiuQRZRZJ85gITiEEAn5LmAlwpXAZ-0loRcZywKu9aAGP6c0DnzWgCT9kuBK5yXAEyC0IAZ9OIAdOmIANDTiAUAliWB5ycVeKi0TLQDmK8WhZHPouTUASmqaAeg0lB';
{ const got = readSeed(OLD); check('a seed from the first version still opens', typeof got !== 'string' && got.layout.carpet === 2 && got.layout.light === 3 && got.layout.decor.length === 5 && got.layout.more.some((m) => m[0] === 'sofa') && got.layout.move.hoops[0] === 42 && !got.lost, JSON.stringify(got).slice(0, 300)); }

check('there may be words around it, and broken lines', typeof readSeed(`看我的大厅！\n${usual.slice(0, 90)}\n ${usual.slice(90)}\n好看吗`) !== 'string');
check('no seed', readSeed('hello') === 'none' && readSeed('') === 'none');
const said = (s) => { const g = readSeed(s); return typeof g === 'string' ? g : 'read'; };
check('a part is missing', [5, 20, 200, usual.length - 1].every((n) => said(usual.slice(0, n)) === 'broken'), [5, 20, 200, usual.length - 1].map((n) => said(usual.slice(0, n))).join());
{ let read = 0; for (let i = 6; i < usual.length - 1; i++) { const other = usual[i] === 'A' ? 'B' : 'A', g = readSeed(usual.slice(0, i) + other + usual.slice(i + 1)); if (typeof g !== 'string') read++; } check('any letter that is another one is noticed', !read, read); }
check('a newer seed', said('BH2-abcdef') === 'newer' && said(`BH1-C${usual.slice(5)}`) === 'newer');

// Seeds that somebody has made by hand, with everything in order but what they say.
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-+';
function forge({ w = 125, d = 89, near = 44.5, carpet = 0, light = 0, places = [], decor = [], pillars = [] }) {
  const bits = [], put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >> i) & 1); }, at = (...a) => a.forEach((v) => put(Math.round(v * 10), 11));
  put(1, 8); at(w, d, near, w / 2, 44); put(carpet, 4); put(light, 4); put(places.length, 7); for (const [of, x, z, t] of places) { put(of, 7); at(x, z); put(t, 2); } put(decor.length, 9); for (const [k, x, z, t, s] of decor) { put(k, 6); at(x, z); put(t, 2); put(s, 5); } put(pillars.length, 9); for (const p of pillars) at(...p);
  while (bits.length % 8) bits.push(0); let h = 0x811c9dc5; for (let i = 0; i < bits.length; i += 8) h = Math.imul(h ^ parseInt(bits.slice(i, i + 8).join(''), 2), 0x01000193); h = (h ^ (h >>> 15)) >>> 0; for (let i = 31; i >= 0; i--) bits.push((h >>> i) & 1);
  while (bits.length % 6) bits.push(0); let s = 'BH1-'; for (let i = 0; i < bits.length; i += 6) s += LETTERS[parseInt(bits.slice(i, i + 6).join(''), 2)]; return s;
}
check('one made by hand is read like any other', said(forge({})) === 'read', said(forge({})));
check('a house too large or too small', said(forge({ w: 200 })) === 'range' && said(forge({ w: 20 })) === 'range' && said(forge({ d: 30 })) === 'range');
check('things outside', said(forge({ decor: [[0, 130, 10, 0, 10]] })) === 'range' && said(forge({ pillars: [[1, 200]] })) === 'range' && said(forge({ places: [[3, 199, 1, 0]] })) === 'range');
check('decor of no size', said(forge({ decor: [[0, 10, 10, 0, 0]] })) === 'range' && said(forge({ decor: [[0, 10, 10, 0, 31]] })) === 'range');
check('a carpet that there is not', said(forge({ carpet: 15 })) === 'range');
check('too much of everything', said(forge({ decor: Array.from({ length: 301 }, () => [0, 10, 10, 0, 10]) })) === 'many' && said(forge({ places: Array.from({ length: 100 }, () => [0, 10, 10, 0]) })) === 'many');
{ const g = readSeed(forge({ places: [[0, 30, 60, 1], [0, 40, 60, 0], [120, 50, 60, 0]], decor: [[63, 10, 10, 0, 10], [0, 60, 60, 0, 10]] })); check('what this version does not know is left out, and games that the seed does not have go to empty bays', g.lost === 2 && g.layout.decor.length === 1 && g.added.length > 30 && Object.values(g.layout.move).some((m) => m[0] === 30 && m[1] === 60), JSON.stringify([g.lost, g.added?.length])); arrange(g.layout); const ids = new Set([...PLACES].map((p) => p.of)); check('so no game and no desk is ever missing', ['bank', 'tide', 'hoops', 'wheel', 'exit'].every((i) => ids.has(i))); }
check('a very long text is not read to its end', (() => { const t = performance.now(); readSeed(`BH1-${'A'.repeat(5e6)}`); return performance.now() - t < 500; })());

check('the layouts of the first editor', readLayout('abc\n{"plants":[[30,60,1.5]]}')?.plants.length === 1 );
check('and what is none', readLayout('{') === null && readLayout('{"move":{"bar":["a",1]}}') === null && readLayout('{"house":{"w":9999,"d":1,"near":1}}') === null && readLayout('{}') === null);

const bad = Object.entries(ALL_WORDS).filter(([, w]) => w.length !== 5 || w.some((s) => !s.trim()) || new Set(w.map((s) => [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort().join())).size > 1).map(([k]) => k);
check('every word is there in five languages, with the same gaps', !bad.length && Object.keys(ALL_WORDS).length > 80, bad.join());
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(+!!fails);
