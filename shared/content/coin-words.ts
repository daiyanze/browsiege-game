// What all games say about byte coins, and how a coin looks. English and German keep clear of "Bytecoin", which is a cryptocurrency.
type Lang = 'zh' | 'en' | 'fr' | 'de' | 'pt';
export interface CoinWords {
  name: string;
  /** On the last page of a round. */
  got(n: number): string; have(n: number): string;
  /** Before a round at a cookie table. */
  stake(n: number): string; topUp(n: number): string; practice: string; practiceHow: string; poor(n: number): string;
  /** After it. */
  back(n: number): string; swap(n: number): string; over(n: number): string; free: string;
  /** At the exchange. */
  desk: string; rate: string; toCoins: string; toCookies: string; all: string; owned(coins: number, cookies: number): string;
}
/**
 * A number of coins or cookies as all pages write it, the same in every language: 999, 1.23K, 45.6K, 789K, 1.2M, 3B. Three figures
 * are enough, and what is left of them is cut off, so that nobody seems to have more than there is. With `up` it is rounded up
 * instead, for what is still missing.
 */
export function short(n: number, up = false): string {
  const size = Math.abs(n), step = size >= 1e9 ? 1e9 : size >= 1e6 ? 1e6 : size >= 1e3 ? 1e3 : 1;
  if (step === 1) return String(n);
  const whole = Math.floor(size / step), parts = whole >= 100 ? 1 : whole >= 10 ? 10 : 100, v = (up ? Math.ceil : Math.floor)(size / (step / parts)) / parts;
  // 999,999 rounded up is a million.
  if (v >= 1000 && step < 1e9) return short(Math.sign(n) * step * 1000);
  return `${n < 0 ? '-' : ''}${v}${step === 1e9 ? 'B' : step === 1e6 ? 'M' : 'K'}`;
}
export const COIN_WORDS: Record<Lang, CoinWords> = {
  zh: {
    name: '字节币', got: (n) => `+${short(n)} 字节币`, have: (n) => `现在有 ${short(n)}`,
    stake: (n) => `${short(n)} 块 Cookie 上桌`, topUp: (n) => `其中 ${short(n)} 块现在用字节币换`, practice: '练习桌', practiceHow: 'Cookie 白送，不能换回字节币', poor: (n) => `还差 ${short(n, true)} 字节币，先坐练习桌吧`,
    back: (n) => `收回 ${short(n)} 块 Cookie`, swap: (n) => `换成 ${short(n)} 字节币`, over: (n) => `今天赢到上限了，多出的 ${short(n)} 块只算成绩`, free: '练习桌，不换字节币',
    desk: '服务台', rate: '1 块 Cookie = 1 字节币', toCoins: 'Cookie 换字节币', toCookies: '字节币换 Cookie', all: '全部', owned: (a, b) => `${short(a)} 字节币，${short(b)} 块 Cookie`,
  },
  en: {
    name: 'Bytes', got: (n) => `+${short(n)} bytes`, have: (n) => `You have ${short(n)}`,
    stake: (n) => `Sit down with ${short(n)} cookies`, topUp: (n) => `${short(n)} of them changed from bytes now`, practice: 'Practice table', practiceHow: 'Free cookies, which cannot be changed back into bytes', poor: (n) => `${short(n, true)} bytes short. Try the practice table`,
    back: (n) => `You keep ${short(n)} cookies`, swap: (n) => `Change into ${short(n)} bytes`, over: (n) => `Daily limit reached. The other ${short(n)} only count as your result`, free: 'Practice table, no bytes',
    desk: 'Service desk', rate: '1 cookie = 1 byte', toCoins: 'Cookies into bytes', toCookies: 'Bytes into cookies', all: 'All', owned: (a, b) => `${short(a)} bytes, ${short(b)} cookies`,
  },
  fr: {
    name: 'Octets', got: (n) => `+${short(n)} octets`, have: (n) => `Total : ${short(n)}`,
    stake: (n) => `S’asseoir avec ${short(n)} cookies`, topUp: (n) => `Dont ${short(n)} à changer contre des octets`, practice: 'Table d’essai', practiceHow: 'Cookies offerts, sans échange contre des octets', poor: (n) => `Il manque ${short(n, true)} octets. Essayez la table d’essai`,
    back: (n) => `Vous gardez ${short(n)} cookies`, swap: (n) => `Changer en ${short(n)} octets`, over: (n) => `Limite du jour atteinte. Les ${short(n)} autres ne comptent que pour le résultat`, free: 'Table d’essai, sans octets',
    desk: 'Accueil', rate: '1 cookie = 1 octet', toCoins: 'Cookies en octets', toCookies: 'Octets en cookies', all: 'Tout', owned: (a, b) => `${short(a)} octets, ${short(b)} cookies`,
  },
  de: {
    name: 'Bytes', got: (n) => `+${short(n)} Bytes`, have: (n) => `Jetzt: ${short(n)}`,
    stake: (n) => `Mit ${short(n)} Cookies an den Tisch`, topUp: (n) => `Davon jetzt aus Bytes getauscht: ${short(n)}`, practice: 'Übungstisch', practiceHow: 'Cookies geschenkt, kein Rücktausch in Bytes', poor: (n) => `Es fehlen ${short(n, true)} Bytes. Der Übungstisch ist frei`,
    back: (n) => `Du behältst ${short(n)} Cookies`, swap: (n) => `In ${short(n)} Bytes tauschen`, over: (n) => `Tageslimit erreicht. Die übrigen ${short(n)} zählen nur als Ergebnis`, free: 'Übungstisch, keine Bytes',
    desk: 'Serviceschalter', rate: '1 Cookie = 1 Byte', toCoins: 'Cookies in Bytes', toCookies: 'Bytes in Cookies', all: 'Alle', owned: (a, b) => `${short(a)} Bytes, ${short(b)} Cookies`,
  },
  pt: {
    name: 'Bytes', got: (n) => `+${short(n)} bytes`, have: (n) => `Agora: ${short(n)}`,
    stake: (n) => `Sentar com ${short(n)} cookies`, topUp: (n) => `Destes, ${short(n)} trocados agora por bytes`, practice: 'Mesa de treino', practiceHow: 'Cookies de graça, sem troca por bytes', poor: (n) => `Faltam ${short(n, true)} bytes. Tente a mesa de treino`,
    back: (n) => `Você fica com ${short(n)} cookies`, swap: (n) => `Trocar por ${short(n)} bytes`, over: (n) => `Limite do dia atingido. Os outros ${short(n)} só contam como resultado`, free: 'Mesa de treino, sem bytes',
    desk: 'Atendimento', rate: '1 cookie = 1 byte', toCoins: 'Cookies por bytes', toCookies: 'Bytes por cookies', all: 'Tudo', owned: (a, b) => `${short(a)} bytes, ${short(b)} cookies`,
  },
};

