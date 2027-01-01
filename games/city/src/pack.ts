// Art packs: what one looks like once it is stored, how it is checked, and where it is kept.
// A pack holds pictures and text only. It cannot change rules, speeds or the player's
// collision radius, so looks never affect play. Reading the zip file is in packzip.ts.
import { heroNow } from '../../../shared/content/renamed';
import { PLAYER_ART } from './generated/player-art';

export type Facing = 'down' | 'right' | 'left' | 'up';
export const FACINGS: readonly Facing[] = ['down', 'right', 'left', 'up'];

/** The player's frames as palette-indexed text, the same form build.mjs makes from shared/assets/player. */
export interface PlayerArt {
  w: number;
  h: number;
  scale: number;
  anchor: number[];
  dirs: Record<Facing, { idle: number; walk: number[]; attack: number }>;
  palette: string[];
  frames: string[][];
}

export interface Pack {
  id: string;
  name: string;
  author: string;
  version: string;
  about: string;
  player: PlayerArt;
}

export const ART_CHARS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
export const MAX_SIDE = 128;
export const MAX_FRAMES = 40;
export const MAX_PACKS = 40;

const KEY = 'pt_pack:';
export const ACTIVE_KEY = 'pt_pack_active';
/** The hero worn in the city, over any pack. */
const HERO_KEY = 'pt_hero';

// How far the player may reach from the point between the feet, in CSS pixels. The renderer
// clips to this area when the player stands behind something.
const REACH = { side: 46, up: 100, down: 16 };

export function fits(w: number, h: number, scale: number, anchor: number[]): boolean {
  const [ax, ay] = anchor;
  return ax >= 0 && ay >= 0 && ax <= w && ay <= h && ax * scale <= REACH.side && (w - ax) * scale <= REACH.side && ay * scale <= REACH.up && (h - ay) * scale <= REACH.down;
}

const num = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const int = (v: unknown, lo: number, hi: number): v is number => num(v, lo, hi) && Number.isInteger(v);

/** True when stored art is complete and safe to draw. Saved data may come from another version. */
export function validArt(a: unknown): a is PlayerArt {
  const p = a as PlayerArt;
  if (!p || typeof p !== 'object' || !int(p.w, 1, MAX_SIDE) || !int(p.h, 1, MAX_SIDE) || !num(p.scale, 0.25, 8)) return false;
  if (!Array.isArray(p.anchor) || p.anchor.length !== 2 || !p.anchor.every((v) => num(v, 0, MAX_SIDE)) || !fits(p.w, p.h, p.scale, p.anchor)) return false;
  if (!Array.isArray(p.palette) || p.palette.length > ART_CHARS.length || !p.palette.every((c) => /^#[0-9a-f]{6}$/.test(c))) return false;
  if (!Array.isArray(p.frames) || !int(p.frames.length, 1, MAX_FRAMES)) return false;
  const known = new Set('.' + ART_CHARS.slice(0, p.palette.length));
  for (const f of p.frames) {
    if (!Array.isArray(f) || f.length !== p.h) return false;
    for (const row of f) {
      if (typeof row !== 'string' || row.length !== p.w) return false;
      for (const ch of row) if (!known.has(ch)) return false;
    }
  }
  const last = p.frames.length - 1;
  return FACINGS.every((d) => {
    const s = p.dirs && p.dirs[d];
    return !!s && int(s.idle, 0, last) && int(s.attack, 0, last) && Array.isArray(s.walk) && int(s.walk.length, 1, 16) && s.walk.every((i) => int(i, 0, last));
  });
}

function validPack(v: unknown): v is Pack {
  const p = v as Pack;
  return !!p && typeof p === 'object' && [p.id, p.name, p.author, p.version, p.about].every((s) => typeof s === 'string') && validArt(p.player);
}

export async function listPacks(): Promise<Pack[]> {
  const all = await chrome.storage.local.get(null);
  return Object.keys(all)
    .filter((k) => k.startsWith(KEY))
    .map((k) => all[k])
    .filter(validPack)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function savePack(p: Pack): Promise<void> {
  await chrome.storage.local.set({ [KEY + p.id]: p });
}

export async function removePack(id: string): Promise<void> {
  if ((await activeId()) === id) await setActive(null);
  await chrome.storage.local.remove(KEY + id);
}

export async function activeId(): Promise<string | null> {
  const v = (await chrome.storage.local.get(ACTIVE_KEY))[ACTIVE_KEY];
  return typeof v === 'string' ? v : null;
}

export async function setActive(id: string | null): Promise<void> {
  if (id === null) await chrome.storage.local.remove(ACTIVE_KEY);
  else await chrome.storage.local.set({ [ACTIVE_KEY]: id });
}

export async function savedHero(): Promise<string | null> {
  try {
    const v = (await chrome.storage.local.get(HERO_KEY))[HERO_KEY];
    return typeof v === 'string' ? heroNow(v) : null;
  } catch {
    return null;
  }
}

export async function saveHero(id: string | null): Promise<void> {
  try {
    if (id === null) await chrome.storage.local.remove(HERO_KEY);
    else await chrome.storage.local.set({ [HERO_KEY]: id });
  } catch {
    /* no storage: it is worn until the game ends */
  }
}

/** Calls back when another hero is chosen on another page or in the settings. */
export function watchHero(use: (id: string | null) => void): () => void {
  if (typeof chrome === 'undefined' || !chrome.storage) return () => {};
  const on = (changes: Record<string, unknown>, area: string) => {
    if (area === 'local' && HERO_KEY in changes) savedHero().then(use);
  };
  chrome.storage.onChanged.addListener(on);
  return () => chrome.storage.onChanged.removeListener(on);
}

/** Calls back when the player picks another look while a game is open. Returns a function that stops. */
export function watchArt(use: (art: PlayerArt) => void): () => void {
  if (typeof chrome === 'undefined' || !chrome.storage) return () => {};
  const on = (changes: Record<string, unknown>, area: string) => {
    if (area === 'local' && Object.keys(changes).some((k) => k === ACTIVE_KEY || k.startsWith(KEY))) activeArt().then(use);
  };
  chrome.storage.onChanged.addListener(on);
  return () => chrome.storage.onChanged.removeListener(on);
}

/** The art to play with: the chosen pack, or the built-in player when there is none. */
export async function activeArt(): Promise<PlayerArt> {
  try {
    const id = await activeId();
    if (id !== null) {
      const p = (await chrome.storage.local.get(KEY + id))[KEY + id];
      if (validPack(p)) return p.player;
    }
  } catch {
    /* no extension APIs (test harness) or storage unavailable: use the built-in art */
  }
  return PLAYER_ART;
}
