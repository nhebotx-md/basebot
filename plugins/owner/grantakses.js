'use strict';
const handler = require('./handlers/user-access.cjs');
const plugin = {
  ...handler,
  name: 'owner-grantakses',
  commands: ['grantakses'],
  category: 'owner'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
