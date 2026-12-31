// Phones as blades: what the computer and the phones agree on, and the page that a phone shows.
import { Motion, SenseError } from '../../../shared/engine';
import { Handset, LanError, meet, meetTabs } from '../../../shared/engine/lan';
import { sound } from './sound';
import { T, fill, name } from './words';

/** Set by build.mjs. */
declare const MEET: string;
// `?meet=tabs` needs no service, for two tabs of one browser. `?meet=https://…` asks another one.
const asked = new URLSearchParams(location.search).get('meet'), where = asked ?? MEET;
export const about = () => ({ game: 'slash', version: 1, meet: where === 'tabs' ? meetTabs() : meet(where), most: 2 });
/** A phone has to be able to open this page too, and tells how it is swung only over https. */
export const CAN = !!where && (!!asked || location.protocol === 'https:');
export const reason = (e: unknown): string => (e instanceof LanError ? T.why[e.why] : e instanceof SenseError ? T.why[e.why === 'unsupported' ? 'nosecure' : e.why] : String(e));
export const link = (code: string): string => `${location.href.split('#')[0]}#${code}`;
/** What the computer lets a phone know. */
export interface Word { /** Which side it plays, or null when it plays alone. */ side?: number | null; hear?: 'cut' | 'perfect' | 'missed' | 'wrong' | 'letter' | 'gift' | 'shield' | 'blocked' }
const HEARD = ['cut', 'perfect', 'missed', 'wrong', 'letter', 'gift', 'shield', 'blocked'] as const;

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
export function phone(code: string): void {
  document.body.classList.add('handset');
  $('handset').hidden = false;
  $('p-title').textContent = T.pTitle;
  document.title = name;
  const say = (text: string) => { $('p-say').textContent = text; }, motion = new Motion(), join = $<HTMLButtonElement>('p-join');
  for (const [id, text] of [['p-join', T.pJoin], ['p-level', T.pLevel], ['p-go', T.pGo]]) $(id).textContent = text;
  say(T.pSay);
  join.onclick = async () => {
    sound.wake();
    join.disabled = true;
    try {
      // First of all, because an iPhone only asks in a press.
      await motion.open();
      say(T.pConnecting);
      const handset = await Handset.join(code, { ...about(), motion });
      handset.buttons($('handset'));
      handset.on('said', (m: Word) => {
        if (m?.hear && HEARD.includes(m.hear)) { sound.play(m.hear); $('handset').dataset.last = m.hear; }
        if (m?.side !== undefined) { $('p-side').hidden = m.side === null; $('p-side').textContent = m.side === null ? '' : fill(T.pSide, T.sides[m.side === 1 ? 1 : 0]); }
      });
      handset.on('link', (up) => say(up ? T.pReady : T.pLost));
      handset.on('ended', () => { for (const id of ['p-level', 'p-go', 'p-side']) $(id).hidden = true; join.hidden = join.disabled = false; motion.shut(); say(T.pEnded); });
      $('p-level').onclick = () => { motion.level(); say(T.pLevelled); };
      join.hidden = true;
      $('p-level').hidden = $('p-go').hidden = false;
      say(T.pReady);
      Object.assign(window, { slash: { motion, handset } });
    } catch (e) { motion.shut(); join.disabled = false; say(reason(e)); }
  };
}
