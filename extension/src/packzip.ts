// Reads an art pack from a zip file. The file may come from anyone, so everything in it is
// checked, and only pixels and plain text are kept: pictures are decoded and stored as
// palette-indexed text, never as files.
import { ART_CHARS, FACINGS, Facing, MAX_FRAMES, MAX_SIDE, Pack, PlayerArt, fits, validArt } from '../../games/city/src/pack';
import { O, say } from '../../games/city/i18n/options';
import type { OptionsText } from '../../games/city/i18n/zh';
import type { Vars } from '../../games/city/i18n/lang';

/** A problem the player can understand and the pack's author can fix. The message is in the current language. */
export class PackError extends Error {
  constructor(code: keyof OptionsText['packErrors'], vars: Vars = {}) {
    super(say(O.packErrors[code], vars));
  }
}

const MAX_ZIP = 2 * 1024 * 1024;
const MAX_FILE = 512 * 1024;
const MAX_ENTRIES = 100;
const FORMAT = 1;

interface Entry {
  method: number;
  packed: number;
  at: number;
}

const TEXT_FILES = /^(readme|license)(\.(txt|md))?$/i;

function listZip(buf: DataView): Map<string, Entry> {
  const bad = () => new PackError('notZip');
  // The end record sits in the last 22 bytes, or earlier when the archive has a comment.
  let end = buf.byteLength - 22;
  const stop = Math.max(0, end - 65535);
  while (end >= stop && buf.getUint32(end, true) !== 0x06054b50) end--;
  if (end < stop || end < 0) throw bad();
  const count = buf.getUint16(end + 10, true);
  if (count > MAX_ENTRIES) throw new PackError('tooManyFiles', { n: MAX_ENTRIES });
  let at = buf.getUint32(end + 16, true);
  const out = new Map<string, Entry>();
  const utf8 = new TextDecoder();
  for (let i = 0; i < count; i++) {
    if (at + 46 > buf.byteLength || buf.getUint32(at, true) !== 0x02014b50) throw bad();
    const flags = buf.getUint16(at + 8, true);
    const nameLen = buf.getUint16(at + 28, true);
    if (at + 46 + nameLen > buf.byteLength) throw bad();
    const name = utf8.decode(new Uint8Array(buf.buffer, buf.byteOffset + at + 46, nameLen));
    if (flags & 1) throw new PackError('encrypted');
    out.set(name, { method: buf.getUint16(at + 10, true), packed: buf.getUint32(at + 20, true), at: buf.getUint32(at + 42, true) });
    at += 46 + nameLen + buf.getUint16(at + 30, true) + buf.getUint16(at + 32, true);
  }
  return out;
}

