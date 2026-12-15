'use strict';
const handler = require('./handlers/user-access.cjs');
const plugin = {
  ...handler,
  name: 'owner-setrole',
  commands: ['setrole'],
  category: 'owner'
};
module.exports = plugin;
