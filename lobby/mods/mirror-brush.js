// Tools for arranging the hall. A tool gets to see what stands there and answers with what is to be changed: `add` is a list of
// { kind, x, z, turn, size }, `take` a list of numbers in `hall.things`. It touches nothing itself.
// With `brush: true` it stays on, and is called after everything that one puts up, moves, turns or takes away.

/** The same on the other side of the middle. What looks to the left there looks to the right here. */
const twin = (hall, t) => ({ ...t, x: 2 * hall.middle - t.x, turn: t.turn % 2 ? 4 - t.turn : t.turn });
const near = (a, b) => a.kind === b.kind && Math.abs(a.x - b.x) < 0.3 && Math.abs(a.z - b.z) < 0.3;
/** The number of the thing that stands where `t` is, or -1. */
const find = (hall, t) => hall.things.findIndex((o) => near(o, t));

Hall.mod({
  api: 1,
  id: 'mirror-brush',
  version: '1.0.0',
  author: 'Browsiege',
  name: { zh: '对称画笔', en: 'Mirror brush', fr: 'Pinceau miroir', de: 'Spiegelpinsel', pt: 'Pincel espelho' },
  about: {
    zh: '三个摆放工具：左右一起摆，把左边照到右边，把一件东西围着喷泉摆一圈',
    en: 'Three tools: arrange both sides at once, copy the left side to the right, or put a ring of something around the fountain',
    fr: 'Trois outils : aménager les deux côtés à la fois, copier la gauche à droite, ou former un cercle autour de la fontaine',
    de: 'Drei Werkzeuge: beide Seiten zugleich einrichten, links nach rechts spiegeln oder einen Kreis um den Brunnen stellen',
    pt: 'Três ferramentas: arrumar os dois lados juntos, copiar a esquerda na direita ou fazer um círculo em volta da fonte',
  },
  tools: {
    pen: {
      name: { zh: '左右一起摆', en: 'Both sides', fr: 'Deux côtés', de: 'Beide Seiten', pt: 'Dois lados' },
      about: { zh: '打开以后，摆放、挪动、转向和拿走都会在另一边照做', en: 'While it is on, the other side follows all you do', fr: 'Tant qu’il est actif, l’autre côté suit', de: 'Solange es an ist, macht die andere Seite alles mit', pt: 'Enquanto estiver ligada, o outro lado acompanha' },
      brush: true,
      run(hall) {
        const { was, now } = hall, take = [], add = [];
        const old = was ? find(hall, twin(hall, was)) : -1;
        // In the middle it is its own twin.
        if (old >= 0 && !(now && near(hall.things[old], now))) take.push(old);
        if (now && Math.abs(now.x - hall.middle) > 0.6) {
          const t = twin(hall, now), there = find(hall, t);
          if (there < 0 || take.includes(there)) add.push(t);
        }
        return { add, take };
      },
    },
    whole: {
      name: { zh: '左照右', en: 'Left to right', fr: 'Gauche à droite', de: 'Links nach rechts', pt: 'Esquerda à direita' },
      about: { zh: '右边的装饰换成左边的样子', en: 'The decor on the right becomes that on the left', fr: 'La déco de droite devient celle de gauche', de: 'Die Deko rechts wird wie links', pt: 'A decoração da direita fica como a da esquerda' },
      run(hall) {
        const take = [], add = [];
        hall.things.forEach((t, i) => { if (t.x > hall.middle + 0.6) take.push(i); else if (t.x < hall.middle - 0.6) add.push(twin(hall, t)); });
        return { add, take };
      },
    },
    ring: {
      name: { zh: '围一圈', en: 'Ring', fr: 'Cercle', de: 'Kreis', pt: 'Círculo' },
      about: { zh: '先选中一件装饰，再按它：围着喷泉摆八件', en: 'Choose a piece first: eight of it go around the fountain', fr: 'Choisissez un objet : huit entourent la fontaine', de: 'Erst etwas auswählen: acht davon um den Brunnen', pt: 'Escolha uma peça: oito em volta da fonte' },
      run(hall) {
        const t = hall.things[hall.at]; if (!t) return;
        const [x, z] = hall.fountain, r = Math.hypot(t.x - x, t.z - z), from = Math.atan2(t.z - z, t.x - x), add = [];
        for (let i = 1; i < 8; i++) { const a = from + (i * Math.PI) / 4; add.push({ kind: t.kind, size: t.size, turn: t.turn, x: x + Math.cos(a) * r, z: z + Math.sin(a) * r }); }
        return { add };
      },
    },
  },
});
