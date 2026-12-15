'use strict';
const handler = require('./handlers/account-tools.cjs');
const plugin = {
  ...handler,
  name: 'owner-setbio',
  commands: ['setbio'],
  category: 'owner'
};
module.exports = plugin;
