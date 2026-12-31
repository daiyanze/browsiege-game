// The sounds of a card table. They are heard when what they belong to is seen.
import { Synth } from '../engine';

/** A sound that is asked for begins at once, but the picture of the same moment takes a phone up to a tenth of a second. So the sound waits until that picture is there. */
export class TableSound<N extends string> extends Synth<N> {
  override play(name: N, loud = 1): void {
    const now = () => super.play(name, loud);
    // No pictures are drawn of a page that nobody looks at.
    if (document.hidden) now(); else requestAnimationFrame(() => requestAnimationFrame(now));
  }
}
