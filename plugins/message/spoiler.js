'use strict';
const handler = require('./handlers/message-wrappers.cjs');
const plugin = {
  ...handler,
  name: 'message-spoiler',
  commands: ['spoiler'],
  category: 'message'
};
module.exports = plugin;
