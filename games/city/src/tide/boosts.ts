// What of the things from the lobby does something in the popup tide. See shared/content/kit.ts. All that falls here are bytes,
// for sure and not by luck. Weapons fire by themselves all the time, so a shorter wait would be worth far more than elsewhere:
// 2 percent of it won 17 instead of 10 of 100 runs.
import { BoostKind } from '../../../../shared/boosts';
import { LIMITS } from '../../../../shared/content/kit';
const { health, speed, damage, reach, rare, heal, reroll } = LIMITS;
export const boosts = new BoostKind({ id: 'tide', stats: { health, speed, damage, reach, rare, heal, reroll } });
/** The items of the shop in here already add up to these. */
export const ADDS: Record<string, string> = { damage: 'damage', speed: 'speed', magnet: 'reach' };
