/** One round as everybody at the table was told to begin it. */
export interface Deal<P = unknown, O = unknown> {
  /** Goes up from round to round, so that nothing of the last one is taken for this one's. */
  round: number; seed: number;
  /** Who gave it out. In games by turns that one also runs the rules to the end. */
  lead: number;
  /** Who plays, in the order in which they sat down, with what each has picked, such as a hero. */
  who: { id: number; name: string; color: string; pick: P; /** The team that they have picked, 0 or 1, in games where one can. */ team?: number }[];
  /** What the one who gave it out has set, such as the difficulty. */
  opts: O;
}
/** What every game says about playing it together, whichever way it is kept in step. */
export interface Together<P, O> {
  /** The fewest and the most people. Empty places are for the computer. */
  seats: [number, number];
  /** Others can send anything. These give back what the rules may take, whatever comes in. */
  pick(raw: any): P;
  opts(raw: any): O;
}
