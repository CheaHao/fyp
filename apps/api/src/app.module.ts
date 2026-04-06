import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import { validateEnv } from '@valuetrack/config';
import { DatabaseModule } from './database/database.module';
import { HealthModule } from './modules/health/health.module';
import { UsersModule } from './modules/users/users.module';
import { ProductsModule } from './modules/products/products.module';
import { RetailersModule } from './modules/retailers/retailers.module';
import { PricingModule } from './modules/pricing/pricing.module';
import { CartModule } from './modules/cart/cart.module';
import { SearchModule } from './modules/search/search.module';
import { SpendingModule } from './modules/spending/spending.module';
import { AidModule } from './modules/aid/aid.module';
import { AlertsModule } from './modules/alerts/alerts.module';
import { JobsModule } from './modules/jobs/jobs.module';
import { ImportsModule } from './modules/imports/imports.module';
import { IngestionModule } from './modules/ingestion/ingestion.module';
import { PreferencesModule } from './modules/preferences/preferences.module';
import { QueueAdminModule } from './workers/queue-admin.module';
import { ApprovalsModule } from './modules/approvals/approvals.module';
import { AuditModule } from './modules/audit/audit.module';
import { NotificationsModule } from './modules/notifications/notifications.module';

@Module({
  imports: [
    // Global config — validates env vars at startup
    ConfigModule.forRoot({
      isGlobal: true,
      validate: (config) => validateEnv(config),
    }),

    // Database (Drizzle ORM + PostgreSQL)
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

    // Feature modules
    HealthModule,
    UsersModule,
    ProductsModule,
    RetailersModule,
    PricingModule,
    CartModule,
    SearchModule,
    SpendingModule,
    AidModule,
    AlertsModule,
    JobsModule,
    ImportsModule,
    IngestionModule,
    PreferencesModule,
    QueueAdminModule,
    ApprovalsModule,
    AuditModule,
    NotificationsModule,
  ],
})
export class AppModule {}
