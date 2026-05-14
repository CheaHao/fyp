/**
 * Bug Condition Exploration Tests — Email Service
 *
 * Task 1: Write bug condition exploration test
 *
 * These tests surface the bug condition: EmailService defaults to smtp.gmail.com
 * when SMTP_HOST is not set, causing connection failures on DigitalOcean.
 *
 * Test case 1 — default host is Gmail (the bug):
 *   Asserts createTransport was called with host: 'smtp.gmail.com' when SMTP_HOST is absent.
 *   PASSES on unfixed code (confirms bug condition is present).
 *   Will FAIL after fix in task 3.1 — that is the signal to update the assertion (task 3.5).
 *
 * Test case 2 — connection error propagates (simulates DigitalOcean block):
 *   Uses fast-check to generate arbitrary (to, code) pairs.
 *   Configures mock transporter's sendMail to reject with { code: 'ECONNREFUSED' }.
 *   Asserts all four send methods throw 'Failed to send email via SMTP'.
 *   PASSES on unfixed code (confirms error propagation).
 *
 * Validates: Requirements 1.1, 1.2, 1.3, 1.4
 */

import { Test, TestingModule } from '@nestjs/testing';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fc from 'fast-check';
import * as nodemailer from 'nodemailer';
import { EmailService } from './email.service';

// Mock nodemailer so no real SMTP connections are made
jest.mock('nodemailer');

const mockNodemailer = nodemailer as jest.Mocked<typeof nodemailer>;

describe('EmailService — Bug Condition Exploration (Task 1)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ---------------------------------------------------------------------------
  // Test case 1: Default host is Gmail (the bug)
  // ---------------------------------------------------------------------------
  describe('Test case 1 — default host is Gmail (the bug)', () => {
    it('should call createTransport with host smtp-relay.brevo.com when SMTP_HOST is absent', async () => {
      // Arrange: mock createTransport to return a minimal transporter
      const mockTransporter = {
        sendMail: jest.fn().mockResolvedValue({ messageId: 'test' }),
      };
      mockNodemailer.createTransport.mockReturnValue(mockTransporter as any);

      // Provide SMTP_USER and SMTP_PASS but NO SMTP_HOST
      const configValues: Record<string, string | number> = {
        SMTP_USER: 'user@example.com',
        SMTP_PASS: 'secret',
        // SMTP_HOST intentionally absent
      };

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          EmailService,
          {
            provide: ConfigService,
            useValue: {
              get: jest.fn((key: string, defaultValue?: unknown) => {
                return key in configValues ? configValues[key] : defaultValue;
              }),
            },
          },
        ],
      }).compile();

      // Act: instantiating the module triggers the constructor
      module.get<EmailService>(EmailService);

      // Assert: createTransport was called with host: 'smtp-relay.brevo.com' (the expected behavior after fix)
      // This PASSES on fixed code — confirms the default host is now smtp-relay.brevo.com.
      expect(mockNodemailer.createTransport).toHaveBeenCalledWith(
        expect.objectContaining({ host: 'smtp-relay.brevo.com' }),
      );
    });
  });

  // ---------------------------------------------------------------------------
  // Test case 2: Connection error propagates (simulates DigitalOcean block)
  // Validates: Requirements 1.1, 1.2, 1.3, 1.4
  // ---------------------------------------------------------------------------
  describe('Test case 2 — connection error propagates (simulates DigitalOcean block)', () => {
    /**
     * Helper: build an EmailService module where sendMail always rejects with ECONNREFUSED.
     * SMTP_HOST is set to smtp.gmail.com to simulate the bug condition explicitly.
     */
    async function buildServiceWithConnRefused(): Promise<EmailService> {
      const mockTransporter = {
        sendMail: jest.fn().mockRejectedValue(
          Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' }),
        ),
      };
      mockNodemailer.createTransport.mockReturnValue(mockTransporter as any);

      const configValues: Record<string, string | number> = {
        SMTP_USER: 'user@example.com',
        SMTP_PASS: 'secret',
        SMTP_HOST: 'smtp.gmail.com',
        SMTP_PORT: 587,
      };

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          EmailService,
          {
            provide: ConfigService,
            useValue: {
              get: jest.fn((key: string, defaultValue?: unknown) => {
                return key in configValues ? configValues[key] : defaultValue;
              }),
            },
          },
        ],
      }).compile();

      return module.get<EmailService>(EmailService);
    }

    /**
     * **Validates: Requirements 1.1**
     * sendVerificationCodeEmail propagates ECONNREFUSED as 'Failed to send email via SMTP'
     */
    it('sendVerificationCodeEmail — throws "Failed to send email via SMTP" on ECONNREFUSED', async () => {
      await fc.assert(
        fc.asyncProperty(fc.emailAddress(), fc.string(), async (to, code) => {
          const service = await buildServiceWithConnRefused();
          await expect(service.sendVerificationCodeEmail(to, code)).rejects.toThrow(
            'Failed to send email via SMTP',
          );
        }),
        { numRuns: 5 },
      );
    });

    /**
     * **Validates: Requirements 1.2**
     * sendPasswordResetEmail propagates ECONNREFUSED as 'Failed to send email via SMTP'
     */
    it('sendPasswordResetEmail — throws "Failed to send email via SMTP" on ECONNREFUSED', async () => {
      await fc.assert(
        fc.asyncProperty(fc.emailAddress(), fc.string(), async (to, resetLink) => {
          const service = await buildServiceWithConnRefused();
          await expect(service.sendPasswordResetEmail(to, resetLink)).rejects.toThrow(
            'Failed to send email via SMTP',
          );
        }),
        { numRuns: 5 },
      );
    });

    /**
     * **Validates: Requirements 1.3**
     * sendApprovalRequestEmail propagates ECONNREFUSED as 'Failed to send email via SMTP'
     */
    it('sendApprovalRequestEmail — throws "Failed to send email via SMTP" on ECONNREFUSED', async () => {
      await fc.assert(
        fc.asyncProperty(fc.emailAddress(), fc.string(), async (to, code) => {
          const service = await buildServiceWithConnRefused();
          await expect(
            service.sendApprovalRequestEmail([to], {
              requesterEmail: 'requester@example.com',
              requestType: 'create_product',
              entityType: 'product',
              entityName: code,
            }),
          ).rejects.toThrow('Failed to send email via SMTP');
        }),
        { numRuns: 5 },
      );
    });

    /**
     * **Validates: Requirements 1.4**
     * sendApprovalReviewedEmail propagates ECONNREFUSED as 'Failed to send email via SMTP'
     */
    it('sendApprovalReviewedEmail — throws "Failed to send email via SMTP" on ECONNREFUSED', async () => {
      await fc.assert(
        fc.asyncProperty(fc.emailAddress(), fc.string(), async (to, code) => {
          const service = await buildServiceWithConnRefused();
          await expect(
            service.sendApprovalReviewedEmail(to, {
              reviewerEmail: 'reviewer@example.com',
              requestType: 'create_product',
              entityType: 'product',
              entityName: code,
              status: 'approved',
            }),
          ).rejects.toThrow('Failed to send email via SMTP');
        }),
        { numRuns: 5 },
      );
    });
  });
});

