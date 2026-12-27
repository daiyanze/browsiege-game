// Build script: turns the art in assets/ into game data, bundles the three entry points
// and copies static files and icons.
// `node build.mjs` writes dist/. `node build.mjs --test` also writes dist-test/, the same
// extension with access to every site granted up front, for automated browser tests.
// `node build.mjs --web` writes dist-web/, the popup tide on a page of its own for phones.
import { build } from 'esbuild';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

const test = process.argv.includes('--test');
const web = process.argv.includes('--web');

// ---- player sprite --------------------------------------------------------
// Reads the frames named in assets/player/sprite.json and writes them into a small
// generated module as palette-indexed text. The game draws them with fillRect, so no
// image has to be loaded inside the page (a page's content policy cannot block it).

const CHARS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

function pixelsFromSvg(text, file) {
  const vb = /viewBox="\s*0\s+0\s+(\d+)\s+(\d+)\s*"/.exec(text);
  if (!vb) throw new Error(`${file}: needs viewBox="0 0 W H" in whole pixels`);
  const w = +vb[1];
  const h = +vb[2];
  const px = Array.from({ length: h }, () => new Array(w).fill(null));
  for (const m of text.matchAll(/<rect\s([^>]*?)\/?>/g)) {
    const a = Object.fromEntries([...m[1].matchAll(/([\w-]+)="([^"]*)"/g)].map((x) => [x[1], x[2]]));
    if (!/^#[0-9a-f]{6}$/i.test(a.fill || '')) throw new Error(`${file}: every <rect> needs a #rrggbb fill`);
    for (let y = +a.y; y < +a.y + +a.height; y++) for (let x = +a.x; x < +a.x + +a.width; x++) if (px[y] && x < w) px[y][x] = a.fill.toLowerCase();
  }
  return { w, h, px };
}

function pixelsFromPng(buf, file) {
  let at = 8;
  let w = 0;
  let h = 0;
  let type = 0;
  const idat = [];
  while (at < buf.length) {
    const len = buf.readUInt32BE(at);
    const name = buf.toString('latin1', at + 4, at + 8);
    const data = buf.subarray(at + 8, at + 8 + len);
    if (name === 'IHDR') {
      w = data.readUInt32BE(0);
      h = data.readUInt32BE(4);
      type = data[9];
      if (data[8] !== 8 || (type !== 6 && type !== 2) || data[12] !== 0) throw new Error(`${file}: PNG must be 8-bit RGB or RGBA, not interlaced`);
    } else if (name === 'IDAT') idat.push(data);
    at += len + 12;
  }
  const bpp = type === 6 ? 4 : 3;
  const raw = inflateSync(Buffer.concat(idat));
  const stride = w * bpp;
  const out = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const v = raw[y * (stride + 1) + 1 + x];
      const l = x >= bpp ? out[y * stride + x - bpp] : 0;
      const u = y ? out[(y - 1) * stride + x] : 0;
      const ul = y && x >= bpp ? out[(y - 1) * stride + x - bpp] : 0;
      const pa = Math.abs(u - ul);
      const pb = Math.abs(l - ul);
      const pc = Math.abs(l + u - 2 * ul);
      const paeth = pa <= pb && pa <= pc ? l : pb <= pc ? u : ul;
      out[y * stride + x] = (v + [0, l, u, (l + u) >> 1, paeth][f]) & 255;
    }
  }
  const px = Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (_, x) => {
      const i = y * stride + x * bpp;
      if (bpp === 4 && out[i + 3] < 128) return null;
      return '#' + [out[i], out[i + 1], out[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('');
    }),
  );
  return { w, h, px };
}

