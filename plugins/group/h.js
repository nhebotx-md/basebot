'use strict';
const handler = require('./handlers/hidetag.cjs');
const plugin = {
  ...handler,
  name: 'group-h',
  commands: ['h'],
  category: 'group'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
