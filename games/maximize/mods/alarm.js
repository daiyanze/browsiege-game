// Nobody walks away with it: one card left means two more from the pile, once for everybody.
const warned = new Set();
Maximize.mod({
  api: 1,
  id: 'alarm',
  version: '1.0.0',
  name: { zh: '最后一张警报', en: 'Last card alarm', fr: 'Alerte dernière carte', de: 'Alarm bei der letzten Karte', pt: 'Alerta da última carta' },
  about: { zh: '每人第一次只剩一张时，要再捡两张；出五张牌的人扔掉最小的一张', en: 'The first time somebody has one card left, they take two more; laying five puts your lowest away', fr: 'La première fois qu’il ne reste qu’une carte, on en reprend deux ; poser cinq cartes jette la plus basse', de: 'Wer zum ersten Mal nur noch eine Karte hat, nimmt zwei dazu; fünf Karten legen die niedrigste ab', pt: 'Na primeira vez com uma só carta, pegue mais duas; jogar cinco descarta a menor' },
  on: {
    start() { warned.clear(); },
    last(game, seat) {
      if (warned.has(seat)) return;
      warned.add(seat);
      game.draw(seat, 2);
      game.say({ zh: '只剩一张？再拿两张！', en: 'One card left? Take two!', fr: 'Une seule carte ? Prenez-en deux !', de: 'Nur noch eine? Nimm zwei!', pt: 'Só uma carta? Pegue duas!' });
    },
    play(game, seat, kind, n) { if (n === 5) game.drop(seat, 1); },
  },
});
