'use strict';
const handler = require('./handlers/anti-status-mention.cjs');
const plugin = {
  ...handler,
  name: 'group-antiswgc',
  commands: ['antiswgc'],
  category: 'group'
};
module.exports = plugin;
