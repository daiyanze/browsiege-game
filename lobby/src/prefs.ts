// What a player has set, kept for the next visit under 'lobby'. src/tune.ts, inside of every game, reads the same.
import { CAST, GAMES } from 'virtual:cast';
import { keep, kept } from '../../shared/engine';
import '../../shared/content/renamed';
import { LANGS, type Lang } from './words';
import { TINTS } from './hall/hall';
import { randomName } from './names';

/** What a key or a button of the gamepad can be set for. Walking with a gamepad is always the stick and the cross. */
export const DOES = ['up', 'left', 'down', 'right', 'jump', 'play', 'drink', 'bag', 'kit', 'who', 'map', 'list', 'chat', 'mic'] as const;
export type Does = (typeof DOES)[number];
export const KEYS: Record<Does, string> = { up: 'KeyW', left: 'KeyA', down: 'KeyS', right: 'KeyD', jump: 'Space', play: 'KeyE', drink: 'KeyF', bag: 'KeyB', kit: 'KeyG', who: 'KeyC', map: 'KeyM', list: 'KeyL', chat: 'KeyT', mic: 'KeyV' };
/** 'yes' is the button with which the maker's own games agree, and 'no' the one that goes back. */
export const PADS = { jump: 'no', play: 'yes', drink: 'r1', bag: 'r2', kit: 'l3', who: 'north', map: 'l1', list: 'west', chat: 'l2', mic: 'r3' } as const;
export type PadDoes = keyof typeof PADS;
export const PADDED = ['south', 'east', 'west', 'north', 'l1', 'r1', 'l2', 'r2', 'l3', 'r3', 'yes', 'no'] as const;
export type Padded = (typeof PADDED)[number];

export interface Prefs {
  lang: Lang; hero: string; last: string; name: string; tint: number;
  /** From 0 to 10. `games` is how loud everything inside of the games is. */
  music: number; sound: number; games: number; buzz: boolean;
  /** Whether one writes and talks with the others in a room, and how loud they are. */
  chat: boolean; voice: boolean; friends: number;
  keys: Record<Does, string>; pads: Record<PadDoes, Padded>;
  look: 'auto' | 'high' | 'low'; shadows: boolean; zoom: 'near' | 'mid' | 'far'; tags: boolean; map: boolean; fps: boolean; calm: boolean;
  /** To save power: the most pictures in a second in a game that one plays alone (0 for all), its pixels for each CSS pixel, and whether the hall draws less while another window is in front. */
  most: 0 | 60; fine: 2 | 1.5; doze: boolean;
}
export const known = (l: unknown): Lang | undefined => (Object.keys(LANGS) as Lang[]).find((k) => k === String(l).slice(0, 2).toLowerCase());
/** At most 12 letters, and nothing that cannot be seen. */
export const tidyName = (s: unknown): string => Array.from(String(s ?? '').replace(/[\p{C}\p{Z}]+/gu, ' ').trimStart()).slice(0, 12).join('');

const was = kept('lobby');
const level = (v: unknown, or: number): number => (Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 10 ? (v as number) : or);
const one = <T>(all: readonly T[], v: unknown, or: T): T => (all.includes(v as T) ? (v as T) : or);
/** A phone or a tablet, which mostly runs on its battery: there the two ways to save power that leave the picture as sharp as it is are on until somebody turns them off. */
const carried = matchMedia('(hover: none) and (pointer: coarse)').matches;
const usual = () => ({ music: 5, sound: 7, games: 10, buzz: true, chat: true, voice: true, friends: 5, keys: { ...KEYS }, pads: { ...PADS } as Prefs['pads'], look: 'auto' as const, shadows: true, zoom: 'mid' as const, tags: true, map: true, fps: false, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, most: carried ? 60 as const : 0 as const, fine: 2 as const, doze: carried });
const lang = known(was.lang) ?? navigator.languages.map(known).find((l) => l) ?? 'en', base = usual();

export const prefs: Prefs = {
  lang,
  hero: Object.hasOwn(CAST, String(was.hero)) ? String(was.hero) : 'badger',
  last: GAMES.some((g) => g.id === was.last) ? String(was.last) : '',
  name: tidyName(was.name).trim() || randomName(lang),
  tint: Number.isInteger(was.tint) && TINTS[was.tint as number] ? (was.tint as number) : Math.floor(Math.random() * TINTS.length),
  music: level(was.music, base.music), sound: level(was.sound, base.sound), games: level(was.games, base.games), buzz: was.buzz !== false,
  chat: was.chat !== false, voice: was.voice !== false, friends: level(was.friends, base.friends),
  keys: base.keys, pads: base.pads,
  look: one(['auto', 'high', 'low'] as const, was.look, 'auto'), shadows: was.shadows !== false, zoom: one(['near', 'mid', 'far'] as const, was.zoom, 'mid'), tags: was.tags !== false, map: was.map !== false, fps: was.fps === true, calm: typeof was.calm === 'boolean' ? was.calm : base.calm,
  most: one([0, 60] as const, was.most, base.most), fine: one([2, 1.5] as const, was.fine, base.fine), doze: typeof was.doze === 'boolean' ? was.doze : base.doze,
};
{ // Every key only once, or somebody could not walk any more.
  // Whatever is new since the last visit takes a key that is still free.
  const k = { ...(was.keys as object) } as Record<string, unknown>, p = { ...(was.pads as object) } as Record<string, unknown>;
  for (const [set, first, others] of [[k, KEYS, ['KeyF', 'KeyG', 'KeyR', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'KeyH', 'KeyT', 'KeyY']], [p, PADS, ['r1', 'l1', 'r2', 'l2', 'r3', 'l3']]] as [Record<string, unknown>, Record<string, string>, string[]][])
    if (Object.keys(set).length) for (const d of Object.keys(first)) set[d] ??= [first[d], ...others].find((o) => !Object.values(set).includes(o));
  const all = DOES.map((d) => (typeof k[d] === 'string' && usable(k[d] as string) ? (k[d] as string) : KEYS[d]));
  if (new Set(all).size === DOES.length) DOES.forEach((d, i) => { prefs.keys[d] = all[i]; });
  const does = Object.keys(PADS) as PadDoes[], pads = does.map((d) => one(PADDED, p[d], PADS[d]));
  if (new Set(pads).size === does.length) does.forEach((d, i) => { prefs.pads[d] = pads[i]; });
}
/** The arrows, Enter and Escape always do the same, so that nobody can lock themselves out. */
export function usable(code: string): boolean { return /^(Key[A-Z]|Digit\d|Numpad\w+|Space|Tab|Backspace|Shift(Left|Right)|Comma|Period|Slash|Semicolon|Quote|Bracket(Left|Right)|Backslash|Minus|Equal|Backquote)$/.test(code) && code !== 'NumpadEnter'; }
export const save = (): void => keep('lobby', prefs);
/** Everything as it was in the beginning, but for who one is. */
export function reset(): void { Object.assign(prefs, usual()); save(); }

const NAMES: Record<string, string> = { Space: 'Space', Tab: '⇥', Backspace: '⌫', ShiftLeft: '⇧ L', ShiftRight: '⇧ R', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', Minus: '-', Equal: '=', Backquote: '`' };
/** What is printed on a key. */
export const capOf = (code: string): string => NAMES[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
