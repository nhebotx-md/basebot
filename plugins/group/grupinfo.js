'use strict';
const handler = require('./handlers/group-info.cjs');
const plugin = {
  ...handler,
  name: 'group-grupinfo',
  commands: ['grupinfo'],
  category: 'group'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
