// While the game runs, keyboard and mouse belong to the game. Events are swallowed in the
// capture phase on window, so nothing on the page is really clicked, typed into or scrolled.

const SWALLOW = ['click', 'dblclick', 'auxclick', 'contextmenu', 'mousedown', 'mouseup', 'dragstart', 'selectstart', 'keypress'];

/** The thumb stick: where it was put down and where the thumb is now, in window coordinates. */
export interface Stick {
  id: number;
  baseX: number;
  baseY: number;
  x: number;
  y: number;
}

/** How far the thumb can be from the middle of the stick. Further out, the stick follows it. */
export const STICK_R = 58;
const STICK_DEAD = 7;
const STICK_FULL = 34;
/** A finger that moved further than this did not tap. */
const TAP_SLOP = 24;

export class Input {
  stick: Stick | null = null;
  private tap: { id: number; x: number; y: number } | null = null;
  keys = new Set<string>();
  pressed = new Set<string>();
  mouseX = window.innerWidth / 2;
  mouseY = window.innerHeight / 2;
  mouseDown = false;
  /** The left button went down this frame, even if it is already up again. */
  clicked = false;
  wheel = 0;
  private offs: (() => void)[] = [];

  /**
   * With `touch`, a press either grabs the thumb stick or, if `touch.steers` says no, is a
   * button press that counts when the finger is lifted. `touch.wake` runs inside the gesture,
   * the only place where a phone lets a page start its sound.
   */
  constructor(private touch: { steers(x: number, y: number): boolean; wake(): void } | null = null) {}

  /** Which way the stick is pushed, with a length from 0 to 1. */
  push(): { x: number; y: number } | null {
    const s = this.stick;
    if (!s) return null;
    const dx = s.x - s.baseX;
    const dy = s.y - s.baseY;
    const d = Math.hypot(dx, dy);
    if (d < STICK_DEAD) return null;
    const k = Math.min(1, d / STICK_FULL) / d;
    return { x: dx * k, y: dy * k };
  }

  private touchDown(e: PointerEvent): void {
    if (!this.stick && this.touch!.steers(e.clientX, e.clientY)) {
      this.stick = { id: e.pointerId, baseX: e.clientX, baseY: e.clientY, x: e.clientX, y: e.clientY };
    } else if (!this.tap) {
      this.tap = { id: e.pointerId, x: e.clientX, y: e.clientY };
      this.mouseX = e.clientX;
      this.mouseY = e.clientY;
    }
  }

  private touchMove(e: PointerEvent): void {
    const s = this.stick;
    if (s?.id === e.pointerId) {
      s.x = e.clientX;
      s.y = e.clientY;
      const d = Math.hypot(s.x - s.baseX, s.y - s.baseY);
      if (d > STICK_R) {
        s.baseX = s.x - ((s.x - s.baseX) / d) * STICK_R;
        s.baseY = s.y - ((s.y - s.baseY) / d) * STICK_R;
      }
    } else if (this.tap?.id === e.pointerId && Math.hypot(e.clientX - this.tap.x, e.clientY - this.tap.y) > TAP_SLOP) this.dropTap();
  }

  private touchUp(e: PointerEvent): void {
    this.touch!.wake();
    if (this.stick?.id === e.pointerId) this.stick = null;
    if (this.tap?.id === e.pointerId) {
      this.clicked = true;
      this.tap = null;
    }
  }

  private dropTap(): void {
    this.tap = null;
    this.mouseX = this.mouseY = -1;
  }

  private letGo(): void {
    this.keys.clear();
    this.mouseDown = false;
    this.stick = null;
    if (this.touch) this.dropTap();
  }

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
    if (this.touch) {
      on('pointermove', (e) => this.touchMove(e), true);
      // Keeps the browser from scrolling, pulling to refresh or zooming.
      on('touchmove', (e) => e.preventDefault());
      this.dropTap();
    } else {
      on('mousemove', move, true);
      on('pointermove', move, true);
    }
    // Pointer events carry the button state. They are stopped but not cancelled, because
    // cancelling pointerdown would also suppress the mouse events we swallow separately.
    on('pointerdown', (e) => {
      if (this.touch) this.touchDown(e);
      else {
        if (e.button === 0) this.mouseDown = this.clicked = true;
        move(e);
      }
      e.stopImmediatePropagation();
    });
    on('pointerup', (e) => {
      if (this.touch) this.touchUp(e);
      else if (e.button === 0) this.mouseDown = false;
      e.stopImmediatePropagation();
    });
    on('pointercancel', (e) => {
      this.mouseDown = false;
      if (this.stick?.id === e.pointerId) this.stick = null;
      if (this.tap?.id === e.pointerId) this.dropTap();
    }, true);
    on('wheel', (e) => {
      this.wheel += Math.sign(e.deltaY);
      stop(e);
    });
    on('blur', () => this.letGo(), true);
    for (const t of SWALLOW) on(t as keyof WindowEventMap, stop);
    const active = document.activeElement as HTMLElement | null;
    if (active && active !== document.body && active.blur) active.blur();
  }

  detach(): void {
    for (const off of this.offs) off();
    this.offs = [];
    this.letGo();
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
    // A finger that was lifted points at nothing.
    if (this.touch && this.clicked && !this.tap) this.mouseX = this.mouseY = -1;
    this.clicked = false;
    this.wheel = 0;
  }
}
