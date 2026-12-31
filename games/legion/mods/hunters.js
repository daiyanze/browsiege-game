// Ten popups in a row without a leak pay a bonus, and every third wave brings guests.
let row = 0;
Legion.mod({
  api: 1,
  id: 'hunters',
  version: '1.0.0',
  name: { zh: '连杀奖金', en: 'Streak bonus', fr: 'Prime de série', de: 'Serienbonus', pt: 'Bônus de sequência' },
  about: { zh: '连续打掉 10 个不漏，奖 25 字节，每 3 波多来 3 个验证码', en: 'Ten in a row without a leak pay 25 bytes, and every third wave brings three captchas more', fr: 'Dix de suite sans fuite rapportent 25 octets, et une vague sur trois amène trois captchas de plus', de: 'Zehn in Folge ohne Leck bringen 25 Byte, und jede dritte Welle bringt drei Captchas mehr', pt: 'Dez seguidos sem vazar rendem 25 bytes, e a cada três ondas vêm mais três captchas' },
  on: {
    start() { row = 0; },
    dead(game) { if (++row % 10 === 0) { game.pay(25); game.say({ zh: '连杀 +25', en: 'Streak +25', fr: 'Série +25', de: 'Serie +25', pt: 'Sequência +25' }); } },
    leak() { row = 0; },
    break(game, wave) { if (wave % 3 === 2) game.hire('captcha', 3); },
  },
});
