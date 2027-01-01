// Who sits where, for games in which players are numbered team after team.
/**
 * The places of `n` people in two teams of `each`: numbers below `each` are the first team, those from there on the second.
 * Against each other they take turns, else they fill the first team before anybody has to go over.
 * With `teams` everybody goes where they have asked to, as long as there is a place.
 */
export function sit(n: number, each: number, versus: boolean, teams?: readonly number[]): number[] {
  const taken = [0, 0];
  return Array.from({ length: n }, (_, i) => { const want = teams ? teams[i] : versus ? i % 2 : 0, team = taken[want] < each ? want : 1 - want; return team * each + taken[team]++; });
}
/** How many places a side needs, so that everybody gets one where they want to be. */
export const room = (n: number, versus: boolean, teams?: readonly number[]): number => (!versus ? n : teams ? Math.max(1, ...[0, 1].map((t) => teams.filter((x) => x === t).length)) : Math.ceil(n / 2));
/** Whether there are people on both sides. Then neither side should have the better computer. */
export const both = (seats: number[], each: number): boolean => seats.some((s) => s < each) && seats.some((s) => s >= each);

/** A list of places, seen from one of them: that one comes first, and the others follow as they sit. */
export const from = <T>(seat: number, list: readonly T[]): T[] => list.map((_, i) => list[(i + seat) % list.length]);
/** What `seat` is called by whoever sits at `me`. */
export const seen = (seat: number, me: number, n: number): number => (seat < 0 ? seat : (seat - me + n) % n);
/** Where people sit at a table for four: opposite each other first. */
export const FOUR = [0, 2, 1, 3];
/** Who sits at a table: what people have picked, and for the rest somebody else. */
export function company<H>(picks: readonly H[], seats: readonly number[], n: number, all: readonly H[], rng: { next(): number }): H[] {
  const rest = all.filter((h) => !picks.includes(h));
  return Array.from({ length: n }, (_, p) => { const i = seats.indexOf(p); return i < 0 ? rest.splice(Math.floor(rng.next() * rest.length), 1)[0] : picks[i]; });
}
