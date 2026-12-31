// How devices in one network find each other with nothing but the code of a room: no service, no broadcast. The code is the
// address of the host inside its network, so whoever types it can go straight there. What is said on this line only
// brings the two together. The room itself is a direct connection of the engine.
import { LanError, type Meet } from 'syndroo/lan';

/** Plain lines between devices. A page cannot have those; the program for the computer and the phone app give them to it. */
export interface Wires {
  /** Own addresses in local networks, the likeliest first. Empty without a network. */
  addresses(): Promise<string[]>;
  /** Opens a door at the first of these ports that is free, and says which. Only one at a time. */
  listen(ports: number[]): Promise<number>;
  /** Goes to whichever of these answers first. `mine` is the own address on that way. Fails if nobody does. */
  dial(hosts: string[], port: number): Promise<{ id: number; mine: string }>;
  send(id: number, line: string): void;
  /** 0 is the door. */
  close(id: number): void;
  /** Returns what stops it again. A line that was dialled has no `came`. */
  on(fn: (e: Wire) => void): () => void;
}
export interface Wire { what: 'came' | 'heard' | 'gone'; /** 0 is the door. */ id: number; line?: string }

// ---- the code ----
/** Nothing that looks like something else. 27 of them, four at a time, are a little more than the 2^19 that are needed. */
export const LETTERS = 'BCDFGHJKMNPQRSTVWXZ23456789';
const ALL = LETTERS.length ** 4, PORT = 47130, PORTS = 8;
/** Neighbours in a network should not have codes that look alike. The two are inverse to each other. */
const MIX = 310567, SHIFT = 77777;
const UNMIX = (() => { let [a, b, x, y] = [MIX, ALL, 1, 0]; while (b) { const q = Math.floor(a / b); [a, b] = [b, a - q * b]; [x, y] = [y, x - q * y]; } return ((x % ALL) + ALL) % ALL; })();
const times = (a: number, b: number): number => Number((BigInt(a) * BigInt(b)) % BigInt(ALL));

/** The last half of the address and which of the ports. The first half is the same for everybody in the network. */
export function codeOf(address: string, port: number): string {
  const [, , c, d] = address.split('.').map(Number);
  let n = (times((c * 256 + d) * PORTS + (port - PORT), MIX) + SHIFT) % ALL, code = '';
  for (let i = 0; i < 4; i++) { code = LETTERS[n % LETTERS.length] + code; n = Math.floor(n / LETTERS.length); }
  return code;
}
/** Where that is, as seen from these addresses, or null if no room can have this code. */
export function placeOf(code: string, from: readonly string[]): { hosts: string[]; port: number } | null {
  let n = 0;
  for (const c of code) { const i = LETTERS.indexOf(c); if (i < 0) return null; n = n * LETTERS.length + i; }
  if (code.length !== 4) return null;
  n = times((n - SHIFT + ALL) % ALL, UNMIX);
  const low = Math.floor(n / PORTS);
  if (low > 0xffff) return null;
  return { port: PORT + (n % PORTS), hosts: [...new Set(from.map((a) => `${a.split('.').slice(0, 2).join('.')}.${low >> 8}.${low & 255}`))] };
}

// ---- the way in ----
const MOST = 32;
const read = (line = ''): any => { try { return JSON.parse(line); } catch { return null; } };

/** The system asks people whether an app may use the local network. */
const no = (e: unknown): 'blocked' | null => (/denied/.test(String((e as Error)?.message)) ? 'blocked' : null);

