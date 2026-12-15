'use strict';

module.exports = {
  name: 'group-leveling',
  category: 'group',
  commands: ['leveling'],
  description: 'Atur notifikasi kenaikan level untuk grup ini.',
  usage: '.leveling [on|off]',
  permissions: { groupOnly: true, adminOnly: true },
  async execute(ctx) {
    const groups = ctx.services.groups;
    const value = ctx.args?.[0]?.toLowerCase();
    if (value && !['on', 'off'].includes(value)) return ctx.reply('Cara pakai: ' + this.usage);
    const group = value
      ? await groups.updateSettings(ctx.chat, { levelNotifications: value === 'on' })
      : await groups.getGroup(ctx.chat);
    ctx.groupProfile = group;
    const status = group?.settings?.levelNotifications ? 'aktif' : 'nonaktif';
    await ctx.reply(`Notifikasi naik level di grup ini *${status}*. XP dan poin tetap dihitung.`);
  }
};
