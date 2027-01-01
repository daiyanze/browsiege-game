// Every word of the bubbles, in the five languages of the website. The page's own `lang` picks one.
import { HERO_WORDS } from '../../../shared/content/words';
import type { HeroId, Item, Skill, Trick } from './data';

export interface Words {
  title: string; intro: string; swap: string; hero: string; hall: string; start: string;
  mode: string; clear: string; haul: string; clearIs: string; haulIs: string;
  sides: string; four: string; two: string; solo: string; map: string; any: string; maps: Record<'comments' | 'footer' | 'album' | 'header', [name: string, about: string]>; anyIs: string;
  level: string; easy: string; normal: string; hard: string;
  /** What the keys do, each after its key. */
  walk: string; space: string; drop: string; use: string; mute: string; pause: string; thumbs: string;
  resume: string; anew: string; settings: string; again: string; skip: string;
  /** What one takes along. */
  skill: string; bare: string; swapSkill: string; tricks: Record<Trick, string>; skills: Record<Skill, string>; every(s: number): string; first(s: number): string;
  items: Record<Item, [name: string, about: string]>; none: string;
  go: string; round(n: number): string; you: string; ad: string; hung: string;
  /** Over the field, while one plays. */
  stuck: string; stuckSolo: string; stuckTool(key: string): string; helped: string; out: string; back(n: number): string; closing: string; carry: string; pull: string; last: string; decide: string;
  roundWon: string; roundLost: string; roundDraw: string; roundOf(name: string): string;
  won: string; lost: string; drawn: string; took(name: string): string; score(a: number, b: number): string;
  hits: string; helps: string; goods: string;
  tips: Record<'clear' | 'haul', string[]>;
  names: Record<HeroId, string>;
}
/** The name outside of Chinese. It stands here only. */
const NAME = 'Send to All';
const names = (l: keyof typeof HERO_WORDS) => Object.fromEntries(Object.entries(HERO_WORDS[l]).map(([k, v]) => [k, v[0]])) as Record<HeroId, string>;

