'use strict';

const fs = require('node:fs');
const path = require('node:path');
const packageInfo = require('../../package.json');
const { loadConfig } = require('../config/config-loader');
const { createLogger } = require('../core/logging/logger.service');
const { PluginRegistry } = require('../core/plugins/plugin-registry');
const { findPluginFiles, loadPlugins } = require('../core/plugins/plugin-loader');
const { PluginManager } = require('../core/plugins/plugin-manager');
const { PluginWatchService } = require('../core/plugins/plugin-watch.service');
const { CommandDispatcher } = require('../core/messaging/command-dispatcher');
const { createMenuService } = require('../features/menu/menu.service');
const { createConnectionManager } = require('../core/connection/connection-manager');
const { createClientFactory } = require('../integrations/whatsapp/client');
const { DatabaseService } = require('../core/database/database.service');
const { UserService } = require('../core/database/user.service');
const { GroupService } = require('../core/database/group.service');
const { PluginStateRepository } = require('../core/database/plugin-state.repository');
const { HealthService } = require('../core/runtime/health.service');
const { JobQueue } = require('../core/runtime/job-queue.service');
const { createDownloaderService } = require('../features/downloader/downloader.service');
const { SystemDoctorService } = require('../core/runtime/system-doctor.service');
const { createBackupService } = require('../core/database/backup.service');
const { FinanceService } = require('../features/finance/finance.service');

