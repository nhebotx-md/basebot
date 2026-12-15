'use strict';
const handler = require('./handlers/message-wrappers.cjs');
const plugin = {
  ...handler,
  name: 'message-ephemeral',
  commands: ['ephemeral'],
  category: 'message'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
