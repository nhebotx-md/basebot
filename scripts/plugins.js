'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { resolveSettingsPath } = require('../src/config/config-loader');
const { loadPlugins } = require('../src/core/plugins/plugin-loader');
const { PluginRegistry } = require('../src/core/plugins/plugin-registry');
const { resolveMenuCommand } = require('../src/features/menu/menu.service');

function catalog(directory) {
  const registry = new PluginRegistry();
  const failed = [];
  loadPlugins({
    directory,
    registry,
    logger: {
      error(message, { file, error }) {
        failed.push(`${file} — ${error.message}`);
      }
    }
  });
  if (failed.length) throw new Error(failed.join('\n'));
  return registry;
}

function locate(directory, registry, query) {
  const key = query.toLowerCase();
  const menu = resolveMenuCommand(key);
  const plugin = registry.getByCommand(key) || registry.get(key) || (menu && registry.getByCommand(menu));
  if (!plugin) {
    if (registry.categories().includes(key)) return ['Kategori ' + key, 'src/features/menu/menu.service.js'];
    throw new Error(`Perintah "${query}" tidak ditemukan. Jalankan npm run cari untuk melihat daftarnya.`);
  }
  const file = path.resolve(directory, plugin.filePath);
  const paths = [file];
  // Tampilkan dependensi yang benar-benar dimuat, termasuk handler milik alias.
  for (const child of require.cache[require.resolve(file)].children) {
    if (child.filename.endsWith('.cjs') && child.filename.startsWith(directory + path.sep))
      paths.push(child.filename);
  }
  const features = path.resolve(__dirname, '../src/features') + path.sep;
  for (const source of [...paths]) {
    for (const child of require.cache[require.resolve(source)].children) {
      if (child.filename.startsWith(features)) paths.push(child.filename);
    }
  }
  if (resolveMenuCommand(plugin.commands[0])) paths.push(path.join(features, 'menu/menu.service.js'));
  return [
    `${plugin.commands.join(', ')} · ${plugin.category} · ${plugin.description}`,
    ...[...new Set(paths)].map(source => path.relative(process.cwd(), source))
  ];
}

function createPlugin(directory, registry, category, command) {
  if (
    !category ||
    !command ||
    !/^[a-z0-9][a-z0-9_-]{0,31}$/.test(category) ||
    ['node_modules', 'coverage'].includes(category) ||
    !/^[a-z0-9][a-z0-9_-]{0,39}$/.test(command) ||
    category.length + command.length > 63
  ) {
    throw new Error(
      'Nama kategori atau perintah tidak valid. Gunakan huruf kecil, angka, strip atau garis bawah.'
    );
  }
  const name = category + '-' + command;
  if (
    registry.getByCommand(command) ||
    registry.get(command) ||
    registry.get(name) ||
    resolveMenuCommand(command) ||
    registry.categories().includes(command) ||
    command === category
  ) {
    throw new Error('Nama tersebut sudah dipakai oleh plugin, kategori atau menu.');
  }
  const folder = path.resolve(directory, category);
  if (!fs.existsSync(folder)) fs.mkdirSync(folder);
  if (!fs.lstatSync(folder).isDirectory()) throw new Error('Kategori harus berupa direktori lokal biasa.');
  const file = path.join(folder, command + '.js');
  let permissions = '{}';
  if (category === 'owner') permissions = '{ ownerOnly: true }';
  if (category === 'group') permissions = '{ groupOnly: true, adminOnly: true }';
  const source = `'use strict';

module.exports = {
  name: '${name}',
  commands: ['${command}'],
  category: '${category}',
  description: 'Contoh perintah ${command}.',
  usage: '.${command}',
  permissions: ${permissions},
  async execute(ctx) {
    await ctx.reply('Halo! Perintah ${command} sudah aktif.');
  }
};
`;
  fs.writeFileSync(file, source, { flag: 'wx' });
  return file;
}

function main([action, ...args]) {
  const settings = require(resolveSettingsPath());
  const directory = path.resolve(settings.plugins?.directory || './plugins');
  const registry = catalog(directory);
  if (action === 'cari' && args.length === 0) {
    for (const category of registry.categories()) {
      console.log(
        category +
          ' — ' +
          registry
            .listByCategory(category)
            .flatMap(p => p.commands)
            .sort()
            .join(', ')
      );
    }
  } else if (action === 'cari' && args.length === 1) {
    const prefix = settings.prefix || '.';
    const key = args[0].startsWith(prefix) ? args[0].slice(prefix.length) : args[0];
    console.log(locate(directory, registry, key).join('\n'));
  } else if (action === 'buat' && args.length === 2) {
    const file = createPlugin(directory, registry, ...args);
    console.log('Edit ' + path.relative(process.cwd(), file) + ' lalu jalankan npm run check dan npm test.');
  } else {
    throw new Error('Gunakan npm run cari -- welcome atau npm run buat -- tools halo');
  }
}

if (require.main === module) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
module.exports = { catalog, locate, createPlugin };
