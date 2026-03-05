import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { AidProgramsService } from './aid-programs.service';
import { AidProgramsRepository } from '../repositories/aid-programs.repository';

describe('AidProgramsService', () => {
  let service: AidProgramsService;
  let repo: jest.Mocked<AidProgramsRepository>;

  const programId = '550e8400-e29b-41d4-a716-446655440001';

  const mockProgram = {
    aidProgramId: programId,
    name: 'eBelia',
    description: 'Youth e-wallet credit program',
    createdAt: new Date('2026-01-01T00:00:00Z'),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AidProgramsService,
        {
          provide: AidProgramsRepository,
          useValue: {
            create: jest.fn(),
            findById: jest.fn(),
            findAll: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<AidProgramsService>(AidProgramsService);
    repo = module.get(AidProgramsRepository) as jest.Mocked<AidProgramsRepository>;
  });

  describe('create', () => {
    it('should create an aid program', async () => {
      repo.create.mockResolvedValue(mockProgram);

      const result = await service.create({
        name: 'eBelia',
        description: 'Youth e-wallet credit program',
      });

      expect(result).toEqual({
        aidProgramId: programId,
        name: 'eBelia',
        description: 'Youth e-wallet credit program',
        createdAt: mockProgram.createdAt,
      });
      expect(repo.create).toHaveBeenCalledWith({
        name: 'eBelia',
        description: 'Youth e-wallet credit program',
      });
    });

    it('should default description to null', async () => {
      repo.create.mockResolvedValue({ ...mockProgram, description: null });

      await service.create({ name: 'eBelia' });

      expect(repo.create).toHaveBeenCalledWith({
        name: 'eBelia',
        description: null,
      });
    });
  });

  describe('findAll', () => {
    it('should return paginated list', async () => {
      repo.findAll.mockResolvedValue({ data: [mockProgram], total: 1 });

      const result = await service.findAll({ page: 1, limit: 20 });

      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
    });

    it('should default pagination', async () => {
      repo.findAll.mockResolvedValue({ data: [], total: 0 });

      const result = await service.findAll();

      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
    });
  });

  describe('findById', () => {
    it('should return a program by ID', async () => {
      repo.findById.mockResolvedValue(mockProgram);

      const result = await service.findById(programId);

      expect(result.aidProgramId).toBe(programId);
      expect(result.name).toBe('eBelia');
    });

    it('should throw NotFoundException if not found', async () => {
      repo.findById.mockResolvedValue(undefined);

      await expect(service.findById(programId)).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update a program', async () => {
      repo.findById.mockResolvedValue(mockProgram);
      repo.update.mockResolvedValue({ ...mockProgram, name: 'eKasih' });

      const result = await service.update(programId, { name: 'eKasih' });

      expect(result.name).toBe('eKasih');
      expect(repo.update).toHaveBeenCalledWith(programId, { name: 'eKasih' });
    });

    it('should throw NotFoundException if not found', async () => {
      repo.findById.mockResolvedValue(undefined);

      await expect(service.update(programId, { name: 'test' })).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('delete', () => {
    it('should delete a program', async () => {
      repo.findById.mockResolvedValue(mockProgram);
      repo.delete.mockResolvedValue(true);

      await expect(service.delete(programId)).resolves.toBeUndefined();
    });

    it('should throw NotFoundException if program not found', async () => {
      repo.findById.mockResolvedValue(undefined);

      await expect(service.delete(programId)).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException if delete returns false', async () => {
      repo.findById.mockResolvedValue(mockProgram);
      repo.delete.mockResolvedValue(false);

      await expect(service.delete(programId)).rejects.toThrow(NotFoundException);
    });
  });

  describe('getOrThrow', () => {
    it('should return program when found', async () => {
      repo.findById.mockResolvedValue(mockProgram);

      const result = await service.getOrThrow(programId);

      expect(result).toEqual(mockProgram);
    });

    it('should throw NotFoundException when not found', async () => {
      repo.findById.mockResolvedValue(undefined);

      await expect(service.getOrThrow(programId)).rejects.toThrow(NotFoundException);
    });
  });
});
