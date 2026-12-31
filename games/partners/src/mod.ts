// Before everything else that main.ts brings in: with a mod the numbers are changed before anybody has made something of them.
import { modOf } from '../../../shared/mods';
import { KIND, apply } from './mods';
export const mod = modOf(KIND, apply);
