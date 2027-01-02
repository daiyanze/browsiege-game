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
if (existsSync('lobby')) { const o = outside('lobby', 'shared').filter((l) => l !== 'lobby/src/server.ts: desktop/wires.js'); check('the lobby imports no game', !o.length, o.join(' | ')); }
{ const o = outside('extension', 'games/city', 'shared'); check('the extension only knows the city', !o.length, o.join(' | ')); }

const all = ['games', 'shared', 'extension'].flatMap(files), text = (f) => readFileSync(f, 'utf8');
// What is no page, the server and the lines that find a room, needs parts that no game has any use for. What is turned into
// WebAssembly (README, "wasm") is translated file by file, and has to name its part of the engine itself.
const APART = ['house', 'keeper', 'near', 'wires'].map((n) => `shared/online/${n}.ts`);
const past = all.filter((f) => /(?:from|import)\s*\(?\s*'three/.test(text(f)) || (!f.startsWith('shared/engine/') && (APART.includes(f) ? /'syndroo(?!\/(server|lan)')/ : /'syndroo\b(?!\/wasm')/).test(text(f))));
check('everybody goes through shared/engine, and nobody knows three.js', !past.length, past.join(' '));
const reach = all.filter((f) => /stage\.(scene|held|camera)\b|atlas\w*\.map\b/i.test(text(f)));
check('nobody reaches into its 3D part', !reach.length, reach.join(' '));
{ // What the player sets to save power in the lobby has to reach every game, and no canvas may go around it.
  const without = readdirSync('games').filter((g) => { const f = ['web', 'main'].map((n) => `games/${g}/src/${n}.ts`).find(existsSync); return f && !text(f).includes("import '../../../shared/content/saving';"); });
  check('every game saves power when it is asked to', !without.length, without.join(' '));
  const own = all.filter((f) => /^(games|shared)\//.test(f) && text(f).split('\n').some((l) => /devicePixelRatio/.test(l) && !/picture\.scale\(/.test(l)));
  check('and every canvas is as sharp as it is allowed to be', !own.length, own.join(' '));
}
{ // It keeps every number in memory of its own, and cleaning that up is what makes a game stutter now and then.
  const rough = all.filter((f) => /^(games|shared)\//.test(f) && text(f).split('\n').some((l) => /Math\.hypot\(/.test(l) && !/^\s*(\/\/|\/?\*)/.test(l)));
  check('games measure with hyp() of shared/content/hyp.ts, not with Math.hypot', !rough.length, rough.join(' '));
}
check('shared/engine only passes it on', files('shared/engine').every((f) => text(f).split('\n').every((l) => !l || /^(\/\/|export \* from 'syndroo(\/solid|\/lan|\/mods)?';)/.test(l))));
for (const id of readdirSync('games').sort()) if (id !== 'city') { const no = ['page.html', 'build.mjs', 'test.mjs', 'README.md', 'src/main.ts'].filter((f) => !existsSync(`games/${id}/${f}`)); check(`${id} has all its parts`, !no.length, no.join(' ')); }
{ // Or it runs on one computer only.
  const own = ['games', 'shared', 'lobby', 'test', 'tools', 'app/test'].flatMap((dir) => readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.mjs') && !f.includes('node_modules')).map((f) => join(dir, f))).filter((f) => f !== join('shared', 'tools', 'browser.mjs') && /from '[^']*playwright[^']*'|\('[^']*playwright[^']*'\)|executablePath: '\/(opt|usr)/.test(text(f)));
  check('every test gets its browser from shared/tools/browser.mjs', !own.length, own.join(' '));
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
