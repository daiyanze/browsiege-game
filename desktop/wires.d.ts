import type { ServerWires, Wire } from '../shared/online/wires';
export function makeWires(tell: (e: Wire) => void, own?: () => string[]): Omit<ServerWires, 'on'>;
