// The foes, drawn on the spot. They know nothing of the rules: give them a pose and they stand at 0, 0, facing right.
export const INK = '#141b4d';
/** A thin light edge around everything, so that it stands out from the night. */
const EDGE = '#a9b8ff';
export type FoeKind = 'popup' | 'cookie' | 'timer' | 'video' | 'box' | 'boss';
/** `step` goes round with walking, `wind` is from 0 to 1 while it gets ready, `act` while it strikes. */
export interface FoePose { step: number; walking: boolean; wind: number; act: boolean; hurt: boolean; dead: boolean; turn: number; tint: number; label: string; done: number; flash: boolean }
const TAU = Math.PI * 2;
const BARS = ['#2f6fd8', '#e0457b', '#16937f', '#8a4fd0', '#d8661c'];
type G = CanvasRenderingContext2D;

function legs(g: G, w: number, top: number, p: FoePose, thick = 7): void {
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const [w, color] of [[thick + 5, EDGE], [thick, INK]] as const) for (const side of [-1, 1]) {
    g.lineWidth = w; g.strokeStyle = color;
    const k = p.walking ? Math.sin(p.step + (side > 0 ? Math.PI : 0)) : 0;
    const x = side * w * 0.2 + k * 7;
    const y = -Math.max(0, p.walking ? Math.cos(p.step + (side > 0 ? Math.PI : 0)) * 6 : 0);
    g.beginPath(); g.moveTo(side * w * 0.2, top - 4); g.lineTo(x, y - 3); g.lineTo(x + thick * 1.4, y - 3); g.stroke();
  }
}
/** The dark edge of the path that is there, with the light one around it. Call before filling. */
function edge(g: G, w = 5): void { g.lineWidth = w + 5; g.strokeStyle = EDGE; g.stroke(); g.lineWidth = w; g.strokeStyle = INK; g.stroke(); }
function face(g: G, x: number, y: number, k: number, p: FoePose): void {
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  g.strokeStyle = INK;
  g.fillStyle = INK;
  g.lineWidth = 5;
  g.lineCap = 'round';
  g.beginPath();
  if (p.dead || p.hurt) for (const s of [-13, 13]) { g.moveTo(s - 5, -5); g.lineTo(s + 5, 5); g.moveTo(s + 5, -5); g.lineTo(s - 5, 5); }
  else { g.moveTo(-23, -15); g.lineTo(-6, -8 + p.wind * 3); g.moveTo(23, -15); g.lineTo(6, -8 + p.wind * 3); }
  g.stroke();
  if (!p.dead && !p.hurt) for (const s of [-13, 13]) { g.beginPath(); g.arc(s, 1, 5, 0, TAU); g.fill(); }
  g.beginPath();
  if (p.act || p.wind > 0.2) { g.ellipse(0, 17, 10, 6 + p.wind * 3, 0, 0, TAU); g.fill(); } else if (p.hurt || p.dead) { g.arc(0, 23, 9, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); } else { g.moveTo(-9, 17); g.lineTo(9, 17); g.stroke(); }
  g.restore();
}
function panel(g: G, x: number, y: number, w: number, h: number, bar: string, inside = '#ffffff', top = 26): void {
  g.beginPath(); g.roundRect(x, y, w, h, 9); edge(g); g.fillStyle = inside; g.fill();
  g.save(); g.clip(); g.fillStyle = bar; g.fillRect(x, y, w, top); g.restore();
  g.beginPath(); g.roundRect(x, y, w, h, 9); g.lineWidth = 5; g.strokeStyle = INK; g.stroke();
}
function cross(g: G, x: number, y: number, r: number): void {
  g.lineWidth = 4; g.lineCap = 'round'; g.strokeStyle = '#ffffff';
  g.beginPath(); g.moveTo(x - r, y - r); g.lineTo(x + r, y + r); g.moveTo(x + r, y - r); g.lineTo(x - r, y + r); g.stroke();
}

