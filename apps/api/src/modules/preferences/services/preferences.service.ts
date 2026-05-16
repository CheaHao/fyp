import { Injectable } from '@nestjs/common';
import { PreferencesRepository } from '../repositories';
import { UpdatePreferencesDto } from '../dto';
import { UserPreference } from '../interfaces';

@Injectable()
export class PreferencesService {
  constructor(private readonly preferencesRepository: PreferencesRepository) {}

  async getOrCreate(userId: string): Promise<UserPreference> {
    const existing = await this.preferencesRepository.findByUserId(userId);
    if (existing) return existing;
    return this.preferencesRepository.upsert(userId, {});
  }

  async update(userId: string, dto: UpdatePreferencesDto): Promise<UserPreference> {
    const updateData: Record<string, unknown> = {};

    if (dto.searchRadiusKm !== undefined) {
      updateData.searchRadiusKm = String(dto.searchRadiusKm);
    }
    if (dto.dietaryPreferences !== undefined) {
      updateData.dietaryPreferences = dto.dietaryPreferences;
    }
    if (dto.address !== undefined) {
      updateData.address = dto.address;
    }
    if (dto.lat !== undefined) {
      updateData.lat = dto.lat;
    }
    if (dto.lng !== undefined) {
      updateData.lng = dto.lng;
    }

    return this.preferencesRepository.upsert(userId, updateData);
  }
}
