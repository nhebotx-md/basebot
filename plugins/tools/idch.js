'use strict';
const handler = require('./handlers/idch.cjs');
const plugin = {
  ...handler,
  name: 'tools-idch',
  commands: ['idch'],
  category: 'tools'
};
module.exports = plugin;
