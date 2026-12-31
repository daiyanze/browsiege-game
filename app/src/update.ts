// Updates without the store. The app looks at one small file on the website; when that names a newer
// version for this shell, it is downloaded while you play and put on when the app is next started.
// The plugin checks the signature, and goes back by itself when a new version does not start.
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { CapacitorUpdater as Updater } from '@capgo/capacitor-updater';

declare const APP: { version: string; shell: number; feed: string; test: string };
export const VERSION = APP.version;

interface Feed { version: string; shell: number; url: string; checksum: string; sessionKey: string }
const BAD = 'app-bad-versions';
const STARTED = 'app-started';

export function newer(a: string, b: string): boolean {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number));
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
}
const isFeed = (f: Feed): boolean => !!f && /^\d+\.\d+\.\d+$/.test(f.version) && f.shell === APP.shell && [f.url, f.checksum, f.sessionKey].every((s) => typeof s === 'string' && s);
/** Versions that did not start. The plugin tells of one only once, and what a page stores is written
 * seconds later, too late when the app is closed right away. So these go to the system's storage. */
let bad: string[] = [];

/** Before anything else: which versions did not start. */
export async function failures(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try { bad = JSON.parse((await Preferences.get({ key: BAD })).value || '[]'); } catch { bad = []; }
  const failed = await Updater.getFailedUpdate().catch(() => null);
  if (failed) {
    bad = [...new Set([...bad, failed.bundle.version])].slice(-20);
    await Preferences.set({ key: BAD, value: JSON.stringify(bad) }).catch(() => {});
  }
}
/** The page is up. Without this call within ten seconds the last working version comes back. */
export async function started(): Promise<void> { if (Capacitor.isNativePlatform()) await Updater.notifyAppReady(); }

/** Right after a start: changes to a version that is already here. Then the page is loaded again and this never returns. */
export async function change(): Promise<void> {
  if (!Capacitor.isNativePlatform() || sessionStorage.getItem(STARTED)) return;
  sessionStorage.setItem(STARTED, '1');
  const { bundles } = await Updater.list();
  const next = bundles.filter((b) => (b.status === 'success' || b.status === 'pending') && newer(b.version, VERSION) && !bad.includes(b.version)).sort((a, b) => (newer(a.version, b.version) ? -1 : 1))[0];
  if (next) await Updater.set({ id: next.id });
}

/** Looks for a newer version. True when one is here and waits for the next start. */
export async function look(): Promise<boolean> {
  // A preview has no address to look at: an update would turn it into the released version.
  if (!Capacitor.isNativePlatform() || !APP.feed) return false;
  const answer = await fetch(APP.feed, { cache: 'no-store' });
  if (!answer.ok) return false;
  const feed: Feed = await answer.json();
  if (!isFeed(feed) || !newer(feed.version, VERSION) || bad.includes(feed.version)) return false;
  const { bundles } = await Updater.list();
  if (bundles.some((b) => b.version === feed.version && (b.status === 'success' || b.status === 'pending'))) return true;
  await Updater.download({ url: new URL(feed.url, APP.feed).href, version: feed.version, checksum: feed.checksum, sessionKey: feed.sessionKey });
  return true;
}
