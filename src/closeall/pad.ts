// What somebody presses, as plain data that belongs to the state of a game: which buttons are new,
// presses that came a little early, two quick steps the same way, and the last directions, for games with moves such as down, forward, blow.
// Seen from the front: x grows to the right, y towards the camera.

export interface Press { x: number; y: number; down: string[] }
export interface Pad {
  was: string[];
  /** Ticks for which a press is still remembered. */
  early: Record<string, number>;
  /** The last directions, and when each began. */
  dirs: [x: number, y: number, tick: number][];
  /** The side pressed last, and when. */
  tap: [side: number, tick: number];
  /** The side somebody runs to after two quick presses, or 0. */
  run: number;
}

const EARLY = 8;
const TWICE = 15;

export const newPad = (): Pad => ({ was: [], early: {}, dirs: [[0, 0, -99]], tap: [0, -99], run: 0 });

/** Call once a tick, also while nobody may act, so that no press is lost. */
export function feed(pad: Pad, press: Press, tick: number): void {
  for (const b of Object.keys(pad.early)) if (--pad.early[b] <= 0) delete pad.early[b];
  for (const b of press.down) if (!pad.was.includes(b)) pad.early[b] = EARLY;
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

/** Whether a button was pressed just now. A press counts once. */
export function take(pad: Pad, button: string): boolean {
  if (!pad.early[button]) return false;
  delete pad.early[button];
  return true;
}
