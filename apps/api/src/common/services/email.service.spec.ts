/**
 * Email Service Tests
 *
 * Tests for the Brevo HTTP API-based EmailService.
 * All tests mock @getbrevo/brevo so no real HTTP calls are made.
 *
 * Validates: Requirements 1.1–1.4, 2.1–2.5, 3.1–3.7
 */

import { Test, TestingModule } from '@nestjs/testing';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fc from 'fast-check';
import { EmailService } from './email.service';

// ---------------------------------------------------------------------------
// Mock @getbrevo/brevo
// ---------------------------------------------------------------------------
const mockSendTransacEmail = jest.fn();
const mockTransactionalEmails = { sendTransacEmail: mockSendTransacEmail };
const mockBrevoClient = { transactionalEmails: mockTransactionalEmails };

jest.mock('@getbrevo/brevo', () => ({
  BrevoClient: jest.fn().mockImplementation(() => mockBrevoClient),
}));

import { BrevoClient } from '@getbrevo/brevo';
const MockBrevoClient = BrevoClient as jest.MockedClass<typeof BrevoClient>;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function buildService(
  configValues: Record<string, string | number | undefined>,
): Promise<EmailService> {
  const module: TestingModule = await Test.createTestingModule({
    providers: [
      EmailService,
      {
        provide: ConfigService,
        useValue: {
          get: jest.fn((key: string, defaultValue?: unknown) => {
            if (key in configValues) {
              const val = configValues[key];
              return val !== undefined ? val : defaultValue;
            }
            return defaultValue;
          }),
        },
      },
    ],
  }).compile();
  return module.get<EmailService>(EmailService);
}

/** Full SMTP config — non-dev mode */
const FULL_CONFIG = {
  BREVO_API_KEY: 'test-api-key',
  EMAIL_FROM: 'noreply@example.com',
};

beforeEach(() => {
  jest.clearAllMocks();
  mockSendTransacEmail.mockResolvedValue({ messageId: 'test-msg-id' });
});

// ===========================================================================
// Constructor configuration
// ===========================================================================

describe('EmailService — Constructor Configuration', () => {
  it('creates BrevoClient when BREVO_API_KEY and EMAIL_FROM are set', async () => {
    await buildService(FULL_CONFIG);
    expect(MockBrevoClient).toHaveBeenCalledWith({ apiKey: 'test-api-key' });
  });

  it('devMode = true when BREVO_API_KEY is absent', async () => {
    const warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
    await buildService({ EMAIL_FROM: 'noreply@example.com' });
    expect(MockBrevoClient).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('BREVO_API_KEY/EMAIL_FROM not configured'),
    );
    warnSpy.mockRestore();
  });

  it('devMode = true when EMAIL_FROM is absent', async () => {
    await buildService({ BREVO_API_KEY: 'test-api-key' });
    expect(MockBrevoClient).not.toHaveBeenCalled();
  });

  it('devMode = true when both are absent', async () => {
    await buildService({});
    expect(MockBrevoClient).not.toHaveBeenCalled();
  });

  it('EMAIL_FROM is used as sender address', async () => {
    const service = await buildService(FULL_CONFIG);
    await service.sendVerificationCodeEmail('to@example.com', '123456');
    expect(mockSendTransacEmail).toHaveBeenCalledWith(
      expect.objectContaining({ sender: { email: 'noreply@example.com' } }),
    );
  });
});

// ===========================================================================
// Dev mode — no API calls, logger.warn called
// ===========================================================================

