// A room of the lobby on a server: a program that plays nobody holds the room and the rounds, and people come in by its code
// as into any other. It touches no page. lobby/src/server.ts runs it behind the program for the computer.
import { Beacon, ServerRoom } from 'syndroo/server';
import type { Around } from 'syndroo/lan';
import type { Together } from './deal';
import { Keeper } from './keeper';
import { ROOM, SERVED } from './room';
import { Walks } from './walks';
import { serveWires, type ServerWires } from './wires';

export interface House { code: string; /** How many are in it. */ people: number; /** Whether one needs the code although one sees it in the list. */ lock: boolean }
/** Fails with a `LanError` where there is no network. `tell` hears of a new code and of whoever comes and goes. With `near` others in the network see it in their list, by the name of whoever has started it. */
export async function openHouse(wires: ServerWires, games: Record<string, Together<any, any>>, tell: (now: House) => void, near?: { around: Around; name: string }): Promise<{ readonly now: House; lock(on: boolean): void; close(): void }> {
  const room = new ServerRoom({ ...ROOM, seats: SERVED });
  const now = (): House => ({ code: room.code, people: room.seats.length, lock });
  let lock = false;
  let door: { close(): void };
  try { door = await serveWires(wires, room, () => tell(now())); } catch (e) { room.close(); throw e; }
  const keeper = new Keeper(room, games), walks = new Walks(room);
  room.on('seats', () => tell(now()));
  const sign = near && new Beacon(room, near.around, { name: near.name || 'Browsiege' });
  return { get now() { return now(); }, lock(on) { lock = on; if (sign) sign.data = { lock }; tell(now()); }, close() { keeper.end(); walks.end(); room.close(); door.close(); } };
}