/**
 * Preservation Property Tests — Email Service
 *
 * Task 2: Write preservation property tests (BEFORE implementing fix)
 *
 * These tests verify that email content and behavior are unchanged for non-buggy inputs.
 * Non-buggy inputs: SMTP_HOST is explicitly set (isBugCondition is false), OR dev mode.
 *
 * All tests run on UNFIXED code with explicit SMTP_HOST set to a non-Gmail host,
 * so the bug condition does NOT apply. Expected outcome: ALL PASS.
 *
 * Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7
 */

describe('EmailService — Preservation Property Tests (Task 2)', () => {
  /**
   * Helper: build an EmailService with an explicit SMTP_HOST (non-buggy input).
   * Returns both the service and the mock sendMail function for assertions.
   */
  async function buildServiceWithExplicitHost(smtpHost: string): Promise<{
    service: EmailService;
    mockSendMail: jest.Mock;
  }> {
    const mockSendMail = jest.fn().mockResolvedValue({ messageId: 'test' });
    const mockTransporter = { sendMail: mockSendMail };
    mockNodemailer.createTransport.mockReturnValue(mockTransporter as any);

    const configValues: Record<string, string | number> = {
      SMTP_USER: 'user@example.com',
      SMTP_PASS: 'secret',
      SMTP_HOST: smtpHost,
      SMTP_PORT: 587,
      EMAIL_FROM: 'noreply@example.com',
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmailService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, defaultValue?: unknown) => {
              return key in configValues ? configValues[key] : defaultValue;
            }),
          },
        },
      ],
    }).compile();

    return { service: module.get<EmailService>(EmailService), mockSendMail };
  }

  /**
   * Helper: build an EmailService in dev mode (no SMTP_USER/SMTP_PASS).
   * Returns the service and a spy on logger.warn.
   */
  async function buildDevModeService(): Promise<{
    service: EmailService;
    mockSendMail: jest.Mock;
  }> {
    const mockSendMail = jest.fn();
    const mockTransporter = { sendMail: mockSendMail };
    mockNodemailer.createTransport.mockReturnValue(mockTransporter as any);

    // No SMTP_USER or SMTP_PASS → devMode = true
    const configValues: Record<string, string | number> = {};

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmailService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, defaultValue?: unknown) => {
              return key in configValues ? configValues[key] : defaultValue;
            }),
          },
        },
      ],
    }).compile();

    return { service: module.get<EmailService>(EmailService), mockSendMail };
  }

  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ---------------------------------------------------------------------------
  // Property 2.1: sendVerificationCodeEmail — subject and HTML content
  // Validates: Requirements 3.1
  // ---------------------------------------------------------------------------
  describe('Property 2.1 — sendVerificationCodeEmail subject and HTML content', () => {
    /**
     * **Validates: Requirements 3.1**
     * For any (to, code), sendVerificationCodeEmail always calls sendMail with
     * subject 'ValueTrack - Email Verification Code' and HTML containing the code.
     */
    it('always sends correct subject and HTML containing the code', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.emailAddress(),
          fc.string({ minLength: 6, maxLength: 6 }),
          async (to, code) => {
            const { service, mockSendMail } = await buildServiceWithExplicitHost(
              'smtp-relay.brevo.com',
            );

            await service.sendVerificationCodeEmail(to, code);

            expect(mockSendMail).toHaveBeenCalledTimes(1);
            const callArgs = mockSendMail.mock.calls[0][0];
            expect(callArgs.subject).toBe('ValueTrack - Email Verification Code');
            expect(callArgs.html).toContain(code);
          },
        ),
        { numRuns: 5 },
      );
    });
  });

  // ---------------------------------------------------------------------------
  // Property 2.2: sendPasswordResetEmail — subject and HTML content
  // Validates: Requirements 3.2
  // ---------------------------------------------------------------------------
  describe('Property 2.2 — sendPasswordResetEmail subject and HTML content', () => {
    /**
     * **Validates: Requirements 3.2**
     * For any (to, link), sendPasswordResetEmail always calls sendMail with
     * subject 'ValueTrack - Password Reset' and HTML containing the reset link.
     */
    it('always sends correct subject and HTML containing the reset link', async () => {
      await fc.assert(
        fc.asyncProperty(fc.emailAddress(), fc.webUrl(), async (to, link) => {
          const { service, mockSendMail } = await buildServiceWithExplicitHost(
            'smtp-relay.brevo.com',
          );

          await service.sendPasswordResetEmail(to, link);

          expect(mockSendMail).toHaveBeenCalledTimes(1);
          const callArgs = mockSendMail.mock.calls[0][0];
          expect(callArgs.subject).toBe('ValueTrack - Password Reset');
          expect(callArgs.html).toContain(link);
        }),
        { numRuns: 5 },
      );
    });
  });

  // ---------------------------------------------------------------------------
  // Property 2.3: sendApprovalRequestEmail — all recipients in 'to' field
  // Validates: Requirements 3.3
  // ---------------------------------------------------------------------------
  describe('Property 2.3 — sendApprovalRequestEmail all recipients in to field', () => {
    /**
     * **Validates: Requirements 3.3**
     * For any array of recipients, sendApprovalRequestEmail always passes all
     * addresses to sendMail in the 'to' field.
     */
    it('always includes all recipient addresses in the to field', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.array(fc.emailAddress(), { minLength: 1, maxLength: 5 }),
          async (recipients) => {
            const { service, mockSendMail } = await buildServiceWithExplicitHost(
              'smtp-relay.brevo.com',
            );

            await service.sendApprovalRequestEmail(recipients, {
              requesterEmail: 'requester@example.com',
              requestType: 'create_product',
              entityType: 'product',
              entityName: 'Test Product',
            });

            expect(mockSendMail).toHaveBeenCalledTimes(1);
            const callArgs = mockSendMail.mock.calls[0][0];
            for (const addr of recipients) {
              expect(callArgs.to).toContain(addr);
            }
          },
        ),
        { numRuns: 5 },
      );
    });
  });

  // ---------------------------------------------------------------------------
  // Property 2.4: sendApprovalReviewedEmail — status label in HTML
  // Validates: Requirements 3.4
  // ---------------------------------------------------------------------------
  describe('Property 2.4 — sendApprovalReviewedEmail status label in HTML', () => {
    /**
     * **Validates: Requirements 3.4**
     * For any status ('approved' | 'rejected'), sendApprovalReviewedEmail always
     * produces HTML containing the correct capitalized status label.
     */
    it('always includes the correct status label in HTML', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.constantFrom('approved' as const, 'rejected' as const),
          async (status) => {
            const { service, mockSendMail } = await buildServiceWithExplicitHost(
              'smtp-relay.brevo.com',
            );

            await service.sendApprovalReviewedEmail('test@example.com', {
              reviewerEmail: 'reviewer@example.com',
              requestType: 'create_product',
              entityType: 'product',
              entityName: 'Test Product',
              status,
            });

            expect(mockSendMail).toHaveBeenCalledTimes(1);
            const callArgs = mockSendMail.mock.calls[0][0];
            const expectedLabel = status === 'approved' ? 'Approved' : 'Rejected';
            expect(callArgs.html).toContain(expectedLabel);
          },
        ),
        { numRuns: 5 },
      );
    });
  });

  // ---------------------------------------------------------------------------
  // Property 2.5: createTransport receives exactly the provided SMTP_HOST
  // Validates: Requirements 3.7
  // ---------------------------------------------------------------------------
  describe('Property 2.5 — createTransport receives exactly the provided SMTP_HOST', () => {
    /**
     * **Validates: Requirements 3.7**
     * For any explicit SMTP_HOST value, createTransport is called with exactly
     * that host value — no override by the fix.
     */
    it('always passes the explicit SMTP_HOST to createTransport without override', async () => {
      await fc.assert(
        fc.asyncProperty(fc.string({ minLength: 1 }), async (smtpHost) => {
          jest.clearAllMocks();
          await buildServiceWithExplicitHost(smtpHost);

          expect(mockNodemailer.createTransport).toHaveBeenCalledWith(
            expect.objectContaining({ host: smtpHost }),
          );
        }),
        { numRuns: 5 },
      );
    });
  });

  // ---------------------------------------------------------------------------
  // Property 2.6: Dev mode — no sendMail call, logger.warn called, no error thrown
  // Validates: Requirements 3.5, 3.6
  // ---------------------------------------------------------------------------
  describe('Property 2.6 — dev mode behavior (no SMTP_USER/SMTP_PASS)', () => {
    /**
     * **Validates: Requirements 3.5, 3.6**
     * When SMTP_USER/SMTP_PASS are absent, no sendMail call is made,
     * no error is thrown, and the service handles the call gracefully.
     */
    it('sendVerificationCodeEmail in dev mode — no sendMail, no error', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.emailAddress(),
          fc.string({ minLength: 6, maxLength: 6 }),
          async (to, code) => {
            const { service, mockSendMail } = await buildDevModeService();

            await expect(service.sendVerificationCodeEmail(to, code)).resolves.toBeUndefined();
            expect(mockSendMail).not.toHaveBeenCalled();
          },
        ),
        { numRuns: 5 },
      );
    });

    it('sendPasswordResetEmail in dev mode — no sendMail, no error', async () => {
      await fc.assert(
        fc.asyncProperty(fc.emailAddress(), fc.webUrl(), async (to, link) => {
          const { service, mockSendMail } = await buildDevModeService();

          await expect(service.sendPasswordResetEmail(to, link)).resolves.toBeUndefined();
          expect(mockSendMail).not.toHaveBeenCalled();
        }),
        { numRuns: 5 },
      );
    });

    it('sendApprovalRequestEmail in dev mode — no sendMail, no error', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.array(fc.emailAddress(), { minLength: 1, maxLength: 3 }),
          async (recipients) => {
            const { service, mockSendMail } = await buildDevModeService();

            await expect(
              service.sendApprovalRequestEmail(recipients, {
                requesterEmail: 'requester@example.com',
                requestType: 'create_product',
                entityType: 'product',
              }),
            ).resolves.toBeUndefined();
            expect(mockSendMail).not.toHaveBeenCalled();
          },
        ),
        { numRuns: 5 },
      );
    });

    it('sendApprovalReviewedEmail in dev mode — no sendMail, no error', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.constantFrom('approved' as const, 'rejected' as const),
          async (status) => {
            const { service, mockSendMail } = await buildDevModeService();

            await expect(
              service.sendApprovalReviewedEmail('test@example.com', {
                reviewerEmail: 'reviewer@example.com',
                requestType: 'create_product',
                entityType: 'product',
                status,
              }),
            ).resolves.toBeUndefined();
            expect(mockSendMail).not.toHaveBeenCalled();
          },
        ),
        { numRuns: 5 },
      );
    });
  });
});