const DRAW: Record<FoeKind, (g: G, p: FoePose, font: string, mirrored: boolean) => void> = {
  popup(g, p) {
    legs(g, 96, -24, p);
    panel(g, -48, -120, 96, 98, BARS[p.tint % BARS.length], p.wind > 0 ? '#ffe3e6' : '#ffffff');
    cross(g, 34, -107, 5);
    face(g, 0, -64, 0.95, p);
  },
  cookie(g, p) {
    const roll = p.act;
    if (!roll) legs(g, 74, -18, p);
    g.save();
    g.translate(0, roll ? -38 : -50);
    if (roll) g.rotate(p.step * 2.4);
    g.beginPath(); g.arc(0, 0, 37, 0, TAU); edge(g); g.fillStyle = p.wind > 0 ? '#eda03c' : '#d99a4e'; g.fill(); g.lineWidth = 5; g.strokeStyle = INK; g.stroke();
    g.fillStyle = '#7a4520';
    for (const [x, y] of [[-19, -20], [18, -22], [25, 13], [-15, 24], [4, 28]]) { g.beginPath(); g.arc(x, y, 4.5, 0, TAU); g.fill(); }
    face(g, 0, 0, 0.78, p);
    g.restore();
  },
  timer(g, p, font, mirrored) {
    legs(g, 84, -20, p);
    g.fillStyle = INK; g.fillRect(-20, -112, 12, 12); g.fillRect(8, -112, 12, 12);
    g.beginPath(); g.roundRect(-44, -102, 88, 84, 17); edge(g); g.fillStyle = p.flash ? '#ffffff' : '#ff5a6a'; g.fill(); g.lineWidth = 5; g.strokeStyle = INK; g.stroke();
    g.beginPath(); g.roundRect(-34, -92, 68, 28, 5); g.fillStyle = INK; g.fill();
    g.save();
    if (mirrored) g.scale(-1, 1);
    g.fillStyle = '#ffe14d'; g.font = `800 22px ui-monospace,Menlo,Consolas,${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p.label || '00:99', 0, -77);
    g.restore();
    face(g, 0, -44, 0.64, p);
  },
  video(g, p) {
    legs(g, 110, -20, p);
    g.beginPath(); g.roundRect(-56, -114, 112, 96, 11); edge(g); g.fillStyle = '#232a4f'; g.fill(); g.lineWidth = 5; g.strokeStyle = INK; g.stroke();
    g.beginPath(); g.roundRect(-46, -105, 92, 62, 6); g.fillStyle = p.wind > 0 ? '#ffb3c0' : '#9fd8ff'; g.fill();
    face(g, 0, -78, 0.8, p);
    g.fillStyle = '#5a669c'; g.fillRect(-28, -34, 72, 6);
    g.fillStyle = '#ff4d5e'; g.fillRect(-28, -34, 72 * (p.wind || 0.3), 6);
    g.beginPath(); g.moveTo(-46, -38); g.lineTo(-36, -31); g.lineTo(-46, -24); g.closePath(); g.fillStyle = '#ffffff'; g.fill();
    if (p.wind > 0) { g.strokeStyle = '#ff4d5e'; g.lineWidth = 6; for (let i = 0; i < 3; i++) { g.globalAlpha = Math.max(0, Math.min(1, p.wind * 3 - i)); g.beginPath(); g.arc(54, -62, 14 + i * 13, -0.7, 0.7); g.stroke(); } g.globalAlpha = 1; }
  },
  box(g) {
    g.beginPath(); g.roundRect(-46, -84, 92, 84, 8); edge(g); g.fillStyle = '#eef2fa'; g.fill(); g.lineWidth = 5; g.strokeStyle = INK; g.stroke();
    g.setLineDash([9, 7]); g.lineWidth = 3; g.strokeStyle = '#8793b8'; g.strokeRect(-35, -73, 70, 62); g.setLineDash([]);
    g.fillStyle = '#8793b8'; g.beginPath(); g.moveTo(-28, -18); g.lineTo(-10, -44); g.lineTo(4, -26); g.lineTo(13, -36); g.lineTo(28, -18); g.closePath(); g.fill();
    g.beginPath(); g.arc(16, -56, 7, 0, TAU); g.fill();
    g.strokeStyle = INK; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(-6, -84); g.lineTo(2, -62); g.lineTo(-8, -50); g.stroke();
  },
  boss(g, p, font, mirrored) {
    legs(g, 210, -34, p, 15);
    const bad = p.wind > 0 || p.act;
    // Its fists are the two buttons nobody wants to press.
    const lift = p.wind * 46;
    const fist = (x: number, y: number, color: string) => { g.beginPath(); g.roundRect(x - 34, y - 21, 68, 42, 14); edge(g, 6); g.fillStyle = color; g.fill(); g.lineWidth = 6; g.strokeStyle = INK; g.stroke(); };
    fist(-116, -96 - lift, '#9aa6c8');
    panel(g, -104, -256, 208, 226, bad ? '#c4163c' : '#2438a8', p.flash ? '#fff2a8' : '#ffffff', 42);
    cross(g, 80, -235, 8);
    g.save();
    if (mirrored) g.scale(-1, 1);
    g.fillStyle = '#ffffff'; g.font = `800 21px ${font}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(p.label, mirrored ? -64 : -88, -234);
    g.restore();
    // The ring of dots that never ends.
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + p.step * 0.5; g.globalAlpha = 0.25 + (i / 12) * 0.75; g.beginPath(); g.arc(Math.cos(a) * 66, -146 + Math.sin(a) * 56, 7.5, 0, TAU); g.fillStyle = bad ? '#ff4d5e' : '#5b6cf0'; g.fill(); }
    g.globalAlpha = 1;
    face(g, 0, -148, 1.55, p);
    g.beginPath(); g.roundRect(-82, -66, 164, 17, 8); g.fillStyle = '#d5dbea'; g.fill();
    g.beginPath(); g.roundRect(-82, -66, Math.max(16, 164 * p.done), 17, 8); g.fillStyle = '#ff4d5e'; g.fill();
    g.beginPath(); g.roundRect(-82, -66, 164, 17, 8); g.lineWidth = 4; g.strokeStyle = INK; g.stroke();
    fist(116, -96 - lift, bad ? '#ff4d5e' : '#5b6cf0');
  },
};

/** Draws a foe with its feet at x, y. `lean` tips it forward. */
export function drawFoe(g: G, kind: FoeKind, x: number, y: number, facing: number, p: FoePose, font: string, height: number): void {
  g.save();
  g.translate(x, y);
  g.scale(facing, 1);
  if (p.turn) { g.translate(0, -height * 0.45); g.rotate(p.turn); g.translate(0, height * 0.45); }
  const lean = p.act && kind === 'popup' ? 0.42 : p.act && kind === 'boss' ? 0.2 : -p.wind * 0.2;
  if (kind !== 'cookie' && kind !== 'box') g.rotate(lean);
  DRAW[kind](g, p, font, facing < 0);
  g.restore();
}
