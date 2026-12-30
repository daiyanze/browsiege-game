// Names for those who do not want to think of one: a word for how somebody is and one for what they are, both from
// around a browser. At most twelve letters together, and all of one gender where that matters.
import type { Lang } from './words';

const PARTS: Record<Lang, { how: string[]; what: string[]; put(how: string, what: string): string }> = {
  zh: { how: ['满格', '离线', '置顶', '加粗', '未读', '静音', '全屏', '深色', '自动', '缓存', '热门', '隐身'], what: ['饼干', '书签', '光标', '标签页', '气泡', '快捷键', '像素', '图标', '弹窗', '滚动条', '链接', '附件'], put: (a, b) => `${a}${b}` },
  en: { how: ['Bold', 'Muted', 'Pinned', 'Dark', 'Turbo', 'Lucky', 'Sticky', 'Tiny', 'Loud', 'Cached'], what: ['Tab', 'Pixel', 'Cookie', 'Icon', 'Link', 'Bug', 'Popup', 'Cache', 'Font', 'Emoji'], put: (a, b) => `${a} ${b}` },
  fr: { how: ['malin', 'muet', 'géant', 'agile', 'futé', 'zen', 'discret', 'rapide'], what: ['Pixel', 'Lien', 'Bug', 'Clic', 'Zoom', 'Mail', 'Wifi'], put: (a, b) => `${b} ${a}` },
  de: { how: ['Flotter', 'Stiller', 'Wilder', 'Fetter', 'Kleiner', 'Kecker', 'Echter'], what: ['Tab', 'Link', 'Bug', 'Klick', 'Cache'], put: (a, b) => `${a} ${b}` },
  pt: { how: ['veloz', 'mudo', 'gigante', 'zen', 'esperto', 'calmo', 'ligado'], what: ['Pixel', 'Link', 'Bug', 'Clique', 'Zoom'], put: (a, b) => `${b} ${a}` },
};
const one = (list: string[]): string => list[Math.floor(Math.random() * list.length)];
/** Another one than `not`. */
export function randomName(lang: Lang, not = ''): string {
  const { how, what, put } = PARTS[lang];
  for (;;) { const n = put(one(how), one(what)); if (n !== not && n.length <= 12) return n; }
}
