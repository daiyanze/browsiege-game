// Words of the shop: names of what only it brings along, a line on every thing, and what is around the shelves.
import type { GunKind } from './guns';
import type { Goods } from './shop';

export interface ShopWords {
  bytes: string; shop: string; open(s: number): string; buy: string; swap: string; owned: string; dear(n: number): string; ready: string; walk: string; tip: string;
  /** While the shop is shut: press B, or tap the button. */
  wait(s: number): string; earned(got: string, all: string): string;
  /** The keyboard, for the list of keys. */
  key: string; tap: string; fetch: [string, string];
  guns: Record<Extract<GunKind, 'capsLock' | 'copyPaste' | 'massMail' | 'endless' | 'magnifier' | 'cursor' | 'firewall' | 'flooder'>, string>;
  nade: string;
  about: Record<Goods, string>;
}

export const SHOP_WORDS: Record<'zh' | 'en' | 'fr' | 'de' | 'pt', ShopWords> = {
  zh: {
    bytes: '字节币', shop: '准备物资', open: (s) => `${s} 秒后开门`, buy: '买下', swap: '换成这个', owned: '已装备', dear: (n) => `还差 ${n} 字节币`, ready: '准备好了', walk: '关上商店', tip: '买了别的，前一件会全额退回',
    wait: (s) => `${s} 秒后开门`, earned: (g, a) => `这局捡到 ${g} 字节币，现在有 ${a}，下一局开局可以买武器。`,
    key: '开局打开或关上商店', tap: '商店', fetch: ['字节币', '丧尸倒地会掉，走近就能捡，下一局开局买武器'],
    guns: { capsLock: '大写锁定手枪', copyPaste: '复制粘贴双枪', massMail: '群发霰弹枪', endless: '无限滚动冲锋枪', magnifier: '放大镜步枪', cursor: '光标狙击枪', firewall: '防火墙连狙', flooder: '洪水机枪' }, nade: '报错手雷',
    about: { capsLock: '一发很重，能把丧尸推开，弹匣小', copyPaste: '两把一起打，打得快，拿着也跑得快', shotgun: '近处一打一片，远了没用', smg: '70 发弹匣，火力持续', endless: '射速最快，90 发弹匣', massMail: '连发的霰弹，守门口好用', magnifier: '比步枪打得远，也打得准', cursor: '一枪一个，打得最远，但怕被围', firewall: '连发的狙击枪，每发都很重', flooder: '150 发不用停，拿着走得慢', lagGun: '打中的丧尸会变慢', dart: '飞出去再飞回来，两趟都伤人', rocket: '爆炸会伤到一片，也会炸飞它们', loadBeam: '一条直线上的全部打穿', pinMine: '放在地上，丧尸踩到就炸', webCrawler: '放出爬虫，自己去找丧尸咬', hammer: '抡一圈，身边的全部砸开', scrollSaw: '贴身锯，伤害很高', shield: '两面盾绕着你转，撞开靠近的', wifiRouter: '一圈信号，把身边的全部推开', freeze: '道具，冻住身边一圈丧尸', wall: '道具，一道 7 秒的火墙', nade: '道具，扔出去炸开一片' },
  },
  en: {
    bytes: 'bytes', shop: 'Gear up', open: (s) => `Door opens in ${s} s`, buy: 'Buy', swap: 'Swap for this', owned: 'Equipped', dear: (n) => `${n} bytes short`, ready: 'I’m ready', walk: 'Close shop', tip: 'Buy something else and you get the full price back',
    wait: (s) => `Door opens in ${s} s`, earned: (g, a) => `You picked up ${g} bytes and now have ${a}. Spend them before the next round.`,
    key: 'open or close the shop before a round', tap: 'Shop', fetch: ['Bytes', 'fall from zombies, walk close to pick them up and buy guns before the next round'],
    guns: { capsLock: 'Caps Lock pistol', copyPaste: 'Copy & paste pair', massMail: 'Mass mail shotgun', endless: 'Endless scroll SMG', magnifier: 'Magnifier rifle', cursor: 'Cursor sniper', firewall: 'Firewall marksman', flooder: 'Flood machine gun' }, nade: 'Error grenade',
    about: { capsLock: 'Heavy shots that push zombies back, small magazine', copyPaste: 'Two at once, fast to shoot and to carry', shotgun: 'Hits a crowd up close, useless from afar', smg: '70 rounds before a reload', endless: 'Fires fastest, 90 rounds', massMail: 'A shotgun that keeps firing, good at doors', magnifier: 'Shoots farther and straighter than the rifle', cursor: 'One shot each, longest range, weak when surrounded', firewall: 'A sniper that keeps firing, every shot heavy', flooder: '150 rounds without a stop, but you walk slowly', lagGun: 'Slows every zombie it hits', dart: 'Flies out and back and hurts both ways', rocket: 'Blows up a crowd and throws it back', loadBeam: 'Goes through everyone in a line', pinMine: 'Lies on the floor and blows up when stepped on', webCrawler: 'Lets out crawlers that find and bite zombies', hammer: 'One swing knocks everyone around you away', scrollSaw: 'A saw for close up, lots of damage', shield: 'Two shields circle you and push zombies off', wifiRouter: 'A ring of signal shoves everyone back', freeze: 'Item: freezes the zombies around you', wall: 'Item: a wall of fire for 7 seconds', nade: 'Item: throw it and it blows up a crowd' },
  },
  fr: {
    bytes: 'octets', shop: 'Équipement', open: (s) => `Ouverture dans ${s} s`, buy: 'Acheter', swap: 'Échanger', owned: 'Équipé', dear: (n) => `Il manque ${n} octets`, ready: 'C’est bon', walk: 'Fermer', tip: 'Si vous changez d’avis, le prix est rendu en entier',
    wait: (s) => `Ouverture dans ${s} s`, earned: (g, a) => `Vous avez ramassé ${g} octets et en avez ${a}. À dépenser avant la prochaine partie.`,
    key: 'ouvrir ou fermer la boutique avant une partie', tap: 'Boutique', fetch: ['Octets', 'tombent des zombies, approchez-vous pour les ramasser et acheter des armes à la partie suivante'],
    guns: { capsLock: 'Pistolet Verr. Maj', copyPaste: 'Duo copier-coller', massMail: 'Pompe à publipostage', endless: 'Mitraillette sans fin', magnifier: 'Fusil loupe', cursor: 'Sniper curseur', firewall: 'Sniper pare-feu', flooder: 'Mitrailleuse flood' }, nade: 'Grenade erreur',
    about: { capsLock: 'Tirs lourds qui repoussent, petit chargeur', copyPaste: 'Deux à la fois, tir rapide, léger', shotgun: 'Touche un groupe de près, inutile de loin', smg: '70 balles avant de recharger', endless: 'Le tir le plus rapide, 90 balles', massMail: 'Un fusil à pompe en rafale, idéal aux portes', magnifier: 'Tire plus loin et plus droit que le fusil', cursor: 'Un tir, un zombie, très loin, faible si encerclé', firewall: 'Un sniper en rafale, chaque tir est lourd', flooder: '150 balles sans pause, mais on marche lentement', lagGun: 'Ralentit chaque zombie touché', dart: 'Part et revient, blesse dans les deux sens', rocket: 'Explose et projette tout un groupe', loadBeam: 'Traverse tout le monde en ligne', pinMine: 'Posé au sol, explose quand on marche dessus', webCrawler: 'Lâche des robots qui vont mordre les zombies', hammer: 'Un coup écarte tous ceux qui vous entourent', scrollSaw: 'Une scie de près, gros dégâts', shield: 'Deux boucliers tournent et repoussent', wifiRouter: 'Un anneau de signal repousse tout le monde', freeze: 'Objet : gèle les zombies autour de vous', wall: 'Objet : un mur de feu pendant 7 secondes', nade: 'Objet : à lancer, explose dans un groupe' },
  },
  de: {
    bytes: 'Bytes', shop: 'Ausrüsten', open: (s) => `Tür öffnet in ${s} s`, buy: 'Kaufen', swap: 'Tauschen', owned: 'Ausgerüstet', dear: (n) => `${n} Bytes fehlen`, ready: 'Bereit', walk: 'Schließen', tip: 'Beim Umtausch gibt es den vollen Preis zurück',
    wait: (s) => `Tür öffnet in ${s} s`, earned: (g, a) => `${g} Bytes gesammelt, jetzt sind es ${a}. Gib sie vor der nächsten Runde aus.`,
    key: 'Laden vor der Runde öffnen oder schließen', tap: 'Laden', fetch: ['Bytes', 'fallen von Zombies, geh nah heran und kauf damit vor der nächsten Runde Waffen'],
    guns: { capsLock: 'Feststell-Pistole', copyPaste: 'Kopier-Duo', massMail: 'Serienmail-Flinte', endless: 'Endlos-MP', magnifier: 'Lupen-Gewehr', cursor: 'Cursor-Sniper', firewall: 'Firewall-Sniper', flooder: 'Flut-MG' }, nade: 'Fehler-Granate',
    about: { capsLock: 'Schwere Schüsse, die zurückstoßen, kleines Magazin', copyPaste: 'Zwei zugleich, schnell und leicht', shotgun: 'Trifft nah eine ganze Gruppe, fern nichts', smg: '70 Schuss bis zum Nachladen', endless: 'Schießt am schnellsten, 90 Schuss', massMail: 'Flinte mit Dauerfeuer, gut an Türen', magnifier: 'Schießt weiter und genauer als das Gewehr', cursor: 'Ein Schuss, ein Zombie, sehr weit, schwach im Gedränge', firewall: 'Sniper mit Dauerfeuer, jeder Schuss schwer', flooder: '150 Schuss ohne Pause, aber du gehst langsam', lagGun: 'Bremst jeden getroffenen Zombie', dart: 'Fliegt hin und zurück und trifft zweimal', rocket: 'Sprengt eine Gruppe und wirft sie zurück', loadBeam: 'Geht durch alle in einer Linie', pinMine: 'Liegt am Boden und explodiert beim Drauftreten', webCrawler: 'Crawler suchen und beißen Zombies selbst', hammer: 'Ein Schwung haut alle um dich herum weg', scrollSaw: 'Säge für ganz nah, viel Schaden', shield: 'Zwei Schilde kreisen und stoßen Zombies weg', wifiRouter: 'Ein Signalring stößt alle zurück', freeze: 'Gegenstand: friert Zombies um dich ein', wall: 'Gegenstand: 7 Sekunden Feuerwand', nade: 'Gegenstand: werfen, sprengt eine Gruppe' },
  },
  pt: {
    bytes: 'bytes', shop: 'Equipar', open: (s) => `A porta abre em ${s} s`, buy: 'Comprar', swap: 'Trocar por este', owned: 'Equipado', dear: (n) => `Faltam ${n} bytes`, ready: 'Tudo pronto', walk: 'Fechar loja', tip: 'Se trocar, o preço volta inteiro',
    wait: (s) => `A porta abre em ${s} s`, earned: (g, a) => `Você pegou ${g} bytes e agora tem ${a}. Gaste antes da próxima partida.`,
    key: 'abrir ou fechar a loja antes da partida', tap: 'Loja', fetch: ['Bytes', 'caem dos zumbis, chegue perto para pegar e compre armas antes da próxima partida'],
    guns: { capsLock: 'Pistola Caps Lock', copyPaste: 'Dupla copiar e colar', massMail: 'Espingarda de spam', endless: 'Submetralhadora infinita', magnifier: 'Fuzil lupa', cursor: 'Sniper cursor', firewall: 'Sniper firewall', flooder: 'Metralhadora flood' }, nade: 'Granada de erro',
    about: { capsLock: 'Tiros pesados que empurram, pente pequeno', copyPaste: 'Duas de uma vez, rápidas e leves', shotgun: 'Acerta um grupo de perto, inútil de longe', smg: '70 tiros antes de recarregar', endless: 'A que atira mais rápido, 90 tiros', massMail: 'Espingarda automática, boa em portas', magnifier: 'Atira mais longe e mais reto que o fuzil', cursor: 'Um tiro, um zumbi, muito longe, fraca se cercado', firewall: 'Sniper automático, todo tiro é pesado', flooder: '150 tiros sem parar, mas você anda devagar', lagGun: 'Deixa lento cada zumbi atingido', dart: 'Vai e volta e fere nos dois sentidos', rocket: 'Explode um grupo e joga todos para trás', loadBeam: 'Atravessa todos em linha', pinMine: 'Fica no chão e explode quando pisam', webCrawler: 'Solta robôs que acham e mordem zumbis', hammer: 'Um golpe afasta todos à sua volta', scrollSaw: 'Serra de perto, muito dano', shield: 'Dois escudos giram e empurram zumbis', wifiRouter: 'Um anel de sinal empurra todos', freeze: 'Item: congela os zumbis à sua volta', wall: 'Item: parede de fogo por 7 segundos', nade: 'Item: jogue e exploda um grupo' },
  },
};
