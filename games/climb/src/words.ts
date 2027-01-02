// Every word of the climb, in the five languages of the website. The page's own `lang` picks one.
import { NAMES, type HeroId } from '../../../shared/content/cast';

export interface Words {
  title: string; intro: string; hero: string; alike: string; hall: string;
  many: string; less: string; more: string; height: string; level: string; easy: string; normal: string; hard: string; mixed: string; time: string; on: string; off: string; start: string;
  /** What the keys do, each after its key. */
  walk: string; space: string; twice: string; climb: string; climbStick: string; drop: string; mute: string; pause: string; thumbs: string; thumbsMore: string;
  resume: string; anew: string; settings: string; again: string; same: string; skip: string;
  /** On the two round buttons of a phone. */
  up: string; jump: string;
  names: Record<HeroId, string>;
  go: string; rank(n: number, of: number): string; hurry(name: string, n: number): string; hurryShort(n: number): string; mine(n: number): string; made(n: number): string;
  floor(n: number): string; bottom: string; top: string; you: string; yours(name: string): string;
  racers(n: number): string; about(secs: number): string; best(t: string): string; none: string; limitOn: string; limitOff: string;
  won: string; placed(n: number): string; late: string; took(t: string): string; record(t: string): string; reached(n: number): string; unfinished(n: number): string;
  popup: string; expand: string;
  /** With {up} for how one climbs just now. The last two come only where there are such things. */
  tips: string[]; upTouch: string; upKey(key: string): string;
  /** What stands on the cards, the buttons and the pictures. Words any website has. */
  cards: string[]; buttons: string[];
}
/** The name outside of Chinese. It stands here only. */
const NAME = 'Back to Top';
/** About how long, in half minutes from a minute on. */
const roughly = (secs: number): [number, boolean] => (secs < 57 ? [Math.round(secs / 5) * 5, false] : [Math.round(secs / 30) / 2, true]);

const zh: Words = {
  title: '回到顶部', intro: '从网页最底下跳上去、爬上去，看谁最先到顶。', alike: '只换样子，能力都一样', hero: '角色', hall: '返回列表',
  many: '参赛人数', less: '少一人', more: '多一人', height: '最高层', level: '电脑难度', easy: '轻松', normal: '普通', hard: '困难', mixed: '混合', time: '时间限制', on: '开', off: '关', start: '开始比赛',
  walk: '走', space: '空格', twice: '跳，能跳两次', climb: '按住往上爬', climbStick: '走，推上去爬', drop: '往下', mute: '静音', pause: '暂停', thumbs: '左手管左右，右手管跳和爬。竖着、横着都能玩。', thumbsMore: '碰到滚动条、链接串或网线，点“爬”就自己往上爬，按“跳”松手',
  resume: '继续', anew: '重新开始', settings: '换一场', again: '再来一局', same: '同一座塔', skip: '看结果', up: '爬', jump: '跳',
  names: NAMES,
  go: '往上爬！', rank: (n, of) => `第 ${n} 名 / ${of}`, hurry: (name, n) => `${name}到顶了！还剩 ${n} 秒`, hurryShort: (n) => `还剩 ${n} 秒`, mine: (n) => `你到顶了！其他人还剩 ${n} 秒`, made: (n) => `你到顶了，第 ${n} 名`,
  floor: (n) => `${n} 层`, bottom: '起点', top: '顶部', you: '你', yours: (name) => `${name}（你）`,
  racers: (n) => `${n} 人`, about: (secs) => { const [n, min] = roughly(secs); return `第一名大约 ${n} ${min ? '分钟' : '秒'}到顶`; }, best: (t) => `你的最快：${t}`, none: '还没到过顶', limitOn: '第一个人到顶后，其他人还剩 10 秒', limitOff: '一直比到所有人到顶',
  won: '第一个到顶！', placed: (n) => `第 ${n} 名`, late: '时间到，没赶上', took: (t) => `用时 ${t}`, record: (t) => `用时 ${t}，新的最快纪录`, reached: (n) => `爬到 ${n} 层`, unfinished: (n) => `未完成 · ${n} 层`,
  popup: '限时优惠！', expand: '展开',
  tips: ['跳两次才够得着高处的平台', '碰到滚动条、链接串或网线，{up}往上爬', '踩到别人头上能弹得更高', '灰色的格子站一秒就会碎', '每 5 层有一整层实地，掉不过去', '红色的“展开”能把你弹得很高', '红色条纹亮起，马上有弹窗掉下来'], upTouch: '点“爬”', upKey: (key) => `按住 ${key} `,
  cards: ['相关文章', '热门图片', '评论', '导航栏', '搜索', '收藏夹', '最近更新', '常见问题', '通知', '联系我们', '天气', '购物车'],
  buttons: ['查看更多', '订阅', '登录', '下载', '分享', '下一页', '同意', '提交', '回复', '播放'],
};

