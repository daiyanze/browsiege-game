// What somebody presses, as plain data that belongs to the state of a game: which buttons are new,
// presses that came a little early, two quick steps the same way, and the last directions, for games with moves such as down, forward, blow.
// Seen from the front: x grows to the right, y towards the camera.

export interface Press { x: number; y: number; down: string[] }
export interface Pad {
  was: string[];
  /** Ticks for which a press is still remembered. */
  early: Record<string, number>;
  /** Up or down at the moment of each press: by the time it counts, the thumb may be elsewhere. */
  aim: Record<string, number>;
  /** For how many ticks each button has been down. */
  held: Record<string, number>;
  /** The last directions, and when each began. */
  dirs: [x: number, y: number, tick: number][];
  /** The side pressed last, and when. */
  tap: [side: number, tick: number];
  /** The side somebody runs to after two quick presses, or 0. */
  run: number;
}

const EARLY = 8;
const TWICE = 15;

export const newPad = (): Pad => ({ was: [], early: {}, aim: {}, held: {}, dirs: [[0, 0, -99]], tap: [0, -99], run: 0 });

/** Call once a tick, also while nobody may act, so that no press is lost. While both stand still at a hit, `still`, presses do not grow old. */
export function feed(pad: Pad, press: Press, tick: number, still = false): void {
  if (!still) for (const b of Object.keys(pad.early)) if (--pad.early[b] <= 0) delete pad.early[b];
  for (const b of press.down) if (!pad.was.includes(b)) { pad.early[b] = EARLY; pad.aim[b] = Math.abs(press.y) > 0.35 ? Math.sign(press.y) : 0; }
  for (const b of Object.keys(pad.held)) if (!press.down.includes(b)) delete pad.held[b];
  for (const b of press.down) pad.held[b] = (pad.held[b] ?? 0) + 1;
  pad.was = press.down;
  const x = Math.abs(press.x) > 0.35 ? Math.sign(press.x) : 0;
  const y = Math.abs(press.y) > 0.35 ? Math.sign(press.y) : 0;
  const last = pad.dirs[pad.dirs.length - 1];
  if (x !== last[0] || y !== last[1]) {
    if (x && x !== last[0]) {
      pad.run = pad.tap[0] === x && tick - pad.tap[1] <= TWICE ? x : 0;
      pad.tap = [x, tick];
    }
    pad.dirs.push([x, y, tick]);
    if (pad.dirs.length > 8) pad.dirs.shift();
  }
  if (pad.run && x !== pad.run) pad.run = 0;
}

/** Up, down or neither together with a button, then or now. */
export const slant = (pad: Pad, button: string, y: number): number => pad.aim[button] || (Math.abs(y) > 0.35 ? Math.sign(y) : 0);

/** Whether a button was pressed just now. A press counts once. */
export function take(pad: Pad, button: string): boolean {
  if (!pad.early[button]) return false;
  delete pad.early[button];
  return true;
}
