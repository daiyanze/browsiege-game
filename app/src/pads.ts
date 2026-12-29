// Android's browser knows a handful of gamepads by name. Every other one it puts into the standard order as well, but
// says with an empty `mapping` that it is not sure, and the games leave out a gamepad whose buttons may be anywhere.
// Which would be nearly all of them, and those built into handhelds too. So here they are called what they are.
// In every document that reads gamepads, so also inside the frame of the popup tide.
const real = navigator.getGamepads?.bind(navigator);
if (real && /Android/.test(navigator.userAgent)) {
  const known = (p: Gamepad | null): Gamepad | null => p && !p.mapping && p.buttons.length >= 16 && p.axes.length >= 4
    ? { id: p.id, index: p.index, connected: p.connected, timestamp: p.timestamp, mapping: 'standard', axes: p.axes, buttons: p.buttons, vibrationActuator: p.vibrationActuator } as Gamepad : p;
  Object.defineProperty(navigator, 'getGamepads', { value: () => Array.from(real(), known), configurable: true, writable: true });
}
export {};
