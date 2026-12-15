'use strict';
const handler = require('./handlers/plugin-manager.cjs');
const plugin = {
  ...handler,
  name: 'owner-plugin',
  commands: ['plugin'],
  category: 'owner'
};
module.exports = plugin;