describe('EmailService — Dev Mode', () => {
  let warnSpy: jest.SpyInstance;

  beforeEach(() => {
    warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    warnSpy.mockRestore();
  });

  it('sendVerificationCodeEmail — no API call, logger.warn contains recipient and code', async () => {
    const service = await buildService({});
    await expect(service.sendVerificationCodeEmail('user@example.com', '123456')).resolves.toBeUndefined();
    expect(mockSendTransacEmail).not.toHaveBeenCalled();
    const calls = warnSpy.mock.calls.map((c) => c[0] as string);
    expect(calls.some((m) => m.includes('user@example.com') && m.includes('123456'))).toBe(true);
  });

  it('sendPasswordResetEmail — no API call, logger.warn called', async () => {
    const service = await buildService({});
    await expect(service.sendPasswordResetEmail('user@example.com', 'https://example.com/reset')).resolves.toBeUndefined();
    expect(mockSendTransacEmail).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalled();
  });

  it('sendApprovalRequestEmail — no API call, logger.warn called', async () => {
    const service = await buildService({});
    await expect(
      service.sendApprovalRequestEmail(['mgr@example.com'], {
        requesterEmail: 'req@example.com',
        requestType: 'create_product',
        entityType: 'product',
      }),
    ).resolves.toBeUndefined();
    expect(mockSendTransacEmail).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalled();
  });

  it('sendApprovalReviewedEmail — no API call, logger.warn called', async () => {
    const service = await buildService({});
    await expect(
      service.sendApprovalReviewedEmail('req@example.com', {
        reviewerEmail: 'rev@example.com',
        requestType: 'create_product',
        entityType: 'product',
        status: 'approved',
      }),
    ).resolves.toBeUndefined();
    expect(mockSendTransacEmail).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalled();
  });
});

// ===========================================================================
// Error propagation
// ===========================================================================

describe('EmailService — Error Propagation', () => {
  it('throws "Failed to send email via SMTP" when Brevo API rejects', async () => {
    mockSendTransacEmail.mockRejectedValue(new Error('Network error'));
    const service = await buildService(FULL_CONFIG);
    await expect(service.sendVerificationCodeEmail('to@example.com', '123456')).rejects.toThrow(
      'Failed to send email via SMTP',
    );
  });

  it('all four send methods propagate Brevo API errors', async () => {
    mockSendTransacEmail.mockRejectedValue(new Error('API error'));
    const service = await buildService(FULL_CONFIG);

    await expect(service.sendVerificationCodeEmail('to@example.com', '123456')).rejects.toThrow('Failed to send email via SMTP');
    await expect(service.sendPasswordResetEmail('to@example.com', 'https://example.com/reset')).rejects.toThrow('Failed to send email via SMTP');
    await expect(
      service.sendApprovalRequestEmail(['mgr@example.com'], {
        requesterEmail: 'req@example.com',
        requestType: 'create_product',
        entityType: 'product',
      }),
    ).rejects.toThrow('Failed to send email via SMTP');
    await expect(
      service.sendApprovalReviewedEmail('req@example.com', {
        reviewerEmail: 'rev@example.com',
        requestType: 'create_product',
        entityType: 'product',
        status: 'approved',
      }),
    ).rejects.toThrow('Failed to send email via SMTP');
  });
});

// ===========================================================================
// Property tests — email content preservation
// ===========================================================================

