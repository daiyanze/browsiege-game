// Who sits where, for games in which players are numbered team after team.
/**
 * The places of `n` people in two teams of `each`: numbers below `each` are the first team, those from there on the second.
 * Against each other they take turns, else they fill the first team before anybody has to go over.
 */
export function sit(n: number, each: number, versus: boolean): number[] {
  const taken = [0, 0];
  return Array.from({ length: n }, (_, i) => { const want = versus ? i % 2 : 0, team = taken[want] < each ? want : 1 - want; return team * each + taken[team]++; });
}
/** Whether there are people on both sides. Then neither side should have the better computer. */
export const both = (seats: number[], each: number): boolean => seats.some((s) => s < each) && seats.some((s) => s >= each);
