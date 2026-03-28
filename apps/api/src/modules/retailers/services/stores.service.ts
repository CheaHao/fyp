import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { StoresRepository } from '../repositories';
import { SupermarketsRepository } from '../repositories';
import { CreateStoreDto, UpdateStoreDto, StoreResponseDto } from '../dto';
import { Store } from '../interfaces';
import { calculateDistanceKm } from '@common/utils/distance';

export interface NearbyStore {
  store: Store;
  supermarketId: string;
  distanceKm: number;
}

@Injectable()
export class StoresService {
  private readonly logger = new Logger(StoresService.name);

  constructor(
    private readonly storesRepository: StoresRepository,
    private readonly supermarketsRepository: SupermarketsRepository,
  ) {}

  async create(dto: CreateStoreDto): Promise<StoreResponseDto> {
    const supermarket = await this.supermarketsRepository.findById(dto.supermarketId);
    if (!supermarket) {
      throw new NotFoundException(`Supermarket ${dto.supermarketId} not found`);
    }

    const store = await this.storesRepository.create({
      supermarketId: dto.supermarketId,
      name: dto.name,
      address: dto.address ?? null,
      lat: dto.lat ?? null,
      lon: dto.lon ?? null,
      openingHours: dto.openingHours ?? null,
    });

    return this.toResponseDto(store);
  }

  async findById(storeId: string): Promise<StoreResponseDto> {
    const store = await this.storesRepository.findById(storeId);
    if (!store) {
      throw new NotFoundException(`Store ${storeId} not found`);
    }
    return this.toResponseDto(store);
  }

  async findAll(page: number = 1, limit: number = 20) {
    const { data, total } = await this.storesRepository.findAll(page, limit);
    return {
      data: data.map((s) => this.toResponseDto(s)),
      total,
      page,
      limit,
    };
  }

  async findBySupermarketId(supermarketId: string, page: number = 1, limit: number = 20) {
    const supermarket = await this.supermarketsRepository.findById(supermarketId);
    if (!supermarket) {
      throw new NotFoundException(`Supermarket ${supermarketId} not found`);
    }

    const { data, total } = await this.storesRepository.findBySupermarketId(
      supermarketId,
      page,
      limit,
    );
    return {
      data: data.map((s) => this.toResponseDto(s)),
      total,
      page,
      limit,
    };
  }

  async update(storeId: string, dto: UpdateStoreDto): Promise<StoreResponseDto> {
    const existing = await this.storesRepository.findById(storeId);
    if (!existing) {
      throw new NotFoundException(`Store ${storeId} not found`);
    }

    const updateData: Record<string, unknown> = {};

    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.address !== undefined) updateData.address = dto.address;
    if (dto.lat !== undefined) updateData.lat = dto.lat;
    if (dto.lon !== undefined) updateData.lon = dto.lon;
    if (dto.openingHours !== undefined) updateData.openingHours = dto.openingHours;
    if (dto.isActive !== undefined) updateData.isActive = dto.isActive;

    if (Object.keys(updateData).length === 0) {
      return this.toResponseDto(existing);
    }

    const updated = await this.storesRepository.update(storeId, updateData);
    return this.toResponseDto(updated!);
  }

  async delete(storeId: string): Promise<void> {
    const deleted = await this.storesRepository.delete(storeId);
    if (!deleted) {
      throw new NotFoundException(`Store ${storeId} not found`);
    }
  }

  async findNearby(lat: number, lon: number, radiusKm: number): Promise<NearbyStore[]> {
    const allStores = await this.storesRepository.findAllWithCoordinates();
    const nearby: NearbyStore[] = [];

    for (const store of allStores) {
      if (store.lat == null || store.lon == null) continue;
      const distanceKm = calculateDistanceKm({ lat, lon }, { lat: store.lat, lon: store.lon });
      if (distanceKm <= radiusKm) {
        nearby.push({ store, supermarketId: store.supermarketId, distanceKm });
      }
    }

    return nearby.sort((a, b) => a.distanceKm - b.distanceKm);
  }

  private toResponseDto(store: Store): StoreResponseDto {
    return {
      storeId: store.storeId,
      supermarketId: store.supermarketId,
      name: store.name,
      address: store.address,
      lat: store.lat,
      lon: store.lon,
      openingHours: store.openingHours,
      isActive: store.isActive,
      createdAt: store.createdAt,
      updatedAt: store.updatedAt,
    };
  }
}
