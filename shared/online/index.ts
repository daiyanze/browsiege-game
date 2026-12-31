// Playing together, for every game. See README "多人联机". A game says in its own src/online.ts what it is, as a `LiveGame`, a
// `TurnGame` or a `MoveGame`, and its page has a `Party` where a lobby is around it.
export { Party, type Host } from './party';
export { Table, lineHere, type Line, type Person, type Ear } from './table';
export { Live, type LiveGame } from './live';
export { Turns, PATIENCE, type Did, type TurnGame } from './turns';
export { Moves, type MoveGame, type Moved } from './moves';
export type { Deal, Together } from './deal';
export { words as togetherWords } from './words';
export { FOUR, both, company, from, seen, sit } from './seats';
