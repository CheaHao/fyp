import { Injectable, NotFoundException, ForbiddenException, Logger } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { getQueueToken } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { ApprovalsRepository } from '../repositories';
import { UsersService } from '@modules/users/services';
import { EmailService } from '@common/services/email.service';
import { FirebaseService } from '@common/services/firebase.service';
import { ProductsService, CategoriesService } from '@modules/products/services';
import { SupermarketsService, StoresService } from '@modules/retailers/services';
import { AidEligibilityService } from '@modules/aid/services';
import { JobsService } from '@modules/jobs/services';
import { UserRole, QueueName, JobType, TriggerType, AidSource } from '@valuetrack/shared-types';
import { hasMinRole } from '@common/constants/permissions';

@Injectable()
export class ApprovalsService {
  private readonly logger = new Logger(ApprovalsService.name);

  constructor(
    private readonly approvalsRepo: ApprovalsRepository,
    private readonly usersService: UsersService,
    private readonly emailService: EmailService,
    private readonly firebaseService: FirebaseService,
    private readonly moduleRef: ModuleRef,
  ) {}

  async createRequest(data: {
    requestType: string;
    requestedBy: string;
    entityType: string;
    entityId?: string;
    payload?: unknown;
  }) {
    const request = await this.approvalsRepo.create(data);
    this.logger.log(
      `Approval request created: ${request.requestId} (${data.requestType} on ${data.entityType}/${data.entityId ?? 'N/A'})`,
    );

    // Notify managers/admins before returning so the request can't be lost
    // if the process is recycled immediately after the response.
    await this.notifyManagersOfNewRequest(data);

    return request;
  }

  private async notifyManagersOfNewRequest(data: {
    requestType: string;
    requestedBy: string;
    entityType: string;
    entityId?: string;
    payload?: unknown;
  }) {
    const [requester, managerEmails, managerIds] = await Promise.all([
      this.usersService.findById(data.requestedBy),
      this.usersService.findManagerEmails(),
      this.usersService.findManagerUserIds(),
    ]);

    const recipients = this.normalizeRecipients(managerEmails);
    this.logger.log(
      `Approval request recipients resolved for ${data.requestType} on ${data.entityType}: ${recipients.join(', ') || '(none)'}`,
    );
    if (recipients.length === 0) {
      this.logger.warn(
        `Skipping approval request email for ${data.requestType} on ${data.entityType} because no manager/admin recipients were found`,
      );
      return;
    }

    const entityName =
      data.payload && typeof data.payload === 'object' && 'entityName' in data.payload
        ? (data.payload as { entityName: string }).entityName
        : undefined;

    const emailPayload = {
      requesterEmail: requester.email,
      requestType: data.requestType,
      entityType: data.entityType,
      entityId: data.entityId,
      entityName,
    };

    await this.sendApprovalRequestEmails(recipients, emailPayload);
    await this.sendApprovalRequestPush(
      managerIds,
      requester.email,
      data.requestType,
      data.entityType,
    );
  }

  private normalizeRecipients(emails: string[]): string[] {
    return [...new Set(emails.map((email) => email.trim()).filter((email) => email.length > 0))];
  }

