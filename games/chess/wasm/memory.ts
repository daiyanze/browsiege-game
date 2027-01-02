// The memory of mind.ts where it is compiled to WebAssembly, in the place of src/memory.ts. AssemblyScript, so our own checks leave it out.
@inline export function i8r(p: usize, i: i32): i32 { return load<i8>(p + <usize>i); }
@inline export function i8w(p: usize, i: i32, v: i32): void { store<i8>(p + <usize>i, v); }
@inline export function i16r(p: usize, i: i32): i32 { return load<i16>(p + (<usize>i << 1)); }
@inline export function i16w(p: usize, i: i32, v: i32): void { store<i16>(p + (<usize>i << 1), v); }
@inline export function i32r(p: usize, i: i32): i32 { return load<i32>(p + (<usize>i << 2)); }
@inline export function i32w(p: usize, i: i32, v: i32): void { store<i32>(p + (<usize>i << 2), v); }
@inline export function whole(v: f64): i32 { return <i32>v; }
