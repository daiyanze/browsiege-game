// Bombs have a price: whoever throws one takes two cards back.
Admin.mod({
  api: 1,
  id: 'fallout',
  version: '1.0.0',
  name: { zh: '炸弹有代价', en: 'Fallout', fr: 'Retombées', de: 'Nachwirkungen', pt: 'Efeito colateral' },
  about: { zh: '谁出炸弹，谁从出过的牌里捡回两张；一次出八张以上，对手各捡一张', en: 'Whoever plays a bomb takes two played cards back; laying eight or more hands one to each opponent', fr: 'Qui joue une bombe reprend deux cartes ; huit cartes ou plus en donnent une à chaque adversaire', de: 'Wer eine Bombe legt, nimmt zwei Karten zurück; ab acht Karten bekommt jeder Gegner eine', pt: 'Quem joga uma bomba pega duas cartas de volta; oito cartas ou mais dão uma a cada adversário' },
  on: {
    play(game, seat, kind, n) {
      if (kind === 'bomb' || kind === 'rocket') {
        game.draw(seat, 2);
        game.say({ zh: '炸弹！捡回两张', en: 'Bomb! Two cards back', fr: 'Bombe ! Deux cartes reprises', de: 'Bombe! Zwei Karten zurück', pt: 'Bomba! Duas cartas de volta' });
      } else if (n >= 8) for (const p of [0, 1, 2]) if (!game.friends(seat, p)) game.draw(p, 1);
    },
  },
});
