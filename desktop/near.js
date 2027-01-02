// Lets others in the network see the rooms of this computer, and sees theirs: `Air` in shared/online/near.ts says what it
// does, Near.java and Near.swift do the same on phones. It speaks Multicast DNS, like every printer, so phones know it by
// themselves. Nothing is sent and nobody listens while nothing is shown and nobody looks.
import mdns from 'multicast-dns';
import { addresses } from './wires.js';

const TYPE = '_browsiege._tcp.local', ALL = '_services._dns-sd._udp.local', PORT = 47130;
/** What is said is true for so many seconds. Somebody who just vanishes is gone after that. */
const TTL = 60, MOST = 100, KEY = /^p(\d)=/;
/** Whoever looks asks after so many milliseconds, and then every 20 seconds: before half of that time is over. */
const ASKS = [0, 1000, 3000], AGAIN = 20000;

/** `tell` hears `{ from, parts }` and `{ no }`. `own` and `port` are only for tests. */
export function makeNear(tell, own = addresses, port = 5353) {
  const host = `browsiege-${Math.random().toString(36).slice(2, 12)}.local`;
  /** What this computer shows, by who wants it: the page, or the server. */
  const shown = new Map();
  /** One for each network that the computer is in, by its address there: a question goes out to one network only. */
  const lines = new Map();
  /** The others: what they show and until when that is true. */
  const seen = new Map();
  let looks = false, timer = null, last = 0, ticks = 0, no = '';

  const fault = (to) => { if (no !== to) { no = to; if (looks) tell({ no }); } };
  const records = (s, address, ttl) => [
    { name: TYPE, type: 'PTR', ttl, data: `${s.name}.${TYPE}` },
    { name: `${s.name}.${TYPE}`, type: 'SRV', ttl, flush: true, data: { port: PORT, target: host, priority: 0, weight: 0 } },
    { name: `${s.name}.${TYPE}`, type: 'TXT', ttl, flush: true, data: s.parts.map((p, i) => Buffer.from(`p${i}=${p}`)) },
    { name: host, type: 'A', ttl: TTL, flush: true, data: address },
  ];
  const say = (s, ttl = TTL) => { for (const [address, line] of lines) line.respond(records(s, address, ttl)); };
  const ask = () => { for (const line of lines.values()) line.query([{ name: TYPE, type: 'PTR' }]); };
  const gone = (from) => { if (seen.delete(from) && looks) tell({ from, parts: null }); };
  /** Wi-Fi does not repeat what is for everybody, so it is said twice. */
  const twice = (f) => { f(); setTimeout(f, 700); };

  function asked({ questions }, address, line) {
    for (const s of shown.values()) {
      const name = `${s.name}.${TYPE}`.toLowerCase();
      if (questions.some((q) => [TYPE, name, host].includes(q.name.toLowerCase()))) line.respond(records(s, address, TTL));
    }
    if (shown.size && questions.some((q) => q.name.toLowerCase() === ALL)) line.respond([{ name: ALL, type: 'PTR', ttl: TTL, data: TYPE }]);
  }
  function told({ answers, additionals }) {
    if (!looks) return;
    const all = [...answers, ...additionals];
    for (const r of all) {
      const end = `.${TYPE}`, name = r.type === 'PTR' && r.name.toLowerCase() === TYPE ? String(r.data) : r.type === 'TXT' ? r.name : '';
      if (!name.toLowerCase().endsWith(end)) continue;
      const from = name.slice(0, -end.length);
      if ([...shown.values()].some((s) => s.name === from)) continue;
      if (!r.ttl) { gone(from); continue; }
      const until = Date.now() + Math.min(r.ttl, 120) * 1000, was = seen.get(from);
      if (r.type === 'PTR') {
        if (was) was.until = until;
        // Some say only who they are. Then one has to ask for the rest.
        else if (!all.some((o) => o.type === 'TXT' && o.name === name)) for (const line of lines.values()) line.query([{ name, type: 'TXT' }]);
        continue;
      }
      const parts = [];
      for (const b of Array.isArray(r.data) ? r.data : [r.data]) { const t = b.toString(), m = KEY.exec(t); if (m) parts[m[1]] = t.slice(3); }
      if (!parts.length || parts.includes(undefined) || (!was && seen.size >= MOST)) continue;
      seen.set(from, { until, parts });
      if (was?.parts.join('') !== parts.join('')) tell({ from, parts });
    }
  }
  /** A line to each network, also to one that is new. They stay until the last word is out. */
  function settle() {
    const on = looks || shown.size > 0, all = on || Date.now() < last ? own() : [];
    for (const [address, line] of lines) if (!all.includes(address)) { lines.delete(address); line.destroy(); }
    for (const address of all) if (!lines.has(address)) {
      const line = mdns({ interface: address, bind: '0.0.0.0', port });
      const end = () => { if (lines.get(address) === line) lines.delete(address); line.destroy(); };
      line.on('error', end); line.on('warning', () => {});
      line.on('query', (q) => asked(q, address, line)); line.on('response', told);
      lines.set(address, line);
      for (const s of shown.values()) line.respond(records(s, address, TTL));
      if (looks) line.query([{ name: TYPE, type: 'PTR' }]);
    }
    fault(on && !all.length ? 'offline' : '');
    if (on || all.length) timer ??= setInterval(tick, 2000); else { clearInterval(timer); timer = null; }
  }
  function tick() {
    settle();
    for (const [from, s] of seen) if (Date.now() > s.until) gone(from);
    if (++ticks % (AGAIN / 2000) === 0) { if (looks) ask(); for (const s of shown.values()) say(s); }
  }
  const near = {
    /** `who` is the page or the server. */
    show(who, name, parts) {
      const was = shown.get(who);
      if (Array.isArray(parts) && typeof name === 'string' && /^[\w-]{1,40}$/.test(name) && parts.length < 10 && parts.every((p) => typeof p === 'string' && Buffer.byteLength(p) <= 250)) shown.set(who, { name, parts }); else shown.delete(who);
      const s = shown.get(who);
      last = Date.now() + 1500;
      settle();
      // The new one comes first, so that the room does not vanish in between.
      if (s) twice(() => { if (shown.get(who) === s) say(s); });
      if (was && was.name !== s?.name) twice(() => say(was, 0));
    },
    look(on) {
      looks = on === true; seen.clear(); no = '';
      settle();
      if (looks) for (const ms of ASKS) setTimeout(() => { if (looks) ask(); }, ms);
    },
  };
  return near;
}
