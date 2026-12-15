'use strict';
const handler = require('./handlers/group-requests.cjs');
const plugin = {
  ...handler,
  name: 'group-permintaanmasuk',
  commands: ['permintaanmasuk'],
  category: 'group'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
