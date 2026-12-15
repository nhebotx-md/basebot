'use strict';
const handler = require('./handlers/poll.cjs');
const plugin = {
  ...handler,
  name: 'message-poll',
  commands: ['poll'],
  category: 'message'
};
module.exports = plugin;