function genPlayerArt() {
  const dir = 'assets/player';
  const cfg = JSON.parse(readFileSync(`${dir}/sprite.json`, 'utf8'));
  // Each direction names its frames by file. The files are collected once and referred to by index.
  const DIRS = ['down', 'right', 'left', 'up'];
  const files = [];
  const index = (f) => {
    if (typeof f !== 'string') throw new Error('sprite.json: every direction needs idle, walk and attack files');
    if (!files.includes(f)) files.push(f);
    return files.indexOf(f);
  };
  const dirs = Object.fromEntries(DIRS.map((d) => {
    const c = cfg[d];
    if (!c || !Array.isArray(c.walk) || !c.walk.length) throw new Error(`sprite.json: direction "${d}" is missing or has no walk frames`);
    return [d, { idle: index(c.idle), walk: c.walk.map(index), attack: index(c.attack) }];
  }));
  const frames = files.map((f) => (f.endsWith('.svg') ? pixelsFromSvg(readFileSync(`${dir}/${f}`, 'utf8'), f) : pixelsFromPng(readFileSync(`${dir}/${f}`), f)));
  const { w, h } = frames[0];
  if (frames.some((f) => f.w !== w || f.h !== h)) throw new Error('player frames must all have the same size');
  const palette = [];
  const rows = frames.map((f) =>
    f.px.map((row) => row.map((c) => {
      if (!c) return '.';
      let i = palette.indexOf(c);
      if (i < 0) i = palette.push(c) - 1;
      if (i >= CHARS.length) throw new Error('player frames use more than 62 colours');
      return CHARS[i];
    }).join('')),
  );
  const art = { w, h, scale: cfg.scale, anchor: cfg.anchor, radius: cfg.radius, dirs, palette, frames: rows };
  mkdirSync('src/game/generated', { recursive: true });
  writeFileSync(
    'src/game/generated/player-art.ts',
    '// Generated by build.mjs from assets/player. Do not edit by hand: replace the assets and rebuild.\n' +
      `export const PLAYER_ART = ${JSON.stringify(art, null, 1)};\n`,
  );
}

// ---- Chrome's own texts -----------------------------------------------------
// The store description and the button tooltip follow the browser's language. Chrome wants
// them in _locales; they are written from src/i18n so that all text lives in one place.
const LOCALES = { en: 'en', de: 'de', fr: 'fr', pt_BR: 'pt', pt_PT: 'pt', zh_CN: 'zh', zh_TW: 'zh' };

async function writeLocales(out) {
  const res = await build({ entryPoints: ['src/i18n/system.ts'], bundle: true, format: 'esm', write: false });
  const { SYSTEM } = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].contents).toString('base64'));
  for (const [dir, lang] of Object.entries(LOCALES)) {
    const t = SYSTEM[lang];
    mkdirSync(`${out}/_locales/${dir}`, { recursive: true });
    writeFileSync(`${out}/_locales/${dir}/messages.json`, JSON.stringify({ description: { message: t.storeDescription }, start: { message: t.start } }, null, 2) + '\n');
  }
}

async function make(out, minify, patchManifest) {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const common = { bundle: true, format: 'iife', target: 'chrome111', minify, legalComments: 'none', logLevel: 'warning' };
  await build({ ...common, entryPoints: ['src/game/main.ts'], outfile: `${out}/game.js` });
  await build({ ...common, entryPoints: ['src/background.ts'], outfile: `${out}/background.js` });
  await build({ ...common, entryPoints: ['src/options.ts'], outfile: `${out}/options.js` });
  cpSync('static', out, { recursive: true });
  await writeLocales(out);
  for (const s of [16, 32, 48, 128]) cpSync(`assets/icons/icon-${s}.png`, `${out}/icon${s}.png`);
  if (patchManifest) {
    const m = JSON.parse(readFileSync(`${out}/manifest.json`, 'utf8'));
    patchManifest(m);
    writeFileSync(`${out}/manifest.json`, JSON.stringify(m, null, 2));
  }
}

genPlayerArt();
await make('dist', true);
if (test) {
  await make('dist-test', false, (m) => {
    m.host_permissions = ['<all_urls>'];
    delete m.optional_host_permissions;
  });
}
if (web) {
  rmSync('dist-web', { recursive: true, force: true });
  cpSync('web', 'dist-web', { recursive: true });
  await build({ entryPoints: ['src/game/web.ts'], outfile: 'dist-web/game.js', bundle: true, format: 'iife', target: ['chrome111', 'safari16.4'], minify: true, legalComments: 'none', logLevel: 'warning' });
}
console.log('built', ['dist', test && 'dist-test', web && 'dist-web'].filter(Boolean).join(' + '));
