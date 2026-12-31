export const LANGS = { zh: ['zh-CN', '中文'], en: ['en', 'English'], fr: ['fr', 'Français'], de: ['de', 'Deutsch'], pt: ['pt-BR', 'Português'] } as const;
export type Lang = keyof typeof LANGS;
const KEY = 'app-lang';

/** The player's choice, else the first language of the browser that we have, else English. As an html `lang`. */
export function pickLang(): string {
  let saved: string | null = null;
  try { saved = localStorage.getItem(KEY); } catch { /* Then the browser decides. */ }
  for (const l of [saved, ...navigator.languages]) {
    const code = l?.slice(0, 2).toLowerCase() as Lang;
    if (Object.hasOwn(LANGS, code)) return LANGS[code][0];
  }
  return 'en';
}
export function chooseLang(l: Lang): void { try { localStorage.setItem(KEY, l); } catch { /* Then for now only. */ } }
