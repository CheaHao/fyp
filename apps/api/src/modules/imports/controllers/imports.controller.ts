import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  ParseFilePipe,
  MaxFileSizeValidator,
  FileTypeValidator,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { randomUUID } from 'crypto';
import { ImportsService } from '../services';
import { CreateOpendosmImportDto, UpdateOpendosmImportDto, UploadOpendosmFileDto } from '../dto';
import { ProductOpendosmMappingsRepository } from '../repositories';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { Roles } from '@common/decorators/roles.decorator';
import { CurrentUser } from '@common/decorators/current-user.decorator';
import { MappingStatus } from '@valuetrack/shared-types';
import { STAFF_AND_ABOVE } from '@common/constants/permissions';

const opendosmStorage = diskStorage({
  destination: join(process.cwd(), 'uploads', 'opendosm'),
  filename: (_req, file, cb) => {
    const uniqueName = `${Date.now()}-${randomUUID()}${extname(file.originalname)}`;
    cb(null, uniqueName);
  },
});

const parquetFileFilter = (
  _req: any,
  file: Express.Multer.File,
  cb: (error: Error | null, acceptFile: boolean) => void,
) => {
  if (extname(file.originalname).toLowerCase() !== '.parquet') {
    cb(new BadRequestException('Only .parquet files are allowed'), false);
  } else {
    cb(null, true);
  }
};

@Controller('imports')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(...STAFF_AND_ABOVE)
export class ImportsController {
  constructor(
    private readonly importsService: ImportsService,
    private readonly mappingsRepo: ProductOpendosmMappingsRepository,
  ) {}

  @Post()
  async create(@CurrentUser('userId') userId: string, @Body() dto: CreateOpendosmImportDto) {
    return this.importsService.create(userId, dto);
  }

  @Get()
  async findAll(
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.importsService.findAll({
      status,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 20,
    });
  }

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.importsService.findById(id);
  }

  @Patch(':id')
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateOpendosmImportDto) {
    return this.importsService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    await this.importsService.delete(id);
  }

  // ─── OpenDOSM Parquet Upload Endpoints ──────────────────────────────────

  @Post('opendosm/lookup-item')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: opendosmStorage,
      fileFilter: parquetFileFilter,
      limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
    }),
  )
  async uploadLookupItem(
    @CurrentUser('userId') userId: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('File is required');
    }
    return this.importsService.uploadLookupItem(userId, file);
  }

  @Post('opendosm/pricecatcher')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: opendosmStorage,
      fileFilter: parquetFileFilter,
      limits: { fileSize: 500 * 1024 * 1024 }, // 500MB
    }),
  )
  async uploadPricecatcher(
    @CurrentUser('userId') userId: string,
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: UploadOpendosmFileDto,
  ) {
    if (!file) {
      throw new BadRequestException('File is required');
    }
    return this.importsService.uploadPricecatcher(userId, file, dto.datasetVersion);
  }

  // ─── OpenDOSM Mapping Admin Endpoints ─────────────────────────────────

  @Get('opendosm/mappings')
  async getMappings(
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const mappingStatus = status || MappingStatus.PENDING_REVIEW;
    return this.mappingsRepo.findByStatus(
      mappingStatus,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 20,
    );
  }

  @Patch('opendosm/mappings/:id')
  async updateMapping(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { status: string; adminNotes?: string },
  ) {
    const validStatuses = [MappingStatus.APPROVED, MappingStatus.REJECTED];
    if (!validStatuses.includes(body.status as MappingStatus)) {
      throw new BadRequestException(`Status must be one of: ${validStatuses.join(', ')}`);
    }
    const updated = await this.mappingsRepo.updateStatus(id, body.status, body.adminNotes);
    if (!updated) {
      throw new BadRequestException(`Mapping ${id} not found`);
    }
    return updated;
  }
}