/**
 * Unit Tests — Dev-Mode Send Methods (Task 4.2)
 *
 * Validates: Requirements 2.5, 3.5
 */
describe('EmailService — Dev-Mode Send Methods (Task 4.2)', () => {
  /**
   * Helper: build an EmailService in dev mode (no SMTP_USER/SMTP_PASS).
   * Returns the service and the mock sendMail function.
   */
  async function buildDevModeServiceForTask42(): Promise<{
    service: EmailService;
    mockSendMail: jest.Mock;
  }> {
    const mockSendMail = jest.fn();
    const mockTransporter = { sendMail: mockSendMail };
    mockNodemailer.createTransport.mockReturnValue(mockTransporter as any);

    // No SMTP_USER or SMTP_PASS → devMode = true
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmailService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((_key: string, defaultValue?: unknown) => defaultValue),
          },
        },
      ],
    }).compile();

    return { service: module.get<EmailService>(EmailService), mockSendMail };
  }

  let warnSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    warnSpy.mockRestore();
  });

  // ---------------------------------------------------------------------------
  // Test: sendVerificationCodeEmail in dev mode
  // ---------------------------------------------------------------------------
  it('sendVerificationCodeEmail in dev mode → logger.warn called with recipient and code, no sendMail, no error', async () => {
    const { service, mockSendMail } = await buildDevModeServiceForTask42();
    const to = 'user@example.com';
    const code = '123456';

    await expect(service.sendVerificationCodeEmail(to, code)).resolves.toBeUndefined();

    expect(mockSendMail).not.toHaveBeenCalled();
    // logger.warn should have been called with a message containing the recipient and code
    const warnCalls = warnSpy.mock.calls.map((c) => c[0] as string);
    const devWarnCall = warnCalls.find((msg) => msg.includes(to) && msg.includes(code));
    expect(devWarnCall).toBeDefined();
  });

  // ---------------------------------------------------------------------------
  // Test: sendPasswordResetEmail in dev mode
  // ---------------------------------------------------------------------------
  it('sendPasswordResetEmail in dev mode → logger.warn called, no sendMail, no error', async () => {
    const { service, mockSendMail } = await buildDevModeServiceForTask42();
    const to = 'user@example.com';
    const resetLink = 'https://example.com/reset?token=abc123';

    await expect(service.sendPasswordResetEmail(to, resetLink)).resolves.toBeUndefined();

    expect(mockSendMail).not.toHaveBeenCalled();
    // logger.warn should have been called at least once (construction + send)
    expect(warnSpy).toHaveBeenCalled();
    const warnCalls = warnSpy.mock.calls.map((c) => c[0] as string);
    const devWarnCall = warnCalls.find((msg) => msg.includes(to));
    expect(devWarnCall).toBeDefined();
  });

  // ---------------------------------------------------------------------------
  // Test: sendApprovalRequestEmail in dev mode
  // ---------------------------------------------------------------------------
  it('sendApprovalRequestEmail in dev mode → logger.warn called, no sendMail, no error', async () => {
    const { service, mockSendMail } = await buildDevModeServiceForTask42();
    const recipients = ['manager@example.com', 'admin@example.com'];

    await expect(
      service.sendApprovalRequestEmail(recipients, {
        requesterEmail: 'requester@example.com',
        requestType: 'create_product',
        entityType: 'product',
        entityName: 'Test Product',
      }),
    ).resolves.toBeUndefined();

    expect(mockSendMail).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalled();
    const warnCalls = warnSpy.mock.calls.map((c) => c[0] as string);
    const devWarnCall = warnCalls.find((msg) => msg.includes('manager@example.com'));
    expect(devWarnCall).toBeDefined();
  });

  // ---------------------------------------------------------------------------
  // Test: sendApprovalReviewedEmail in dev mode
  // ---------------------------------------------------------------------------
  it('sendApprovalReviewedEmail in dev mode → logger.warn called, no sendMail, no error', async () => {
    const { service, mockSendMail } = await buildDevModeServiceForTask42();
    const to = 'requester@example.com';

    await expect(
      service.sendApprovalReviewedEmail(to, {
        reviewerEmail: 'reviewer@example.com',
        requestType: 'create_product',
        entityType: 'product',
        entityName: 'Test Product',
        status: 'approved',
      }),
    ).resolves.toBeUndefined();

    expect(mockSendMail).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalled();
    const warnCalls = warnSpy.mock.calls.map((c) => c[0] as string);
    const devWarnCall = warnCalls.find((msg) => msg.includes(to));
    expect(devWarnCall).toBeDefined();
  });
});

