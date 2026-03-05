import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AlertRulesRepository } from '../repositories';
import { ProductsService } from '@modules/products/services';
import { CreateAlertRuleDto, UpdateAlertRuleDto, AlertRuleResponseDto } from '../dto';
import { AlertRule } from '../interfaces';

@Injectable()
export class AlertRulesService {
  private readonly logger = new Logger(AlertRulesService.name);
  private readonly maxRulesPerUser: number;

  constructor(
    private readonly rulesRepo: AlertRulesRepository,
    private readonly productsService: ProductsService,
    private readonly configService: ConfigService,
  ) {
    this.maxRulesPerUser = this.configService.get<number>('ALERT_MAX_RULES_PER_USER', 10);
  }

  async create(userId: string, dto: CreateAlertRuleDto): Promise<AlertRuleResponseDto> {
    // Validate product exists (throws NotFoundException if not found)
    await this.productsService.findById(dto.productId);

    // Enforce per-user rule limit
    const activeCount = await this.rulesRepo.countActiveByUserId(userId);
    if (activeCount >= this.maxRulesPerUser) {
      throw new UnprocessableEntityException(
        `Maximum of ${this.maxRulesPerUser} active alert rules per user reached`,
      );
    }

    const rule = await this.rulesRepo.create({
      userId,
      productId: dto.productId,
      targetPrice: String(dto.targetPrice),
      direction: dto.direction,
      cooldownMinutes: dto.cooldownMinutes ?? 1440,
    });

    this.logger.log(`Alert rule created: ${rule.alertRuleId} for user ${userId}`);
    return this.toResponseDto(rule);
  }

  async findByUserId(userId: string, options?: { page?: number; limit?: number }) {
    const { data, total } = await this.rulesRepo.findByUserId(userId, options);

    return {
      data: data.map((r) => this.toResponseDto(r)),
      total,
      page: options?.page ?? 1,
      limit: options?.limit ?? 20,
    };
  }

  async findAll(options?: { page?: number; limit?: number }) {
    const { data, total } = await this.rulesRepo.findAll(options);

    return {
      data: data.map((r) => this.toResponseDto(r)),
      total,
      page: options?.page ?? 1,
      limit: options?.limit ?? 20,
    };
  }

  async findById(id: string, userId: string, isAdmin: boolean): Promise<AlertRuleResponseDto> {
    const rule = await this.validateOwnership(id, userId, isAdmin);
    return this.toResponseDto(rule);
  }

  async update(
    id: string,
    userId: string,
    isAdmin: boolean,
    dto: UpdateAlertRuleDto,
  ): Promise<AlertRuleResponseDto> {
    await this.validateOwnership(id, userId, isAdmin);

    const updateData: Record<string, unknown> = {};
    if (dto.targetPrice !== undefined) updateData.targetPrice = String(dto.targetPrice);
    if (dto.direction !== undefined) updateData.direction = dto.direction;
    if (dto.cooldownMinutes !== undefined) updateData.cooldownMinutes = dto.cooldownMinutes;
    if (dto.isActive !== undefined) updateData.isActive = dto.isActive;

    const updated = await this.rulesRepo.update(id, updateData);
    return this.toResponseDto(updated!);
  }

  async delete(id: string, userId: string, isAdmin: boolean): Promise<void> {
    await this.validateOwnership(id, userId, isAdmin);

    const deleted = await this.rulesRepo.delete(id);
    if (!deleted) {
      throw new NotFoundException(`Alert rule ${id} not found`);
    }

    this.logger.log(`Alert rule deleted: ${id}`);
  }

  /**
   * Validates that the alert rule exists and belongs to the given user.
   * Admin users bypass the ownership check.
   */
  async validateOwnership(id: string, userId: string, isAdmin: boolean): Promise<AlertRule> {
    const rule = await this.rulesRepo.findById(id);
    if (!rule) {
      throw new NotFoundException(`Alert rule ${id} not found`);
    }
    if (!isAdmin && rule.userId !== userId) {
      throw new ForbiddenException('You do not have access to this alert rule');
    }
    return rule;
  }

  private toResponseDto(rule: AlertRule): AlertRuleResponseDto {
    return {
      alertRuleId: rule.alertRuleId,
      userId: rule.userId,
      productId: rule.productId,
      targetPrice: Number(rule.targetPrice),
      direction: rule.direction,
      cooldownMinutes: rule.cooldownMinutes,
      isActive: rule.isActive,
      createdAt: rule.createdAt,
      updatedAt: rule.updatedAt,
    };
  }
}
