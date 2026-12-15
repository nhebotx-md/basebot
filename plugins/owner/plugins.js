'use strict';
const handler = require('./handlers/plugin-manager.cjs');
const plugin = {
  ...handler,
  name: 'owner-plugins',
  commands: ['plugins'],
  category: 'owner'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