/**
 * Unit Tests — Constructor Configuration (Task 4.1)
 *
 * Validates: Requirements 2.5, 3.5
 */
describe('EmailService — Constructor Configuration (Task 4.1)', () => {
  /**
   * Helper: build an EmailService with the given config values.
   * Returns the service and the mocked createTransport call.
   */
  async function buildService(
    configValues: Record<string, string | number | undefined>,
  ): Promise<{ service: EmailService; mockSendMail: jest.Mock }> {
    const mockSendMail = jest.fn().mockResolvedValue({ messageId: 'test' });
    const mockTransporter = { sendMail: mockSendMail };
    mockNodemailer.createTransport.mockReturnValue(mockTransporter as any);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmailService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, defaultValue?: unknown) => {
              if (key in configValues) {
                const val = configValues[key];
                // Return defaultValue when the config value is explicitly undefined
                return val !== undefined ? val : defaultValue;
              }
              return defaultValue;
            }),
          },
        },
      ],
    }).compile();

    return { service: module.get<EmailService>(EmailService), mockSendMail };
  }

  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ---------------------------------------------------------------------------
  // Test: SMTP_HOST explicitly set → createTransport called with that exact host
  // ---------------------------------------------------------------------------
  it('SMTP_HOST explicitly set → createTransport called with that exact host (not the default)', async () => {
    const customHost = 'smtp.custom-provider.com';
    await buildService({
      SMTP_USER: 'user@example.com',
      SMTP_PASS: 'secret',
      SMTP_HOST: customHost,
    });

    expect(mockNodemailer.createTransport).toHaveBeenCalledWith(
      expect.objectContaining({ host: customHost }),
    );
    // Ensure the default was NOT used
    const callArg = (mockNodemailer.createTransport as jest.Mock).mock.calls[0][0];
    expect(callArg.host).toBe(customHost);
    expect(callArg.host).not.toBe('smtp-relay.brevo.com');
  });

  // ---------------------------------------------------------------------------
  // Test: SMTP_USER empty → devMode = true, transporter = null, logger.warn called
  // ---------------------------------------------------------------------------
  it('SMTP_USER empty → devMode = true, transporter = null, logger.warn called at construction', async () => {
    const warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});

    await buildService({
      SMTP_USER: '',
      SMTP_PASS: 'secret',
    });

    // createTransport should NOT have been called (devMode = true → transporter = null)
    expect(mockNodemailer.createTransport).not.toHaveBeenCalled();
    // logger.warn should have been called during construction
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('SMTP_USER/SMTP_PASS not configured'),
    );

    warnSpy.mockRestore();
  });

  // ---------------------------------------------------------------------------
  // Test: SMTP_PASS empty → devMode = true, transporter = null
  // ---------------------------------------------------------------------------
  it('SMTP_PASS empty → devMode = true, transporter = null', async () => {
    await buildService({
      SMTP_USER: 'user@example.com',
      SMTP_PASS: '',
    });

    // createTransport should NOT have been called (devMode = true → transporter = null)
    expect(mockNodemailer.createTransport).not.toHaveBeenCalled();
  });

  // ---------------------------------------------------------------------------
  // Test: both SMTP_USER and SMTP_PASS present → devMode = false, createTransport called
  // ---------------------------------------------------------------------------
  it('both SMTP_USER and SMTP_PASS present → devMode = false, createTransport called', async () => {
    await buildService({
      SMTP_USER: 'user@example.com',
      SMTP_PASS: 'secret',
    });

    expect(mockNodemailer.createTransport).toHaveBeenCalledTimes(1);
  });

  // ---------------------------------------------------------------------------
  // Test: EMAIL_FROM set → fromAddress equals EMAIL_FROM value
  // ---------------------------------------------------------------------------
  it('EMAIL_FROM set → fromAddress equals EMAIL_FROM value', async () => {
    const emailFrom = 'noreply@myapp.com';
    const { service, mockSendMail } = await buildService({
      SMTP_USER: 'user@example.com',
      SMTP_PASS: 'secret',
      EMAIL_FROM: emailFrom,
    });

    // Trigger a send to observe the 'from' field used
    await service.sendVerificationCodeEmail('recipient@example.com', '123456');

    expect(mockSendMail).toHaveBeenCalledWith(
      expect.objectContaining({ from: emailFrom }),
    );
  });

  // ---------------------------------------------------------------------------
  // Test: EMAIL_FROM absent → fromAddress falls back to SMTP_USER
  // ---------------------------------------------------------------------------
  it('EMAIL_FROM absent → fromAddress falls back to SMTP_USER', async () => {
    const smtpUser = 'user@example.com';
    const { service, mockSendMail } = await buildService({
      SMTP_USER: smtpUser,
      SMTP_PASS: 'secret',
      // EMAIL_FROM intentionally absent
    });

    await service.sendVerificationCodeEmail('recipient@example.com', '123456');

    expect(mockSendMail).toHaveBeenCalledWith(
      expect.objectContaining({ from: smtpUser }),
    );
  });
});

