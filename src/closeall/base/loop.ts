// The clock of a game: rules in steps of the same length, pictures as often as the screen wants them.
export class Loop {
  paused = true;
  private owed = 0;
  private before = 0;

  /** `step` is one tick of the rules. `draw` gets how far between two ticks it is, 0 to 1, and the seconds since the last picture. */
  constructor(private hz: number, private step: () => void, private draw: (between: number, dt: number) => void) {}

  start(): void { requestAnimationFrame((t) => this.frame(t)); }
  /** Goes on without catching up on the time that was missed. */
  go(): void { this.paused = false; this.before = 0; }

  private frame(now: number): void {
    requestAnimationFrame((t) => this.frame(t));
    const dt = this.before ? Math.min(0.1, (now - this.before) / 1000) : 0;
    this.before = now;
    if (!this.paused) {
      this.owed += dt * this.hz;
      while (this.owed >= 1 && !this.paused) { this.owed--; this.step(); }
    }
    this.draw(Math.min(1, this.owed), dt);
  }
}
