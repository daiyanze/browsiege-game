// Save data and messaging. Inside the extension this uses chrome.storage and the service
// worker. In the plain-page test harness (no extension APIs) it falls back to memory.
import { Profile } from './types';

// The "pt_" prefix dates from the game's first working title. It stays so that saves survive the rename.
const KEY = 'pt_profile';

function ext(): boolean {
  return typeof chrome !== 'undefined' && !!chrome.runtime && !!chrome.runtime.id;
}

export function freshProfile(): Profile {
  return { v: 1, money: 100, hp: 100, ammo: 60, rockets: 2, weapon: 1, chapter: 1, pages: 0, destroyed: 0, kills: 0, done: {}, muted: false, seenHelp: false };
}

export async function loadProfile(): Promise<Profile> {
  const base = freshProfile();
  if (!ext()) return base;
  try {
    const got = await chrome.storage.local.get(KEY);
    const p = got[KEY] as Partial<Profile> | undefined;
    if (p && p.v === 1) return { ...base, ...p };
  } catch {
    /* storage unavailable: start fresh */
  }
  return base;
}

export function saveProfile(p: Profile): void {
  if (!ext()) return;
  const keys = Object.keys(p.done);
  if (keys.length > 300) {
    keys.sort((a, b) => p.done[a] - p.done[b]);
    for (const k of keys.slice(0, keys.length - 300)) delete p.done[k];
  }
  try {
    chrome.storage.local.set({ [KEY]: p }).catch(() => {});
  } catch {
    /* the extension was reloaded under us */
  }
}

// ---- popup tide results ---------------------------------------------------------

const TIDE_KEY = 'pt_tide';

interface TideBook {
  v: 1;
  best: Record<string, TideBest>;
}

/** Writes a run into the book if it is the best one for this place. Returns the best wave count before it. */
function enter(all: TideBook, place: string, run: TideBest): number {
  const old = all.best[place];
  if (!old || run.waves > old.waves || (run.waves === old.waves && run.kills > old.kills)) all.best[place] = run;
  return old ? old.waves : 0;
}

/** The results of the game on our own pages, which are in the page's storage. */
function bookHere(): TideBook {
  return (JSON.parse(localStorage.getItem(TIDE_KEY) || 'null') as TideBook | null) || { v: 1, best: {} };
}

export function bestTideHere(level: string): TideBest | null {
  try {
    return bookHere().best[level] || null;
  } catch {
    return null;
  }
}

export function saveTideHere(level: string, run: TideBest): number {
  try {
    const all = bookHere();
    const before = enter(all, level, run);
    localStorage.setItem(TIDE_KEY, JSON.stringify(all));
    return before;
  } catch {
    return 0; // storage is blocked or damaged: play on without results
  }
}

export interface TideBest {
  waves: number;
  kills: number;
}

/** Keeps the best run per site. Resolves to the best wave count before this run. */
export async function saveTide(host: string, run: TideBest): Promise<number> {
  if (!ext()) return 0;
  try {
    const got = await chrome.storage.local.get(TIDE_KEY);
    const all = (got[TIDE_KEY] as TideBook | undefined) || { v: 1, best: {} };
    const before = enter(all, host, run);
    if (all.best[host] === run) await chrome.storage.local.set({ [TIDE_KEY]: all });
    return before;
  } catch {
    return 0;
  }
}

/** Sends a message to the service worker. Resolves to null when there is no extension. */
export function send<T = unknown>(msg: Record<string, unknown>): Promise<T | null> {
  if (!ext()) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      chrome.runtime.sendMessage(msg, (res) => {
        void chrome.runtime.lastError;
        resolve((res as T) ?? null);
      });
    } catch {
      resolve(null);
    }
  });
}
