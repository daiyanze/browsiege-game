// The numbers of the game. A mod may change them before anything is made of them, see mods.ts.
export const RULESETS = ['free', 'renju'] as const;
/** free: five or more in a row win. renju: whoever begins needs exactly five and may not make two threes, two fours or six at once. */
export type Ruleset = (typeof RULESETS)[number];
/** Lines on the board each way, and how many in a row win. */
export let SIZE = 15, NEED = 5;
export function tune(m: { size?: number; need?: number }): void { SIZE = m.size ?? SIZE; NEED = m.need ?? NEED; }
export interface Mind {
  /** How many positions it looks at before it has to move, how many moves ahead, and how many places it thinks about in each. */
  nodes: number; depth: number; width: number;
  /** How many fours in a row it follows to look for a sure win. */
  fours: number;
  /** How often it does not see a threat of the other one, and how far its feeling for a good place is off. */
  slip: number; off: number;
}
export const LEVELS: Mind[] = [
  { nodes: 400, depth: 1, width: 6, fours: 0, slip: 0.4, off: 1.5 },
  { nodes: 6000, depth: 4, width: 8, fours: 3, slip: 0.04, off: 0.25 },
  { nodes: 40000, depth: 10, width: 12, fours: 14, slip: 0, off: 0.03 },
];
