// Mods with the others at a table. Whoever leads picks one, each of the others is asked, and everybody who says yes plays with it in a
// frame of their own. The engine's `SharedMods` hands the mod out; here is what it needs of a table, and the line through to the frame.
import type { SharedMods as Shared, ModKind, ModRoom } from '../engine/mods';
import type { Line, Person, Table } from '../online/table';
import { tongue, type Tongue } from './words';

export type ModsAtTable = Shared<ModKind<any>>;
/** What the page of a game has of its `Party`. */
export interface Friends { readonly table: Table; readonly sheet: HTMLElement | null; readonly deal: unknown; back(): boolean; nameOf(id: number): string }

/** A table, as the engine wants its room. Nobody can be sent away from a table. */
export function roomOf(table: Table): ModRoom {
  return {
    get me() { return table.me; }, get lead() { return table.lead; }, get host() { return table.leads; }, get closed() { return table.over; },
    // Whoever looks at something else is not waited for.
    get seats() { return table.people.map((p) => ({ id: p.id, gone: p.away })); },
    on(what, fn) {
      if (what === 'seats') return table.watch(() => fn(undefined));
      if (what !== 'host') return () => {};
      let was = table.lead;
      return table.watch(() => { if (table.lead !== was) fn((was = table.lead)); });
    },
    remove() {},
    answer(_, by) { table.hear('mods', by && ((from, m) => by.heard(from, m))); if (by) table.watch(() => { if (table.over) by.over(); }); },
    call: (_, data, to) => table.say('mods', data, to),
  };
}

// ---- the line of the table, through the page to the game in the frame ----
export interface SeatGiven { me: number; people: Person[] }
/** From the page to the frame. */
export type SeatTold = { do: 'seat' } & ({ k: 'heard'; from: number; d: unknown } | { k: 'people'; people: Person[] });
/** From the frame to the page. The first only reaches the frames of the others, the second says whose voices are heard, see `Line`. */
export type SeatSaid = { do: 'seat'; d: unknown; to?: number | readonly number[]; fast?: boolean } | { do: 'hush'; team: string }

/** In the frame: the line that `lineHere` finds, and what the page's words for it go to. */
export function seatIn(given: SeatGiven, say: (m: SeatSaid) => void): (m: SeatTold) => void {
  let { people } = given, ear: Parameters<Line['listen']>[0] = null;
  window.lobbyTable = { me: given.me, people: () => people, say: (d, to, fast) => say({ do: 'seat', d, to, fast }), listen(e) { ear = e; }, hush: (team) => say({ do: 'hush', team }) };
  return (m) => { if (m.k === 'people') { ({ people } = m); ear?.changed(); } else ear?.heard(m.from, m.d); };
}

// ---- what is said about it ----
export interface FriendWords {
  /** Above the list of the one who picks. */ pick: string;
  /** The question. */ ask(who: string, mod: string): string; warn: string; yes: string; no: string;
  waits(who: string): string; refused(who: string): string; over: string;
}
const WORDS: Record<Tongue, FriendWords> = {
  zh: {
    pick: '选一个，和大家一起玩。每个人都会先被问一声，同意后自动收到。只能用 .json 的 Mod；没有字节币，也不进记分牌。',
    ask: (who, mod) => `${who} 想用“${mod}”一起玩`, warn: '同意后会自动收到，不用自己找文件。Mod 只改游戏里的数值，在隔离的框里运行。没有字节币，也不进记分牌。', yes: '一起玩', no: '不用 Mod',
    waits: (who) => `在等 ${who} 同意用这个 Mod`, refused: (who) => `${who} 不想用这个 Mod`, over: '带 Mod 的游戏结束了',
  },
  en: {
    pick: 'Pick one to play with everybody. Each player is asked first and gets it after saying yes. Only .json mods; no coins, and not on the scoreboard.',
    ask: (who, mod) => `${who} wants to play with “${mod}”`, warn: 'You get it when you say yes, there is no file to look for. It only changes numbers of the game and runs shut in. No coins, and not on the scoreboard.', yes: 'Join in', no: 'Not with this',
    waits: (who) => `Waiting for ${who} to say yes to this mod`, refused: (who) => `${who} does not want this mod`, over: 'The game with the mod is over',
  },
  fr: {
    pick: 'Choisissez un mod pour tous. Chacun doit d’abord accepter, puis le reçoit. Seulement les mods .json ; ni pièces, ni tableau des scores.',
    ask: (who, mod) => `${who} veut jouer avec « ${mod} »`, warn: 'Vous le recevez en acceptant, sans fichier à chercher. Il ne change que des nombres du jeu et tourne isolé. Ni pièces, ni tableau des scores.', yes: 'Jouer avec', no: 'Sans ce mod',
    waits: (who) => `En attente de l’accord de ${who} pour ce mod`, refused: (who) => `${who} ne veut pas de ce mod`, over: 'La partie avec le mod est finie',
  },
  de: {
    pick: 'Such eine Mod für alle aus. Jeder wird erst gefragt und bekommt sie nach dem Ja. Nur .json-Mods; keine Münzen und nicht auf der Anzeigetafel.',
    ask: (who, mod) => `${who} möchte mit „${mod}“ spielen`, warn: 'Nach dem Ja bekommst du sie von selbst. Sie ändert nur Zahlen im Spiel und läuft abgeschottet. Keine Münzen und nicht auf der Anzeigetafel.', yes: 'Mitspielen', no: 'Ohne diese Mod',
    waits: (who) => `Warten auf das Ja von ${who} zu dieser Mod`, refused: (who) => `${who} möchte diese Mod nicht`, over: 'Das Spiel mit der Mod ist vorbei',
  },
  pt: {
    pick: 'Escolha um mod para todos. Cada um precisa aceitar primeiro e depois o recebe. Só mods .json; sem moedas e fora do placar.',
    ask: (who, mod) => `${who} quer jogar com “${mod}”`, warn: 'Ao aceitar, você o recebe sem procurar arquivo. Ele só muda números do jogo e roda isolado. Sem moedas e fora do placar.', yes: 'Jogar junto', no: 'Sem este mod',
    waits: (who) => `Esperando ${who} aceitar este mod`, refused: (who) => `${who} não quer este mod`, over: 'O jogo com o mod acabou',
  },
};
export const friendWords = (): FriendWords => WORDS[tongue()];
