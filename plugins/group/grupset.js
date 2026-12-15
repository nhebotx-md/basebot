'use strict';
const handler = require('./handlers/group-settings.cjs');
const plugin = {
  ...handler,
  name: 'group-grupset',
  commands: ['grupset'],
  category: 'group'
};
module.exports = plugin;
