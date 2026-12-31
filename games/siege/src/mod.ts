// Before everything else that main.ts brings in: with a mod the numbers are changed before anybody has looked at them.
import { modOf } from '../../../shared/mods';
import { SIEGE, apply } from './mods';
import { T } from './words';
export const mod = modOf(SIEGE, (m) => apply(m, T, document.documentElement.lang));
