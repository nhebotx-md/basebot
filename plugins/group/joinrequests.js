'use strict';
const handler = require('./handlers/group-requests.cjs');
const plugin = {
  ...handler,
  name: 'group-joinrequests',
  commands: ['joinrequests'],
  category: 'group'
};
module.exports = plugin;
