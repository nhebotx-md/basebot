'use strict';
const handler = require('./handlers/sampah.cjs');
const plugin = {
  ...handler,
  name: 'owner-listsampah',
  commands: ['listsampah'],
  category: 'owner'
};
module.exports = plugin;
