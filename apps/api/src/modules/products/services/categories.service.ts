import { Injectable, ConflictException, NotFoundException, Logger } from '@nestjs/common';
import { CategoriesRepository } from '../repositories';
import { CreateCategoryDto, UpdateCategoryDto, CategoryResponseDto } from '../dto';
import { Category } from '../interfaces';

@Injectable()
export class CategoriesService {
  private readonly logger = new Logger(CategoriesService.name);

  constructor(private readonly categoriesRepository: CategoriesRepository) {}

  async create(dto: CreateCategoryDto): Promise<CategoryResponseDto> {
    const existing = await this.categoriesRepository.findByName(dto.categoryName);
    if (existing) {
      throw new ConflictException(`Category "${dto.categoryName}" already exists`);
    }

    const category = await this.categoriesRepository.create({
      categoryName: dto.categoryName,
      parentName: dto.parentName ?? null,
    });

    return this.toResponseDto(category);
  }

  async findById(categoryId: string): Promise<CategoryResponseDto> {
    const category = await this.categoriesRepository.findById(categoryId);
    if (!category) {
      throw new NotFoundException(`Category ${categoryId} not found`);
    }
    return this.toResponseDto(category);
  }

  async findAll(page: number = 1, limit: number = 50) {
    const { data, total } = await this.categoriesRepository.findAll(page, limit);
    return {
      data: data.map((c) => this.toResponseDto(c)),
      total,
      page,
      limit,
    };
  }

  async update(categoryId: string, dto: UpdateCategoryDto): Promise<CategoryResponseDto> {
    const existing = await this.categoriesRepository.findById(categoryId);
    if (!existing) {
      throw new NotFoundException(`Category ${categoryId} not found`);
    }

    const updateData: Record<string, unknown> = {};

    if (dto.categoryName !== undefined && dto.categoryName !== existing.categoryName) {
      const nameConflict = await this.categoriesRepository.findByName(dto.categoryName);
      if (nameConflict) {
        throw new ConflictException(`Category "${dto.categoryName}" already exists`);
      }
      updateData.categoryName = dto.categoryName;
    }

    if (dto.parentName !== undefined) {
      updateData.parentName = dto.parentName;
    }

    if (Object.keys(updateData).length === 0) {
      return this.toResponseDto(existing);
    }

    const updated = await this.categoriesRepository.update(categoryId, updateData);
    return this.toResponseDto(updated!);
  }

  async delete(categoryId: string): Promise<void> {
    const deleted = await this.categoriesRepository.delete(categoryId);
    if (!deleted) {
      throw new NotFoundException(`Category ${categoryId} not found`);
    }
  }

  private toResponseDto(category: Category): CategoryResponseDto {
    return {
      categoryId: category.categoryId,
      categoryName: category.categoryName,
      parentName: category.parentName,
    };
  }
}
