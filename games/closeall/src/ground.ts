// Ground with depth, seen from the side. A place is three numbers: x to the right, y towards the
// camera, z up from the ground. A jump changes only z.
import { hyp } from '../../../shared/content/hyp';
export interface Spot { x: number; y: number; z: number }

/** A distance on the ground. The depth looks shorter than it is, so it counts for more. */
export const apart = (a: { x: number; y: number }, b: { x: number; y: number }): number => hyp(a.x - b.x, (a.y - b.y) * 1.6);

/** Pushes those who stand in each other out of each other, a little every tick. */
export function spread<T extends Spot>(all: T[], width: (t: T) => number, held: (t: T) => boolean): void {
  for (let i = 0; i < all.length; i++) for (let k = i + 1; k < all.length; k++) {
    const [a, b] = [all[i], all[k]];
    if (Math.abs(a.z - b.z) > 60) continue;
    const least = (width(a) + width(b)) / 2;
    const dx = b.x - a.x;
    const dy = (b.y - a.y) * 2.2;
    const d = hyp(dx, dy);
    if (d >= least) continue;
    const [ux, uy] = d > 0.01 ? [dx / d, dy / d] : [0, 1];
    const by = Math.min(3, (least - d) * 0.25);
    if (!held(a)) { a.x -= ux * by; a.y -= (uy * by) / 2.2; }
    if (!held(b)) { b.x += ux * by; b.y += (uy * by) / 2.2; }
  }
}

/** Those further back first. Whoever is told apart by `last` comes after others at the same depth. */
export const byDepth = <T extends { y: number }>(all: T[], last: (t: T) => boolean = () => false): T[] => [...all].sort((a, b) => a.y - b.y || +last(a) - +last(b));

/** A shadow stays on the ground and gets smaller while its owner is in the air. */
export function shadow(g: CanvasRenderingContext2D, x: number, y: number, w: number, z: number): void {
  const k = 1 / (1 + Math.max(0, z) / 260);
  g.fillStyle = `rgba(20,27,77,${0.24 * k + 0.05})`;
  g.beginPath();
  g.ellipse(x, y, (w / 2) * k, w * 0.12 * k, 0, 0, Math.PI * 2);
  g.fill();
}
