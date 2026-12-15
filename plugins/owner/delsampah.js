'use strict';
const handler = require('./handlers/delsampah.cjs');
const plugin = {
  ...handler,
  name: 'owner-delsampah',
  commands: ['delsampah'],
  category: 'owner'
};
module.exports = plugin;
