// Reads and writes PNGs of 8 bits without anything that has to be installed, for shared/tools/pool.mjs.
import { deflateSync, inflateSync } from 'node:zlib';

/** What is in a PNG: `px` has four bytes for every pixel. What cannot be seen is 0, 0, 0, 0. */
export function readPng(buf, file = '') {
  let at = 8, w = 0, h = 0, type = 0, plte, trns;
  const idat = [];
  while (at < buf.length) {
    const len = buf.readUInt32BE(at), name = buf.toString('latin1', at + 4, at + 8), data = buf.subarray(at + 8, at + 8 + len);
    if (name === 'IHDR') {
      w = data.readUInt32BE(0); h = data.readUInt32BE(4); type = data[9];
      if (data[8] !== 8 || ![2, 3, 6].includes(type) || data[12]) throw new Error(`${file}: a PNG has to have 8 bits and no interlacing`);
    } else if (name === 'PLTE') plte = data; else if (name === 'tRNS') trns = data; else if (name === 'IDAT') idat.push(data);
    at += len + 12;
  }
  const n = { 2: 3, 3: 1, 6: 4 }[type], line = w * n, raw = inflateSync(Buffer.concat(idat)), out = Buffer.alloc(line * h);
  if (type === 2 && trns) throw new Error(`${file}: one see-through colour is not read here`);
  for (let y = 0; y < h; y++) for (let x = 0, f = raw[y * (line + 1)]; x < line; x++) {
    const l = x >= n ? out[y * line + x - n] : 0, u = y ? out[(y - 1) * line + x] : 0, c = y && x >= n ? out[(y - 1) * line + x - n] : 0;
    const a = Math.abs(u - c), b = Math.abs(l - c), d = Math.abs(l + u - 2 * c);
    out[y * line + x] = raw[y * (line + 1) + 1 + x] + [0, l, u, (l + u) >> 1, a <= b && a <= d ? l : b <= d ? u : c][f];
  }
  const px = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const k = type === 3 ? out[i] : 0, a = type === 6 ? out[i * 4 + 3] : type === 3 ? trns?.[k] ?? 255 : 255;
    if (a) for (let j = 0; j < 3; j++) px[i * 4 + j] = type === 3 ? plte[k * 3 + j] : out[i * n + j];
    px[i * 4 + 3] = a;
  }
  return { w, h, px };
}

const TABLE = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1; return n >>> 0; });
const crc = (b) => { let c = -1; for (const v of b) c = TABLE[(c ^ v) & 255] ^ (c >>> 8); return ~c >>> 0; };
const chunk = (name, data) => { const b = Buffer.alloc(data.length + 12); b.writeUInt32BE(data.length); b.write(name, 4, 'latin1'); data.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, data.length + 8)), data.length + 8); return b; };

/** With a palette if 256 colours are enough. */
export function writePng({ w, h, px }) {
  const all = new Map();
  for (let i = 0; i < w * h; i++) { const c = px.readUInt32BE(i * 4); if (!all.has(c)) all.set(c, all.size); }
  const flat = all.size <= 256, n = flat ? 1 : 4, raw = Buffer.alloc((w * n + 1) * h), head = Buffer.alloc(13);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const to = y * (w * n + 1) + 1 + x * n, from = (y * w + x) * 4; if (flat) raw[to] = all.get(px.readUInt32BE(from)); else px.copy(raw, to, from, from + 4); }
  head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = flat ? 3 : 6;
  const colours = [...all.keys()];
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head),
    ...(flat ? [chunk('PLTE', Buffer.from(colours.flatMap((c) => [c >>> 24, (c >> 16) & 255, (c >> 8) & 255]))), chunk('tRNS', Buffer.from(colours.map((c) => c & 255)))] : []),
    chunk('IDAT', deflateSync(raw, { level: 9, memLevel: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
