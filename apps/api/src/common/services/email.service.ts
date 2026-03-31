import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly resend: Resend | null;
  private readonly fromAddress: string;
  private readonly devMode: boolean;

  constructor(private readonly configService: ConfigService) {
    this.fromAddress = this.configService.get<string>(
      'EMAIL_FROM',
      'ValueTrack <onboarding@resend.dev>',
    );

    const apiKey = this.configService.get<string>('RESEND_API_KEY', '');
    this.devMode = !apiKey;

    if (this.devMode) {
      this.resend = null;
      this.logger.warn('RESEND_API_KEY not configured — emails will be logged to console only');
    } else {
      this.resend = new Resend(apiKey);
    }
  }

  async sendVerificationCodeEmail(to: string, code: string): Promise<void> {
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #333;">Verify Your Email</h2>
        <p>Thank you for signing up for ValueTrack! Use the code below to verify your email address.</p>
        <div style="text-align: center; margin: 32px 0;">
          <span style="background-color: #f3f4f6; font-size: 32px; font-weight: bold; letter-spacing: 8px; padding: 16px 32px; border-radius: 8px; display: inline-block;">${code}</span>
        </div>
        <p style="color: #666; font-size: 14px;">This code will expire in 10 minutes.</p>
        <p style="color: #666; font-size: 14px;">If you did not create an account, you can safely ignore this email.</p>
      </div>
    `;

    if (this.devMode) {
      this.logger.warn(`[DEV] Verification code for ${to}: ${code}`);
      return;
    }

    const { error } = await this.resend!.emails.send({
      from: this.fromAddress,
      to,
      subject: 'ValueTrack — Email Verification Code',
      html,
    });

    if (error) {
      this.logger.error(`Failed to send verification code email to ${to}`, error);
      throw new Error(error.message);
    }

    this.logger.log(`Verification code email sent to ${to}`);
  }

  async sendPasswordResetEmail(to: string, resetLink: string): Promise<void> {
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #333;">Password Reset Request</h2>
        <p>You requested a password reset for your ValueTrack account.</p>
        <p>Click the button below to reset your password. This link will expire in 1 hour.</p>
        <div style="text-align: center; margin: 32px 0;">
          <a href="${resetLink}" 
             style="background-color: #2563eb; color: white; padding: 12px 32px; 
                    text-decoration: none; border-radius: 6px; font-weight: bold;">
            Reset Password
          </a>
        </div>
        <p style="color: #666; font-size: 14px;">
          If you did not request a password reset, you can safely ignore this email.
        </p>
        <p style="color: #666; font-size: 14px;">
          If the button doesn't work, copy and paste this link into your browser:<br/>
          <a href="${resetLink}">${resetLink}</a>
        </p>
      </div>
    `;

    if (this.devMode) {
      this.logger.warn(`[DEV] Password reset link for ${to}: ${resetLink}`);
      return;
    }

    const { error } = await this.resend!.emails.send({
      from: this.fromAddress,
      to,
      subject: 'ValueTrack — Password Reset',
      html,
    });

    if (error) {
      this.logger.error(`Failed to send password reset email to ${to}`, error);
      throw new Error(error.message);
    }

    this.logger.log(`Password reset email sent to ${to}`);
  }

  /**
   * Notify manager(s) that a new approval request has been created.
   */
  private formatLabel(value: string): string {
    return value
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }

  async sendApprovalRequestEmail(
    to: string | string[],
    data: {
      requesterEmail: string;
      requestType: string;
      entityType: string;
      entityId?: string;
      entityName?: string;
    },
  ): Promise<void> {
    const recipients = Array.isArray(to) ? to : [to];
    const actionLabel = this.formatLabel(data.requestType);
    const entityLabel = this.formatLabel(data.entityType);
    const entityDisplay = data.entityName
      ? `${entityLabel}: "${data.entityName}"`
      : `${entityLabel}${data.entityId ? ` (${data.entityId})` : ''}`;
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #333;">New Approval Request</h2>
        <p>A new approval request has been submitted and requires your review.</p>
        <table style="border-collapse: collapse; width: 100%; margin: 16px 0;">
          <tr><td style="padding: 8px; color: #666; font-weight: bold;">Requested by</td><td style="padding: 8px;">${data.requesterEmail}</td></tr>
          <tr><td style="padding: 8px; color: #666; font-weight: bold;">Action</td><td style="padding: 8px;">${actionLabel}</td></tr>
          <tr><td style="padding: 8px; color: #666; font-weight: bold;">Item</td><td style="padding: 8px;">${entityDisplay}</td></tr>
        </table>
        <p style="color: #666; font-size: 14px;">Please log in to the admin panel to review this request.</p>
      </div>
    `;

    if (this.devMode) {
      this.logger.warn(
        `[DEV] Approval request email for ${recipients.join(', ')}: ${data.requestType} on ${data.entityType}`,
      );
      return;
    }

    const { error } = await this.resend!.emails.send({
      from: this.fromAddress,
      to: recipients,
      subject: `ValueTrack — Approval Required: ${actionLabel}`,
      html,
    });

    if (error) {
      this.logger.error(`Failed to send approval request email`, error);
      throw new Error(error.message);
    }

    this.logger.log(`Approval request email sent to ${recipients.join(', ')}`);
  }

  /**
   * Notify the requester that their approval request has been reviewed.
   */
  async sendApprovalReviewedEmail(
    to: string,
    data: {
      reviewerEmail: string;
      requestType: string;
      entityType: string;
      entityName?: string;
      status: 'approved' | 'rejected';
      reviewNote?: string;
    },
  ): Promise<void> {
    const statusColor = data.status === 'approved' ? '#16a34a' : '#dc2626';
    const statusLabel = data.status === 'approved' ? 'Approved' : 'Rejected';
    const actionLabel = this.formatLabel(data.requestType);
    const entityLabel = this.formatLabel(data.entityType);
    const entityDisplay = data.entityName
      ? `${entityLabel}: "${data.entityName}"`
      : entityLabel;
    const outcomeMessage =
      data.status === 'approved'
        ? `The requested action (<strong>${actionLabel}</strong>) will be executed.`
        : `The requested action (<strong>${actionLabel}</strong>) has been declined. No changes were made.`;
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #333;">Approval Request ${statusLabel}</h2>
        <p>Your approval request has been <strong style="color: ${statusColor};">${statusLabel.toLowerCase()}</strong>.</p>
        <table style="border-collapse: collapse; width: 100%; margin: 16px 0;">
          <tr><td style="padding: 8px; color: #666; font-weight: bold;">Action</td><td style="padding: 8px;">${actionLabel}</td></tr>
          <tr><td style="padding: 8px; color: #666; font-weight: bold;">Item</td><td style="padding: 8px;">${entityDisplay}</td></tr>
          <tr><td style="padding: 8px; color: #666; font-weight: bold;">Reviewed by</td><td style="padding: 8px;">${data.reviewerEmail}</td></tr>
          ${data.reviewNote ? `<tr><td style="padding: 8px; color: #666; font-weight: bold;">Note</td><td style="padding: 8px;">${data.reviewNote}</td></tr>` : ''}
        </table>
        <p style="font-size: 14px;">${outcomeMessage}</p>
      </div>
    `;

    if (this.devMode) {
      this.logger.warn(
        `[DEV] Approval reviewed email for ${to}: ${data.requestType} → ${data.status}`,
      );
      return;
    }

    const { error } = await this.resend!.emails.send({
      from: this.fromAddress,
      to,
      subject: `ValueTrack — Request ${statusLabel}: ${actionLabel}`,
      html,
    });

    if (error) {
      this.logger.error(`Failed to send approval reviewed email to ${to}`, error);
      throw new Error(error.message);
    }

    this.logger.log(`Approval reviewed email sent to ${to}`);
  }
}
