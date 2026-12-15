'use strict';
const handler = require('./handlers/message-wrappers.cjs');
const plugin = {
  ...handler,
  name: 'message-viewonce',
  commands: ['viewonce'],
  category: 'message'
};
delete plugin.events;
delete plugin.onEvent;
module.exports = plugin;
