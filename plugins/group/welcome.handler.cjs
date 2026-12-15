'use strict';

const { configureGreeting, handleParticipants } = require('../../src/core/services/member-greeting');

module.exports = {
  name: 'group-welcome',
  commands: ['welcome', 'welcome-status'],
  category: 'group',
  description: 'Atur dan coba kartu sambutan anggota grup.',
  usage: '.welcome [on|off|status|model|preview] [orbit|senja|tiket]',
  permissions: { groupOnly: true, adminOnly: true },
  events: ['group-participants.update'],
  async execute(ctx) {
    return configureGreeting(ctx, 'welcome');
  },
  async onEvent(ctx, event) {
    if (['add', 'promote', 'demote'].includes(event?.action)) {
      return handleParticipants(ctx, event, 'welcome');
    }
  }
};
