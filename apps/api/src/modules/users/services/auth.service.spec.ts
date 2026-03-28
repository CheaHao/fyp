import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { AuthService } from '../services/auth.service';
import { UsersService } from '../services/users.service';
import { UsersRepository } from '../repositories/users.repository';
import { EmailService } from '@common/services/email.service';
import { REDIS } from '@database/database.providers';

jest.mock('bcrypt');

describe('AuthService', () => {
  let authService: AuthService;
  let usersService: jest.Mocked<UsersService>;
  let jwtService: jest.Mocked<JwtService>;
  let redis: { get: jest.Mock; set: jest.Mock; del: jest.Mock };

  const mockUser = {
    userId: '550e8400-e29b-41d4-a716-446655440000',
    email: 'test@example.com',
    passwordHash: '$2b$12$hashedpassword',
    role: 'consumer' as const,
    resetToken: null,
    resetTokenExpiresAt: null,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
  };

  const mockUserResponse = {
    userId: mockUser.userId,
    email: mockUser.email,
    role: mockUser.role,
    createdAt: mockUser.createdAt,
    updatedAt: mockUser.updatedAt,
  };

  const mockRedis = {
    get: jest.fn(),
    set: jest.fn(),
    del: jest.fn(),
  };

  beforeEach(async () => {
    mockRedis.get.mockReset();
    mockRedis.set.mockReset();
    mockRedis.del.mockReset();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: UsersService,
          useValue: {
            create: jest.fn(),
            findByEmail: jest.fn(),
            findById: jest.fn(),
          },
        },
        {
          provide: JwtService,
          useValue: {
            sign: jest.fn().mockReturnValue('mock-token'),
            verifyAsync: jest.fn(),
          },
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn().mockImplementation((key: string, defaultVal?: unknown) => {
              const values: Record<string, unknown> = {
                JWT_ACCESS_EXPIRY_SECONDS: 900,
                JWT_REFRESH_EXPIRY_SECONDS: 604800,
              };
              return values[key] ?? defaultVal;
            }),
            getOrThrow: jest.fn().mockReturnValue('test-refresh-secret'),
          },
        },
        {
          provide: EmailService,
          useValue: {
            sendVerificationCodeEmail: jest.fn(),
            sendPasswordResetEmail: jest.fn(),
          },
        },
        {
          provide: UsersRepository,
          useValue: {
            update: jest.fn(),
            findByResetToken: jest.fn(),
          },
        },
        {
          provide: REDIS,
          useValue: mockRedis,
        },
      ],
    }).compile();

    authService = module.get<AuthService>(AuthService);
    usersService = module.get(UsersService) as jest.Mocked<UsersService>;
    jwtService = module.get(JwtService) as jest.Mocked<JwtService>;
    redis = mockRedis;
  });

  describe('register', () => {
    it('should register a new user and return tokens', async () => {
      usersService.create.mockResolvedValue(mockUserResponse as any);
      // Mock Redis returning the hashed verification code
      const crypto = require('crypto');
      const hashedCode = crypto.createHash('sha256').update('123456').digest('hex');
      redis.get.mockResolvedValue(hashedCode);

      const result = await authService.register({
        email: 'test@example.com',
        password: 'password123',
        verificationCode: '123456',
      });

      expect(result.accessToken).toBe('mock-token');
      expect(result.refreshToken).toBe('mock-token');
      expect(result.user.email).toBe('test@example.com');
      expect(usersService.create).toHaveBeenCalled();
    });
  });

  describe('login', () => {
    it('should return tokens on valid credentials', async () => {
      usersService.findByEmail.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      const result = await authService.login({
        email: 'test@example.com',
        password: 'password123',
      });

      expect(result.accessToken).toBe('mock-token');
      expect(result.user.userId).toBe(mockUser.userId);
    });

    it('should throw UnauthorizedException for non-existent user', async () => {
      usersService.findByEmail.mockResolvedValue(undefined);

      await expect(
        authService.login({ email: 'nonexistent@example.com', password: 'password123' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException for wrong password', async () => {
      usersService.findByEmail.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(
        authService.login({ email: 'test@example.com', password: 'wrongpassword' }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('refresh', () => {
    it('should return new tokens on valid refresh token', async () => {
      jwtService.verifyAsync.mockResolvedValue({
        sub: mockUser.userId,
        email: mockUser.email,
        role: mockUser.role,
        type: 'refresh',
      });
      usersService.findById.mockResolvedValue(mockUserResponse as any);

      const result = await authService.refresh('valid-refresh-token');

      expect(result.accessToken).toBe('mock-token');
      expect(result.user.userId).toBe(mockUser.userId);
    });

    it('should throw UnauthorizedException for invalid refresh token', async () => {
      jwtService.verifyAsync.mockRejectedValue(new Error('invalid token'));

      await expect(authService.refresh('invalid-token')).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException for access token used as refresh', async () => {
      jwtService.verifyAsync.mockResolvedValue({
        sub: mockUser.userId,
        email: mockUser.email,
        role: mockUser.role,
        type: 'access',
      });

      await expect(authService.refresh('access-token-as-refresh')).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });
});
