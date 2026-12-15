'use strict';

const { THEMES, TIERS } = require('../../src/features/leveling/level-card');
const { sendLevelCard } = require('../../src/features/leveling/level.service');

module.exports = {
  name: 'account-level',
  category: 'account',
  commands: ['level'],
  description: 'Lihat level, XP dan poin atau pilih tema kartu.',
  usage: '.level [orbit|senja|arcade|tingkat|foto on/off]',
  permissions: {},
  async execute(ctx) {
    const users = ctx.services?.users;
    if (!users || !ctx.sender || ctx.isNewsletter) return ctx.reply('Profil pengguna tidak tersedia.');
    const [option, value] = (ctx.args || []).map(arg => arg.toLowerCase());
    if (option === 'tingkat') {
      return ctx.reply(
        [
          '✦ *TINGKAT LEVEL*',
          ...[...TIERS].reverse().map(([level, title]) => `Level ${level} · ${title}`)
        ].join('\n')
      );
    }
    if (option === 'foto' && ['on', 'off'].includes(value)) {
      ctx.profile = await users.setLevelPreferences(ctx.sender, { groupPhoto: value === 'on' });
      return ctx.reply(
        value === 'on'
          ? 'Foto profilmu bisa tampil di kartu level semua grup.'
          : 'Kartu level di grup kini memakai inisialmu.'
      );
    }
    if (option && !THEMES.includes(option)) return ctx.reply('Cara pakai: ' + this.usage);
    const profile = option
      ? await users.setLevelPreferences(ctx.sender, { levelTheme: option })
      : await users.getProfile(ctx.sender);
    if (!profile) return ctx.reply('Profil belum tersedia. Kirim pesan lagi untuk membuat profil.');
    await sendLevelCard(ctx, profile, ctx.levelUp);
  }
};
