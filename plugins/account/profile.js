'use strict';
const handler = require('./handlers/profile.cjs');
const plugin = {
  ...handler,
  name: 'account-profile',
  commands: ['profile'],
  category: 'account'
};
module.exports = plugin;
