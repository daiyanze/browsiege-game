// On Android the app itself reads the gamepads, see Pads.java. Its browser hands on some of them at most, and calls nearly
// all of those unknown (an empty `mapping`), which the games then leave out because the buttons could be anywhere.
// Both ways work for any make, and for what is built into handhelds.
// In every document that reads gamepads, so also inside the frame of the popup tide.
interface Seen { index: number; id: string; axes: number[]; buttons: number[] }
declare const NativePads: { read(): string } | undefined;

const real = navigator.getGamepads?.bind(navigator);
if (/Android/.test(navigator.userAgent)) {
  const known = (p: Gamepad | null): Gamepad | null => p && !p.mapping && p.buttons.length >= 16 && p.axes.length >= 4
    ? { id: p.id, index: p.index, connected: p.connected, timestamp: p.timestamp, mapping: 'standard', axes: p.axes, buttons: p.buttons, vibrationActuator: p.vibrationActuator } as Gamepad : p;
  let was = '', pads: Gamepad[] = [];
  const own = (): Gamepad[] => {
    const now = typeof NativePads === 'undefined' ? '[]' : NativePads.read();
    if (now !== was) {
      was = now;
      pads = (JSON.parse(now) as Seen[]).map((p) => ({ ...p, connected: true, timestamp: performance.now(), mapping: 'standard', buttons: p.buttons.map((value) => ({ value, pressed: value > 0.1, touched: value > 0 })) }) as unknown as Gamepad);
    }
    return pads;
  };
  const get = (): (Gamepad | null)[] => { const mine = own(); return mine.length || !real ? mine : Array.from(real(), known); };
  Object.defineProperty(navigator, 'getGamepads', { value: get, configurable: true, writable: true });
}
export {};