/** The coin: round, so that nobody takes it for the square bytes of a round. For pages. */
export const COIN_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="#ffc83d" stroke="#1b1626" stroke-width="2"/><circle cx="12" cy="12" r="7.4" fill="none" stroke="#c98a12" stroke-width="1.6"/><path d="M12 7.2 16.8 12 12 16.8 7.2 12Z" fill="#1b1626"/></svg>';
/** The same on a canvas. `turn` from 0 to 1 is once around. */
export function drawCoin(g: CanvasRenderingContext2D, x: number, y: number, r: number, turn = 0): void {
  g.save();
  g.translate(x, y);
  g.scale(Math.max(0.18, Math.abs(Math.cos(turn * Math.PI * 2))), 1);
  const ring = (at: number, fill: string) => { g.beginPath(); g.arc(0, 0, at, 0, 7); g.fillStyle = fill; g.fill(); };
  ring(r, '#1b1626'); ring(r * 0.83, '#ffc83d'); ring(r * 0.68, '#c98a12'); ring(r * 0.54, '#ffc83d');
  const k = r * 0.4;
  g.beginPath(); g.moveTo(0, -k); g.lineTo(k, 0); g.lineTo(0, k); g.lineTo(-k, 0); g.closePath(); g.fillStyle = '#1b1626'; g.fill();
  g.restore();
}
