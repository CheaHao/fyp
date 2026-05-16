import {
  IsOptional,
  IsNumber,
  Min,
  Max,
  IsArray,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';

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

  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MaxLength(500)
  @IsOptional()
  address?: string | null;

  @ValidateIf((_, value) => value !== null)
  @IsNumber()
  @Min(-90)
  @Max(90)
  @IsOptional()
  lat?: number | null;

  @ValidateIf((_, value) => value !== null)
  @IsNumber()
  @Min(-180)
  @Max(180)
  @IsOptional()
  lng?: number | null;
}
