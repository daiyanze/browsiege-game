// How long a slant is, without leaving anything behind. `Math.hypot` keeps every number it is given and the one it
// gives back in memory of their own, and in blockade, which asks it thousands of times a step, that was a third of all the rubbish.
// These give what Chrome's gives to the very last digit, so matches go on exactly as before, and the same in every browser.

/** `Math.hypot(x, y)`. */
export function hyp(x: number, y: number): number {
  x = Math.abs(x); y = Math.abs(y);
  const m = Math.max(x, y);
  if (m === 0 || m === Infinity) return m;
  x /= m; y /= m;
  return Math.sqrt(x * x + y * y) * m;
}
/** `Math.hypot(x, y, z)`. */
export function hyp3(x: number, y: number, z: number): number {
  x = Math.abs(x); y = Math.abs(y); z = Math.abs(z);
  const m = Math.max(x, y, z);
  if (m === 0 || m === Infinity) return m;
  x /= m; y /= m; z /= m;
  // Chrome carries along what was lost in rounding.
  const a = x * x, b = y * y, s = a + b, lost = s - a - b;
  return Math.sqrt(s + (z * z - lost)) * m;
}
