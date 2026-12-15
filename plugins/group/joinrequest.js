'use strict';
const handler = require('./handlers/group-request-action.cjs');
const plugin = {
  ...handler,
  name: 'group-joinrequest',
  commands: ['joinrequest'],
  category: 'group'
};
module.exports = plugin;