  private async sendApprovalRequestEmails(
    recipients: string[],
    data: {
      requesterEmail: string;
      requestType: string;
      entityType: string;
      entityId?: string;
      entityName?: string;
    },
  ): Promise<void> {
    const results = await Promise.allSettled(
      recipients.map((recipient) => this.emailService.sendApprovalRequestEmail(recipient, data)),
    );

    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        const reason =
          result.reason instanceof Error ? result.reason.message : String(result.reason);
        this.logger.error(
          `Failed to send approval request email to ${recipients[index]}: ${reason}`,
        );
      }
    });
  }

  private async sendApprovalRequestPush(
    managerIds: string[],
    requesterEmail: string,
    requestType: string,
    entityType: string,
  ): Promise<void> {
    if (managerIds.length === 0) return;

    try {
      await this.firebaseService.sendToUsers(
        managerIds,
        {
          title: 'New Approval Request',
          body: `${requesterEmail} requested ${requestType} on ${entityType}`,
        },
        { type: 'approval_request', requestType },
      );
    } catch (err) {
      this.logger.error(
        `Failed to send approval request push notification: ${(err as Error).message}`,
      );
    }
  }

  async findPendingByEntity(entityType: string, entityId: string) {
    return this.approvalsRepo.findPendingByEntity(entityType, entityId);
  }

  async findAll(opts: { status?: string; page: number; limit: number }) {
    return this.approvalsRepo.findAll(opts);
  }

  async findById(requestId: string) {
    const request = await this.approvalsRepo.findById(requestId);
    if (!request) {
      throw new NotFoundException(`Approval request ${requestId} not found`);
    }
    return request;
  }

  async review(
    requestId: string,
    reviewer: { userId: string; role: string },
    status: 'approved' | 'rejected',
    reviewNote?: string,
  ) {
    const request = await this.approvalsRepo.findById(requestId);
    if (!request) {
      throw new NotFoundException(`Approval request ${requestId} not found`);
    }

    if (request.status !== 'pending') {
      throw new ForbiddenException('This request has already been reviewed');
    }

    // Only manager+ can review
    if (!hasMinRole(reviewer.role, UserRole.MANAGER)) {
      throw new ForbiddenException('Only managers and admins can review approval requests');
    }

    // Requester cannot review their own request
    if (request.requestedBy === reviewer.userId) {
      throw new ForbiddenException('You cannot review your own request');
    }

    const reviewed = await this.approvalsRepo.review(
      requestId,
      reviewer.userId,
      status,
      reviewNote,
    );
    if (!reviewed) {
      throw new NotFoundException('Request was already reviewed by another user');
    }

    this.logger.log(`Approval request ${requestId} ${status} by ${reviewer.userId}`);

    // If approved, execute the action and mark as executed
    if (status === 'approved') {
      try {
        await this.executeApprovedAction(request);
        await this.approvalsRepo.markExecuted(requestId);
      } catch (err) {
        this.logger.error(
          `Failed to execute approved action for ${requestId}: ${(err as Error).message}`,
        );
        throw err;
      }
    }

    // Fire-and-forget: notify the requester via email
    this.notifyRequesterOfReview(
      request.requestedBy,
      reviewer.userId,
      request,
      status,
      reviewNote,
    ).catch((err) => this.logger.error(`Failed to send approval reviewed email: ${err.message}`));

    return reviewed;
  }

  private async notifyRequesterOfReview(
    requestedBy: string,
    reviewerId: string,
    request: { requestType: string; entityType: string; payload: unknown },
    status: 'approved' | 'rejected',
    reviewNote?: string,
  ) {
    const [requester, reviewerUser] = await Promise.all([
      this.usersService.findById(requestedBy),
      this.usersService.findById(reviewerId),
    ]);

    const statusLabel = status === 'approved' ? 'Approved' : 'Rejected';
    const entityName =
      request.payload && typeof request.payload === 'object' && 'entityName' in request.payload
        ? (request.payload as { entityName: string }).entityName
        : undefined;

    await Promise.all([
      this.emailService.sendApprovalReviewedEmail(requester.email, {
        reviewerEmail: reviewerUser.email,
        requestType: request.requestType,
        entityType: request.entityType,
        entityName,
        status,
        reviewNote,
      }),
      this.firebaseService.sendToUsers(
        [requestedBy],
        {
          title: `Request ${statusLabel}`,
          body: `Your ${request.requestType} request has been ${status}`,
        },
        { type: 'approval_reviewed', status },
      ),
    ]);
  }

  /**
   * Dynamically resolve the entity service via ModuleRef and execute the approved action.
   * Uses { strict: false } to search the entire IoC container, avoiding circular module imports.
   */
  private async executeApprovedAction(request: {
    requestType: string;
    entityType: string;
    entityId: string | null;
    requestedBy: string;
    payload: unknown;
  }) {
    // Handle ingestion/seed/forecast job requests
    if (this.isIngestionRequest(request.requestType)) {
      await this.executeIngestionAction(request);
      return;
    }

    // Handle aid eligibility CRUD requests
    if (this.isAidEligibilityRequest(request.requestType)) {
      await this.executeAidEligibilityAction(request);
      return;
    }

    if (!request.entityId) {
      this.logger.warn(`Approval request has no entityId, skipping execution`);
      return;
    }

    // Map entity types to their NestJS service class (used as DI token for ModuleRef)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const serviceMap: Record<string, { token: any; method: string }> = {
      product: { token: ProductsService, method: 'delete' },
      category: { token: CategoriesService, method: 'delete' },
      supermarket: { token: SupermarketsService, method: 'delete' },
      store: { token: StoresService, method: 'delete' },
    };

    const config = serviceMap[request.entityType];
    if (!config) {
      this.logger.warn(`No action handler registered for entity type: ${request.entityType}`);
      return;
    }

    try {
      const service = this.moduleRef.get(config.token, { strict: false });
      await service[config.method](request.entityId);
      this.logger.log(
        `Executed approved action: ${config.method}(${request.entityId}) on ${request.entityType}`,
      );
    } catch (err) {
      this.logger.error(
        `Failed to execute action for ${request.entityType}/${request.entityId}: ${(err as Error).message}`,
      );
      throw err;
    }
  }

  private isIngestionRequest(requestType: string): boolean {
    return ['trigger_ingestion', 'trigger_seed', 'trigger_forecast'].includes(requestType);
  }

  private isAidEligibilityRequest(requestType: string): boolean {
    return [
      'create_product_eligibility',
      'update_product_eligibility',
      'delete_product_eligibility',
      'create_supermarket_eligibility',
      'update_supermarket_eligibility',
      'delete_supermarket_eligibility',
    ].includes(requestType);
  }

  private async executeAidEligibilityAction(request: { requestType: string; payload: unknown }) {
    const payload = (request.payload ?? {}) as Record<string, unknown>;
    const eligibilityService = this.moduleRef.get(AidEligibilityService, { strict: false });
    const programId = payload.programId as string;

    try {
      switch (request.requestType) {
        case 'create_product_eligibility':
          await eligibilityService.createProductEligibility(programId, {
            productId: payload.productId as string,
            eligible: payload.eligible as boolean | undefined,
            effectiveFrom: payload.effectiveFrom as string | undefined,
            effectiveTo: payload.effectiveTo as string | undefined,
            source: payload.source as AidSource | undefined,
          });
          break;
        case 'update_product_eligibility':
          await eligibilityService.updateProductEligibility(
            programId,
            payload.eligibilityId as string,
            {
              eligible: payload.eligible as boolean | undefined,
              effectiveFrom: payload.effectiveFrom as string | undefined,
              effectiveTo: payload.effectiveTo as string | undefined,
              source: payload.source as AidSource | undefined,
            },
          );
          break;
        case 'delete_product_eligibility':
          await eligibilityService.deleteProductEligibility(
            programId,
            payload.eligibilityId as string,
          );
          break;
        case 'create_supermarket_eligibility':
          await eligibilityService.createSupermarketEligibility(programId, {
            supermarketId: payload.supermarketId as string,
            eligible: payload.eligible as boolean | undefined,
            effectiveFrom: payload.effectiveFrom as string | undefined,
            effectiveTo: payload.effectiveTo as string | undefined,
            source: payload.source as AidSource | undefined,
          });
          break;
        case 'update_supermarket_eligibility':
          await eligibilityService.updateSupermarketEligibility(
            programId,
            payload.eligibilityId as string,
            {
              eligible: payload.eligible as boolean | undefined,
              effectiveFrom: payload.effectiveFrom as string | undefined,
              effectiveTo: payload.effectiveTo as string | undefined,
              source: payload.source as AidSource | undefined,
            },
          );
          break;
        case 'delete_supermarket_eligibility':
          await eligibilityService.deleteSupermarketEligibility(
            programId,
            payload.eligibilityId as string,
          );
          break;
      }
      this.logger.log(`Executed approved aid eligibility action: ${request.requestType}`);
    } catch (err) {
      this.logger.error(
        `Failed to execute aid eligibility action ${request.requestType}: ${(err as Error).message}`,
      );
      throw err;
    }
  }

  private async executeIngestionAction(request: {
    requestType: string;
    requestedBy: string;
    payload: unknown;
  }) {
    const payload = (request.payload ?? {}) as Record<string, unknown>;
    const jobsService = this.moduleRef.get(JobsService, { strict: false });

    try {
      if (request.requestType === 'trigger_ingestion') {
        const queue: Queue = this.moduleRef.get(getQueueToken(QueueName.INGESTION), {
          strict: false,
        });
        const supermarketId =
          payload.supermarketId === 'all'
            ? undefined
            : (payload.supermarketId as string | undefined);

        const run = await jobsService.createRun({
          jobName: 'ingestion-manual',
          jobType: JobType.INGESTION,
          triggerType: TriggerType.MANUAL,
          queueName: QueueName.INGESTION,
          status: 'pending',
          userId: request.requestedBy,
        });

        const job = await queue.add('ingestion-manual', {
          supermarketId,
          triggerType: TriggerType.MANUAL,
          userId: request.requestedBy,
          jobRunId: run.jobRunId,
        });

        await jobsService.updateRunBullmqJobId(run.jobRunId, job.id!);
        this.logger.log(`Executed approved ingestion: job ${job.id}`);
      } else if (request.requestType === 'trigger_seed') {
        const queue: Queue = this.moduleRef.get(getQueueToken(QueueName.INGESTION), {
          strict: false,
        });
        const baselineSupermarketId =
          payload.supermarketId === 'all'
            ? undefined
            : (payload.supermarketId as string | undefined);

        const run = await jobsService.createRun({
          jobName: 'seed-manual',
          jobType: JobType.SEED,
          triggerType: TriggerType.MANUAL,
          queueName: QueueName.INGESTION,
          status: 'pending',
          userId: request.requestedBy,
        });

        const job = await queue.add('seed-products', {
          baselineSupermarketId,
          triggerType: TriggerType.MANUAL,
          userId: request.requestedBy,
          jobRunId: run.jobRunId,
        });

        await jobsService.updateRunBullmqJobId(run.jobRunId, job.id!);
        this.logger.log(`Executed approved seed: job ${job.id}`);
      } else if (request.requestType === 'trigger_forecast') {
        const queue: Queue = this.moduleRef.get(getQueueToken(QueueName.FORECAST), {
          strict: false,
        });

        const run = await jobsService.createRun({
          jobName: 'forecast-manual',
          jobType: JobType.FORECAST,
          triggerType: TriggerType.MANUAL,
          queueName: QueueName.FORECAST,
          status: 'pending',
          userId: request.requestedBy,
        });

        const job = await queue.add('forecast-manual', {
          triggerType: TriggerType.MANUAL,
          userId: request.requestedBy,
          jobRunId: run.jobRunId,
        });

        await jobsService.updateRunBullmqJobId(run.jobRunId, job.id!);
        this.logger.log(`Executed approved forecast: job ${job.id}`);
      }
    } catch (err) {
      this.logger.error(
        `Failed to execute ingestion action ${request.requestType}: ${(err as Error).message}`,
      );
      throw err;
    }
  }
}
