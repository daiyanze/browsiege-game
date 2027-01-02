// The memory of search.ts where it is compiled to WebAssembly. tools/wasm.mjs puts memory.js.ts in its place for plain JavaScript.
// How many numbers of a kind, and where they begin. Zero at first.
// @ts-nocheck: AssemblyScript
// @ts-ignore
@inline export function i8r(p: usize, i: i32): i32 { return load<i8>(p + <usize>i); }
// @ts-ignore
@inline export function i8w(p: usize, i: i32, v: i32): void { store<i8>(p + <usize>i, v); }
// @ts-ignore
@inline export function i16r(p: usize, i: i32): i32 { return load<i16>(p + (<usize>i << 1)); }
// @ts-ignore
@inline export function i16w(p: usize, i: i32, v: i32): void { store<i16>(p + (<usize>i << 1), v); }
// @ts-ignore
@inline export function i32r(p: usize, i: i32): i32 { return load<i32>(p + (<usize>i << 2)); }
// @ts-ignore
@inline export function i32w(p: usize, i: i32, v: i32): void { store<i32>(p + (<usize>i << 2), v); }
// @ts-ignore
@inline export function whole(v: f64): i32 { return <i32>v; }
