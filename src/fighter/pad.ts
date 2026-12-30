// What somebody presses, as plain data that belongs to the state of the game: presses that came a little early,
// two quick steps the same way, and the last directions, for moves such as down, forward, blow.
export type Button = 'light' | 'heavy' | 'trick' | 'roll' | 'super';
export const BUTTONS: Button[] = ['light', 'heavy', 'trick', 'roll', 'super'];
/** x to the right, y down. `jump` is a button of its own for gamepads; with keys and thumbs up jumps. */
export interface Input { x: number; y: number; jump: boolean; light: boolean; heavy: boolean; trick: boolean; roll: boolean; super: boolean }
export const idle = (): Input => ({ x: 0, y: 0, jump: false, light: false, heavy: false, trick: false, roll: false, super: false });

export interface Pad {
  now: Input;
  /** Ticks for which a press is still remembered. */
  early: Partial<Record<Button | 'jump', number>>;
  /** The last directions, and when each began. */
  dirs: [x: number, y: number, tick: number][];
  /** The side pressed last and when, and the side somebody runs to after two quick presses. */
  tap: [side: number, tick: number];
  run: number;
}
export type Motion = 'f' | 'u' | 'd';
const EARLY = 8;
const TWICE = 14;
/** A move has to be done in so many ticks, and its first press may last only so long. */
const WHOLE = 24;
const FIRST = 14;

export const newPad = (): Pad => ({ now: idle(), early: {}, dirs: [[0, 0, -99]], tap: [0, -99], run: 0 });

/** Call once a tick. While both stand still at a hit, `still`, presses do not grow old. */
export function feed(p: Pad, i: Input, tick: number, still: boolean): void {
  const was = p.now;
  if (!still) for (const b of Object.keys(p.early) as Button[]) if (--p.early[b]! <= 0) delete p.early[b];
  for (const b of BUTTONS) if (i[b] && !was[b]) p.early[b] = EARLY;
  if ((i.jump && !was.jump) || (i.y < 0 && was.y >= 0)) p.early.jump = 5;
  p.now = { ...i };
  const last = p.dirs[p.dirs.length - 1];
  if (i.x !== last[0] || i.y !== last[1]) {
    if (i.x && i.x !== last[0]) { p.run = p.tap[0] === i.x && tick - p.tap[1] <= TWICE && i.y <= 0 ? i.x : 0; p.tap = [i.x, tick]; }
    p.dirs.push([i.x, i.y, tick]);
    if (p.dirs.length > 8) p.dirs.shift();
  }
  if (p.run && i.x !== p.run) p.run = 0;
}
/** Whether a button was pressed just now. A press counts once. */
export function take(p: Pad, b: Button | 'jump'): boolean {
  if (!p.early[b]) return false;
  delete p.early[b];
  return true;
}
/** Down and then forward, up, or down again. Counts once. */
export function motion(p: Pad, tick: number, face: number): Motion | null {
  const d = p.dirs;
  for (let i = d.length - 2; i >= 0; i--) {
    if (tick - d[i][2] > WHOLE) break;
    if (d[i][1] !== 1 || d[i][0] !== 0 || d[i + 1][2] - d[i][2] > FIRST) continue;
    const rest = d.slice(i + 1);
    const found = rest.some((r) => r[1] < 0) ? 'u' : rest.some((r, k) => k > 0 && r[1] === 1 && r[0] === 0) ? 'd' : rest.some((r) => r[0] === face && r[1] === 0) ? 'f' : null;
    if (found) { p.dirs = [[...d[d.length - 1]]]; return found; }
  }
  return null;
}
