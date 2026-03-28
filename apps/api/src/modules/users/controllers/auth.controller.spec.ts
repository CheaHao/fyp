import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from '../controllers/auth.controller';
import { AuthService } from '../services/auth.service';
import { UsersService } from '../services/users.service';

describe('AuthController', () => {
  let controller: AuthController;
  let authService: jest.Mocked<AuthService>;
  let usersService: jest.Mocked<UsersService>;

  const mockAuthResponse = {
    accessToken: 'mock-access-token',
    refreshToken: 'mock-refresh-token',
    expiresIn: 900,
    user: {
      userId: '550e8400-e29b-41d4-a716-446655440000',
      email: 'test@example.com',
      role: 'consumer',
    },
  };

  const mockUserProfile = {
    userId: '550e8400-e29b-41d4-a716-446655440000',
    email: 'test@example.com',
    role: 'consumer',
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: {
            register: jest.fn(),
            login: jest.fn(),
            refresh: jest.fn(),
          },
        },
        {
          provide: UsersService,
          useValue: {
            findById: jest.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
    authService = module.get(AuthService) as jest.Mocked<AuthService>;
    usersService = module.get(UsersService) as jest.Mocked<UsersService>;
  });

  describe('register', () => {
    it('should register a user and return tokens', async () => {
      authService.register.mockResolvedValue(mockAuthResponse as any);

      const result = await controller.register({
        email: 'test@example.com',
        password: 'password123',
        verificationCode: '123456',
      });

      expect(result.accessToken).toBe('mock-access-token');
      expect(result.user.email).toBe('test@example.com');
    });
  });

  describe('login', () => {
    it('should login and return tokens', async () => {
      authService.login.mockResolvedValue(mockAuthResponse as any);

      const result = await controller.login({
        email: 'test@example.com',
        password: 'password123',
      });

      expect(result.accessToken).toBe('mock-access-token');
    });
  });

  describe('refresh', () => {
    it('should refresh tokens', async () => {
      authService.refresh.mockResolvedValue(mockAuthResponse as any);

      const result = await controller.refresh({ refreshToken: 'old-refresh-token' });
      expect(result.accessToken).toBe('mock-access-token');
      expect(authService.refresh).toHaveBeenCalledWith('old-refresh-token');
    });
  });

  describe('getProfile', () => {
    it('should return the current user profile', async () => {
      usersService.findById.mockResolvedValue(mockUserProfile as any);

      const req = { user: { userId: mockUserProfile.userId } };
      const result = await controller.getProfile(req);
      expect(result.email).toBe('test@example.com');
    });
  });
});
