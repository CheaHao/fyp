import { Test, TestingModule } from '@nestjs/testing';
import { OpendosmItemsRepository } from './opendosm-items.repository';
import { DRIZZLE } from '@database/database.providers';

describe('OpendosmItemsRepository', () => {
  let repository: OpendosmItemsRepository;
  let mockDb: {
    insert: jest.Mock;
    select: jest.Mock;
  };

  const mockItem = {
    opendosmItemId: '550e8400-e29b-41d4-a716-446655440020',
    itemCode: '1',
    item: 'Beras Tempatan',
    unit: 'kg',
    itemGroup: 'Beras',
    itemCategory: 'Makanan',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    // Chain mocks for Drizzle query builder
    const returningMock = jest.fn().mockResolvedValue([{ itemCode: '1' }, { itemCode: '2' }]);
    const onConflictDoUpdateMock = jest.fn().mockReturnValue({ returning: returningMock });
    const valuesMock = jest.fn().mockReturnValue({ onConflictDoUpdate: onConflictDoUpdateMock });
    const insertMock = jest.fn().mockReturnValue({ values: valuesMock });

    const limitMock = jest.fn().mockResolvedValue([mockItem]);
    const whereMock = jest.fn().mockReturnValue({ limit: limitMock });
    const fromMock = jest.fn().mockReturnValue({ where: whereMock });
    const selectMock = jest.fn().mockReturnValue({ from: fromMock });

    mockDb = {
      insert: insertMock,
      select: selectMock,
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [OpendosmItemsRepository, { provide: DRIZZLE, useValue: mockDb }],
    }).compile();

    repository = module.get<OpendosmItemsRepository>(OpendosmItemsRepository);
  });

  it('should be defined', () => {
    expect(repository).toBeDefined();
  });

  // ─── upsertBatch ─────────────────────────────────────────────────────────

  describe('upsertBatch', () => {
    it('should upsert items and return count', async () => {
      const items = [
        {
          itemCode: '1',
          item: 'Beras Tempatan',
          unit: 'kg',
          itemGroup: 'Beras',
          itemCategory: 'Makanan',
        },
        {
          itemCode: '2',
          item: 'Gula Pasir',
          unit: 'kg',
          itemGroup: 'Gula',
          itemCategory: 'Makanan',
        },
      ];

      const result = await repository.upsertBatch(items);

      expect(result).toBe(2);
      expect(mockDb.insert).toHaveBeenCalled();
    });

    it('should return 0 for empty array', async () => {
      const result = await repository.upsertBatch([]);

      expect(result).toBe(0);
      expect(mockDb.insert).not.toHaveBeenCalled();
    });
  });

  // ─── findByItemCode ───────────────────────────────────────────────────────

  describe('findByItemCode', () => {
    it('should return an item by item code', async () => {
      const result = await repository.findByItemCode('1');

      expect(result).toEqual(mockItem);
      expect(mockDb.select).toHaveBeenCalled();
    });

    it('should return undefined when not found', async () => {
      // Override limit to return empty array
      const limitMock = jest.fn().mockResolvedValue([]);
      const whereMock = jest.fn().mockReturnValue({ limit: limitMock });
      const fromMock = jest.fn().mockReturnValue({ where: whereMock });
      mockDb.select.mockReturnValue({ from: fromMock });

      const result = await repository.findByItemCode('999');

      expect(result).toBeUndefined();
    });
  });

  // ─── findAll ──────────────────────────────────────────────────────────────

  describe('findAll', () => {
    it('should return all items', async () => {
      // Override from to resolve directly (no where/limit chain)
      const fromMock = jest.fn().mockResolvedValue([mockItem]);
      mockDb.select.mockReturnValue({ from: fromMock });

      const result = await repository.findAll();

      expect(result).toEqual([mockItem]);
      expect(mockDb.select).toHaveBeenCalled();
    });
  });
});
