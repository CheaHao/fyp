import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import { validateEnv } from '@valuetrack/config';
import { DatabaseModule } from './database/database.module';
import { WorkerModule } from './workers/worker.module';

@Module({
  imports: [
    // Global config — validates env vars at startup
    ConfigModule.forRoot({
      isGlobal: true,
      validate: (config) => validateEnv(config),
    }),

    // Database (Drizzle ORM + PostgreSQL + Redis)
    DatabaseModule,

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
