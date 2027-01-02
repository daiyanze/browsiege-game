// The memory of mind.ts where it runs as plain JavaScript: one piece of it, seen as numbers of each size. Where it is compiled,
// wasm/memory.ts stands in for this.
const all = new ArrayBuffer(9 << 20), I8 = new Int8Array(all), I16 = new Int16Array(all), I32 = new Int32Array(all);
let used = 8;
/** So many bytes, all zero, and where they begin. */
export const memory = { data: (bytes: number, _align = 8): number => { const p = used; used = (used + bytes + 7) & ~7; return p; } };
export const i8r = (p: number, i: number): number => I8[p + i];
export const i8w = (p: number, i: number, v: number): void => { I8[p + i] = v; };
export const i16r = (p: number, i: number): number => I16[(p >> 1) + i];
export const i16w = (p: number, i: number, v: number): void => { I16[(p >> 1) + i] = v; };
export const i32r = (p: number, i: number): number => I32[(p >> 2) + i];
export const i32w = (p: number, i: number, v: number): void => { I32[(p >> 2) + i] = v; };
export const whole = (v: number): number => Math.trunc(v);
