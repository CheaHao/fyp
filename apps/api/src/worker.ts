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
