// What the panel says before a round together, and the short lines during one. Five languages, like every game.
export interface Words {
  title: string; /** The same as `hold`, for a server. */ holdServer: string; go: string; without(n: number, all: number): string; change: string;
  waitFor(who: string): string; first: string; alone: string; rules(who: string): string; full(n: number): string; need(n: number): string;
  is: { ready: string; choosing: string; playing: string; away: string; you: string };
  playing: string; left(who: string): string; /** In a race, where nobody goes on for them. */ out(who: string): string; first1(who: string): string; youFirst: string; last1(who: string): string; youLast: string; leads(who: string): string; youLead: string; hold(who: string): string; gone: string; late(who: string): string; ended(who: string): string; free: string; with_: string; against: string;
}
export const WORDS: Record<'zh' | 'en' | 'fr' | 'de' | 'pt', Words> = {
  zh: {
    title: '一起玩', holdServer: '在等服务器…', go: '开始这一局', without: (n, all) => `不等了，开始（${n}/${all}）`, change: '返回重选',
    waitFor: (w) => `等 ${w} 开始`, first: '你最先到，由你开始', alone: '现在只有你。朋友在大厅里打开同一款游戏，就会坐到这一桌。', rules: (w) => `难度和规则按 ${w} 选的`, full: (n) => `这款最多 ${n} 人，后来的等下一局`, need: (n) => `至少要 ${n} 人`,
    is: { ready: '准备好了', choosing: '正在选', playing: '还在上一局', away: '离开了一会儿', you: '你' },
    playing: '他们正在玩，这一局打完就能一起开始', out: (w) => `${w} 走了`, first1: (w) => `${w} 先完成了`, last1: (w) => `${w} 撑得最久`, youLast: '你撑得最久！', youFirst: '你第一个完成！', left: (w) => `${w} 走了，电脑接手`, leads: (w) => `现在由 ${w} 的设备主持`, youLead: '现在由你的设备主持', hold: (w) => `在等 ${w} 的设备…`, gone: '房间断了，这一局到此为止', late: (w) => `${w} 太久没动，电脑代打了一手`, ended: (w) => `${w} 走了，这一局到此为止`, free: '一起玩用练习 Cookie，不动你的钱包', with_: '大家一队', against: '分两队对打',
  },
  en: {
    title: 'Play together', holdServer: 'Waiting for the server…', go: 'Start the round', without: (n, all) => `Start without the rest (${n}/${all})`, change: 'Back to choose',
    waitFor: (w) => `Waiting for ${w} to start`, first: 'You were here first, so you start', alone: 'Only you so far. Friends who open this game in the hall sit down at this table.', rules: (w) => `Difficulty and rules as ${w} has set them`, full: (n) => `${n} can play at most. The rest join the next round`, need: (n) => `It takes at least ${n}`,
    is: { ready: 'Ready', choosing: 'Choosing', playing: 'Still in the last round', away: 'Away for a moment', you: 'you' },
    playing: 'They are playing. You can join when this round is over', out: (w) => `${w} left`, first1: (w) => `${w} was first`, last1: (w) => `${w} held out the longest`, youLast: 'You held out the longest!', youFirst: 'You were first!', left: (w) => `${w} left. The computer takes over`, leads: (w) => `${w}’s device runs the game now`, youLead: 'Your device runs the game now', hold: (w) => `Waiting for ${w}’s device…`, gone: 'The room is gone, so this round ends here', late: (w) => `${w} took too long, so the computer made a move`, ended: (w) => `${w} left, so this round ends here`, free: 'Together you play with practice cookies. Your purse stays as it is', with_: 'All on one side', against: 'Against each other',
  },
  fr: {
    title: 'Jouer ensemble', holdServer: 'En attente du serveur…', go: 'Lancer la partie', without: (n, all) => `Commencer sans les autres (${n}/${all})`, change: 'Revenir au choix',
    waitFor: (w) => `En attente du départ par ${w}`, first: 'Vous êtes arrivé en premier : à vous de lancer', alone: 'Vous êtes seul pour l’instant. Les amis qui ouvrent ce jeu dans le hall s’assoient à cette table.', rules: (w) => `Difficulté et règles choisies par ${w}`, full: (n) => `${n} joueurs au plus. Les autres attendent la partie suivante`, need: (n) => `Il faut être au moins ${n}`,
    is: { ready: 'Prêt', choosing: 'Choisit', playing: 'Encore dans la partie', away: 'Absent un instant', you: 'vous' },
    playing: 'Une partie est en cours. Vous pourrez jouer à la prochaine', out: (w) => `${w} est parti`, first1: (w) => `${w} a fini en premier`, last1: (w) => `${w} a tenu le plus longtemps`, youLast: 'Vous avez tenu le plus longtemps !', youFirst: 'Vous avez fini en premier !', left: (w) => `${w} est parti. L’ordinateur prend le relais`, leads: (w) => `L’appareil de ${w} gère maintenant la partie`, youLead: 'Votre appareil gère maintenant la partie', hold: (w) => `En attente de l’appareil de ${w}…`, gone: 'Le salon est coupé, la partie s’arrête ici', late: (w) => `${w} a trop tardé, l’ordinateur a joué`, ended: (w) => `${w} est parti, la partie s’arrête ici`, free: 'Ensemble, on joue avec des cookies d’essai. Votre bourse ne change pas', with_: 'Tous ensemble', against: 'Les uns contre les autres',
  },
  de: {
    title: 'Zusammen spielen', holdServer: 'Warten auf den Server …', go: 'Runde starten', without: (n, all) => `Ohne die anderen starten (${n}/${all})`, change: 'Zurück zur Auswahl',
    waitFor: (w) => `Warten, bis ${w} startet`, first: 'Du warst zuerst da, also startest du', alone: 'Bisher nur du. Wer das Spiel in der Halle öffnet, setzt sich an diesen Tisch.', rules: (w) => `Schwierigkeit und Regeln wie von ${w} gewählt`, full: (n) => `Höchstens ${n} Leute. Die anderen warten auf die nächste Runde`, need: (n) => `Es braucht mindestens ${n}`,
    is: { ready: 'Bereit', choosing: 'Wählt noch', playing: 'Noch in der Runde', away: 'Kurz weg', you: 'du' },
    playing: 'Sie spielen gerade. In der nächsten Runde bist du dabei', out: (w) => `${w} ist gegangen`, first1: (w) => `${w} war zuerst fertig`, last1: (w) => `${w} hat am längsten durchgehalten`, youLast: 'Du hast am längsten durchgehalten!', youFirst: 'Du warst zuerst fertig!', left: (w) => `${w} ist weg. Der Computer übernimmt`, leads: (w) => `Jetzt führt das Gerät von ${w} das Spiel`, youLead: 'Jetzt führt dein Gerät das Spiel', hold: (w) => `Warten auf das Gerät von ${w} …`, gone: 'Der Raum ist weg, die Runde endet hier', late: (w) => `${w} brauchte zu lange, der Computer hat gezogen`, ended: (w) => `${w} ist weg, die Runde endet hier`, free: 'Zusammen spielt ihr mit Übungs-Cookies. Dein Geldbeutel bleibt, wie er ist', with_: 'Alle in einem Team', against: 'Gegeneinander',
  },
  pt: {
    title: 'Jogar juntos', holdServer: 'Esperando o servidor…', go: 'Começar a rodada', without: (n, all) => `Começar sem os outros (${n}/${all})`, change: 'Voltar e escolher',
    waitFor: (w) => `Esperando ${w} começar`, first: 'Você chegou primeiro, então você começa', alone: 'Só você por enquanto. Quem abrir este jogo no salão senta nesta mesa.', rules: (w) => `Dificuldade e regras escolhidas por ${w}`, full: (n) => `No máximo ${n} pessoas. Os outros entram na próxima`, need: (n) => `São precisas pelo menos ${n} pessoas`,
    is: { ready: 'Pronto', choosing: 'Escolhendo', playing: 'Ainda na rodada', away: 'Saiu um instante', you: 'você' },
    playing: 'Eles estão jogando. Você entra quando esta rodada acabar', out: (w) => `${w} saiu`, first1: (w) => `${w} terminou primeiro`, last1: (w) => `${w} aguentou mais tempo`, youLast: 'Você aguentou mais tempo!', youFirst: 'Você terminou primeiro!', left: (w) => `${w} saiu. O computador assume`, leads: (w) => `Agora o aparelho de ${w} conduz o jogo`, youLead: 'Agora o seu aparelho conduz o jogo', hold: (w) => `Esperando o aparelho de ${w}…`, gone: 'A sala caiu, a rodada termina aqui', late: (w) => `${w} demorou demais, o computador jogou`, ended: (w) => `${w} saiu, a rodada termina aqui`, free: 'Juntos vocês jogam com cookies de treino. Sua carteira não muda', with_: 'Todos no mesmo time', against: 'Uns contra os outros',
  },
};
export const words = (lang?: string): Words => WORDS[(lang ?? (typeof document === 'undefined' ? 'en' : document.documentElement.lang)).slice(0, 2).toLowerCase() as 'en'] ?? WORDS.en;
