import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { AidProgramsRepository } from '../repositories';
import {
  CreateAidProgramDto,
  UpdateAidProgramDto,
  AidProgramResponseDto,
} from '../dto';
import { AidProgram } from '../interfaces';

@Injectable()
export class AidProgramsService {
  private readonly logger = new Logger(AidProgramsService.name);

  constructor(private readonly programsRepo: AidProgramsRepository) {}

  async create(dto: CreateAidProgramDto): Promise<AidProgramResponseDto> {
    const program = await this.programsRepo.create({
      name: dto.name,
      description: dto.description ?? null,
    });

    this.logger.log(`Aid program created: ${program.aidProgramId}`);
    return this.toResponseDto(program);
  }

  async findAll(options?: { page?: number; limit?: number }) {
    const { data, total } = await this.programsRepo.findAll(options);

    return {
      data: data.map((p) => this.toResponseDto(p)),
      total,
      page: options?.page ?? 1,
      limit: options?.limit ?? 20,
    };
  }

  async findById(id: string): Promise<AidProgramResponseDto> {
    const program = await this.getOrThrow(id);
    return this.toResponseDto(program);
  }

  async update(id: string, dto: UpdateAidProgramDto): Promise<AidProgramResponseDto> {
    await this.getOrThrow(id);

    const updateData: Record<string, unknown> = {};
    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.description !== undefined) updateData.description = dto.description;

    const updated = await this.programsRepo.update(id, updateData);
    return this.toResponseDto(updated!);
  }

  async delete(id: string): Promise<void> {
    await this.getOrThrow(id);

    const deleted = await this.programsRepo.delete(id);
    if (!deleted) {
      throw new NotFoundException(`Aid program ${id} not found`);
    }

    this.logger.log(`Aid program deleted: ${id}`);
  }

  async getOrThrow(id: string): Promise<AidProgram> {
    const program = await this.programsRepo.findById(id);
    if (!program) {
      throw new NotFoundException(`Aid program ${id} not found`);
    }
    return program;
  }

  private toResponseDto(program: AidProgram): AidProgramResponseDto {
    return {
      aidProgramId: program.aidProgramId,
      name: program.name,
      description: program.description,
      createdAt: program.createdAt,
    };
  }
}
