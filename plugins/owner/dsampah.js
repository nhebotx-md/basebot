'use strict';
const handler = require('./handlers/delsampah.cjs');
const plugin = {
  ...handler,
  name: 'owner-dsampah',
  commands: ['dsampah'],
  category: 'owner'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
