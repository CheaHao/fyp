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
