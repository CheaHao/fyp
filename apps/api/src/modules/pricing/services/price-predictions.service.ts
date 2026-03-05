import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PricePredictionsRepository } from '../repositories';
import { ProductsService } from '@modules/products/services';
import { CreatePricePredictionDto, PricePredictionResponseDto } from '../dto';
import { PricePrediction } from '../interfaces';

@Injectable()
export class PricePredictionsService {
  private readonly logger = new Logger(PricePredictionsService.name);

  constructor(
    private readonly pricePredictionsRepository: PricePredictionsRepository,
    private readonly productsService: ProductsService,
  ) {}

  /**
   * Create a price prediction. Primarily used by the Forecast Worker (Phase 11),
   * exposed here for completeness and admin manual entry.
   */
  async create(dto: CreatePricePredictionDto): Promise<PricePredictionResponseDto> {
    // Validate product exists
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
    });

    return this.toResponseDto(prediction);
  }

  async findById(pricePredictionId: string): Promise<PricePredictionResponseDto> {
    const prediction = await this.pricePredictionsRepository.findById(pricePredictionId);
    if (!prediction) {
      throw new NotFoundException(`Price prediction ${pricePredictionId} not found`);
    }
    return this.toResponseDto(prediction);
  }

  async findByProductId(productId: string, page: number = 1, limit: number = 20) {
    // Validate product exists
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

  async findLatestByProductId(productId: string): Promise<PricePredictionResponseDto> {
    // Validate product exists
    await this.productsService.findById(productId);

    const prediction = await this.pricePredictionsRepository.findLatestByProductId(productId);
    if (!prediction) {
      throw new NotFoundException(`No predictions found for product ${productId}`);
    }
    return this.toResponseDto(prediction);
  }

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

  async delete(pricePredictionId: string): Promise<void> {
    const deleted = await this.pricePredictionsRepository.delete(pricePredictionId);
    if (!deleted) {
      throw new NotFoundException(`Price prediction ${pricePredictionId} not found`);
    }
  }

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
    };
  }
}
