// Pictures as shared/tools/pool.mjs packs them: what they are made of, all in one piece, which takes about a fifth of what the
// PNGs take. Each becomes a PNG again, as a data URL, when it is asked for, so that a game does not notice. It has to happen
// at once, not in a promise, and that is why there is an unpacker in here: the browser's own one makes one wait.

/** How wide, how high, the colours as rrggbbaa, and how many there are like that, one behind the other. */
export type Pack = [w: number, h: number, colours: string, many: number][];

const BASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const MORE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
/** For every row of bits that can come, turned round as they come: what it stands for, and in the low four bits how many of them it takes. */
interface Codes { all: Uint16Array; most: number }
function codes(len: ArrayLike<number>): Codes {
  let most = 1;
  for (let i = 0; i < len.length; i++) most = Math.max(most, len[i]);
  const all = new Uint16Array(1 << most);
  for (let n = 1, code = 0; n <= most; n++, code <<= 1) for (let i = 0; i < len.length; i++) if (len[i] === n) {
    let turned = 0;
    for (let k = 0; k < n; k++) turned |= ((code >> k) & 1) << (n - 1 - k);
    for (; turned < all.length; turned += 1 << n) all[turned] = (i << 4) | n;
    code++;
  }
  return { all, most };
}
/** Undoes `deflateRaw`. `size` is how much comes out. */
export function inflate(src: Uint8Array, size: number): Uint8Array {
  const out = new Uint8Array(size);
  let at = 0, bit = 0, to = 0;
  /** The next bits, sixteen at least. */
  const peek = (): number => { const i = bit >> 3; return (src[i] | (src[i + 1] << 8) | (src[i + 2] << 16)) >> (bit & 7); };
  const bits = (n: number): number => { const v = peek() & ((1 << n) - 1); bit += n; return v; };
  const next = (c: Codes): number => { const v = c.all[peek() & ((1 << c.most) - 1)]; if (!v) throw new Error('pictures: broken'); bit += v & 15; return v >> 4; };
  for (let last = 0; !last;) {
    last = bits(1);
    const kind = bits(2);
    if (!kind) { at = (bit + 7) >> 3; const n = src[at] | (src[at + 1] << 8); out.set(src.subarray(at + 4, at + 4 + n), to); to += n; bit = (at + 4 + n) * 8; continue; }
    let lit: Codes, dist: Codes;
    if (kind === 1) { lit = codes(Array.from({ length: 288 }, (_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8))); dist = codes(new Uint8Array(30).fill(5)); } else {
      const a = bits(5) + 257, b = bits(5) + 1, c = bits(4) + 4, len = new Uint8Array(19), all = new Uint8Array(a + b);
      for (let i = 0; i < c; i++) len[ORDER[i]] = bits(3);
      const how = codes(len);
      for (let i = 0; i < a + b;) {
        const s = next(how);
        if (s < 16) { all[i++] = s; continue; }
        const v = s === 16 ? all[i - 1] : 0, n = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7);
        all.fill(v, i, i + n); i += n;
      }
      lit = codes(all.subarray(0, a)); dist = codes(all.subarray(a));
    }
    for (let s = next(lit); s !== 256; s = next(lit)) {
      if (s < 256) { out[to++] = s; continue; }
      const n = BASE[s - 257] + bits(MORE[s - 257]), d = next(dist), x = d < 2 ? 0 : (d >> 1) - 1, back = (d < 2 ? d : (2 + (d & 1)) << x) + 1 + bits(x);
      for (let i = 0; i < n; i++, to++) out[to] = out[to - back];
    }
  }
  return out;
}

const TABLE = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1; return n; });
/** A PNG of which nothing is packed: it only lives until the browser has read it. */
function png(w: number, h: number, colours: string, px: Uint8Array): string {
  const n = colours.length / 8, size = (w + 1) * h, out = new Uint8Array(size + n * 4 + 92), see = new DataView(out.buffer);
  let at = 0;
  const bytes = (...b: number[]): void => { for (const v of b) out[at++] = v; };
  const chunk = (name: string, len: number, fill: () => void): void => {
    see.setUint32(at, len); at += 4;
    const from = at; for (const c of name) out[at++] = c.charCodeAt(0);
    fill();
    let c = -1; for (let i = from; i < at; i++) c = TABLE[(c ^ out[i]) & 255] ^ (c >>> 8);
    see.setUint32(at, ~c >>> 0); at += 4;
  };
  const hex = (i: number): number => parseInt(colours.slice(i * 2, i * 2 + 2), 16);
  bytes(137, 80, 78, 71, 13, 10, 26, 10);
  chunk('IHDR', 13, () => { see.setUint32(at, w); see.setUint32(at + 4, h); at += 8; bytes(8, 3, 0, 0, 0); });
  chunk('PLTE', n * 3, () => { for (let i = 0; i < n; i++) bytes(hex(i * 4), hex(i * 4 + 1), hex(i * 4 + 2)); });
  chunk('tRNS', n, () => { for (let i = 0; i < n; i++) bytes(hex(i * 4 + 3)); });
  chunk('IDAT', size + 11, () => {
    bytes(120, 1, 1, size & 255, size >> 8, ~size & 255, (~size >> 8) & 255);
    let a = 1, b = 0;
    for (let y = 0; y < h; y++) { at++; b = (b + a) % 65521; for (let x = 0; x < w; x++) { const v = (out[at++] = px[y * w + x]); a = (a + v) % 65521; b = (b + a) % 65521; } }
    see.setUint16(at, b); see.setUint16(at + 2, a); at += 4;
  });
  chunk('IEND', 0, () => {});
  let s = '';
  for (let i = 0; i < at; i += 4096) s += String.fromCharCode(...out.subarray(i, Math.min(at, i + 4096)));
  return `data:image/png;base64,${btoa(s)}`;
}

/** Gives the data URL of each picture by its number. */
export function pictures(pack: Pack, data: string): (n: number) => string {
  const of: [w: number, h: number, colours: string, at: number][] = [];
  let size = 0, all: Uint8Array | undefined;
  for (const [w, h, colours, many] of pack) for (let i = 0; i < many; i++) { of.push([w, h, colours, size]); size += w * h; }
  const made: string[] = [];
  return (n) => (made[n] ??= ((): string => {
    all ??= inflate(Uint8Array.from(atob(data), (c) => c.charCodeAt(0)), size);
    const [w, h, colours, at] = of[n];
    return png(w, h, colours, all.subarray(at, at + w * h));
  })());
}
/** A list of them of which each is only made when somebody looks at it. */
export const lazily = (p: (n: number) => string, ns: number[]): string[] => {
  const list: string[] = [];
  for (const [i, n] of ns.entries()) Object.defineProperty(list, i, { get: () => p(n), enumerable: true, configurable: true });
  return list;
};