const en: Words = {
  title: NAME, intro: 'Jump and climb from the bottom of a web page. First one to the top wins.', alike: 'Only the looks differ', hero: 'Character', hall: 'All games',
  many: 'Racers', less: 'One fewer', more: 'One more', height: 'Floors', level: 'Computer level', easy: 'Easy', normal: 'Normal', hard: 'Hard', mixed: 'Mixed', time: 'Time limit', on: 'On', off: 'Off', start: 'Start race',
  walk: 'move', space: 'Space', twice: 'jump, twice in the air', climb: 'hold to climb', climbStick: 'move, push up to climb', drop: 'drop down', mute: 'mute', pause: 'Pause', thumbs: 'Left thumb to move, right thumb to jump and climb. Works upright and sideways.', thumbsMore: 'At a scroll bar, a chain or a cable, tap “Climb” to go up by yourself. “Jump” lets go.',
  resume: 'Resume', anew: 'Restart', settings: 'Other race', again: 'Race again', same: 'Same tower', skip: 'See results', up: 'Climb', jump: 'Jump',
  names: {
    badger: 'Honey badger', croc: 'Crocodile', fox: 'Fox', kangaroo: 'Kangaroo', raccoon: 'Raccoon', goat: 'Goat', puffer: 'Puffer fish', penguin: 'Penguin', octopus: 'Octopus', bat: 'Bat', flamingo: 'Flamingo', armadillo: 'Armadillo',
    beaver: 'Beaver', opossum: 'Opossum', capybara: 'Capybara', hamster: 'Hamster', sloth: 'Sloth', rooster: 'Rooster', elephant: 'Elephant', chameleon: 'Chameleon', crab: 'Crab', shark: 'Shark', squirrel: 'Squirrel', gorilla: 'Gorilla',
    panda: 'Panda', rabbit: 'Rabbit', turtle: 'Turtle', frog: 'Frog', owl: 'Owl', peacock: 'Peacock', otter: 'Otter', lemur: 'Lemur', duck: 'Rubber duck', llama: 'Alpaca', pig: 'Piggy', lion: 'Lion',
  },
  go: 'Climb!', rank: (n, of) => `Place ${n} / ${of}`, hurry: (name, n) => `${name} is up! ${n} s left`, hurryShort: (n) => `${n} s left`, mine: (n) => `You are up! ${n} s left for the others`, made: (n) => `You are up, in place ${n}`,
  floor: (n) => `Floor ${n}`, bottom: 'Start', top: 'Top', you: 'You', yours: (name) => `${name} (you)`,
  racers: (n) => `${n}`, about: (secs) => { const [n, min] = roughly(secs); return `The winner takes about ${n} ${min ? 'min' : 's'}`; }, best: (t) => `Your best: ${t}`, none: 'No finish yet', limitOn: '10 s left for the rest once someone is up', limitOff: 'Goes on until everyone is up',
  won: 'First to the top!', placed: (n) => `Place ${n}`, late: 'Out of time', took: (t) => `Your time: ${t}`, record: (t) => `${t}, your new best time`, reached: (n) => `You reached floor ${n}`, unfinished: (n) => `Floor ${n}`,
  popup: 'Sale ends now!', expand: 'More',
  tips: ['Jump twice to reach the high ones', 'At a scroll bar, a chain or a cable, {up} to climb', 'Land on a head to bounce higher', 'Grey boxes break after a second', 'Every fifth floor is solid ground', 'The red “More” throws you far up', 'Red stripes: a popup is about to fall'], upTouch: 'tap “Climb”', upKey: (key) => `hold ${key}`,
  cards: ['Related', 'Photos', 'Comments', 'Menu', 'Search', 'Bookmarks', 'Updates', 'Help', 'Alerts', 'Contact', 'Weather', 'Cart'],
  buttons: ['More', 'Follow', 'Log in', 'Save', 'Share', 'Next', 'Accept', 'Send', 'Reply', 'Play'],
};

