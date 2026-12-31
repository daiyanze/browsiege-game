// The lines to other devices in the network for the lobby, from the app's own Lan.java and Lan.swift. An app that was
// installed before those has none, and its lobby is for one.
import { Capacitor, registerPlugin } from '@capacitor/core';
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