/** For `Room`: the host opens a door on its own device, and the others go to it. */
export function meetWires(wires: Wires): Meet {
  return {
    async open(on, again) {
      const [address] = await wires.addresses().catch(() => []);
      if (!address) throw new LanError('offline');
      const ports = Array.from({ length: PORTS }, (_, i) => PORT + i), was = again ? placeOf(again, [address]) : null;
      // The same code as before if it is still true.
      if (was?.hosts[0] === address) ports.unshift(was.port);
      const port = await wires.listen(ports).catch((e) => { throw new LanError(no(e) ?? 'offline'); }), code = codeOf(address, port), guests = new Set<number>();
      const stop = wires.on(({ what, id, line }) => {
        if (id === 0) { if (what === 'gone') { stop(); on.lost(); } return; }
        if (what === 'gone') { guests.delete(id); return; }
        if (what !== 'heard') return;
        const m = read(line);
        if (guests.has(id)) { if (m?.d) on.heard(id, m.d); return; }
        // Anybody in the network can come to the door. Only who knows the code gets in.
        if (m?.browsiege !== code || guests.size >= MOST) { wires.close(id); return; }
        guests.add(id);
        wires.send(id, JSON.stringify({ browsiege: code }));
      });
      return {
        code,
        tell: (guest, d) => wires.send(guest, JSON.stringify({ d })),
        close() { stop(); wires.close(0); for (const id of guests) wires.close(id); },
      };
    },
    async join(code, on) {
      const mine = await wires.addresses().catch(() => []);
      if (!mine.length) throw new LanError('offline');
      const place = placeOf(code, mine);
      if (!place) throw new LanError('unknown');
      const early: { id: number; e: Wire }[] = [];
      let id = -1, take = (e: Wire): void => { early.push({ id: e.id, e }); };
      const stop = wires.on((e) => take(e));
      try {
        ({ id } = await wires.dial(place.hosts, place.port));
        await new Promise<void>((yes, no) => {
          const late = setTimeout(() => no(new Error('silent')), 4000);
          take = (e) => {
            if (e.id !== id) return;
            clearTimeout(late);
            if (e.what === 'heard' && read(e.line)?.browsiege === code) yes(); else no(new Error('somebody else'));
            // What comes right behind it is for the room.
            take = later;
          };
          for (const { e } of early.splice(0)) take(e);
          wires.send(id, JSON.stringify({ browsiege: code }));
        });
      } catch (e) { stop(); if (id > 0) wires.close(id); throw new LanError(no(e) ?? 'unknown'); }
      function later(e: Wire): void {
        if (e.id !== id) return;
        if (e.what === 'gone') { stop(); on.lost(); } else { const m = read(e.line); if (m?.d) on.heard(m.d); }
      }
      return { tell: (d) => wires.send(id, JSON.stringify({ d })), close() { stop(); wires.close(id); } };
    },
  };
}

/**
 * Browsers hide their own address behind a `.local` name, which only works where the network passes on the question for it.
 * Many do not, a phone's hotspot for one. Here the address is known anyway, so it is said as it is.
 */
export function sayAddress(wires: Wires): void {
  const Hidden = globalThis.RTCPeerConnection;
  if (!Hidden) return;
  let mine = '';
  const look = () => wires.addresses().then(([a = '']) => { mine = a.startsWith('127.') ? '' : a; }, () => {});
  void look();
  setInterval(look, 5000);
  const put = (text: string): string => (mine ? text.replace(/[0-9a-f-]{36}\.local/gi, mine) : text);
  globalThis.RTCPeerConnection = class extends Hidden {
    override get localDescription() { const d = super.localDescription; return d && ({ type: d.type, sdp: put(d.sdp), toJSON() { return { type: this.type, sdp: this.sdp }; } } as RTCSessionDescription); }
    override set onicecandidate(fn: ((this: RTCPeerConnection, e: RTCPeerConnectionIceEvent) => any) | null) {
      super.onicecandidate = fn && ((e) => fn.call(this, e.candidate?.candidate ? ({ candidate: new RTCIceCandidate({ ...e.candidate.toJSON(), candidate: put(e.candidate.candidate) }) } as RTCPeerConnectionIceEvent) : e));
    }
    override get onicecandidate() { return super.onicecandidate; }
  };
}
