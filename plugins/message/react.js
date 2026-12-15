'use strict';
const handler = require('./handlers/actions.cjs');
const plugin = {
  ...handler,
  name: 'message-react',
  commands: ['react'],
  category: 'message'
};
module.exports = plugin;
