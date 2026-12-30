// The first script of every page in the app. It picks the language, tells the games where the list of
// games is, keeps what they save, and gives them what a phone has: buzzing, the back button, turning.
// The games themselves are the same as on the website and know nothing of the app.
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Haptics } from '@capacitor/haptics';
import { ScreenOrientation, type OrientationLockType } from '@capacitor/screen-orientation';
import './pads';
import { startSaving } from './saves';
import { Lang, pickLang } from './lang';

/** The pages that only work, or work far better, one way round. Not every phone turns by itself, so the app turns them. */
declare const WAYS: Record<string, OrientationLockType>;

const root = document.documentElement;
root.lang = pickLang();
root.dataset.hall = 'index.html';

const native = Capacitor.isNativePlatform();
const quiet = () => {};

// iPhones have no navigator.vibrate at all, so the games would never buzz there.
if (native) Object.defineProperty(navigator, 'vibrate', { value: (ms: number) => { Haptics.vibrate({ duration: ms }).catch(quiet); return true; }, configurable: true });

// decode() waits for the next picture on the screen, for every image one after the other, and Android's browser sometimes
// refuses it for a good image, after which a game waits for ever. An image that has loaded can be drawn just as well.
HTMLImageElement.prototype.decode = function () {
  return new Promise((ok, no) => {
    if (this.complete) return this.naturalWidth ? ok() : no(new Error('no such picture'));
    this.addEventListener('load', () => ok(), { once: true });
    this.addEventListener('error', () => no(new Error('no such picture')), { once: true });
  });
};

const page = location.pathname.split('/').pop() || 'index.html';
if (native) {
  const turn = (way?: OrientationLockType) => void (way ? ScreenOrientation.lock({ orientation: way }) : ScreenOrientation.unlock()).catch(quiet);
  const way = WAYS[page];
  if (way === 'landscape') sessionStorage.setItem('turned', '1');
  if (way || !sessionStorage.getItem('turned') || Capacitor.getPlatform() !== 'ios') turn(way);
  else {
    // An iPhone that is only allowed to turn back stays on its side until it is moved, and one with its
    // turning switched off stays so for good. So it is turned back first, and set free after that.
    turn('portrait');
    setTimeout(() => { sessionStorage.removeItem('turned'); turn(); }, 1000);
  }
  // The app fills the screen already. Asking for it again would only open a second window over the game.
  Object.defineProperty(Element.prototype, 'requestFullscreen', { value: undefined, configurable: true });
}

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
  if (page === 'partners.html') return shown('game') && !shown('done') && !shown('rules') ? 'busy' : 'idle';
  const on = document.body.classList;
  // The pool table keeps `playing` behind its pause.
  if (!(on.contains('playing') || on.contains('on')) || shown('paused') || shown('done') || document.querySelector('section#pause:not([hidden])')) return 'idle';
  // In some games #pause is the button. In others it is a panel, a section, and the button is #hold. The rest have the key only.
  const button = document.getElementById('hold') ?? document.querySelector<HTMLElement>('#pause:not(section)');
  if (button) button.click(); else press('KeyP', 'p');
  return 'done';
}
const press = (code: string, key: string) => dispatchEvent(new KeyboardEvent('keydown', { code, key }));

const AGAIN: Record<Lang, string> = { zh: '再按一次返回，这一局就不算了', en: 'Go back again to give up this game', fr: 'Revenez encore pour abandonner la partie', de: 'Noch einmal zurück, um das Spiel aufzugeben', pt: 'Volte de novo para desistir da partida' };
let asked = 0;
/** Where a game cannot be paused, the first step back only warns. */
function sure(): boolean {
  if (Date.now() - asked < 3000) return true;
  asked = Date.now();
  const e = document.createElement('div');
  e.textContent = AGAIN[root.lang.slice(0, 2) as Lang];
  e.setAttribute('role', 'status');
  e.style.cssText = 'position:fixed;z-index:99999;left:50%;bottom:calc(24px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);width:max-content;max-width:86vw;padding:12px 18px;border-radius:10px;background:#1d1a24;color:#fff;font:600 16px/1.35 system-ui,sans-serif;text-align:center;pointer-events:none';
  document.body.append(e);
  setTimeout(() => e.remove(), 3000);
  return false;
}

/** One step back: a running game pauses, a paused one goes to the list, the list leaves the app. */
export function back(): void {
  if (page === 'index.html') return void App.minimizeApp().catch(quiet);
  // Between the waves of the tide, and at cards, there is nothing to pause, and leaving would throw the game away.
  const was = pause();
  if (was === 'done' || (was === 'busy' && !sure())) return;
  // The heroes of the escape and the rules of the card game lie over the page.
  if ((page === 'escape.html' && shown('cast')) || shown('rules')) return void press('Escape', 'Escape');
  location.assign('index.html');
}
// The games pause by themselves when their page is hidden, but Android says that only once the next
// app has come up, and never if you are back sooner. This comes at once.
if (native && page !== 'index.html') void App.addListener('pause', () => void pause());
if (native) void App.addListener('backButton', back);
(globalThis as { appBack?: () => void }).appBack = back;

if (page !== 'index.html') void startSaving();
