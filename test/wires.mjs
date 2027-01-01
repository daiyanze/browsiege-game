// How devices find each other by the code of a room, with the real lines of the program for the computer on this one device:
// `bun test/wires.mjs`. What the page does with it is in lobby/test.mjs.
import { connect } from 'node:net';
import { addresses, makeWires } from '../desktop/wires.js';
import { LETTERS, codeOf, meetWires, placeOf, serveWires } from '../shared/online/wires.ts';

let failures = 0;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const why = (p) => p.then(() => '', (e) => e.why ?? e.message);

// The code.
const seen = new Set();
let bad = 0;
for (let n = 0; n < 65536; n += 7) for (const port of [47130, 47137]) {
  const a = `192.168.${n >> 8}.${n & 255}`, code = codeOf(a, port), p = placeOf(code, ['192.168.1.9']);
  seen.add(code);
  if (code.length !== 4 || [...code].some((c) => !LETTERS.includes(c)) || p?.hosts[0] !== a || p.port !== port) bad++;
}
check('every address has a code of its own that leads back to it', !bad && seen.size === Math.ceil(65536 / 7) * 2, `${bad} wrong`);
check('it is the same place for everybody in the network', placeOf(codeOf('10.0.3.7', 47131), ['10.0.9.9', '192.168.0.2']).hosts.join() === '10.0.3.7,192.168.3.7');
check('neighbours have codes that differ', [...codeOf('192.168.1.10', 47130)].filter((c, i) => c !== codeOf('192.168.1.11', 47130)[i]).length > 1);
check('what is no code leads nowhere', placeOf('AAAA', ['10.0.0.1']) === null && placeOf('BCD', ['10.0.0.1']) === null);
const card = (address) => [{ family: 'IPv4', internal: false, address }];
check('the real network comes before those inside the computer', addresses({ docker0: card('172.17.0.1'), 'vEthernet (WSL)': card('172.20.1.1'), 'Wi-Fi': card('192.168.1.5'), en7: card('8.8.8.8'), lo: [{ family: 'IPv4', internal: true, address: '127.0.0.1' }] }).join() === '192.168.1.5,172.17.0.1,172.20.1.1');

// Two devices that are one. Both have the same address, so the way is the real one.
const device = () => { const fns = new Set(), w = makeWires((e) => { for (const f of [...fns]) f(e); }, () => ['127.0.0.1']); return { ...w, on(f) { fns.add(f); return () => fns.delete(f); } }; };
const a = device(), b = device(), c = device(), got = [];
let lost = 0, away = 0;
const door = await meetWires(a).open({ heard: (id, d) => { got.push(d); door.tell(id, { back: d }); }, lost: () => lost++ });
check('a room has a code', /^[A-Z2-9]{4}$/.test(door.code), door.code);
const heard = [], way = await meetWires(b).join(door.code, { heard: (d) => heard.push(d), lost: () => away++ });
way.tell({ n: 1 }); way.tell({ n: 2 });
await pause(60);
check('both hear each other, in order', JSON.stringify([got, heard]) === '[[{"n":1},{"n":2}],[{"back":{"n":1}},{"back":{"n":2}}]]', JSON.stringify([got, heard]));
const second = await meetWires(c).open({ heard() {}, lost() {} });
check('a second room on the same address has another code', second.code !== door.code);
const old = got.length, wrong = codeOf('127.0.0.1', 47137);
check('a code nobody has is told so', await why(meetWires(b).join(wrong, { heard() {}, lost() {} })) === 'unknown');
// Somebody else at the door.
const { port } = placeOf(door.code, ['127.0.0.1']), shut = (text) => new Promise((yes) => { const s = connect({ host: '127.0.0.1', port }, () => s.write(text)); s.on('error', () => {}); s.on('close', () => yes(true)); setTimeout(() => yes(false), 1500); });
check('who does not know the code is sent away', await shut('{"browsiege":"BBBB"}\n') && await shut('GET / HTTP/1.1\n\n') && await shut('x'.repeat(200000)) && got.length === old);
door.close();
await pause(60);
check('who is in the way in hears that it is shut', away === 1 && lost === 0);
check('and nobody finds it any more', await why(meetWires(b).join(door.code, { heard() {}, lost() {} })) === 'unknown');
const again = await meetWires(a).open({ heard() {}, lost: () => lost++ }, door.code);
check('the same device gets the same code again', again.code === door.code);
check('without a network there is no room', await why(meetWires({ ...a, addresses: async () => [] }).open({ heard() {}, lost() {} })) === 'offline');
// A server has the same kind of door, but nobody of its own behind it.
const until = async (f) => { for (let i = 0; i < 200 && !f(); i++) await pause(30); return !!f(); };
let homes = ['127.0.0.1'], tell = null, told = 0, ended = 0;
const words = [], s = { ...device() }, sw = makeWires((e) => { for (const f of [...tell]) f(e); }, () => homes);
tell = new Set();
const house = { ...sw, on(f) { tell.add(f); return () => tell.delete(f); } };
const room = { code: '', enter(line) { return { heard(d) { words.push(d); line.send({ back: d, behind: line.behind() }); }, lost() { ended++; } }; } };
const served = await serveWires(house, room, () => told++);
const back = [], in1 = await meetWires(s).join(room.code, { heard: (d) => back.push(d), lost: () => away++ });
in1.tell({ n: 1 });
check('a server says that it is one, and answers', in1.server === true && await until(() => back.length) && JSON.stringify(back) === '[{"back":{"n":1},"behind":false}]' && way.server === false, JSON.stringify(back));
const first = room.code;
homes = ['127.0.0.2'];
check('with another address it has another code', await until(() => room.code !== first) && told === 2 && placeOf(room.code, homes).hosts[0] === '127.0.0.2', `${first} ${room.code} ${told}`);
in1.tell({ n: 2 });
check('who was in stays in', await until(() => back.length === 2) && ended === 0);
in1.close();
check('and is missed when gone', await until(() => ended === 1));
served.close();
check('a server that is shut is not found', await why(meetWires(b).join(room.code, { heard() {}, lost() {} })) === 'unknown');
sw.drop(); s.drop();
for (const d of [a, b, c]) d.drop();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
