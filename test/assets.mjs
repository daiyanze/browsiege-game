// The pool of pictures: what is made out of the drawings fits them, a game gets every dot as it was drawn, and no game has
// animals of its own. bun test/assets.mjs
import { build } from 'esbuild';
import { execSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { stale } from '../shared/tools/assets.mjs';
import { readPng } from '../shared/tools/png.mjs';
import { CAST, TWELVE, everyone, frame, home, named, packed, sheet } from '../shared/tools/pool.mjs';

let failed = 0;
const check = (what, ok, more = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${!ok && more ? `: ${more}` : ''}`); if (!ok) failed++; };

const old = stale();
check('everything is made from the drawings as they are now', !old.length, `${old.join(', ')}: run \`bun run assets\``);

// Some of everybody, and everything of two, so that each size and both kinds of block in the packing come up.
const names = (id) => (['badger', 'panda'].includes(id) ? readdirSync(home(id)).filter((f) => f.endsWith('.png')).map((f) => f.slice(0, -4)) : ['down-0', 'right-hit', 'up-1']);
const all = Object.fromEntries(everyone().map((id) => [id, names(id).map((n) => frame(id, n))]));
const unpack = async (v) => { const { outputFiles } = await build({ stdin: { contents: packed(v), resolveDir: '.' }, bundle: true, format: 'esm', write: false }); return import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`); };
const dots = (url) => readPng(Buffer.from(url.split(',')[1], 'base64'));
const same = (a, b) => a.w === b.w && a.h === b.h && a.px.equals(b.px);
const got = (await unpack({ default: all })).default;
const wrong = everyone().flatMap((id) => all[id].filter((f, i) => !same(dots(got[id][i]), readPng(readFileSync(f.file)))).map((f) => f.file));
check('packed and unpacked, every dot is the same', !wrong.length, wrong.slice(0, 5).join(', '));
const two = await unpack(named({ A: [frame('fox', 'down-0')], B: { x: frame('fox', 'up-0') } }).named);
check('a module can have several names', two.A[0].startsWith('data:image/png') && two.B.x !== two.A[0]);
const s = readPng(sheet(CAST, TWELVE, { bare: true })), fox = readPng(readFileSync('shared/assets/heroes/fox/right-1.png')), at = [CAST.indexOf('fox'), TWELVE.indexOf('right-1')];
check('in a sheet everybody is in the right place', s.w === 58 * 12 && s.h === 68 * CAST.length && Array.from({ length: 68 }, (_, y) => y).every((y) => s.px.subarray(((at[0] * 68 + y) * s.w + at[1] * 58) * 4).subarray(0, 58 * 4).equals(fox.px.subarray(y * 58 * 4, (y + 1) * 58 * 4))));

// Poses that only one game has so far may still lie with it.
const OWN = /^games\/(football|run)\/assets\/|^games\/city\/(packs|tools|web)\//;
const strays = execSync('git ls-files games lobby', { encoding: 'utf8' }).split('\n').filter((f) => /\.(png|webp|gif)$/.test(f) && !OWN.test(f) && (/\b(animals|cast|team|heroes)\b/.test(f) || everyone().some((id) => f.split(/[/.]/).includes(id))));
check('no game has pictures of the animals of its own', !strays.length, strays.join(', '));
const raw = readdirSync('games').filter((g) => { try { return /shared\/assets\/(heroes|player)/.test(readFileSync(`games/${g}/build.mjs`, 'utf8')); } catch { return false; } });
check('games take them through shared/tools/pool.mjs', !raw.length, raw.join(', '));

process.exit(failed ? 1 : 0);
