// The city's reading of the page: which kind of building an element is, how much it takes and
// how high it stands. Finding the elements is the engine's part, see src/map.ts there.
import { PageBlock, PageMap, PageRules, Role, clamp } from '../../../shared/engine';
import { Block, Kind, truncate } from './types';
import { T } from '../i18n/game';

/** Marks everything the game itself puts into the page. */
export const NAME = 'browsiege';

const KINDS: Record<Role, Kind> = {
  picture: 'building', button: 'facility', field: 'vault', heading: 'landmark', ad: 'ad', link: 'portal', panel: 'card',
};

function hpFor(kind: Kind, w: number, h: number): number {
  const a = w * h;
  switch (kind) {
    case 'building':
      return clamp(30 + a / 350, 40, 420);
    case 'ad':
      return clamp(60 + a / 500, 80, 320);
    case 'facility':
      return 30;
    case 'vault':
      return 70;
    case 'landmark':
      return clamp(30 + a / 300, 40, 160);
    default:
      return 1e9;
  }
}

/** How high the wall under a block would like to be. Tight spots get less, see `raiseWalls`. */
function wantWall(kind: Kind, w: number, h: number): number {
  switch (kind) {
    case 'building':
      // Icons and avatars get thin edges, real pictures become proper buildings.
      return Math.min(w, h) < 100 ? clamp(Math.round(Math.min(w, h) * 0.16), 4, 14) : clamp(Math.round(Math.min(w, h) * 0.3), 14, 32);
    case 'ad':
      return clamp(Math.round(h * 0.3), 12, 28);
    case 'facility':
      return clamp(Math.round(h * 0.36), 6, 18);
    case 'vault':
      return clamp(Math.round(h * 0.3), 6, 14);
    case 'portal': // a link the page draws as a button
      return 10;
    case 'card':
      return 12;
    default:
      return 0;
  }
}

/** The block's own name from the page, or one of ours in the current language. */
export function blockLabel(b: Block): string {
  if (b.label === null) b.label = truncate(ownLabel(b), 22);
  return b.label || spareLabel(b);
}

function spareLabel(b: Block): string {
  switch (b.kind) {
    case 'ad':
      return T.adSlot;
    case 'building':
      return b.el.localName === 'video' ? T.video : b.el.localName === 'iframe' ? T.frame : T.picture;
    case 'facility':
      return T.button;
    case 'vault':
      return T.field;
    default:
      return '';
  }
}

function ownLabel(b: Block): string {
  const el = b.el as HTMLElement;
  let s = '';
  switch (b.kind) {
    case 'ad':
      break;
    case 'building':
      s = el.getAttribute('alt') || el.getAttribute('title') || el.getAttribute('aria-label') || '';
      break;
    case 'facility':
      s = (el.textContent || '').trim() || (el as HTMLInputElement).value || el.getAttribute('aria-label') || el.getAttribute('title') || '';
      break;
    case 'vault':
      s = el.getAttribute('placeholder') || el.getAttribute('aria-label') || el.getAttribute('name') || '';
      break;
    default:
      s = (el.textContent || '').trim() || el.getAttribute('aria-label') || el.getAttribute('title') || '';
  }
  return String(s);
}

const CITY: PageRules<Block> = {
  hp: (role, w, h) => hpFor(KINDS[role], w, h),
  wall: (role, w, h) => wantWall(KINDS[role], w, h),
  dress: (b: PageBlock) => Object.assign(b, { kind: KINDS[b.role], label: null, hitT: -9, robbed: false, guarded: false, target: false }),
};

export class World extends PageMap<Block> {
  constructor() {
    super(CITY, NAME);
  }

  counts(): Record<Kind, number> {
    const c: Record<Kind, number> = { building: 0, facility: 0, vault: 0, landmark: 0, ad: 0, portal: 0, card: 0 };
    for (const b of this.blocks) if (!b.gone) c[b.kind]++;
    return c;
  }
}
