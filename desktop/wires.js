// Plain lines to other devices in the local network, for the page, which cannot have them itself: `Wires` in
// shared/online/wires.ts says what they do. Nothing listens unless a room is open.
import { createServer, connect } from 'node:net';
import { networkInterfaces } from 'node:os';

/** Longer than anything two pages have to say to find each other. */
const LONG = 65536, MOST = 100, PATIENCE = 2500;
export const local = (a) => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a);
/** Networks that are only inside this computer, or lead somewhere else. */
const VIRTUAL = /^(docker|br-|veth|virbr|vmnet|vboxnet|utun|tun|tap|wg|zt|ham|llw|awdl|bridge)|virtual|vethernet|vmware|wsl|hyper-v|tailscale|zerotier|vpn/i;
/** Own addresses, the likeliest to be shared with somebody first. */
export function addresses(all = networkInterfaces()) {
  const list = Object.entries(all).flatMap(([name, a]) => (a ?? []).filter((x) => (x.family === 'IPv4' || x.family === 4) && !x.internal && local(x.address)).map((x) => ({ a: x.address, bad: +VIRTUAL.test(name) })));
  return list.sort((x, y) => x.bad - y.bad).map((x) => x.a);
}

/** `tell` gets everything that happens. `own` is only for tests, which have a single device. */
export function makeWires(tell, own = addresses) {
  const lines = new Map();
  let door = null, count = 0;
  function take(socket, came) {
    const id = ++count;
    let text = '', open = true;
    lines.set(id, socket);
    socket.setEncoding('utf8');
    socket.setNoDelay(true);
    socket.setKeepAlive(true, 10000);
    socket.on('data', (d) => {
      text += d;
      const all = text.split('\n');
      text = all.pop();
      if (text.length > LONG || all.some((l) => l.length > LONG)) return socket.destroy();
      for (const line of all) if (open) tell({ what: 'heard', id, line });
    });
    socket.on('error', () => {});
    socket.on('close', () => { open = false; if (lines.delete(id)) tell({ what: 'gone', id }); });
    if (came) tell({ what: 'came', id });
    return id;
  }
  const wires = {
    addresses: async () => own(),
    async listen(ports) {
      wires.close(0);
      for (const port of ports) {
        const s = createServer((c) => { if (lines.size >= MOST || !(local(c.remoteAddress?.replace('::ffff:', '') ?? '') || own().includes(c.remoteAddress))) c.destroy(); else take(c, true); });
        const free = await new Promise((yes) => { s.once('error', () => yes(false)); s.listen({ port, host: '0.0.0.0', exclusive: true }, () => yes(true)); });
        if (!free) continue;
        door = s;
        s.on('error', () => s.close());
        s.on('close', () => { if (door === s) { door = null; tell({ what: 'gone', id: 0 }); } });
        return port;
      }
      throw new Error('no port is free');
    },
    dial(hosts, port) {
      return new Promise((yes, no) => {
        const tries = hosts.filter((h) => local(h) || own().includes(h)).slice(0, 8).map((host) => connect({ host, port }));
        let left = tries.length, done = false;
        const end = () => { if (done) return; done = true; for (const s of tries) s.destroy(); no(new Error('nobody there')); };
        const late = setTimeout(end, PATIENCE);
        if (!left) return end();
        for (const s of tries) {
          s.once('error', () => { if (--left === 0) { clearTimeout(late); end(); } });
          s.once('connect', () => {
            if (done) return;
            done = true;
            clearTimeout(late);
            for (const o of tries) if (o !== s) o.destroy();
            yes({ id: take(s, false), mine: s.localAddress });
          });
        }
      });
    },
    send(id, line) { if (typeof line === 'string' && line.length <= LONG && !line.includes('\n')) lines.get(id)?.write(line + '\n'); },
    close(id) {
      if (id === 0) { const s = door; door = null; s?.close(); return; }
      const s = lines.get(id);
      lines.delete(id);
      // What was said last still goes out.
      s?.end();
    },
    /** Only for a server, see lobby/src/server.ts. */
    behind: (id) => (lines.get(id)?.writableLength ?? 0) > LONG,
    /** Everything at once, when the page is gone. */
    drop() { wires.close(0); for (const s of lines.values()) s.destroy(); lines.clear(); },
  };
  return wires;
}
