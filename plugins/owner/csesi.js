'use strict';
const handler = require('./handlers/clearsesion.cjs');
const plugin = {
  ...handler,
  name: 'owner-csesi',
  commands: ['csesi'],
  category: 'owner'
};
module.exports = plugin;