async function unpack(buf: DataView, name: string, e: Entry): Promise<Uint8Array<ArrayBuffer>> {
  const bad = () => new PackError('broken', { name });
  if (e.at + 30 > buf.byteLength || buf.getUint32(e.at, true) !== 0x04034b50) throw bad();
  const from = e.at + 30 + buf.getUint16(e.at + 26, true) + buf.getUint16(e.at + 28, true);
  if (from + e.packed > buf.byteLength) throw bad();
  const raw = new Uint8Array(buf.buffer as ArrayBuffer, buf.byteOffset + from, e.packed);
  const big = () => new PackError('fileTooBig', { name, n: MAX_FILE / 1024 });
  if (e.method === 0) {
    if (raw.length > MAX_FILE) throw big();
    return raw.slice();
  }
  if (e.method !== 8) throw new PackError('method', { name });
  // Count while unpacking, so a tiny file cannot blow up to gigabytes.
  const reader = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    let step;
    try {
      step = await reader.read();
    } catch {
      throw bad();
    }
    if (step.done) break;
    size += step.value.length;
    if (size > MAX_FILE) {
      reader.cancel().catch(() => {});
      throw big();
    }
    parts.push(step.value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

async function readPng(data: Uint8Array<ArrayBuffer>, name: string): Promise<ImageData> {
  const magic = [137, 80, 78, 71, 13, 10, 26, 10];
  if (data.length < 33 || magic.some((v, i) => data[i] !== v)) throw new PackError('notPng', { name });
  // Look at the size in the header before decoding anything.
  const head = new DataView(data.buffer, data.byteOffset);
  const w = head.getUint32(16);
  const h = head.getUint32(20);
  if (!w || !h || w > MAX_SIDE || h > MAX_SIDE) throw new PackError('pictureTooBig', { name, w, h, n: MAX_SIDE });
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(new Blob([data], { type: 'image/png' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  } catch {
    throw new PackError('badPng', { name });
  }
  const c = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true })!;
  c.drawImage(bmp, 0, 0);
  bmp.close();
  return c.getImageData(0, 0, w, h);
}

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

function text(v: unknown, field: string, max: number, required: boolean): string {
  if (v === undefined || v === null) v = '';
  if (typeof v !== 'string') throw new PackError('notText', { field });
  const s = v.replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (required && !s) throw new PackError('missing', { field });
  if ([...s].length > max) throw new PackError('tooLong', { field, n: max });
  return s;
}

export async function readPack(file: Blob): Promise<Pack> {
  if (file.size > MAX_ZIP) throw new PackError('zipTooBig', { n: MAX_ZIP / 1024 / 1024 });
  if (file.size < 22) throw new PackError('notZip');
  const buf = new DataView(await file.arrayBuffer());
  const all = listZip(buf);

  // Leave out what macOS and Windows add, then drop the outer folder if everything is in one.
  const names = [...all.keys()].filter((n) => !n.endsWith('/') && !/^__MACOSX\/|(^|\/)(\.DS_Store|Thumbs\.db|desktop\.ini)$/i.test(n));
  const manifest = names.filter((n) => /^([^/]+\/)?pack\.json$/.test(n)).sort((a, b) => a.length - b.length)[0];
  if (!manifest) throw new PackError('noManifest');
  const root = manifest.slice(0, -'pack.json'.length);
  const files = new Map<string, string>();
  for (const n of names) {
    const rel = n.startsWith(root) ? n.slice(root.length) : null;
    if (rel === null || !(rel === 'pack.json' || TEXT_FILES.test(rel) || /^[^\\]+\.png$/i.test(rel)) || rel.split('/').includes('..')) {
      throw new PackError('strayFile', { name: n.slice(0, 80) });
    }
    files.set(rel, n);
  }

  let json: Record<string, unknown>;
  try {
    json = obj(JSON.parse(new TextDecoder().decode(await unpack(buf, 'pack.json', all.get(manifest)!))));
  } catch (err) {
    if (err instanceof PackError) throw err;
    throw new PackError('badJson');
  }
  if (json.format !== FORMAT) {
    throw typeof json.format === 'number' && json.format > FORMAT ? new PackError('newer') : new PackError('format', { n: FORMAT });
  }
  const id = text(json.id, 'id', 40, true);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) throw new PackError('badId');

  const spec = obj(json.player);
  const scale = Number(spec.scale);
  const anchor = Array.isArray(spec.anchor) ? spec.anchor.map(Number) : [];
  if (!(scale >= 0.25 && scale <= 8)) throw new PackError('scale');
  if (anchor.length !== 2 || anchor.some((v) => !Number.isFinite(v))) throw new PackError('anchor');

  const order: string[] = [];
  const index = (v: unknown, where: string): number => {
    if (typeof v !== 'string' || !/\.png$/i.test(v)) throw new PackError('needPng', { field: where });
    if (!files.has(v)) throw new PackError('noPicture', { name: v.slice(0, 80), field: where });
    if (!order.includes(v)) order.push(v);
    if (order.length > MAX_FRAMES) throw new PackError('tooManyPictures', { n: MAX_FRAMES });
    return order.indexOf(v);
  };
  const dirs = {} as PlayerArt['dirs'];
  for (const d of FACINGS as readonly Facing[]) {
    const s = obj(spec[d]);
    if (!Array.isArray(s.walk) || !s.walk.length || s.walk.length > 16) throw new PackError('walk', { field: d });
    dirs[d] = { idle: index(s.idle, `${d}.idle`), walk: s.walk.map((f) => index(f, `${d}.walk`)), attack: index(s.attack, `${d}.attack`) };
  }

  const palette: string[] = [];
  const known = new Map<number, string>();
  const frames: string[][] = [];
  let w = 0;
  let h = 0;
  for (const name of order) {
    const img = await readPng(await unpack(buf, name, all.get(files.get(name)!)!), name);
    if (!w) [w, h] = [img.width, img.height];
    if (img.width !== w || img.height !== h) throw new PackError('mixedSizes', { name, w: img.width, h: img.height, w0: w, h0: h });
    const rows: string[] = [];
    for (let y = 0; y < h; y++) {
      let row = '';
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (img.data[i + 3] < 128) {
          row += '.';
          continue;
        }
        const rgb = (img.data[i] << 16) | (img.data[i + 1] << 8) | img.data[i + 2];
        let ch = known.get(rgb);
        if (!ch) {
          if (palette.length >= ART_CHARS.length) throw new PackError('colours', { n: ART_CHARS.length });
          ch = ART_CHARS[palette.length];
          palette.push('#' + rgb.toString(16).padStart(6, '0'));
          known.set(rgb, ch);
        }
        row += ch;
      }
      rows.push(row);
    }
    frames.push(rows);
  }
  if (!fits(w, h, scale, anchor)) throw new PackError('doesNotFit');

  const player: PlayerArt = { w, h, scale, anchor, dirs, palette, frames };
  if (!validArt(player)) throw new PackError('incomplete');
  return {
    id,
    name: text(json.name, 'name', 24, true),
    author: text(json.author, 'author', 40, false),
    version: text(json.version, 'version', 20, false),
    about: text(json.about, 'about', 120, false),
    player,
  };
}
