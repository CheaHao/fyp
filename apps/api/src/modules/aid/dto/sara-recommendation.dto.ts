import {
  IsNotEmpty,
  IsString,
  IsNumber,
  IsArray,
  IsEnum,
  IsIn,
  IsOptional,
  Min,
  Validate,
  ValidatorConstraint,
  ValidatorConstraintInterface,
  ValidationArguments,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { CookingStyle, DietaryTag, RecommendationPriority } from '@valuetrack/shared-types';

@ValidatorConstraint({ name: 'isUuidOrAll', async: false })
class IsUuidOrAll implements ValidatorConstraintInterface {
  validate(value: unknown) {
    if (typeof value !== 'string') return false;
    if (value === 'all') return true;
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
  }
  defaultMessage(args: ValidationArguments) {
    return 'supermarketId must be a valid UUID or "all"';
  }
}

export class SaraBasketRecommendationDto {
  @IsNotEmpty()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  budget!: number;

  @IsOptional()
  @IsEnum(CookingStyle)
  cookingStyle?: CookingStyle;

  @IsNotEmpty()
  @IsString()
  @Validate(IsUuidOrAll)
  supermarketId!: string;

  @IsArray()
  @IsEnum(DietaryTag, { each: true })
  @Transform(({ value }) => (typeof value === 'string' ? [value] : (value ?? [])))
  dietaryTags!: DietaryTag[];

  @IsNotEmpty()
  @IsEnum(RecommendationPriority)
  priority!: RecommendationPriority;

  @IsArray()
  @IsString({ each: true })
  @Transform(({ value }) => value ?? [])
  @IsOptional()
  categoryIds?: string[];
}
