'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const root = path.resolve(__dirname, '../../..');

function bytes(value) {
  if (!Number.isFinite(value) || value < 0) return '—';
  if (value < 1024) return value + ' B';
  const i = Math.min(4, Math.floor(Math.log(value) / Math.log(1024)));
  return (value / 1024 ** i).toFixed(i >= 3 ? 2 : 1) + ' ' + ['B', 'KiB', 'MiB', 'GiB', 'TiB'][i];
}

function capacity(total, free, available = free) {
  if (
    ![total, free, available].every(Number.isFinite) ||
    total <= 0 ||
    free < 0 ||
    free > total ||
    available < 0 ||
    available > total
  )
    return null;
  return { total, used: total - free, available, percent: Math.round((100 * (total - free)) / total) };
}

async function systemRam() {
  try {
    const info = await fs.readFile('/proc/meminfo', 'utf8');
    const total = Number(info.match(/^MemTotal:\s+(\d+)/m)?.[1]);
    const available = Number(info.match(/^MemAvailable:\s+(\d+)/m)?.[1]);
    if (total && Number.isFinite(available)) return capacity(total * 1024, available * 1024);
  } catch {
    /* Android may restrict /proc. */
  }
  try {
    return capacity(os.totalmem(), os.freemem());
  } catch {
    return null;
  }
}

async function diskSpace(directory = root) {
  try {
    const { bsize, blocks, bfree, bavail } = await fs.statfs(directory);
    return capacity(bsize * blocks, bsize * bfree, bsize * bavail);
  } catch {
    return null;
  }
}

// Count regular files once, skip links and other mounts, and never open file contents.
async function folderSize(directory) {
  const { dev } = await fs.stat(directory, { bigint: true });
  const stack = [directory];
  const seen = new Set();
  let size = 0;
  let partial = false;
  const deadline = performance.now() + 15000;
  while (stack.length) {
    const dir = stack.pop();
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      partial = true;
      continue;
    }
    for (let i = 0; i < entries.length; i += 12) {
      if (performance.now() > deadline) return { size, partial: true };
      await Promise.all(
        entries.slice(i, i + 12).map(async entry => {
          if (!entry.isFile() && !entry.isDirectory()) return;
          const file = path.join(dir, entry.name);
          let stat;
          try {
            stat = await fs.lstat(file, { bigint: true });
          } catch {
            partial = true;
            return;
          }
          if (stat.dev !== dev || stat.isSymbolicLink()) return;
          if (stat.isDirectory()) {
            stack.push(file);
            return;
          }
          if (!stat.isFile()) return;
          if (stat.nlink > 1n) {
            if (seen.has(stat.ino)) return;
            seen.add(stat.ino);
          }
          size += Number(stat.size);
        })
      );
    }
  }
  return { size, partial };
}

function createFolderCache(scan = () => folderSize(root), now = Date.now) {
  let cache;
  let pending;
  return async () => {
    if (cache && now() - cache.at < 300000) return cache;
    if (!pending) {
      pending = Promise.resolve()
        .then(scan)
        .then(result => {
          cache = { ...result, at: now() };
          return cache;
        })
        .catch(() => null)
        .finally(() => {
          pending = null;
        });
    }
    let timer;
    try {
      return await Promise.race([
        pending,
        new Promise(resolve => {
          timer = setTimeout(() => resolve({ scanning: true }), 2000);
        })
      ]);
    } finally {
      clearTimeout(timer);
    }
  };
}

const cachedSize = createFolderCache();
async function storageSnapshot() {
  const [ram, disk, folder] = await Promise.all([systemRam(), diskSpace(), cachedSize()]);
  const folderText = folder?.scanning ? 'Menghitung…' : (folder?.partial ? '≥ ' : '') + bytes(folder?.size);
  return { ram, disk, folderText };
}

module.exports = { storageSnapshot, bytes, folderSize, capacity, createFolderCache, diskSpace };
