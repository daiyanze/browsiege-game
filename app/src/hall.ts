// The first script of the lobby inside the phone app and the program for the computer: what shell.ts is for the games.
// The lobby itself knows only that there is a page to go back to.
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Haptics } from '@capacitor/haptics';
import { ScreenOrientation, type OrientationLockType } from '@capacitor/screen-orientation';
import '../../shared/online/table';
import { lanHere } from './lan';
import './pads';
import { startSaving } from './saves';

declare const WAYS: Record<string, OrientationLockType>;
declare global { interface Window { lobbyWires?: import('../../shared/online/wires').Wires } }

const quiet = () => {}, native = Capacitor.isNativePlatform();
document.documentElement.dataset.home = '../index.html';
// The first time in the language of the app.
try { if (!localStorage.lobby && localStorage['app-lang']) localStorage.lobby = JSON.stringify({ lang: localStorage['app-lang'] }); } catch { /* Then in that of the device. */ }

if (native) {
  window.lobbyWires ??= lanHere();
  Object.defineProperty(navigator, 'vibrate', { value: (ms: number) => { Haptics.vibrate({ duration: ms }).catch(quiet); return true; }, configurable: true });
  // Some games only work one way round.
  const turn = () => { const way = WAYS[`${location.hash.slice(1)}.html`]; void (way ? ScreenOrientation.lock({ orientation: way }) : ScreenOrientation.unlock()).catch(quiet); };
  turn();
  addEventListener('hashchange', turn);
  const shown = (id: string) => { const e = document.getElementById(id); return !!e && !e.hidden; };
  void App.addListener('backButton', () => {
    // An open game is a step in the history, and asks before it is left.
    if (location.hash) history.back();
    else if (shown('title')) location.assign('../index.html');
    else dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape' }));
  });
}
void startSaving();
