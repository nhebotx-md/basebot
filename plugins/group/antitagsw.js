'use strict';
const handler = require('./handlers/anti-status-mention.cjs');
const plugin = {
  ...handler,
  name: 'group-antitagsw',
  commands: ['antitagsw'],
  category: 'group'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