/**
 * Unit Tests — sendApprovalRequestEmail Recipient Handling (Task 4.3)
 *
 * Validates: Requirements 3.3
 */
describe('EmailService — sendApprovalRequestEmail Recipient Handling (Task 4.3)', () => {
  /**
   * Helper: build an EmailService with SMTP configured (non-dev mode).
   * Returns the service and the mock sendMail function.
   */
  async function buildServiceWithSmtp(): Promise<{
    service: EmailService;
    mockSendMail: jest.Mock;
  }> {
    const mockSendMail = jest.fn().mockResolvedValue({ messageId: 'test' });
    const mockTransporter = { sendMail: mockSendMail };
    mockNodemailer.createTransport.mockReturnValue(mockTransporter as any);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmailService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, defaultValue?: unknown) => {
              const configValues: Record<string, string | number> = {
                SMTP_USER: 'user@example.com',
                SMTP_PASS: 'secret',
                SMTP_HOST: 'smtp-relay.brevo.com',
                SMTP_PORT: 587,
                EMAIL_FROM: 'noreply@example.com',
              };
              return key in configValues ? configValues[key] : defaultValue;
            }),
          },
        },
      ],
    }).compile();

    return { service: module.get<EmailService>(EmailService), mockSendMail };
  }

  const approvalData = {
    requesterEmail: 'requester@example.com',
    requestType: 'create_product',
    entityType: 'product',
    entityName: 'Test Product',
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ---------------------------------------------------------------------------
  // Test: single string recipient → sendMail called with `to` equal to that address
  // ---------------------------------------------------------------------------
  it('single string recipient → sendMail called with to equal to that address', async () => {
    const { service, mockSendMail } = await buildServiceWithSmtp();
    const recipient = 'manager@example.com';

    await service.sendApprovalRequestEmail(recipient, approvalData);

    expect(mockSendMail).toHaveBeenCalledTimes(1);
    const callArgs = mockSendMail.mock.calls[0][0];
    expect(callArgs.to).toBe(recipient);
  });

  // ---------------------------------------------------------------------------
  // Test: array of two recipients → sendMail called with `to` equal to 'addr1, addr2'
  // ---------------------------------------------------------------------------
  it('array of two recipients → sendMail called with to equal to "addr1, addr2"', async () => {
    const { service, mockSendMail } = await buildServiceWithSmtp();
    const addr1 = 'manager1@example.com';
    const addr2 = 'manager2@example.com';

    await service.sendApprovalRequestEmail([addr1, addr2], approvalData);

    expect(mockSendMail).toHaveBeenCalledTimes(1);
    const callArgs = mockSendMail.mock.calls[0][0];
    expect(callArgs.to).toBe(`${addr1}, ${addr2}`);
  });

  // ---------------------------------------------------------------------------
  // Test: array of five recipients → all five addresses present in `to` field
  // ---------------------------------------------------------------------------
  it('array of five recipients → all five addresses present in to field', async () => {
    const { service, mockSendMail } = await buildServiceWithSmtp();
    const recipients = [
      'a@example.com',
      'b@example.com',
      'c@example.com',
      'd@example.com',
      'e@example.com',
    ];

    await service.sendApprovalRequestEmail(recipients, approvalData);

    expect(mockSendMail).toHaveBeenCalledTimes(1);
    const callArgs = mockSendMail.mock.calls[0][0];
    for (const addr of recipients) {
      expect(callArgs.to).toContain(addr);
    }
  });
});

