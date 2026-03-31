import { Test, TestingModule } from '@nestjs/testing';
import { UsersController } from '../controllers/users.controller';
import { UsersService } from '../services/users.service';
import { Reflector } from '@nestjs/core';

describe('UsersController', () => {
  let controller: UsersController;
  let service: jest.Mocked<UsersService>;

  const mockUserResponse = {
    userId: '550e8400-e29b-41d4-a716-446655440000',
    email: 'test@example.com',
    role: 'consumer',
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [
        {
          provide: UsersService,
          useValue: {
            findAll: jest.fn(),
            findById: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
          },
        },
        Reflector,
      ],
    }).compile();

    controller = module.get<UsersController>(UsersController);
    service = module.get(UsersService) as jest.Mocked<UsersService>;
  });

  describe('findAll', () => {
    it('should return paginated users', async () => {
      const paginatedResult = {
        data: [mockUserResponse],
        total: 1,
        page: 1,
        limit: 20,
      };
      service.findAll.mockResolvedValue(paginatedResult as any);

      const result = await controller.findAll('1', '20');
      expect(result).toEqual(paginatedResult);
      expect(service.findAll).toHaveBeenCalledWith(1, 20);
    });

    it('should use default pagination when no params provided', async () => {
      service.findAll.mockResolvedValue({ data: [], total: 0, page: 1, limit: 20 } as any);

      await controller.findAll();
      expect(service.findAll).toHaveBeenCalledWith(1, 20);
    });
  });

  describe('findOne', () => {
    it('should return a single user', async () => {
      service.findById.mockResolvedValue(mockUserResponse as any);

      const result = await controller.findOne(mockUserResponse.userId);
      expect(result).toEqual(mockUserResponse);
    });
  });

  describe('update', () => {
    it('should update and return user', async () => {
      const updatedUser = { ...mockUserResponse, email: 'new@example.com' };
      service.update.mockResolvedValue(updatedUser as any);

      const result = await controller.update(
        mockUserResponse.userId,
        {
          email: 'new@example.com',
        },
        { userId: 'admin-id', role: 'admin' },
        {} as any,
      );
      expect(result.email).toBe('new@example.com');
    });
  });

  describe('remove', () => {
    it('should delete user', async () => {
      service.delete.mockResolvedValue(undefined);

      await expect(controller.remove(mockUserResponse.userId, {} as any)).resolves.toBeUndefined();
      expect(service.delete).toHaveBeenCalledWith(mockUserResponse.userId);
    });
  });
});