async function createApp(options = {}) {
  const bootStarted = performance.now();
  const config = options.config || loadConfig();
  const logger =
    options.logger ||
    createLogger({
      timezone: config.timezone,
      level: config.logging.level,
      format: config.logging.format,
      colors: config.logging.color === 'always' ? true : config.logging.color === 'never' ? false : undefined,
      file: config.logging.fileEnabled
        ? {
            directory: config.paths.logs,
            filename: config.logging.fileName,
            maxBytes: config.logging.fileMaxBytes,
            maxFiles: config.logging.fileMaxFiles
          }
        : null
    });
  for (const directory of [
    config.paths.session,
    config.paths.temp,
    config.paths.logs,
    config.paths.database || './data/database'
  ])
    fs.mkdirSync(path.resolve(directory), { recursive: true, mode: 0o700 });

  const startupDetails = {
    version: packageInfo.version,
    node: process.version,
    mode: config.publicMode ? 'public' : 'self',
    prefix: config.prefix,
    timezone: config.timezone,
    baileysLogLevel: config.logging.baileysLevel || 'warn',
    logLevel: config.logging.level || 'info',
    fileLogEnabled: config.logging.fileEnabled
  };
  if (typeof logger.startup === 'function') logger.startup({ name: config.botName, ...startupDetails });
  else logger.info('MUSE-MD memulai runtime.', startupDetails);

  const database =
    options.database ||
    new DatabaseService({ directory: config.paths.database || './data/database', logger });
  const backupService =
    options.backupService ||
    createBackupService({
      database,
      logger,
      owners: config.owners,
      maxBackups: config.backups?.retention,
      intervalMs: config.backups?.intervalMs
    });
  if (!options.database) {
    await backupService.recoverBeforeInit();
    await database.init();
  }
  logger.stage?.('DATABASE', 'Penyimpanan JSON siap', 'success');
  const users =
    options.users ||
    new UserService({
      database,
      expPerMessage: config.profile?.expPerMessage ?? 5,
      expCooldownMs: config.profile?.expCooldownMs ?? 60000
    });
  const groups = options.groups || new GroupService({ database });
  const pluginStateRepository = options.pluginStateRepository || new PluginStateRepository({ database });
  const financeService = options.financeService || new FinanceService({ database });

  const pluginDirectory = path.resolve(config.plugins.directory);
  const pluginFiles = findPluginFiles(pluginDirectory);
  const registry = new PluginRegistry({ logger });
  const loaded = loadPlugins({ directory: pluginDirectory, registry, logger, reload: config.plugins.reload });
  const disabledPlugins = await pluginStateRepository.getDisabledPlugins();
  for (const name of disabledPlugins) registry.disable(name);
  const pluginManager = new PluginManager({
    registry,
    directory: pluginDirectory,
    logger,
    stateRepository: pluginStateRepository
  });
  const downloaderService = options.downloaderService || createDownloaderService(config.downloaders || {});
  registry.downloaderService = downloaderService;
  const pluginWatchService = new PluginWatchService({
    manager: pluginManager,
    directory: pluginDirectory,
    logger,
    debounceMs: config.plugins.watchDebounceMs
  });
  pluginManager.watchService = pluginWatchService;
  registry.userService = users;
  registry.groupService = groups;
  registry.databaseService = database;
  registry.backupService = backupService;
  registry.financeService = financeService;
  registry.pluginManager = pluginManager;
  const activePlugins = registry.list({ includeDisabled: false });
  const commandCount = activePlugins.reduce((total, plugin) => total + plugin.commands.length, 0);
  const skippedFiles = Math.max(0, pluginFiles.length - loaded.length);
  if (typeof logger.plugins === 'function') {
    const categories = Object.create(null);
    for (const { category } of activePlugins) categories[category] = (categories[category] || 0) + 1;
    logger.plugins({
      discovered: pluginFiles.length,
      loaded: loaded.length,
      active: activePlugins.length,
      skipped: skippedFiles,
      commands: commandCount,
      categories,
      plugins: activePlugins.map(plugin => plugin.name).sort()
    });
  }
  if (skippedFiles) {
    logger.warn('Pemuatan plugin belum lengkap; plugin yang gagal tetap dicatat beserta penyebabnya.', {
      directory: path.relative(process.cwd(), pluginDirectory) || '.',
      discovered: pluginFiles.length,
      loaded: loaded.length,
      skipped: skippedFiles,
      commands: commandCount
    });
  } else if (typeof logger.plugins !== 'function') {
    logger.info('Plugin registry siap.', {
      directory: path.relative(process.cwd(), pluginDirectory) || '.',
      discovered: pluginFiles.length,
      loaded: loaded.length,
      skipped: 0,
      commands: commandCount,
      plugins: activePlugins.map(plugin => plugin.name).sort()
    });
  }
  if (pluginFiles.length === 0)
    logger.warn('Tidak ada file plugin yang ditemukan.', {
      directory: path.relative(process.cwd(), pluginDirectory) || '.'
    });

  const menuService = createMenuService({
    registry,
    config,
    database,
    version: packageInfo.version,
    startedAt: Date.now()
  });
  registry.menuService = menuService;
  const jobQueue = new JobQueue({
    concurrency: config.commandLimits?.maxConcurrent ?? 20,
    maxQueued: config.commandLimits?.maxQueued ?? 100
  });
  logger.stage?.('JOB QUEUE', jobQueue.concurrency + ' paralel · kapasitas ' + jobQueue.maxQueued, 'success');
  registry.jobQueue = jobQueue;
  const dispatcher = new CommandDispatcher({
    registry,
    logger,
    menuService,
    jobQueue,
    rateLimit: config.commandLimits?.rateLimit ?? 8,
    rateWindowMs: config.commandLimits?.rateWindowMs ?? 10000,
    maxConcurrentCommands: config.commandLimits?.maxConcurrent ?? 20,
    maxQueuedCommands: config.commandLimits?.maxQueued ?? 100
  });
  const createClient = createClientFactory({ config, logger });
  const connection = createConnectionManager({
    config,
    registry,
    dispatcher,
    logger,
    createClient,
    userService: users,
    groupService: groups
  });
  const healthService = new HealthService({
    registry,
    connection,
    database,
    pluginManager,
    pluginWatchService,
    jobQueue,
    startupStats: {
      discovered: pluginFiles.length,
      loaded: loaded.length,
      skipped: skippedFiles,
      commands: commandCount
    }
  });
  registry.healthService = healthService;
  const doctorService = new SystemDoctorService({
    config,
    database,
    registry,
    connection,
    pluginManager,
    downloaderService
  });
  registry.doctorService = doctorService;
  return {
    config,
    logger,
    registry,
    pluginManager,
    database,
    users,
    groups,
    dispatcher,
    connection,
    healthService,
    jobQueue,
    doctorService,
    backupService,
    financeService,
    pluginWatchService,
    async start() {
      backupService.start();
      if (config.plugins.autoReload !== false) {
        pluginWatchService.start();
        logger.stage?.('PLUGIN WATCHER', 'Muat ulang otomatis aktif', 'success');
      } else {
        logger.stage?.('PLUGIN WATCHER', 'Muat ulang otomatis nonaktif', 'info');
      }
      logger.stage?.('RUNTIME', 'Menyiapkan koneksi WhatsApp', 'running');
      await connection.start();
      const durationMs = Math.round(performance.now() - bootStarted);
      if (logger.stage)
        logger.stage('RUNTIME', 'Inisialisasi selesai dalam ' + durationMs + ' ms', 'success');
      else
        logger.info('Runtime MUSE-MD aktif.', {
          plugins: activePlugins.length,
          commands: commandCount,
          durationMs
        });
    },
    async stop(options = {}) {
      const shutdownStartedAt = Date.now();
      logger.stage?.('SHUTDOWN', 'Menutup antrean dan layanan', 'running');
      pluginWatchService.close();
      await jobQueue.close();
      healthService.stop();
      backupService.stop();
      await connection.stop();
      await database.close();
      logger.shutdown?.({
        signal: options.signal || 'MANUAL',
        status: 'CLEAN EXIT',
        durationMs: Date.now() - shutdownStartedAt
      });
      await logger.close?.();
    }
  };
}

async function startApp(options) {
  const app = await createApp(options);
  const shutdown = signal => {
    app.logger.info('Shutdown terkontrol dimulai.', { signal });
    app
      .stop({ signal })
      .then(() => process.exit(0))
      .catch(error => {
        app.logger.error('Shutdown gagal.', { error });
        process.exit(1);
      });
  };
  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
  await app.start();
  return app;
}

module.exports = { createApp, startApp };
