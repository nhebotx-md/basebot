'use strict';
const handler = require('./handlers/group-members.cjs');
const plugin = {
  ...handler,
  name: 'group-anggota',
  commands: ['anggota'],
  category: 'group'
};
module.exports = plugin;