/**
 * Unit Tests — sendApprovalReviewedEmail Optional Note (Task 4.4)
 *
 * Validates: Requirements 3.4
 */
describe('EmailService — sendApprovalReviewedEmail Optional Note (Task 4.4)', () => {
  /**
   * Helper: build an EmailService with SMTP configured (non-dev mode).
   * Returns the service and the mock sendMail function.
   */
  async function buildServiceWithSmtp(): Promise<{
    service: EmailService;
    mockSendMail: jest.Mock;
  }> {
    const mockSendMail = jest.fn().mockResolvedValue({ messageId: 'test' });
    const mockTransporter = { sendMail: mockSendMail };
    mockNodemailer.createTransport.mockReturnValue(mockTransporter as any);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmailService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, defaultValue?: unknown) => {
              const configValues: Record<string, string | number> = {
                SMTP_USER: 'user@example.com',
                SMTP_PASS: 'secret',
                SMTP_HOST: 'smtp-relay.brevo.com',
                SMTP_PORT: 587,
                EMAIL_FROM: 'noreply@example.com',
              };
              return key in configValues ? configValues[key] : defaultValue;
            }),
          },
        },
      ],
    }).compile();

    return { service: module.get<EmailService>(EmailService), mockSendMail };
  }

  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ---------------------------------------------------------------------------
  // Test: reviewNote provided → HTML contains a <td> with the note text
  // ---------------------------------------------------------------------------
  it('reviewNote provided → HTML contains a <td> with the note text', async () => {
    const { service, mockSendMail } = await buildServiceWithSmtp();
    const reviewNote = 'Please resubmit with updated pricing.';

    await service.sendApprovalReviewedEmail('requester@example.com', {
      reviewerEmail: 'reviewer@example.com',
      requestType: 'create_product',
      entityType: 'product',
      entityName: 'Test Product',
      status: 'rejected',
      reviewNote,
    });

    expect(mockSendMail).toHaveBeenCalledTimes(1);
    const html: string = mockSendMail.mock.calls[0][0].html;
    // The note text should appear inside a <td> element
    expect(html).toContain(`<td`);
    expect(html).toContain(reviewNote);
  });

  // ---------------------------------------------------------------------------
  // Test: reviewNote absent → HTML does NOT contain a Note table row
  // ---------------------------------------------------------------------------
  it('reviewNote absent → HTML does NOT contain a Note table row', async () => {
    const { service, mockSendMail } = await buildServiceWithSmtp();

    await service.sendApprovalReviewedEmail('requester@example.com', {
      reviewerEmail: 'reviewer@example.com',
      requestType: 'create_product',
      entityType: 'product',
      entityName: 'Test Product',
      status: 'approved',
      // reviewNote intentionally absent
    });

    expect(mockSendMail).toHaveBeenCalledTimes(1);
    const html: string = mockSendMail.mock.calls[0][0].html;
    // The "Note" label row should not appear in the HTML
    expect(html).not.toContain('>Note<');
  });
});

