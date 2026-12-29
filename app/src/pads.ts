// On Android the app itself reads the gamepads, see Pads.java. Its browser hands on some of them at most, and calls nearly
// all of those unknown (an empty `mapping`), which the games then leave out because the buttons could be anywhere.
// Both ways work for any make, and for what is built into handhelds.
// In every document that reads gamepads, so also inside the frame of the popup tide.
interface Seen { index: number; id: string; axes: number[]; buttons: number[] }
interface Store { set(now: Seen[]): void; get(): Gamepad[] }
declare global { var nativePads: Store | undefined }

/** What the app has told. A press that is over before the game looks again is still shown once. */
function store(): Store {
  let pads: Seen[] = [], since = new Map<number, number[]>();
  return {
    set(now) {
      for (const p of now) { const s = since.get(p.index); since.set(p.index, s ? s.map((v, i) => Math.max(v, p.buttons[i])) : p.buttons); }
      pads = now;
    },
    get() {
      const seen = pads.map((p) => ({
        ...p, connected: true, timestamp: performance.now(), mapping: 'standard',
        buttons: (since.get(p.index) ?? p.buttons).map((value) => ({ value, pressed: value > 0.1, touched: value > 0 })),
      }) as unknown as Gamepad);
      since = new Map(pads.map((p) => [p.index, p.buttons]));
      return seen;
    },
  };
}

if (/Android/.test(navigator.userAgent)) {
  const real = navigator.getGamepads?.bind(navigator);
  const known = (p: Gamepad | null): Gamepad | null => p && !p.mapping && p.buttons.length >= 16 && p.axes.length >= 4
    ? { id: p.id, index: p.index, connected: p.connected, timestamp: p.timestamp, mapping: 'standard', axes: p.axes, buttons: p.buttons, vibrationActuator: p.vibrationActuator } as Gamepad : p;
  // The app only speaks to the page itself. A frame in it asks there.
  if (window === top) globalThis.nativePads = store();
  const get = (): (Gamepad | null)[] => {
    const mine = (top as typeof globalThis | null)?.nativePads?.get() ?? [];
    return mine.length || !real ? mine : Array.from(real(), known);
  };
  Object.defineProperty(navigator, 'getGamepads', { value: get, configurable: true, writable: true });
}
export {};
