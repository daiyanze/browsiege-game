// The service worker's few texts. build.mjs also reads this to write Chrome's _locales.
import type { Lang } from './lang';
import { SystemText, system as zh } from './zh';
import { system as en } from './en';
import { system as fr } from './fr';
import { system as de } from './de';
import { system as pt } from './pt';

export const SYSTEM: Record<Lang, SystemText> = { zh, en, fr, de, pt };
