import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { AuditInterceptor } from '@common/interceptors/audit.interceptor';
import { AuditService } from '@modules/audit/services';
import { DiscoveredProductsController } from './discovered-products.controller';
import { DiscoveredProductsRepository } from '../repositories';
import { DiscoveredProductConversionService } from '../services';
import { DiscoveredProductStatus } from '@valuetrack/shared-types';
import { DiscoveredProductQueryDto, UpdateDiscoveredProductStatusDto } from '../dto';

const mockDiscoveredProduct = {
  discoveredProductId: 'dp-1',
  supermarketId: 'sm-1',
  retailerSku: 'SKU-001',
  name: 'Test Product',
  brand: 'TestBrand',
  price: '5.90',
  sourceUrl: 'https://example.com/product/1',
  categoryHint: 'Beverages',
  imageUrl: 'https://example.com/img.jpg',
  barcode: null,
  matchCandidateProductId: null,
  rawData: null,
  status: 'pending',
  discoveredAt: new Date('2024-01-01'),
  reviewedAt: null,
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
  matchCandidateName: null,
  matchCandidateBrand: null,
};

describe('DiscoveredProductsController', () => {
  let controller: DiscoveredProductsController;
  let repository: jest.Mocked<DiscoveredProductsRepository>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [DiscoveredProductsController],
      providers: [
        {
          provide: AuditInterceptor,
          useValue: {
            intercept: jest.fn(),
          },
        },
        {
          provide: AuditService,
          useValue: {
            log: jest.fn(),
            findAll: jest.fn(),
            findById: jest.fn(),
          },
        },
        {
          provide: DiscoveredProductsRepository,
          useValue: {
            findByStatus: jest.fn(),
            findPaginated: jest.fn(),
            findById: jest.fn(),
            updateStatus: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
          },
        },
        {
          provide: DiscoveredProductConversionService,
          useValue: {
            convert: jest.fn(),
            link: jest.fn(),
            bulkConvert: jest.fn(),
            bulkLink: jest.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<DiscoveredProductsController>(DiscoveredProductsController);
    repository = module.get(DiscoveredProductsRepository);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('findAll', () => {
    it('should return paginated discovered products with defaults', async () => {
      repository.findPaginated.mockResolvedValue({
        data: [mockDiscoveredProduct],
        total: 1,
      });

      const result = await controller.findAll({});

      expect(repository.findPaginated).toHaveBeenCalledWith(1, 20);
      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
    });

    it('should pass custom query params', async () => {
      repository.findByStatus.mockResolvedValue({ data: [], total: 0 });

      await controller.findAll({
        status: DiscoveredProductStatus.APPROVED,
        page: 2,
        limit: 10,
      });

      expect(repository.findByStatus).toHaveBeenCalledWith(DiscoveredProductStatus.APPROVED, 2, 10);
    });

    it('should normalize uppercase and alias status values from the API payload', () => {
      const dto = plainToInstance(DiscoveredProductQueryDto, { status: 'CONVERTED' });
      expect(validateSync(dto)).toHaveLength(0);
      expect(dto.status).toBe(DiscoveredProductStatus.APPROVED);
    });
  });

  describe('findById', () => {
    it('should return a discovered product', async () => {
      repository.findById.mockResolvedValue(mockDiscoveredProduct);

      const result = await controller.findById('dp-1');

      expect(result.discoveredProductId).toBe('dp-1');
      expect(result.name).toBe('Test Product');
    });

    it('should throw NotFoundException if not found', async () => {
      repository.findById.mockResolvedValue(undefined as never);

      await expect(controller.findById('nonexistent')).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateStatus', () => {
    it('should update status and return updated product', async () => {
      const updated = {
        ...mockDiscoveredProduct,
        status: 'approved',
        reviewedAt: new Date('2024-01-02'),
      };
      repository.findById.mockResolvedValue(mockDiscoveredProduct);
      repository.updateStatus.mockResolvedValue(updated);

      const result = await controller.updateStatus('dp-1', {
        status: DiscoveredProductStatus.APPROVED,
      });

      expect(repository.updateStatus).toHaveBeenCalledWith(
        'dp-1',
        DiscoveredProductStatus.APPROVED,
      );
      expect(result.status).toBe('approved');
    });

    it('should normalize uppercase dismiss status values from the API payload', () => {
      const dto = plainToInstance(UpdateDiscoveredProductStatusDto, {
        status: 'DISMISSED',
      });
      expect(validateSync(dto)).toHaveLength(0);
      expect(dto.status).toBe(DiscoveredProductStatus.DISMISSED);
    });

    it('should throw NotFoundException if product does not exist', async () => {
      repository.findById.mockResolvedValue(undefined as never);
      repository.updateStatus.mockResolvedValue(undefined as never);

      await expect(
        controller.updateStatus('nonexistent', {
          status: DiscoveredProductStatus.DISMISSED,
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
