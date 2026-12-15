'use strict';

const { configureGreeting, handleParticipants } = require('../../src/features/greetings/member-greeting');

module.exports = {
  name: 'group-leave',
  commands: ['leave'],
  category: 'group',
  description: 'Atur dan coba kartu perpisahan anggota grup.',
  usage: '.leave [on|off|status|model|preview] [orbit|senja|tiket]',
  permissions: { groupOnly: true, adminOnly: true },
  events: ['group-participants.update'],
  async execute(ctx) {
    return configureGreeting(ctx, 'leave');
  },
  async onEvent(ctx, event) {
    if (event?.action === 'remove') return handleParticipants(ctx, event, 'leave');
  }
};
