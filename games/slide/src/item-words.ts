// Names and texts of the guns, the items and what lies on the road, in five languages. Items are called as in the popup tide.
import type { FindId, GunId, UpId } from './data';

export interface ItemWords { guns: Record<GunId, [name: string, about: string]>; ups: Record<UpId, [name: string, about: string]>; finds: Record<FindId, string> }

export const ITEMS: Record<'zh' | 'en' | 'fr' | 'de' | 'pt', ItemWords> = {
  zh: {
    guns: {
      pistol: ['Ping 手枪', '直直地连发，打得远'], spread: ['粘贴霰弹', '一次五张纸，扇形散开'], dart: ['光标飞镖', '飞出去再飞回来，两趟都伤怪'], loadBeam: ['加载条光束', '一条光，整条线上的怪一起烧'], rocket: ['DDoS 火箭筒', '打中就炸开一片'],
      lagGun: ['卡顿枪', '打中的怪会变慢'], webCrawler: ['网络爬虫', '自己拐弯去追怪'], scrollSaw: ['滚动条电锯', '大锯片在路边来回弹，全部穿透'], pinMine: ['置顶图钉', '扔到前面等着，踩到就炸'], wifiRouter: ['Wi-Fi 路由器', '信号越扩越宽，把怪推开'],
      massMail: ['群发邮件枪', '信封打中后散成三封小信'], endless: ['无限滚动冲锋枪', '射速很快，子弹左右摆'], magnifier: ['放大镜步枪', '又慢又重，一枪穿过六个'], firewall: ['防火墙喷枪', '点着怪，烧上两秒多'], flooder: ['洪水机枪', '近处一大片水，把怪往后冲'],
      copyPaste: ['复制粘贴双枪', '两发一对，打中再复制一发'], capsLock: ['大写锁定手枪', '每三发有一发特别大'],
    },
    ups: {
      damage: ['大字号', '所有武器伤害 +18%'], haste: ['超频', '射速 +15%'], crit: ['深色模式', '12% 几率打出 2.2 倍伤害'], multi: ['多开标签页', '武器左右各多一发小子弹'], range: ['宽屏', '射程 +15%，多穿一个怪'], shareBtn: ['转发按钮', '倒下的怪有 20% 几率炸开'], fanCount: ['粉丝数', '每清 25 个怪伤害 +1%，最多 +30%'], dockStation: ['扩展坞', '多带一把武器'], forceQuit: ['强制关闭', '血少于 15% 的怪一打就倒'],
      maxHp: ['清缓存', '生命上限 +20，回 40'], regen: ['自动保存', '每秒回 0.8 生命'], recycleBin: ['回收站', '清掉的怪有 5% 几率回 1 点生命'], backupDisk: ['备份盘', '倒下时以 60% 生命站起来，一次'], hotKey: ['快捷键', '队友武器伤害 +35%'], saleCode: ['优惠券', '前面的卡片和付费墙薄 20%'], deskLink: ['桌面快捷方式', '绝活快 25%'], forYou: ['算法推荐', '升级需要的怪少四分之一'],
      speed: ['5G 信号', '左右移动快 18%'], twoFactor: ['双重验证', '每 12 秒挡一次伤害，两件 6 秒'], highPing: ['高延迟', '怪慢 10%'], passLock: ['密码锁', '受到的伤害 -10%'], sandBox: ['沙盒', '障碍和首领的招数伤害 -25%'], dodge: ['无痕模式', '10% 几率躲开伤害'], magnet: ['磁力链接', '路上的道具自己飞过来'], muteKey: ['静音键', '受伤时震开身边的怪'], cashBack: ['返现链接', '怪掉的字节 +25%'],
    },
    finds: { patch: '生命 +25', coffee: '射速 +50%', copy: '双倍子弹', ghost: '隐身', freeze: '全部定格', clear: '清空屏幕', update: '升一级' },
  },
  en: {
    guns: {
      pistol: ['Ping pistol', 'Fires straight and far'], spread: ['Paste shotgun', 'Five sheets at once, in a fan'], dart: ['Cursor dart', 'Flies out and back and hurts both ways'], loadBeam: ['Loading beam', 'Burns everything in one line'], rocket: ['DDoS launcher', 'Blows up where it hits'],
      lagGun: ['Lag gun', 'Slows what it hits'], webCrawler: ['Web crawler', 'Turns to chase foes by itself'], scrollSaw: ['Scrollbar saw', 'A big blade that bounces off the edges'], pinMine: ['Pinned post', 'Waits on the road and blows up'], wifiRouter: ['Wi-Fi router', 'Widening waves that push foes away'],
      massMail: ['Mass mail gun', 'A letter that splits into three'], endless: ['Endless scroll SMG', 'Very fast, its shots weave'], magnifier: ['Magnifier rifle', 'Slow and heavy, goes through six'], firewall: ['Firewall torch', 'Sets foes on fire'], flooder: ['Flood gun', 'A wide spray that washes foes back'],
      copyPaste: ['Copy & paste pair', 'Shots in pairs, each hit makes a copy'], capsLock: ['Caps Lock pistol', 'Every third shot is a big one'],
    },
    ups: {
      damage: ['Large print', 'All weapons hurt 18% more'], haste: ['Overclock', 'Fire 15% faster'], crit: ['Dark mode', '12% chance to hit 2.2 times as hard'], multi: ['Too many tabs', 'A small extra shot on each side'], range: ['Wide screen', '15% more range, through one more foe'], shareBtn: ['Share button', 'Beaten foes have a 20% chance to burst'], fanCount: ['Follower count', '1% more damage per 25 foes, up to 30%'], dockStation: ['Docking station', 'Carry one more weapon'], forceQuit: ['Force quit', 'A hit closes foes below 15% health'],
      maxHp: ['Clear cache', 'Max health +20, heals 40'], regen: ['Autosave', 'Heals 0.8 health a second'], recycleBin: ['Recycle bin', '5% of beaten foes heal 1 health'], backupDisk: ['Backup disk', 'Get back up once with 60% health'], hotKey: ['Hotkey', 'Weapons of friends hurt 35% more'], saleCode: ['Coupon code', 'Cards and paywalls ahead are 20% thinner'], deskLink: ['Desktop shortcut', 'Gifts come back 25% faster'], forYou: ['For you page', 'Level up with a quarter fewer foes'],
      speed: ['5G signal', 'Slide 18% faster'], twoFactor: ['Two-step login', 'Blocks a hit every 12 s, with two every 6 s'], highPing: ['High ping', 'Foes are 10% slower'], passLock: ['Password lock', 'Take 10% less damage'], sandBox: ['Sandbox', 'Obstacles and boss tricks hurt 25% less'], dodge: ['Incognito', '10% chance to dodge a hit'], magnet: ['Magnet link', 'Things on the road fly to you'], muteKey: ['Mute key', 'When hit, foes close by are thrown back'], cashBack: ['Cashback link', 'Foes drop 25% more bytes'],
    },
    finds: { patch: 'Health +25', coffee: 'Fire rate +50%', copy: 'Double shots', ghost: 'Invisible', freeze: 'All frozen', clear: 'Screen cleared', update: 'Level up' },
  },
  fr: {
    guns: {
      pistol: ['Pistolet Ping', 'Tire droit et loin'], spread: ['Fusil Coller', 'Cinq feuilles à la fois, en éventail'], dart: ['Fléchette curseur', 'Part et revient, blesse à l’aller et au retour'], loadBeam: ['Rayon de chargement', 'Brûle tout sur une ligne'], rocket: ['Lance-DDoS', 'Explose à l’impact'],
      lagGun: ['Pistolet à lag', 'Ralentit ce qu’il touche'], webCrawler: ['Robot d’indexation', 'Tourne et suit les ennemis tout seul'], scrollSaw: ['Scie de défilement', 'Une grande lame qui rebondit sur les bords'], pinMine: ['Post épinglé', 'Attend sur la route puis explose'], wifiRouter: ['Routeur Wi-Fi', 'Des ondes qui s’élargissent et repoussent'],
      massMail: ['Pistolet à publipostage', 'Une lettre qui se divise en trois'], endless: ['Mitraillette sans fin', 'Très rapide, ses tirs ondulent'], magnifier: ['Fusil loupe', 'Lent et lourd, traverse six ennemis'], firewall: ['Torche pare-feu', 'Met le feu aux ennemis'], flooder: ['Pistolet flood', 'Un large jet qui repousse'],
      copyPaste: ['Duo copier-coller', 'Tirs par paires, chaque impact fait une copie'], capsLock: ['Pistolet Verr. Maj', 'Un tir sur trois est énorme'],
    },
    ups: {
      damage: ['Gros caractères', 'Toutes les armes : dégâts +18 %'], haste: ['Surcadençage', 'Tir 15 % plus rapide'], crit: ['Mode sombre', '12 % de chances de frapper 2,2 fois plus fort'], multi: ['Trop d’onglets', 'Un petit tir de plus de chaque côté'], range: ['Écran large', 'Portée +15 %, traverse un ennemi de plus'], shareBtn: ['Bouton partager', 'Un ennemi battu explose dans 20 % des cas'], fanCount: ['Nombre d’abonnés', 'Dégâts +1 % tous les 25 ennemis, 30 % au plus'], dockStation: ['Station d’accueil', 'Une arme de plus'], forceQuit: ['Forcer à quitter', 'Ferme d’un coup sous 15 % de vie'],
      maxHp: ['Vider le cache', 'Vie maximale +20, soigne 40'], regen: ['Sauvegarde auto', 'Soigne 0,8 de vie par seconde'], recycleBin: ['Corbeille', '5 % des ennemis battus soignent 1 de vie'], backupDisk: ['Disque de secours', 'Vous relève une fois avec 60 % de vie'], hotKey: ['Raccourci clavier', 'Armes des amis : dégâts +35 %'], saleCode: ['Code promo', 'Cartes et murs à venir 20 % plus minces'], deskLink: ['Raccourci bureau', 'Dons 25 % plus fréquents'], forYou: ['Page « Pour toi »', 'Un quart d’ennemis en moins par niveau'],
      speed: ['Signal 5G', 'Glisse 18 % plus rapide'], twoFactor: ['Double authentification', 'Bloque un coup toutes les 12 s, puis 6 s'], highPing: ['Ping élevé', 'Ennemis 10 % plus lents'], passLock: ['Mot de passe', 'Dégâts subis -10 %'], sandBox: ['Bac à sable', 'Obstacles et coups du boss : -25 %'], dodge: ['Navigation privée', '10 % de chances d’éviter un coup'], magnet: ['Lien magnet', 'Les objets de la route volent vers vous'], muteKey: ['Touche muet', 'Touché, vous repoussez les ennemis proches'], cashBack: ['Lien cashback', 'Les ennemis lâchent 25 % d’octets en plus'],
    },
    finds: { patch: 'Vie +25', coffee: 'Cadence +50 %', copy: 'Tirs doublés', ghost: 'Invisible', freeze: 'Tout est gelé', clear: 'Écran vidé', update: 'Niveau +1' },
  },
  de: {
    guns: {
      pistol: ['Ping-Pistole', 'Schießt gerade und weit'], spread: ['Einfüge-Flinte', 'Fünf Blätter auf einmal, im Fächer'], dart: ['Cursor-Pfeil', 'Fliegt hin und zurück und trifft zweimal'], loadBeam: ['Ladebalken-Strahl', 'Verbrennt alles in einer Linie'], rocket: ['DDoS-Werfer', 'Explodiert, wo er trifft'],
      lagGun: ['Lag-Pistole', 'Bremst, was sie trifft'], webCrawler: ['Web-Crawler', 'Jagt Gegnern von selbst nach'], scrollSaw: ['Scrollbalken-Säge', 'Ein großes Blatt, das am Rand abprallt'], pinMine: ['Angepinnter Post', 'Wartet auf der Straße und explodiert'], wifiRouter: ['WLAN-Router', 'Wellen, die breiter werden und wegstoßen'],
      massMail: ['Serienmail-Pistole', 'Ein Brief, der in drei zerfällt'], endless: ['Endlos-MP', 'Sehr schnell, die Schüsse schlängeln sich'], magnifier: ['Lupen-Gewehr', 'Langsam und schwer, geht durch sechs'], firewall: ['Firewall-Fackel', 'Setzt Gegner in Brand'], flooder: ['Flut-Spritze', 'Breiter Strahl, der Gegner zurückspült'],
      copyPaste: ['Kopier-Duo', 'Schüsse im Paar, jeder Treffer macht eine Kopie'], capsLock: ['Feststell-Pistole', 'Jeder dritte Schuss ist riesig'],
    },
    ups: {
      damage: ['Großdruck', 'Alle Waffen: 18 % mehr Schaden'], haste: ['Übertaktet', '15 % schneller feuern'], crit: ['Dunkelmodus', '12 % Chance auf 2,2-fachen Schaden'], multi: ['Zu viele Tabs', 'Ein kleiner Schuss mehr auf jeder Seite'], range: ['Breitbild', '15 % mehr Reichweite, ein Gegner mehr'], shareBtn: ['Teilen-Knopf', 'Besiegte Gegner platzen mit 20 % Chance'], fanCount: ['Followerzahl', '1 % mehr Schaden je 25 Gegner, bis 30 %'], dockStation: ['Dockingstation', 'Eine Waffe mehr tragen'], forceQuit: ['Sofort beenden', 'Treffer schließt Gegner unter 15 % Leben'],
      maxHp: ['Cache leeren', 'Maximales Leben +20, heilt 40'], regen: ['Autospeichern', 'Heilt 0,8 Leben pro Sekunde'], recycleBin: ['Papierkorb', '5 % der besiegten Gegner heilen 1 Leben'], backupDisk: ['Backup-Platte', 'Einmal mit 60 % Leben wieder aufstehen'], hotKey: ['Tastenkürzel', 'Waffen der Freunde: 35 % mehr Schaden'], saleCode: ['Rabattcode', 'Karten und Paywalls voraus 20 % dünner'], deskLink: ['Desktop-Link', 'Gaben kommen 25 % schneller'], forYou: ['Für-dich-Seite', 'Ein Viertel weniger Gegner je Stufe'],
      speed: ['5G-Signal', '18 % schneller schieben'], twoFactor: ['Zwei-Faktor-Login', 'Blockt alle 12 s einen Treffer, dann alle 6 s'], highPing: ['Hoher Ping', 'Gegner 10 % langsamer'], passLock: ['Passwortschutz', '10 % weniger Schaden erleiden'], sandBox: ['Sandbox', 'Hindernisse und Boss-Tricks: 25 % weniger'], dodge: ['Inkognito', '10 % Chance, einem Treffer auszuweichen'], magnet: ['Magnet-Link', 'Dinge auf der Straße fliegen zu dir'], muteKey: ['Stummtaste', 'Bei einem Treffer fliegen nahe Gegner weg'], cashBack: ['Cashback-Link', 'Gegner lassen 25 % mehr Bytes fallen'],
    },
    finds: { patch: 'Leben +25', coffee: 'Feuertempo +50 %', copy: 'Doppelte Schüsse', ghost: 'Unsichtbar', freeze: 'Alles eingefroren', clear: 'Alles geräumt', update: 'Stufe +1' },
  },
  pt: {
    guns: {
      pistol: ['Pistola Ping', 'Atira reto e longe'], spread: ['Escopeta Colar', 'Cinco folhas de uma vez, em leque'], dart: ['Dardo de cursor', 'Vai e volta e fere nos dois sentidos'], loadBeam: ['Raio de carregamento', 'Queima tudo numa linha'], rocket: ['Lança-DDoS', 'Explode onde acerta'],
      lagGun: ['Arma de lag', 'Deixa lento quem ela acerta'], webCrawler: ['Rastreador web', 'Faz curva e persegue sozinho'], scrollSaw: ['Serra de rolagem', 'Lâmina grande que quica nas bordas'], pinMine: ['Post fixado', 'Espera na estrada e explode'], wifiRouter: ['Roteador Wi-Fi', 'Ondas que se abrem e empurram'],
      massMail: ['Pistola de spam', 'Uma carta que se divide em três'], endless: ['Submetralhadora infinita', 'Muito rápida, os tiros serpenteiam'], magnifier: ['Fuzil lupa', 'Lento e pesado, atravessa seis'], firewall: ['Tocha firewall', 'Põe fogo nos inimigos'], flooder: ['Pistola flood', 'Jato largo que empurra para trás'],
      copyPaste: ['Dupla copiar e colar', 'Tiros em par, cada acerto faz uma cópia'], capsLock: ['Pistola Caps Lock', 'Um tiro em cada três é enorme'],
    },
    ups: {
      damage: ['Letra grande', 'Todas as armas: dano +18%'], haste: ['Overclock', 'Atira 15% mais rápido'], crit: ['Modo escuro', '12% de chance de bater 2,2 vezes mais forte'], multi: ['Abas demais', 'Um tirinho a mais de cada lado'], range: ['Tela larga', 'Alcance +15%, atravessa mais um'], shareBtn: ['Botão compartilhar', 'Derrotados têm 20% de chance de explodir'], fanCount: ['Seguidores', 'Dano +1% a cada 25 inimigos, até 30%'], dockStation: ['Dock station', 'Leva mais uma arma'], forceQuit: ['Forçar saída', 'Um acerto fecha quem tem menos de 15% de vida'],
      maxHp: ['Limpar o cache', 'Vida máxima +20, cura 40'], regen: ['Salvar sozinho', 'Cura 0,8 de vida por segundo'], recycleBin: ['Lixeira', '5% dos derrotados curam 1 de vida'], backupDisk: ['Disco de backup', 'Levanta uma vez com 60% de vida'], hotKey: ['Atalho de teclado', 'Armas dos amigos: dano +35%'], saleCode: ['Cupom', 'Cartões e paywalls à frente 20% mais finos'], deskLink: ['Atalho na área', 'Dons voltam 25% mais rápido'], forYou: ['Página Para você', 'Um quarto a menos de inimigos por nível'],
      speed: ['Sinal 5G', 'Desliza 18% mais rápido'], twoFactor: ['Verificação em 2 etapas', 'Bloqueia um golpe a cada 12 s, depois 6 s'], highPing: ['Ping alto', 'Inimigos 10% mais lentos'], passLock: ['Senha forte', 'Sofre 10% menos dano'], sandBox: ['Sandbox', 'Obstáculos e golpes do chefe: -25%'], dodge: ['Aba anônima', '10% de chance de escapar de um golpe'], magnet: ['Link magnético', 'As coisas da estrada voam até você'], muteKey: ['Tecla mudo', 'Ao levar dano, empurra quem está perto'], cashBack: ['Link de cashback', 'Inimigos soltam 25% mais bytes'],
    },
    finds: { patch: 'Vida +25', coffee: 'Cadência +50%', copy: 'Tiros em dobro', ghost: 'Invisível', freeze: 'Tudo congelado', clear: 'Tela limpa', update: 'Nível +1' },
  },
};
