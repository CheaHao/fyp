import { Inject, Injectable, Logger, NotFoundException, ForbiddenException } from '@nestjs/common';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { SpendingTransactionsRepository, SpendingItemsRepository } from '../repositories';
import {
  CreateSpendingTransactionDto,
  UpdateSpendingTransactionDto,
  SpendingTransactionResponseDto,
  SpendingItemResponseDto,
} from '../dto';
import { SpendingTransaction, SpendingItem } from '../interfaces';
import { SpendingItemWithProduct } from '../repositories/spending-items.repository';

@Injectable()
export class SpendingService {
  private readonly logger = new Logger(SpendingService.name);

  constructor(
    private readonly transactionsRepo: SpendingTransactionsRepository,
    private readonly itemsRepo: SpendingItemsRepository,
    @Inject(DRIZZLE) private readonly db: DrizzleDB,
  ) {}

  async create(
    userId: string,
    dto: CreateSpendingTransactionDto,
  ): Promise<SpendingTransactionResponseDto> {
    const transaction = await this.transactionsRepo.create({
      userId,
      storeId: dto.storeId ?? null,
      occurredAt: new Date(dto.occurredAt),
      totalAmount: String(dto.totalAmount),
      currency: dto.currency ?? 'MYR',
      source: dto.source,
    });

    const items = await this.itemsRepo.createBatch(
      dto.items.map((item) => ({
        spendingTransactionId: transaction.spendingTransactionId,
        productId: item.productId ?? null,
        quantity: String(item.quantity),
        unitPrice: String(item.unitPrice),
        lineTotal: String(item.lineTotal),
      })),
    );

    this.logger.log(
      `Transaction created: ${transaction.spendingTransactionId} with ${items.length} items`,
    );

    const itemsWithProducts = await this.itemsRepo.findByTransactionId(
      transaction.spendingTransactionId,
    );
    return this.toResponseDto(transaction, itemsWithProducts);
  }

  async findById(
    id: string,
    userId: string,
    isAdmin: boolean,
  ): Promise<SpendingTransactionResponseDto> {
    const transaction = await this.validateOwnership(id, userId, isAdmin);
    const items = await this.itemsRepo.findByTransactionId(id);
    return this.toResponseDto(transaction, items);
  }

  async findByUserId(
    userId: string,
    options?: {
      startDate?: string;
      endDate?: string;
      page?: number;
      limit?: number;
      storeId?: string;
      categoryId?: string;
    },
  ) {
    const { data, total } = await this.transactionsRepo.findByUserId(userId, options);

    const transactionsWithItems = await Promise.all(
      data.map(async (t) => {
        const items = await this.itemsRepo.findByTransactionId(t.spendingTransactionId);
        return this.toResponseDto(t, items);
      }),
    );

    return {
      data: transactionsWithItems,
      total,
      page: options?.page ?? 1,
      limit: options?.limit ?? 20,
    };
  }

  async update(
    id: string,
    userId: string,
    isAdmin: boolean,
    dto: UpdateSpendingTransactionDto,
  ): Promise<SpendingTransactionResponseDto> {
    await this.validateOwnership(id, userId, isAdmin);

    return this.db.transaction(async (tx) => {
      const updateData: Record<string, unknown> = {};
      if (dto.storeId !== undefined) updateData.storeId = dto.storeId;
      if (dto.occurredAt !== undefined) updateData.occurredAt = new Date(dto.occurredAt);
      if (dto.currency !== undefined) updateData.currency = dto.currency;
      if (dto.source !== undefined) updateData.source = dto.source;

      if (dto.items) {
        const normalizedItems = dto.items.map((item) => {
          const quantity = Number(item.quantity);
          const unitPrice = Number(item.unitPrice);
          const lineTotal = Math.round(quantity * unitPrice * 100) / 100;

          return {
            spendingTransactionId: id,
            productId: item.productId ?? null,
            quantity: String(quantity),
            unitPrice: String(unitPrice),
            lineTotal: String(lineTotal),
          };
        });

        updateData.totalAmount =
          dto.totalAmount !== undefined
            ? String(dto.totalAmount)
            : String(
                normalizedItems.reduce(
                  (sum, item) => sum + Number(item.lineTotal ?? 0),
                  0,
                ),
              );

        await this.itemsRepo.deleteByTransactionId(id, tx);
        await this.itemsRepo.createBatch(normalizedItems, tx);
      } else if (dto.totalAmount !== undefined) {
        updateData.totalAmount = String(dto.totalAmount);
      }

      const updated = await this.transactionsRepo.update(id, updateData, tx);
      const items = await this.itemsRepo.findByTransactionId(id, tx);

      return this.toResponseDto(updated!, items);
    });
  }

  async delete(id: string, userId: string, isAdmin: boolean): Promise<void> {
    await this.validateOwnership(id, userId, isAdmin);

    const deleted = await this.transactionsRepo.delete(id);
    if (!deleted) {
      throw new NotFoundException(`Spending transaction ${id} not found`);
    }

    this.logger.log(`Transaction deleted: ${id}`);
  }

  /**
   * Validates that the transaction belongs to the given user.
   * Admin users bypass the ownership check.
   */
  async validateOwnership(
    id: string,
    userId: string,
    isAdmin: boolean,
  ): Promise<SpendingTransaction> {
    const transaction = await this.transactionsRepo.findById(id);
    if (!transaction) {
      throw new NotFoundException(`Spending transaction ${id} not found`);
    }
    if (!isAdmin && transaction.userId !== userId) {
      throw new ForbiddenException('You do not have access to this transaction');
    }
    return transaction;
  }

  private toResponseDto(
    transaction: SpendingTransaction,
    items: SpendingItemWithProduct[],
  ): SpendingTransactionResponseDto {
    return {
      spendingTransactionId: transaction.spendingTransactionId,
      userId: transaction.userId,
      storeId: transaction.storeId,
      occurredAt: transaction.occurredAt,
      totalAmount: Number(transaction.totalAmount),
      currency: transaction.currency,
      source: transaction.source,
      items: items.map((item) => this.toItemResponseDto(item)),
      createdAt: transaction.createdAt,
    };
  }

  private toItemResponseDto(item: SpendingItemWithProduct): SpendingItemResponseDto {
    return {
      spendingItemId: item.spendingItemId,
      spendingTransactionId: item.spendingTransactionId,
      productId: item.productId,
      quantity: Number(item.quantity),
      unitPrice: Number(item.unitPrice),
      lineTotal: Number(item.lineTotal),
      product: item.product ?? null,
    };
  }
}
