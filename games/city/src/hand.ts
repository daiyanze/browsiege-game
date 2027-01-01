// A gamepad for the city and the popup tide. Both are made for keys and a mouse, so what is
// pressed here is passed on as those. Only walking, driving and aiming read the sticks themselves.
import { Input, Nudges, Pad, PadButton, ahead } from '../../../shared/engine';
import { setPad } from '../i18n/game';
import { clamp } from './types';
import type { Binds, PadAct } from './keys';
import { hyp } from '../../../shared/content/hyp';

/** What can be chosen on the screen right now. */
export interface Choice {
  /** Another one means another screen, where the choice begins anew. */
  id: string;
  els: HTMLElement[];
  first: HTMLElement | undefined;
  /** It has arrow keys of its own, and marks what is chosen. */
  grid: boolean;
  /** The shop's keys work too. */
  shop: boolean;
  /** The menu button goes back as well. */
  menu: boolean;
}

export interface HandHost {
  input: Input;
  binds: Binds;
  /** The next button that is pressed is meant for this, not for what it usually does. */
  grab: ((b: PadButton) => void) | null;
  player: { x: number; y: number; car: unknown; dead: boolean };
  choice(): Choice | null;
  /** In the tide, weapons fire by themselves. */
  readonly tiding: boolean;
  /** Those who are after the player. */
  threats(): { x: number; y: number }[];
  handChanged(lost: boolean): void;
}

/** Buttons for the keys of the shop. */
const SHOP: Record<string, PadButton> = { KeyR: 'north', KeyL: 'west', KeyT: 'view', KeyE: 'r2' };
const ARROW = (x: number, y: number) => (x ? (x > 0 ? 'ArrowRight' : 'ArrowLeft') : y > 0 ? 'ArrowDown' : 'ArrowUp');

export class Hand {
  private pad: Pad<PadAct>;
  /** What the buttons do in the city. The gamepad reads it each time. */
  private map: Partial<Record<PadButton, PadAct>> = {};
  private nudges: Nudges;
  /** Keys that are down because of a button here. */
  private held = new Set<string>();
  private screen = '';
  private at: { x: number; y: number } | null = null;
  private way = 0;
  /** Where shots go, in the window, for as long as there is no mouse to show it. */
  cross: { x: number; y: number } | null = null;

  /** Make it before the input is attached, or it never hears of the keys. */
  constructor(private g: HandHost) {
    this.pad = new Pad(this.map, () => !g.choice() && !g.tiding, (lost) => this.changed(lost));
    this.nudges = new Nudges(this.pad);
  }
  get active(): boolean { return this.pad.active; }

  private changed(lost: boolean): void {
    this.letGo();
    this.cross = null;
    this.rename();
    this.g.handChanged(lost);
  }
  /** The player has chosen other buttons, or has another gamepad. */
  rename(): void {
    const { pad } = this, { binds } = this.g;
    for (const b in this.map) delete this.map[b as PadButton];
    for (const act in binds.pad) this.map[binds.pad[act as PadAct]] = act as PadAct;
    const names: Record<string, string> = { move: pad.cap('lstick') };
    for (const b of ['south', 'east', 'west', 'north', 'l1', 'r1', 'l2', 'r2', 'view', 'menu', 'up', 'rstick', 'yes', 'no'] as const) names[b] = pad.cap(b);
    for (const act in binds.pad) names[act] = pad.cap(binds.pad[act as PadAct]);
    setPad(pad.active ? names : null);
  }
  private letGo(): void {
    const { input } = this.g;
    for (const k of this.held) input.keys.delete(k);
    this.held.clear();
    input.mouseDown = false;
    this.pad.clear();
  }

  /** The left stick, for whoever walks. */
  walk(): { x: number; y: number } | null {
    if (!this.active) return null;
    const { x, y } = this.pad.left;
    if (x || y) return { x, y };
    const d = (b: PadButton) => +(this.pad.pull(b) > 0.5);
    // In the city the cross has other uses.
    if (!this.g.tiding) return { x: 0, y: 0 };
    return { x: d('right') - d('left'), y: d('down') - d('up') };
  }
  /** Gas and brake, 1 to -1, and the wheel. */
  drive(): { gas: number; turn: number } | null {
    return this.active ? { gas: this.pad.pull('r2') - this.pad.pull('l2'), turn: this.pad.left.x } : null;
  }

