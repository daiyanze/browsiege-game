// Everything one can read, in five languages.
import type { NoSense } from '../../../shared/engine';
import type { Why } from '../../../shared/engine/lan';

/** The working title. It stands only here. */
export const NAME = { zh: '切横幅', other: 'Banner Slash' };

/** `[A]` is the key where a US keyboard has its A, `{menu}` a button of a gamepad, `{n}` is filled in. Those that begin with p are for the page on the phone. */
export interface Words {
  intro: string; start: string; hall: string; one: string; two: string; phone: string; keys: string; twoKeys: string; swipe: string; pad: string; swing: string; letter: string; paused: string; resume: string; again: string; back: string; soundOn: string; soundOff: string; wave: string; boss: string; perfect: string; good: string; missed: string; wrong: string; cutLetter: string; kept: string; row: string; won: string; lost: string; tie: string; winner: string; scan: string; scanHow: string; waiting: string; joined: string; joinedTwo: string; second: string; close: string; other: string; away: string; lostPhone: string; points: string; pTitle: string; pSay: string; pJoin: string; pConnecting: string; pReady: string; pLevel: string; pLevelled: string; pGo: string; pLost: string; pEnded: string; pSide: string; dont: string; gift: string; shield: string; blocked: string; news: string; light: string; dark: string; toLight: string; toDark: string; full: string; skip: string;
  /** Easy, normal, hard. What is new in each wave. Left and right. What the last page counts. What is in the letters. */
  levels: string[]; waves: string[]; sides: string[]; facts: string[]; letters: string[];
  why: Record<Why | Exclude<NoSense, 'unsupported'> | 'nosecure', string>;
}

