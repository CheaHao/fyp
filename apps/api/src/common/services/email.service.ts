import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly transporter: Transporter | null;
  private readonly fromAddress: string;
  private readonly devMode: boolean;

  constructor(private readonly configService: ConfigService) {
    const smtpUser = this.configService.get<string>('SMTP_USER', '');
    const smtpPass = this.configService.get<string>('SMTP_PASS', '');
    this.fromAddress = this.configService.get<string>('EMAIL_FROM', smtpUser);
    this.devMode = !smtpUser || !smtpPass;

    if (this.devMode) {
      this.transporter = null;
      this.logger.warn(
        'SMTP_USER/SMTP_PASS not configured - emails will be logged to console only',
      );
    } else {
      this.transporter = nodemailer.createTransport({
        host: this.configService.get<string>('SMTP_HOST', 'smtp-relay.brevo.com'),
        port: this.configService.get<number>('SMTP_PORT', 587),
        secure: false,
        auth: { user: smtpUser, pass: smtpPass },
      });
    }
  }

  private async sendEmail(
    to: string | string[],
    subject: string,
    htmlContent: string,
  ): Promise<void> {
    const recipients = Array.isArray(to) ? to : [to];

    if (this.devMode) {
      this.logger.warn(`[DEV] Email to ${recipients.join(', ')} | ${subject}`);
      return;
    }

    try {
      await this.transporter!.sendMail({
        from: this.fromAddress,
        to: recipients.join(', '),
        subject,
        html: htmlContent,
      });

      this.logger.log(`Email sent via SMTP to ${recipients.join(', ')}`);
    } catch (err) {
      this.logger.error('Failed to send email via SMTP', err);
      throw new Error('Failed to send email via SMTP');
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

    await this.sendEmail(to, 'ValueTrack - Email Verification Code', html);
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

    await this.sendEmail(to, 'ValueTrack - Password Reset', html);
  }

  /**
   * Notify manager(s) that a new approval request has been created.
   */
  private formatLabel(value: string): string {
    return value.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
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
    const timestamp = new Date().toLocaleString('en-MY', {
      timeZone: 'Asia/Kuala_Lumpur',
      dateStyle: 'medium',
      timeStyle: 'short',
    });
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #333;">New Approval Request</h2>
        <p>A new approval request has been submitted and requires your review.</p>
        <table style="border-collapse: collapse; width: 100%; margin: 16px 0;">
          <tr><td style="padding: 8px; color: #666; font-weight: bold;">Requested by</td><td style="padding: 8px;">${data.requesterEmail}</td></tr>
          <tr><td style="padding: 8px; color: #666; font-weight: bold;">Action</td><td style="padding: 8px;">${actionLabel}</td></tr>
          <tr><td style="padding: 8px; color: #666; font-weight: bold;">Item</td><td style="padding: 8px;">${entityDisplay}</td></tr>
          <tr><td style="padding: 8px; color: #666; font-weight: bold;">Submitted at</td><td style="padding: 8px;">${timestamp}</td></tr>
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

    await this.sendEmail(recipients, `ValueTrack - Approval Required: ${actionLabel}`, html);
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
    const entityDisplay = data.entityName ? `${entityLabel}: "${data.entityName}"` : entityLabel;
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
        `[DEV] Approval reviewed email for ${to}: ${data.requestType} -> ${data.status}`,
      );
      return;
    }

    await this.sendEmail(to, `ValueTrack - Request ${statusLabel}: ${actionLabel}`, html);
  }
}
