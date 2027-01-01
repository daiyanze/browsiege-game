// The shape of the island: a bent circle, worked out from an angle, with sand around it.
import { H, W } from './data';
import { hyp } from '../../../shared/content/hyp';

const MID = { x: W / 2, y: H / 2 };
const rim = (a: number) => 0.86 + 0.07 * Math.sin(3 * a + 0.8) + 0.05 * Math.sin(5 * a + 2.4) + 0.022 * Math.sin(11 * a);
/** 0 in the middle, 1 where the water begins. */
export function shore(x: number, y: number): number {
  const dx = (x - MID.x) / (W / 2), dy = (y - MID.y) / (H / 2);
  return hyp(dx, dy) / rim(Math.atan2(dy, dx));
}
/** The place in this direction from the middle, this far out. */
export function spot(a: number, far: number): { x: number; y: number } {
  const r = rim(a) * far;
  return { x: MID.x + Math.cos(a) * r * (W / 2), y: MID.y + Math.sin(a) * r * (H / 2) };
}
export const SAND = 0.86;
/** Where the tab was washed ashore, and where the mast stands. */
export const CAMP = spot(Math.PI * 0.5, 0.66);
export const RAFT = spot(Math.PI * 0.56, 0.93);
