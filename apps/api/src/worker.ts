// ─── Worker Process Entrypoint ─────────────────────────────────────────────────
//
// Boots a NestJS application context (no HTTP server) that runs BullMQ
// worker processors. Each processor listens on a named Redis queue and
// executes jobs (ingestion scrapes, forecasts, alerts, imports).
//
// In Docker this runs inside the worker container with Xvfb providing a
// virtual display for headed-mode Chromium (required by the AEON adapter
// to bypass DataDome anti-bot detection).
//
// Lifecycle: bootstrap → listen for SIGTERM/SIGINT → graceful shutdown.
// ─────────────────────────────────────────────────────────────────────────────

import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { WorkerAppModule } from './worker-app.module';

async function bootstrap() {
  const logger = new Logger('WorkerBootstrap');

  // Survive stray async errors. The scrapers fire thousands of fetches per run
  // (Pandan alone fetches ~9,600 product pages); a single rejected promise that
  // escapes a try/catch would otherwise crash the Node process — Node's default
  // for an unhandledRejection is to terminate, sometimes with exit code 0, which
  // looked like a clean shutdown but was actually killing in-flight ingestion
  // jobs mid-run. Log and keep running instead; BullMQ's own error handling
  // deals with genuinely failed jobs.
  process.on('unhandledRejection', (reason) => {
    logger.error(
      `Unhandled promise rejection (continuing): ${
        reason instanceof Error ? reason.stack || reason.message : String(reason)
      }`,
    );
  });
  process.on('uncaughtException', (error) => {
    logger.error(`Uncaught exception (continuing): ${error.stack || error.message}`);
  });

  // Create standalone app — no HTTP server
  const app = await NestFactory.createApplicationContext(WorkerAppModule);

  logger.log('Worker process started — listening for BullMQ jobs');

  // Graceful shutdown
  const shutdown = async (signal: string) => {
    logger.log(`Received ${signal}, shutting down gracefully...`);
    await app.close();
    logger.log('Worker process shut down');
    process.exit(0);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

bootstrap().catch((error) => {
  const logger = new Logger('WorkerBootstrap');
  logger.error('Worker failed to start', error);
  process.exit(1);
});
