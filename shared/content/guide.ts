// The page on which players look up the buttons and change them, in five languages: the engine's `Guide`. The game only
// says what each action does.
import { Guide, type Controls, type GuideRow, type GuideWords, type Shell } from '../engine';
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

/** What to call the keys in hints, for `names` of the engine's `Controls`. The digits are called so even where they need Shift. */
export function keyNames(): Record<string, string> {
  const names: Record<string, string> = { ...Object.fromEntries([...'0123456789'].map((n) => [`Digit${n}`, n])), ...NAMES[lang()] };
  if (lang() !== 'fr') return names;
  // A French keyboard, until the browser says what is printed on this one. Most do not.
  const guess: Record<string, string> = { KeyW: 'Z', KeyA: 'Q', KeyZ: 'W', KeyQ: 'A', KeyM: ',', Semicolon: 'M' };
  const board = (navigator as { keyboard?: { getLayoutMap?(): Promise<{ size: number }> } }).keyboard;
  void board?.getLayoutMap?.().then((m) => { if (m.size) for (const k of Object.keys(guess)) delete names[k]; }, () => {});
  return Object.assign(names, guess);
}

/**
 * Makes the page and puts it to work. `rows` names the actions, see the engine's `Guide`; the rest is as there. Every button of the page with `data-guide-open` opens it and gets its
 * name from here, and `guide.front` belongs in front of what the game's `Menu` shows. Keys to walk with that were set in the lobby are where the game begins.
 */
export function gameGuide(on: Controls<any> | Shell<any, any>, how: { rows: ConstructorParameters<typeof Guide>[0]['rows']; when?: () => boolean; stop?: () => (() => void) | void; change?: () => void }): Guide {
  const guide = new Guide({
    ...how, words: () => WORDS[lang()],
    // The list of mods lies over everything and has its own keys.
    when: () => !document.querySelector('#mods[role=dialog]:not([hidden])') && how.when?.() !== false,
  });
  guide.attach(on);
  // A game with `gameSettings` has asked already.
  if (!window.ownTune) {
    const controls = 'controls' in on ? on.controls : on, ask = (): void => controls.suggest(lobby().keys ?? {});
    window.ownKeys = true;
    ask();
    addEventListener('storage', (e) => { if (e.key === 'lobby') ask(); });
  }
  return guide;
}
export type { GuideRow };
