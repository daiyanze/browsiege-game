// The games keep their results in localStorage. A phone that runs out of space may empty that, so a
// copy goes to the system's own storage, and the first page of the app puts back what is missing.
// In a browser there is no other storage: the copy would go to localStorage as well, and be copied again itself, for ever.
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';

const KEY = 'saves';
type Saves = Record<string, string>;
/** The updater keeps notes about the open page there too, which mean nothing the next time. */
const ours = (k: string) => !k.startsWith('CapacitorUpdater.');

async function copy(): Promise<Saves> {
  try {
    const v: unknown = JSON.parse((await Preferences.get({ key: KEY })).value || '{}');
    return v && typeof v === 'object' ? (v as Saves) : {};
  } catch { return {}; }
}

/** Puts back what the page's storage has lost. What it still has is newer and stays. */
export async function restore(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  for (const [k, v] of Object.entries(await copy())) if (localStorage.getItem(k) === null) localStorage.setItem(k, v);
}

/** Keeps the copy up to date for as long as the page is open. */
export async function startSaving(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  const kept = await copy();
  let last = JSON.stringify(kept);
  const save = () => {
    // Nothing is ever taken out of the copy: an emptied storage must not empty it too.
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (ours(k)) kept[k] = localStorage.getItem(k)!; }
    const now = JSON.stringify(kept);
    if (now === last) return;
    last = now;
    Preferences.set({ key: KEY, value: now }).catch(() => { last = ''; });
  };
  save();
  setInterval(save, 2000);
  addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
}
