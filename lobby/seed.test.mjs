// bun lobby/seed.test.mjs, nothing to build: a hall goes into a seed and comes out the same, old seeds can still be read, what is
// wrong with others is said, and the words of the maker are there in five languages.
import { DECOR, DECOR_SIZES, PILLARS, PLACES, VACANT, W, D, LOOK, arrange } from './src/hall/plan.ts';
import { MOST, readLayout, readSeed, renew, seedOf } from './src/hall/seed.ts';
import OWN from './src/hall/layout.json';
import { readFileSync } from 'node:fs';
import { GLOWS, MADE, OWN as OWN_NO, WEAVES, madeKey, wrongMade } from './src/hall/made.ts';
import { broughtBy, heard, readMod } from './src/mods.ts';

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
check('and is next to nothing, as nothing was changed', usual.length <= 14, usual.length);
trip('the hall without a layout', {});
trip('another carpet and light', { ...OWN, carpet: 5, light: 4 });
trip('a larger house', { ...OWN, house: { w: 150, d: 110, near: 50 } });
const decor = (n) => Array.from({ length: n }, (_, i) => [['palm', 'rug', 'tank', 'hedge'][i % 4], 30 + (i % 20) * 3, 40 + Math.floor(i / 20) * 2, i % 4, 0.5 + (i % 20) / 10]);
const full = trip('as much decor as there may be', { decor: decor(MOST.decor), pillars: [] }); check('is still one message', full.length < 1400, full.length);
trip('more sofas, bays and a second of a game, others gone', { ...OWN, more: [['hoops', 42, 66, 1], ['sofa', 40, 70, 3], ['free', 50, 75, 0]], gone: ['sofa2', 'free0'] });

// Halls by chance, the way the maker leaves them: nearly everything on a half step.
{ let n = 7; const dice = () => (n = (n * 16807) % 2147483647) / 2147483647, spot = (a, b) => { const v = a + dice() * (b - a); return dice() < 0.1 ? Math.round(v * 10) / 10 : Math.round(v * 2) / 2; }, KINDS = Object.keys(DECOR_SIZES);
  arrange({}); const ids = PLACES.map((p) => p.id), usually = DECOR.map((p) => [p.kind, p.x, p.z, p.turn, p.k]), columns = PILLARS.map((p) => [p.x, p.z]), wrong = [], long = {};
  for (let i = 0; i < 300; i++) {
    const [moves, adds] = [[0, 1], [2, 5], [5, 20], [12, 60], [20, 200]][i % 5], move = {}; for (let j = 0; j < moves; j++) move[ids[Math.floor(dice() * ids.length)]] = [spot(5, 120), spot(5, 76), Math.floor(dice() * 4)];
    const kept = usually.filter(() => dice() > 0.05).map((p) => (dice() < 0.1 ? [p[0], spot(5, 120), spot(5, 76), p[3], p[4]] : p));
    const l = { move, carpet: i % 6, light: i % 5, pillars: columns.slice(i % 3), decor: [...kept, ...Array.from({ length: adds }, () => [KINDS[Math.floor(dice() * KINDS.length)], spot(5, 120), spot(5, 76), Math.floor(dice() * 4), 0.5 + Math.floor(dice() * 21) / 10])] };
    const s = seed(l), was = all(), got = readSeed(`${s} and more words`); if (typeof got === 'string') { wrong.push(`${i} ${got}`); continue; }
    arrange(got.layout); if (all() !== was || seedOf() !== s) wrong.push(i); long[adds] = Math.max(long[adds] ?? 0, s.length);
  }
  check('300 halls by chance come out as they were, also with words right behind', !wrong.length, wrong.slice(0, 9).join()); check('and the less is changed, the shorter', long[1] < 90 && long[5] < 130 && long[20] < 220 && long[60] < 420 && long[200] < 1000, JSON.stringify(long)); }
{ const s = seed({ carpet: 1, move: { bank: [66, 44, 1] } }), wrong = []; for (let i = 4; i < s.length; i++) for (const c of 'AZq7+') if (s[i] !== c) { const g = readSeed(s.slice(0, i) + c + s.slice(i + 1)); if (g !== 'broken') wrong.push(`${i}${c}`); } check('any wrong letter in a short one is said to be that', !wrong.length, wrong.join()); }

// A seed of each kind that is out there. Never change it: if this fails, halls that people have sent each other no longer open.
const OLD = 'BH1-AZxMHKUnE3pGxFGfLGCydmuBhnzeg0naCAcZ9C4PJ2mIINDLGEXTmuCTQzehN06CAo0NC4VPAMMLGBHMFyTkZDA3i0hkYp1w0wIYYbbCOYOO7IyHTSKUT0HTrh89QUxAYYOAhJSJcRDSGcIxGkTEgYCyiUIZzBMvgKYna4HAUO5EuKYIDOFUVSJiuQRZRZJ85gITiEEAn5LmAlwpXAZ-0loRcZywKu9aAGP6c0DnzWgCT9kuBK5yXAEyC0IAZ9OIAdOmIANDTiAUAliWB5ycVeKi0TLQDmK8WhZHPouTUASmqaAeg0lB';
{ const got = readSeed(OLD); check('a seed from the first version still opens', typeof got !== 'string' && got.layout.carpet === 2 && got.layout.light === 3 && got.layout.decor.length === 5 && got.layout.more.some((m) => m[0] === 'sofa') && got.layout.move.hoops[0] === 42 && !got.lost, JSON.stringify(got).slice(0, 300)); }

