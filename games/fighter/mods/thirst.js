// Whoever hits gets some of it back, and blocking fills the battery.
Fighter.mod({
  api: 1,
  id: 'thirst',
  version: '1.0.0',
  name: { zh: '打人回血', en: 'Life steal', fr: 'Vol de vie', de: 'Lebensraub', pt: 'Roubo de vida' },
  about: { zh: '打中对方回复伤害的三成，格挡一次充 6% 电', en: 'A hit gives back three tenths of its damage, and a block charges 6 %', fr: 'Un coup rend trois dixièmes de ses dégâts, une garde charge 6 %', de: 'Ein Treffer gibt drei Zehntel des Schadens zurück, ein Block lädt 6 %', pt: 'Um golpe devolve três décimos do dano, e uma defesa carrega 6%' },
  on: {
    hit(game, who, damage) { game.heal(who, damage * 0.3); },
    block(game, who) { game.power(who, 6); },
    round(game, n) { if (n > 1) game.say({ zh: `第 ${n} 局`, en: `Round ${n}`, fr: `Manche ${n}`, de: `Runde ${n}`, pt: `Rodada ${n}` }); },
  },
});
