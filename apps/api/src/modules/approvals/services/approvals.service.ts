import { Injectable, NotFoundException, ForbiddenException, Logger } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { ApprovalsRepository } from '../repositories';
import { UsersService } from '@modules/users/services';
import { EmailService } from '@common/services/email.service';
import { FirebaseService } from '@common/services/firebase.service';
import { ProductsService, CategoriesService } from '@modules/products/services';
import { SupermarketsService, StoresService } from '@modules/retailers/services';
import { UserRole } from '@valuetrack/shared-types';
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

    // Fire-and-forget: notify managers/admins via email
    this.notifyManagersOfNewRequest(data).catch((err) =>
      this.logger.error(`Failed to send approval request emails: ${err.message}`),
    );

    return request;
  }

  private async notifyManagersOfNewRequest(data: {
    requestType: string;
    requestedBy: string;
    entityType: string;
    entityId?: string;
  }) {
    const [requester, managerEmails] = await Promise.all([
      this.usersService.findById(data.requestedBy),
      this.usersService.findManagerAndAdminEmails(),
    ]);

    if (managerEmails.length === 0) return;

    await Promise.all([
      this.emailService.sendApprovalRequestEmail(managerEmails, {
        requesterEmail: requester.email,
        requestType: data.requestType,
        entityType: data.entityType,
        entityId: data.entityId,
      }),
      this.firebaseService.sendToUsers(
        await this.usersService.findManagerAndAdminUserIds(),
        {
          title: 'New Approval Request',
          body: `${requester.email} requested ${data.requestType} on ${data.entityType}`,
        },
        { type: 'approval_request', requestType: data.requestType },
      ),
    ]);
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
    request: { requestType: string; entityType: string },
    status: 'approved' | 'rejected',
    reviewNote?: string,
  ) {
    const [requester, reviewerUser] = await Promise.all([
      this.usersService.findById(requestedBy),
      this.usersService.findById(reviewerId),
    ]);

    const statusLabel = status === 'approved' ? 'Approved' : 'Rejected';

    await Promise.all([
      this.emailService.sendApprovalReviewedEmail(requester.email, {
        reviewerEmail: reviewerUser.email,
        requestType: request.requestType,
        entityType: request.entityType,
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
  }) {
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
}