{ const got = readSeed('BH2-c0yqUYqbLsVxMkGzX+4fgW712Bw7shx9lAniwAF4lKD0qs-D7Jg'); arrange(readSeed(OLD).layout); const was = all(); check('one of the first kind that was kept becomes a short one', renew(OLD) === seedOf() && renew(renew(OLD)) === renew(OLD) && renew('BH1-x') === 'BH1-x'); check('so does one of the second kind, of the same hall', typeof got !== 'string' && (arrange(got.layout), all() === was)); }
check('seeds that have more in them than this version knows, or another master copy', readSeed('BH2-CmkptPZzWOXtTg') === 'newer' && readSeed('BH2-JnXabT2c1jl7Vg') === 'newer' && readSeed('BH2-CmkptPZzWOX') === 'broken', [readSeed('BH2-CmkptPZzWOXtTg'), readSeed('BH2-JnXabT2c1jl7Vg')].join());
check('there may be words around it, and broken lines', typeof readSeed(`看我的大厅！\n${usual.slice(0, 9)}\n ${usual.slice(9)}\n好看吗`) !== 'string');
check('no seed', readSeed('hello') === 'none' && readSeed('') === 'none');
const said = (s) => { const g = readSeed(s); return typeof g === 'string' ? g : 'read'; };
const sent = seed({ carpet: 5, decor: [['palm', 50, 50, 0, 1], ['rug', 60.3, 50, 1, 1.4]] });
check('a part is missing', [5, 9, 20, sent.length - 1].every((n) => said(sent.slice(0, n)) === 'broken'), [5, 20, 200, usual.length - 1].map((n) => said(sent.slice(0, n))).join());
{ let read = 0; for (let i = 6; i < OLD.length - 1; i++) { const other = OLD[i] === 'A' ? 'B' : 'A', g = readSeed(OLD.slice(0, i) + other + OLD.slice(i + 1)); if (typeof g !== 'string') read++; } check('and any in one of the first kind', !read, read); }
check('a newer seed', said('BH3-abcdef') === 'newer' && said(`BH1-C${OLD.slice(5)}`) === 'newer');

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

