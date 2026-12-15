'use strict';
const handler = require('./handlers/ai-image-transform.cjs');
const plugin = {
  ...handler,
  name: 'image-tobotak',
  commands: ['tobotak'],
  category: 'image'
};
module.exports = plugin;
