// What the list of mods says, in every game the same.
export type Tongue = 'zh' | 'en' | 'fr' | 'de' | 'pt';
export interface ModWords {
  /** The button on the title, and the name of the list. */ mods: string; intro: string; open: string; back: string; leave: string; save: string; remove: string; colon: string;
  /** Said to a gamepad, which cannot choose files. */ hand: string;
  stuck: string; left: string; line(n: number): string;
  /** Why a file is no mod. */ file: Record<'big' | 'empty' | 'kind', string>;
}
const WORDS: Record<Tongue, ModWords> = {
  zh: {
    mods: 'Mod', intro: '用一个文件改这款游戏。成绩另外记，没有字节币。先玩样例，或者点 ↓ 存下来自己改。', open: '打开 Mod 文件', back: '返回', leave: '退出 Mod', save: '存下来', remove: '删掉', colon: '：',
    hand: '手柄打不开选文件的窗口。请用鼠标、手指或键盘选一次，以后它会留在这里', stuck: '这个 Mod 让游戏停住了，已经关掉', left: '这个 Mod 想打开别的网页，已经关掉',
    line: (n) => `第 ${n} 行`, file: { big: '文件太大，最多 200 KB', empty: '文件是空的', kind: '只能打开 .js 和 .json 文件' },
  },
  en: {
    mods: 'Mods', intro: 'Change this game with a file. Results are kept apart and pay no coins. Play a sample, or save it with ↓ and change it.', open: 'Open a mod file', back: 'Back', leave: 'Leave the mod', save: 'Save', remove: 'Remove', colon: ': ',
    hand: 'A gamepad cannot choose files. Do it once with a mouse, a finger or the keyboard, and the mod stays in this list', stuck: 'This mod froze the game and was closed', left: 'This mod tried to open another page and was closed',
    line: (n) => `line ${n}`, file: { big: 'The file is too big, at most 200 KB', empty: 'The file is empty', kind: 'Only .js and .json files can be opened' },
  },
  fr: {
    mods: 'Mods', intro: 'Modifiez ce jeu avec un fichier. Résultats à part, sans pièces. Jouez un exemple, ou enregistrez-le avec ↓ pour le modifier.', open: 'Ouvrir un mod', back: 'Retour', leave: 'Quitter le mod', save: 'Enregistrer', remove: 'Supprimer', colon: ' : ',
    hand: 'La manette ne peut pas choisir de fichier. Faites-le une fois à la souris, au doigt ou au clavier : le mod restera dans la liste', stuck: 'Ce mod a bloqué le jeu et a été fermé', left: 'Ce mod a voulu ouvrir une autre page et a été fermé',
    line: (n) => `ligne ${n}`, file: { big: 'Fichier trop gros, 200 Ko au maximum', empty: 'Le fichier est vide', kind: 'Seuls les fichiers .js et .json s’ouvrent' },
  },
  de: {
    mods: 'Mods', intro: 'Ändere dieses Spiel mit einer Datei. Ergebnisse zählen getrennt und bringen keine Münzen. Spiel ein Beispiel, oder speichere es mit ↓ und ändere es.', open: 'Mod öffnen', back: 'Zurück', leave: 'Mod verlassen', save: 'Speichern', remove: 'Entfernen', colon: ': ',
    hand: 'Mit dem Gamepad lässt sich keine Datei wählen. Mach es einmal mit Maus, Finger oder Tastatur, dann bleibt die Mod in der Liste', stuck: 'Diese Mod hat das Spiel angehalten und wurde geschlossen', left: 'Diese Mod wollte eine andere Seite öffnen und wurde geschlossen',
    line: (n) => `Zeile ${n}`, file: { big: 'Die Datei ist zu groß, höchstens 200 KB', empty: 'Die Datei ist leer', kind: 'Nur .js- und .json-Dateien lassen sich öffnen' },
  },
  pt: {
    mods: 'Mods', intro: 'Mude este jogo com um arquivo. Os resultados ficam à parte e não rendem moedas. Jogue um exemplo, ou salve com ↓ para alterar.', open: 'Abrir um mod', back: 'Voltar', leave: 'Sair do mod', save: 'Salvar', remove: 'Remover', colon: ': ',
    hand: 'O controle não consegue escolher arquivos. Faça isso uma vez com o mouse, o dedo ou o teclado, e o mod fica nesta lista', stuck: 'Este mod travou o jogo e foi fechado', left: 'Este mod tentou abrir outra página e foi fechado',
    line: (n) => `linha ${n}`, file: { big: 'O arquivo é grande demais, no máximo 200 KB', empty: 'O arquivo está vazio', kind: 'Só é possível abrir arquivos .js e .json' },
  },
};
export const tongue = (): Tongue => { const l = document.documentElement.lang.slice(0, 2).toLowerCase(); return l in WORDS ? (l as Tongue) : 'en'; };
export const words = (): ModWords => WORDS[tongue()];
