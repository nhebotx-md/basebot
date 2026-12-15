'use strict';
const handler = require('./handlers/poll.cjs');
const plugin = {
  ...handler,
  name: 'message-pollhasil',
  commands: ['pollhasil'],
  category: 'message'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
