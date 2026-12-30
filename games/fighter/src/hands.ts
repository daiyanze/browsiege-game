// Both players' hands: two halves of a keyboard and up to two gamepads. The engine's `Pad` follows the one gamepad that
// was used last, which is right for menus and for one player; with two players each has to keep their own.
import { Keys } from '../../../shared/engine';
import { idle, type Input } from './pad';

type Action = 'left' | 'right' | 'up' | 'down' | 'light' | 'heavy' | 'trick' | 'roll' | 'super';
const ONE: Record<string, Action> = { KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down', KeyJ: 'light', KeyK: 'heavy', KeyL: 'trick', KeyI: 'roll', Space: 'super' };
const TWO: Record<string, Action> = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
  Numpad1: 'light', Numpad2: 'heavy', Numpad3: 'trick', Numpad0: 'roll', NumpadEnter: 'super', Comma: 'light', Period: 'heavy', Slash: 'trick', ShiftRight: 'roll', Enter: 'super',
};

/** In eight directions, which is what fighting needs: a thumb is never quite straight. */
export function eight(dx: number, dy: number, dead: number): { x: number; y: number } {
  if (Math.hypot(dx, dy) < dead) return { x: 0, y: 0 };
  const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
  return { x: Math.sign(Math.round(Math.cos(a) * 2)), y: Math.sign(Math.round(Math.sin(a) * 2)) };
}
export const both = (a: Input, b: Input): Input => ({ x: a.x || b.x, y: a.y || b.y, jump: a.jump || b.jump, light: a.light || b.light, heavy: a.heavy || b.heavy, trick: a.trick || b.trick, roll: a.roll || b.roll, super: a.super || b.super });

export class Hands {
  private halves: Keys<Action>[];
  /** Buttons that were down when the fight began, for each gamepad: they have to be let go first. */
  private old = new Map<number, Set<number>>();
  constructor(on: () => boolean, used: () => void) { this.halves = [ONE, TWO].map((map) => new Keys<Action>(map, on, used)); }
  /** One half of the keyboard. */
  keys(n: number): Input {
    const k = this.halves[n];
    return { ...idle(), x: k.axis('left', 'right'), y: k.axis('up', 'down'), light: k.down('light'), heavy: k.down('heavy'), trick: k.down('trick'), roll: k.down('roll'), super: k.down('super') };
  }
  flush(): void { for (const k of this.halves) k.flush(); }
  /** With `now`, whatever is down on a gamepad at this moment does not count until it is let go. */
  clear(now = true): void { for (const k of this.halves) k.clear(); this.old.clear(); if (now) for (const p of pads()) this.old.set(p.index, new Set(p.buttons.flatMap((b, i) => (b.pressed ? [i] : [])))); }
  /** How many there are, and what the n-th of them does, in the order in which they were plugged in. */
  get count(): number { return pads().length; }
  pad(n: number): Input {
    const p = pads()[n];
    if (!p) return idle();
    const old = this.old.get(p.index);
    const down = (i: number): boolean => { const on = !!p.buttons[i]?.pressed || (p.buttons[i]?.value ?? 0) > 0.35; if (!on) old?.delete(i); return on && !old?.has(i); };
    const cross = { x: +down(15) - +down(14), y: +down(13) - +down(12) };
    const at = cross.x || cross.y ? cross : eight(p.axes[0] ?? 0, p.axes[1] ?? 0, 0.42);
    return { ...at, jump: down(0), light: down(2), heavy: down(3), trick: down(1), roll: down(5) || down(4), super: down(7) || down(6) };
  }
}
/** Those whose buttons are where they should be. Chrome on Android leaves the mapping empty for many that are. */
function pads(): Gamepad[] {
  if (document.hidden || !navigator.getGamepads) return [];
  try { return Array.from(navigator.getGamepads()).filter((p): p is Gamepad => !!p && p.connected && (p.mapping === 'standard' || (!p.mapping && /Android/.test(navigator.userAgent) && p.buttons.length >= 16 && p.axes.length >= 4))); } catch { return []; }
}
