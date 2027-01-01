// The first thing that a game with mods brings in. With a mod the very same script runs once more, in a frame of its own (see
// page.ts): then this is the way out to the page around it. It has to come before everything that looks at what is kept, and before
// everything that makes something of the game's numbers.
import { enter, textIn, type ModKind, type ModOf } from '../engine/mods';

import { seatIn, type SeatGiven, type SeatSaid, type SeatTold } from './friends';
import { lineOf } from './rules';

/** What the page gives to the game in the frame. */
export interface Given { store: Record<string, string>; muted: boolean; picture?: { fps?: number; sharp?: number }; /** With others at a table. */ seat?: SeatGiven }
/** What the game in the frame says. A mod could say it too, so nothing of it is taken on trust. */
export type Said = { do: 'up'; name: string } | { do: 'bad' } | { do: 'leave' } | { do: 'playing'; on: boolean } | { do: 'keep'; key: string; text: string } | { do: 'need'; what: string } | SeatSaid;

export const door = typeof document === 'undefined' ? null : enter<Given>();
export const say = (m: Said): void => door?.say(m);

/** The page as it stands in the file, before anybody has changed anything: what the frame begins with. */
export const HTML = typeof document === 'undefined' || door ? '' : [...document.querySelectorAll('head style, body > *:not(script, noscript, iframe, link, template)')].map((e) => e.outerHTML).join('');

// The frame may keep nothing, so what the game keeps goes to the page, which has a place for every mod.
if (door) {
  const store = new Map(Object.entries(door.data.store));
  Object.defineProperty(window, 'localStorage', { configurable: true, value: {
    getItem: (k: string) => store.get(String(k)) ?? null,
    setItem(k: string, v: string) { store.set(String(k), String(v)); say({ do: 'keep', key: String(k), text: String(v) }); },
    removeItem: (k: string) => void store.delete(String(k)), clear: () => store.clear(), key: (i: number) => [...store.keys()][i] ?? null, get length() { return store.size; },
  } });
}

const seated = door?.data.seat && seatIn(door.data.seat, say);

const seen = (id: string): boolean => { const e = document.getElementById(id); return !!e && !e.hidden && e.getClientRects().length > 0; };
/** As lobby/src/inside.ts finds it out. */
const playing = (): boolean => (document.body.classList.contains('playing') || document.body.classList.contains('on')) && !seen('paused') && !seen('done') && !document.querySelector('section#pause:not([hidden])');
export const held = (): HTMLElement | null => document.getElementById('hold') ?? document.querySelector<HTMLElement>('#pause:not(section)');

/** What `modOf` was given: with it a mod can be handed to the others at a table. */
export let kindHere: ModKind<any> | null = null;
/** The mod that is on, once it is found good and has changed the game. Undefined without one. */
export function modOf<K extends ModKind<any>>(kind: K, apply: (mod: ModOf<K>, say: (t: import('../engine/mods').Texts) => string) => void): ModOf<K> | undefined {
  kindHere = kind;
  if (!door) return undefined;
  const mod = door.load(kind)[0] as ModOf<K> | undefined, lang = document.documentElement.lang;
  // The page has been told by now what is wrong with it.
  if (!mod) { say({ do: 'bad' }); return undefined; }
  apply(mod, (t) => textIn(t, lang));
  say({ do: 'up', name: textIn(mod.name, lang) });
  let was = false;
  new MutationObserver(() => { const on = playing(); if (on !== was) say({ do: 'playing', on: (was = on) }); }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
  door.onTell = (m) => {
    const w = m as { do?: string; what?: string; got?: unknown } | null;
    if (w?.do === 'seat') return seated?.(m as SeatTold);
    if (w?.do === 'got') { waiting.get(w.what!)?.(w.got); waiting.delete(w.what!); return; }
    if ((m as { do?: string } | null)?.do !== 'pause' || !playing()) return;
    const b = held();
    if (b) b.click(); else dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyP', key: 'p' }));
  };
  return mod;
}
const waiting = new Map<string, (got: unknown) => void>();
/** In the frame: asks the page for something that has to be fetched. See `need` in page.ts. */
export const need = (what: string): Promise<unknown> => new Promise((done) => { waiting.set(what, done); say({ do: 'need', what }); });
/** Runs something of the mod, see `Rules`. */
export const callIn = (mod: object | undefined) => (at: string, fn: () => void): void => { if (mod) door!.run(mod, at, fn); };

let line: HTMLElement | null = null, until = 0;
/** What a rule of the mod says, for a moment, above everything. */
export function sayLine(t: unknown): void {
  const s = lineOf(t, document.documentElement.lang);
  if (!s) return;
  if (!line) {
    line = document.createElement('p');
    line.id = 'modsay';
    line.setAttribute('role', 'status');
    line.style.cssText = 'position:fixed;z-index:700;left:50%;top:18%;transform:translateX(-50%);margin:0;padding:8px 16px;max-width:86vw;width:max-content;border-radius:12px;background:#17121fdd;color:#ffd257;font:800 19px/1.3 system-ui,"PingFang SC","Microsoft YaHei",sans-serif;text-align:center;pointer-events:none';
    document.body.append(line);
  }
  line.textContent = s;
  line.hidden = false;
  clearTimeout(until);
  until = window.setTimeout(() => { line!.hidden = true; }, 2200);
}
