// Every letter the game can show, for font.py and for the test.
import { build } from 'esbuild';
const out = await build({ stdin: { contents: "import { WORDS, TONGUES } from './src/merge/words'; import { PEOPLE } from './src/merge/data'; const said = new Set(); const walk = (v) => typeof v === 'string' ? [...v].forEach((c) => said.add(c)) : typeof v === 'function' ? Array.from({ length: 12 }, (_, i) => i + 1).forEach((n) => { try { walk(v(n, n, n)); } catch {} }) : v && Object.values(v).forEach(walk); walk(WORDS); walk(TONGUES); for (const T of Object.values(WORDS)) for (const p of PEOPLE) walk(T.hero(p.hero)); for (let i = 32; i < 127; i++) said.add(String.fromCharCode(i)); walk('−·≡♥\\u202f'); globalThis.LETTERS = [...said].sort().join('');", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'));
if (process.argv[1].endsWith('letters.mjs')) process.stdout.write(globalThis.LETTERS);
export default globalThis.LETTERS;
