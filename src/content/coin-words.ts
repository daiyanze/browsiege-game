// What all games say about byte coins, and how a coin looks. English and German keep clear of "Bytecoin", which is a cryptocurrency.
type Lang = 'zh' | 'en' | 'fr' | 'de' | 'pt';
export interface CoinWords {
  name: string;
  /** On the last page of a round. */
  got(n: number): string; have(n: number): string;
  /** Before a round at a cookie table. */
  stake(n: number): string; practice: string; practiceHow: string; poor(n: number): string;
  /** After it. */
  back(n: number): string; over(n: number): string; free: string;
}
const num = (lang: Lang) => { const f = new Intl.NumberFormat({ zh: 'zh-CN', en: 'en-US', fr: 'fr-FR', de: 'de-DE', pt: 'pt-BR' }[lang]); return (n: number) => f.format(n); };
const z = num('zh'), e = num('en'), f = num('fr'), d = num('de'), p = num('pt');
export const COIN_WORDS: Record<Lang, CoinWords> = {
  zh: {
    name: '字节币', got: (n) => `+${z(n)} 字节币`, have: (n) => `现在有 ${z(n)}`,
    stake: (n) => `用 ${z(n)} 字节币换 Cookie`, practice: '练习桌', practiceHow: 'Cookie 白送，不能换回字节币', poor: (n) => `还差 ${z(n)} 字节币，先坐练习桌吧`,
    back: (n) => `${z(n)} 块 Cookie 换回了 ${z(n)} 字节币`, over: (n) => `今天赢到上限了，多出的 ${z(n)} 块只算成绩`, free: '练习桌，不换字节币',
  },
  en: {
    name: 'Bytes', got: (n) => `+${e(n)} bytes`, have: (n) => `You have ${e(n)}`,
    stake: (n) => `Change ${e(n)} bytes into cookies`, practice: 'Practice table', practiceHow: 'Free cookies, which cannot be changed back into bytes', poor: (n) => `${e(n)} bytes short. Try the practice table`,
    back: (n) => `${e(n)} cookies changed back into ${e(n)} bytes`, over: (n) => `Daily limit reached. The other ${e(n)} only count as your result`, free: 'Practice table, no bytes',
  },
  fr: {
    name: 'Octets', got: (n) => `+${f(n)} octets`, have: (n) => `Total : ${f(n)}`,
    stake: (n) => `Changer ${f(n)} octets en cookies`, practice: 'Table d’essai', practiceHow: 'Cookies offerts, sans échange contre des octets', poor: (n) => `Il manque ${f(n)} octets. Essayez la table d’essai`,
    back: (n) => `${f(n)} cookies échangés contre ${f(n)} octets`, over: (n) => `Limite du jour atteinte. Les ${f(n)} autres ne comptent que pour le résultat`, free: 'Table d’essai, sans octets',
  },
  de: {
    name: 'Bytes', got: (n) => `+${d(n)} Bytes`, have: (n) => `Jetzt: ${d(n)}`,
    stake: (n) => `${d(n)} Bytes in Cookies tauschen`, practice: 'Übungstisch', practiceHow: 'Cookies geschenkt, kein Rücktausch in Bytes', poor: (n) => `Es fehlen ${d(n)} Bytes. Der Übungstisch ist frei`,
    back: (n) => `${d(n)} Cookies in ${d(n)} Bytes getauscht`, over: (n) => `Tageslimit erreicht. Die übrigen ${d(n)} zählen nur als Ergebnis`, free: 'Übungstisch, keine Bytes',
  },
  pt: {
    name: 'Bytes', got: (n) => `+${p(n)} bytes`, have: (n) => `Agora: ${p(n)}`,
    stake: (n) => `Trocar ${p(n)} bytes por cookies`, practice: 'Mesa de treino', practiceHow: 'Cookies de graça, sem troca por bytes', poor: (n) => `Faltam ${p(n)} bytes. Tente a mesa de treino`,
    back: (n) => `${p(n)} cookies trocados por ${p(n)} bytes`, over: (n) => `Limite do dia atingido. Os outros ${p(n)} só contam como resultado`, free: 'Mesa de treino, sem bytes',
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
