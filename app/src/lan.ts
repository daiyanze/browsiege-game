// The lines to other devices in the network for the lobby, from the app's own Lan.java and Lan.swift. An app that was
// installed before those has none, and its lobby is for one.
import { Capacitor, registerPlugin } from '@capacitor/core';
import type { Air, Aired } from '../../shared/online/near';
import type { Wire, Wires } from '../../shared/online/wires';

interface Lan {
  addresses(): Promise<{ list: string[] }>;
  listen(o: { ports: number[] }): Promise<{ port: number }>;
  dial(o: { hosts: string[]; port: number }): Promise<{ id: number; mine: string }>;
  send(o: { id: number; line: string }): Promise<void>;
  close(o: { id: number }): Promise<void>;
  drop(): Promise<void>;
  addListener(what: 'wire', fn: (e: Wire) => void): Promise<{ remove(): Promise<void> }>;
}
export function lanHere(): Wires | undefined {
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('Lan')) return undefined;
  const lan = registerPlugin<Lan>('Lan'), ears = new Set<(e: Wire) => void>();
  void lan.drop();
  void lan.addListener('wire', (e) => { for (const f of [...ears]) f(e); });
  return {
    addresses: async () => (await lan.addresses()).list,
    listen: async (ports) => (await lan.listen({ ports })).port,
    dial: (hosts, port) => lan.dial({ hosts, port }),
    send(id, line) { void lan.send({ id, line }); },
    close(id) { void lan.close({ id }); },
    on(fn) { ears.add(fn); return () => { ears.delete(fn); }; },
  };
}

interface Close {
  show(o: { name: string; parts: string[] | null }): Promise<void>;
  look(o: { on: boolean }): Promise<void>;
  drop(): Promise<void>;
  addListener(what: 'air', fn: (e: Aired) => void): Promise<{ remove(): Promise<void> }>;
}
/** The rooms that others in the network show, from Near.java and Near.swift. An app from before those goes by the code alone. */
export function nearHere(): Air | undefined {
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('Near')) return undefined;
  const near = registerPlugin<Close>('Near'), ears = new Set<(e: Aired) => void>();
  void near.drop();
  void near.addListener('air', (e) => { for (const f of [...ears]) f(e); });
  return {
    show(name, parts) { void near.show({ name, parts }); },
    look(on) { void near.look({ on }); },
    on(fn) { ears.add(fn); return () => { ears.delete(fn); }; },
  };
}
