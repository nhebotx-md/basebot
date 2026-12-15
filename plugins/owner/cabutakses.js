'use strict';
const handler = require('./handlers/user-access.cjs');
const plugin = {
  ...handler,
  name: 'owner-cabutakses',
  commands: ['cabutakses'],
  category: 'owner'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
