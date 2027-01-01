// What others send can be anything. These take from it what the rules can stand.
import { hyp } from '../content/hyp';
export const num = (v: unknown, least: number, most: number): number | null => (typeof v === 'number' && Number.isFinite(v) ? Math.max(least, Math.min(most, v)) : null);
export const whole = (v: unknown, least: number, most: number): number | null => (Number.isInteger(v) && (v as number) >= least && (v as number) <= most ? (v as number) : null);
/** A direction no longer than one, from `x` and `y` of whatever it is. */
export function stick(r: any): { x: number; y: number } | null {
  const [x, y] = [num(r?.x, -1, 1), num(r?.y, -1, 1)];
  if (x === null || y === null) return null;
  const d = Math.max(1, hyp(x, y));
  return { x: x / d, y: y / d };
}
export const one = <T>(v: unknown, of: readonly T[]): T | null => (of.includes(v as T) ? (v as T) : null);
