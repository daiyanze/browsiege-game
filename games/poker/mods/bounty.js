// A bounty on every head: whoever wins most in the hand in which somebody leaves gets it.
let best = 0;
Poker.mod({
  api: 1,
  id: 'bounty',
  version: '1.0.0',
  name: { zh: '人头奖金', en: 'Bounties', fr: 'Primes', de: 'Kopfgeld', pt: 'Recompensas' },
  about: { zh: '每淘汰一个人，那一手赢得最多的人拿 400；被淘汰的越多，奖金越高', en: 'Whenever somebody leaves, whoever won most in that hand gets 400, and more each time', fr: 'À chaque élimination, le plus gros gagnant de la main reçoit 400, puis plus à chaque fois', de: 'Scheidet jemand aus, bekommt der größte Gewinner der Hand 400, und jedes Mal mehr', pt: 'Quando alguém sai, quem mais ganhou na mão leva 400, e mais a cada vez' },
  on: {
    end(game, won) { best = won.indexOf(Math.max(...won)); },
    left(game) {
      const prize = 200 + 200 * (6 - game.left.length);
      game.pay(best, prize);
      if (best === 0) game.say({ zh: `人头奖金 +${prize}`, en: `Bounty +${prize}`, fr: `Prime +${prize}`, de: `Kopfgeld +${prize}`, pt: `Recompensa +${prize}` });
    },
  },
});