  /** What a button is called. */
  cap(b: PadButton): string {
    return this.pad.cap(b);
  }
  /** The same on a screen: the name, and whether it always works or only on what is marked. */
  screenCap(code: string, shop: boolean, grid: boolean): { cap: string; always: boolean } | null {
    if (!this.active) return null;
    if (code === 'Escape') return { cap: this.pad.cap('no'), always: true };
    if (shop && SHOP[code]) return { cap: this.pad.cap(SHOP[code]), always: true };
    return { cap: this.pad.cap('yes'), always: grid };
  }

  /** At the start of every frame. */
  read(dt: number): void {
    const { pad, g } = this, { input } = g;
    pad.read();
    if (!pad.active) return;
    const choice = g.choice();
    if (g.grab) { const [b] = pad.take(); if (b) g.grab(b); }
    else if (choice) this.choose(choice, dt);
    else {
      this.screen = '';
      if (g.tiding) { if (pad.pressed('menu')) input.pressed.add('Escape'); }
      else this.city();
    }
    pad.flush();
  }

  private city(): void {
    const { pad, g } = this, { input } = g;
    if (pad.pressed('view')) input.pressed.add('KeyH');
    if (pad.pressed('menu')) input.pressed.add('Escape');
    for (const b in this.map) {
      const act = this.map[b as PadButton]!;
      if (!pad.pressed(b as PadButton)) continue;
      if (act === 'back') input.wheel = -1;
      else input.pressed.add(g.binds.keys[act]);
    }
    for (const act of ['use', 'brake'] as const) {
      const k = g.binds.keys[act];
      if (pad.down(act)) { this.held.add(k); input.keys.add(k); }
      else if (this.held.delete(k)) input.keys.delete(k);
    }
    input.mouseDown = !g.player.car && pad.pull('r2') > 0.35;
    this.aim();
  }

  /** Puts the crosshair where the right stick points, or ahead of whoever only walks. */
  private aim(): void {
    const { pad, g } = this, p = g.player;
    if (p.car || p.dead) { this.cross = null; return; }
    const { x, y } = pad.right;
    const r = hyp(x, y), l = hyp(pad.left.x, pad.left.y);
    if (r > 0.25) this.way = Math.atan2(y, x);
    else if (l > 0.2) this.way = Math.atan2(pad.left.y, pad.left.x);
    const far = 150 + 230 * Math.max(0, r - 0.25);
    let to = { x: p.x + Math.cos(this.way) * far, y: p.y + Math.sin(this.way) * far - 16 };
    // A stick is less exact than a mouse, so it finds those who are nearly in line.
    let least = 0.24;
    for (const n of g.threats()) {
      if (hyp(n.x - p.x, n.y - p.y) > 440) continue;
      const a = Math.atan2(n.y - p.y, n.x - p.x) - this.way, d = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
      if (d < least) { least = d; to = { x: n.x, y: n.y - 16 }; }
    }
    this.cross = { x: clamp(to.x - scrollX, 4, innerWidth - 4), y: clamp(to.y - scrollY, 4, innerHeight - 4) };
    g.input.mouseX = this.cross.x;
    g.input.mouseY = this.cross.y;
  }

  private choose(c: Choice, dt: number): void {
    const { pad, g } = this, { input } = g;
    this.cross = null;
    if (c.id !== this.screen) {
      if (!this.screen) this.letGo();
      this.screen = c.id;
      this.at = null;
      this.nudges.clear();
    }
    const way = this.nudges.read(dt);
    if (pad.pressed(pad.no) || (c.menu && pad.pressed('menu'))) input.pressed.add('Escape');
    if (c.grid) {
      input.mouseX = input.mouseY = -1;
      if (way) input.pressed.add(ARROW(...way));
      if (pad.pressed(pad.yes)) input.pressed.add('KeyE');
      return;
    }
    if (c.shop) for (const key in SHOP) if (pad.pressed(SHOP[key])) input.pressed.add(key);
    const middle = (el: HTMLElement) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
    // Screens are made anew all the time, so it is the place that stays.
    const { at } = this;
    const far = (el: HTMLElement) => { const m = middle(el); return hyp(m.x - at!.x, m.y - at!.y); };
    let now = at ? c.els.reduce<HTMLElement | undefined>((a, b) => (a && far(a) <= far(b) ? a : b), undefined) : c.first;
    if (now && way) now = ahead(c.els, now, way) ?? now;
    if (!now) return;
    this.at = middle(now);
    input.mouseX = this.at.x;
    input.mouseY = this.at.y;
    if (pad.pressed(pad.yes)) input.clicked = true;
  }

  close(): void {
    if (this.active) setPad(null);
    this.pad.close();
  }
}
