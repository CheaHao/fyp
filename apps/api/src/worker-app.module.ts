// ─── Worker App Module (NestJS root module for the worker process) ──────────
//
// This is the counterpart of AppModule but for the worker container.
// It wires:
//   • ConfigModule — env validation
//   • DatabaseModule — Drizzle ORM + PostgreSQL
//   • BullModule — Redis connection for BullMQ job queues
//   • WorkerModule — registers queues + processor classes
//
// Unlike AppModule, this does NOT import HTTP controllers or auth guards.
// ─────────────────────────────────────────────────────────────────────────────

import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import { validateEnv } from '@valuetrack/config';
import { DatabaseModule } from './database/database.module';
import { WorkerModule } from './workers/worker.module';
import { AuditModule } from './modules/audit/audit.module';

@Module({
  imports: [
    // Global config — validates env vars at startup
    ConfigModule.forRoot({
      isGlobal: true,
      validate: (config) => validateEnv(config),
    }),

    // Database (Drizzle ORM + PostgreSQL + Redis)
    DatabaseModule,

    // AuditModule is @Global — makes AuditService available to all modules
    // loaded by the worker (e.g. ProductsModule controllers use AuditInterceptor)
    AuditModule,

    // BullMQ (Redis job queues)
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        connection: {
          url: configService.getOrThrow<string>('REDIS_URL'),
        },
      }),
    }),

    // Worker infrastructure + queue registrations
    WorkerModule,

    // Concrete worker processor modules will be added here by sub-phases (11b-11e)
  ],
})
export class WorkerAppModule {}
