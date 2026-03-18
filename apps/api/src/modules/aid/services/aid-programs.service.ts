/**
 * ┌──────────────────────────────────────────────────────────────────────────┐
 * │  AidProgramsService – CRUD for Government Aid Programs                  │
 * │                                                                        │
 * │  Manages the `aid_programs` table which stores top-level metadata for   │
 * │  government aid schemes (e.g. SARA, BSH, BPR).                         │
 * │                                                                        │
 * │  Each aid program can have many product eligibilities and supermarket   │
 * │  eligibilities linked via the AidEligibilityService.                    │
 * │                                                                        │
 * │  The SARA program (seeded as a1b2c3d4-e5f6-7890-abcd-ef1234567890)     │
 * │  is the primary program used by SaraEligibilitySyncService to check     │
 * │  product eligibility against the MyKasih external API.                  │
 * │                                                                        │
 * │  Pipeline Role:                                                        │
 * │  • Provides getOrThrow() used by SaraEligibilitySyncService to         │
 * │    validate the aid program exists before syncing eligibility data.     │
 * │  • Provides CRUD endpoints for admin management of aid programs.        │
 * └──────────────────────────────────────────────────────────────────────────┘
 */
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { AidProgramsRepository } from '../repositories';
import { CreateAidProgramDto, UpdateAidProgramDto, AidProgramResponseDto } from '../dto';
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

  /**
   * Retrieve an aid program or throw NotFoundException.
   *
   * This is the primary validation method used by both:
   * - AidEligibilityService (manual CRUD) – validates program exists before
   *   creating/updating eligibility records.
   * - SaraEligibilitySyncService – validates the SARA program exists before
   *   batch-syncing eligibility data from the MyKasih API.
   *
   * @param id UUID of the aid program to find
   * @throws NotFoundException if no program with this ID exists
   */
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
