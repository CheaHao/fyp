import { IsNotEmpty, IsString, IsOptional, IsIn } from 'class-validator';

export class CreateApprovalRequestDto {
  @IsString()
  @IsNotEmpty()
  requestType!: string;

  @IsString()
  @IsNotEmpty()
  entityType!: string;

  @IsOptional()
  @IsString()
  entityId?: string;

  @IsOptional()
  payload?: unknown;
}

export class ReviewApprovalRequestDto {
  @IsIn(['approved', 'rejected'], { message: 'Status must be approved or rejected' })
  @IsNotEmpty()
  status!: 'approved' | 'rejected';

  @IsOptional()
  @IsString()
  reviewNote?: string;
}
