// The only script of the app's page: it starts the lobby, which is the same as in a browser and knows of the app only what
// is in `lobbyApp`. The page stays for good, and a game opens in a frame on it. So everything that a phone has is done here
// and not in the games: saves, the back button, turning, buzzing, updates. app/src/frame.ts is what the games get of it.
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Haptics } from '@capacitor/haptics';
import { ScreenOrientation, type OrientationLockType } from '@capacitor/screen-orientation';
import { lanHere, nearHere } from './lan';
import './pads';
import { LANGS, type Lang } from './lang';
import { restore, startSaving } from './saves';
import { VERSION, change, failures, look, started } from './update';

/** The games that only work, or work far better, one way round. Not every phone turns by itself, so the app turns them. */
declare const WAYS: Record<string, OrientationLockType>;
interface Lobby { lobbyApp?: { game(id: string): void; quit(): void }; lobbyStep?: () => boolean; appBack?: () => void }
declare global { interface Window { lobbyPause?: () => void; lobbyWires?: import('../../shared/online/wires').Wires; lobbyNear?: import('../../shared/online/near').Air } }
const page = window as Window & Lobby, root = document.documentElement;
const native = Capacitor.isNativePlatform(), quiet = () => {};

const NEW: Record<Lang, string> = { zh: '新版本已下好，下次打开时换上', en: 'New version downloaded, ready at the next start', fr: 'Nouvelle version prête au prochain démarrage', de: 'Neue Version geladen, bereit beim nächsten Start', pt: 'Nova versão pronta na próxima abertura' };

if (native) {
  // iPhones have no navigator.vibrate at all, so nothing would ever buzz there.
  Object.defineProperty(navigator, 'vibrate', { value: (ms: number) => { Haptics.vibrate({ duration: ms }).catch(quiet); return true; }, configurable: true });
  // The app fills the screen already. Asking for it again would only open a second window over the game.
  Object.defineProperty(Element.prototype, 'requestFullscreen', { value: undefined, configurable: true });
}

let way: OrientationLockType | undefined, turning = 0;
function turn(to?: OrientationLockType): void {
  if (!native || to === way) return;
  const lock = (w?: OrientationLockType) => void (w ? ScreenOrientation.lock({ orientation: w }) : ScreenOrientation.unlock()).catch(quiet);
  clearTimeout(turning);
  if (to || way !== 'landscape' || Capacitor.getPlatform() !== 'ios') lock(to);
  else {
    // An iPhone that is only allowed to turn back stays on its side until it is moved, and one with its
    // turning switched off stays so for good. So it is turned back first, and set free after that.
    lock('portrait');
    turning = window.setTimeout(lock, 1000);
  }
  way = to;
}

const leave = (): void => void App.minimizeApp().catch(quiet);
page.lobbyApp = {
  game(id) { if (id) root.dataset.game = id; else delete root.dataset.game; turn(WAYS[id]); },
  // Apple does not want an app to close itself. There the title just stays.
  quit() { if (native && Capacitor.getPlatform() === 'android') void App.exitApp().catch(quiet); },
};
/** One step back: a running game pauses, a paused one goes to the hall, the hall to the title, and that leaves the app. */
page.appBack = () => { if (!page.lobbyStep?.() && native) leave(); };
if (native) {
  void App.addListener('backButton', page.appBack);
  // The games pause by themselves when their page is hidden, but Android says that only once the next
  // app has come up, and never if you are back sooner. This comes at once.
  void App.addListener('pause', () => document.querySelector<HTMLIFrameElement>('#stage iframe')?.contentWindow?.lobbyPause?.());
}

/** The first versions had a list of games with a language of its own. Whoever chose one there keeps it. */
function language(): void {
  const was = localStorage.getItem('app-lang');
  if (was && Object.hasOwn(LANGS, was) && !localStorage.getItem('lobby')) localStorage.setItem('lobby', JSON.stringify({ lang: was }));
}
const script = (src: string): Promise<void> => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = () => ok(); s.onerror = () => no(new Error(src)); document.body.append(s); });

void (async () => {
  root.dataset.version = VERSION;
  await restore().catch(() => {});
  try { language(); } catch { /* Then in that of the phone. */ }
  await failures().catch(() => {});
  await change().catch(() => {});
  // Without it the lobby is for one.
  window.lobbyWires ??= lanHere();
  window.lobbyNear ??= nearHere();
  await script('lobby.js');
  // Not the hall itself, which may take a slow phone longer than an update has time to prove itself.
  if (!page.lobbyStep) throw new Error('the lobby has not started');
  await started();
  root.classList.add('up');
  void startSaving();
  const note = document.createElement('small');
  note.id = 'note'; note.textContent = VERSION;
  document.getElementById('title')!.append(note);
  // No network, or nothing there: the version at hand is fine.
  const waiting = await look().catch((e) => { console.info('no update:', e); return false; });
  if (waiting) note.textContent = NEW[root.lang.slice(0, 2) as Lang];
  root.dataset.looked = String(waiting);
})();
