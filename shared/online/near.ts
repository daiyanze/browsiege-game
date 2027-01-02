// Rooms that others in the same network see without a code. The engine's `Beacon` and `Nearby` know what is said; here is
// how it gets from one device to another: as a service of Bonjour, which the phones and the computer all know.
import type { Around } from 'syndroo/lan';

/** What the program around the page does for it: desktop/near.js, Near.java and Near.swift. None of them knows what is in it. */
export interface Air {
  /** Puts up a service `_browsiege._tcp` with this name in place of the one before, or takes that down. Each part is an entry `p0`, `p1`, … of its TXT record. */
  show(name: string, parts: string[] | null): void;
  /** Whether to look for those of the others. */
  look(on: boolean): void;
  on(fn: (e: Aired) => void): () => void;
}
/** Somebody shows this, or no longer. Or why nobody can be seen: `blocked` by the settings of the device, `offline`, or '' when that is over. */
export type Aired = { from: string; parts: string[] | null } | { no: No };
export type No = '' | 'blocked' | 'offline';

/** An entry of a TXT record has 255 bytes at most, with its key. None ends within a letter, as they are read as text on the way. */
const PART = 240;
export function parts(text: string): string[] {
  const all = [''], size = new TextEncoder();
  let n = 0;
  for (const c of text) { const b = size.encode(c).length; if (n + b > PART) { all.push(''); n = 0; } all[all.length - 1] += c; n += b; }
  return all;
}

/**
 * Some phones never hear that the text of a service has changed, so what is new goes up under a new name. `Nearby` knows
 * by the room that it is still the same one.
 */
export function around(air: Air): Around {
  const own = Math.random().toString(36).slice(2, 12).padEnd(8, '0');
  const seen = new Map<string, string>(), ears = new Set<{ tell(from: string, text: string | null): void; state?(no: No): void }>();
  let count = 0, no: No = '', stop: (() => void) | null = null;
  const hear = (e: Aired): void => {
    if ('no' in e) { if (no !== e.no) { no = e.no; for (const f of [...ears]) f.state?.(no); } return; }
    if (e.from.startsWith(own)) return;
    const text = e.parts?.join('') ?? null;
    if (text === (seen.get(e.from) ?? null)) return;
    if (text === null) seen.delete(e.from); else seen.set(e.from, text);
    for (const f of [...ears]) f.tell(e.from, text);
  };
  return {
    show(text) { air.show(`${own}-${++count}`, text === null ? null : parts(text)); },
    look(tell, state) {
      const ear = { tell, state };
      for (const [from, text] of seen) tell(from, text);
      if (no) state?.(no);
      ears.add(ear);
      if (!stop) { stop = air.on(hear); air.look(true); }
      return () => { if (!ears.delete(ear) || ears.size) return; stop?.(); stop = null; air.look(false); seen.clear(); no = ''; };
    },
  };
}