const zh: Words = {
  title: '群发', intro: '放下消息气泡，向四个方向群发，卡住对手，救回队友。', swap: '换角色', hero: '角色', hall: '返回列表', start: '开始',
  mode: '玩法', clear: '清场', haul: '搬附件', clearIs: '让对面全部出局。先赢两局。', haulIs: '去对面的文件夹取附件，搬回自己家。先搬满 5 个。',
  sides: '人数', four: '4 对 4', two: '2 对 2', solo: '各打各的', map: '地图', any: '随机', anyIs: '每局换一张', maps: { comments: ['评论区', '紫色的折叠内容里能藏人'], footer: ['页脚', '链接通向另一边'], album: ['相册', '大图片要打两次才开'], header: ['页首', '空旷，一开局就能碰面'] },
  level: '电脑难度', easy: '轻松', normal: '普通', hard: '困难',
  walk: '走', space: '空格', drop: '放气泡', use: '用道具或技能', mute: '静音', pause: '暂停', thumbs: '左手拖动走路，右手放气泡、用道具。横着、竖着都能玩。',
  resume: '继续', anew: '重新开始', settings: '换一场', again: '再来一局', skip: '快进',
  skill: '开局技能', bare: '不带', swapSkill: '换技能', tricks: { undo: '撤回', step: '后退', popup: '弹窗', ghost: '无痕', direct: '私信', jump: '跳转' }, skills: { '': '大家都不带，全靠捡', more: '能多放两个气泡', far: '消息多飞三格', fast: '走得更快', push: '走向气泡就能把它推走', redo: '卡住时救自己', mute: '1.2 秒内打不中你', undo: '收回刚放的气泡', step: '回到 3 秒前站的地方', popup: '在面前放一个弹窗挡路，4 秒后消失', ghost: '对手 3.5 秒看不见你，放气泡会现形', direct: '气泡只朝面前发，多飞三格', jump: '跳过面前的一格墙或箱子' }, every: (s) => `每 ${s} 秒能用一次`, first: (s) => `开局 ${s} 秒后可用`,
  items: { more: ['多一条', '能同时多放一个气泡'], far: ['传更远', '消息多飞一格'], fast: ['网速', '走得更快'], push: ['转发', '走向气泡就能把它推走'], redo: ['刷新', '卡住时救自己一次'], mute: ['免打扰', '3 秒内打不中你'], timer: ['定时发送', '放下后再按一次才发出去'] }, none: '没有道具',
  go: '开始！', round: (n) => `第 ${n} 局`, you: '你', ad: '广告', hung: '未响应',
  stuck: '你卡住了，等队友来碰你一下', stuckSolo: '你卡住了', stuckTool: (k) => `你卡住了，按 ${k} 恢复`, helped: '刷新好了，快走', out: '你出局了', back: (n) => `${n} 秒后回来`, closing: '网页要关了，往中间走！', carry: '搬回自己的文件夹', pull: '正在取附件，别走开', last: '只剩你一个了', decide: '时间到，下一个附件定胜负',
  roundWon: '这局赢了', roundLost: '这局输了', roundDraw: '这局平了', roundOf: (n) => `${n}赢了这局`,
  won: '赢了！', lost: '输了', drawn: '平局', took: (n) => `${n}赢了`, score: (a, b) => `${a} : ${b}`, hits: '出局', helps: '救人', goods: '附件',
  tips: { clear: ['气泡上三个点亮完就发出去，先躲到拐角后面', '炸开箱子找道具', '队友变成“未响应”时，碰一下就能救活', '对手卡住了，碰一下就让他出局'], haul: ['站在对面的文件夹上取附件', '搬着附件走得慢，也不能放气泡', '附件掉在地上，自己人碰到就送回家'] },
  names: names('zh'),
};
const en: Words = {
  title: NAME, intro: 'Drop message bubbles that go out four ways. Freeze the others, rescue your team.', swap: 'Change', hero: 'Character', hall: 'All games', start: 'Start',
  mode: 'Game', clear: 'Knockout', haul: 'Attachments', clearIs: 'Knock out the whole other team. First to two rounds.', haulIs: 'Take files from their folder and carry them home. First to 5.',
  sides: 'Players', four: '4 vs 4', two: '2 vs 2', solo: 'Solo', map: 'Map', any: 'Any', anyIs: 'A new one every round', maps: { comments: ['Comments', 'Hide in the folded purple text'], footer: ['Footer', 'Links lead to the other side'], album: ['Album', 'Big pictures take two hits'], header: ['Header', 'Wide open, so you meet at once'] },
  level: 'Computer level', easy: 'Easy', normal: 'Normal', hard: 'Hard',
  walk: 'move', space: 'Space', drop: 'drop a bubble', use: 'use item or skill', mute: 'mute', pause: 'Pause', thumbs: 'Drag with your left thumb to move. Right thumb for bubbles and items. Works upright and sideways.',
  resume: 'Resume', anew: 'Restart', settings: 'Other match', again: 'Play again', skip: 'Fast forward',
  skill: 'Starting skill', bare: 'Nothing', swapSkill: 'Change', tricks: { undo: 'Unsend', step: 'Back', popup: 'Pop-up', ghost: 'Incognito', direct: 'Direct message', jump: 'Jump' }, skills: { '': 'Nobody has one, you find it all', more: 'Two more bubbles at a time', far: 'Messages fly three tiles further', fast: 'You walk faster', push: 'Walk into a bubble to push it', redo: 'Frees you when frozen', mute: 'Nothing hits you for 1.2 s', undo: 'Takes back your last bubble', step: 'Back to where you were 3 s ago', popup: 'Puts a pop-up in the way for 4 s', ghost: 'Unseen for 3.5 s, until you drop a bubble', direct: 'Goes out only ahead, three tiles further', jump: 'Over one wall or box in front of you' }, every: (s) => `Every\u00a0${s}\u00a0s`, first: (s) => `Not in the first ${s} s`,
  items: { more: ['One more', 'One more bubble at a time'], far: ['Reach', 'Messages fly one tile further'], fast: ['Bandwidth', 'You walk faster'], push: ['Forward', 'Walk into a bubble to push it'], redo: ['Refresh', 'Frees you once when frozen'], mute: ['Do not disturb', 'Nothing hits you for 3 s'], timer: ['Send later', 'Goes out when you press again'] }, none: 'No item',
  go: 'Go!', round: (n) => `Round ${n}`, you: 'You', ad: 'AD', hung: 'Frozen',
  stuck: 'Frozen! A teammate can touch you to help', stuckSolo: 'Frozen!', stuckTool: (k) => `Frozen! Press ${k} to recover`, helped: 'You are back. Run!', out: 'You are out', back: (n) => `Back in ${n} s`, closing: 'The page is closing. Get to the middle!', carry: 'Carry it to your folder', pull: 'Getting the file, stay there', last: 'You are the last one', decide: 'Time is up. The next file wins',
  roundWon: 'Round won', roundLost: 'Round lost', roundDraw: 'Nobody wins this one', roundOf: (n) => `${n} wins the round`,
  won: 'You win!', lost: 'You lose', drawn: 'A draw', took: (n) => `${n} wins`, score: (a, b) => `${a} : ${b}`, hits: 'Knockouts', helps: 'Rescues', goods: 'Files',
  tips: { clear: ['A bubble goes out when its three dots are lit. Hide behind a corner', 'Open boxes to find items', 'Touch a frozen teammate to rescue them', 'Touch a frozen opponent to knock them out'], haul: ['Stand on their folder to take a file', 'With a file you are slow and cannot drop bubbles', 'A lost file goes home when its own team touches it'] },
  names: names('en'),
};
const fr: Words = {
  title: NAME, intro: 'Posez des bulles qui partent dans quatre directions. Figez les autres, sauvez votre équipe.', swap: 'Changer', hero: 'Personnage', hall: 'Tous les jeux', start: 'Jouer',
  mode: 'Mode', clear: 'Élimination', haul: 'Pièces jointes', clearIs: 'Éliminez toute l’équipe adverse. Deux manches gagnantes.', haulIs: 'Prenez les fichiers dans leur dossier et rapportez-les. Premier à 5.',
  sides: 'Joueurs', four: '4 contre 4', two: '2 contre 2', solo: 'Solo', map: 'Carte', any: 'Hasard', anyIs: 'Une nouvelle à chaque manche', maps: { comments: ['Avis', 'Cachez-vous dans le texte violet replié'], footer: ['Pied', 'Les liens mènent de l’autre côté'], album: ['Album', 'Les grandes images résistent une fois'], header: ['En-tête', 'Tout est ouvert, on se croise vite'] },
  level: 'Niveau de l’ordinateur', easy: 'Facile', normal: 'Normal', hard: 'Difficile',
  walk: 'marcher', space: 'Espace', drop: 'poser une bulle', use: 'objet ou atout', mute: 'couper le son', pause: 'Pause', thumbs: 'Glissez le pouce gauche pour marcher. Pouce droit pour les bulles et les objets. Dans les deux sens.',
  resume: 'Reprendre', anew: 'Recommencer', settings: 'Autre partie', again: 'Rejouer', skip: 'Avance rapide',
  skill: 'Atout de départ', bare: 'Rien', swapSkill: 'Changer', tricks: { undo: 'Reprendre', step: 'Retour', popup: 'Pop-up', ghost: 'Incognito', direct: 'Message privé', jump: 'Saut' }, skills: { '': 'Personne n’en a, tout se trouve en jeu', more: 'Deux bulles de plus à la fois', far: 'Messages plus longs de trois cases', fast: 'Vous marchez plus vite', push: 'Marchez vers une bulle pour la pousser', redo: 'Vous libère', mute: 'Rien ne vous touche pendant 1,2 s', undo: 'Reprend votre dernière bulle', step: 'Là où vous étiez il y a 3 s', popup: 'Bloque le passage pendant 4 s', ghost: 'Invisible 3,5 s, sauf si vous posez une bulle', direct: 'Part droit devant, trois cases plus loin', jump: 'Par-dessus un mur ou une boîte' }, every: (s) => `Toutes les\u00a0${s}\u00a0s`, first: (s) => `Pas avant ${s} s`,
  items: { more: ['Une de plus', 'Une bulle de plus à la fois'], far: ['Portée', 'Les messages vont plus loin'], fast: ['Débit', 'Vous marchez plus vite'], push: ['Transférer', 'Marchez vers une bulle pour la pousser'], redo: ['Actualiser', 'Vous libère une fois'], mute: ['Ne pas déranger', 'Rien ne vous touche pendant 3 s'], timer: ['Envoi différé', 'Part quand vous appuyez encore'] }, none: 'Aucun objet',
  go: 'Partez !', round: (n) => `Manche ${n}`, you: 'Vous', ad: 'PUB', hung: 'Figé',
  stuck: 'Figé ! Un équipier peut vous libérer en vous touchant', stuckSolo: 'Figé !', stuckTool: (k) => `Figé ! ${k} pour repartir`, helped: 'C’est reparti, filez !', out: 'Vous êtes éliminé', back: (n) => `Retour dans ${n} s`, closing: 'La page se ferme. Tous au centre !', carry: 'Rapportez-le à votre dossier', pull: 'Fichier en cours, restez là', last: 'Vous êtes le dernier', decide: 'Temps écoulé. Le prochain fichier gagne',
  roundWon: 'Manche gagnée', roundLost: 'Manche perdue', roundDraw: 'Manche nulle', roundOf: (n) => `Manche pour : ${n}`,
  won: 'Gagné !', lost: 'Perdu', drawn: 'Égalité', took: (n) => `Victoire : ${n}`, score: (a, b) => `${a} : ${b}`, hits: 'Éliminés', helps: 'Sauvés', goods: 'Fichiers',
  tips: { clear: ['La bulle part quand ses trois points sont allumés. Cachez-vous derrière un angle', 'Ouvrez les cartons pour trouver des objets', 'Touchez un équipier figé pour le sauver', 'Touchez un adversaire figé pour l’éliminer'], haul: ['Restez sur leur dossier pour prendre un fichier', 'Avec un fichier, on est lent et sans bulles', 'Un fichier perdu rentre si son équipe le touche'] },
  names: names('fr'),
};
const de: Words = {
  title: NAME, intro: 'Leg Nachrichtenblasen, die in vier Richtungen losgehen. Leg die anderen lahm, rette dein Team.', swap: 'Ändern', hero: 'Figur', hall: 'Alle Spiele', start: 'Los',
  mode: 'Modus', clear: 'K. o.', haul: 'Anhänge', clearIs: 'Wirf das ganze andere Team raus. Zwei Runden gewinnen.', haulIs: 'Hol Dateien aus ihrem Ordner und trag sie heim. Wer zuerst 5 hat.',
  sides: 'Spieler', four: '4 gegen 4', two: '2 gegen 2', solo: 'Solo', map: 'Karte', any: 'Zufall', anyIs: 'Jede Runde eine neue', maps: { comments: ['Forum', 'Im lila Klapptext kann man sich verstecken'], footer: ['Fußzeile', 'Links führen auf die andere Seite'], album: ['Album', 'Große Bilder halten zwei Treffer aus'], header: ['Kopf', 'Viel Platz, man trifft sich sofort'] },
  level: 'Computerstärke', easy: 'Leicht', normal: 'Normal', hard: 'Schwer',
  walk: 'laufen', space: 'Leertaste', drop: 'Blase legen', use: 'Gegenstand oder Fähigkeit', mute: 'Ton aus', pause: 'Pause', thumbs: 'Mit dem linken Daumen ziehen zum Laufen, rechts Blasen und Gegenstände. Hoch und quer.',
  resume: 'Weiter', anew: 'Neu starten', settings: 'Neues Spiel', again: 'Noch mal', skip: 'Vorspulen',
  skill: 'Startfähigkeit', bare: 'Nichts', swapSkill: 'Ändern', tricks: { undo: 'Zurückholen', step: 'Zurück', popup: 'Pop-up', ghost: 'Inkognito', direct: 'Direktnachricht', jump: 'Sprung' }, skills: { '': 'Niemand hat eine, alles wird gefunden', more: 'Zwei Blasen mehr zugleich', far: 'Nachrichten fliegen drei Felder weiter', fast: 'Du läufst schneller', push: 'Lauf gegen eine Blase und schieb sie', redo: 'Befreit dich', mute: '1,2 s lang trifft dich nichts', undo: 'Holt deine letzte Blase zurück', step: 'Dorthin, wo du vor 3 s warst', popup: 'Versperrt 4 s lang den Weg', ghost: '3,5 s unsichtbar, bis du eine Blase legst', direct: 'Fliegt nur nach vorn, drei Felder weiter', jump: 'Über eine Wand oder Kiste vor dir' }, every: (s) => `Alle\u00a0${s}\u00a0s`, first: (s) => `Nicht in den ersten ${s} s`,
  items: { more: ['Eine mehr', 'Eine Blase mehr zugleich'], far: ['Reichweite', 'Nachrichten fliegen weiter'], fast: ['Bandbreite', 'Du läufst schneller'], push: ['Weiterleiten', 'Lauf gegen eine Blase und schieb sie'], redo: ['Neu laden', 'Befreit dich einmal'], mute: ['Nicht stören', '3 s lang trifft dich nichts'], timer: ['Später senden', 'Geht los, wenn du noch mal drückst'] }, none: 'Kein Gegenstand',
  go: 'Los!', round: (n) => `Runde ${n}`, you: 'Du', ad: 'AD', hung: 'Hängt',
  stuck: 'Du hängst! Dein Team kann dich durch Berühren befreien', stuckSolo: 'Du hängst!', stuckTool: (k) => `Du hängst! ${k} befreit dich`, helped: 'Läuft wieder. Weg hier!', out: 'Du bist raus', back: (n) => `Zurück in ${n} s`, closing: 'Die Seite schließt. Ab in die Mitte!', carry: 'Bring sie in deinen Ordner', pull: 'Datei wird geholt, bleib stehen', last: 'Du bist allein übrig', decide: 'Zeit um. Die nächste Datei gewinnt',
  roundWon: 'Runde gewonnen', roundLost: 'Runde verloren', roundDraw: 'Runde unentschieden', roundOf: (n) => `Runde für: ${n}`,
  won: 'Gewonnen!', lost: 'Verloren', drawn: 'Unentschieden', took: (n) => `Sieg: ${n}`, score: (a, b) => `${a} : ${b}`, hits: 'K. o.', helps: 'Gerettet', goods: 'Dateien',
  tips: { clear: ['Leuchten alle drei Punkte, geht die Blase los. Versteck dich hinter einer Ecke', 'In Kisten stecken Gegenstände', 'Berühr jemanden aus deinem Team, der hängt, und rette ihn', 'Berühr einen Gegner, der hängt, und er ist raus'], haul: ['Stell dich auf ihren Ordner, um eine Datei zu holen', 'Mit Datei bist du langsam und ohne Blasen', 'Verlorene Dateien gehen heim, wenn das eigene Team sie berührt'] },
  names: names('de'),
};
const pt: Words = {
  title: NAME, intro: 'Solte balões de mensagem que saem em quatro direções. Trave os outros e salve seu time.', swap: 'Trocar', hero: 'Personagem', hall: 'Todos os jogos', start: 'Jogar',
  mode: 'Modo', clear: 'Eliminação', haul: 'Anexos', clearIs: 'Elimine todo o outro time. Vence quem ganhar duas rodadas.', haulIs: 'Pegue arquivos na pasta deles e leve para a sua. Vence quem fizer 5.',
  sides: 'Jogadores', four: '4 contra 4', two: '2 contra 2', solo: 'Solo', map: 'Mapa', any: 'Sorteio', anyIs: 'Um novo a cada rodada', maps: { comments: ['Fórum', 'Dá para se esconder no texto roxo dobrado'], footer: ['Rodapé', 'Os links levam ao outro lado'], album: ['Álbum', 'Imagens grandes aguentam dois golpes'], header: ['Topo', 'Tudo aberto, o encontro é rápido'] },
  level: 'Nível do computador', easy: 'Fácil', normal: 'Normal', hard: 'Difícil',
  walk: 'andar', space: 'Espaço', drop: 'soltar balão', use: 'usar item ou habilidade', mute: 'sem som', pause: 'Pausa', thumbs: 'Arraste o polegar esquerdo para andar. O direito solta balões e usa itens. Em pé ou deitado.',
  resume: 'Continuar', anew: 'Recomeçar', settings: 'Outra partida', again: 'De novo', skip: 'Acelerar',
  skill: 'Habilidade inicial', bare: 'Nada', swapSkill: 'Trocar', tricks: { undo: 'Cancelar envio', step: 'Voltar', popup: 'Pop-up', ghost: 'Anônimo', direct: 'Mensagem direta', jump: 'Pulo' }, skills: { '': 'Ninguém tem, tudo se acha no jogo', more: 'Dois balões a mais por vez', far: 'As mensagens vão três casas mais longe', fast: 'Você anda mais rápido', push: 'Ande contra um balão para empurrá-lo', redo: 'Solta você', mute: 'Nada acerta você por 1,2 s', undo: 'Recolhe seu último balão', step: 'Volta para onde você estava há 3 s', popup: 'Fecha o caminho por 4 s', ghost: 'Invisível por 3,5 s, até soltar um balão', direct: 'Sai só para a frente, três casas mais longe', jump: 'Por cima de uma parede ou caixa' }, every: (s) => `A\u00a0cada\u00a0${s}\u00a0s`, first: (s) => `Só depois de ${s} s`,
  items: { more: ['Mais um', 'Um balão a mais por vez'], far: ['Alcance', 'As mensagens vão mais longe'], fast: ['Banda larga', 'Você anda mais rápido'], push: ['Encaminhar', 'Ande contra um balão para empurrá-lo'], redo: ['Atualizar', 'Solta você uma vez'], mute: ['Não perturbe', 'Nada acerta você por 3 s'], timer: ['Enviar depois', 'Sai quando você aperta de novo'] }, none: 'Sem item',
  go: 'Já!', round: (n) => `Rodada ${n}`, you: 'Você', ad: 'AD', hung: 'Travou',
  stuck: 'Você travou! Um colega pode soltar você com um toque', stuckSolo: 'Você travou!', stuckTool: (k) => `Você travou! ${k} solta você`, helped: 'Voltou. Corra!', out: 'Você saiu', back: (n) => `Volta em ${n} s`, closing: 'A página está fechando. Vá para o meio!', carry: 'Leve para a sua pasta', pull: 'Pegando o arquivo, fique aí', last: 'Só sobrou você', decide: 'Acabou o tempo. O próximo arquivo vence',
  roundWon: 'Rodada ganha', roundLost: 'Rodada perdida', roundDraw: 'Rodada empatada', roundOf: (n) => `Rodada para: ${n}`,
  won: 'Vitória!', lost: 'Derrota', drawn: 'Empate', took: (n) => `Vitória: ${n}`, score: (a, b) => `${a} : ${b}`, hits: 'Eliminados', helps: 'Salvos', goods: 'Arquivos',
  tips: { clear: ['O balão sai quando os três pontos acendem. Fique atrás de uma quina', 'Abra caixas para achar itens', 'Toque num colega travado para salvá-lo', 'Toque num rival travado para eliminá-lo'], haul: ['Fique na pasta deles para pegar um arquivo', 'Com um arquivo você fica lento e sem balões', 'Um arquivo caído volta se o próprio time tocar nele'] },
  names: names('pt'),
};
export const ALL = { zh, en, fr, de, pt };
const lang = (document.documentElement.lang || 'en').slice(0, 2) as keyof typeof ALL;
export const T: Words = ALL[lang] ?? en;
export const clock = (secs: number): string => { const s = Math.max(0, Math.ceil(secs)); return `${Math.floor(s / 60)}:${`${s % 60}`.padStart(2, '0')}`; };
