/**
 * Send a test email via Gmail SMTP to verify delivery.
 *
 * Usage:
 *   npx tsx scripts/test-email.ts chcheng@student.usm.my
 *
 * Requires SMTP_USER and SMTP_PASS in root .env
 */
import dotenv from 'dotenv';
import path from 'path';
import * as nodemailer from 'nodemailer';

// Load .env from project root (two levels up from apps/api/)
dotenv.config({ path: path.resolve(__dirname, '..', '..', '..', '.env') });

const email = process.argv[2];
if (!email) {
  console.error('Usage: npx tsx scripts/test-email.ts <email>');
  process.exit(1);
}

const smtpUser = process.env.SMTP_USER;
const smtpPass = process.env.SMTP_PASS;
if (!smtpUser || !smtpPass) {
  console.error('SMTP_USER and SMTP_PASS must be set in .env');
  console.error('');
  console.error('Gmail setup:');
  console.error('1. Enable 2-Step Verification on your Google account');
  console.error('2. Go to https://myaccount.google.com/apppasswords');
  console.error('3. Create an App Password for "Mail"');
  console.error('4. Set SMTP_USER=your-gmail@gmail.com');
  console.error('5. Set SMTP_PASS=xxxx xxxx xxxx xxxx');
  process.exit(1);
}

async function main() {
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT) || 587,
    secure: false,
    auth: { user: smtpUser, pass: smtpPass },
  });

  console.log(`Sending test email to: ${email}`);

  const info = await transporter.sendMail({
    from: process.env.EMAIL_FROM || smtpUser,
    to: email,
    subject: 'ValueTrack - Test Email',
    html: '<p>This is a test email from ValueTrack via Gmail SMTP.</p>',
  });

  console.log('Sent successfully! Message ID:', info.messageId);
  console.log(`Check inbox for ${email} (also spam/junk)`);
}

main().catch((err) => {
  console.error('Failed to send:', err.message);
  process.exit(1);
});
