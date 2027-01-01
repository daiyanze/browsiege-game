// Moves as players write them down: 炮二平五 in Chinese, C2=5 elsewhere.
import type { Position } from '../../../shared/board/game';
import { SIGNS } from './look';
import { A, B, LETTERS, N, fromOf, toOf } from './rules';
const COUNT = '一二三四五六七八九';
/** `m` as it is written in Chinese or, without `zh`, in letters. `p` is the board before it. */
export function noted(p: Position, m: number, zh: boolean): string {
  const from = fromOf(m), to = toOf(m), code = p.at(from), black = code < 0, kind = Math.abs(code), [x, y, tx, ty] = [from % 9, Math.floor(from / 9), to % 9, Math.floor(to / 9)];
  // Everybody counts the lines from their own right hand.
  const line = (c: number) => (black ? c + 1 : 9 - c), n = (v: number) => (zh && !black ? COUNT[v - 1] : String(v)), sign = zh ? SIGNS[+black][kind] : LETTERS[kind];
  const ahead = (black ? ty - y : y - ty), way = ahead === 0 ? 0 : ahead > 0 ? 1 : -1;
  const same: number[] = [];
  for (let r = 0; r < 10; r++) if (p.at(r * 9 + x) === code) same.push(r);
  if (!black) same.sort((a, b) => a - b); else same.sort((a, b) => b - a);
  // Two on one line are told apart by which is further ahead. For guards and elephants the move itself says it.
  let who = `${sign}${n(line(x))}`;
  if (same.length > 1 && kind !== A && kind !== B) { const i = same.indexOf(y), most = same.length; who = zh ? `${most === 2 ? '前后'[i] : most === 3 ? '前中后'[i] : COUNT[i]}${sign}` : `${sign}${i === 0 ? '+' : i === most - 1 ? '-' : i + 1}`; }
  const how = zh ? (way ? (way > 0 ? '进' : '退') : '平') : way ? (way > 0 ? '+' : '-') : '=';
  return `${who}${how}${n(!way || kind === N || kind === A || kind === B ? line(tx) : Math.abs(ahead))}`;
}
