// Pictures drawn on the spot: planks, web pages, smoke, splashes, foam.
const canvas = (w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): HTMLCanvasElement => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!, w, h); return c; };
let seed = 5;
const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;

export const planks = (): HTMLCanvasElement => canvas(64, 64, (g) => { g.fillStyle = '#d8b684'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#b8925f'; for (let x = 0; x < 64; x += 8) g.fillRect(x, 0, 1.5, 64); for (let i = 0; i < 8; i++) g.fillRect(i * 8, (i * 23) % 64, 8, 1.5); });
/** A browser window with something on it. */
export function page(look: number): HTMLCanvasElement {
  return canvas(256, 184, (g, w, h) => {
    const c = ['#2f9e8f', '#f08a24', '#6a4bd8', '#d8467f', '#3f7f4f'][look];
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = c; g.fillRect(0, 0, w, 34);
    g.fillStyle = '#fff'; for (let j = 0; j < 3; j++) { g.beginPath(); g.arc(w - 22 - j * 24, 17, 7, 0, 7); g.fill(); }
    g.fillStyle = '#ffffff66'; g.fillRect(12, 9, 120, 16);
    g.fillStyle = '#cdd5e4';
    if (look === 0) { g.fillRect(16, 48, 92, 116); for (let y = 52; y < 160; y += 19) g.fillRect(124, y, 60 + ((y * 7) % 56), 9); }
    if (look === 1) for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#ffd9ae' : '#cdd5e4'; g.fillRect(16 + (i % 3) * 77, 48 + Math.floor(i / 3) * 64, 68, 54); }
    if (look === 2) { g.beginPath(); g.arc(128, 104, 46, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.moveTo(114, 80); g.lineTo(152, 104); g.lineTo(114, 128); g.fill(); }
    if (look === 3) { for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? '#cdd5e4' : '#f3a9c6'; const k = 24 + ((i * 37) % 80); g.fillRect(24 + i * 31, 164 - k, 20, k); } }
    if (look === 4) { for (let y = 50; y < 166; y += 17) g.fillRect(18, y, y % 3 ? 214 : 150, 8); g.fillStyle = c; g.fillRect(168, 144, 64, 22); }
    g.strokeStyle = '#20283a'; g.lineWidth = 8; g.strokeRect(0, 0, w, h);
  });
}
/** A soft ball of smoke with some lumps. */
export const puff = (rgb: string, solid = 0.85): HTMLCanvasElement => canvas(128, 128, (g) => { for (let i = 0; i < 9; i++) { const a = i * 2.4, d = i ? 20 : 0, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, r = i ? 26 + rnd() * 14 : 46, G = g.createRadialGradient(x, y, 1, x, y, r); G.addColorStop(0, `rgba(${rgb},${solid * (i ? 0.5 : 1)})`); G.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = G; g.fillRect(0, 0, 128, 128); } });
export const flash = (): HTMLCanvasElement => canvas(128, 128, (g) => { const G = g.createRadialGradient(64, 64, 3, 64, 64, 63); G.addColorStop(0, '#fff'); G.addColorStop(0.3, '#ffe9a0'); G.addColorStop(0.62, 'rgba(255,132,26,.65)'); G.addColorStop(1, 'rgba(255,70,20,0)'); g.fillStyle = G; g.fillRect(0, 0, 128, 128); });
/** The column of water where a shell went in. */
export const column = (): HTMLCanvasElement => canvas(128, 256, (g, w, h) => {
  for (let i = 0; i < 170; i++) { const t = rnd(), y = h - 14 - t * (h - 40), s = (1 - t * 0.7) * (0.35 + 0.65 * Math.abs(1 - t * 1.6)) * 38, x = w / 2 + (rnd() - 0.5) * s * 1.6, r = 5 + (1 - t) * 13 * rnd(), G = g.createRadialGradient(x, y, 0, x, y, r); G.addColorStop(0, 'rgba(255,255,255,.75)'); G.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = G; g.fillRect(x - r, y - r, r * 2, r * 2); }
});
/** A patch of foam, for wakes and where something fell in. */
export const foam = (): HTMLCanvasElement => canvas(128, 128, (g) => { for (let i = 0; i < 260; i++) { const a = rnd() * 6.3, d = Math.sqrt(rnd()) * 56, k = 1 - d / 62; g.fillStyle = `rgba(255,255,255,${0.5 * k + 0.12})`; g.beginPath(); g.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 1.5 + rnd() * 5.5 * k, 0, 7); g.fill(); } });
/** The bow wave: two arms that open towards the stern. The bow is at the top. */
export const bow = (): HTMLCanvasElement => canvas(256, 512, (g, w, h) => {
  for (let i = 0; i < 1500; i++) { const t = rnd() ** 0.8, s = rnd() < 0.5 ? -1 : 1, x = w / 2 + s * (14 + t * 96 - rnd() ** 2 * 18), y = 10 + t * (h - 24), a = (1 - t) * 0.8 * rnd() + 0.03; g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.ellipse(x, y, 1.6 + rnd() * 4, 3 + rnd() * 9, s * -0.24, 0, 7); g.fill(); }
});
/** A flight deck from the stern at the bottom to the bow at the top. */
export const runway = (): HTMLCanvasElement => canvas(128, 768, (g, w, h) => {
  g.fillStyle = '#59657c'; g.fillRect(0, 0, w, h); g.fillStyle = '#525e74'; for (let y = 0; y < h; y += 24) g.fillRect(0, y, w, 2);
  g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(6, 6, w - 12, h - 12); g.lineWidth = 5; g.setLineDash([30, 20]); g.beginPath(); g.moveTo(w / 2, 20); g.lineTo(w / 2, h - 20); g.stroke();
  // Wires to land on, and an arrow to take off by: the pointer of a mouse.
  g.fillStyle = '#9aa5b8'; for (let y = h - 90; y > h - 270; y -= 34) g.fillRect(8, y, w - 16, 3);
  g.fillStyle = '#ffd43b'; g.beginPath(); g.moveTo(64, 46); g.lineTo(100, 118); g.lineTo(72, 108); g.lineTo(72, 146); g.lineTo(56, 146); g.lineTo(56, 108); g.lineTo(28, 118); g.fill();
});
