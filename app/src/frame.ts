// The first script of every game in the app, and of the frame that the tide has in its own. The app only speaks to the page
// around them, so what a game wants of the phone goes there.
import './pads';

Object.defineProperty(navigator, 'vibrate', { value: (ms: number) => { try { return top!.navigator.vibrate?.(ms) ?? false; } catch { return false; } }, configurable: true });
Object.defineProperty(Element.prototype, 'requestFullscreen', { value: undefined, configurable: true });
// An iPhone sends no touches into a frame that listens for them on its window only.
addEventListener('DOMContentLoaded', () => document.body.addEventListener('touchstart', () => {}, { passive: true }));
