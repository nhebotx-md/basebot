'use strict';
const handler = require('./handlers/account-tools.cjs');
const plugin = {
  ...handler,
  name: 'owner-unblock',
  commands: ['unblock'],
  category: 'owner'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
