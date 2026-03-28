import { IsOptional, IsNumber, Min, Max, IsArray, IsString } from 'class-validator';

export class UpdatePreferencesDto {
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsOptional()
  @Min(1)
  @Max(100)
  searchRadiusKm?: number;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  dietaryPreferences?: string[];
}