// What comes from mods goes along in the seed.
{ const sample = readMod(readFileSync('lobby/mods/neon-night.json', 'utf8')); check('the sample with decor is in order', !Array.isArray(sample), JSON.stringify(sample).slice(0, 300));
  const b = broughtBy(sample, 'zh'), put = b.decor.map(([, key], i) => [key, 40 + i * 6, 60, i % 4, 1 + i / 10]), all6 = b.decor.map((d) => d[3]), l = { ...OWN, made: all6, decor: [['palm', 30, 60, 0, 1], ...put], weave: b.carpets[0][2], glow: b.lights[0][2] };
  const s = trip('a hall with everything from a mod in it', l); check('is still one message', s.length < 1100, s.length);
  const one = seed({ ...OWN, made: [all6[0]], decor: [put[0]] }); check('one piece of decor costs little', one.length - seed({ ...OWN, decor: [] }).length < 230, one.length - seed({ ...OWN, decor: [] }).length);
  check('what does not stand there is not in it', seed({ made: all6 }) === seed({}));
  const was = DECOR.length; MADE.clear(); WEAVES.length = GLOWS.length = 0; arrange({}); const got = readSeed(s); arrange(got.layout);
  check('whoever has no mod sees the same', got.lost === 0 && DECOR.filter((p) => MADE.has(p.kind)).length === 6 && LOOK.carpet === OWN_NO && LOOK.light === OWN_NO && seedOf() === s, `${was} ${DECOR.length}`);
  check('with its name', MADE.get(put[0][0])?.name === '霓虹拱门');
  // As above: never change this one.
  const SENT = 'BH2-6egr9MxnAoqCGwr05RvxjuaBn933F-4HUlKzep0qm3g4FmMez6+xflp4VbzhwJd66VrtyL0ehi6AHWx9AyqoF2ERPFWeq2oZM6GH+3jqO20-+f9xFkUmPrOgZttqdEt3IMBZb+Qcmaxv37NaSraUabNlDhw37kPB8ZbX9d8HbKbN2F-eLNr1u4DwCOTJYpT8MyO8auytcR4QM5ZzrnD5ll5EyW-r3mhfYad9WNXgC-yq-G3UH2nXR7VoJR53+AP5wB+g', old = readSeed(SENT); check('a seed with things from a mod that was sent once still opens', typeof old !== 'string' && old.layout.made.length === 2 && old.layout.weave.yarns[0][0] === '#1a2260' && (arrange(old.layout), DECOR.filter((p) => MADE.has(p.kind)).length === 2), old);
  // Any decor there could be.
  let n = 11; const dice = (k) => { n = (n * 16807) % 2147483647; return n % k; }, hex = () => `#${(dice(1 << 24)).toString(16).padStart(6, '0')}`, wrong = [], tried = [];
  for (let i = 0; i < 300; i++) { const paint = Array.from({ length: 1 + dice(12) }, hex), m = { name: ['灯', 'Neon é', '🎈x', 'a'][i % 4], paint, parts: Array.from({ length: 1 + dice(8) }, () => { const s = dice(4); return { s, at: [dice(81) - 40, dice(60), dice(81) - 40], size: Array.from({ length: s === 3 ? 4 : 3 }, () => 1 + dice(40)), ink: Array.from({ length: 1 + dice(6) }, () => dice(paint.length)), top: dice(paint.length + 1) - 1, twin: !dice(2), thin: s === 3 && !dice(2), grid: dice(3) ? null : [1 + dice(3), 1 + dice(3), 1, dice(21) - 10, dice(10), dice(21) - 10], ends: s === 3 ? [dice(20) - 10, 11 + dice(40)] : null }; }) };
    if (wrongMade(m)) continue; tried.push(i); const l2 = { made: [m], decor: [[madeKey(m), 50, 50, i % 4, 1]], pillars: [] }, s2 = seed(l2), g = readSeed(s2); if (typeof g === 'string' || JSON.stringify(g.layout.made) !== JSON.stringify([m]) || readSeed(s2.slice(0, -3)) !== 'broken') wrong.push(`${i} ${typeof g === 'string' ? g : ''}`); }
  check('decor by chance comes out as it was', !wrong.length && tried.length > 100, `${tried.length} ${wrong.slice(0, 5).join()}`);
  { const t = [...s], odd = []; for (let i = 4; i < t.length; i += 7) { const c = t[i]; t[i] = c === 'A' ? 'B' : 'A'; const g = readSeed(t.join('')); if (typeof g !== 'string') odd.push(i); t[i] = c; } check('a wrong letter in it is found out', !odd.length, odd.join()); }
  // What is wrong with a mod is said, and where.
  const base = JSON.parse(readFileSync('lobby/mods/neon-night.json', 'utf8')), with1 = (f) => { const m = structuredClone(base); f(m); const r = readMod(JSON.stringify(m)); return Array.isArray(r) ? r.map((x) => `${x.at} ${x.text}`).join('; ') : 'fine'; }, part = (o) => with1((m) => { m.decor = { thing: { name: 'x', parts: [{ shape: 'box', at: [0, 0, 0], size: [1, 1, 1], color: '#ffffff', ...o }] } }; });
  const says = [[part({}), 'fine'], [part({ color: 'red' }), 'decor.thing.parts[0].color'], [part({ size: [1, 1] }), 'needs 3'], [part({ shape: 'ball' }), 'shape'], [part({ at: [0, 99, 0] }), 'at'], [part({ size: [14, 1, 1], at: [5, 0, 0] }), 'larger than'], [part({ repeat: [12, 12, 12] }), 'more than 150'], [with1((m) => { m.extra = 1; }), 'extra'], [with1((m) => { delete m.id; }), 'id'], [with1((m) => { m.api = 2; }), 'api'], [with1((m) => { m.decor = {}; m.carpets = {}; m.lights = {}; }), 'brings nothing'], [with1((m) => { m.tools = { aa: { name: 'a', run: 'x' } }; }), 'tools.aa.run']];
  for (const [said, want] of says) check(`a mod is looked at: ${want}`, want === 'fine' ? said === 'fine' : said.includes(want), said); check('and what is no mod', Array.isArray(readMod('{')) && Array.isArray(readMod('[]')) && Array.isArray(readMod('null')));
  // What a tool answers is not believed either.
  const hall = { house: { w: 125, d: 89 }, things: [{}, {}] }, kinds = (k) => (k === 'palm' ? k : null), h = (v) => JSON.stringify(heard(v, hall, kinds, 5));
  check('answers of tools are looked at', h(null) === 'null' && h('x') === 'null' && h({ add: 5, take: 'x' }) === 'null' && h({ take: [1, 1, 7, -1, 0.5] }) === '{"add":[],"take":[1]}' && h([{ kind: 'palm', x: 1.234, z: 2, turn: -1, size: 99 }]) === '{"add":[{"kind":"palm","x":1.2,"z":2,"turn":3,"size":2.5}],"take":[]}' && h([{ kind: '__proto__', x: 1, z: 1 }, { kind: 'palm', x: NaN, z: 1 }, { kind: 'palm', x: 500, z: 1 }, null]) === 'null' && heard(Array.from({ length: 99 }, () => ({ kind: 'palm', x: 1, z: 1 })), hall, kinds, 5).add.length === 5);
}

const bad = Object.entries(ALL_WORDS).filter(([, w]) => w.length !== 5 || w.some((s) => !s.trim()) || new Set(w.map((s) => [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort().join())).size > 1).map(([k]) => k);
check('every word is there in five languages, with the same gaps', !bad.length && Object.keys(ALL_WORDS).length > 80, bad.join());
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(+!!fails);
