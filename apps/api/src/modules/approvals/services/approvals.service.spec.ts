import { Test, TestingModule } from '@nestjs/testing';
import { ModuleRef } from '@nestjs/core';
import { ApprovalsService } from './approvals.service';
import { ApprovalsRepository } from '../repositories';
import { UsersService } from '@modules/users/services';
import { EmailService } from '@common/services/email.service';
import { FirebaseService } from '@common/services/firebase.service';

describe('ApprovalsService', () => {
  let service: ApprovalsService;
  let usersService: jest.Mocked<UsersService>;
  let emailService: jest.Mocked<EmailService>;
  let firebaseService: jest.Mocked<FirebaseService>;

  const requester = {
    userId: 'requester-id',
    email: 'staff@example.com',
    role: 'staff' as const,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ApprovalsService,
        {
          provide: ApprovalsRepository,
          useValue: {
            create: jest.fn(),
            findById: jest.fn(),
            findAll: jest.fn(),
            findPendingByEntity: jest.fn(),
            review: jest.fn(),
            markExecuted: jest.fn(),
          },
        },
        {
          provide: UsersService,
          useValue: {
            findById: jest.fn(),
            findManagerAndAdminEmails: jest.fn(),
            findManagerAndAdminUserIds: jest.fn(),
          },
        },
        {
          provide: EmailService,
          useValue: {
            sendApprovalRequestEmail: jest.fn(),
            sendApprovalReviewedEmail: jest.fn(),
          },
        },
        {
          provide: FirebaseService,
          useValue: {
            sendToUsers: jest.fn(),
          },
        },
        {
          provide: ModuleRef,
          useValue: {
            get: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get(ApprovalsService);
    usersService = module.get(UsersService) as jest.Mocked<UsersService>;
    emailService = module.get(EmailService) as jest.Mocked<EmailService>;
    firebaseService = module.get(FirebaseService) as jest.Mocked<FirebaseService>;
  });

  describe('notifyManagersOfNewRequest', () => {
    it('should normalize recipients and send each manager email independently', async () => {
      usersService.findById.mockResolvedValue(requester as never);
      usersService.findManagerAndAdminEmails.mockResolvedValue([
        ' manager@example.com ',
        'admin@example.com',
        'manager@example.com',
      ]);
      usersService.findManagerAndAdminUserIds.mockResolvedValue(['manager-id', 'admin-id']);
      emailService.sendApprovalRequestEmail.mockResolvedValue(undefined);
      firebaseService.sendToUsers.mockResolvedValue(undefined);

      await (service as unknown as {
        notifyManagersOfNewRequest: (data: {
          requestType: string;
          requestedBy: string;
          entityType: string;
          entityId?: string;
          payload?: unknown;
        }) => Promise<void>;
      }).notifyManagersOfNewRequest({
        requestType: 'delete_product',
        requestedBy: requester.userId,
        entityType: 'product',
        entityId: 'product-id',
        payload: { entityName: 'Test Product' },
      });

      expect(emailService.sendApprovalRequestEmail).toHaveBeenCalledTimes(2);
      expect(emailService.sendApprovalRequestEmail).toHaveBeenNthCalledWith(
        1,
        'manager@example.com',
        expect.objectContaining({
          requesterEmail: requester.email,
          requestType: 'delete_product',
          entityType: 'product',
          entityId: 'product-id',
          entityName: 'Test Product',
        }),
      );
      expect(emailService.sendApprovalRequestEmail).toHaveBeenNthCalledWith(
        2,
        'admin@example.com',
        expect.objectContaining({
          requesterEmail: requester.email,
          requestType: 'delete_product',
          entityType: 'product',
          entityId: 'product-id',
          entityName: 'Test Product',
        }),
      );
      expect(firebaseService.sendToUsers).toHaveBeenCalledWith(
        ['manager-id', 'admin-id'],
        {
          title: 'New Approval Request',
          body: `${requester.email} requested delete_product on product`,
        },
        { type: 'approval_request', requestType: 'delete_product' },
      );
    });

    it('should continue sending other notifications when one email send fails', async () => {
      usersService.findById.mockResolvedValue(requester as never);
      usersService.findManagerAndAdminEmails.mockResolvedValue([
        'manager@example.com',
        'admin@example.com',
      ]);
      usersService.findManagerAndAdminUserIds.mockResolvedValue(['manager-id', 'admin-id']);
      emailService.sendApprovalRequestEmail
        .mockRejectedValueOnce(new Error('delivery failed'))
        .mockResolvedValueOnce(undefined);
      firebaseService.sendToUsers.mockResolvedValue(undefined);

      await expect(
        (service as unknown as {
          notifyManagersOfNewRequest: (data: {
            requestType: string;
            requestedBy: string;
            entityType: string;
            entityId?: string;
            payload?: unknown;
          }) => Promise<void>;
        }).notifyManagersOfNewRequest({
          requestType: 'delete_product',
          requestedBy: requester.userId,
          entityType: 'product',
          entityId: 'product-id',
        }),
      ).resolves.toBeUndefined();

      expect(emailService.sendApprovalRequestEmail).toHaveBeenCalledTimes(2);
      expect(firebaseService.sendToUsers).toHaveBeenCalledTimes(1);
    });
  });
});
