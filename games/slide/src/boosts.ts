// What of the things from the lobby does something here. See shared/content/kit.ts.
import { BoostKind } from '../../../shared/boosts';
import { LIMITS } from '../../../shared/content/kit';
const { health, speed, damage, cooldown, reach, drop, rare, heal, again, reroll } = LIMITS;
export const boosts = new BoostKind({ id: 'slide', stats: { health, speed, damage, cooldown, reach, drop, rare, heal, again, reroll } });
