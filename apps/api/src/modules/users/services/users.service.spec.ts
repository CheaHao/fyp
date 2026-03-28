import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { UsersService } from '../services/users.service';
import { UsersRepository } from '../repositories/users.repository';

jest.mock('bcrypt', () => ({
  hash: jest.fn().mockResolvedValue('$2b$12$mockedhashedpassword'),
  compare: jest.fn().mockResolvedValue(true),
}));

describe('UsersService', () => {
  let service: UsersService;
  let repository: jest.Mocked<UsersRepository>;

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

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: UsersRepository,
          useValue: {
            create: jest.fn(),
            findById: jest.fn(),
            findByEmail: jest.fn(),
            findAll: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
          },
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn().mockReturnValue(12),
            getOrThrow: jest.fn().mockReturnValue('test-secret'),
          },
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
    repository = module.get(UsersRepository) as jest.Mocked<UsersRepository>;
  });

  describe('create', () => {
    it('should create a new user successfully', async () => {
      repository.findByEmail.mockResolvedValue(undefined);
      repository.create.mockResolvedValue(mockUser);

      const result = await service.create({ email: 'test@example.com', password: 'password123' });

      expect(result).toEqual({
        userId: mockUser.userId,
        email: mockUser.email,
        role: mockUser.role,
        createdAt: mockUser.createdAt,
        updatedAt: mockUser.updatedAt,
      });
      expect(repository.findByEmail).toHaveBeenCalledWith('test@example.com');
      expect(repository.create).toHaveBeenCalled();
    });

    it('should throw ConflictException if email already exists', async () => {
      repository.findByEmail.mockResolvedValue(mockUser);

      await expect(
        service.create({ email: 'test@example.com', password: 'password123' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('findById', () => {
    it('should return user by ID', async () => {
      repository.findById.mockResolvedValue(mockUser);

      const result = await service.findById(mockUser.userId);
      expect(result.email).toBe(mockUser.email);
    });

    it('should throw NotFoundException if user not found', async () => {
      repository.findById.mockResolvedValue(undefined);

      await expect(service.findById('non-existent-id')).rejects.toThrow(NotFoundException);
    });
  });

  describe('findAll', () => {
    it('should return paginated users', async () => {
      repository.findAll.mockResolvedValue({ data: [mockUser], total: 1 });

      const result = await service.findAll(1, 20);
      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
    });
  });

  describe('update', () => {
    it('should update user email', async () => {
      const updatedUser = { ...mockUser, email: 'new@example.com' };
      repository.findById.mockResolvedValue(mockUser);
      repository.findByEmail.mockResolvedValue(undefined);
      repository.update.mockResolvedValue(updatedUser);

      const result = await service.update(mockUser.userId, { email: 'new@example.com' });
      expect(result.email).toBe('new@example.com');
    });

    it('should throw NotFoundException for non-existent user', async () => {
      repository.findById.mockResolvedValue(undefined);

      await expect(service.update('non-existent', { email: 'x@y.com' })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw ConflictException if new email is taken', async () => {
      const otherUser = { ...mockUser, userId: 'other-id' };
      repository.findById.mockResolvedValue(mockUser);
      repository.findByEmail.mockResolvedValue(otherUser);

      await expect(service.update(mockUser.userId, { email: 'taken@example.com' })).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('delete', () => {
    it('should delete user successfully', async () => {
      repository.delete.mockResolvedValue(true);

      await expect(service.delete(mockUser.userId)).resolves.toBeUndefined();
    });

    it('should throw NotFoundException if user not found', async () => {
      repository.delete.mockResolvedValue(false);

      await expect(service.delete('non-existent')).rejects.toThrow(NotFoundException);
    });
  });
});
