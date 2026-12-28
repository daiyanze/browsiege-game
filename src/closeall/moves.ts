// What stays with this game until another one needs it too: moves such as down, forward, blow, and what a blow touches.
import type { Spot } from './base/ground';
import type { Pad } from './base/pad';

export type Motion = 'forward' | 'up' | 'down';
/** A move has to be done in so many ticks, and its first press may last only so long. */
const WHOLE = 26;
const FIRST = 14;

/** The move that was just finished: down and then a side, up, or down again. Counts once. */
export function motion(pad: Pad, tick: number): Motion | null {
  const d = pad.dirs;
  for (let i = d.length - 2; i >= 0; i--) {
    if (tick - d[i][2] > WHOLE) break;
    if (d[i][1] !== 1 || d[i][0] !== 0 || d[i + 1][2] - d[i][2] > FIRST) continue;
    const rest = d.slice(i + 1);
    const found = rest.some((r) => r[1] < 0) ? 'up' : rest.some((r, k) => k > 0 && r[1] === 1 && r[0] === 0) ? 'down' : rest.some((r) => r[0] !== 0 && r[1] === 0) ? 'forward' : null;
    if (found) { pad.dirs = [[...d[d.length - 1]]]; return found; }
  }
  return null;
}

/** A blow's box, seen from whoever strikes: ahead and behind in x, to both sides in y, from and to in z. */
export interface Box { x: readonly [number, number]; y: number; z: readonly [number, number] }
/** Whether a box in front of `a` touches something `w` wide and `h` high that stands at `b`. */
export function reaches(a: Spot, face: number, box: Box, b: Spot, w: number, h: number): boolean {
  const dx = (b.x - a.x) * face;
  return dx + w / 2 > box.x[0] && dx - w / 2 < box.x[1] && Math.abs(b.y - a.y) <= box.y && b.z + h > a.z + box.z[0] && b.z < a.z + box.z[1];
}
