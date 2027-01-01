// Which language to use, and how text is put together. The texts themselves are in zh.ts,
// en.ts, de.ts, fr.ts and pt.ts.

export type Lang = 'zh' | 'en' | 'fr' | 'de' | 'pt';
export const LANGS: readonly Lang[] = ['zh', 'en', 'fr', 'de', 'pt'];
export const LANG_NAMES: Record<Lang, string> = { zh: '中文', en: 'English', fr: 'Français', de: 'Deutsch', pt: 'Português' };
export const HTML_LANG: Record<Lang, string> = { zh: 'zh-CN', en: 'en', fr: 'fr', de: 'de', pt: 'pt-BR' };

/** Holds a language code. Missing means: follow the browser. */
export const LANG_KEY = 'pt_lang';

const isLang = (v: unknown): v is Lang => LANGS.includes(v as Lang);

/** The player's choice, else the first browser language we have, else English. */
export function pickLang(saved: unknown): Lang {
  if (isLang(saved)) return saved;
  for (const l of navigator.languages || [navigator.language]) {
    const code = l.slice(0, 2).toLowerCase();
    if (isLang(code)) return code;
  }
  return 'en';
}

function store(): chrome.storage.LocalStorageArea | null {
  return typeof chrome !== 'undefined' && chrome.storage ? chrome.storage.local : null;
}

export async function savedLang(): Promise<Lang | null> {
  try {
    const v = (await store()?.get(LANG_KEY))?.[LANG_KEY];
    return isLang(v) ? v : null;
  } catch {
    return null;
  }
}

export async function saveLang(l: Lang | null): Promise<void> {
  try {
    if (l) await store()?.set({ [LANG_KEY]: l });
    else await store()?.remove(LANG_KEY);
  } catch {
    /* the extension was reloaded under us */
  }
}

/** Calls back with the language to use when the choice changes, in this tab or another. Returns a function that stops. */
export function watchLang(use: (l: Lang) => void): () => void {
  if (!store()) return () => {};
  const on = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
    if (area === 'local' && LANG_KEY in changes) use(pickLang(changes[LANG_KEY].newValue));
  };
  chrome.storage.onChanged.addListener(on);
  return () => chrome.storage.onChanged.removeListener(on);
}

export type Vars = Record<string, string | number>;

/** Fills {name}, and picks a form for {n|one|many}. */
export function fill(tpl: string, vars: Vars): string {
  return tpl.replace(/\{(\w+)(?:\|([^|}]*)\|([^}]*))?\}/g, (_, k: string, one?: string, many?: string) => {
    if (one !== undefined) return Number(vars[k]) === 1 ? one : many!;
    return String(vars[k] ?? '');
  });
}

const NAMES: Record<string, string> = { ShiftLeft: 'Shift', ShiftRight: 'Shift', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' };
const OWN: Record<Lang, Record<string, string>> = {
  zh: { Space: '空格', Enter: '回车' },
  en: {},
  fr: { Space: 'Espace', Enter: 'Entrée', ShiftLeft: 'Maj', ShiftRight: 'Maj' },
  de: { Space: 'Leertaste', Enter: 'Eingabe' },
  pt: { Space: 'Espaço' },
};
/** What a French keyboard has in the places of these letters. */
const FRENCH: Record<string, string> = { KeyW: 'Z', KeyA: 'Q', KeyZ: 'W', KeyQ: 'A', KeyM: ',', Semicolon: 'M' };

/**
 * What to call a key. The game reads key positions, so it is what is printed on this keyboard: on a
 * French one, W A S D are labelled Z Q S D.
 */
export async function keyNames(l: Lang): Promise<(code: string) => string> {
  let printed: Map<string, string> | undefined;
  try {
    const kb = (navigator as unknown as { keyboard?: { getLayoutMap(): Promise<Map<string, string>> } }).keyboard;
    const map = await kb?.getLayoutMap();
    // A keyboard with other letters than ours has ours on it as well.
    if (map && /^[a-z]$/i.test(map.get('KeyW') || '')) printed = map;
  } catch {
    /* not allowed here */
  }
  // The browser only tells on https pages. Elsewhere, guess from the language.
  return (code) => {
    const cap = printed?.get(code) || (l === 'fr' && FRENCH[code]);
    return OWN[l][code] ?? NAMES[code] ?? /^Digit(\d)$/.exec(code)?.[1] ?? (cap ? cap.toUpperCase() : code.replace(/^Key|^Numpad(?=\d)/, ''));
  };
}

/** The keys one walks with, before anybody has changed them. */
export async function moveKeys(l: Lang): Promise<string[]> {
  return ['KeyW', 'KeyA', 'KeyS', 'KeyD'].map(await keyNames(l));
}