const zh: Words = {
  intro: "你只想好好看一篇文章，广告横幅却一直飞过来。飞到框里时，顺着箭头一刀切开。", start: "开始", hall: "全部游戏", levels: ["轻松", "普通", "困难"], one: "一个人", two: "两人比分", phone: "用手机当刀", keys: "[W] [A] [S] [D] 或方向键，往箭头的方向切；[Esc] 暂停",
  twoKeys: "左边 [W] [A] [S] [D]，右边方向键；连上手机的那边用手机", swipe: "手指顺着箭头划，不用划在横幅上", pad: "{cross}、{lstick} 或四个键，往箭头的方向切；{menu} 暂停", swing: "横幅到框里时，顺着箭头挥手机", letter: "朋友的来信不要切", paused: "已暂停", resume: "继续", again: "再来一局", back: "返回开始页",
  soundOn: "打开声音", soundOff: "关掉声音", wave: "第 {n} 波", boss: "全屏广告！", waves: ["先左右", "上下也来了", "双层切两刀，转圈的会掉头", "灰色的等它加载完", "最后一波"], perfect: "正好", good: "切开", missed: "漏了", wrong: "切反了", cutLetter: "那是朋友的信", kept: "信收到了", row: "连切 {n}",
  won: "终于能好好看了", lost: "页面被广告占满了", tie: "打成平手", winner: "{n}赢了", sides: ["左边", "右边"], facts: ["得分", "切开", "正好", "最长连切", "漏掉", "切反"], scan: "用手机扫码", scanHow: "手机和电脑连同一个 Wi-Fi。扫码打开网页，允许使用动作传感器，手机就是你的刀。", waiting: "等手机连上……",
  joined: "手机已连上", joinedTwo: "两部手机都已连上", second: "第二个人也可以扫同一个码", close: "好了", other: "断开手机", away: "手机离开了。点亮手机，回到那个网页就能继续。", lostPhone: "手机断开了", points: "{n} 分", pTitle: "手机就是刀", pSay: "握紧手机，周围留出空间。浏览器会问能不能用动作传感器，请选“允许”。",
  pJoin: "连接并当刀用", pConnecting: "正在连接……", pReady: "已连上。手机上端对准大屏幕，按“对准”，再按“开始”。", pLevel: "对准屏幕，按一下", pLevelled: "对准了。觉得偏了就再按一次。", pGo: "开始 / 暂停", pLost: "连接断了，正在重连……", pEnded: "已和大屏幕断开。要继续玩，请重新连接。", pSide: "你在{n}",
  letters: ["周末吃饭吗？", "想你了", "生日快乐！", "到家说一声", "照片洗好了", "猫找到了", "谢谢你", "晚上打球吗", "给你留了蛋糕", "考过了！"], dont: "别切",
  gift: "小饼干", shield: "广告拦截器", blocked: "挡住了", light: "浅色", dark: "深色", toLight: "换成浅色背景", toDark: "换成深色背景",
  news: "转圈的横幅会掉头，灰色的等加载完才有箭头，广告拦截器能抵一次失误", full: "全屏广告", skip: "跳过",
  why: { solo: "", unsupported: "这个浏览器不能连接别的设备。", offline: "连不上配对服务，请检查网络后重试。", unknown: "大屏幕已经不在了，请重新扫码。", full: "已经有两部手机在用了。", closed: "现在不能连接。", game: "这个码是别的游戏的。", version: "两边的版本不一样，请都刷新网页。", blocked: "浏览器不允许访问本地网络，请在网站设置里打开。", hostblocked: "电脑上的浏览器不允许访问本地网络，请在地址栏左边的网站设置里打开。", unreachable: "连不到电脑。请确认是同一个 Wi-Fi，没有开 VPN。", denied: "没有得到传感器的允许。请重新打开网页，选“允许”。", none: "这台设备没有动作传感器。", busy: "传感器现在用不了。", nosecure: "要用 https 打开网页才能用传感器。" },
};
const en: Words = {
  intro: "All you want is to read one article, but banner ads keep flying in. When one fills the frame, cut it the way its arrow points.", start: "Start", hall: "All games", levels: ["Easy", "Normal", "Hard"], one: "One player",
  two: "Two, for points", phone: "Phone as blade", keys: "[W] [A] [S] [D] or the arrows to cut that way, [Esc] to pause", twoKeys: "Left: [W] [A] [S] [D], right: the arrows. A side with a phone uses the phone",
  swipe: "Swipe the way the arrow points, anywhere on the screen", pad: "{cross}, {lstick} or the four buttons to cut that way, {menu} to pause", swing: "Swing the phone the way the arrow points, when the banner fills the frame",
  letter: "Never cut a letter from a friend", paused: "Paused", resume: "Resume", again: "Play again", back: "Back to the start", soundOn: "Sound on", soundOff: "Sound off", wave: "Wave {n}", boss: "Full-screen ad!",
  waves: ["Left and right first", "Now up and down too", "Thick: two cuts. Circling: it turns", "Grey ones: wait until loaded", "The last wave"], perfect: "Perfect", good: "Cut", missed: "Missed", wrong: "Wrong way", cutLetter: "That was a letter",
  kept: "Letter received", row: "{n} in a row", won: "Finally, some reading", lost: "Ads all over the page", tie: "A draw", winner: "{n} wins", sides: ["Left", "Right"],
  facts: ["Points", "Cut", "Perfect", "Longest row", "Missed", "Wrong way"], scan: "Scan with your phone",
  scanHow: "Phone and computer on the same Wi-Fi. Scan, open the page and allow the motion sensors: the phone is your blade.", waiting: "Waiting for a phone…", joined: "The phone is connected",
  joinedTwo: "Both phones are connected", second: "A second player can scan the same code", close: "Done", other: "Disconnect phones", away: "The phone is away. Wake it up and go back to its page to go on.",
  lostPhone: "The phone is gone", points: "{n} points", pTitle: "Your phone is the blade", pSay: "Hold on tight and mind what is around you. The browser asks for the motion sensors: choose “Allow”.", pJoin: "Connect as a blade",
  pConnecting: "Connecting…", pReady: "Connected. Point the upper end at the big screen, press “Point”, then “Start”.", pLevel: "Point at the screen, then press", pLevelled: "Done. Press it again whenever it feels off.",
  pGo: "Start / pause", pLost: "The connection broke. Trying to come back…", pEnded: "Disconnected from the big screen. Connect again to go on.", pSide: "You are on the side: {n}",
  letters: ["Lunch on Sunday?", "Miss you", "Happy birthday!", "Text me when home", "Photos are ready", "We found the cat", "Thank you", "Up for a game?", "Saved you some cake", "I passed!"], dont: "Don’t cut", 
  gift: "Free cookie", shield: "Ad blocker", blocked: "Blocked", light: "Light", dark: "Dark", toLight: "Light background", toDark: "Dark background",
  news: "Circling banners turn around, grey ones show their arrow once loaded, an ad blocker makes up for one mistake", full: "Full-screen ad", skip: "Skip",
  why: { solo: "", unsupported: "This browser cannot connect to other devices.", offline: "The pairing service does not answer. Check the connection and try again.", unknown: "That screen is gone. Scan the code again.", full: "Two phones are in use already.", closed: "It cannot connect now.", game: "That code is for another game.", version: "The versions differ. Reload the page on both.", blocked: "The browser may not reach the local network. Allow it in the site settings.", hostblocked: "The browser on the computer may not reach the local network. Allow it in the site settings beside the address.", unreachable: "Cannot reach the computer. Be on the same Wi-Fi, without a VPN.", denied: "The sensors are not allowed. Open the page again and choose “Allow”.", none: "This device has no motion sensors.", busy: "The sensors cannot be used now.", nosecure: "The sensors need a page opened over https." },
};
const fr: Words = {
  intro: "Vous voulez juste lire un article, mais les bannières pleuvent. Quand l’une remplit le cadre, tranchez-la dans le sens de la flèche.", start: "Jouer", hall: "Tous les jeux", levels: ["Facile", "Normal", "Difficile"],
  one: "Un joueur", two: "Deux, aux points", phone: "Téléphone = lame", keys: "[W] [A] [S] [D] ou les flèches pour trancher dans ce sens, [Esc] pour la pause",
  twoKeys: "À gauche : [W] [A] [S] [D], à droite : les flèches. Un côté avec téléphone utilise le téléphone", swipe: "Glissez le doigt dans le sens de la flèche, n’importe où",
  pad: "{cross}, {lstick} ou les quatre boutons pour trancher, {menu} pour la pause", swing: "Donnez un coup de téléphone dans le sens de la flèche, quand la bannière remplit le cadre",
  letter: "Ne tranchez jamais la lettre d’un ami", paused: "Pause", resume: "Reprendre", again: "Rejouer", back: "Retour au début", soundOn: "Activer le son", soundOff: "Couper le son", wave: "Vague {n}",
  boss: "Pub plein écran !", waves: ["D’abord gauche et droite", "Et maintenant haut et bas", "Épaisses : deux coups. Tournantes : demi-tour", "Les grises : attendez le chargement", "La dernière vague"], perfect: "Parfait", good: "Tranché", missed: "Raté",
  wrong: "Mauvais sens", cutLetter: "C’était une lettre", kept: "Lettre reçue", row: "{n} d’affilée", won: "Enfin de la lecture", lost: "La page est couverte de pubs", tie: "Égalité", winner: "{n} gagne",
  sides: ["Gauche", "Droite"], facts: ["Points", "Tranchées", "Parfaites", "Meilleure série", "Ratées", "Mauvais sens"], scan: "Scannez avec le téléphone",
  scanHow: "Téléphone et ordinateur sur le même Wi-Fi. Scannez, ouvrez la page et autorisez les capteurs : le téléphone est votre lame.", waiting: "En attente d’un téléphone…", joined: "Le téléphone est connecté",
  joinedTwo: "Les deux téléphones sont connectés", second: "Un second joueur peut scanner le même code", close: "C’est bon", other: "Déconnecter", away: "Le téléphone est absent. Rallumez-le et revenez à sa page pour continuer.",
  lostPhone: "Le téléphone est parti", points: "{n} points", pTitle: "Le téléphone est la lame", pSay: "Tenez-le bien et faites de la place autour de vous. Le navigateur demande l’accès aux capteurs : choisissez « Autoriser ».",
  pJoin: "Connecter la lame", pConnecting: "Connexion…", pReady: "Connecté. Pointez le haut vers le grand écran, appuyez sur « Pointez », puis sur « Jouer ».", pLevel: "Pointez l’écran, puis appuyez",
  pLevelled: "C’est fait. Appuyez à nouveau si ça dévie.", pGo: "Jouer / pause", pLost: "Connexion perdue. Nouvel essai…", pEnded: "Déconnecté du grand écran. Reconnectez-vous pour continuer.", pSide: "Votre côté : {n}",
  letters: ["On mange dimanche ?", "Tu me manques", "Joyeux anniversaire", "Dis-moi en rentrant", "Les photos sont là", "Chat retrouvé !", "Merci à toi", "Un match ce soir ?", "Il reste du gâteau", "J’ai réussi !"],
  dont: "Pas touche", gift: "Cookie offert", shield: "Bloqueur de pub", blocked: "Bloqué", light: "Clair", dark: "Sombre", toLight: "Fond clair", toDark: "Fond sombre",
  news: "Les bannières qui tournent se retournent, les grises montrent leur flèche une fois chargées, le bloqueur efface une erreur", full: "Pub plein écran", skip: "Passer",
  why: { solo: "", unsupported: "Ce navigateur ne peut pas se connecter à d’autres appareils.", offline: "Le service de connexion ne répond pas. Vérifiez le réseau et réessayez.", unknown: "Cet écran n’est plus là. Scannez à nouveau.", full: "Deux téléphones sont déjà utilisés.", closed: "Connexion impossible pour le moment.", game: "Ce code est celui d’un autre jeu.", version: "Les versions diffèrent. Rechargez la page des deux côtés.", blocked: "Le navigateur n’a pas accès au réseau local. Autorisez-le dans les réglages du site.", hostblocked: "Le navigateur de l’ordinateur n’a pas accès au réseau local. Autorisez-le dans les réglages du site.", unreachable: "Ordinateur injoignable. Utilisez le même Wi-Fi, sans VPN.", denied: "Capteurs refusés. Rouvrez la page et choisissez « Autoriser ».", none: "Cet appareil n’a pas de capteurs de mouvement.", busy: "Les capteurs sont indisponibles.", nosecure: "Les capteurs exigent une page en https." },
};
const de: Words = {
  intro: "Du willst nur einen Artikel lesen, aber ständig fliegen Werbebanner herein. Füllt eins den Rahmen, schneide es in Pfeilrichtung durch.", start: "Los", hall: "Alle Spiele", levels: ["Leicht", "Normal", "Schwer"],
  one: "Allein", two: "Zu zweit um Punkte", phone: "Handy als Klinge", keys: "[W] [A] [S] [D] oder Pfeiltasten: in diese Richtung schneiden, [Esc] für Pause",
  twoKeys: "Links: [W] [A] [S] [D], rechts: Pfeiltasten. Eine Seite mit Handy nimmt das Handy", swipe: "Wische in Pfeilrichtung, egal wo auf dem Bildschirm",
  pad: "{cross}, {lstick} oder die vier Tasten zum Schneiden, {menu} für Pause", swing: "Schwing das Handy in Pfeilrichtung, wenn das Banner den Rahmen füllt", letter: "Briefe von Freunden nie zerschneiden", paused: "Pause",
  resume: "Weiter", again: "Noch einmal", back: "Zum Anfang", soundOn: "Ton an", soundOff: "Ton aus", wave: "Welle {n}", boss: "Vollbildwerbung!",
  waves: ["Erst links und rechts", "Jetzt auch hoch und runter", "Dicke: zweimal. Kreisende: drehen um", "Graue: warte, bis sie geladen sind", "Die letzte Welle"], perfect: "Perfekt", good: "Zerteilt", missed: "Verpasst", wrong: "Falsche Richtung",
  cutLetter: "Das war ein Brief", kept: "Brief ist da", row: "{n} am Stück", won: "Endlich in Ruhe lesen", lost: "Alles voller Werbung", tie: "Unentschieden", winner: "{n} gewinnt", sides: ["Links", "Rechts"],
  facts: ["Punkte", "Zerteilt", "Perfekt", "Längste Serie", "Verpasst", "Falsch herum"], scan: "Mit dem Handy scannen",
  scanHow: "Handy und Computer im selben WLAN. Scannen, Seite öffnen, Bewegungssensoren erlauben: Das Handy ist deine Klinge.", waiting: "Warten auf ein Handy …", joined: "Das Handy ist verbunden",
  joinedTwo: "Beide Handys sind verbunden", second: "Eine zweite Person kann denselben Code scannen", close: "Fertig", other: "Handys trennen", away: "Das Handy ist weg. Weck es auf und geh zurück auf seine Seite.",
  lostPhone: "Das Handy ist getrennt", points: "{n} Punkte", pTitle: "Das Handy ist die Klinge", pSay: "Halt es gut fest und achte auf Platz um dich. Der Browser fragt nach den Bewegungssensoren: Wähle „Erlauben“.",
  pJoin: "Als Klinge verbinden", pConnecting: "Verbinden …", pReady: "Verbunden. Richte das obere Ende auf den großen Bildschirm, drück „Zielen“ und dann „Los“.", pLevel: "Auf den Bildschirm zielen, dann drücken",
  pLevelled: "Passt. Drück noch einmal, wenn es schief wirkt.", pGo: "Los / Pause", pLost: "Verbindung weg. Neuer Versuch …", pEnded: "Vom großen Bildschirm getrennt. Verbinde dich neu, um weiterzuspielen.",
  pSide: "Deine Seite: {n}",
  letters: ["Sonntag essen?", "Du fehlst mir", "Alles Gute!", "Meld dich daheim", "Fotos sind fertig", "Katze ist wieder da", "Danke dir", "Runde spielen?", "Kuchen ist noch da", "Bestanden!"], dont: "Nicht schneiden",
  gift: "Gratis-Keks", shield: "Werbeblocker", blocked: "Geblockt", light: "Hell", dark: "Dunkel", toLight: "Heller Hintergrund", toDark: "Dunkler Hintergrund",
  news: "Kreisende Banner drehen sich um, graue zeigen ihren Pfeil erst geladen, der Werbeblocker gleicht einen Fehler aus", full: "Vollbildwerbung", skip: "Weg damit",
  why: { solo: "", unsupported: "Dieser Browser kann sich nicht mit anderen Geräten verbinden.", offline: "Der Verbindungsdienst antwortet nicht. Prüf das Netz und versuch es noch einmal.", unknown: "Dieser Bildschirm ist weg. Scanne den Code neu.", full: "Es sind schon zwei Handys verbunden.", closed: "Verbinden geht gerade nicht.", game: "Dieser Code gehört zu einem anderen Spiel.", version: "Die Versionen sind verschieden. Lade beide Seiten neu.", blocked: "Der Browser darf nicht ins lokale Netz. Erlaube es in den Website-Einstellungen.", hostblocked: "Der Browser am Computer darf nicht ins lokale Netz. Erlaube es in den Website-Einstellungen.", unreachable: "Computer nicht erreichbar. Nutzt dasselbe WLAN, ohne VPN.", denied: "Sensoren nicht erlaubt. Öffne die Seite neu und wähle „Erlauben“.", none: "Dieses Gerät hat keine Bewegungssensoren.", busy: "Die Sensoren sind gerade nicht nutzbar.", nosecure: "Die Sensoren brauchen eine Seite mit https." },
};
const pt: Words = {
  intro: "Você só quer ler um artigo, mas os banners não param de chegar. Quando um encher a moldura, corte no sentido da seta.", start: "Jogar", hall: "Todos os jogos", levels: ["Fácil", "Normal", "Difícil"], one: "Um jogador",
  two: "Dois, por pontos", phone: "Celular como lâmina", keys: "[W] [A] [S] [D] ou as setas para cortar nesse sentido, [Esc] para pausar", twoKeys: "Esquerda: [W] [A] [S] [D], direita: as setas. O lado com celular usa o celular",
  swipe: "Deslize no sentido da seta, em qualquer lugar da tela", pad: "{cross}, {lstick} ou os quatro botões para cortar, {menu} para pausar", swing: "Balance o celular no sentido da seta, quando o banner encher a moldura",
  letter: "Nunca corte a carta de um amigo", paused: "Pausado", resume: "Continuar", again: "Jogar de novo", back: "Voltar ao início", soundOn: "Ligar som", soundOff: "Desligar som", wave: "Onda {n}",
  boss: "Anúncio em tela cheia!", waves: ["Primeiro os lados", "Agora para cima e para baixo", "Grossos: dois cortes. Girando: ele vira", "Os cinzas: espere carregar", "A última onda"], perfect: "Perfeito", good: "Cortado", missed: "Passou",
  wrong: "Sentido errado", cutLetter: "Era uma carta", kept: "Carta recebida", row: "{n} seguidos", won: "Enfim, dá para ler", lost: "A página virou só anúncio", tie: "Empate", winner: "{n} venceu",
  sides: ["Esquerda", "Direita"], facts: ["Pontos", "Cortados", "Perfeitos", "Maior sequência", "Passaram", "Sentido errado"], scan: "Escaneie com o celular",
  scanHow: "Celular e computador no mesmo Wi-Fi. Escaneie, abra a página e permita os sensores: o celular é a sua lâmina.", waiting: "Esperando um celular…", joined: "O celular está conectado",
  joinedTwo: "Os dois celulares estão conectados", second: "Outra pessoa pode escanear o mesmo código", close: "Pronto", other: "Desconectar", away: "O celular saiu. Acorde-o e volte à página dele para continuar.",
  lostPhone: "O celular saiu", points: "{n} pontos", pTitle: "O celular é a lâmina", pSay: "Segure firme e abra espaço em volta. O navegador pede os sensores de movimento: escolha “Permitir”.", pJoin: "Conectar como lâmina",
  pConnecting: "Conectando…", pReady: "Conectado. Aponte a parte de cima para a tela grande, toque em “Aponte” e depois em “Jogar”.", pLevel: "Aponte para a tela e toque", pLevelled: "Pronto. Toque de novo se parecer torto.",
  pGo: "Jogar / pausar", pLost: "A conexão caiu. Tentando voltar…", pEnded: "Desconectado da tela grande. Conecte de novo para continuar.", pSide: "Seu lado: {n}",
  letters: ["Almoço domingo?", "Saudade de você", "Feliz aniversário!", "Avise ao chegar", "As fotos chegaram", "Achamos o gato", "Obrigado!", "Bora jogar hoje?", "Guardei bolo", "Passei!"], dont: "Não corte", 
  gift: "Cookie grátis", shield: "Bloqueador", blocked: "Bloqueado", light: "Claro", dark: "Escuro", toLight: "Fundo claro", toDark: "Fundo escuro",
  news: "Os banners que giram viram ao contrário, os cinzas só mostram a seta depois de carregar, o bloqueador perdoa um erro", full: "Anúncio em tela cheia", skip: "Pular",
  why: { solo: "", unsupported: "Este navegador não consegue se conectar a outros aparelhos.", offline: "O serviço de conexão não responde. Verifique a rede e tente de novo.", unknown: "Essa tela não está mais lá. Escaneie de novo.", full: "Já há dois celulares em uso.", closed: "Não dá para conectar agora.", game: "Esse código é de outro jogo.", version: "As versões são diferentes. Recarregue a página nos dois.", blocked: "O navegador não pode acessar a rede local. Permita nas configurações do site.", hostblocked: "O navegador do computador não pode acessar a rede local. Permita nas configurações do site.", unreachable: "Não dá para alcançar o computador. Use o mesmo Wi-Fi, sem VPN.", denied: "Sensores não permitidos. Abra a página de novo e escolha “Permitir”.", none: "Este aparelho não tem sensores de movimento.", busy: "Os sensores não podem ser usados agora.", nosecure: "Os sensores exigem uma página em https." },
};
export const ALL = { zh, en, fr, de, pt };
export const lang = (document.documentElement.lang.slice(0, 2).toLowerCase() in ALL ? document.documentElement.lang.slice(0, 2).toLowerCase() : 'en') as keyof typeof ALL;
export const T: Words = ALL[lang];
export const name = lang === 'zh' ? NAME.zh : NAME.other;
export const fill = (text: string, n: string | number): string => text.replace('{n}', String(n));

// Keys go by where they are and not by what is printed on them: a French keyboard has a Z where others have the W.
const printed = new Map<string, string>(lang === 'fr' ? [['W', 'Z'], ['A', 'Q']] : []);
/** Asks the browser what is really printed on the keys. Only Chromium knows. */
export async function readCaps(): Promise<void> {
  const board = (navigator as { keyboard?: { getLayoutMap?(): Promise<ReadonlyMap<string, string>> } }).keyboard;
  try { const map = await board?.getLayoutMap?.(); if (map?.size) for (const k of 'WASD') { const c = map.get(`Key${k}`); if (c && /^[a-z]$/i.test(c)) printed.set(k, c.toUpperCase()); } } catch { /* A frame may not ask. */ }
}
export const cap = (k: string): string => printed.get(k) ?? k;
