import {
  Injectable,
  ConflictException,
  NotFoundException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { ConfigService } from '@nestjs/config';
import { UsersRepository } from '../repositories';
import { CreateUserDto, UpdateUserDto, UserResponseDto } from '../dto';
import { User } from '../interfaces';
import { UserRole } from '@valuetrack/shared-types';
import { ROLE_HIERARCHY } from '@common/constants/permissions';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);
  private readonly bcryptRounds: number;

  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly configService: ConfigService,
  ) {
    this.bcryptRounds = this.configService.get<number>('BCRYPT_ROUNDS', 12);
  }

  async create(dto: CreateUserDto): Promise<UserResponseDto> {
    const existing = await this.usersRepository.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException('Email already registered');
    }

    const passwordHash = await bcrypt.hash(dto.password, this.bcryptRounds);

    const user = await this.usersRepository.create({
      email: dto.email,
      passwordHash,
      ...(dto.role && { role: dto.role as 'consumer' | 'staff' | 'manager' | 'admin' }),
    });

    return this.toResponseDto(user);
  }

  async findById(userId: string): Promise<UserResponseDto> {
    const user = await this.usersRepository.findById(userId);
    if (!user) {
      throw new NotFoundException(`User ${userId} not found`);
    }
    return this.toResponseDto(user);
  }

  async findByEmail(email: string): Promise<User | undefined> {
    return this.usersRepository.findByEmail(email);
  }

  async findAll(page: number = 1, limit: number = 20) {
    const { data, total } = await this.usersRepository.findAll(page, limit);
    return {
      data: data.map((u) => this.toResponseDto(u)),
      total,
      page,
      limit,
    };
  }

  async update(
    userId: string,
    dto: UpdateUserDto,
    requestingUser?: { userId: string; role: string },
  ): Promise<UserResponseDto> {
    const existing = await this.usersRepository.findById(userId);
    if (!existing) {
      throw new NotFoundException(`User ${userId} not found`);
    }

    const updateData: Record<string, unknown> = {};

    if (dto.email && dto.email !== existing.email) {
      const emailTaken = await this.usersRepository.findByEmail(dto.email);
      if (emailTaken) {
        throw new ConflictException('Email already registered');
      }
      updateData.email = dto.email;
    }

    if (dto.password) {
      updateData.passwordHash = await bcrypt.hash(dto.password, this.bcryptRounds);
    }

    if (dto.role && dto.role !== existing.role) {
      // Only admin can change roles
      if (!requestingUser || requestingUser.role !== UserRole.ADMIN) {
        throw new ForbiddenException('Only admin can change user roles');
      }
      // Prevent admin from demoting themselves
      if (requestingUser.userId === userId) {
        throw new ForbiddenException('Cannot change your own role');
      }
      updateData.role = dto.role;
    }

    if (Object.keys(updateData).length === 0) {
      return this.toResponseDto(existing);
    }

    const updated = await this.usersRepository.update(userId, updateData);
    return this.toResponseDto(updated!);
  }

  async delete(userId: string): Promise<void> {
    const deleted = await this.usersRepository.delete(userId);
    if (!deleted) {
      throw new NotFoundException(`User ${userId} not found`);
    }
  }

  async findManagerAndAdminEmails(): Promise<string[]> {
    const users = await this.usersRepository.findByRoles([UserRole.MANAGER, UserRole.ADMIN]);
    return users.map((u) => u.email);
  }

  async findManagerAndAdminUserIds(): Promise<string[]> {
    const users = await this.usersRepository.findByRoles([UserRole.MANAGER, UserRole.ADMIN]);
    return users.map((u) => u.userId);
  }

  async findManagerEmails(): Promise<string[]> {
    const users = await this.usersRepository.findByRoles([UserRole.MANAGER]);
    return users.map((u) => u.email);
  }

  async findManagerUserIds(): Promise<string[]> {
    const users = await this.usersRepository.findByRoles([UserRole.MANAGER]);
    return users.map((u) => u.userId);
  }

  private toResponseDto(user: User): UserResponseDto {
    return {
      userId: user.userId,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
