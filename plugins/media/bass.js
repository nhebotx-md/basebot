'use strict';
const handler = require('./handlers/voicechanger.cjs');
const plugin = {
  ...handler,
  name: 'media-bass',
  commands: ['bass'],
  category: 'media'
};
module.exports = plugin;
