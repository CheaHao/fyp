import { Module } from '@nestjs/common';
import { ProductsModule } from '@modules/products/products.module';
import { RetailersModule } from '@modules/retailers/retailers.module';
import { ApprovalsModule } from '@modules/approvals/approvals.module';
import { AidProgramsController, AidEligibilityController } from './controllers';
import {
  AidProgramsService,
  AidEligibilityService,
  SaraEligibilitySyncService,
  SaraRecommendationService,
} from './services';
import {
  AidProgramsRepository,
  AidProductEligibilityRepository,
  AidSupermarketEligibilityRepository,
} from './repositories';

// ─── AID MODULE ──────────────────────────────────────────────────────────────
//
// Manages government aid programs (e.g. SARA) and their eligibility rules.
//
// Key services:
//   AidProgramsService          — CRUD for aid programs
//   AidEligibilityService       — manual product/supermarket eligibility CRUD
//   SaraEligibilitySyncService  — batch MyKasih API eligibility checker
//
// The SaraEligibilitySyncService.syncAll() method queries all products with a
// barcode, checks each against the MyKasih public API, and upserts results
// into aid_product_eligibility. Triggered via:
//   POST /api/v1/aid/programs/:programId/sync/sara (admin-only)
// ─────────────────────────────────────────────────────────────────────────────

@Module({
  imports: [ProductsModule, RetailersModule, ApprovalsModule],
  controllers: [AidProgramsController, AidEligibilityController],
  providers: [
    AidProgramsService,
    AidEligibilityService,
    SaraEligibilitySyncService,
    SaraRecommendationService,
    AidProgramsRepository,
    AidProductEligibilityRepository,
    AidSupermarketEligibilityRepository,
  ],
  exports: [
    AidProgramsService,
    AidEligibilityService,
    SaraEligibilitySyncService,
    SaraRecommendationService,
  ],
})
export class AidModule {}