/**
 * Integration Tests — End-to-End Send Flow with Brevo Host (Task 4.5)
 *
 * Validates: Requirements 2.1, 2.2, 2.3, 2.4
 *
 * Instantiates EmailService with SMTP_HOST=smtp-relay.brevo.com, SMTP_USER, and SMTP_PASS
 * all set. Uses a mock transporter that resolves successfully. Calls all four send methods
 * and asserts sendMail is called once per method with the correct subject, html (containing
 * key content), to, and from fields. Asserts no errors are thrown.
 */
describe('EmailService — Integration: End-to-End Send Flow with Brevo Host (Task 4.5)', () => {
  const SMTP_HOST = 'smtp-relay.brevo.com';
  const SMTP_USER = 'user@brevo-test.com';
  const SMTP_PASS = 'brevo-secret-key';
  const EMAIL_FROM = 'noreply@valuetrack.com';

  /**
   * Helper: build an EmailService with full Brevo SMTP config.
   * Returns the service and the mock sendMail function.
   */
  async function buildBrevoService(): Promise<{
    service: EmailService;
    mockSendMail: jest.Mock;
  }> {
    const mockSendMail = jest.fn().mockResolvedValue({ messageId: 'brevo-msg-id' });
    const mockTransporter = { sendMail: mockSendMail };
    mockNodemailer.createTransport.mockReturnValue(mockTransporter as any);

    const configValues: Record<string, string | number> = {
      SMTP_HOST,
      SMTP_USER,
      SMTP_PASS,
      SMTP_PORT: 587,
      EMAIL_FROM,
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmailService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, defaultValue?: unknown) => {
              return key in configValues ? configValues[key] : defaultValue;
            }),
          },
        },
      ],
    }).compile();

    return { service: module.get<EmailService>(EmailService), mockSendMail };
  }

  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ---------------------------------------------------------------------------
  // sendVerificationCodeEmail — end-to-end with Brevo host
  // ---------------------------------------------------------------------------
  it('sendVerificationCodeEmail — sendMail called once with correct subject, html, to, and from', async () => {
    const { service, mockSendMail } = await buildBrevoService();
    const to = 'recipient@example.com';
    const code = '847291';

    await expect(service.sendVerificationCodeEmail(to, code)).resolves.toBeUndefined();

    expect(mockSendMail).toHaveBeenCalledTimes(1);
    const args = mockSendMail.mock.calls[0][0];
    expect(args.subject).toBe('ValueTrack - Email Verification Code');
    expect(args.html).toContain(code);
    expect(args.to).toContain(to);
    expect(args.from).toBe(EMAIL_FROM);
  });

  // ---------------------------------------------------------------------------
  // sendPasswordResetEmail — end-to-end with Brevo host
  // ---------------------------------------------------------------------------
  it('sendPasswordResetEmail — sendMail called once with correct subject, html, to, and from', async () => {
    const { service, mockSendMail } = await buildBrevoService();
    const to = 'recipient@example.com';
    const resetLink = 'https://app.valuetrack.com/reset?token=abc123xyz';

    await expect(service.sendPasswordResetEmail(to, resetLink)).resolves.toBeUndefined();

    expect(mockSendMail).toHaveBeenCalledTimes(1);
    const args = mockSendMail.mock.calls[0][0];
    expect(args.subject).toBe('ValueTrack - Password Reset');
    expect(args.html).toContain(resetLink);
    expect(args.to).toContain(to);
    expect(args.from).toBe(EMAIL_FROM);
  });

  // ---------------------------------------------------------------------------
  // sendApprovalRequestEmail — end-to-end with Brevo host
  // ---------------------------------------------------------------------------
  it('sendApprovalRequestEmail — sendMail called once with correct subject, html, to, and from', async () => {
    const { service, mockSendMail } = await buildBrevoService();
    const recipients = ['manager@example.com', 'admin@example.com'];
    const entityName = 'Premium Widget';

    await expect(
      service.sendApprovalRequestEmail(recipients, {
        requesterEmail: 'requester@example.com',
        requestType: 'create_product',
        entityType: 'product',
        entityName,
      }),
    ).resolves.toBeUndefined();

    expect(mockSendMail).toHaveBeenCalledTimes(1);
    const args = mockSendMail.mock.calls[0][0];
    // Subject contains the formatted action label
    expect(args.subject).toContain('Approval Required');
    expect(args.subject).toContain('Create Product');
    // HTML contains key content
    expect(args.html).toContain(entityName);
    expect(args.html).toContain('requester@example.com');
    // All recipients present in to field
    for (const addr of recipients) {
      expect(args.to).toContain(addr);
    }
    expect(args.from).toBe(EMAIL_FROM);
  });

  // ---------------------------------------------------------------------------
  // sendApprovalReviewedEmail — end-to-end with Brevo host
  // ---------------------------------------------------------------------------
  it('sendApprovalReviewedEmail — sendMail called once with correct subject, html, to, and from', async () => {
    const { service, mockSendMail } = await buildBrevoService();
    const to = 'requester@example.com';
    const entityName = 'Premium Widget';

    await expect(
      service.sendApprovalReviewedEmail(to, {
        reviewerEmail: 'reviewer@example.com',
        requestType: 'create_product',
        entityType: 'product',
        entityName,
        status: 'approved',
      }),
    ).resolves.toBeUndefined();

    expect(mockSendMail).toHaveBeenCalledTimes(1);
    const args = mockSendMail.mock.calls[0][0];
    // Subject contains the status label and action label
    expect(args.subject).toContain('Approved');
    expect(args.subject).toContain('Create Product');
    // HTML contains key content
    expect(args.html).toContain('Approved');
    expect(args.html).toContain(entityName);
    expect(args.to).toContain(to);
    expect(args.from).toBe(EMAIL_FROM);
  });
});

