// The page on which players look up the buttons and change them, in five languages: the engine's `Guide`. The game only
// says what each action does.
import { Guide, type Controls, type Device, type GuideRow, type GuideWords, type Shell } from '../engine';
import { lobby } from './settings';

type Lang = 'zh' | 'en' | 'fr' | 'de' | 'pt';
const WORDS: Record<Lang, GuideWords> = {
  zh: { title: '操作', close: '好了', reset: '恢复默认', change: '选一个键，就能换成别的', press: '请按新的键，按 Esc 不换', open: '打开这一页' },
  en: { title: 'Controls', close: 'Done', reset: 'Reset', change: 'Pick a key to change it', press: 'Press the new one, or Esc to keep the old one', open: 'open this page' },
  fr: { title: 'Commandes', close: 'Terminé', reset: 'Réinitialiser', change: 'Choisissez une touche pour la changer', press: 'Appuyez sur la nouvelle, ou sur Échap pour garder l’ancienne', open: 'ouvrir cette page' },
  de: { title: 'Steuerung', close: 'Fertig', reset: 'Zurücksetzen', change: 'Wähle eine Taste, um sie zu ändern', press: 'Drücke die neue, oder Esc für die alte', open: 'diese Seite öffnen' },
  pt: { title: 'Controles', close: 'Pronto', reset: 'Restaurar', change: 'Escolha uma tecla para trocá-la', press: 'Aperte a nova, ou Esc para manter a antiga', open: 'abrir esta página' },
};
const NAMES: Record<Lang, Record<string, string>> = {
  zh: { Space: '空格', Enter: '回车', Mouse0: '左键', Mouse1: '中键', Mouse2: '右键' },
  en: { Mouse0: 'Left button', Mouse1: 'Middle button', Mouse2: 'Right button' },
  fr: { Space: 'Espace', Enter: 'Entrée', ShiftLeft: 'Maj', ShiftRight: 'Maj', Escape: 'Échap', Mouse0: 'Clic gauche', Mouse1: 'Clic central', Mouse2: 'Clic droit' },
  de: { Space: 'Leertaste', Enter: 'Eingabe', ShiftLeft: 'Umschalt', ShiftRight: 'Umschalt', Mouse0: 'Linksklick', Mouse1: 'Mittelklick', Mouse2: 'Rechtsklick' },
  pt: { Space: 'Espaço', Mouse0: 'Botão esquerdo', Mouse1: 'Botão do meio', Mouse2: 'Botão direito' },
};
const lang = (): Lang => { const l = document.documentElement.lang.slice(0, 2).toLowerCase(); return l in WORDS ? (l as Lang) : 'en'; };

/** A French keyboard, until the browser says what is printed on this one. Most do not. */
const GUESS: Record<string, string> = { KeyW: 'Z', KeyA: 'Q', KeyZ: 'W', KeyQ: 'A', KeyM: ',', Semicolon: 'M' };
let printed = false;

/**
 * What to call the keys in hints, for `names` of the engine's `Controls`. The digits are called so even where they need Shift. It looks up the
 * language each time, because many games set it only when they begin, and some change it later.
 */
export function keyNames(): Record<string, string> {
  const board = (navigator as { keyboard?: { getLayoutMap?(): Promise<{ size: number }> } }).keyboard;
  void board?.getLayoutMap?.().then((m) => { if (m.size) printed = true; }, () => {});
  return new Proxy<Record<string, string>>({}, { get: (_, code) => (typeof code !== 'string' ? undefined : NAMES[lang()][code] ?? (lang() === 'fr' && !printed ? GUESS[code] : undefined) ?? /^Digit(\d)$/.exec(code)?.[1]) as string });
}

let also: (device: Device) => readonly GuideRow[] = () => [];
/** More lines for the page, below those of the game: the menus have keys that stand on no button. */
export const guideAlso = (rows: typeof also): void => { also = rows; };

/** Every game writes `*` and `button` in its own way, and the page looks the same in all of them. `--guide-round` are its corners. */
const LOOK = `[data-guide]{text-align:center;text-shadow:none;letter-spacing:0;font-weight:500}
[data-guide] :is(kbd,button){min-width:40px;min-height:34px;width:auto;height:auto;margin:0;padding:2px 9px;border:0;border-radius:var(--guide-round,8px);font:inherit;font-weight:700;letter-spacing:0;text-transform:none;text-shadow:none;transform:none}
[data-guide] button{background:var(--guide-key,#ffffff26);color:var(--guide-ink,#fff);box-shadow:none}[data-guide] kbd{background:none;color:inherit;box-shadow:inset 0 0 0 1.5px var(--guide-key,#ffffff40)}
[data-guide] button[data-waiting],[data-guide-foot]>button:last-child{background:var(--guide-on,#ffd23d)}[data-guide-foot] button{min-width:110px;min-height:44px}
[data-guide] :is(h2,p){margin:0;padding:0;background:none;box-shadow:none;color:inherit;text-shadow:none;text-align:center;font-family:inherit;transform:none}[data-guide] h2{font-size:26px;font-weight:800}[data-guide] p{font-size:15px}[data-guide] span{font-size:inherit}[data-guide] :is(kbd,button){display:inline-grid;place-items:center;line-height:1.35}
[data-guide] button:not([data-waiting],[data-guide-foot]>:last-child)>span{color:inherit}
[data-guide-open][data-short]{font-size:0!important;width:42px!important;padding:0!important;top:calc(2px + env(safe-area-inset-top,0px))!important;right:calc(2px + env(safe-area-inset-right,0px))!important}[data-guide-open][data-short]::before{content:"?";font-size:20px}`;

/**
 * Makes the page and puts it to work. `rows` names the actions, see the engine's `Guide`; the rest is as there. Every button of the page with `data-guide-open` opens it and gets its
 * name from here, and `guide.front` belongs in front of what the game's `Menu` shows. `first` are keys to begin with instead of those the
 * game was made with. Keys to walk with that were set in the lobby go before both.
 */
export function gameGuide(on: Controls<any> | Shell<any, any>, how: { rows: ConstructorParameters<typeof Guide>[0]['rows']; when?: () => boolean; stop?: () => (() => void) | void; change?: () => void; first?: () => Record<string, string> }): Guide {
  const guide = new Guide({
    ...how, rows: (device) => [...how.rows(device), ...also(device)], words: () => WORDS[lang()],
    // The list of mods lies over everything and has its own keys.
    when: () => !document.querySelector('#mods[role=dialog]:not([hidden])') && how.when?.() !== false,
  });
  guide.attach(on);
  if (!document.getElementById('guide-look')) { const look = document.createElement('style'); look.id = 'guide-look'; look.textContent = LOOK; document.head.append(look); }
  // Some games change their language while they are open.
  new MutationObserver(() => guide.show()).observe(document.documentElement, { attributeFilter: ['lang'] });
  // A game with `gameSettings` has asked already.
  if (!window.ownTune) {
    const controls = 'controls' in on ? on.controls : on, ask = (): void => controls.suggest({ ...how.first?.(), ...lobby().keys });
    // One in which nobody walks by key leaves these to the lobby, which gives it W A S D.
    if (controls.keys('left').length) {
      window.ownKeys = true;
      ask();
      addEventListener('storage', (e) => { if (e.key === 'lobby') ask(); });
    }
  }
  return guide;
}
/** The name of this page, for a game that writes the button itself. */
export const guideTitle = (): string => WORDS[lang()].title;
export { lang };
export type { GuideRow };
