// How devices see each other's rooms without a code, with the real Multicast DNS of the program for the computer on this
// one device: `bun test/near.mjs`. What the page does with it is in lobby/test.mjs near.
import mdns from 'multicast-dns';
import { Beacon, Nearby } from 'syndroo/lan';
import { ServerRoom } from 'syndroo/server';
import { makeNear } from '../desktop/near.js';
import { addresses } from '../desktop/wires.js';
import { around, parts } from '../shared/online/near.ts';
import { ROOM } from '../shared/online/room.ts';

let failures = 0;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || extra === '' ? '' : `  ${extra}`}`); };
const until = async (f, ms = 5000) => { for (const end = Date.now() + ms; !f() && Date.now() < end; ) await new Promise((r) => setTimeout(r, 30)); return !!f(); };
// Another port than that of the real one, so that nothing of this is seen outside.
const PORT = 47200 + Math.floor(Math.random() * 500), here = addresses()[0] ?? '127.0.0.1', all = [];
let homes = [here];
/** A device, or the computer that also has a server on it. */
const device = (own = () => [here]) => {
  const ears = new Set(), near = makeNear((e) => { for (const f of [...ears]) f(e); }, own, PORT), air = (who) => ({ show: (n, p) => near.show(who, n, p), look: near.look, on(f) { ears.add(f); return () => ears.delete(f); } });
  all.push(near);
  return { page: around(air('page')), server: around(air('server')) };
};

const long = `{"n":"${'蜜獾🦡'.repeat(60)}"}`, cut = parts(long);
check('a long text is cut between its letters', cut.join('') === long && cut.length > 2 && cut.every((p) => Buffer.byteLength(p) <= 240 && !p.includes('\ufffd') && p.isWellFormed()), cut.length);

const a = device(), b = device(() => homes), c = device(), about = { game: 'browsiege', version: ROOM.version }, list = new Nearby(b.page, about), texts = () => JSON.stringify(list.rooms);
// A room on a server is shown the same way, and needs no page.
const room = new ServerRoom({ ...about, seats: 8 }); room.code = 'CDFG';
const beacon = new Beacon(room, a.page, { name: '蜜獾', data: { in: 'pool' } });
check('a room is in the list of the others, with everything about it', await until(() => list.rooms.length === 1) && list.rooms[0].code === room.code && list.rooms[0].name === '蜜獾' && list.rooms[0].data.in === 'pool', texts());
let most = 0, least = 9; list.on('change', (r) => { most = Math.max(most, r.length); least = Math.min(least, r.length); });
for (const game of ['chess', 'hearts', 'slide']) { beacon.data = { in: game }; await until(() => list.rooms[0]?.data.in === game); }
check('what changes is seen at once, and the room is never away or there twice', list.rooms[0]?.data.in === 'slide' && most === 1 && least === 1, `${most} ${least} ${texts()}`);
const late = new Nearby(c.page, about);
check('who comes later sees it too', await until(() => late.rooms[0]?.data.in === 'slide', 1500), JSON.stringify(late.rooms));
const mine = new Nearby(a.page, about); await new Promise((r) => setTimeout(r, 1200));
check('but not oneself', !mine.rooms.length); mine.close();

// The computer whose page has a room may have a server as well.
const house = new ServerRoom({ ...about, seats: 8 }); house.code = 'BCDF';
new Beacon(house, a.server, { name: 'Ann' });
check('a server is there next to the room of the same computer', await until(() => list.rooms.length === 2) && list.rooms[1].name === 'Ann' && list.rooms[1].served, texts());
house.close();
check('and gone when it is stopped', await until(() => list.rooms.length === 1, 2500) && list.rooms[0].code === room.code, texts());

// Something else in the network that speaks the same, as a phone does: the name first, and its text only when asked.
const odd = mdns({ interface: here, bind: '0.0.0.0', port: PORT }), T = '_browsiege._tcp.local', says = [];
odd.on('response', (r) => says.push(...r.answers));
const card = (i) => JSON.stringify({ g: 'browsiege', v: ROOM.version, i, t: 1, c: 'GHJK', n: 'Phone', p: 1, m: 8 });
odd.on('query', (q) => { if (q.questions.some((x) => x.type === 'TXT' && x.name === `phone.${T}`)) odd.respond([{ name: `phone.${T}`, type: 'TXT', ttl: 60, data: parts(card('phone')).map((p, i) => `p${i}=${p}`) }]); });
odd.respond([{ name: T, type: 'PTR', ttl: 60, data: `phone.${T}` }]);
check('a phone that says only its name is asked for the rest', await until(() => list.rooms.some((r) => r.name === 'Phone')), texts());
odd.query(T, 'PTR');
check('who asks gets what a phone needs to read it: name, place and text', await until(() => ['PTR', 'SRV', 'TXT', 'A'].every((k) => says.some((r) => r.type === k))), says.map((r) => r.type).join());
odd.respond([{ name: `bad.${T}`, type: 'TXT', ttl: 60, data: ['p0={', 'x', 'p9=1'] }, { name: `worse.${T}`, type: 'TXT', ttl: 60, data: ['p0=nonsense'] }, { name: T, type: 'PTR', ttl: 60, data: 'x' }]);
odd.respond([{ name: T, type: 'PTR', ttl: 1, data: `phone.${T}` }]);
check('who has vanished is gone after a while, and nonsense never comes', await until(() => !list.rooms.some((r) => r.name === 'Phone'), 6000) && list.rooms.length === 1, texts());

homes = [];
check('without a network it is said why there is nothing', await until(() => list.no === 'offline', 3000), list.no);
homes = [here];
check('and when there is one again, it goes on', await until(() => list.no === '', 3000));
room.close();
check('a room that is over is gone', await until(() => !list.rooms.length && !late.rooms.length, 2500), texts());
list.close(); late.close(); odd.destroy();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