const fr: Words = {
  title: NAME, intro: 'Sautez et grimpez depuis le bas d’une page web. Le premier en haut gagne.', alike: 'Seule l’apparence change', hero: 'Personnage', hall: 'Tous les jeux',
  many: 'Participants', less: 'Un de moins', more: 'Un de plus', height: 'Étages', level: 'Adversaires', easy: 'Facile', normal: 'Normal', hard: 'Difficile', mixed: 'Mixte', time: 'Temps limité', on: 'Oui', off: 'Non', start: 'Lancer la course',
  walk: 'bouger', space: 'Espace', twice: 'sauter, deux fois en l’air', climb: 'maintenir pour grimper', climbStick: 'bouger, vers le haut pour grimper', drop: 'descendre', mute: 'couper le son', pause: 'Pause', thumbs: 'Pouce gauche pour bouger, pouce droit pour sauter et grimper. En portrait ou en paysage.', thumbsMore: 'Près d’une barre de défilement, d’une chaîne ou d’un câble, touchez « Grimpe » pour monter tout seul. « Saut » lâche prise.',
  resume: 'Reprendre', anew: 'Recommencer', settings: 'Autre course', again: 'Rejouer', same: 'Même tour', skip: 'Voir le résultat', up: 'Grimpe', jump: 'Saut',
  names: {
    badger: 'Ratel', croc: 'Crocodile', fox: 'Renard', kangaroo: 'Kangourou', raccoon: 'Raton laveur', goat: 'Bouc', puffer: 'Poisson-globe', penguin: 'Manchot', octopus: 'Pieuvre', bat: 'Chauve-souris', flamingo: 'Flamant', armadillo: 'Tatou',
    beaver: 'Castor', opossum: 'Opossum', capybara: 'Capybara', hamster: 'Hamster', sloth: 'Paresseux', rooster: 'Coq', elephant: 'Éléphant', chameleon: 'Caméléon', crab: 'Crabe', shark: 'Requin', squirrel: 'Écureuil', gorilla: 'Gorille',
    panda: 'Panda', rabbit: 'Lapin', turtle: 'Tortue', frog: 'Grenouille', owl: 'Hibou', peacock: 'Paon', otter: 'Loutre', lemur: 'Lémurien', duck: 'Canard', llama: 'Alpaga', pig: 'Cochon', lion: 'Lion',
  },
  go: 'Grimpez !', rank: (n, of) => `Place ${n} / ${of}`, hurry: (name, n) => `${name} : arrivée ! Encore ${n} s`, hurryShort: (n) => `Encore ${n} s`, mine: (n) => `Vous y êtes ! ${n} s pour les autres`, made: (n) => `Vous y êtes, place ${n}`,
  floor: (n) => `Étage ${n}`, bottom: 'Départ', top: 'Sommet', you: 'Vous', yours: (name) => `${name} (vous)`,
  racers: (n) => `${n}`, about: (secs) => { const [n, min] = roughly(secs); return `Le premier met environ ${`${n}`.replace('.', ',')} ${min ? 'min' : 's'}`; }, best: (t) => `Record : ${t}`, none: 'Jamais arrivé', limitOn: '10 s pour les autres après la première arrivée', limitOff: 'Jusqu’à ce que tout le monde arrive',
  won: 'Premier en haut !', placed: (n) => `Place ${n}`, late: 'Temps écoulé', took: (t) => `Votre temps : ${t}`, record: (t) => `${t}, nouveau record`, reached: (n) => `Vous avez atteint l’étage ${n}`, unfinished: (n) => `Étage ${n}`,
  popup: 'Offre éclair !', expand: 'Plus',
  tips: ['Sautez deux fois pour aller plus haut', 'Barre, chaîne ou câble : {up} pour grimper', 'Rebondissez sur la tête des autres', 'Les cases grises cassent en une seconde', 'Un étage sur cinq est entièrement solide', 'Le « Plus » rouge vous propulse très haut', 'Rayures rouges : un pop-up va tomber'], upTouch: 'touchez « Grimpe »', upKey: (key) => `maintenez ${key}`,
  cards: ['Articles', 'Photos', 'Avis', 'Menu', 'Recherche', 'Favoris', 'Nouveau', 'Aide', 'Alertes', 'Contact', 'Météo', 'Panier'],
  buttons: ['Plus', 'Suivre', 'Entrer', 'Garder', 'Partager', 'Suite', 'Accepter', 'Envoyer', 'Répondre', 'Lire'],
};

