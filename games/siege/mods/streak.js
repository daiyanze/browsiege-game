// Rules of its own: this is what only a .js mod can do.
let streak = 0;

Siege.mod({
  api: 1,
  id: 'streak',
  version: '1.0.0',
  name: { zh: '连击奖金', en: 'Streak bonus', fr: 'Prime de série', de: 'Serienbonus', pt: 'Bônus de sequência' },
  about: {
    zh: '连续打掉 10 个有奖金，漏掉一个就重新数。首领倒下会散成一群弹窗',
    en: 'Every 10 in a row pay a bonus, and one that gets through ends the streak. A fallen boss bursts into popups',
    fr: 'Chaque série de 10 rapporte une prime, une fuite remet à zéro. Un boss vaincu éclate en pop-ups',
    de: 'Je 10 in Folge gibt es einen Bonus, wer durchkommt, beendet die Serie. Ein besiegter Boss zerfällt in Pop-ups',
    pt: 'Cada 10 seguidos dão um bônus, e quem passa zera a sequência. Um chefe derrotado vira vários pop-ups',
  },
  on: {
    wave(game, wave) { if (wave === 1) streak = 0; },
    died(game, foe) {
      if (foe === 'boss') game.send('popup', 8);
      if (++streak % 10) return;
      const pay = Math.min(30, streak / 2);
      game.give(pay);
      game.say({ zh: `连击 ${streak}，+${pay} 字节`, en: `${streak} in a row, +${pay} bytes`, fr: `Série de ${streak}, +${pay} octets`, de: `${streak} in Folge, +${pay} Bytes`, pt: `${streak} seguidos, +${pay} bytes` });
    },
    leak() { streak = 0; },
  },
});
