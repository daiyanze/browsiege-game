// What bytes buy before a round starts. Rules only; the page draws the shelves.
import { GUNS, type GunKind } from './guns';
import type { ItemKind } from './map';
import type { Person, Sim } from './sim';

/** Seconds to get ready before the first door opens, when there is a player. Bots alone need no more than a moment. */
export let PREP = 20;
export const PREP_BOTS = 2;
/** Bytes that fall from popups by kind, and from someone who had turned. Parts of one wait until they make a whole. */
export const DROPS = [0.8, 0.8, 2.5];
export let DROP_TURNED = 4;
/** Seconds they lie there, how far away they start to fly to a player, and how fast. */
export const BYTE = { secs: 16, magnet: 105, speed: 520, most: 90 };

export type Goods = Exclude<GunKind, 'rifle'> | 'freeze' | 'wall' | 'nade';
/** On the shelves in this order. */
export const PRICES: Record<Goods, number> = {
  capsLock: 20, copyPaste: 25, shotgun: 20, smg: 40, endless: 50, massMail: 60, magnifier: 45, cursor: 40, firewall: 70, flooder: 90,
  lagGun: 35, dart: 30, rocket: 50, loadBeam: 45, pinMine: 35, webCrawler: 60, hammer: 80, scrollSaw: 70, shield: 50, wifiRouter: 40,
  freeze: 12, wall: 12, nade: 10,
};
export const SHELVES = Object.keys(PRICES) as Goods[];
export const isItem = (k: string): k is 'freeze' | 'wall' | 'nade' => k === 'freeze' || k === 'wall' || k === 'nade';

/** What somebody would have to pay for this now. What they bought before in its place goes back for its full price. */
export const change = (p: Person, k: Goods): number => PRICES[k] - p.paid[isItem(k) ? 1 : 0];
export const owns = (p: Person, k: ItemKind): boolean => (isItem(k) ? p.item === k : p.gun === k);

export function buy(sim: Sim, p: Person, k: Goods): boolean {
  if (!sim.s.prep || !p.human || !(k in PRICES) || owns(p, k) || change(p, k) > p.bytes) return false;
  p.bytes -= change(p, k);
  if (isItem(k)) { p.item = k; p.paid[1] = PRICES[k]; }
  else { p.gun = k; p.ammo = GUNS[k].mag; p.reload = 0; p.paid[0] = PRICES[k]; }
  sim.events.push({ t: 'buy', id: p.id, x: p.x, y: p.y, what: k });
  return true;
}

/** For a mod, before anything has begun. */
export function tune(t: { prep?: number; dropTurned?: number }): void { PREP = t.prep ?? PREP; DROP_TURNED = t.dropTurned ?? DROP_TURNED; }
