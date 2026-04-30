import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  Logger,
  Inject,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import Redis from 'ioredis';
import { REDIS } from '@database/database.providers';
import { UsersService } from './users.service';
import { RegisterDto, LoginDto, AuthResponseDto } from '../dto';
import { JwtPayload } from '../interfaces';
import { UsersRepository } from '../repositories';
import { EmailService } from '@common/services/email.service';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly accessTokenExpiry: number;
  private readonly refreshTokenExpiry: number;
  private readonly refreshSecret: string;
  private readonly bcryptRounds: number;
  private readonly frontendUrl: string;
  private readonly emailVerificationEnabled: boolean;

  constructor(
    private readonly usersService: UsersService,
    private readonly usersRepository: UsersRepository,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly emailService: EmailService,
    @Inject(REDIS) private readonly redis: Redis,
  ) {
    this.accessTokenExpiry = this.configService.get<number>('JWT_ACCESS_EXPIRY_SECONDS', 900);
    this.refreshTokenExpiry = this.configService.get<number>('JWT_REFRESH_EXPIRY_SECONDS', 604800);
    this.refreshSecret = this.configService.getOrThrow<string>('JWT_REFRESH_SECRET');
    this.bcryptRounds = this.configService.get<number>('BCRYPT_ROUNDS', 12);
    this.frontendUrl = this.configService.get<string>('FRONTEND_URL', 'http://localhost:3001');
    this.emailVerificationEnabled =
      this.configService.get<string>('EMAIL_VERIFICATION_ENABLED', 'true').toLowerCase() !==
      'false';
    if (!this.emailVerificationEnabled) {
      this.logger.warn(
        'Email verification is DISABLED — registration will not require a 6-digit code. Re-enable EMAIL_VERIFICATION_ENABLED before deploying to production.',
      );
    }
  }

  async sendVerificationCode(email: string): Promise<{ message: string }> {
    if (!this.emailVerificationEnabled) {
      throw new BadRequestException('Email verification is currently disabled.');
    }

    // Check if email is already registered
    const existing = await this.usersService.findByEmail(email);
    if (existing) {
      throw new BadRequestException('Email already registered');
    }

    // Generate a 6-digit code
    const code = crypto.randomInt(100000, 999999).toString();
    const hashedCode = crypto.createHash('sha256').update(code).digest('hex');

    // Store in Redis with 10-minute TTL
    const redisKey = `email-verify:${email.toLowerCase()}`;
    await this.redis.set(redisKey, hashedCode, 'EX', 600);

    try {
      await this.emailService.sendVerificationCodeEmail(email, code);
    } catch (error) {
      this.logger.error('Failed to send verification code email', error);
      throw new BadRequestException('Failed to send verification email. Please try again.');
    }

    return { message: 'Verification code sent to your email.' };
  }

  async verifyCode(email: string, code: string): Promise<{ message: string }> {
    if (!this.emailVerificationEnabled) {
      throw new BadRequestException('Email verification is currently disabled.');
    }

    const redisKey = `email-verify:${email.toLowerCase()}`;
    const storedHash = await this.redis.get(redisKey);

    if (!storedHash) {
      throw new BadRequestException(
        'Verification code expired or not found. Please request a new one.',
      );
    }

    const providedHash = crypto.createHash('sha256').update(code).digest('hex');
    if (providedHash !== storedHash) {
      throw new BadRequestException('Invalid verification code.');
    }

    return { message: 'Code verified successfully.' };
  }

  async register(dto: RegisterDto): Promise<AuthResponseDto> {
    if (this.emailVerificationEnabled) {
      if (!dto.verificationCode) {
        throw new BadRequestException('Verification code is required.');
      }

      const redisKey = `email-verify:${dto.email.toLowerCase()}`;
      const storedHash = await this.redis.get(redisKey);

      if (!storedHash) {
        throw new BadRequestException(
          'Verification code expired or not found. Please request a new one.',
        );
      }

      const providedHash = crypto.createHash('sha256').update(dto.verificationCode).digest('hex');
      if (providedHash !== storedHash) {
        throw new BadRequestException('Invalid verification code.');
      }

      // Code is valid — remove it so it can't be reused
      await this.redis.del(redisKey);
    } else {
      // Verification disabled: still guard against duplicate registration here,
      // since sendVerificationCode (which normally rejects existing emails) is bypassed.
      const existing = await this.usersService.findByEmail(dto.email);
      if (existing) {
        throw new BadRequestException('Email already registered');
      }
    }

    const user = await this.usersService.create(dto);
    return this.generateTokens(user.userId, user.email, user.role);
  }

  async login(dto: LoginDto): Promise<AuthResponseDto> {
    const user = await this.usersService.findByEmail(dto.email);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    this.logger.log(`User logged in: ${user.userId}`);
    return this.generateTokens(user.userId, user.email, user.role);
  }

  async refresh(refreshToken: string): Promise<AuthResponseDto> {
    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(refreshToken, {
        secret: this.refreshSecret,
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    if (payload.type !== 'refresh') {
      throw new UnauthorizedException('Invalid token type');
    }

    // Verify the user still exists
    const user = await this.usersService.findById(payload.sub);
    return this.generateTokens(user.userId, user.email, user.role);
  }

  private generateTokens(userId: string, email: string, role: string): AuthResponseDto {
    const accessPayload: JwtPayload = {
      sub: userId,
      email,
      role,
      type: 'access',
    };

    const refreshPayload: JwtPayload = {
      sub: userId,
      email,
      role,
      type: 'refresh',
    };

    const accessToken = this.jwtService.sign(accessPayload, {
      expiresIn: this.accessTokenExpiry,
    });

    const refreshToken = this.jwtService.sign(refreshPayload, {
      secret: this.refreshSecret,
      expiresIn: this.refreshTokenExpiry,
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: this.accessTokenExpiry,
      user: { userId, email, role },
    };
  }

  async forgotPassword(email: string): Promise<{ message: string }> {
    const user = await this.usersService.findByEmail(email);

    // Always return success to prevent email enumeration
    if (!user) {
      return { message: 'If that email is registered, a reset link has been sent.' };
    }

    // Generate a random token and hash it for storage
    const rawToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await this.usersRepository.update(user.userId, {
      resetToken: hashedToken,
      resetTokenExpiresAt: expiresAt,
    } as Record<string, unknown>);

    const resetLink = `${this.frontendUrl}/reset-password?token=${rawToken}`;

    try {
      await this.emailService.sendPasswordResetEmail(user.email, resetLink);
    } catch (error) {
      this.logger.error('Failed to send password reset email', error);
    }

    return { message: 'If that email is registered, a reset link has been sent.' };
  }

  async resetPassword(token: string, newPassword: string): Promise<{ message: string }> {
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    const user = await this.usersRepository.findByResetToken(hashedToken);

    if (!user) {
      throw new BadRequestException('Invalid or expired reset token');
    }

    if (!user.resetTokenExpiresAt || user.resetTokenExpiresAt < new Date()) {
      throw new BadRequestException('Invalid or expired reset token');
    }

    const passwordHash = await bcrypt.hash(newPassword, this.bcryptRounds);

    await this.usersRepository.update(user.userId, {
      passwordHash,
      resetToken: null,
      resetTokenExpiresAt: null,
    } as Record<string, unknown>);

    this.logger.log(`Password reset completed for user: ${user.userId}`);
    return { message: 'Password has been reset successfully.' };
  }
}
