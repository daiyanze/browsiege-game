// The server behind the program for the computer, as a process of its own, so that it goes on when the window is closed and
// never makes a picture late. desktop/main.js starts it, hears `{ code, people }` from it, and says `stop` when it is enough.
import { GAMES } from 'virtual:online';
import { LanError } from 'syndroo/lan';
import { makeWires } from '../../desktop/wires.js';
import { openHouse } from '../../shared/online/house';
import type { ServerWires, Wire } from '../../shared/online/wires';

declare const process: { parentPort: { postMessage(m: unknown): void; on(what: 'message', fn: (e: { data: unknown }) => void): void }; exit(code: number): never };
const { parentPort } = process, ears = new Set<(e: Wire) => void>();
const wires: ServerWires = { ...makeWires((e: Wire) => { for (const fn of [...ears]) fn(e); }), on(fn) { ears.add(fn); return () => { ears.delete(fn); }; } };
const house = openHouse(wires, GAMES, (now) => parentPort.postMessage(now));
house.then((h) => parentPort.postMessage(h.now), (e) => { parentPort.postMessage({ no: e instanceof LanError ? e.why : 'offline' }); setTimeout(() => process.exit(0), 100); });
parentPort.on('message', ({ data }) => {
  if (data !== 'stop') return;
  // What was said last still goes out.
  void house.then((h) => { h.close(); setTimeout(() => process.exit(0), 200); });
});
