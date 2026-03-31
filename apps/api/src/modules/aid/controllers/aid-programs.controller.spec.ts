import { Test, TestingModule } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { AidProgramsController } from './aid-programs.controller';
import { AidProgramsService } from '../services/aid-programs.service';

describe('AidProgramsController', () => {
  let controller: AidProgramsController;
  let service: jest.Mocked<AidProgramsService>;

  const programId = '550e8400-e29b-41d4-a716-446655440001';

  const mockProgramResponse = {
    aidProgramId: programId,
    name: 'eBelia',
    description: 'Youth e-wallet credit program',
    createdAt: new Date('2026-01-01T00:00:00Z'),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AidProgramsController],
      providers: [
        {
          provide: AidProgramsService,
          useValue: {
            create: jest.fn(),
            findAll: jest.fn(),
            findById: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
          },
        },
        Reflector,
      ],
    }).compile();

    controller = module.get<AidProgramsController>(AidProgramsController);
    service = module.get(AidProgramsService) as jest.Mocked<AidProgramsService>;
  });

  describe('create', () => {
    it('should create an aid program', async () => {
      service.create.mockResolvedValue(mockProgramResponse);

      const result = await controller.create({
        name: 'eBelia',
        description: 'Youth e-wallet credit program',
      });

      expect(result).toEqual(mockProgramResponse);
      expect(service.create).toHaveBeenCalledWith({
        name: 'eBelia',
        description: 'Youth e-wallet credit program',
      });
    });
  });

  describe('findAll', () => {
    it('should return paginated programs', async () => {
      const response = { data: [mockProgramResponse], total: 1, page: 1, limit: 20 };
      service.findAll.mockResolvedValue(response);

      const result = await controller.findAll('1', '20');

      expect(result).toEqual(response);
      expect(service.findAll).toHaveBeenCalledWith({ page: 1, limit: 20 });
    });

    it('should default pagination params', async () => {
      service.findAll.mockResolvedValue({ data: [], total: 0, page: 1, limit: 20 });

      await controller.findAll();

      expect(service.findAll).toHaveBeenCalledWith({ page: 1, limit: 20 });
    });
  });

  describe('findOne', () => {
    it('should return a program by ID', async () => {
      service.findById.mockResolvedValue(mockProgramResponse);

      const result = await controller.findOne(programId);

      expect(result).toEqual(mockProgramResponse);
    });
  });

  describe('update', () => {
    it('should update a program', async () => {
      const updated = { ...mockProgramResponse, name: 'eKasih' };
      service.update.mockResolvedValue(updated);

      const result = await controller.update(programId, { name: 'eKasih' }, {} as any);

      expect(result.name).toBe('eKasih');
    });
  });

  describe('remove', () => {
    it('should delete a program', async () => {
      service.delete.mockResolvedValue(undefined);

      await expect(controller.remove(programId, {} as any)).resolves.toBeUndefined();
      expect(service.delete).toHaveBeenCalledWith(programId);
    });
  });
});
