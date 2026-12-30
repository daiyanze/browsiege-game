// Who may use what, so that a game can be changed without looking at the others:
//   games/<id>/  uses itself and shared/        shared/  uses itself        extension/  uses games/city and shared/        lobby/  uses shared/
// The engine comes from its own repository through shared/engine and is tested there, github.com/daiyanze/syndroo.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

let failures = 0;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };
const files = (dir) => readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.ts')).sort().map((f) => join(dir, f));
/** Every file outside of these folders that something in `dir` imports. */
const outside = (dir, ...own) => files(dir).flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/(?:from|import)\s*\(?\s*'(\.[^']*)'/g)].map(([, m]) => relative('.', join(dirname(f), m))).filter((to) => ![dir, ...own].some((d) => `${to}/`.startsWith(`${d}/`))).map((to) => `${f}: ${to}`));
/** Borrowed before this was checked. What two games need belongs in shared/, so this list only gets shorter. */
const OLD = { busyline: ['games/escape/src/heroes', 'games/unpack/src/arsenal', 'games/unpack/src/data', 'games/unpack/src/sound', 'games/unpack/src/words'] };
for (const id of readdirSync('games').sort()) { const o = outside(`games/${id}`, 'shared', ...(OLD[id] ?? [])); check(`${id} stands on its own`, !o.length, o.join(' | ')); }
{ const o = outside('shared'); check('shared knows no game', !o.length, o.join(' | ')); }
if (existsSync('lobby')) { const o = outside('lobby', 'shared'); check('the lobby imports no game', !o.length, o.join(' | ')); }
{ const o = outside('extension', 'games/city', 'shared'); check('the extension only knows the city', !o.length, o.join(' | ')); }

const all = ['games', 'shared', 'extension'].flatMap(files), text = (f) => readFileSync(f, 'utf8');
const past = all.filter((f) => /(?:from|import)\s*\(?\s*'three/.test(text(f)) || (!f.startsWith('shared/engine/') && /'@syndroo\/engine/.test(text(f))));
check('everybody goes through shared/engine, and nobody knows three.js', !past.length, past.join(' '));
const reach = all.filter((f) => /stage\.(scene|held|camera)\b|atlas\w*\.map\b/i.test(text(f)));
check('nobody reaches into its 3D part', !reach.length, reach.join(' '));
check('shared/engine only passes it on', files('shared/engine').every((f) => text(f).split('\n').every((l) => !l || /^(\/\/|export \* from '@syndroo\/engine(\/solid)?';)/.test(l))));
for (const id of readdirSync('games').sort()) if (id !== 'city') { const no = ['page.html', 'build.mjs', 'test.mjs', 'README.md', 'src/main.ts'].filter((f) => !existsSync(`games/${id}/${f}`)); check(`${id} has all its parts`, !no.length, no.join(' ')); }
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
