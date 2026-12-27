// While the game runs, keyboard and mouse belong to the game. Events are swallowed in the
// capture phase on window, so nothing on the page is really clicked, typed into or scrolled.

const SWALLOW = ['click', 'dblclick', 'auxclick', 'contextmenu', 'mousedown', 'mouseup', 'dragstart', 'selectstart', 'keypress'];

export class Input {
  keys = new Set<string>();
  pressed = new Set<string>();
  mouseX = window.innerWidth / 2;
  mouseY = window.innerHeight / 2;
  mouseDown = false;
  /** The left button went down this frame, even if it is already up again. */
  clicked = false;
  wheel = 0;
  private offs: (() => void)[] = [];

  attach(): void {
    const on = <K extends keyof WindowEventMap>(type: K, fn: (e: WindowEventMap[K]) => void, passive = false) => {
      const opts = { capture: true, passive };
      window.addEventListener(type, fn as EventListener, opts);
      this.offs.push(() => window.removeEventListener(type, fn as EventListener, opts));
    };
    const stop = (e: Event) => {
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    on('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || /^F\d+$/.test(e.code)) return;
      this.keys.add(e.code);
      if (!e.repeat) this.pressed.add(e.code === 'Semicolon' && e.key.toLowerCase() === 'm' ? 'KeyM' : e.code); // M on a French keyboard
      stop(e);
    });
    on('keyup', (e) => {
      if (!this.keys.has(e.code)) return;
      this.keys.delete(e.code);
      stop(e);
    });
    const move = (e: MouseEvent) => {
      this.mouseX = e.clientX;
      this.mouseY = e.clientY;
    };
    on('mousemove', move, true);
    on('pointermove', move, true);
    // Pointer events carry the button state. They are stopped but not cancelled, because
    // cancelling pointerdown would also suppress the mouse events we swallow separately.
    on('pointerdown', (e) => {
      if (e.button === 0) this.mouseDown = this.clicked = true;
      move(e);
      e.stopImmediatePropagation();
    });
    on('pointerup', (e) => {
      if (e.button === 0) this.mouseDown = false;
      e.stopImmediatePropagation();
    });
    on('pointercancel', () => {
      this.mouseDown = false;
    }, true);
    on('wheel', (e) => {
      this.wheel += Math.sign(e.deltaY);
      stop(e);
    });
    on('blur', () => {
      this.keys.clear();
      this.mouseDown = false;
    }, true);
    for (const t of SWALLOW) on(t as keyof WindowEventMap, stop);
    const active = document.activeElement as HTMLElement | null;
    if (active && active !== document.body && active.blur) active.blur();
  }

  detach(): void {
    for (const off of this.offs) off();
    this.offs = [];
    this.keys.clear();
    this.pressed.clear();
  }

  down(...codes: string[]): boolean {
    for (const c of codes) if (this.keys.has(c)) return true;
    return false;
  }

  hit(...codes: string[]): boolean {
    for (const c of codes) if (this.pressed.has(c)) return true;
    return false;
  }

  endFrame(): void {
    this.pressed.clear();
    this.clicked = false;
    this.wheel = 0;
  }
}
