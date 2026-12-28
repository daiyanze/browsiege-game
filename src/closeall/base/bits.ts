// Short-lived things that only please the eye: dust, stars, rings, sparks and words that rise.
const TAU = Math.PI * 2;
export interface Bit { kind: 'dot' | 'ring' | 'star' | 'line' | 'word' | 'card'; x: number; y: number; vx: number; vy: number; g: number; t: number; of: number; r: number; color: string; a: number; word: string; flat: number }

export class Bits {
  private all: Bit[] = [];
  constructor(private ink: string, private font: string, private most = 260) {}
  clear(): void { this.all = []; }
  add(b: Partial<Bit> & Pick<Bit, 'kind' | 'x' | 'y'>): void {
    if (this.all.length >= this.most) return;
    const t = b.t ?? 0.3;
    this.all.push({ vx: 0, vy: 0, g: 0, r: 10, color: '#ffffff', a: 0, word: '', flat: 1, ...b, t, of: t });
  }
  puff(x: number, y: number, n: number, color = '#ffffff', v = 120): void {
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU; this.add({ kind: 'dot', x, y, vx: Math.cos(a) * v * Math.random(), vy: Math.sin(a) * v * 0.4 * Math.random() - 30, t: 0.25 + Math.random() * 0.2, r: 5 + Math.random() * 6, color }); }
  }
  word(g: CanvasRenderingContext2D, word: string, x: number, y: number, size: number, fill: string, align: CanvasTextAlign = 'center'): void {
    g.font = `900 ${size}px ${this.font}`;
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = Math.max(5, size * 0.22);
    g.strokeStyle = this.ink;
    g.strokeText(word, x, y);
    g.fillStyle = fill;
    g.fillText(word, x, y);
  }
  draw(g: CanvasRenderingContext2D, dt: number): void {
    this.all = this.all.filter((b) => (b.t -= dt) > 0);
    for (const b of this.all) {
      const u = b.t / b.of;
      b.vy += b.g * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      g.globalAlpha = Math.min(1, u * 1.8);
      if (b.kind === 'dot') { g.fillStyle = b.color; g.beginPath(); g.arc(b.x, b.y, b.r * u, 0, TAU); g.fill(); }
      else if (b.kind === 'ring') { const r = b.r * (1 - u * u * 0.7); g.beginPath(); g.ellipse(b.x, b.y, r, r * b.flat, 0, 0, TAU); g.lineWidth = 12 * u + 5; g.strokeStyle = this.ink; g.stroke(); g.lineWidth = 11 * u; g.strokeStyle = b.color; g.stroke(); }
      else if (b.kind === 'star') { this.star(g, b.x, b.y, b.r * (1.15 - u * 0.4), b.color, b.a, 7); this.star(g, b.x, b.y, b.r * 0.5, '#ffffff', b.a, 0.1); }
      else if (b.kind === 'line') { g.strokeStyle = b.color; g.lineWidth = b.r * u; g.lineCap = 'round'; g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x - b.vx * 0.05, b.y - b.vy * 0.05); g.stroke(); }
      else if (b.kind === 'card') { g.save(); g.translate(b.x, b.y); g.rotate(b.a + b.t * 9); g.fillStyle = b.color; g.strokeStyle = this.ink; g.lineWidth = 3; g.beginPath(); g.rect(-b.r, -b.r * 0.7, b.r * 2, b.r * 1.4); g.fill(); g.stroke(); g.restore(); }
      else this.word(g, b.word, b.x, b.y, b.r, b.color);
    }
    g.globalAlpha = 1;
  }
  private star(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, turn: number, edge: number): void {
    g.beginPath();
    for (let i = 0; i < 16; i++) { const a = turn + (i / 16) * TAU; const d = i % 2 ? r * 0.5 : r; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
    g.closePath();
    g.lineJoin = 'round'; g.lineWidth = edge; g.strokeStyle = this.ink; g.stroke(); g.fillStyle = color; g.fill();
  }
}
