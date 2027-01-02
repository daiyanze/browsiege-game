// What a build takes out of the pool of pictures, shared/assets: a game says whom it wants and in which poses, and has no
// pictures of animals of its own. See shared/assets/README.md.
//   plugins: [pool({ 'virtual:faces': each(everyone(), (id) => [frame(id, 'down-0'), frame(id, 'down-hit')]) })]
//   plugins: [pool({ 'virtual:team': sheet(CAST, ['down-0', 'down-1'], { bare: true }) })]
import { readFileSync, readdirSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { readPng, writePng } from './png.mjs';

class Frame { constructor(file) { this.file = file; } }
/** A picture by its file. In a game it is a data URL. */
export const picture = (file) => new Frame(file);
/** Where the frames of an animal are. */
export const home = (id) => (id === 'badger' ? 'shared/assets/player' : `shared/assets/heroes/${id}`);
/**
 * An animal in a pose: `right-0`, `down-hit`, `fight-jab`. `bare` is for games in which its hands are needed: the badger's hammer
 * is gone. Without it, it has no blow, so it stands.
 */
export const frame = (id, name, { bare = false } = {}) => picture(`${home(id)}/${bare && id === 'badger' ? `bare-${name.replace('hit', '0')}` : name}.png`);
/** Everybody there is a picture of. */
export const everyone = () => ['badger', ...readdirSync('shared/assets/heroes').filter((f) => !f.includes('.')).sort()];
/** The cast that most games have, in its order. */
export const CAST = [...readFileSync('shared/content/cast.ts', 'utf8').split('] as const')[0].matchAll(/'(\w+)'/g)].map((m) => m[1]);
/** The poses of the sheet that most games with a small crowd use. */
export const TWELVE = ['down', 'right', 'up'].flatMap((d) => [0, 1, 2, 'hit'].map((n) => `${d}-${n}`));
export const each = (ids, fn) => Object.fromEntries(ids.map((id) => [id, fn(id)]));

const read = new Map();
const load = ({ file }) => { if (!read.has(file)) read.set(file, readPng(readFileSync(file), file)); return read.get(file); };
/** One PNG, an animal a row and a pose a column. */
export function sheet(ids, names, how) {
  const all = ids.map((id) => names.map((n) => load(frame(id, n, how)))), { w, h } = all[0][0], line = w * names.length * 4;
  const px = Buffer.alloc(line * h * ids.length);
  for (const [r, row] of all.entries()) for (const [c, p] of row.entries()) {
    if (p.w !== w || p.h !== h) throw new Error(`${ids[r]} ${names[c]}: not as large as the others`);
    for (let y = 0; y < h; y++) p.px.copy(px, (r * h + y) * line + c * w * 4, y * w * 4, (y + 1) * w * 4);
  }
  return writePng({ w: w * names.length, h: h * ids.length, px });
}

/** Objects and lists with pictures in them, as the text of a module. Each is made when somebody asks for it. */
export function packed(exports) {
  const files = new Map();
  const number = ({ file }) => { if (!files.has(file)) files.set(file, files.size); return files.get(file); };
  const write = (v) => {
    if (v instanceof Frame) return `p(${number(v)})`;
    if (Array.isArray(v) && v.every((x) => x instanceof Frame)) return `l(p,[${v.map(number).join()}])`;
    if (Array.isArray(v)) return `[${v.map(write).join()}]`;
    if (v && typeof v === 'object') return `{${Object.entries(v).map(([k, x]) => `get ${JSON.stringify(k)}(){return ${write(x)}}`).join()}}`;
    return JSON.stringify(v);
  };
  const body = Object.entries(exports).map(([name, v]) => (name === 'default' ? `export default ${write(v)};` : `export const ${name}=${write(v)};`)).join('\n');
  // Those of an animal lie next to each other and share their colours, as long as 256 are enough.
  const packs = [], bytes = [];
  let now;
  for (const file of files.keys()) {
    const { w, h, px } = load({ file }), from = file.slice(0, file.lastIndexOf('/')), colours = [];
    for (let i = 0; i < w * h; i++) colours.push(px.readUInt32BE(i * 4));
    const fits = now && now.from === from && now.w === w && now.h === h && new Set([...now.at.keys(), ...colours]).size <= 256;
    if (!fits) packs.push((now = { from, w, h, at: new Map(), many: 0 }));
    now.many++;
    bytes.push(Buffer.from(colours.map((c) => { if (!now.at.has(c)) now.at.set(c, now.at.size); if (now.at.size > 256) throw new Error(`${file}: more than 256 colours`); return now.at.get(c); })));
  }
  const list = packs.map(({ w, h, at, many }) => [w, h, [...at.keys()].map((c) => c.toString(16).padStart(8, '0')).join(''), many]);
  const data = deflateRawSync(Buffer.concat(bytes), { level: 9, memLevel: 9 }).toString('base64');
  return `import { lazily as l, pictures } from './shared/content/pictures';\nconst p = pictures(${JSON.stringify(list)}, '${data}');\n${body}`;
}

/** An esbuild plugin that gives a game these modules: pictures of `frame` and `picture`, or a whole `sheet`. */
export const pool = (modules, name = 'pool') => ({ name, setup(b) {
  b.onResolve({ filter: new RegExp(`^(${Object.keys(modules).join('|')})$`) }, ({ path }) => ({ path, namespace: name }));
  b.onLoad({ filter: /.*/, namespace: name }, ({ path }) => {
    const m = modules[path];
    return Buffer.isBuffer(m) ? { contents: m, loader: 'dataurl' } : { contents: packed(m.named ?? { default: m }), resolveDir: process.cwd(), loader: 'js' };
  });
} });
/** For a module with more than a default: `named({ CROWD: … })`. */
export const named = (all) => ({ named: all });
