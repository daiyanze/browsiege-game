// Our games get the engine from its own repository through src/engine, and no game imports from
// another. What the engine itself does is tested where it lives, github.com/daiyanze/syndroo.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

let failures = 0;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };
const files = (dir) => readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.ts')).map((f) => join(dir, f));
/** Every file outside of `dir`, engine aside, that something in `dir` imports. */
function outside(dir, own = /^$/) {
  const out = [];
  for (const f of files(dir)) for (const [, m] of readFileSync(f, 'utf8').matchAll(/(?:from|import)\s*\(?\s*'(\.[^']*)'/g)) {
    const to = relative('.', join(dirname(f), m));
    if (!`${to}/`.startsWith(`${dir}/`) && !/^src\/(engine(\/index|\/solid(\/index)?)?|content\/\w+)$/.test(to) && !own.test(to)) out.push(`${f}: ${m}`);
  }
  return out;
}
/** Games that stand on the engine alone. Each game that moves is added here and never taken out again. */
for (const dir of ['src/brawl', 'src/hoops', 'src/combo', 'src/siege', 'src/legion', 'src/unpack', 'src/escape', 'src/run', 'src/climb', 'src/bubbles', 'src/fighter', 'src/content']) { const o = outside(dir); check(`${dir} stands on its own`, !o.length, o.join(' | ')); }
/** The city and the popup tide are one program, with their texts, their art packs and their page beside them. */
{ const o = outside('src/game', /^src\/(i18n\/\w+|pack|web\/messages)$/); check('src/game stands on its own', !o.length, o.join(' | ')); }
{ const o = outside('src/patch'); check('src/patch stands on its own', !o.length, o.join(' | ')); }

{
  const past = files('src').filter((f) => /(?:from|import)\s*\(?\s*'three/.test(readFileSync(f, 'utf8')) || (!f.startsWith('src/engine/') && /'@syndroo\/engine/.test(readFileSync(f, 'utf8'))));
  check('everybody goes through src/engine, and nobody knows three.js', !past.length, past.join(' '));
  const reach = files('src').filter((f) => /stage\.(scene|held|camera)\b|atlas\w*\.map\b/i.test(readFileSync(f, 'utf8')));
  check('nobody reaches into its 3D part', !reach.length, reach.join(' '));
  check('src/engine only passes it on', files('src/engine').every((f) => readFileSync(f, 'utf8').split('\n').every((l) => !l || /^(\/\/|export \* from '@syndroo\/engine(\/solid)?';)/.test(l))));
}
{ const o = outside('src/closeall'); check('src/closeall stands on its own', !o.length, o.join(' | ')); }
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