/**
 * Integration Tests — Host Isolation (Task 4.6)
 *
 * Validates: Requirements 2.1, 3.1, 3.2, 3.3, 3.4
 *
 * Instantiates two EmailService instances with different SMTP_HOST values
 * (smtp.gmail.com vs smtp-relay.brevo.com). Calls sendVerificationCodeEmail on
 * both with identical inputs and asserts:
 *   - sendMail arguments (subject, html, to, from) are identical between the two instances
 *   - Only the host argument to createTransport differs
 */
describe('EmailService — Integration: Host Isolation (Task 4.6)', () => {
  const SMTP_USER = 'user@example.com';
  const SMTP_PASS = 'secret';
  const EMAIL_FROM = 'noreply@valuetrack.com';

  /**
   * Helper: build an EmailService with the given SMTP_HOST.
   * Returns the service, the mock sendMail function, and the mock createTransport call args.
   */
  async function buildServiceWithHost(smtpHost: string): Promise<{
    service: EmailService;
    mockSendMail: jest.Mock;
  }> {
    const mockSendMail = jest.fn().mockResolvedValue({ messageId: 'test-msg-id' });
    const mockTransporter = { sendMail: mockSendMail };
    mockNodemailer.createTransport.mockReturnValue(mockTransporter as any);

    const configValues: Record<string, string | number> = {
      SMTP_HOST: smtpHost,
      SMTP_USER,
      SMTP_PASS,
      SMTP_PORT: 587,
      EMAIL_FROM,
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmailService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, defaultValue?: unknown) => {
              return key in configValues ? configValues[key] : defaultValue;
            }),
          },
        },
      ],
    }).compile();

    return { service: module.get<EmailService>(EmailService), mockSendMail };
  }

  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ---------------------------------------------------------------------------
  // Test: sendMail arguments are identical regardless of SMTP_HOST; only createTransport host differs
  // ---------------------------------------------------------------------------
  it('sendVerificationCodeEmail — sendMail args identical across hosts; only createTransport host differs', async () => {
    const to = 'recipient@example.com';
    const code = '123456';

    // Build Gmail-hosted instance
    const { service: gmailService, mockSendMail: gmailSendMail } =
      await buildServiceWithHost('smtp.gmail.com');
    // Capture createTransport call for Gmail instance
    const gmailTransportArgs = (mockNodemailer.createTransport as jest.Mock).mock.calls[0][0];

    // Reset mocks between instantiations so we can capture Brevo's createTransport call separately
    jest.clearAllMocks();
    mockNodemailer.createTransport.mockReturnValue({
      sendMail: jest.fn().mockResolvedValue({ messageId: 'test-msg-id' }),
    } as any);

    // Build Brevo-hosted instance
    const { service: brevoService, mockSendMail: brevoSendMail } =
      await buildServiceWithHost('smtp-relay.brevo.com');
    // Capture createTransport call for Brevo instance
    const brevoTransportArgs = (mockNodemailer.createTransport as jest.Mock).mock.calls[0][0];

    // Reset sendMail mocks before calling send methods
    gmailSendMail.mockClear();
    brevoSendMail.mockClear();

    // Call sendVerificationCodeEmail on both with identical inputs
    await gmailService.sendVerificationCodeEmail(to, code);
    await brevoService.sendVerificationCodeEmail(to, code);

    // Both should have called sendMail exactly once
    expect(gmailSendMail).toHaveBeenCalledTimes(1);
    expect(brevoSendMail).toHaveBeenCalledTimes(1);

    const gmailMailArgs = gmailSendMail.mock.calls[0][0];
    const brevoMailArgs = brevoSendMail.mock.calls[0][0];

    // Assert sendMail arguments are identical between the two instances
    expect(gmailMailArgs.subject).toBe(brevoMailArgs.subject);
    expect(gmailMailArgs.html).toBe(brevoMailArgs.html);
    expect(gmailMailArgs.to).toBe(brevoMailArgs.to);
    expect(gmailMailArgs.from).toBe(brevoMailArgs.from);

    // Assert only the host argument to createTransport differs
    expect(gmailTransportArgs.host).toBe('smtp.gmail.com');
    expect(brevoTransportArgs.host).toBe('smtp-relay.brevo.com');
    expect(gmailTransportArgs.host).not.toBe(brevoTransportArgs.host);

    // All other createTransport args should be identical
    expect(gmailTransportArgs.port).toBe(brevoTransportArgs.port);
    expect(gmailTransportArgs.secure).toBe(brevoTransportArgs.secure);
    expect(gmailTransportArgs.auth).toEqual(brevoTransportArgs.auth);
  });
});
