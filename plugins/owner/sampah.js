'use strict';
const handler = require('./handlers/sampah.cjs');
const plugin = {
  ...handler,
  name: 'owner-sampah',
  commands: ['sampah'],
  category: 'owner'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