const de: Words = {
  title: NAME, intro: 'Spring und kletter vom Ende einer Webseite nach oben. Wer zuerst oben ist, gewinnt.', alike: 'Nur das Aussehen ist anders', hero: 'Figur', hall: 'Alle Spiele',
  many: 'Teilnehmer', less: 'Einer weniger', more: 'Einer mehr', height: 'Etagen', level: 'Computerstärke', easy: 'Leicht', normal: 'Normal', hard: 'Schwer', mixed: 'Mix', time: 'Zeitlimit', on: 'An', off: 'Aus', start: 'Rennen starten',
  walk: 'laufen', space: 'Leertaste', twice: 'springen, in der Luft noch einmal', climb: 'halten zum Klettern', climbStick: 'laufen, nach oben klettern', drop: 'nach unten', mute: 'Ton aus', pause: 'Pause', thumbs: 'Linker Daumen läuft, rechter springt und klettert. Geht hochkant und quer.', thumbsMore: 'An Scrollbalken, Kette oder Kabel auf „Hoch“ tippen, dann kletterst du von selbst. „Sprung“ lässt los.',
  resume: 'Weiter', anew: 'Neustart', settings: 'Neues Rennen', again: 'Noch einmal', same: 'Gleicher Turm', skip: 'Zum Ergebnis', up: 'Hoch', jump: 'Sprung',
  names: {
    badger: 'Honigdachs', croc: 'Krokodil', fox: 'Fuchs', kangaroo: 'Känguru', raccoon: 'Waschbär', goat: 'Ziegenbock', puffer: 'Kugelfisch', penguin: 'Pinguin', octopus: 'Krake', bat: 'Fledermaus', flamingo: 'Flamingo', armadillo: 'Gürteltier',
    beaver: 'Biber', opossum: 'Opossum', capybara: 'Capybara', hamster: 'Hamster', sloth: 'Faultier', rooster: 'Hahn', elephant: 'Elefant', chameleon: 'Chamäleon', crab: 'Krabbe', shark: 'Hai', squirrel: 'Eichhörnchen', gorilla: 'Gorilla',
    panda: 'Panda', rabbit: 'Hase', turtle: 'Schildkröte', frog: 'Frosch', owl: 'Eule', peacock: 'Pfau', otter: 'Otter', lemur: 'Lemur', duck: 'Quietscheente', llama: 'Alpaka', pig: 'Schweinchen', lion: 'Löwe',
  },
  go: 'Hoch da!', rank: (n, of) => `Platz ${n} / ${of}`, hurry: (name, n) => `${name} ist oben! Noch ${n} s`, hurryShort: (n) => `Noch ${n} s`, mine: (n) => `Du bist oben! Noch ${n} s für die anderen`, made: (n) => `Du bist oben, Platz ${n}`,
  floor: (n) => `Etage ${n}`, bottom: 'Start', top: 'Ziel', you: 'Du', yours: (name) => `${name} (du)`,
  racers: (n) => `${n}`, about: (secs) => { const [n, min] = roughly(secs); return `Der Erste braucht etwa ${`${n}`.replace('.', ',')} ${min ? 'min' : 's'}`; }, best: (t) => `Bestzeit: ${t}`, none: 'Noch keine', limitOn: 'Ist jemand oben, bleiben den anderen 10 s', limitOff: 'Läuft, bis alle oben sind',
  won: 'Als Erster oben!', placed: (n) => `Platz ${n}`, late: 'Zeit abgelaufen', took: (t) => `Deine Zeit: ${t}`, record: (t) => `${t}, neue Bestzeit`, reached: (n) => `Du kamst bis Etage ${n}`, unfinished: (n) => `Etage ${n}`,
  popup: 'Nur heute!', expand: 'Mehr',
  tips: ['Spring zweimal, um höher zu kommen', 'Balken, Kette oder Kabel: {up} zum Klettern', 'Spring auf Köpfe, das wirft dich höher', 'Graue Felder brechen nach einer Sekunde', 'Jede fünfte Etage ist fester Boden', 'Das rote „Mehr“ wirft dich weit nach oben', 'Rote Streifen: Gleich fällt ein Pop-up'], upTouch: '„Hoch“ tippen', upKey: (key) => `${key} halten`,
  cards: ['Artikel', 'Fotos', 'Beiträge', 'Menü', 'Suche', 'Favoriten', 'Neues', 'Hilfe', 'Hinweise', 'Kontakt', 'Wetter', 'Korb'],
  buttons: ['Mehr', 'Folgen', 'Login', 'Laden', 'Teilen', 'Weiter', 'Okay', 'Senden', 'Antwort', 'Play'],
};

