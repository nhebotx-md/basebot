'use strict';
const handler = require('./handlers/profile.cjs');
const plugin = {
  ...handler,
  name: 'account-me',
  commands: ['me'],
  category: 'account'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
