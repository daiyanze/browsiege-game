// Shared types for the game. All positions are in page coordinates (CSS px from the
// top-left of the document), so the page itself is the map and scrolling is the camera.

export type Kind = 'building' | 'facility' | 'vault' | 'landmark' | 'ad' | 'portal' | 'card';

export interface Block {
  id: number;
  el: Element;
  kind: Kind;
  /** Can be damaged. */
  solid: boolean;
  /** Lies flat on the ground (text, small icons): it can be shot, but nobody bumps into it. */
  flat: boolean;
  /**
   * Height of the wall below the element. The element itself is the roof, so what stands on
   * the ground is the same rectangle moved down by this much. See `footDist`.
   */
  wall: number;
  /** Set once the space below the element was measured and `wall` is final. */
  walled: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  /** Removed from the world (element went away or turned out to be a floating bar). */
  gone: boolean;
  label: string | null;
  href: string | null;
  hitT: number;
  robbed: boolean;
  guarded: boolean;
  /** Query stamp used to dedupe spatial-grid results. */
  q: number;
  seen: number;
  c0x: number;
  c0y: number;
  c1x: number;
  c1y: number;
  vpTop: number;
  vpScroll: number;
  target: boolean;
}

export type NpcKind = 'visitor' | 'bot' | 'mod' | 'admin' | 'goon' | 'target';

export interface Npc {
  id: number;
  kind: NpcKind;
  x: number;
  y: number;
  r: number;
  angle: number;
  hp: number;
  maxHp: number;
  speed: number;
  state: 'wander' | 'idle' | 'flee' | 'chase' | 'guard' | 'leave';
  t: number;
  dir: number;
  cd: number;
  stuckT: number;
  detourT: number;
  detourA: number;
  walk: number;
  look: number;
  say: string | null;
  sayT: number;
  homeX: number;
  homeY: number;
  block: Block | null;
  essential: boolean;
  name: string | null;
  hitT: number;
  dead: boolean;
  moving: boolean;
}

export interface Car {
  x: number;
  y: number;
  angle: number;
  speed: number;
  hp: number;
  color: number;
  driven: boolean;
  burnT: number;
  dead: boolean;
  smokeT: number;
}

export interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  dmg: number;
  mine: boolean;
  rocket: boolean;
  trailT: number;
}

export interface Pickup {
  x: number;
  y: number;
  type: 'coin' | 'ammo' | 'rocket' | 'health';
  value: number;
  t: number;
  vx: number;
  vy: number;
}

export interface Particle {
  kind: 'sq' | 'smoke' | 'ring' | 'text' | 'flash';
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  rot: number;
  vr: number;
  text?: string;
  font?: string;
  /** Outline colour, for text that must stay readable on any page. */
  edge?: string;
}

export interface Decal {
  type: 'scorch' | 'rubble';
  x: number;
  y: number;
  w: number;
  h: number;
  seed: number;
  color: string;
  /** For rubble: when it fell and how high the wall was. */
  born: number;
  wall: number;
}

export interface MTarget {
  x: number;
  y: number;
  r: number;
  block?: Block | null;
}

export interface Profile {
  v: 1;
  money: number;
  hp: number;
  ammo: number;
  rockets: number;
  weapon: number;
  chapter: number;
  pages: number;
  destroyed: number;
  kills: number;
  done: Record<string, number>;
  muted: boolean;
  seenHelp: boolean;
}

export const COLORS = {
  cyan: '#3df5ff',
  magenta: '#ff3d9a',
  yellow: '#ffe14d',
  green: '#5dff8f',
  red: '#ff4d4d',
  white: '#f2f5ff',
  ink: '#0b0f1a',
};

export function clamp(v: number, a: number, b: number): number {
  return v < a ? a : v > b ? b : v;
}

export function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

/** Distance from a point to the nearest point of an axis-aligned rectangle (0 when inside). */
/** Distance from a point on the ground to the part of a block that stands on the ground. */
export function footDist(x: number, y: number, b: Block): number {
  return rectDist(x, y, b.x, b.y + b.wall, b.w, b.h);
}

export function rectDist(px: number, py: number, x: number, y: number, w: number, h: number): number {
  const dx = px < x ? x - px : px > x + w ? px - (x + w) : 0;
  const dy = py < y ? y - py : py > y + h ? py - (y + h) : 0;
  return Math.hypot(dx, dy);
}

export function angDiff(a: number, b: number): number {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function truncate(s: string, n: number): string {
  s = s.replace(/\s+/g, ' ').trim();
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}
