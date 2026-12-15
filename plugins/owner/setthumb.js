'use strict';
const handler = require('./handlers/account-tools.cjs');
const plugin = {
  ...handler,
  name: 'owner-setthumb',
  commands: ['setthumb'],
  category: 'owner'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
