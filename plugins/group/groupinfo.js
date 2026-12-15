'use strict';
const handler = require('./handlers/group-info.cjs');
const plugin = {
  ...handler,
  name: 'group-groupinfo',
  commands: ['groupinfo'],
  category: 'group'
};
module.exports = plugin;
