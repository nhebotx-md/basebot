'use strict';
const handler = require('./handlers/account-tools.cjs');
const plugin = {
  ...handler,
  name: 'owner-setname',
  commands: ['setname'],
  category: 'owner'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
