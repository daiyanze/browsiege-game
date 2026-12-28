// Shared types for the game. All positions are in page coordinates (CSS px from the
// top-left of the document), so the page itself is the map and scrolling is the camera.

import { PageBlock } from '../engine';

export { angDiff, clamp, dist, footDist, rectDist } from '../engine';

export type Kind = 'building' | 'facility' | 'vault' | 'landmark' | 'ad' | 'portal' | 'card';

export interface Block extends PageBlock {
  kind: Kind;
  /** Name read from the page, once somebody asked for it. See `blockLabel`. */
  label: string | null;
  hitT: number;
  robbed: boolean;
  guarded: boolean;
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

export function truncate(s: string, n: number): string {
  s = s.replace(/\s+/g, ' ').trim();
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}
