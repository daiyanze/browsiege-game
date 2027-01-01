// The names of everything in goods.ts and what the wheel, the bag and the dressing mirror say, in the five languages side by
// side: Chinese, English, French, German, Portuguese.
import { goodOf, type StatId } from '../../shared/content/kit';
import { prefs } from './prefs';

const ORDER = ['zh', 'en', 'fr', 'de', 'pt'] as const;
type Five = [string, string, string, string, string];
const NAMES: Record<string, Five> = {
  party: ['派对帽', 'Party hat', 'Chapeau de fête', 'Partyhut', 'Chapéu de festa'],
  cap: ['棒球帽', 'Baseball cap', 'Casquette', 'Baseballkappe', 'Boné'],
  beanie: ['毛线帽', 'Woolly hat', 'Bonnet', 'Wollmütze', 'Gorro de lã'],
  cone: ['施工路障', 'Traffic cone', 'Cône de chantier', 'Leitkegel', 'Cone de trânsito'],
  chef: ['厨师帽', 'Chef’s hat', 'Toque de chef', 'Kochmütze', 'Chapéu de chef'],
  topper: ['高礼帽', 'Top hat', 'Haut-de-forme', 'Zylinder', 'Cartola'],
  propeller: ['螺旋桨帽', 'Propeller hat', 'Casquette à hélice', 'Propellermütze', 'Boné de hélice'],
  popup: ['关不掉的弹窗', 'Stuck pop-up', 'Pop-up collant', 'Klebriges Pop-up', 'Pop-up grudento'],
  antenna: ['满格信号', 'Full signal', 'Plein réseau', 'Voller Empfang', 'Sinal cheio'],
  wizard: ['巫师帽', 'Wizard hat', 'Chapeau de mage', 'Zauberhut', 'Chapéu de mago'],
  crown: ['管理员王冠', 'Admin crown', 'Couronne d’admin', 'Admin-Krone', 'Coroa de admin'],
  halo: ['加载光环', 'Loading halo', 'Auréole de chargement', 'Ladekringel', 'Auréola carregando'],
  round: ['圆框眼镜', 'Round glasses', 'Lunettes rondes', 'Runde Brille', 'Óculos redondos'],
  shades: ['墨镜', 'Sunglasses', 'Lunettes de soleil', 'Sonnenbrille', 'Óculos escuros'],
  moustache: ['大胡子', 'Moustache', 'Moustache', 'Schnurrbart', 'Bigode'],
  patch: ['单眼罩', 'Eye patch', 'Cache-œil', 'Augenklappe', 'Tapa-olho'],
  hearts: ['爱心眼镜', 'Heart glasses', 'Lunettes cœur', 'Herzbrille', 'Óculos de coração'],
  pixel: ['像素墨镜', 'Pixel shades', 'Lunettes pixel', 'Pixelbrille', 'Óculos pixelados'],
  vr: ['VR 头显', 'VR headset', 'Casque VR', 'VR-Brille', 'Óculos VR'],
  scarf: ['格子围巾', 'Check scarf', 'Écharpe', 'Karoschal', 'Cachecol'],
  bow: ['红领结', 'Bow tie', 'Nœud papillon', 'Fliege', 'Gravata-borboleta'],
  tie: ['上班领带', 'Office tie', 'Cravate de bureau', 'Bürokrawatte', 'Gravata'],
  cable: ['网线项链', 'Cable necklace', 'Collier câble', 'Netzkabel-Kette', 'Colar de cabo'],
  garland: ['花环', 'Flower garland', 'Collier de fleurs', 'Blumenkette', 'Colar de flores'],
  medal: ['冠军奖牌', 'Champion’s medal', 'Médaille d’or', 'Siegermedaille', 'Medalha de campeão'],
  stripes: ['条纹衫', 'Striped shirt', 'Marinière', 'Ringelshirt', 'Camisa listrada'],
  safety: ['反光背心', 'Safety vest', 'Gilet fluo', 'Warnweste', 'Colete refletivo'],
  jersey: ['一号球衣', 'Number one jersey', 'Maillot numéro 1', 'Trikot Nummer 1', 'Camisa número 1'],
  aloha: ['花衬衫', 'Flowery shirt', 'Chemise à fleurs', 'Blumenhemd', 'Camisa florida'],
  code: ['代码衫', 'Source code shirt', 'T-shirt code source', 'Quelltext-Shirt', 'Camisa de código'],
  tuxedo: ['晚礼服', 'Tuxedo', 'Smoking', 'Smoking', 'Smoking'],
  space: ['太空服', 'Space suit', 'Combinaison spatiale', 'Raumanzug', 'Traje espacial'],
  gold: ['黄金西装', 'Golden suit', 'Costume doré', 'Goldanzug', 'Terno dourado'],
  pack: ['绿书包', 'Green backpack', 'Sac à dos vert', 'Grüner Rucksack', 'Mochila verde'],
  key: ['上发条', 'Wind-up key', 'Clé de remontage', 'Aufziehschlüssel', 'Chave de corda'],
  cape: ['英雄披风', 'Hero’s cape', 'Cape de héros', 'Heldenumhang', 'Capa de herói'],
  wings: ['小翅膀', 'Little wings', 'Petites ailes', 'Kleine Flügel', 'Asinhas'],
  jet: ['喷气背包', 'Jetpack', 'Jetpack', 'Jetpack', 'Mochila a jato'],
  cursor: ['小光标', 'Little cursor', 'Petit curseur', 'Kleiner Mauszeiger', 'Cursorzinho'],
  folder: ['小文件夹', 'Little folder', 'Petit dossier', 'Kleiner Ordner', 'Pastinha'],
  plane: ['纸飞机', 'Paper plane', 'Avion en papier', 'Papierflieger', 'Avião de papel'],
  crumb: ['小饼干', 'Little cookie', 'Petit cookie', 'Kleiner Cookie', 'Cookiezinho'],
  cloud: ['小云盘', 'Little cloud', 'Petit nuage', 'Kleine Cloud', 'Nuvenzinha'],
  sweeper: ['清缓存机器人', 'Cache sweeper', 'Nettoyeur de cache', 'Cache-Putzer', 'Limpador de cache'],
  burger: ['汉堡', 'Burger', 'Burger', 'Burger', 'Hambúrguer'],
  fries: ['薯条', 'Fries', 'Frites', 'Pommes', 'Batata frita'],
  granola: ['能量棒', 'Energy bar', 'Barre énergétique', 'Energieriegel', 'Barra de energia'],
  popcorn: ['爆米花', 'Popcorn', 'Pop-corn', 'Popcorn', 'Pipoca'],
  fortune: ['签语饼', 'Fortune cookie', 'Biscuit chinois', 'Glückskeks', 'Biscoito da sorte'],
  plaster: ['创可贴', 'Plaster', 'Pansement', 'Pflaster', 'Curativo'],
  battery: ['备用电池', 'Spare battery', 'Pile de rechange', 'Ersatzbatterie', 'Pilha reserva'],
  magnet: ['吸铁石', 'Magnet', 'Aimant', 'Magnet', 'Ímã'],
  dice: ['换一批骰子', 'Second-chance die', 'Dé de la deuxième chance', 'Würfel für neue Wahl', 'Dado da segunda chance'],
  cactus: ['仙人掌挂件', 'Cactus charm', 'Breloque cactus', 'Kaktus-Anhänger', 'Pingente de cacto'],
  pinwheel: ['风车挂件', 'Pinwheel charm', 'Breloque moulin', 'Windrad-Anhänger', 'Pingente de cata-vento'],
  clock: ['小闹钟挂件', 'Clock charm', 'Breloque réveil', 'Wecker-Anhänger', 'Pingente de relógio'],
  marble: ['玻璃珠挂件', 'Marble charm', 'Breloque bille', 'Murmel-Anhänger', 'Pingente de bolinha'],
  clover: ['四叶草挂件', 'Clover charm', 'Breloque trèfle', 'Kleeblatt-Anhänger', 'Pingente de trevo'],
  confetti: ['彩纸筒', 'Confetti popper', 'Lance-confettis', 'Konfettikanone', 'Lança-confete'],
  rocket: ['全屏烟花', 'Full-screen fireworks', 'Feu d’artifice', 'Vollbild-Feuerwerk', 'Fogos em tela cheia'],
  soap: ['泡泡机', 'Bubble blower', 'Machine à bulles', 'Seifenblasen', 'Bolhas de sabão'],
  trail: ['彩虹拖尾', 'Rainbow trail', 'Traînée arc-en-ciel', 'Regenbogenspur', 'Rastro arco-íris'],
  balloon: ['404 气球', '404 balloon', 'Ballon 404', '404-Ballon', 'Balão 404'],
  board: ['弹窗滑板', 'Pop-up board', 'Planche pop-up', 'Pop-up-Brett', 'Prancha pop-up'],
  big: ['放大到 160%', 'Zoom to 160%', 'Zoom à 160 %', 'Zoom auf 160 %', 'Zoom de 160%'],
  small: ['缩小到 55%', 'Zoom to 55%', 'Zoom à 55 %', 'Zoom auf 55 %', 'Zoom de 55%'],
};
const DOES: Record<string, Five> = {
  confetti: ['砰的一声，彩纸满天飞', 'Bang, and paper flies everywhere', 'Bang ! Des confettis partout', 'Knall, und überall fliegt Papier', 'Bum! Papel para todo lado'],
  rocket: ['连放三朵，整个房间都看得到', 'Three of them, for the whole room to see', 'Trois fusées, visibles de toute la salle', 'Drei Stück, der ganze Raum sieht sie', 'Três de uma vez, a sala toda vê'],
  soap: ['走到哪里，泡泡冒到哪里', 'Bubbles wherever you go', 'Des bulles partout où vous passez', 'Blasen, wohin du auch gehst', 'Bolhas por onde você passar'],
  trail: ['走过的地方留下一道彩虹', 'You leave a rainbow behind you', 'Vous laissez un arc-en-ciel derrière vous', 'Du ziehst einen Regenbogen hinter dir her', 'Você deixa um arco-íris para trás'],
  balloon: ['跳得更高，再慢慢飘下来', 'Jump higher and float back down', 'Sautez plus haut et redescendez en flottant', 'Höher springen und sanft herabschweben', 'Pule mais alto e desça flutuando'],
  board: ['踩着弹窗滑，快一半', 'Ride a pop-up, half as fast again', 'Glissez sur un pop-up, moitié plus vite', 'Auf einem Pop-up gleiten, anderthalbmal so schnell', 'Deslize num pop-up, 50% mais rápido'],
  big: ['变成大块头', 'You become a giant', 'Vous devenez un géant', 'Du wirst riesig', 'Você vira um gigante'],
  small: ['变成小不点', 'You become tiny', 'Vous devenez minuscule', 'Du wirst winzig', 'Você fica minúsculo'],
};
/** What each thing that a game counts is called. `{n}` is by how many hundredths. */
const STATS: Record<StatId, Five> = {
  health: ['生命 +{n}%', 'Health +{n}%', 'Vie +{n} %', 'Leben +{n} %', 'Vida +{n}%'], speed: ['移动 +{n}%', 'Speed +{n}%', 'Vitesse +{n} %', 'Tempo +{n} %', 'Velocidade +{n}%'],
  damage: ['伤害 +{n}%', 'Damage +{n}%', 'Dégâts +{n} %', 'Schaden +{n} %', 'Dano +{n}%'], cooldown: ['技能恢复快 {n}%', 'Skills recharge {n}% faster', 'Recharge {n} % plus rapide', 'Fähigkeiten laden {n} % schneller', 'Recarga {n}% mais rápida'],
  reach: ['捡东西的范围 +{n}%', 'Pick-up range +{n}%', 'Portée de ramassage +{n} %', 'Sammelweite +{n} %', 'Alcance de coleta +{n}%'],
  drop: ['掉落机会 +{n}%', 'Drop chance +{n}%', 'Chance de butin +{n} %', 'Beutechance +{n} %', 'Chance de itens +{n}%'], rare: ['好东西的机会 +{n}%', 'Chance of rare finds +{n}%', 'Chance de trouvailles rares +{n} %', 'Chance auf Seltenes +{n} %', 'Chance de raros +{n}%'],
  heal: ['快倒下时自动贴上，回一点生命', 'Sticks on by itself when you are nearly down and heals a little', 'Se colle tout seul quand la vie est basse et soigne un peu', 'Klebt sich an, wenn es knapp wird, und heilt etwas', 'Cola sozinho quando a vida acaba e cura um pouco'],
  again: ['第一次用技能后，下一次恢复快一倍', 'After your first skill, the next one is ready twice as fast', 'Après la première compétence, la suivante revient deux fois plus vite', 'Nach der ersten Fähigkeit lädt die nächste doppelt so schnell', 'Depois da primeira habilidade, a próxima volta duas vezes mais rápido'],
  reroll: ['升级时多换一批', 'One more redraw when you level up', 'Un tirage de plus à la montée de niveau', 'Beim Aufstieg einmal mehr neu ziehen', 'Mais uma troca ao subir de nível'],
};
const SAYS = {
  food: ['食品', 'Food', 'À manger', 'Essen', 'Comida'], item: ['物品', 'Supplies', 'Matériel', 'Ausrüstung', 'Equipamento'], charm: ['挂件', 'Charm', 'Breloque', 'Anhänger', 'Pingente'], charms: ['挂件', 'Charms', 'Breloques', 'Anhänger', 'Pingentes'],
  pack: ['带什么', 'Take along', 'À emporter', 'Mitnehmen', 'Levar'], packFor: ['带去 {name}', 'For {name}', 'Pour {name}', 'Für {name}', 'Para {name}'], nothing: ['不带', 'Nothing', 'Rien', 'Nichts', 'Nada'], noUse: ['这款用不上', 'No use in this game', 'Inutile dans ce jeu', 'Hier ohne Wirkung', 'Sem efeito neste jogo'],
  oneRound: ['管一局', 'for one round', 'pour une partie', 'für eine Runde', 'por uma partida'], worn: ['戴着就有用，不会用掉', 'works while you wear it, never used up', 'actif tant que vous la portez', 'wirkt, solange du ihn trägst', 'vale enquanto você usa'],
  helped: ['带了东西打的', 'Played with something from the shop', 'Joué avec un objet de la boutique', 'Mit etwas aus dem Laden gespielt', 'Jogado com algo da loja'],
  room: ['房间', 'Room', 'Salon', 'Raum', 'Sala'],
  countsOn: ['算', 'Counts', 'Compte', 'Zählt', 'Vale'],
  countsOff: ['不算', 'Does not count', 'Ne compte pas', 'Zählt nicht', 'Não vale'],
  roomLine: ['由你开局时，大家带的东西算不算', 'Whether what everybody brings counts when you start the round', 'Ce que chacun apporte compte-t-il quand vous lancez la partie ?', 'Ob zählt, was alle mitbringen, wenn du die Runde startest', 'Se vale o que cada um traz quando você começa a partida'],
  packLine: ['食品和物品用一局少一个，和朋友对打时不算', 'Food and supplies are used up in a round. Nothing counts when friends play against each other', 'Nourriture et matériel servent une partie. Rien ne compte entre amis adverses', 'Essen und Ausrüstung halten eine Runde. Gegeneinander zählt nichts davon', 'Comida e equipamento duram uma partida. Nada vale em duelos entre amigos'], toShop: ['去买', 'Buy more', 'Acheter', 'Kaufen', 'Comprar'], eats: ['吃的', 'Food', 'À manger', 'Essen', 'Comida'],
  coins: ['{n} 字节币', '{n} Bytes', '{n} Bytes', '{n} Bytes', '{n} Bytes'], cookies: ['{n} Cookie', '{n} Cookies', '{n} Cookies', '{n} Cookies', '{n} Cookies'],
  tool: ['道具两个', 'Two gadgets', 'Deux gadgets', 'Zwei Gadgets', 'Dois itens'], drink: ['饮料一杯', 'A drink', 'Une boisson', 'Ein Getränk', 'Uma bebida'], wear: ['一件新装扮', 'Something new to wear', 'Une nouvelle tenue', 'Etwas Neues zum Anziehen', 'Uma peça nova'],
  jackpot: ['大奖：珍稀装扮加 {n} 字节币', 'Jackpot: a rare item and {n} Bytes', 'Gros lot : une pièce rare et {n} Bytes', 'Hauptgewinn: ein seltenes Stück und {n} Bytes', 'Prêmio máximo: peça rara e {n} Bytes'],
  odds: ['中奖几率', 'Your chances', 'Vos chances', 'Deine Chancen', 'Suas chances'],
  tiers: ['装扮里普通占 {a}%，精致 {b}%，珍稀 {c}%，不会转到已经有的', 'Of the clothes {a}% are common, {b}% fine, {c}% rare, and never one you have', 'Tenues : {a} % communes, {b} % soignées, {c} % rares, jamais en double', 'Kleidung: {a} % einfach, {b} % fein, {c} % selten, nie doppelt', 'Roupas: {a}% comuns, {b}% finas, {c}% raras, nunca repetidas'],
  tickets: ['奖券 {n} 张', 'Tickets: {n}', 'Tickets : {n}', 'Lose: {n}', 'Bilhetes: {n}'],
  next: ['每天送一张，每打完 {r} 局再送一张，还差 {n} 局', 'One a day, and one for every {r} rounds you finish. {n} to go', 'Un par jour, et un toutes les {r} parties terminées. Encore {n}', 'Jeden Tag eins, und eins für je {r} beendete Runden. Noch {n}', 'Um por dia, e mais um a cada {r} partidas. Faltam {n}'],
  none: ['奖券用完了。再打完 {n} 局就有一张，明天也会送', 'No tickets left. Finish {n} more rounds, or come back tomorrow', 'Plus de tickets. Encore {n} parties, ou revenez demain', 'Keine Lose mehr. Noch {n} Runden, oder komm morgen wieder', 'Sem bilhetes. Jogue mais {n} partidas ou volte amanhã'],
  spin: ['转一下', 'Spin', 'Lancer', 'Drehen', 'Girar'], again: ['再转一次', 'Spin again', 'Relancer', 'Noch einmal', 'Girar de novo'], spinning: ['在转了…', 'Round it goes…', 'Ça tourne…', 'Es dreht sich…', 'Girando…'],
  inMirror: ['归你了。在试衣间里随时能换', 'It is yours. Change it in the fitting room at any time', 'C’est à vous. Changez en cabine quand vous voulez', 'Es gehört dir. In der Umkleide kannst du es jederzeit wechseln', 'É seu. Troque no provador quando quiser'],
  inHand: ['带在身上了，回到大厅随时能用', 'You carry it now, for whenever you like in the hall', 'Vous l’avez sur vous, à utiliser dans la salle', 'Du hast es dabei, für jederzeit in der Halle', 'Está com você, use no salão quando quiser'],
  atBar: ['去吧台领，不用付钱', 'Pick it up at the bar for free', 'À retirer gratuitement au bar', 'Hol es dir umsonst an der Bar', 'Retire de graça no bar'], free: ['免费 ×{n}', 'Free ×{n}', 'Gratuit ×{n}', 'Gratis ×{n}', 'Grátis ×{n}'],
  inPurse: ['已经到账', 'Already in your purse', 'Déjà dans votre bourse', 'Schon in deiner Börse', 'Já está na sua carteira'],
  instead: ['装扮已经集齐，换成 {n} 字节币', 'You have everything there is to wear, so here are {n} Bytes', 'Vous avez déjà toutes les tenues : voici {n} Bytes', 'Du hast schon alles, dafür gibt es {n} Bytes', 'Você já tem tudo, então leva {n} Bytes'],
  putOn: ['穿上', 'Put it on', 'Mettre', 'Anziehen', 'Vestir'], takeOff: ['脱下', 'Take it off', 'Enlever', 'Ausziehen', 'Tirar'],
  first: ['送你 {n} 张奖券，去最里面的转盘试试', 'Here are {n} tickets. Try the wheel at the far end', 'Voici {n} tickets. Essayez la roue au fond', 'Hier sind {n} Lose. Probier das Glücksrad ganz hinten', 'Aqui estão {n} bilhetes. Tente a roleta lá no fundo'],
  daily: ['今天的奖券到了', 'Today’s ticket is here', 'Votre ticket du jour est arrivé', 'Dein heutiges Los ist da', 'O bilhete de hoje chegou'], earned: ['又得了 {n} 张奖券', 'New tickets: {n}', 'Nouveaux tickets : {n}', 'Neue Lose: {n}', 'Novos bilhetes: {n}'],
  friend: ['{name} 转到了 {what}', '{name} won: {what}', '{name} a gagné : {what}', '{name} hat gewonnen: {what}', '{name} ganhou: {what}'],
  shop: ['礼品服装店', 'Gifts & Clothes', 'Cadeaux et habits', 'Geschenke & Mode', 'Presentes e roupas'], gadgets: ['道具', 'Gadgets', 'Gadgets', 'Gadgets', 'Itens'], outfits: ['装扮', 'Outfits', 'Tenues', 'Outfits', 'Visual'],
  take: ['带上这个', 'Take this one', 'Prendre', 'Mitnehmen', 'Levar'], taken: ['带上了：{what}', 'You carry: {what}', 'Vous avez pris : {what}', 'Du hast dabei: {what}', 'Você leva: {what}'], atHand: ['已经带着', 'you carry it', 'sur vous', 'hast du dabei', 'está com você'], has: ['已有', 'Yours', 'À vous', 'Deins', 'Seu'],
  noTool: ['身上没有道具，去礼品服装店看看', 'You carry no gadget. The gift and clothes shop sells them', 'Aucun gadget. La boutique de cadeaux en vend', 'Du hast kein Gadget. Im Geschenkeladen gibt es welche', 'Você não tem itens. A loja de presentes vende'], buy: ['买', 'Buy', 'Acheter', 'Kaufen', 'Comprar'],
  secs: ['{s} 秒', '{s} seconds', '{s} secondes', '{s} Sekunden', '{s} segundos'],
  tooFew: ['还差 {n} 字节币', '{n} Bytes short', 'Il manque {n} Bytes', 'Es fehlen {n} Bytes', 'Faltam {n} Bytes'], bought: ['买好了', 'It is yours', 'C’est à vous', 'Gehört dir', 'É seu'],
  who: ['动物', 'Animal', 'Animal', 'Tier', 'Bicho'], hat: ['帽子', 'Head', 'Tête', 'Kopf', 'Cabeça'], face: ['脸上', 'Face', 'Visage', 'Gesicht', 'Rosto'], neck: ['脖子', 'Neck', 'Cou', 'Hals', 'Pescoço'], coat: ['衣服', 'Clothes', 'Habits', 'Kleider', 'Roupa'], back: ['背后', 'Back', 'Dos', 'Rücken', 'Costas'], pal: ['跟班', 'Pal', 'Ami', 'Begleiter', 'Amigo'],
  bare: ['什么都不戴', 'Nothing', 'Rien', 'Nichts', 'Nada'], bareLine: ['这里先空着', 'Leave this empty', 'Ne rien mettre ici', 'Hier bleibt es leer', 'Deixar vazio'],
  tier0: ['普通', 'Common', 'Commun', 'Einfach', 'Comum'], tier1: ['精致', 'Fine', 'Soigné', 'Fein', 'Fino'], tier2: ['珍稀', 'Rare', 'Rare', 'Selten', 'Raro'],
  mine: ['已经是你的', 'Yours', 'À vous', 'Gehört dir', 'É seu'], wears: ['穿着', 'On', 'Porté', 'An', 'Em uso'], purse: ['你有 {n}', 'you have {n}', 'vous avez {n}', 'du hast {n}', 'você tem {n}'],
} satisfies Record<string, Five>;
export type Says = keyof typeof SAYS;
const at = (f: Five): string => f[ORDER.indexOf(prefs.lang)];
const fill = (text: string, what: Record<string, string | number>): string => text.replace(/\{(\w+)\}/g, (all, k) => String(what[k] ?? all));
export const say = (k: Says, what: Record<string, string | number> = {}): string => fill(at(SAYS[k]), what);
export const nameOf = (id: string): string => (NAMES[id] ? at(NAMES[id]) : id);
/** What it does, in the hall or in a game. */
export function doesOf(id: string): string {
  if (DOES[id]) return at(DOES[id]);
  const gives = Object.entries(goodOf(id)?.gives ?? {}) as [StatId, number][];
  return gives.map(([k, n]) => fill(at(STATS[k]), { n: Math.round(n * 100) })).join(prefs.lang === 'zh' ? '，' : ', ');
}
/** For the tests: whatever has no name, or not in all languages. */
export const nameless = (ids: string[]): string[] => ids.filter((id) => NAMES[id]?.length !== 5 || NAMES[id].some((n) => !n));
