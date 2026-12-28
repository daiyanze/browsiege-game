// The first script of every page in the app. It picks the language, tells the games where the list of
// games is, keeps what they save, and gives them what a phone has: buzzing, the back button, turning.
// The games themselves are the same as on the website and know nothing of the app.
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Haptics } from '@capacitor/haptics';
import { ScreenOrientation } from '@capacitor/screen-orientation';
import { startSaving } from './saves';
import { pickLang } from './lang';

const root = document.documentElement;
root.lang = pickLang();
root.dataset.hall = 'index.html';

const native = Capacitor.isNativePlatform();
const quiet = () => {};

// iPhones have no navigator.vibrate at all, so the games would never buzz there.
if (native) Object.defineProperty(navigator, 'vibrate', { value: (ms: number) => { Haptics.vibrate({ duration: ms }).catch(quiet); return true; }, configurable: true });

const page = location.pathname.split('/').pop() || 'index.html';
// The popup tide has an upright field only.
if (native) (page === 'tide.html' ? ScreenOrientation.lock({ orientation: 'portrait' }) : ScreenOrientation.unlock()).catch(quiet);

const shown = (id: string) => { const e = document.getElementById(id); return !!e && !e.hidden; };

interface Tide { debug(): { dialog: unknown; tide: { phase: string } | null }; pauseTide(): void }

/** Pauses a running game. 'busy': it is running, but at a moment that cannot be paused. 'idle': nothing is running. */
function pause(): 'done' | 'busy' | 'idle' {
  if (page === 'tide.html') {
    const game = (document.querySelector('iframe')?.contentWindow as unknown as { __browsiege?: Tide } | null)?.__browsiege;
    const now = game?.debug();
    if (!game || !now?.tide || now.dialog || now.tide.phase === 'pick' || now.tide.phase === 'end') return 'idle';
    if (now.tide.phase !== 'fight') return 'busy';
    game.pauseTide();
    return 'done';
  }
  if (!document.body.classList.contains('playing') || shown('paused') || shown('done')) return 'idle';
  document.getElementById('pause')?.click();
  return 'done';
}

/** One step back: a running game pauses, a paused one goes to the list, the list leaves the app. */
export function back(): void {
  if (page === 'index.html') return void App.minimizeApp().catch(quiet);
  // Between the waves of the tide there is nothing to pause, and leaving would throw the run away.
  if (pause() !== 'idle') return;
  if (shown('cast')) return void dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' }));
  location.assign('index.html');
}
// The games pause by themselves when their page is hidden, but Android says that only once the next
// app has come up, and never if you are back sooner. This comes at once.
if (native && page !== 'index.html') void App.addListener('pause', () => void pause());
if (native) void App.addListener('backButton', back);
(globalThis as { appBack?: () => void }).appBack = back;

if (page !== 'index.html') void startSaving();
