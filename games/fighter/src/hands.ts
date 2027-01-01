// Both players' hands: two halves of a keyboard and up to two gamepads. The engine's `Pad` follows the one gamepad that
// was used last, which is right for menus and for one player; with two players each has to keep their own.
import type { Keys, PadButton } from '../../../shared/engine';
import { idle, type Input } from './pad';
import { hyp } from '../../../shared/content/hyp';

type One = 'left' | 'right' | 'up' | 'down' | 'light' | 'heavy' | 'trick' | 'roll' | 'super';
/** What the keys do. Those of the second player have a 2 behind. */
export type Action = One | `${One}2`;
export const KEYS: Record<string, Action> = {
  KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down', KeyJ: 'light', KeyK: 'heavy', KeyL: 'trick', KeyI: 'roll', Space: 'super',
  ArrowLeft: 'left2', ArrowRight: 'right2', ArrowUp: 'up2', ArrowDown: 'down2',
  Numpad1: 'light2', Numpad2: 'heavy2', Numpad3: 'trick2', Numpad0: 'roll2', NumpadEnter: 'super2', Comma: 'light2', Period: 'heavy2', Slash: 'trick2', ShiftRight: 'roll2', Enter: 'super2',
};
/** And the buttons of a gamepad, for whoever holds it. */
export const BUTTONS = { south: 'jump', west: 'light', north: 'heavy', east: 'trick', r1: 'roll', l1: 'roll', r2: 'super', l2: 'super' } as const;
/** Where they are in the list of a browser. */
const PLACES: PadButton[] = ['south', 'east', 'west', 'north', 'l1', 'r1', 'l2', 'r2', 'view', 'menu', 'l3', 'r3', 'up', 'down', 'left', 'right'];

/** In eight directions, which is what fighting needs: a thumb is never quite straight. */
export function eight(dx: number, dy: number, dead: number): { x: number; y: number } {
  if (hyp(dx, dy) < dead) return { x: 0, y: 0 };
  const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
  return { x: Math.sign(Math.round(Math.cos(a) * 2)), y: Math.sign(Math.round(Math.sin(a) * 2)) };
}
export const both = (a: Input, b: Input): Input => ({ x: a.x || b.x, y: a.y || b.y, jump: a.jump || b.jump, light: a.light || b.light, heavy: a.heavy || b.heavy, trick: a.trick || b.trick, roll: a.roll || b.roll, super: a.super || b.super });

export class Hands {
  /** Buttons that were down when the fight began, for each gamepad: they have to be let go first. */
  private old = new Map<number, Set<number>>();
  /** `which` gives the buttons that an action has now. */
  constructor(private all: Keys<Action>, private which: (act: string) => PadButton[]) {}
  /** One half of the keyboard. */
  keys(n: number): Input {
    const k = this.all, at = (a: One): Action => (n ? `${a}2` : a), down = (a: One): boolean => k.down(at(a));
    return { ...idle(), x: k.axis(at('left'), at('right')), y: k.axis(at('up'), at('down')), light: down('light'), heavy: down('heavy'), trick: down('trick'), roll: down('roll'), super: down('super') };
  }
  flush(): void { this.all.flush(); }
  /** With `now`, whatever is down on a gamepad at this moment does not count until it is let go. */
  clear(now = true): void { this.all.clear(); this.old.clear(); if (now) for (const p of pads()) this.old.set(p.index, new Set(p.buttons.flatMap((b, i) => (b.pressed ? [i] : [])))); }
  /** How many there are, and what the n-th of them does, in the order in which they were plugged in. */
  get count(): number { return pads().length; }
  pad(n: number): Input {
    const p = pads()[n];
    if (!p) return idle();
    const old = this.old.get(p.index);
    const down = (i: number): boolean => { const on = !!p.buttons[i]?.pressed || (p.buttons[i]?.value ?? 0) > 0.35; if (!on) old?.delete(i); return on && !old?.has(i); };
    const cross = { x: +down(15) - +down(14), y: +down(13) - +down(12) };
    const at = cross.x || cross.y ? cross : eight(p.axes[0] ?? 0, p.axes[1] ?? 0, 0.42);
    const does = (act: string): boolean => this.which(act).some((b) => down(PLACES.indexOf(b)));
    return { ...at, jump: does('jump'), light: does('light'), heavy: does('heavy'), trick: does('trick'), roll: does('roll'), super: does('super') };
  }
}
/** Those whose buttons are where they should be. Chrome on Android leaves the mapping empty for many that are. */
function pads(): Gamepad[] {
  if (document.hidden || !navigator.getGamepads) return [];
  try { return Array.from(navigator.getGamepads()).filter((p): p is Gamepad => !!p && p.connected && (p.mapping === 'standard' || (!p.mapping && /Android/.test(navigator.userAgent) && p.buttons.length >= 16 && p.axes.length >= 4))); } catch { return []; }
}
