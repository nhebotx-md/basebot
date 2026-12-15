'use strict';
const handler = require('./handlers/hidetag.cjs');
const plugin = {
  ...handler,
  name: 'group-hidetag',
  commands: ['hidetag'],
  category: 'group'
};
module.exports = plugin;
