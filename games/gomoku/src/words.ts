// What this game says itself. The rest is in shared/board/words.ts.
import type { BoardWords, Lang } from '../../../shared/board/words';
import { NEED, SIZE } from './data';
import { letter } from './look';

const note = (_: unknown, m: number) => `${letter(m % SIZE)}${SIZE - Math.floor(m / SIZE)}`;
const N = NEED;
/** Whether the plugs show the animal that is played. */
export const SKINS = {
  label: { zh: '棋子', en: 'Pieces', fr: 'Pièces', de: 'Steine', pt: 'Peças' },
  names: { zh: ['显示头像', '不显示头像'], en: ['Faces', 'No faces'], fr: ['Avec visages', 'Sans visages'], de: ['Mit Gesichtern', 'Ohne Gesichter'], pt: ['Com rostos', 'Sem rostos'] },
  usual: { zh: 0, en: 0, fr: 0, de: 0, pt: 0 },
};
export const words: Record<Lang, BoardWords> = {
  zh: {
    title: '连上了', lead: `五子棋：轮流插上插头，先把 ${N} 个连成一线就赢`, sides: ['黑', '白'], note,
    whys: { row: `${N} 个连成一线`, full: '没有地方可下了，和棋', threes: '三三禁手：黑棋不能一步做出两个活三', fours: '四四禁手：黑棋不能一步做出两个四', long: `长连禁手：黑棋不能连成 ${N} 个以上` },
    variant: '规则', variants: { free: '自由', renju: '黑棋禁手' },
    rules: [
      { head: '怎么赢', text: `黑先白后，每次下一个，下了就不能动。横、竖、斜先连成 ${N} 个的赢。` },
      { head: '自由', text: `没有限制，超过 ${N} 个也算赢。先走的一方占便宜。` },
      { head: '黑棋禁手', text: `黑棋必须刚好连成 ${N} 个，不能走三三、四四和长连，这些地方会画叉。能刚好连成 ${N} 个时不算禁手。白棋没有限制。` },
      { head: '活三和四', text: `四：再下一个就连成 ${N} 个。活三：再下一个就成为两头都空的四。同时做出两个威胁，对方就挡不住。` },
    ],
  },
  en: {
    title: 'Connected', lead: `Five in a row: take turns to plug in, and the first to line up ${N} wins`, sides: ['Black', 'White'], note,
    whys: { row: `${N} in a row`, full: 'Draw: there is nowhere left to go', threes: 'Not allowed: Black may not make two open threes at once', fours: 'Not allowed: Black may not make two fours at once', long: `Not allowed: Black may not line up more than ${N}` },
    variant: 'Rules', variants: { free: 'Free', renju: 'Renju' },
    rules: [
      { head: 'How to win', text: `Black goes first. Place one plug at a time; it stays where it is. The first to line up ${N} across, down or diagonally wins.` },
      { head: 'Free', text: `No limits, and more than ${N} also wins. Whoever goes first has the edge.` },
      { head: 'Renju', text: `Black needs exactly ${N} and may not make two open threes, two fours or a longer row. Those spots get a cross. Making exactly ${N} is always allowed. White has no limits.` },
      { head: 'Threes and fours', text: `A four needs one more to make ${N}. An open three needs one more to become a four with both ends free. Make two threats at once and nobody can stop both.` },
    ],
  },
  fr: {
    title: 'Connected', lead: `Cinq à la suite : branchez à tour de rôle, le premier à en aligner ${N} gagne`, sides: ['Noir', 'Blanc'], note,
    whys: { row: `${N} alignés`, full: 'Nulle : plus aucune place', threes: 'Interdit : Noir ne peut pas créer deux trois ouverts d’un coup', fours: 'Interdit : Noir ne peut pas créer deux quatre d’un coup', long: `Interdit : Noir ne peut pas en aligner plus de ${N}` },
    variant: 'Règles', variants: { free: 'Libre', renju: 'Renju' },
    rules: [
      { head: 'Gagner', text: `Noir commence. On pose une fiche à la fois, elle ne bouge plus. Le premier à en aligner ${N}, dans n’importe quel sens, gagne.` },
      { head: 'Libre', text: `Aucune limite, plus de ${N} gagne aussi. Celui qui commence est avantagé.` },
      { head: 'Renju', text: `Noir doit en aligner exactement ${N} et ne peut créer ni deux trois ouverts, ni deux quatre, ni une ligne plus longue. Ces places portent une croix. En faire exactement ${N} est toujours permis. Blanc n’a pas de limite.` },
      { head: 'Trois et quatre', text: `Un quatre : encore une fiche et il y en a ${N}. Un trois ouvert : encore une et c’est un quatre libre des deux côtés. Deux menaces à la fois ne se parent pas.` },
    ],
  },
  de: {
    title: 'Connected', lead: `Fünf in einer Reihe: abwechselnd einstecken, wer zuerst ${N} verbindet, gewinnt`, sides: ['Schwarz', 'Weiß'], note,
    whys: { row: `${N} in einer Reihe`, full: 'Remis: kein Platz mehr frei', threes: 'Verboten: Schwarz darf nicht zwei offene Dreier zugleich bilden', fours: 'Verboten: Schwarz darf nicht zwei Vierer zugleich bilden', long: `Verboten: Schwarz darf nicht mehr als ${N} verbinden` },
    variant: 'Regeln', variants: { free: 'Frei', renju: 'Renju' },
    rules: [
      { head: 'Gewinnen', text: `Schwarz beginnt. Man setzt je einen Stecker, der dann liegen bleibt. Wer zuerst ${N} in einer Reihe hat, egal in welcher Richtung, gewinnt.` },
      { head: 'Frei', text: `Keine Grenzen, auch mehr als ${N} gewinnen. Wer beginnt, ist im Vorteil.` },
      { head: 'Renju', text: `Schwarz braucht genau ${N} und darf weder zwei offene Dreier noch zwei Vierer noch eine längere Reihe bilden. Diese Stellen tragen ein Kreuz. Genau ${N} sind immer erlaubt. Für Weiß gilt keine Grenze.` },
      { head: 'Dreier und Vierer', text: `Vierer: noch einer, dann sind es ${N}. Offener Dreier: noch einer, dann ist es ein Vierer mit zwei freien Enden. Zwei Drohungen zugleich kann niemand abwehren.` },
    ],
  },
  pt: {
    title: 'Connected', lead: `Cinco em linha: cada um encaixa na sua vez, e quem alinhar ${N} primeiro vence`, sides: ['Preto', 'Branco'], note,
    whys: { row: `${N} em linha`, full: 'Empate: não há mais lugar', threes: 'Proibido: o Preto não pode fazer dois três abertos de uma vez', fours: 'Proibido: o Preto não pode fazer dois quatros de uma vez', long: `Proibido: o Preto não pode alinhar mais de ${N}` },
    variant: 'Regras', variants: { free: 'Livre', renju: 'Renju' },
    rules: [
      { head: 'Como vencer', text: `O Preto começa. Coloca-se uma peça por vez, e ela não sai mais. Quem alinhar ${N} primeiro, em qualquer direção, vence.` },
      { head: 'Livre', text: `Sem limites, e mais de ${N} também vence. Quem começa leva vantagem.` },
      { head: 'Renju', text: `O Preto precisa de exatamente ${N} e não pode fazer dois três abertos, dois quatros nem uma linha maior. Esses lugares levam um X. Fazer exatamente ${N} é sempre permitido. O Branco não tem limites.` },
      { head: 'Três e quatro', text: `Um quatro: mais uma e são ${N}. Um três aberto: mais uma e vira um quatro com as duas pontas livres. Duas ameaças de uma vez ninguém segura.` },
    ],
  },
};
