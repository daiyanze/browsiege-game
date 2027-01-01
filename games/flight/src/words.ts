// Everything that is said, in the five languages of the website. Foreign wording has not been read by native speakers.
import type { HeroId } from '../../../shared/content/cast';
import { HERO_WORDS } from '../../../shared/content/words';
export interface Rule { head: string; text: string }
const zh = {
  title: '飞行模式', lead: '掷骰子起飞，绕一圈，先把飞机全部送回信号中心的赢。', name: (h: HeroId) => HERO_WORDS.zh[h][0], hall: '返回列表',
  start: '起飞', resume: '继续上一局', rules: '玩法', close: '知道了', quit: '回到首页', again: '再来一局', menu: '菜单', back: '继续', sound: '声音', fast: '快速', on: '开', off: '关',
  level: '电脑', levels: ['轻松', '普通', '难'], seats: '几方', seat: (n: number) => `${n} 方`, people: '真人', person: (n: number) => (n === 1 ? '我一个' : `${n} 人同屏`), planes: '飞机', plane: (n: number) => `每人 ${n} 架`, take: '起飞点数', takes: ['只有 6', '5 或 6', '双数'],
  you: '你', player: (n: number) => `玩家 ${n}`, go: '飞这架', roll: '掷骰子', rollFor: (who: string) => `${who}，掷骰子`, pick: '选一架飞机', wait: (who: string) => `${who}在掷骰子`, think: (who: string) => `${who}在选`,
  six: '掷到 6，再来一次', stuck: '没有能动的飞机', three: '连着三个 6，这次不算，轮到下一位', out: '准备起飞', jump: '同色，跳 4 格', fly: '走航线！', hit: (who: string) => `${who}被撞回机库`, home: '连上信号了', done: (who: string, n: number) => `${who}第 ${n} 个到齐`,
  won: '你赢了', wins: (who: string) => `${who}赢了`, place: (n: number) => `第 ${n} 名`, stats: (a: number, b: number) => `撞了 ${a} 次，被撞 ${b} 次`,
  keys: '空格 掷骰子，← → 选飞机，回车 起飞，Esc 菜单', pad: '{yes} 掷骰子和确定，{lstick} 选飞机，{menu} 菜单',
  book: [
    { head: '目标', text: '轮流掷骰子，顺时针绕一圈，走进自己颜色的跑道，停到正中间的信号中心。最先把飞机全部送到的赢。' },
    { head: '起飞', text: '掷到起飞点数，才能把一架飞机从机库推上起飞点。掷到 6 可以再掷一次，连着三个 6，第三个不算，轮到下一位。' },
    { head: '同色跳', text: '正好停在自己颜色的格子上，就往前跳到下一个同色格，也就是 4 格。' },
    { head: '航线', text: '停在画着飞机的同色格，就沿虚线直飞过去，省 12 格，落地再跳 4 格。跳 4 格正好落在航线起点，也能飞。' },
    { head: '撞机', text: '停下、跳到或飞到别人飞机的格子，那里的飞机全部回机库。走航线时，还会撞到对面跑道中间那格的飞机。路过不算。' },
    { head: '到站', text: '要正好走到信号中心，点数多了就往回退。自己的飞机可以停在同一格，各走各的。' },
  ] as Rule[],
};
export type Words = typeof zh;
const en: Words = {
  title: 'Airplane Mode', lead: 'Roll to take off, fly around the board, and be the first to get every plane back online.', name: (h) => HERO_WORDS.en[h][0], hall: 'All games',
  start: 'Take off', resume: 'Continue', rules: 'How to play', close: 'Got it', quit: 'Home', again: 'Play again', menu: 'Menu', back: 'Continue', sound: 'Sound', fast: 'Fast', on: 'On', off: 'Off',
  level: 'Computer', levels: ['Easy', 'Normal', 'Hard'], seats: 'Sides', seat: (n) => `${n} sides`, people: 'People', person: (n) => (n === 1 ? 'Just me' : `${n} on this screen`), planes: 'Planes', plane: (n) => `${n} each`, take: 'Take off with', takes: ['Only 6', '5 or 6', 'Even'],
  you: 'You', player: (n) => `Player ${n}`, go: 'Fly this one', roll: 'Roll', rollFor: (w) => `${w}, roll`, pick: 'Choose a plane', wait: (w) => `${w} rolls`, think: (w) => `${w} chooses`,
  six: 'A 6! Roll again', stuck: 'No plane can move', three: 'Three 6s in a row: this one does not count', out: 'Ready for take-off', jump: 'Own colour: 4 further', fly: 'Short cut!', hit: (w) => `${w}: back to the hangar`, home: 'Back online', done: (w, n) => `${w}: all home, place ${n}`,
  won: 'You win', wins: (w) => `${w} wins`, place: (n) => `Place ${n}`, stats: (a, b) => `${a} hits, hit ${b} times`,
  keys: 'Space roll, ← → choose a plane, Enter go, Esc menu', pad: '{yes} roll and confirm, {lstick} choose a plane, {menu} menu',
  book: [
    { head: 'The goal', text: 'Take turns to roll. Fly once around the board clockwise, turn into your own stretch and stop at the signal in the middle. Whoever gets all planes there first wins.' },
    { head: 'Take-off', text: 'Only the take-off numbers bring a plane from the hangar to its pad. A 6 lets you roll again. The third 6 in a row does not count and ends your turn.' },
    { head: 'Own colour', text: 'Stop on a cell of your own colour and you jump to the next one, 4 cells on.' },
    { head: 'Short cut', text: 'Stop on your cell with the plane and you fly along the dashed line, 12 cells on, and then jump 4 more. A jump that ends there takes off too.' },
    { head: 'Hits', text: 'Stop, jump or land where others are and all of them go back to the hangar. The short cut also hits whoever is in the middle cell of the stretch it crosses. Passing by is harmless.' },
    { head: 'Arriving', text: 'You need the exact number to reach the signal, or you go back by what is left. Your own planes can share a cell and move one by one.' },
  ],
};
const fr: Words = {
  title: 'Mode avion', lead: 'Lancez le dé, décollez, faites le tour et ramenez tous vos avions au réseau avant les autres.', name: (h) => HERO_WORDS.fr[h][0], hall: 'Tous les jeux',
  start: 'Décoller', resume: 'Continuer', rules: 'Règles', close: 'Compris', quit: 'Accueil', again: 'Rejouer', menu: 'Menu', back: 'Continuer', sound: 'Son', fast: 'Rapide', on: 'Oui', off: 'Non',
  level: 'Ordinateur', levels: ['Facile', 'Normal', 'Difficile'], seats: 'Camps', seat: (n) => `${n} camps`, people: 'Joueurs', person: (n) => (n === 1 ? 'Moi seul' : `${n} sur cet écran`), planes: 'Avions', plane: (n) => `${n} chacun`, take: 'Décollage avec', takes: ['6 seulement', '5 ou 6', 'Pair'],
  you: 'Vous', player: (n) => `Joueur ${n}`, go: 'Celui-ci', roll: 'Lancer', rollFor: (w) => `${w}, lancez`, pick: 'Choisissez un avion', wait: (w) => `${w} lance`, think: (w) => `${w} choisit`,
  six: 'Un 6 ! Relancez', stuck: 'Aucun avion ne peut bouger', three: 'Trois 6 de suite : celui-ci ne compte pas', out: 'Prêt au décollage', jump: 'Sa couleur : 4 cases de plus', fly: 'Raccourci !', hit: (w) => `${w} : retour au hangar`, home: 'Reconnecté', done: (w, n) => `${w} : tous arrivés, place ${n}`,
  won: 'Vous gagnez', wins: (w) => `${w} gagne`, place: (n) => `Place ${n}`, stats: (a, b) => `${a} touchés, touché ${b} fois`,
  keys: 'Espace lancer, ← → choisir, Entrée partir, Échap menu', pad: '{yes} lancer et valider, {lstick} choisir, {menu} menu',
  book: [
    { head: 'Le but', text: 'Chacun lance à son tour. Faites un tour dans le sens horaire, entrez dans votre piste et arrêtez-vous au signal, au centre. Le premier qui y amène tous ses avions gagne.' },
    { head: 'Décollage', text: 'Seuls les nombres de décollage sortent un avion du hangar. Un 6 permet de relancer. Le troisième 6 de suite ne compte pas et termine le tour.' },
    { head: 'Sa couleur', text: 'Arrêtez-vous sur une case de votre couleur et vous sautez à la suivante, 4 cases plus loin.' },
    { head: 'Raccourci', text: 'Sur votre case à l’avion, vous volez le long des pointillés, 12 cases plus loin, puis encore 4. Un saut qui finit là décolle aussi.' },
    { head: 'Collisions', text: 'Arrêtez-vous, sautez ou atterrissez sur d’autres avions : ils rentrent tous au hangar. Le raccourci touche aussi la case du milieu de la piste qu’il traverse. Passer au-dessus ne fait rien.' },
    { head: 'Arrivée', text: 'Il faut le nombre exact, sinon on recule du surplus. Vos avions peuvent partager une case et avancent un par un.' },
  ],
};
const de: Words = {
  title: 'Flugmodus', lead: 'Würfle, heb ab, flieg einmal herum und bring als Erster alle Flugzeuge zurück ins Netz.', name: (h) => HERO_WORDS.de[h][0], hall: 'Alle Spiele',
  start: 'Abheben', resume: 'Weiterspielen', rules: 'Anleitung', close: 'Alles klar', quit: 'Startseite', again: 'Noch einmal', menu: 'Menü', back: 'Weiter', sound: 'Ton', fast: 'Schnell', on: 'An', off: 'Aus',
  level: 'Computer', levels: ['Leicht', 'Normal', 'Schwer'], seats: 'Seiten', seat: (n) => `${n} Seiten`, people: 'Menschen', person: (n) => (n === 1 ? 'Nur ich' : `${n} am Gerät`), planes: 'Flugzeuge', plane: (n) => `je ${n}`, take: 'Start mit', takes: ['Nur 6', '5 oder 6', 'Gerade'],
  you: 'Du', player: (n) => `Spieler ${n}`, go: 'Dieses hier', roll: 'Würfeln', rollFor: (w) => `${w}, würfeln`, pick: 'Wähl ein Flugzeug', wait: (w) => `${w} würfelt`, think: (w) => `${w} wählt`,
  six: 'Eine 6! Noch einmal', stuck: 'Kein Flugzeug kann ziehen', three: 'Drei 6er nacheinander: Diese zählt nicht', out: 'Startbereit', jump: 'Eigene Farbe: 4 weiter', fly: 'Abkürzung!', hit: (w) => `${w}: zurück in den Hangar`, home: 'Wieder online', done: (w, n) => `${w}: alle da, Platz ${n}`,
  won: 'Du gewinnst', wins: (w) => `${w} gewinnt`, place: (n) => `Platz ${n}`, stats: (a, b) => `${a} Treffer, ${b}-mal getroffen`,
  keys: 'Leertaste würfeln, ← → wählen, Eingabe los, Esc Menü', pad: '{yes} würfeln und bestätigen, {lstick} wählen, {menu} Menü',
  book: [
    { head: 'Das Ziel', text: 'Alle würfeln reihum. Flieg im Uhrzeigersinn einmal herum, bieg in deine Bahn ein und halte am Signal in der Mitte. Wer zuerst alle Flugzeuge dort hat, gewinnt.' },
    { head: 'Start', text: 'Nur die Startzahlen bringen ein Flugzeug aus dem Hangar. Mit einer 6 würfelst du noch einmal. Die dritte 6 nacheinander zählt nicht und beendet den Zug.' },
    { head: 'Eigene Farbe', text: 'Hältst du auf einem Feld deiner Farbe, springst du zum nächsten, 4 Felder weiter.' },
    { head: 'Abkürzung', text: 'Auf deinem Feld mit dem Flugzeug fliegst du die gestrichelte Linie entlang, 12 Felder weiter, und springst dann noch 4. Auch ein Sprung, der dort endet, hebt ab.' },
    { head: 'Treffer', text: 'Hältst, springst oder landest du auf anderen, müssen sie alle in den Hangar. Die Abkürzung trifft auch das mittlere Feld der Bahn, die sie kreuzt. Vorbeifliegen ist harmlos.' },
    { head: 'Ankunft', text: 'Ins Ziel kommst du nur mit der genauen Zahl, sonst geht es um den Rest zurück. Eigene Flugzeuge dürfen auf einem Feld stehen und ziehen einzeln.' },
  ],
};
const pt: Words = {
  title: 'Modo avião', lead: 'Jogue o dado, decole, dê a volta e seja o primeiro a pôr todos os aviões de volta na rede.', name: (h) => HERO_WORDS.pt[h][0], hall: 'Todos os jogos',
  start: 'Decolar', resume: 'Continuar', rules: 'Como jogar', close: 'Entendi', quit: 'Início', again: 'Jogar de novo', menu: 'Menu', back: 'Continuar', sound: 'Som', fast: 'Rápido', on: 'Sim', off: 'Não',
  level: 'Computador', levels: ['Fácil', 'Normal', 'Difícil'], seats: 'Lados', seat: (n) => `${n} lados`, people: 'Pessoas', person: (n) => (n === 1 ? 'Só eu' : `${n} nesta tela`), planes: 'Aviões', plane: (n) => `${n} cada`, take: 'Decola com', takes: ['Só 6', '5 ou 6', 'Par'],
  you: 'Você', player: (n) => `Jogador ${n}`, go: 'Este aqui', roll: 'Jogar dado', rollFor: (w) => `${w}, jogue`, pick: 'Escolha um avião', wait: (w) => `${w} joga o dado`, think: (w) => `${w} escolhe`,
  six: 'Um 6! Jogue de novo', stuck: 'Nenhum avião pode andar', three: 'Três 6 seguidos: este não conta', out: 'Pronto para decolar', jump: 'Sua cor: mais 4 casas', fly: 'Atalho!', hit: (w) => `${w}: de volta ao hangar`, home: 'Conectado', done: (w, n) => `${w}: todos chegaram, lugar ${n}`,
  won: 'Você venceu', wins: (w) => `${w} venceu`, place: (n) => `${n}º lugar`, stats: (a, b) => `acertou ${a}, atingido ${b} vezes`,
  keys: 'Espaço jogar, ← → escolher, Enter ir, Esc menu', pad: '{yes} jogar e confirmar, {lstick} escolher, {menu} menu',
  book: [
    { head: 'O objetivo', text: 'Cada um joga o dado na sua vez. Dê uma volta no sentido horário, entre na sua pista e pare no sinal do centro. Quem levar todos os aviões primeiro vence.' },
    { head: 'Decolagem', text: 'Só os números de decolagem tiram um avião do hangar. Com 6, você joga de novo. O terceiro 6 seguido não conta e encerra a vez.' },
    { head: 'Sua cor', text: 'Pare numa casa da sua cor e pule para a próxima, 4 casas à frente.' },
    { head: 'Atalho', text: 'Na sua casa com o avião, você voa pela linha tracejada, 12 casas à frente, e depois pula mais 4. Um pulo que termina ali também decola.' },
    { head: 'Batidas', text: 'Pare, pule ou pouse onde há outros e todos voltam ao hangar. O atalho também atinge a casa do meio da pista que cruza. Passar por cima não faz nada.' },
    { head: 'Chegada', text: 'É preciso o número exato, ou você volta o que sobrar. Seus aviões podem dividir uma casa e andam um por um.' },
  ],
};
export const WORDS = { zh, en, fr, de, pt };
export type Lang = keyof typeof WORDS;
export const TONGUES: Record<Lang, string> = { zh: '中文', en: 'English', fr: 'Français', de: 'Deutsch', pt: 'Português' };