describe('EmailService — Preservation Property Tests', () => {
  it('sendVerificationCodeEmail — always sends correct subject and HTML containing the code', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 6, maxLength: 6 }),
        async (to, code) => {
          jest.clearAllMocks();
          mockSendTransacEmail.mockResolvedValue({ messageId: 'test' });
          const service = await buildService(FULL_CONFIG);
          await service.sendVerificationCodeEmail(to, code);
          expect(mockSendTransacEmail).toHaveBeenCalledTimes(1);
          const args = mockSendTransacEmail.mock.calls[0][0];
          expect(args.subject).toBe('ValueTrack - Email Verification Code');
          expect(args.htmlContent).toContain(code);
        },
      ),
      { numRuns: 5 },
    );
  });

  it('sendPasswordResetEmail — always sends correct subject and HTML containing the reset link', async () => {
    await fc.assert(
      fc.asyncProperty(fc.emailAddress(), fc.webUrl(), async (to, link) => {
        jest.clearAllMocks();
        mockSendTransacEmail.mockResolvedValue({ messageId: 'test' });
        const service = await buildService(FULL_CONFIG);
        await service.sendPasswordResetEmail(to, link);
        expect(mockSendTransacEmail).toHaveBeenCalledTimes(1);
        const args = mockSendTransacEmail.mock.calls[0][0];
        expect(args.subject).toBe('ValueTrack - Password Reset');
        expect(args.htmlContent).toContain(link);
      }),
      { numRuns: 5 },
    );
  });

  it('sendApprovalRequestEmail — all recipients present in to array', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.emailAddress(), { minLength: 1, maxLength: 5 }),
        async (recipients) => {
          jest.clearAllMocks();
          mockSendTransacEmail.mockResolvedValue({ messageId: 'test' });
          const service = await buildService(FULL_CONFIG);
          await service.sendApprovalRequestEmail(recipients, {
            requesterEmail: 'req@example.com',
            requestType: 'create_product',
            entityType: 'product',
            entityName: 'Test Product',
          });
          expect(mockSendTransacEmail).toHaveBeenCalledTimes(1);
          const args = mockSendTransacEmail.mock.calls[0][0];
          const toEmails = (args.to as { email: string }[]).map((r) => r.email);
          for (const addr of recipients) {
            expect(toEmails).toContain(addr);
          }
        },
      ),
      { numRuns: 5 },
    );
  });

  it('sendApprovalReviewedEmail — HTML contains correct status label', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom('approved' as const, 'rejected' as const),
        async (status) => {
          jest.clearAllMocks();
          mockSendTransacEmail.mockResolvedValue({ messageId: 'test' });
          const service = await buildService(FULL_CONFIG);
          await service.sendApprovalReviewedEmail('req@example.com', {
            reviewerEmail: 'rev@example.com',
            requestType: 'create_product',
            entityType: 'product',
            entityName: 'Test Product',
            status,
          });
          expect(mockSendTransacEmail).toHaveBeenCalledTimes(1);
          const args = mockSendTransacEmail.mock.calls[0][0];
          const expectedLabel = status === 'approved' ? 'Approved' : 'Rejected';
          expect(args.htmlContent).toContain(expectedLabel);
        },
      ),
      { numRuns: 5 },
    );
  });
});

// ===========================================================================
// sendApprovalRequestEmail — recipient handling
// ===========================================================================

describe('EmailService — sendApprovalRequestEmail Recipient Handling', () => {
  const approvalData = {
    requesterEmail: 'req@example.com',
    requestType: 'create_product',
    entityType: 'product',
    entityName: 'Test Product',
  };

  it('single string recipient → to array contains that address', async () => {
    const service = await buildService(FULL_CONFIG);
    await service.sendApprovalRequestEmail('mgr@example.com', approvalData);
    expect(mockSendTransacEmail).toHaveBeenCalledTimes(1);
    const args = mockSendTransacEmail.mock.calls[0][0];
    expect(args.to).toEqual([{ email: 'mgr@example.com' }]);
  });

  it('array of two recipients → both in to array', async () => {
    const service = await buildService(FULL_CONFIG);
    await service.sendApprovalRequestEmail(['a@example.com', 'b@example.com'], approvalData);
    expect(mockSendTransacEmail).toHaveBeenCalledTimes(1);
    const args = mockSendTransacEmail.mock.calls[0][0];
    expect(args.to).toEqual([{ email: 'a@example.com' }, { email: 'b@example.com' }]);
  });

  it('array of five recipients → all five in to array', async () => {
    const service = await buildService(FULL_CONFIG);
    const recipients = ['a@example.com', 'b@example.com', 'c@example.com', 'd@example.com', 'e@example.com'];
    await service.sendApprovalRequestEmail(recipients, approvalData);
    expect(mockSendTransacEmail).toHaveBeenCalledTimes(1);
    const args = mockSendTransacEmail.mock.calls[0][0];
    const toEmails = (args.to as { email: string }[]).map((r) => r.email);
    for (const addr of recipients) {
      expect(toEmails).toContain(addr);
    }
  });
});

// ===========================================================================
// sendApprovalReviewedEmail — optional reviewNote
// ===========================================================================

