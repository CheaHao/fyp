import { Injectable, NotFoundException, ForbiddenException, Logger } from '@nestjs/common';
import { ApprovalsRepository } from '../repositories';
import { UsersService } from '@modules/users/services';
import { EmailService } from '@common/services/email.service';
import { FirebaseService } from '@common/services/firebase.service';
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

    // If approved, mark as executed (the actual action execution will be handled by the caller or a separate mechanism)
    if (status === 'approved') {
      await this.approvalsRepo.markExecuted(requestId);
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
}
