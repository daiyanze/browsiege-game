// Everything the lobby says, but for the games' own names and lines, which build.mjs collects.
export const LANGS = { zh: ['zh-CN', '中文'], en: ['en', 'English'], fr: ['fr', 'Français'], de: ['de', 'Deutsch'], pt: ['pt-BR', 'Português'] } as const;
export type Lang = keyof typeof LANGS;

type Key = 'title' | 'all' | 'versus' | 'adventure' | 'table' | 'lang' | 'swap' | 'random' | 'more' | 'close' | 'who' | 'city' | 'cityLine' | 'cityWhere' | 'loading' | 'leave' | 'failed' | 'retry' | 'only' | 'keys' | 'pad';
type Words = Record<Key, string> & { takes(n: number): string };

export const WORDS: Record<Lang, Words> = {
  zh: {
    title: '游戏大厅', all: '全部', versus: '对战', adventure: '闯关', table: '牌和桌面', lang: '语言', swap: '换角色', random: '随便来一款', more: '接着玩', close: '关闭', who: '你想当谁？',
    city: '拆城', cityLine: '把网页拆成一座城，要装 Chrome 插件', cityWhere: '电脑版 Chrome', loading: '正在打开', leave: '回大厅', failed: '没打开。检查一下网络，再试一次。', retry: '再试一次',
    takes: (n) => `选它以后，${n} 款游戏里也换成它`, only: '大厅和“弹窗潮”里有它，别的游戏不变',
    keys: '方向键选游戏，回车开始，C 换角色', pad: '{yes} 开始，{l1} {r1} 换分类，{north} 换角色',
  },
  en: {
    title: 'Game lobby', all: 'All', versus: 'Versus', adventure: 'Adventure', table: 'Cards & pool', lang: 'Language', swap: 'Change', random: 'Surprise me', more: 'Play again:', close: 'Close', who: 'Who do you want to be?',
    city: 'Wreck the city', cityLine: 'A web page as a city. Needs the Chrome extension', cityWhere: 'Chrome on a computer', loading: 'Opening', leave: 'Back to the lobby', failed: 'It did not open. Check the network and try again.', retry: 'Try again',
    takes: (n) => (n === 1 ? 'You will be this one in 1 game' : `You will be this one in ${n} games`), only: 'Here and in Popup Tide. The other games stay as they are',
    keys: 'Arrow keys to choose, Enter to play, C to change', pad: '{yes} play, {l1} {r1} category, {north} change',
  },
  fr: {
    title: 'Salle de jeux', all: 'Tous', versus: 'Duels', adventure: 'Aventure', table: 'Cartes et billard', lang: 'Langue', swap: 'Changer', random: 'Au hasard', more: 'Rejouer :', close: 'Fermer', who: 'Qui voulez-vous être ?',
    city: 'Démolis la ville', cityLine: 'Une page web devient une ville. Avec l’extension Chrome', cityWhere: 'Chrome sur ordinateur', loading: 'Ouverture', leave: 'Retour à la salle', failed: 'Le jeu ne s’est pas ouvert. Vérifiez le réseau et réessayez.', retry: 'Réessayer',
    takes: (n) => (n === 1 ? 'Ce sera vous dans 1 jeu' : `Ce sera vous dans ${n} jeux`), only: 'Ici et dans Marée de pop-ups. Rien ne change ailleurs',
    keys: 'Flèches pour choisir, Entrée pour jouer, C pour changer', pad: '{yes} jouer, {l1} {r1} catégorie, {north} changer',
  },
  de: {
    title: 'Spielhalle', all: 'Alle', versus: 'Duelle', adventure: 'Abenteuer', table: 'Karten und Billard', lang: 'Sprache', swap: 'Wechseln', random: 'Zufall', more: 'Noch mal:', close: 'Schließen', who: 'Wer willst du sein?',
    city: 'Reiß die Stadt ab', cityLine: 'Eine Webseite als Stadt. Braucht die Chrome-Erweiterung', cityWhere: 'Chrome am Computer', loading: 'Wird geöffnet', leave: 'Zurück zur Halle', failed: 'Das Spiel ging nicht auf. Prüf das Netz und versuch es noch mal.', retry: 'Noch mal versuchen',
    takes: (n) => (n === 1 ? 'Das bist du dann in 1 Spiel' : `Das bist du dann in ${n} Spielen`), only: 'Hier und in Pop-up-Flut. Sonst bleibt alles, wie es ist',
    keys: 'Pfeiltasten wählen, Enter spielt, C wechselt das Tier', pad: '{yes} spielen, {l1} {r1} Kategorie, {north} wechseln',
  },
  pt: {
    title: 'Salão de jogos', all: 'Todos', versus: 'Disputa', adventure: 'Aventura', table: 'Cartas e sinuca', lang: 'Idioma', swap: 'Trocar', random: 'Surpresa', more: 'De novo:', close: 'Fechar', who: 'Quem você quer ser?',
    city: 'Derrube a cidade', cityLine: 'Uma página vira cidade. Precisa da extensão do Chrome', cityWhere: 'Chrome no computador', loading: 'Abrindo', leave: 'Voltar ao salão', failed: 'O jogo não abriu. Confira a rede e tente de novo.', retry: 'Tentar de novo',
    takes: (n) => (n === 1 ? 'Vai ser você em 1 jogo' : `Vai ser você em ${n} jogos`), only: 'Aqui e em Maré de pop-ups. Nos outros nada muda',
    keys: 'Setas escolhem, Enter joga, C troca o bicho', pad: '{yes} jogar, {l1} {r1} categoria, {north} trocar',
  },
};