describe('EmailService — sendApprovalReviewedEmail Optional Note', () => {
  it('reviewNote provided → HTML contains the note text', async () => {
    const service = await buildService(FULL_CONFIG);
    const reviewNote = 'Please resubmit with updated pricing.';
    await service.sendApprovalReviewedEmail('req@example.com', {
      reviewerEmail: 'rev@example.com',
      requestType: 'create_product',
      entityType: 'product',
      entityName: 'Test Product',
      status: 'rejected',
      reviewNote,
    });
    expect(mockSendTransacEmail).toHaveBeenCalledTimes(1);
    const html: string = mockSendTransacEmail.mock.calls[0][0].htmlContent;
    expect(html).toContain(reviewNote);
  });

  it('reviewNote absent → HTML does NOT contain a Note table row', async () => {
    const service = await buildService(FULL_CONFIG);
    await service.sendApprovalReviewedEmail('req@example.com', {
      reviewerEmail: 'rev@example.com',
      requestType: 'create_product',
      entityType: 'product',
      entityName: 'Test Product',
      status: 'approved',
    });
    expect(mockSendTransacEmail).toHaveBeenCalledTimes(1);
    const html: string = mockSendTransacEmail.mock.calls[0][0].htmlContent;
    expect(html).not.toContain('>Note<');
  });
});

// ===========================================================================
// Integration — end-to-end send flow
// ===========================================================================

describe('EmailService — Integration: End-to-End Send Flow', () => {
  it('sendVerificationCodeEmail — correct subject, htmlContent, to, sender', async () => {
    const service = await buildService(FULL_CONFIG);
    await expect(service.sendVerificationCodeEmail('recipient@example.com', '847291')).resolves.toBeUndefined();
    expect(mockSendTransacEmail).toHaveBeenCalledTimes(1);
    const args = mockSendTransacEmail.mock.calls[0][0];
    expect(args.subject).toBe('ValueTrack - Email Verification Code');
    expect(args.htmlContent).toContain('847291');
    expect(args.to).toEqual([{ email: 'recipient@example.com' }]);
    expect(args.sender).toEqual({ email: 'noreply@example.com' });
  });

  it('sendPasswordResetEmail — correct subject, htmlContent, to, sender', async () => {
    const service = await buildService(FULL_CONFIG);
    const resetLink = 'https://app.valuetrack.com/reset?token=abc123';
    await expect(service.sendPasswordResetEmail('recipient@example.com', resetLink)).resolves.toBeUndefined();
    expect(mockSendTransacEmail).toHaveBeenCalledTimes(1);
    const args = mockSendTransacEmail.mock.calls[0][0];
    expect(args.subject).toBe('ValueTrack - Password Reset');
    expect(args.htmlContent).toContain(resetLink);
    expect(args.to).toEqual([{ email: 'recipient@example.com' }]);
    expect(args.sender).toEqual({ email: 'noreply@example.com' });
  });

  it('sendApprovalRequestEmail — correct subject, htmlContent, to, sender', async () => {
    const service = await buildService(FULL_CONFIG);
    await expect(
      service.sendApprovalRequestEmail(['mgr@example.com', 'admin@example.com'], {
        requesterEmail: 'req@example.com',
        requestType: 'create_product',
        entityType: 'product',
        entityName: 'Premium Widget',
      }),
    ).resolves.toBeUndefined();
    expect(mockSendTransacEmail).toHaveBeenCalledTimes(1);
    const args = mockSendTransacEmail.mock.calls[0][0];
    expect(args.subject).toContain('Approval Required');
    expect(args.subject).toContain('Create Product');
    expect(args.htmlContent).toContain('Premium Widget');
    expect(args.htmlContent).toContain('req@example.com');
    expect(args.to).toEqual([{ email: 'mgr@example.com' }, { email: 'admin@example.com' }]);
    expect(args.sender).toEqual({ email: 'noreply@example.com' });
  });

  it('sendApprovalReviewedEmail — correct subject, htmlContent, to, sender', async () => {
    const service = await buildService(FULL_CONFIG);
    await expect(
      service.sendApprovalReviewedEmail('req@example.com', {
        reviewerEmail: 'rev@example.com',
        requestType: 'create_product',
        entityType: 'product',
        entityName: 'Premium Widget',
        status: 'approved',
      }),
    ).resolves.toBeUndefined();
    expect(mockSendTransacEmail).toHaveBeenCalledTimes(1);
    const args = mockSendTransacEmail.mock.calls[0][0];
    expect(args.subject).toContain('Approved');
    expect(args.subject).toContain('Create Product');
    expect(args.htmlContent).toContain('Approved');
    expect(args.htmlContent).toContain('Premium Widget');
    expect(args.to).toEqual([{ email: 'req@example.com' }]);
    expect(args.sender).toEqual({ email: 'noreply@example.com' });
  });
});
