'use strict';
const handler = require('./handlers/group-members.cjs');
const plugin = {
  ...handler,
  name: 'group-groupmember',
  commands: ['groupmember'],
  category: 'group'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
