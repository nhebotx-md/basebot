'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const files = ['index.js', 'settings.example.js'];
for (const folder of ['src', 'plugins', 'scripts', 'start/lib', 'tests']) {
  for (const entry of fs.readdirSync(path.join(root, folder), { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !/\.c?js$/.test(entry.name)) continue;
    const file = path.relative(root, path.join(entry.parentPath, entry.name));
    if (!file.split(path.sep).some(part => part.startsWith('.') || part === 'node_modules')) files.push(file);
  }
}

for (const file of files) {
  const result = spawnSync(process.execPath, ['--check', file], { cwd: root, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(1);
}
console.log(`Sintaks ${files.length} file JavaScript valid.`);
