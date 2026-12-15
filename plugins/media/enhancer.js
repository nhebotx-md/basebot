'use strict';
const handler = require('./handlers/image-enhancer.cjs');
const plugin = {
  ...handler,
  name: 'media-enhancer',
  commands: ['enhancer'],
  category: 'media'
};
module.exports = plugin;
