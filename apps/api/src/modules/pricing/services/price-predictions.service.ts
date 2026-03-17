import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PricePredictionsRepository } from '../repositories';
import { ProductsService } from '@modules/products/services';
import { CreatePricePredictionDto, PricePredictionResponseDto } from '../dto';
import { PricePrediction } from '../interfaces';

/**
 * Service layer for price predictions CRUD operations.
 *
 * This service provides the business logic for reading and managing forecast
 * results stored in the price_predictions table. The rows in this table are
 * primarily written by the Python forecast worker (apps/forecast/writer.py)
 * via direct psycopg2 insert, NOT through this service.
 *
 * This service is used by:
 *   - PricePredictionsController: to serve REST API responses
 *   - (Future) Alert system: to compare predictions against thresholds
 *
 * Note: The Python worker bypasses NestJS entirely for writes (uses psycopg2
 * directly for batch performance). This service handles reads + admin manual
 * entries only.
 */
@Injectable()
export class PricePredictionsService {
  private readonly logger = new Logger(PricePredictionsService.name);

  constructor(
    private readonly pricePredictionsRepository: PricePredictionsRepository,
    /** Used to validate that a product exists before querying its predictions. */
    private readonly productsService: ProductsService,
  ) {}

  /**
   * Create a single price prediction row via the NestJS API.
   *
   * This is NOT the normal write path — the Python forecast worker writes
   * predictions in bulk via psycopg2 (see apps/forecast/writer.py).
   * This method exists for admin manual entry and testing purposes.
   *
   * Validates that the product exists before creating the prediction.
   * Numeric fields (yhat, basePrice, etc.) are stored as strings in the DB
   * (Drizzle decimal columns) so we convert them here.
   */
  async create(dto: CreatePricePredictionDto): Promise<PricePredictionResponseDto> {
    // Validate product exists (throws NotFoundException if not)
    await this.productsService.findById(dto.productId);

    const prediction = await this.pricePredictionsRepository.create({
      productId: dto.productId,
      horizonDays: dto.horizonDays,
      predictedAt: new Date(dto.predictedAt),
      targetDate: dto.targetDate,
      yhat: String(dto.yhat),
      yhatLower: dto.yhatLower !== undefined ? String(dto.yhatLower) : null,
      yhatUpper: dto.yhatUpper !== undefined ? String(dto.yhatUpper) : null,
      modelName: dto.modelName,
      modelVersion: dto.modelVersion,
      datasetVersion: dto.datasetVersion ?? null,
      basePrice: String(dto.basePrice),
      pctChange: String(dto.pctChange),
      pctChangeLower: dto.pctChangeLower !== undefined ? String(dto.pctChangeLower) : null,
      pctChangeUpper: dto.pctChangeUpper !== undefined ? String(dto.pctChangeUpper) : null,
    });

    return this.toResponseDto(prediction);
  }

  /** Look up a single prediction by its UUID primary key. */
  async findById(pricePredictionId: string): Promise<PricePredictionResponseDto> {
    const prediction = await this.pricePredictionsRepository.findById(pricePredictionId);
    if (!prediction) {
      throw new NotFoundException(`Price prediction ${pricePredictionId} not found`);
    }
    return this.toResponseDto(prediction);
  }

  /**
   * List all predictions for a product (paginated).
   * Returns both Prophet and ETS predictions, ordered by predicted_at DESC.
   */
  async findByProductId(productId: string, page: number = 1, limit: number = 20) {
    // Validate product exists (throws NotFoundException if not)
    await this.productsService.findById(productId);

    const { data, total } = await this.pricePredictionsRepository.findByProductId(
      productId,
      page,
      limit,
    );
    return {
      data: data.map((p) => this.toResponseDto(p)),
      total,
      page,
      limit,
    };
  }

  /** Get the most recent prediction for a product (any model, any horizon). */
  async findLatestByProductId(productId: string): Promise<PricePredictionResponseDto> {
    // Validate product exists (throws NotFoundException if not)
    await this.productsService.findById(productId);

    const prediction = await this.pricePredictionsRepository.findLatestByProductId(productId);
    if (!prediction) {
      throw new NotFoundException(`No predictions found for product ${productId}`);
    }
    return this.toResponseDto(prediction);
  }

  /**
   * Get predictions for a specific product and horizon (e.g. 7-day forecasts).
   * Useful for comparing Prophet vs ETS predictions at the same horizon.
   */
  async findByProductIdAndHorizon(
    productId: string,
    horizonDays: number,
  ): Promise<PricePredictionResponseDto[]> {
    await this.productsService.findById(productId);

    const predictions = await this.pricePredictionsRepository.findByProductIdAndHorizon(
      productId,
      horizonDays,
    );
    return predictions.map((p) => this.toResponseDto(p));
  }

  /** Delete a single prediction row by UUID (admin only). */
  async delete(pricePredictionId: string): Promise<void> {
    const deleted = await this.pricePredictionsRepository.delete(pricePredictionId);
    if (!deleted) {
      throw new NotFoundException(`Price prediction ${pricePredictionId} not found`);
    }
  }

  /**
   * Map a database entity to the API response DTO.
   * This is a 1:1 mapping — all fields are passed through as-is.
   */
  private toResponseDto(prediction: PricePrediction): PricePredictionResponseDto {
    return {
      pricePredictionId: prediction.pricePredictionId,
      productId: prediction.productId,
      horizonDays: prediction.horizonDays,
      predictedAt: prediction.predictedAt,
      targetDate: prediction.targetDate,
      yhat: prediction.yhat,
      yhatLower: prediction.yhatLower,
      yhatUpper: prediction.yhatUpper,
      modelName: prediction.modelName,
      modelVersion: prediction.modelVersion,
      datasetVersion: prediction.datasetVersion,
      basePrice: prediction.basePrice,
      pctChange: prediction.pctChange,
      pctChangeLower: prediction.pctChangeLower,
      pctChangeUpper: prediction.pctChangeUpper,
    };
  }
}
