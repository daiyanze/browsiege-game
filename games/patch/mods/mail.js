// Every day brings something in the mail, for both sides alike.
PatchDay.mod({
  api: 1,
  id: 'mail',
  version: '1.0.0',
  name: { zh: '每日邮件', en: 'Daily mail', fr: 'Courrier du jour', de: 'Tägliche Post', pt: 'Correio diário' },
  about: { zh: '每天双方各收到一样资源；补丁日各得 5 个验证码兵', en: 'Both sides get something every day, and five captchas on patch day', fr: 'Chaque jour, les deux camps reçoivent une ressource, et cinq captchas le jour du patch', de: 'Beide Seiten bekommen täglich etwas, am Patchday fünf Captchas', pt: 'Todo dia os dois lados recebem algo, e cinco captchas no dia do patch' },
  on: {
    day(game, day) {
      const [what, n] = [['bytes', 1500], ['code', 3], ['pixel', 3], ['key', 1]][day % 4];
      for (const side of ['mine', 'theirs']) game.pay(what, n, side);
      game.say({ zh: '邮件到了', en: 'You have mail', fr: 'Vous avez du courrier', de: 'Sie haben Post', pt: 'Chegou correio' });
    },
    patch(game) { for (const side of ['mine', 'theirs']) game.troops('captcha', 5, side); },
  },
});
