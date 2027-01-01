// What of the things from the lobby does something here. See shared/content/kit.ts. One bite is one bite, so nothing helps
// with health, and a magnet would only pull in bytes, which are never to be had for bytes.
import { BoostKind } from '../../../shared/boosts';
import { LIMITS } from '../../../shared/content/kit';
const { speed, damage, cooldown, again } = LIMITS;
export const boosts = new BoostKind({ id: 'escape', stats: { speed, damage, cooldown, again } });
