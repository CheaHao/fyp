import { Injectable, ConflictException, NotFoundException, Logger } from '@nestjs/common';
import { SupermarketsRepository } from '../repositories';
import { CreateSupermarketDto, UpdateSupermarketDto, SupermarketResponseDto } from '../dto';
import { Supermarket } from '../interfaces';

@Injectable()
export class SupermarketsService {
  private readonly logger = new Logger(SupermarketsService.name);

  constructor(private readonly supermarketsRepository: SupermarketsRepository) {}

  async create(dto: CreateSupermarketDto): Promise<SupermarketResponseDto> {
    const existing = await this.supermarketsRepository.findByName(dto.name);
    if (existing) {
      throw new ConflictException(`Supermarket "${dto.name}" already exists`);
    }

    const supermarket = await this.supermarketsRepository.create({
      name: dto.name,
      websiteUrl: dto.websiteUrl ?? null,
    });

    return this.toResponseDto(supermarket);
  }

  async findById(supermarketId: string): Promise<SupermarketResponseDto> {
    const supermarket = await this.supermarketsRepository.findById(supermarketId);
    if (!supermarket) {
      throw new NotFoundException(`Supermarket ${supermarketId} not found`);
    }
    return this.toResponseDto(supermarket);
  }

  async findAll(page: number = 1, limit: number = 20) {
    const { data, total } = await this.supermarketsRepository.findAll(page, limit);
    return {
      data: data.map((s) => this.toResponseDto(s)),
      total,
      page,
      limit,
    };
  }

  async update(supermarketId: string, dto: UpdateSupermarketDto): Promise<SupermarketResponseDto> {
    const existing = await this.supermarketsRepository.findById(supermarketId);
    if (!existing) {
      throw new NotFoundException(`Supermarket ${supermarketId} not found`);
    }

    const updateData: Record<string, unknown> = {};

    if (dto.name !== undefined && dto.name !== existing.name) {
      const nameConflict = await this.supermarketsRepository.findByName(dto.name);
      if (nameConflict) {
        throw new ConflictException(`Supermarket "${dto.name}" already exists`);
      }
      updateData.name = dto.name;
    }

    if (dto.websiteUrl !== undefined) updateData.websiteUrl = dto.websiteUrl;
    if (dto.isActive !== undefined) updateData.isActive = dto.isActive;

    if (Object.keys(updateData).length === 0) {
      return this.toResponseDto(existing);
    }

    const updated = await this.supermarketsRepository.update(supermarketId, updateData);
    return this.toResponseDto(updated!);
  }

  async delete(supermarketId: string): Promise<void> {
    const deleted = await this.supermarketsRepository.delete(supermarketId);
    if (!deleted) {
      throw new NotFoundException(`Supermarket ${supermarketId} not found`);
    }
  }

  private toResponseDto(supermarket: Supermarket): SupermarketResponseDto {
    return {
      supermarketId: supermarket.supermarketId,
      name: supermarket.name,
      websiteUrl: supermarket.websiteUrl,
      isActive: supermarket.isActive,
      createdAt: supermarket.createdAt,
      updatedAt: supermarket.updatedAt,
    };
  }
}
