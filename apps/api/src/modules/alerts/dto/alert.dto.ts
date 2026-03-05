import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  IsBoolean,
  IsEnum,
  IsNumber,
  IsInt,
  Min,
  Max,
} from 'class-validator';
import { AlertDirection, AlertEventStatus } from '@valuetrack/shared-types';

// ─── Alert Rule DTOs ────────────────────────────────────────────────────────

export class CreateAlertRuleDto {
  @IsUUID()
  @IsNotEmpty()
  productId!: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @IsNotEmpty()
  @Min(0)
  targetPrice!: number;

  @IsEnum(AlertDirection)
  @IsNotEmpty()
  direction!: AlertDirection;

  @IsInt()
  @IsOptional()
  @Min(1)
  @Max(43200) // 30 days in minutes
  cooldownMinutes?: number;
}

export class UpdateAlertRuleDto {
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsOptional()
  @Min(0)
  targetPrice?: number;

  @IsEnum(AlertDirection)
  @IsOptional()
  direction?: AlertDirection;

  @IsInt()
  @IsOptional()
  @Min(1)
  @Max(43200)
  cooldownMinutes?: number;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}

export class AlertRuleResponseDto {
  alertRuleId!: string;
  userId!: string;
  productId!: string;
  targetPrice!: number;
  direction!: string;
  cooldownMinutes!: number;
  isActive!: boolean;
  createdAt!: Date;
  updatedAt!: Date;
}

// ─── Alert Event DTOs ───────────────────────────────────────────────────────

export class AlertEventResponseDto {
  alertEventId!: string;
  alertRuleId!: string;
  observedPrice!: number;
  triggeredAt!: Date;
  status!: string;
  errorCode!: string | null;
  payloadRef!: string | null;
}

// ─── Query DTOs ─────────────────────────────────────────────────────────────

export class AlertEventsQueryDto {
  @IsOptional()
  @IsString()
  page?: string;

  @IsOptional()
  @IsString()
  limit?: string;
}
