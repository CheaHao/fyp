import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
  Matches,
  IsIn,
} from 'class-validator';
import { UserRole } from '@valuetrack/shared-types';

export class CreateUserDto {
  @IsEmail({}, { message: 'Please provide a valid email address' })
  @IsNotEmpty({ message: 'Email is required' })
  email!: string;

  @IsString()
  @IsNotEmpty({ message: 'Password is required' })
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, {
    message:
      'Password must contain at least one lowercase letter, one uppercase letter and one number',
  })
  password!: string;

  @IsOptional()
  @IsIn([UserRole.CONSUMER, UserRole.STAFF, UserRole.MANAGER, UserRole.ADMIN], {
    message: 'Role must be one of: consumer, staff, manager, admin',
  })
  role?: string;
}

export class UpdateUserDto {
  @IsEmail({}, { message: 'Please provide a valid email address' })
  @IsOptional()
  email?: string;

  @IsString()
  @IsOptional()
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, {
    message:
      'Password must contain at least one lowercase letter, one uppercase letter and one number',
  })
  password?: string;

  @IsOptional()
  @IsIn([UserRole.CONSUMER, UserRole.STAFF, UserRole.MANAGER, UserRole.ADMIN], {
    message: 'Role must be one of: consumer, staff, manager, admin',
  })
  role?: string;
}

export class UserResponseDto {
  userId!: string;
  email!: string;
  role!: string;
  createdAt!: Date;
  updatedAt!: Date;
}