const pt: Words = {
  title: NAME, intro: 'Pule e escale desde o fim de uma página da web. Quem chegar primeiro ao topo vence.', alike: 'Só a aparência muda', hero: 'Personagem', hall: 'Todos os jogos',
  many: 'Participantes', less: 'Um a menos', more: 'Um a mais', height: 'Andares', level: 'Nível do computador', easy: 'Fácil', normal: 'Normal', hard: 'Difícil', mixed: 'Misto', time: 'Limite de tempo', on: 'Sim', off: 'Não', start: 'Começar corrida',
  walk: 'andar', space: 'Espaço', twice: 'pular, duas vezes no ar', climb: 'segure para escalar', climbStick: 'andar, para cima escala', drop: 'descer', mute: 'sem som', pause: 'Pausa', thumbs: 'Polegar esquerdo anda, o direito pula e escala. Funciona em pé e deitado.', thumbsMore: 'Perto de uma barra de rolagem, corrente ou cabo, toque em “Subir” para escalar sozinho. “Pular” solta.',
  resume: 'Continuar', anew: 'Recomeçar', settings: 'Outra corrida', again: 'Jogar de novo', same: 'Mesma torre', skip: 'Ver resultado', up: 'Subir', jump: 'Pular',
  names: {
    badger: 'Ratel', croc: 'Crocodilo', fox: 'Raposa', kangaroo: 'Canguru', raccoon: 'Guaxinim', goat: 'Bode', puffer: 'Baiacu', penguin: 'Pinguim', octopus: 'Polvo', bat: 'Morcego', flamingo: 'Flamingo', armadillo: 'Tatu',
    beaver: 'Castor', opossum: 'Gambá', capybara: 'Capivara', hamster: 'Hamster', sloth: 'Preguiça', rooster: 'Galo', elephant: 'Elefante', chameleon: 'Camaleão', crab: 'Caranguejo', shark: 'Tubarão', squirrel: 'Esquilo', gorilla: 'Gorila',
    panda: 'Panda', rabbit: 'Coelho', turtle: 'Tartaruga', frog: 'Sapo', owl: 'Coruja', peacock: 'Pavão', otter: 'Lontra', lemur: 'Lêmure', duck: 'Patinho', llama: 'Alpaca', pig: 'Porquinho', lion: 'Leão',
  },
  go: 'Suba!', rank: (n, of) => `Lugar ${n} / ${of}`, hurry: (name, n) => `${name} no topo! Faltam ${n} s`, hurryShort: (n) => `Faltam ${n} s`, mine: (n) => `Você chegou! ${n} s para os outros`, made: (n) => `Você chegou, lugar ${n}`,
  floor: (n) => `Andar ${n}`, bottom: 'Início', top: 'Topo', you: 'Você', yours: (name) => `${name} (você)`,
  racers: (n) => `${n}`, about: (secs) => { const [n, min] = roughly(secs); return `O primeiro leva cerca de ${`${n}`.replace('.', ',')} ${min ? 'min' : 's'}`; }, best: (t) => `Recorde: ${t}`, none: 'Nunca chegou', limitOn: '10 s para os outros após a primeira chegada', limitOff: 'Vai até todos chegarem',
  won: 'Primeiro no topo!', placed: (n) => `Lugar ${n}`, late: 'Acabou o tempo', took: (t) => `Seu tempo: ${t}`, record: (t) => `${t}, novo recorde`, reached: (n) => `Você chegou ao andar ${n}`, unfinished: (n) => `Andar ${n}`,
  popup: 'Só hoje!', expand: 'Mais',
  tips: ['Pule duas vezes para alcançar o alto', 'Barra, corrente ou cabo: {up} para escalar', 'Pise em cabeças para ir mais alto', 'Os blocos cinza quebram em um segundo', 'A cada cinco andares há chão inteiro', 'O “Mais” vermelho joga você bem alto', 'Listras vermelhas: vai cair um pop-up'], upTouch: 'toque em “Subir”', upKey: (key) => `segure ${key}`,
  cards: ['Artigos', 'Fotos', 'Opiniões', 'Menu', 'Busca', 'Favoritos', 'Novidades', 'Ajuda', 'Avisos', 'Contato', 'Clima', 'Carrinho'],
  buttons: ['Mais', 'Seguir', 'Entrar', 'Baixar', 'Enviar', 'Próximo', 'Aceitar', 'Mandar', 'Responder', 'Play'],
};

export const ALL = { zh, en, fr, de, pt };
export const T: Words = ALL[document.documentElement.lang.slice(0, 2).toLowerCase() as 'zh'] || en;
export const clock = (secs: number): string => `${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, '0')}`;
export const exact = (secs: number): string => `${Math.floor(secs / 60)}:${(Math.floor(secs * 10) / 10 % 60).toFixed(1).padStart(4, '0')}`;
