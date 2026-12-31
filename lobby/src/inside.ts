// The first script of every game that the lobby opens. It gives the page the lobby's language and shows its links back
// to the list, which close the game instead of leaving the page. The games know nothing of it: `data-hall` says that
// there is a list. app/src/shell.ts does the same in the phone app and finds out in the same way whether a game runs.
import './tune';
declare global { interface Window { lobbyBack?: () => boolean; lobbyPause?: () => void } }

const page = location.pathname.split('/').pop()!.replace('.html', '');
const root = document.documentElement;
if (window.parent === window) location.replace(`../index.html#${page}`);
else try { root.lang = window.parent.document.documentElement.lang; } catch { /* Then in the language of the file. */ }
root.dataset.hall = 'lobby:';

const leave = (): void => window.parent.postMessage({ lobby: 'back' }, '*');
document.addEventListener('click', (e) => {
  if (!(e.target instanceof Element && e.target.closest('a[href="lobby:"]'))) return;
  e.preventDefault();
  leave();
}, true);
// The tide has its field in one more frame.
addEventListener('message', (e) => { if (e.source !== window.parent && (e.data as { lobby?: string } | null)?.lobby === 'back') leave(); });

const shown = (id: string): boolean => { const e = document.getElementById(id); return !!e && !e.hidden; };
const press = (code: string, key: string) => dispatchEvent(new KeyboardEvent('keydown', { code, key }));
interface Tide { debug(): { dialog: unknown; tide: { phase: string } | null }; pauseTide(): void }

/** Pauses a running game. 'busy': it is running, but at a moment that cannot be paused. 'idle': nothing is running. */
function pause(): 'done' | 'busy' | 'idle' {
  if (page === 'tide') {
    const game = (document.querySelector('iframe')?.contentWindow as unknown as { __browsiege?: Tide } | null)?.__browsiege, now = game?.debug();
    if (!game || !now?.tide || now.dialog || now.tide.phase === 'pick' || now.tide.phase === 'end') return 'idle';
    if (now.tide.phase !== 'fight') return 'busy';
    game.pauseTide();
    return 'done';
  }
  if (page === 'mod') return document.querySelector('iframe') ? 'busy' : 'idle';
  if (page === 'partners') return shown('game') && !shown('done') && !shown('rules') ? 'busy' : 'idle';
  const on = document.body.classList;
  if (!(on.contains('playing') || on.contains('on')) || shown('paused') || shown('done') || document.querySelector('section#pause:not([hidden])')) return 'idle';
  const button = document.getElementById('hold') ?? document.querySelector<HTMLElement>('#pause:not(section)');
  if (button) button.click(); else press('KeyP', 'p');
  return 'done';
}

const AGAIN: Record<string, string> = { zh: '再按一次返回，这一局就不算了', en: 'Go back again to give up this game', fr: 'Encore un retour pour abandonner la partie', de: 'Noch einmal zurück, um das Spiel aufzugeben', pt: 'Volte de novo para desistir da partida' };
let asked = 0;
/** Where a game cannot be paused, the first step back only warns. */
function sure(): boolean {
  if (Date.now() - asked < 3000) return true;
  asked = Date.now();
  const e = document.createElement('div');
  e.textContent = AGAIN[root.lang.slice(0, 2)] ?? AGAIN.en;
  e.setAttribute('role', 'status');
  e.style.cssText = 'position:fixed;z-index:99999;left:50%;bottom:24px;transform:translateX(-50%);width:max-content;max-width:86vw;padding:12px 18px;border-radius:10px;background:#1d1a24;color:#fff;font:600 16px/1.35 system-ui,sans-serif;text-align:center;pointer-events:none';
  document.body.append(e);
  setTimeout(() => e.remove(), 3000);
  return false;
}
/** The phone app is put aside. A game that cannot be paused goes on. */
window.lobbyPause = () => void pause();
/** The browser's step back, asked by the lobby: a running game pauses first. True when the game can be closed. */
window.lobbyBack = () => {
  const was = pause();
  return was === 'idle' || (was === 'busy' && sure());
};
