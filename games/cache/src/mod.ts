// The mod that is on, before anything else reads the numbers.
import { modOf } from '../../../shared/mods';
import { KIND, apply } from './mods';

export const mod = modOf(KIND, apply);
