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
}
