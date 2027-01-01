// Who plays on which side at one table, for the panel before a round. The engine's `Teams` keeps the list; here it gets the
// table for its room, so it is the same with and without a server: whoever sat down first decides.
import { Teams } from '../engine/lan';
import type { Table } from './table';

/** Two teams of `size` at this table, all on one side in the beginning. */
export function sidesAt(table: Table, size: number): Teams {
  return new Teams({
    get me() { return table.me; },
    get lead() { return table.lead; },
    get host() { return table.leads; },
    get closed() { return table.over; },
    get seats() { return table.over ? [] : table.people; },
    on: (_, fn) => table.watch(fn),
    answer: (_, by) => table.hear('teams', by && ((from, d) => by.heard(from, d))),
    call: (_, d, to) => table.say('teams', d, to),
  }, { teams: 2, size, together: true });
}
